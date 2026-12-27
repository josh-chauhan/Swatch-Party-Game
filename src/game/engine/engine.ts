import type { GameCommand } from "../../shared/protocol.ts";
import type { Card, GameState, PlayerId, PublicGameState } from "../../shared/types.ts";
import { isCell, scoreRound } from "./scoring.ts";

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 8;

/** The player sent something the rules do not allow. Any other error is a bug. */
export class GameError extends Error {}

function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new GameError(message);
}

/** One per seat. All are CSS color names. */
const PLAYER_COLORS = ["red", "yellow", "white", "hotpink", "green", "gray", "dodgerblue", "orange"];

/** The caller shuffles the deck, so the engine needs no randomness. */
export function createGame(hostId: PlayerId, hostName: string, deck: Card[]): GameState {
  return addPlayer(
    {
      public: { phase: "LOBBY", hostId, players: [], round: null, winnerId: null },
      secret: { round: null, deck },
    },
    hostId,
    hostName,
  );
}

export function addPlayer(current: GameState, id: PlayerId, displayName: string): GameState {
  const state = structuredClone(current);
  const { phase, players } = state.public;
  check(phase === "LOBBY", "This game has already started.");
  check(players.length < MAX_PLAYERS, "This room is full.");
  check(
    !players.some((p) => p.displayName.toLowerCase() === displayName.toLowerCase()),
    "Someone in this room already has that name.",
  );
  const colorId = PLAYER_COLORS.find((c) => !players.some((p) => p.colorId === c))!;
  players.push({ id, displayName, colorId, score: 0, ready: false, away: false, lastCueRound: 0 });
  return state;
}

/** Everyone gives cues twice with up to 6 players, once with 7 or more. */
export function totalRounds(playerCount: number): number {
  return playerCount >= 7 ? playerCount : playerCount * 2;
}

/** Returns the next state and leaves the given one untouched. Throws GameError if the move is illegal. */
export function applyCommand(current: GameState, playerId: PlayerId, command: GameCommand): GameState {
  const state = structuredClone(current);
  const game = state.public;
  const inPhase = (...phases: GameState["public"]["phase"][]) =>
    check(phases.includes(game.phase), "You can't do that right now.");

  const player = game.players.find((p) => p.id === playerId);
  check(player !== undefined, "You are not in this game.");

  if (command.type === "SET_READY") {
    inPhase("LOBBY");
    player.ready = command.ready;
    return state;
  }

  if (command.type === "REMOVE_PLAYER") {
    inPhase("LOBBY");
    check(playerId === game.hostId || playerId === command.playerId, "Only the host can remove other players.");
    check(seatOf(state, command.playerId) >= 0, "That player is not in this game.");
    game.players = game.players.filter((p) => p.id !== command.playerId);
    // The longest-present player takes over. An empty room is the caller's to delete.
    if (command.playerId === game.hostId && game.players[0]) game.hostId = game.players[0].id;
    return state;
  }

  if (command.type === "START_GAME") {
    inPhase("LOBBY");
    check(playerId === game.hostId, "Only the host can start the game.");
    const count = game.players.length;
    check(count >= MIN_PLAYERS && count <= MAX_PLAYERS, `The game needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`);
    check(seatOf(state, command.firstCueGiverId) >= 0, "The first cue giver is not in this game.");
    check(game.players.every((p) => p.ready || p.id === game.hostId), "Not everyone is ready.");
    if (state.secret.deck.length < totalRounds(count)) throw new Error("Deck is too small for this game");
    startRound(state, 1, command.firstCueGiverId);
    return state;
  }

  const round = game.round;
  const secret = state.secret.round;
  check(round !== null && secret !== null, "The game has not started.");
  const isCueGiver = playerId === round.cueGiverId;

  switch (command.type) {
    case "SELECT_TARGET":
      inPhase("DRAW_CARD");
      check(isCueGiver, "Only the cue giver can choose the color.");
      check(secret.card.choices.includes(command.cellId), "That color is not on your card.");
      secret.targetCellId = command.cellId;
      game.phase = "ONE_WORD_CUE";
      break;

    case "CUE_GIVEN":
      inPhase("ONE_WORD_CUE", "TWO_WORD_CUE");
      check(isCueGiver, "Only the cue giver can do that.");
      game.phase = game.phase === "ONE_WORD_CUE" ? "FIRST_GUESSES" : "SECOND_GUESSES";
      break;

    case "PASS_SECOND_CUE":
      inPhase("TWO_WORD_CUE");
      check(isCueGiver, "Only the cue giver can do that.");
      finishRound(state);
      break;

    case "PLACE_GUESS": {
      inPhase("FIRST_GUESSES", "SECOND_GUESSES");
      check(!isCueGiver, "The cue giver does not guess.");
      check(stillGuessing(game).includes(playerId), "You have already placed your piece.");
      check(isCell(command.cellId), "That is not a space on the board.");
      check(
        !round.guesses.some((g) => g.cellId === command.cellId && g.playerId === playerId),
        "Your other piece is already on that space.",
      );
      round.guesses.push({ playerId, cellId: command.cellId });
      endGuessingIfDone(state);
      break;
    }

    case "NEXT_ROUND": {
      inPhase("SCORING");
      const next = nextRound(game)!;
      check(playerId === next.cueGiverId, "Only the next cue giver can draw a card.");
      startRound(state, next.number, next.cueGiverId);
      break;
    }

    case "SET_AWAY": {
      check(game.phase !== "FINISHED", "You can't do that right now.");
      const target = game.players.find((p) => p.id === command.playerId);
      check(target !== undefined, "That player is not in this game.");
      if (command.away) check(playerId === game.hostId, "Only the host can skip a player.");
      else check(playerId === target.id, "Only that player can say they are back.");
      target.away = command.away;
      if (command.away) continueWithout(state, target.id);
      break;
    }
  }
  return state;
}

/**
 * During a game, moves the host role clockwise from a disconnected host, since only the host can skip people.
 * Returns the given state if nothing changes. Skipped players are passed over because they may not be there.
 */
export function passHostOn(current: GameState, connectedIds: PlayerId[]): GameState {
  const { phase, hostId, players } = current.public;
  if (phase === "LOBBY" || connectedIds.includes(hostId)) return current;
  const seat = seatOf(current, hostId);
  const next = [...players.slice(seat + 1), ...players.slice(0, seat)].find((p) => !p.away && connectedIds.includes(p.id));
  return next ? { ...current, public: { ...current.public, hostId: next.id } } : current;
}

function seatOf(state: GameState, id: PlayerId): number {
  return state.public.players.findIndex((p) => p.id === id);
}

/** Everyone guesses at once. These are the players who have yet to place a piece in the current guessing phase. */
export function stillGuessing({ phase, players, round }: PublicGameState): PlayerId[] {
  if (!round || (phase !== "FIRST_GUESSES" && phase !== "SECOND_GUESSES")) return [];
  const needed = phase === "FIRST_GUESSES" ? 1 : 2;
  return players
    .filter((p) => !p.away)
    .map((p) => p.id)
    .filter((id) => id !== round.cueGiverId && round.guesses.filter((g) => g.playerId === id).length < needed);
}

/** Everyone the game cannot continue without. */
export function waitingOn(game: PublicGameState): PlayerId[] {
  if (game.phase === "LOBBY" || game.phase === "FINISHED") return [];
  if (game.phase === "SCORING") return [nextRound(game)!.cueGiverId];
  return game.phase.endsWith("GUESSES") ? stillGuessing(game) : [game.round!.cueGiverId];
}

/** The next turn as cue giver, passing over turns that belong to players who are away. Null when none are left. */
export function nextRound({ players, round }: PublicGameState): { number: number; cueGiverId: PlayerId } | null {
  const seat = players.findIndex((p) => p.id === round!.cueGiverId);
  for (let ahead = 1; round!.number + ahead <= totalRounds(players.length); ahead++) {
    const player = players[(seat + ahead) % players.length]!;
    if (!player.away) return { number: round!.number + ahead, cueGiverId: player.id };
  }
  return null;
}

/** Moves past anything that was waiting for a player who is now away. */
function continueWithout(state: GameState, playerId: PlayerId): void {
  const game = state.public;
  const next = nextRound(game);
  if (game.players.filter((p) => !p.away).length < 2) finishGame(state);
  else if (game.phase === "SCORING") {
    if (!next) finishGame(state);
  } else if (playerId === game.round!.cueGiverId) {
    // Nobody can score a round without its cue giver, so drop it.
    if (next) startRound(state, next.number, next.cueGiverId);
    else finishGame(state);
  } else endGuessingIfDone(state);
}

function endGuessingIfDone(state: GameState): void {
  const game = state.public;
  if (!game.phase.endsWith("GUESSES") || stillGuessing(game).length > 0) return;
  if (game.phase === "FIRST_GUESSES") game.phase = "TWO_WORD_CUE";
  else finishRound(state);
}

function startRound(state: GameState, number: number, cueGiverId: PlayerId): void {
  state.public.phase = "DRAW_CARD";
  state.public.round = { number, cueGiverId, guesses: [], reveal: null };
  state.secret.round = { card: state.secret.deck.shift()!, targetCellId: null };
}

function finishRound(state: GameState): void {
  const game = state.public;
  const round = game.round!;
  const targetCellId = state.secret.round!.targetCellId!;
  const scoreChanges = scoreRound(game.players.map((p) => p.id), round.cueGiverId, round.guesses, targetCellId);
  for (const p of game.players) p.score += scoreChanges[p.id]!;
  round.reveal = { targetCellId, scoreChanges };
  game.players[seatOf(state, round.cueGiverId)]!.lastCueRound = round.number;
  if (nextRound(game)) game.phase = "SCORING";
  else finishGame(state);
}

/** The highest score wins. On a tie, the most recent cue giver. */
function finishGame(state: GameState): void {
  const game = state.public;
  game.phase = "FINISHED";
  game.winnerId = game.players.toSorted((a, b) => b.score - a.score || b.lastCueRound - a.lastCueRound)[0]!.id;
}
