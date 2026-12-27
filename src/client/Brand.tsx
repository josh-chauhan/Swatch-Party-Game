import { CELLS, COLUMNS } from "../shared/board.ts";

/** A run of real board colors, like the edge of the board. */
export function HueStrip({ row }: { row: number }) {
  return (
    <div className="strip" aria-hidden="true">
      {CELLS.slice(row * COLUMNS, (row + 1) * COLUMNS)
        .filter((_, i) => i % 2 === 0)
        .map((cell) => (
          <span key={cell.id} style={{ background: cell.color }} />
        ))}
    </div>
  );
}
