import { useState } from "react";
import { MAX_PLAYERS, MIN_PLAYERS } from "../game/engine/engine.ts";
import type { GameCommand } from "../shared/protocol.ts";
import type { RoomView } from "../shared/types.ts";
import { Piece } from "./Board.tsx";

export function Lobby({ view, send }: { view: RoomView; send: (command: GameCommand) => void }) {
  const { players, hostId } = view.game;
  const me = players.find((p) => p.id === view.you)!;
  const host = players.find((p) => p.id === hostId)!;
  const isHost = me.id === hostId;
  const waitingFor = players.filter((p) => !p.ready && p.id !== hostId).map((p) => p.displayName);
  const [copied, setCopied] = useState(false);
  const [picked, setPicked] = useState("");
  // The picked player may have left since.
  const firstCueGiverId = players.some((p) => p.id === picked) ? picked : "";

  let hint = "";
  if (players.length < MIN_PLAYERS) hint = `You need at least ${MIN_PLAYERS} players to start.`;
  else if (waitingFor.length > 0) hint = `Waiting for ${waitingFor.join(", ")} to be ready.`;
  else if (!isHost) hint = `Waiting for ${host.displayName} to start the game.`;

  return (
    <>
      <h1>
        Room <span className="code">{view.code}</span>
      </h1>
      <p>Share this code, or send the link to your call.</p>
      <button
        className="secondary"
        onClick={() => void navigator.clipboard.writeText(location.href).then(() => setCopied(true))}
      >
        {copied ? "Link copied" : "Copy link"}
      </button>

      <h2>
        Players ({players.length} of {MAX_PLAYERS})
      </h2>
      <ul>
        {players.map((p) => {
          const tags = [
            p.id === me.id && "you",
            p.id === hostId ? "host" : p.ready ? "ready" : "not ready",
            !view.connectedIds.includes(p.id) && "disconnected",
          ].filter(Boolean);
          return (
            <li key={p.id}>
              <Piece players={[p]} />
              <span className="name">{p.displayName}</span>
              <span className="tags">{tags.join(", ")}</span>
              {isHost && p.id !== me.id && (
                <button
                  className="secondary"
                  aria-label={`Remove ${p.displayName}`}
                  onClick={() => send({ type: "REMOVE_PLAYER", playerId: p.id })}
                >
                  Remove
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {isHost ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            send({ type: "START_GAME", firstCueGiverId });
          }}
        >
          <label>
            Who is wearing the most colorful outfit? They give the first cue.
            <select required value={firstCueGiverId} onChange={(event) => setPicked(event.target.value)}>
              <option value="">Choose a player</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                </option>
              ))}
            </select>
          </label>
          <button disabled={players.length < MIN_PLAYERS || waitingFor.length > 0}>Start game</button>
        </form>
      ) : (
        <button onClick={() => send({ type: "SET_READY", ready: !me.ready })}>
          {me.ready ? "I'm not ready" : "I'm ready"}
        </button>
      )}
      {hint && <p role="status">{hint}</p>}
      <button className="secondary" onClick={() => send({ type: "REMOVE_PLAYER", playerId: me.id })}>
        Leave room
      </button>
    </>
  );
}
