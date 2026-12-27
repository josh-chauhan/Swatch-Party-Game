import { DurableObject } from "cloudflare:workers";
import { addPlayer, applyCommand, createGame, GameError, passHostOn } from "../game/engine/engine.ts";
import { viewFor } from "../game/view.ts";
import { clientMessageSchema } from "../shared/protocol.ts";
import type { ServerMessage } from "../shared/protocol.ts";
import type { GameState, PlayerId } from "../shared/types.ts";
import { dealDeck } from "./deck.ts";

const ROOM_LIFETIME_MS = 24 * 60 * 60 * 1000;
const MAX_MESSAGE_LENGTH = 1000;
const REMEMBERED_COMMANDS = 200;
const MAX_SOCKETS_PER_PLAYER = 5;
/** Per player, every 10 seconds. Far more than anyone can press. */
const MAX_MESSAGES = 50;
const MESSAGE_WINDOW_MS = 10_000;

interface Room {
  code: string;
  game: GameState;
  /** Secret session token to player. */
  sessions: Map<string, PlayerId>;
  /** Recently accepted command ids, oldest first. */
  recentCommands: string[];
}

export type JoinResult = { token: string } | { error: string; status: 404 | 409 };

/** One room. Every handler runs without awaiting, so no two changes can interleave. */
export class GameRoom extends DurableObject<Env> {
  private room: Room | undefined;
  /** Lost when the room sleeps, which only happens when nobody is sending. */
  private messageCounts = new Map<PlayerId, { since: number; count: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.room = ctx.storage.kv.get<Room>("room");
  }

  /** Returns null if this code is already in use. */
  create(code: string, name: string): string | null {
    if (this.room) return null;
    const token = crypto.randomUUID();
    const id = crypto.randomUUID();
    this.save({ code, game: createGame(id, name, dealDeck()), sessions: new Map([[token, id]]), recentCommands: [] });
    return token;
  }

  /** Null if there is no such room. */
  status(token: string | undefined): { joined: boolean } | null {
    return this.room ? { joined: this.playerFor(token) !== undefined } : null;
  }

  join(name: string, token: string | undefined): JoinResult {
    if (!this.room) return { error: "There is no room with that code.", status: 404 };
    if (token && this.playerFor(token)) return { token };
    const newToken = crypto.randomUUID();
    const id = crypto.randomUUID();
    try {
      const game = addPlayer(this.room.game, id, name);
      this.save({ ...this.room, game, sessions: new Map(this.room.sessions).set(newToken, id) });
    } catch (error) {
      if (error instanceof GameError) return { error: error.message, status: 409 };
      throw error;
    }
    this.broadcast();
    return { token: newToken };
  }

  /** WebSocket upgrade. The Worker passes the session token in a header. */
  override fetch(request: Request): Response {
    const playerId = this.playerFor(request.headers.get("x-session-token") ?? undefined);
    if (!playerId) return new Response("Not in this room", { status: 401 });
    if (this.openSockets(playerId).length >= MAX_SOCKETS_PER_PLAYER) return new Response("Too many tabs", { status: 429 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [playerId]);
    server.serializeAttachment(playerId);
    this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    if (!this.room) return;
    const playerId: PlayerId = ws.deserializeAttachment();
    if (this.isFlooding(playerId)) return ws.close(1008, "Too many messages");
    const parsed = parseMessage(message);
    if (!parsed) return send(ws, { type: "ERROR", message: "The server could not read that request." });

    const { command } = parsed;
    const commandId = `${playerId}:${parsed.commandId}`;
    if (this.room.recentCommands.includes(commandId)) return this.sendState(ws, playerId);

    let game: GameState;
    try {
      game = applyCommand(this.room.game, playerId, command);
    } catch (error) {
      if (!(error instanceof GameError)) throw error;
      return send(ws, { type: "ERROR", message: error.message });
    }

    const seated = new Set(game.public.players.map((p) => p.id));
    this.save({
      ...this.room,
      game,
      sessions: new Map([...this.room.sessions].filter(([, id]) => seated.has(id))),
      recentCommands: [...this.room.recentCommands, commandId].slice(-REMEMBERED_COMMANDS),
    });
    if (command.type === "REMOVE_PLAYER") {
      for (const socket of this.openSockets(command.playerId)) {
        send(socket, { type: "REMOVED" });
        socket.close();
      }
      if (seated.size === 0) return this.end();
    }
    this.broadcast();
  }

  override webSocketClose(): void {
    this.broadcast();
  }

  override webSocketError(): void {
    this.broadcast();
  }

  /** Fires a day after the last change. */
  override alarm(): void {
    this.end();
  }

  private isFlooding(playerId: PlayerId): boolean {
    const now = Date.now();
    let window = this.messageCounts.get(playerId);
    if (!window || now - window.since > MESSAGE_WINDOW_MS) window = { since: now, count: 0 };
    window.count++;
    this.messageCounts.set(playerId, window);
    return window.count > MAX_MESSAGES;
  }

  private end(): void {
    for (const ws of this.openSockets()) {
      send(ws, { type: "ROOM_ENDED" });
      ws.close();
    }
    this.room = undefined;
    // Also clears the alarm. Storage writes finish before any later request is handled.
    void this.ctx.storage.deleteAll();
  }

  private save(room: Room): void {
    this.ctx.storage.kv.put("room", room);
    void this.ctx.storage.setAlarm(Date.now() + ROOM_LIFETIME_MS);
    this.room = room;
  }

  private playerFor(token: string | undefined): PlayerId | undefined {
    return token === undefined ? undefined : this.room?.sessions.get(token);
  }

  private openSockets(playerId?: PlayerId): WebSocket[] {
    return this.ctx.getWebSockets(playerId).filter((ws) => ws.readyState === WebSocket.OPEN);
  }

  private connectedIds(): PlayerId[] {
    return [...new Set<PlayerId>(this.openSockets().map((ws) => ws.deserializeAttachment()))];
  }

  private broadcast(): void {
    if (!this.room) return;
    const game = passHostOn(this.room.game, this.connectedIds());
    if (game !== this.room.game) this.save({ ...this.room, game });
    for (const ws of this.openSockets()) this.sendState(ws, ws.deserializeAttachment());
  }

  private sendState(ws: WebSocket, playerId: PlayerId): void {
    if (!this.room) return;
    send(ws, { type: "ROOM_STATE", view: viewFor(this.room.code, this.room.game, playerId, this.connectedIds()) });
  }
}

function send(ws: WebSocket, message: ServerMessage): void {
  ws.send(JSON.stringify(message));
}

function parseMessage(message: string | ArrayBuffer) {
  if (typeof message !== "string" || message.length > MAX_MESSAGE_LENGTH) return null;
  try {
    return clientMessageSchema.parse(JSON.parse(message));
  } catch {
    return null;
  }
}
