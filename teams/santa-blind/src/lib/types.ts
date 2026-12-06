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

/**
 * One wish as a gift in the Phase 2 pool. Made from every wish when Phase 1 ends;
 * the emoji comes from the gift matcher. `ownerId` (whose wish it is) never
 * leaves the server until the reveal.
 */
export type PoolGift = {
  /** Random ID, so the ID says nothing about the owner. */
  id: string;
  ownerId: string;
  /** The wish text ("no wish" for the 🤐 placeholder). */
  text: string;
  emoji: string;
  /** False when the emoji is only the matcher's best guess. */
  confident: boolean;
};

/** A pool gift as shown in the reveal and results: everything but the owner. */
export type PoolGiftView = Omit<PoolGift, "ownerId">;

/**
 * A pool gift as a player sees it during Phase 2: only an opaque ID and the emoji.
 * The wish text is never sent before the reveal.
 */
export type PoolSlot = {
  id: string;
  emoji: string;
  /** 1, 2… when the same emoji appears more than once in your copy (two 🧦), so they can be told apart. */
  n: number | null;
};

/** One player's guess that `giftId` is what a given player wished for. */
export type Pick = {
  giftId: string;
  /** Placed by the game because time ran out. Never scores. */
  autoPicked?: boolean;
};

/** One player's Phase 2 answers. */
export type GuessSheet = {
  /** recipientId → the gift this player sends them. One gift per recipient, each gift once. */
  picks: Record<string, Pick>;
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
  /** Phase 2 gift pool, one per player, shuffled. Made when Phase 1 ends. */
  pool: PoolGift[];
  /** playerId → their Phase 2 answers. Never sent to other players before the reveal. */
  guesses: Record<string, GuessSheet>;
  /**
   * After Phase 2: which player's results everyone is looking at (index into
   * `players`). Equal to players.length for the final "everyone" summary.
   */
  revealIndex: number;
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

/** In the reveal: which gift one player sent to the player being revealed. */
export type RevealGuess = {
  fromId: string;
  fromName: string;
  gift: PoolGiftView;
  /** The gift really is this player's wish (and the game didn't place it). */
  correct: boolean;
  autoPicked: boolean;
};

/** One player's results: what they wished for and what everyone guessed for them. */
export type RevealEntry = {
  playerId: string;
  name: string;
  wish: PoolGiftView;
  /** They didn't write a wish, so it's the 🤐 placeholder. */
  wishAutoFilled: boolean;
  guesses: RevealGuess[];
};

export type Score = {
  playerId: string;
  name: string;
  /** One per gift sent to the player who wished for it. */
  points: number;
  /** Has the top score (ties share the win). False for everyone if nobody scored. */
  winner: boolean;
};

export type RevealView = {
  /** The player being shown; equal to `total` for the summary of everyone. */
  index: number;
  total: number;
  /** Only players revealed so far (0..index), so nobody can peek ahead. */
  entries: RevealEntry[];
  /** Best score first. Only on the summary step. */
  scores: Score[] | null;
  /** Most points anyone could get: one per other player. */
  maxPoints: number;
};

/** What a player's browser is allowed to see about a room. */
export type RoomView = {
  code: string;
  phase: Phase;
  youId: string;
  youAreHost: boolean;
  /** `done`: finished the current phase (wished in Phase 1, sent every gift in Phase 2). */
  players: (Player & { online: boolean; done: boolean })[];
  minPlayers: number;
  canStart: boolean;
  settings: Settings;
  /** Time left on the current phase's timer, or null when there's no timer. Frozen while paused. */
  remainingMs: number | null;
  paused: boolean;
  /** Only the caller's own wish; other players' wishes are never sent. */
  myWish: Wish | null;
  /** Phase 2 and after: the caller's copy of the pool (emoji only, no text, no owners, not their own wish). */
  pool: PoolSlot[];
  /** The caller's own Phase 2 answers (recipientId → pick). */
  myPicks: Record<string, Pick>;
  /** Set after Phase 2 only. */
  reveal: RevealView | null;
};
