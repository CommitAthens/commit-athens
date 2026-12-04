/** Game-wide constants. See docs/PRD.md for where each comes from. */

/** Room codes avoid look-alike characters (0/O, 1/I/L) so they're easy to read aloud. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 5;

export const MIN_PLAYERS = 3;
/** Safety cap only. The real group-size limit is deferred (PRD D4). */
export const MAX_PLAYERS = 30;

export const NAME_MAX = 20;

/** A room (and every session in it) expires after this long without activity. */
export const ROOM_TTL_SECONDS = 2 * 60 * 60;

/** A player counts as online if their page polled within this window. */
export const ONLINE_WINDOW_MS = 8_000;

/** How often the room page asks the server for fresh state. */
export const POLL_INTERVAL_MS = 1_500;

/** Create/join attempts allowed per IP per minute (guards against code guessing). */
export const RATE_LIMIT_PER_MINUTE = 20;

export const SESSION_COOKIE = "sb_session";
