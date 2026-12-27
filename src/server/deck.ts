import { CELLS, COLUMNS, ROWS } from "../shared/board.ts";
import type { Card } from "../shared/types.ts";

/** The most rounds a game can have: 6 players giving cues twice. */
const DECK_SIZE = 12;

/** Each card offers one random color from each quarter of the board, so its four choices always look different. */
export function dealDeck(): Card[] {
  const quarters = [0, 1, 2, 3].map((quarter) =>
    CELLS.filter((c) => (c.row < ROWS.length / 2 ? 0 : 2) + (c.column < COLUMNS / 2 ? 0 : 1) === quarter),
  );
  return Array.from({ length: DECK_SIZE }, (_, i) => ({
    id: `${i + 1}`,
    choices: quarters.map((cells) => cells[crypto.getRandomValues(new Uint32Array(1))[0]! % cells.length]!.id),
  }));
}
