import type { RoomView } from "../shared/types.ts";

/** File names in the static folder, without ".mp3". */
export const SOUNDS = ["joinSound", "GameIsOver", "1or2PointsEarned", "3PointsEarned"] as const;
export type Sound = (typeof SOUNDS)[number];

/** What this player should hear, in order, when the room changes. Nothing on first load, so a refresh stays quiet. */
export function soundsFor(before: RoomView | null, after: RoomView): Sound[] {
  if (!before) return [];
  const sounds: Sound[] = [];
  if (after.game.players.some((p) => !before.game.players.some((q) => q.id === p.id))) sounds.push("joinSound");

  // First, so that everyone hears it at the same time. Each player's own points follow.
  if (after.game.phase === "FINISHED" && before.game.phase !== "FINISHED") sounds.push("GameIsOver");

  const { round } = after.game;
  const seen = before.game.round?.number === round?.number && before.game.round?.reveal;
  const points = (!seen && round?.reveal?.scoreChanges[after.you]) || 0;
  if (points >= 3) sounds.push("3PointsEarned");
  else if (points > 0) sounds.push("1or2PointsEarned");
  return sounds;
}
