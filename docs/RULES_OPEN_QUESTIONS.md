# Rules: settled facts and open questions

Sources: `ColorMeRules.pdf` ("the PDF") and the rules transcription in the project skill ("the skill").
"Proposed" is a suggestion until the owner answers. Record answers here with a date.

## Settled by the PDF

- **Board:** 16 rows (A to P, top to bottom) by 30 columns (1 to 30, left to right), 480 cells. Coordinates look like `K25`.
- **Scoring frame:** 3x3 with the target in the center. The one-point ring is the 16 cells around it.
- **Edges:** scored the same way, with the parts that fall off the board ignored.
- **Cards:** the pictured card has 4 colors, each with a coordinate.
- **Occupied cells:** no guess may use a cell that already holds a piece. *Changed by owner decision 5.*
- **Cue giver score:** 1 point per piece in the frame, both guesses included. The maximum is 9
  points, which the code enforces because pieces can now share a cell.
- **Pass:** offered after all first guesses are placed; scoring follows immediately.

### Regression example (target K25, gray is the cue giver)

| Player | Pieces | Points |
|---|---|---|
| Red | K25 = 3, J28 = 0 | 3 |
| Yellow | J24 = 2, L25 = 2 | 4 |
| White | K26 = 2, M29 = 0 | 2 |
| Pink | I24 = 1, L28 = 0 | 1 |
| Green | J22 = 0, O25 = 0 | 0 |
| Gray (cue giver) | 4 pieces in the frame | 4 |

## Owner decisions (2026-12-27)

1. Follow the PDF as tightly as possible. **Where the project skill differs, the PDF wins.**
2. Players talk over their own voice call (Discord, FaceTime and so on). The app never carries or checks cues.
3. No younger-player variant. The cue giver always draws a card.
4. The board and look are inspired by the original game, not copied from it.
5. After the first playtest, two changes from the PDF:
   - Everyone guesses at the same time. A round of guessing ends when every guesser has placed a piece.
   - Players may share a space. The piece shown there is sliced into their colors.

What follows from them:

| Topic | Behavior |
|---|---|
| Players | 4 to 8. The PDF has no 3-player rules; 8 is the product's room limit. |
| First cue giver | The group picks the most colorful outfit on the call and the host selects that player |
| Cues | Spoken. The cue giver presses a button when done, which opens guessing. |
| Cue restrictions | Shown as a reminder from the PDF; the players enforce them |
| Second cue | Two words, one word, or pass |
| Guess order | None. Pieces appear on the board as they are placed. |
| Sharing a space | Allowed with other players, but a player's own two pieces must be on different spaces, which keeps the PDF's 5-point maximum |
| Second piece | Required |
| Turns as cue giver | Twice each with 4 to 6 players, once each with 7 or 8 |
| Next round | The next player clockwise draws the card, as the PDF says |
| Tie | The tied player who gave cues most recently wins. No extra rounds. |
| Timers | None. The PDF has none, and players can nudge each other on the call. |

Dropped from the skill: 3-player double scoring, tiebreaker rounds, the repeated-clue ban, the "lighter/darker" rule and
the fixed list of banned colors.

## Online-only behavior: dropouts

The PDF does not cover this. The owner asked for a fix on 2026-12-27; the details below are our choice.

- A dropped player keeps their seat and points and can reconnect at any time. Nobody is skipped automatically.
- Only the host can skip a player the game is waiting for, connected or not (owner decision). The server enforces it.
- If the host disconnects mid-game, the next connected player clockwise who has not been skipped becomes host right
  away and stays host when the old one returns (owner decision).
- A skipped player is no longer waited for, and their turns as cue giver are passed over. They press "I'm back" to return.
- Skipping the cue giver before scoring drops that round: no reveal and no points.
- The game ends when no cue-giver turns are left, or when fewer than two players remain.

In the lobby, a dropped player keeps their seat until they return or the host removes them. If the host leaves, the
player who joined earliest takes over. Once the game starts, the host's only extra power is
skipping players.

## Sounds (owner decision)

The files are in `static/`. Each browser needs one tap or key press on the page before it allows sound.

| File | When | Who hears it |
|---|---|---|
| `joinSound` | Someone new joins the lobby | Everyone, including the new player |
| `GameIsOver` | The game ends | Everyone |
| `1or2PointsEarned` | Results are shown | A player who earned 1 or 2 that round |
| `3PointsEarned` | Results are shown | A player who earned 3 or more that round |

Earning 0 is silent. After the last round, a player's points sound follows the game over sound.

## Artwork (decided)

- **Board:** an original 16x30 palette. Hues run around the board, pale in the middle and deep at the corners. No colors
  were sampled from the PDF.
- **Cards:** random, with one color from each quarter of the board so the four choices always look different.
- **Look:** black frame, heavy condensed capitals, color-headed panels, and Smart Duck by Khurasan (free for commercial use) for
  the text. The name, wording and layout are our own, and the
  *Hues and Cues* logo is not used.
