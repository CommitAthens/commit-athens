export type Phase = "lobby" | "wish" | "give" | "done";

export type Player = {
  id: string;
  name: string;
  isHost: boolean;
  joinedAt: number;
};

export type Settings = {
  timerEnabled: boolean;
  /** Length of each timed phase. */
  phaseSeconds: number;
};

export type Wish = {
  text: string;
  /** The player pressed Done. Drafts (done = false) still count when the phase ends. */
  done: boolean;
  /** Filled in by the game because the player left it empty. */
  autoFilled?: boolean;
  updatedAt: number;
};

/** A gift one player typed for another. The emoji is always worked out on the server. */
export type Gift = {
  text: string;
  emoji: string;
  /** False when the emoji is only the matcher's best guess. */
  confident: boolean;
  /** Picked by the game because the giver left it empty when Phase 2 ended (FR17). */
  autoPicked?: boolean;
  updatedAt: number;
};

/** Everything one player gives in Phase 2. */
export type GiveSheet = {
  /** recipientId → gift. Drafts count when the phase ends. */
  gifts: Record<string, Gift>;
  /** The player pressed Done. */
  done: boolean;
};

export type Room = {
  code: string;
  hostPlayerId: string;
  phase: Phase;
  players: Player[];
  settings: Settings;
  /** When the current phase's timer runs out (epoch ms); null when there's no timer. */
  phaseEndsAt: number | null;
  /** Set while the host is away: the timer is frozen from this moment. */
  pausedAt: number | null;
  /** playerId → wish. Never sent to other players. */
  wishes: Record<string, Wish>;
  /** giverId → what they give. Never sent to other players. */
  gives: Record<string, GiveSheet>;
  createdAt: number;
  startedAt: number | null;
  /** Incremented on every write; used for compare-and-set updates. */
  version: number;
};

export type Session = {
  token: string;
  code: string;
  playerId: string;
};

/** What a player's browser is allowed to see about a room. */
/** Sent once the game is over (phase "done"): everything, for everyone. */
export type Results = {
  /** Join order. `wish` is null for a player who wished nothing. Points go to givers. */
  players: {
    id: string;
    name: string;
    wish: { text: string; emoji: string | null } | null;
    points: number;
    /** Top scorer (ties share it). Nobody wins when nobody scored. */
    winner: boolean;
  }[];
  gifts: {
    from: string;
    to: string;
    text: string;
    emoji: string;
    confident: boolean;
    autoPicked: boolean;
    /** Matches what the recipient wished for: one point to the giver. */
    correct: boolean;
  }[];
};

export type RoomView = {
  code: string;
  phase: Phase;
  youId: string;
  youAreHost: boolean;
  /** `done`: finished the current phase (wished in Phase 1, gave in Phase 2). */
  players: (Player & { online: boolean; done: boolean })[];
  minPlayers: number;
  canStart: boolean;
  settings: Settings;
  /** Time left on the current phase's timer, or null when there's no timer. Frozen while paused. */
  remainingMs: number | null;
  paused: boolean;
  /** Only the caller's own wish; other players' wishes are never sent. */
  myWish: Wish | null;
  /** Only the gifts the caller gives (recipientId → gift); nobody else's are sent. */
  myGifts: Record<string, Gift>;
  /** Only once the game is over; null before, so nobody sees wishes or gifts early. */
  results: Results | null;
};
