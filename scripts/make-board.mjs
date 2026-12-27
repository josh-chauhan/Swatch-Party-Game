// Writes src/shared/board.ts. Run by hand, only to design a new palette: node scripts/make-board.mjs
// An original layout: hues run around the board, pale in the middle, vivid further out, deep at the corners.
import { writeFileSync } from "node:fs";

const ROWS = 16;
const COLUMNS = 30;

/** OKLCH to linear sRGB. Values outside 0..1 cannot be shown on a normal screen. */
function toRgb(L, C, hue) {
  const h = (hue * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
const inGamut = (rgb) => rgb.every((v) => v >= -0.0005 && v <= 1.0005);

function maxChroma(L, hue) {
  let low = 0;
  let high = 0.4;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (inGamut(toRgb(L, mid, hue))) low = mid;
    else high = mid;
  }
  return low;
}

/** The lightness at which a hue is most vivid. */
function vividLightness(hue) {
  let best = 0;
  for (let L = 0.3; L < 0.98; L += 0.005) if (maxChroma(L, hue) > maxChroma(best, hue)) best = L;
  return best;
}

/** Averages over nearby hues. Screens peak sharply at pure blue, cyan and yellow, which would leave visible seams. */
function smooth(valueAt, hue) {
  let sum = 0;
  for (let offset = -30; offset <= 30; offset += 5) sum += valueAt(hue + offset);
  return sum / 13;
}

const mix = (from, to, t) => from + (to - from) * t;

function cellColor(row, column) {
  const x = ((column + 0.5) / COLUMNS) * 2 - 1;
  const y = ((row + 0.5) / ROWS) * 2 - 1;
  const hue = ((Math.atan2(y, x) * 180) / Math.PI + 210 + 360) % 360;
  const distance = (Math.abs(x) ** 3 + Math.abs(y) ** 3) ** (1 / 3) / 2 ** (1 / 3);
  const vivid = smooth(vividLightness, hue);
  const VIVID_AT = 0.62;
  const L = distance < VIVID_AT
    ? mix(0.95, vivid, distance / VIVID_AT)
    : mix(vivid, vivid * 0.5, (distance - VIVID_AT) / (1 - VIVID_AT));
  const C = Math.min(maxChroma(L, hue), smooth((h) => maxChroma(L, h), hue)) * Math.min(1, 0.25 + distance * 1.2);
  const channel = (v) => {
    const c = Math.min(1, Math.max(0, v));
    return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0");
  };
  return `#${toRgb(L, C, hue).map(channel).join("")}`;
}

const rows = Array.from({ length: ROWS }, (_, r) =>
  Array.from({ length: COLUMNS }, (_, c) => cellColor(r, c)).join(" "),
);
writeFileSync(
  new URL("../src/shared/board.ts", import.meta.url),
  `import type { CellId } from "./types.ts";

export const ROWS = "ABCDEFGHIJKLMNOP";
export const COLUMNS = ${COLUMNS};

/** An original palette made by scripts/make-board.mjs. One line per row, A to P. */
const PALETTE = \`
${rows.join("\n")}
\`;

export interface Cell {
  id: CellId;
  row: number;
  column: number;
  color: string;
}

/** All 480 cells, row by row. */
export const CELLS: Cell[] = PALETTE.trim()
  .split(/\\s+/)
  .map((color, i) => {
    const row = Math.floor(i / COLUMNS);
    const column = i % COLUMNS;
    return { id: \`\${ROWS[row]}\${column + 1}\`, row, column, color };
  });

export const cellById = new Map(CELLS.map((cell) => [cell.id, cell]));
`,
);
