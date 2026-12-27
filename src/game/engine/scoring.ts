import type { CellId, Guess, PlayerId } from "../../shared/types.ts";

export function isCell(cellId: CellId): boolean {
  return /^[A-P]([1-9]|[12]\d|30)$/.test(cellId);
}

/** 3 exact, 2 inside the 3x3 frame, 1 in the ring around it. */
export function scoreGuess(guess: CellId, target: CellId): number {
  const rows = Math.abs(guess.charCodeAt(0) - target.charCodeAt(0));
  const columns = Math.abs(Number(guess.slice(1)) - Number(target.slice(1)));
  return Math.max(0, 3 - Math.max(rows, columns));
}

/** The PDF's limit. Pieces can share a space, so more than 9 can be in the frame. */
const MAX_CUE_GIVER_POINTS = 9;

/** Points earned this round. The cue giver gets 1 per piece in the frame. */
export function scoreRound(
  playerIds: PlayerId[],
  cueGiverId: PlayerId,
  guesses: Guess[],
  target: CellId,
): Record<PlayerId, number> {
  const points: Record<PlayerId, number> = Object.fromEntries(playerIds.map((id) => [id, 0]));
  for (const { playerId, cellId } of guesses) {
    const score = scoreGuess(cellId, target);
    points[playerId]! += score;
    if (score >= 2) points[cueGiverId]! += 1;
  }
  points[cueGiverId] = Math.min(points[cueGiverId]!, MAX_CUE_GIVER_POINTS);
  return points;
}
