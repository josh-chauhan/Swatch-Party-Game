import type { KeyboardEvent } from "react";
import { CELLS, cellById, COLUMNS, ROWS } from "../shared/board.ts";
import type { Cell } from "../shared/board.ts";
import type { CellId, Guess, Player } from "../shared/types.ts";

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

interface Props {
  players: Player[];
  guesses: Guess[];
  /** The space being considered. */
  selected: CellId | null;
  /** Known only to the cue giver until the reveal. */
  target: CellId | null;
  /** Draw the 3x3 scoring frame around the target. */
  framed: boolean;
  /** Absent when this player has nothing to place. */
  onSelect?: ((id: CellId) => void) | undefined;
}

/** Cells rowFrom..rowTo and columnFrom..columnTo as a labelled grid. */
function Grid({ rows, columns, className, ...props }: Props & { rows: number[]; columns: number[]; className: string }) {
  const { players, guesses, selected, target, framed, onSelect } = props;
  const shown = CELLS.filter((c) => rows.includes(c.row) && columns.includes(c.column));
  const targetCell = target ? cellById.get(target) : undefined;
  const tabStop = shown.find((c) => c.id === selected) ?? shown[0]!;

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const step = ARROWS[event.key];
    const from = cellById.get((event.target as HTMLElement).dataset.cell ?? "");
    if (!step || !from) return;
    event.preventDefault();
    const next = shown.find((c) => c.row === from.row + step[0] && c.column === from.column + step[1]);
    if (!next) return;
    onSelect?.(next.id);
    event.currentTarget.querySelector<HTMLElement>(`[data-cell="${next.id}"]`)?.focus();
  }

  // Line 1 is the label row or column.
  const place = (cell: Cell) => ({
    gridRow: cell.row - rows[0]! + 2,
    gridColumn: cell.column - columns[0]! + 2,
  });

  return (
    <div
      className={`grid ${className}`}
      style={{ gridTemplateColumns: `auto repeat(${columns.length}, minmax(0, 1fr))` }}
      onKeyDown={onSelect && move}
    >
      {columns.map((c, i) => (
        <span key={`c${c}`} className="label" style={{ gridRow: 1, gridColumn: i + 2 }} aria-hidden="true">
          {c + 1}
        </span>
      ))}
      {rows.map((r, i) => (
        <span key={`r${r}`} className="label" style={{ gridRow: i + 2, gridColumn: 1 }} aria-hidden="true">
          {ROWS[r]}
        </span>
      ))}
      {shown.map((cell) => {
        const owners = guesses
          .filter((g) => g.cellId === cell.id)
          .map((g) => players.find((p) => p.id === g.playerId)!);
        return (
          <button
            key={cell.id}
            type="button"
            data-cell={cell.id}
            className="cell"
            style={{ ...place(cell), background: cell.color }}
            aria-label={[cell.id, ...owners.map((p) => `${p.displayName}'s piece`)].join(", ")}
            aria-pressed={cell.id === selected}
            disabled={!onSelect}
            tabIndex={cell === tabStop ? 0 : -1}
            onClick={() => onSelect?.(cell.id)}
          >
            {owners.length > 0 && <Piece players={owners} />}
          </button>
        );
      })}
      {targetCell && shown.includes(targetCell) && (
        <span className="target" style={place(targetCell)} aria-hidden="true" />
      )}
      {targetCell && framed && (
        <span
          className="frame"
          aria-hidden="true"
          style={{
            gridRow: `${Math.max(2, targetCell.row + 1)} / ${Math.min(ROWS.length + 2, targetCell.row + 4)}`,
            gridColumn: `${Math.max(2, targetCell.column + 1)} / ${Math.min(COLUMNS + 2, targetCell.column + 4)}`,
          }}
        />
      )}
    </div>
  );
}

/** One player's piece, or one piece cut into equal slices when several players share a space. */
export function Piece({ players }: { players: Player[] }) {
  const slice = 360 / players.length;
  const slices = players.map((p, i) => `${p.colorId} ${i * slice}deg ${(i + 1) * slice}deg`).join(", ");
  return (
    <span className="piece" style={{ background: `conic-gradient(${slices})` }} aria-hidden="true">
      {players.length === 1 && [...players[0]!.displayName][0]!.toUpperCase()}
    </span>
  );
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export function Board(props: Props) {
  return <Grid {...props} className="board" rows={range(0, ROWS.length - 1)} columns={range(0, COLUMNS - 1)} />;
}

/** The 5x5 area around the selection at finger size, because board cells are tiny on a phone. */
export function Magnifier(props: Props & { selected: CellId }) {
  const { row, column } = cellById.get(props.selected)!;
  const top = Math.min(Math.max(row - 2, 0), ROWS.length - 5);
  const left = Math.min(Math.max(column - 2, 0), COLUMNS - 5);
  return <Grid {...props} framed={false} className="magnifier" rows={range(top, top + 4)} columns={range(left, left + 4)} />;
}
