export type Phase = "lobby" | "wish" | "give" | "done";

export type Player = {
  id: string;
  name: string;
  isHost: boolean;
  joinedAt: number;
};

export type Room = {
  code: string;
  hostPlayerId: string;
  phase: Phase;
  players: Player[];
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
  players: (Player & { online: boolean })[];
  minPlayers: number;
  canStart: boolean;
};
