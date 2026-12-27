import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientMessage, GameCommand, ServerMessage } from "../shared/protocol.ts";
import type { RoomView } from "../shared/types.ts";
import { play } from "./audio.ts";
import { soundsFor } from "./sounds.ts";

type Status = "connecting" | "not-joined" | "missing" | "open";

/** Keeps a live connection to the room, reconnecting until the player is removed or the room ends. */
export function useRoom(code: string) {
  const [status, setStatus] = useState<Status>("connecting");
  const [view, setView] = useState<RoomView | null>(null);
  const [notice, setNotice] = useState("");
  /** Bumped to connect again right away, such as after joining. */
  const [attempt, setAttempt] = useState(0);
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    let stopped = false;
    let failures = 0;
    let latest: RoomView | null = null;
    let timer: ReturnType<typeof setTimeout>;

    function retry() {
      if (stopped) return;
      setStatus("connecting");
      timer = setTimeout(connect, Math.min(1000 * 2 ** failures++, 10_000));
    }

    async function connect() {
      const response = await fetch(`/api/rooms/${code}`).catch(() => null);
      if (stopped) return;
      if (response?.status === 404) return setStatus("missing");
      if (!response?.ok) return retry();
      const { joined } = await response.json();
      if (stopped) return;
      if (!joined) return setStatus("not-joined");

      const ws = new WebSocket(`${location.origin.replace("http", "ws")}/api/rooms/${code}/socket`);
      socket.current = ws;
      ws.onmessage = (event) => {
        const message: ServerMessage = JSON.parse(event.data);
        if (message.type === "ERROR") return setNotice(message.message);
        if (message.type !== "ROOM_STATE") {
          stopped = true;
          setNotice("You are no longer in this room.");
          return setStatus(message.type === "REMOVED" ? "not-joined" : "missing");
        }
        failures = 0;
        setNotice("");
        play(soundsFor(latest, message.view));
        latest = message.view;
        setView(message.view);
        setStatus("open");
      };
      ws.onclose = retry;
    }

    void connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      socket.current?.close();
    };
  }, [code, attempt]);

  const send = useCallback((command: GameCommand) => {
    if (socket.current?.readyState !== WebSocket.OPEN) return setNotice("Reconnecting. Try again in a moment.");
    const message: ClientMessage = { commandId: crypto.randomUUID(), command };
    socket.current.send(JSON.stringify(message));
  }, []);

  const reconnect = useCallback(() => {
    setNotice("");
    setStatus("connecting");
    setAttempt((n) => n + 1);
  }, []);

  return { status, view, notice, send, reconnect };
}
