import { useState } from "react";
import { nextRound, stillGuessing, totalRounds, waitingOn } from "../game/engine/engine.ts";
import { cellById } from "../shared/board.ts";
import type { GameCommand } from "../shared/protocol.ts";
import type { CellId, Player, RoomView } from "../shared/types.ts";
import { Board, Magnifier, Piece } from "./Board.tsx";

type Send = (command: GameCommand) => void;

export function Game({ view, send }: { view: RoomView; send: Send }) {
  const { players, phase, winnerId } = view.game;
  const round = view.game.round!;
  const [picked, setPicked] = useState<CellId | null>(null);
  const isCueGiver = round.cueGiverId === view.you;
  const isMyGuess = stillGuessing(view.game).includes(view.you);
  const selected = isMyGuess ? picked : null;
  const mine = round.guesses.some((g) => g.cellId === selected && g.playerId === view.you);
  const target = round.reveal?.targetCellId ?? view.secret?.targetCellId ?? null;
  const board = {
    players,
    guesses: round.guesses,
    selected,
    target,
    framed: round.reveal !== null,
    onSelect: isMyGuess ? setPicked : undefined,
  };

  return (
    <div className="game">
      <header>
        <p>
          Round {round.number} of {totalRounds(players.length)}
        </p>
        <h1 role="status">{headline(view)}</h1>
        {phase !== "FINISHED" && players.find((p) => p.id === view.you)!.away && (
          <p>
            You were skipped, so the game is carrying on without you.{" "}
            <button onClick={() => send({ type: "SET_AWAY", playerId: view.you, away: false })}>I'm back</button>
          </p>
        )}
      </header>

      <Board {...board} />

      <section className="turn">
        {phase === "DRAW_CARD" && isCueGiver && <CardChoice key={round.number} view={view} send={send} />}
        {(phase === "ONE_WORD_CUE" || phase === "TWO_WORD_CUE") && isCueGiver && (
          <CuePrompt second={phase === "TWO_WORD_CUE"} target={target!} send={send} />
        )}
        {isMyGuess && !selected && <p>Tap the board where you think the color is. You can adjust before placing.</p>}
        {selected && (
          <>
            <Magnifier {...board} selected={selected} />
            <button
              disabled={mine}
              onClick={() => {
                send({ type: "PLACE_GUESS", cellId: selected });
                setPicked(null);
              }}
            >
              {mine ? `Your other piece is on ${selected}` : `Place piece on ${selected}`}
            </button>
          </>
        )}
        {isCueGiver && target && phase.endsWith("GUESSES") && (
          <p>
            <Swatch id={target} /> is your color. Don't react to the guesses!
          </p>
        )}
        {round.reveal && (
          <p>
            The color was <Swatch id={round.reveal.targetCellId} />
          </p>
        )}
        {phase === "SCORING" && waitingOn(view.game)[0] === view.you && (
          <button onClick={() => send({ type: "NEXT_ROUND" })}>Draw the next card</button>
        )}
        {phase === "FINISHED" && tiedForFirst(players) && (
          <p>It was a tie on points, so the most recent cue giver wins.</p>
        )}
        {phase === "FINISHED" && <a href="/">Start a new room</a>}
      </section>

      <Scores view={view} winnerId={winnerId} send={send} />
    </div>
  );
}

function tiedForFirst(players: Player[]): boolean {
  const best = Math.max(...players.map((p) => p.score));
  return players.filter((p) => p.score === best).length > 1;
}

/** One line saying what is happening and who everyone is waiting for. */
function headline(view: RoomView): string {
  const { players, phase, round, winnerId } = view.game;
  const name = (id: string | null) => players.find((p) => p.id === id)?.displayName ?? "";
  const cueGiver = round!.cueGiverId === view.you ? null : name(round!.cueGiverId);
  switch (phase) {
    case "DRAW_CARD":
      return cueGiver ? `${cueGiver} is choosing a color` : "Choose a color to describe";
    case "ONE_WORD_CUE":
      return cueGiver ? `Listen for ${cueGiver}'s one-word cue` : "Say a one-word cue";
    case "TWO_WORD_CUE":
      return cueGiver ? `Listen for ${cueGiver}'s second cue` : "Say a second cue, or pass";
    case "FIRST_GUESSES":
    case "SECOND_GUESSES": {
      const waiting = stillGuessing(view.game);
      if (waiting.includes(view.you)) return `Place your ${phase === "FIRST_GUESSES" ? "first" : "second"} piece`;
      return `Waiting for ${waiting.map(name).join(", ")}`;
    }
    case "SCORING": {
      const next = nextRound(view.game)!.cueGiverId;
      return next === view.you ? "You give the next cue" : `${name(next)} gives the next cue`;
    }
    case "FINISHED":
      return winnerId === view.you ? "You win!" : `${name(winnerId)} wins!`;
    case "LOBBY":
      return "";
  }
}

function Swatch({ id }: { id: CellId }) {
  return (
    <span className="swatch">
      <span style={{ background: cellById.get(id)!.color }} />
      {id}
    </span>
  );
}

function CardChoice({ view, send }: { view: RoomView; send: Send }) {
  const [choice, setChoice] = useState<CellId | null>(null);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (choice) send({ type: "SELECT_TARGET", cellId: choice });
      }}
    >
      <fieldset className="card">
        <legend>Your card. Keep it secret.</legend>
        {view.secret!.card.choices.map((id) => (
          <label key={id}>
            <input type="radio" name="color" checked={choice === id} onChange={() => setChoice(id)} />
            <Swatch id={id} />
          </label>
        ))}
      </fieldset>
      <button disabled={!choice}>{choice ? `Describe ${choice}` : "Pick one color"}</button>
    </form>
  );
}

function CuePrompt({ second, target, send }: { second: boolean; target: CellId; send: Send }) {
  return (
    <>
      <p>
        Your color is <Swatch id={target} />
      </p>
      <p>{second ? "Say one or two words on your call." : "Say one word on your call."} You can't use:</p>
      <ul>
        <li>Everyday color names, like blue or orange. Unusual ones, like lavender, are fine.</li>
        <li>Where the color is on the board, or its letter and number.</li>
        <li>Anything in the room with you.</li>
      </ul>
      <button onClick={() => send({ type: "CUE_GIVEN" })}>I've said my cue</button>
      {second && (
        <button className="secondary" onClick={() => send({ type: "PASS_SECOND_CUE" })}>
          Pass and score now
        </button>
      )}
    </>
  );
}

function Scores({ view, winnerId, send }: { view: RoomView; winnerId: string | null; send: Send }) {
  const { players, round } = view.game;
  const waiting = waitingOn(view.game);
  // Seating order matters during play; the ranking matters at the end.
  const rows = winnerId
    ? players.toSorted((a, b) => b.score - a.score || Number(b.id === winnerId) - Number(a.id === winnerId))
    : players;
  return (
    <section className="scores">
      <h2>Scores</h2>
      <ul>
        {rows.map((p) => {
          const canSkip = waiting.includes(p.id) && p.id !== view.you && view.game.hostId === view.you;
          const notes = [
            p.id === view.you && "you",
            p.id === view.game.hostId && "host",
            p.id === round!.cueGiverId && "cue giver",
            p.away ? "skipped" : !view.connectedIds.includes(p.id) && "disconnected",
            ...round!.guesses.filter((g) => g.playerId === p.id).map((g) => g.cellId),
          ].filter(Boolean);
          return (
            <li key={p.id} aria-current={waiting.includes(p.id) || undefined}>
              <Piece players={[p]} />
              <span className="name">
                {p.displayName}
                <small>{notes.join(", ")}</small>
              </span>
              {canSkip && (
                <button
                  className="secondary"
                  onClick={() => {
                    if (confirm(`Carry on without ${p.displayName}? They keep their points and can come back.`))
                      send({ type: "SET_AWAY", playerId: p.id, away: true });
                  }}
                >
                  Skip<span className="hidden"> {p.displayName}</span>
                </button>
              )}
              <span className="score">
                {round!.reveal && <small>+{round!.reveal.scoreChanges[p.id]}</small>}
                {p.score}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
