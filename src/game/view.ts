import type { GameState, PlayerId, RoomView } from "../shared/types.ts";

/** The only place that decides what a player may see. */
export function viewFor(code: string, game: GameState, you: PlayerId, connectedIds: PlayerId[]): RoomView {
  const isCueGiver = game.public.round?.cueGiverId === you;
  return { code, you, game: game.public, connectedIds, secret: isCueGiver ? game.secret.round : null };
}
