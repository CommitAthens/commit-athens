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

/** Phase 1: wishes have a strict limit (PRD D9). */
export const WISH_MAX = 20;
/** Stored for a player whose wish is still empty when Phase 1 ends (PRD FR17). */
export const NO_WISH_TEXT = "🤐 (no wish)";

/** Timer choices the host can pick in the lobby (seconds per phase). */
export const TIMER_OPTIONS_SECONDS = [60, 120, 180, 300];
/** Default timer per phase (PRD D6). */
export const DEFAULT_PHASE_SECONDS = 120;
/** Whether new rooms start with the timer on. The host can turn it off in the lobby. */
export const TIMER_DEFAULT_ON = true;
/** Submissions that arrive just after the deadline still count (PRD H12). */
export const SUBMIT_GRACE_MS = 1_500;
/* ---- Gift → emoji matcher (src/lib/gift-emoji). Change behavior here, not in the UI. ---- */

/** Max length of a typed gift. Same rule as wishes (D9), counted in graphemes. */
export const GIFT_MAX = WISH_MAX;
/** Returned for empty input, or when nothing at all can be matched. */
export const GIFT_FALLBACK_EMOJI = "🎁";
/** Fuzzy similarity (0–1) a match needs to count as confident. Below it, the emoji is a guess. */
export const GIFT_MATCH_THRESHOLD = 0.75;
/** Shown next to the emoji when the match is a guess. */
export const GIFT_LOW_CONFIDENCE_MESSAGE = "Interesting choice of a gift, no guarantees";
/** Set to false to hide the message everywhere (the match is still marked not confident). */
export const GIFT_SHOW_LOW_CONFIDENCE_MESSAGE = true;
/** How long typing must pause before the emoji preview updates, so it doesn't flicker per letter. */
export const GIFT_PREVIEW_DELAY_MS = 250;
/** Shows a "try typing a gift" box on the Phase 2 placeholder until giving gifts is built. */
export const GIFT_TRY_IT_ENABLED = true;
