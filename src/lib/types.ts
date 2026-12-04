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
export type RoomView = {
  code: string;
  phase: Phase;
  youId: string;
  youAreHost: boolean;
  players: (Player & { online: boolean; done: boolean })[];
  minPlayers: number;
  canStart: boolean;
  settings: Settings;
  /** Time left on the current phase's timer, or null when there's no timer. Frozen while paused. */
  remainingMs: number | null;
  paused: boolean;
  /** Only the caller's own wish; other players' wishes are never sent. */
  myWish: Wish | null;
};
