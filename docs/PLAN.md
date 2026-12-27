# Implementation plan

Architecture and principles come from the project skill: a pure TypeScript rules engine, one Cloudflare Durable
Object per room, D1 for finished matches, React for the shared display and phone controller.

Section letters refer to [RULES_OPEN_QUESTIONS.md](RULES_OPEN_QUESTIONS.md).

| Milestone | Delivers | Waiting on |
|---|---|---|
| 1. Rules foundation (done) | Turn order, scoring, round rotation, game end, tie handling, all unit tested | - |
| 2. Local rooms (done) | Worker, Durable Object, room codes, sessions, 4 to 8 player lobby with its screens, public and private views, reconnection, command deduplication | - |
| 3. Playable round (done) | Board, cards, and a full round on phone and desktop, two-cue and early-pass paths | - |
| 4. Complete match (done) | Full rotation and standings on screen | - |
| 5. Resilience | Skipping players who drop out (done), D1 history | - |
| 6. Experience | Shared TV display if wanted, onboarding, sound, rematch | - |
| 7. Launch | Deploy, monitoring, 50 and 100 player load tests, request rate limits | - |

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

## Differences from the skill's design

- `SETUP`, `NEXT_ROUND` and `TIEBREAKER` phases are gone: the first two never waited for anyone, and the PDF has no
  tiebreaker rounds.
- There are no clue text, clue validation, timers or player-count settings; see the owner decisions.
- Secrets are held beside the public state, so a public view cannot include the target by accident.
- The frame is not stored: a guess scores 3, 2, 1 or 0 by its distance from the target in cells.
- The server shuffles the deck and passes it in, and handles `commandId` deduplication before calling the engine.
