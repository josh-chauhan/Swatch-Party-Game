export type PlayerId = string;
/** Row letter A-P plus column 1-30, e.g. "K25". */
export type CellId = string;

export type GamePhase =
  | "LOBBY"
  | "DRAW_CARD"
  | "ONE_WORD_CUE"
  | "FIRST_GUESSES"
  | "TWO_WORD_CUE"
  | "SECOND_GUESSES"
  | "SCORING"
  | "FINISHED";

/** Safe to show everyone. Session credentials live outside the game state. */
export interface Player {
  id: PlayerId;
  displayName: string;
  colorId: string;
  score: number;
  ready: boolean;
  /** Skipped by the host, usually after dropping out. Keeps their seat and points, and may come back. */
  away: boolean;
  /** The last round they gave cues in, 0 if none. Settles ties. */
  lastCueRound: number;
}

export interface Guess {
  playerId: PlayerId;
  cellId: CellId;
}

export interface Card {
  id: string;
  choices: CellId[];
}

export interface PublicRound {
  number: number;
  cueGiverId: PlayerId;
  /** In the order placed. */
  guesses: Guess[];
  /** Null until scoring. The only public field that may name the target. */
  reveal: { targetCellId: CellId; scoreChanges: Record<PlayerId, number> } | null;
}

/** Server and current cue giver only. */
export interface RoundSecret {
  card: Card;
  targetCellId: CellId | null;
}

export interface PublicGameState {
  phase: GamePhase;
  hostId: PlayerId;
  /** Clockwise seating order, which is the order they joined. */
  players: Player[];
  round: PublicRound | null;
  winnerId: PlayerId | null;
}

/** Authoritative server state. Secrets sit beside the public part, never inside it. */
export interface GameState {
  public: PublicGameState;
  secret: {
    round: RoundSecret | null;
    /** Next draw first. */
    deck: Card[];
  };
}

/** What one player's device receives. */
export interface RoomView {
  code: string;
  you: PlayerId;
  game: PublicGameState;
  connectedIds: PlayerId[];
  /** Only the current cue giver gets this. */
  secret: RoundSecret | null;
}
