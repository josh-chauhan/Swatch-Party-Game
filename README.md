# Swatch Party Architecture

Architecture and principles come from the project skill: a pure TypeScript rules engine, one Cloudflare Durable
Object per room, D1 for finished matches, React for the shared display and phone controller.


## Running it

- `npm run dev`: the app at http://localhost:5173. One browser holds one seat per room, so use private windows or other
  browsers to be several players.
- `npm test`: rules tests, plus room tests against the local Cloudflare runtime.
- `npm run typecheck` and `npm run build`.

## How rooms work

- The room code names the Durable Object, so there is no separate list of rooms.
  Code: [GameRoom.ts](../src/server/GameRoom.ts) and [worker.ts](../src/server/worker.ts).
- A player's session is a random token in an `HttpOnly` cookie limited to that room's API. Reloading keeps the seat.
- Each accepted command saves the whole room in one write before anyone is told, so a restart loses nothing. That
  replaces the skill's event log; add one only if match replays are wanted.
- [view.ts](../src/game/view.ts) alone decides what each player may see.
- A room is deleted 24 hours after its last change, or when its last player leaves the lobby.
- `@cloudflare/vite-plugin` stays on 1.x: 2.x drops `wrangler.jsonc` for Cloudflare's new `cf` tool.
- The palette is fixed data in [board.ts](../src/shared/board.ts). To redesign it, edit and run `scripts/make-board.mjs`.
  Changing it affects games in progress, because players would see new colors at the same coordinates.

## State machine

Code: [engine.ts](../src/game/engine/engine.ts) and [scoring.ts](../src/game/engine/scoring.ts).
Types: [types.ts](../src/shared/types.ts).

```mermaid
stateDiagram-v2
  [*] --> LOBBY
  LOBBY --> DRAW_CARD: host picks first cue giver
  DRAW_CARD --> ONE_WORD_CUE: color chosen
  ONE_WORD_CUE --> FIRST_GUESSES: cue spoken
  FIRST_GUESSES --> TWO_WORD_CUE: all placed
  TWO_WORD_CUE --> SECOND_GUESSES: cue spoken
  TWO_WORD_CUE --> SCORING: pass
  SECOND_GUESSES --> SCORING: all placed
  SCORING --> DRAW_CARD: next cue giver draws
  TWO_WORD_CUE --> FINISHED: pass, last round
  SECOND_GUESSES --> FINISHED: all placed, last round
```

