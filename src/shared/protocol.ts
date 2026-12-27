import { z } from "zod";
import type { RoomView } from "./types.ts";

/** No look-alikes (0/O, 1/I/L) and no vowels, so codes are easy to read out and never spell words. */
export const CODE_ALPHABET = "BCDFGHJKMNPQRSTVWXYZ23456789";
export const CODE_LENGTH = 5;
export const roomCodeSchema = z.string().regex(new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`));

export const joinSchema = z.object({ name: z.string().trim().min(1).max(20) });

const id = z.string().max(64);

/** Cues are spoken over the players' own voice call, so commands carry no cue text. */
const gameCommandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SET_READY"), ready: z.boolean() }),
  z.object({ type: z.literal("REMOVE_PLAYER"), playerId: id }),
  z.object({ type: z.literal("START_GAME"), firstCueGiverId: id }),
  z.object({ type: z.literal("SELECT_TARGET"), cellId: id }),
  z.object({ type: z.literal("CUE_GIVEN") }),
  z.object({ type: z.literal("PASS_SECOND_CUE") }),
  z.object({ type: z.literal("PLACE_GUESS"), cellId: id }),
  z.object({ type: z.literal("NEXT_ROUND") }),
  z.object({ type: z.literal("SET_AWAY"), playerId: id, away: z.boolean() }),
]);
export type GameCommand = z.infer<typeof gameCommandSchema>;

/** commandId lets the server ignore a retry of something it already did. */
export const clientMessageSchema = z.object({ commandId: z.uuid(), command: gameCommandSchema });
export type ClientMessage = z.infer<typeof clientMessageSchema>;

/** REMOVED and ROOM_ENDED are messages, not close codes, because a close can take seconds to reach the browser. */
export type ServerMessage =
  | { type: "ROOM_STATE"; view: RoomView }
  | { type: "ERROR"; message: string }
  | { type: "REMOVED" }
  | { type: "ROOM_ENDED" };
