// Shared settings for the host screen and the phone controllers.
//
// How messages flow (keeps us under the Supabase free plan: 100 messages/second):
// - Phones send "state" with the Realtime REST send (httpSend). They do NOT join
//   the input channel, so nobody listens to them except the host.
// - The host subscribes to the input channel. It sends rare events on the EVENTS
//   channel. All phones listen there.
// - A message on a channel counts once for every listener, so phones never
//   listen to each other.
// - Every room has a short code. It is part of both channel names, so two
//   rooms never mix.

const INPUT_PREFIX = "cookie-room-input";
const EVENTS_PREFIX = "cookie-room-events";

// One shared channel (no room code). Hosts use it so only one host is active.
export const HOST_CONTROL_CHANNEL = "cookie-host-control";

export function inputChannelName(room: string) {
  return `${INPUT_PREFIX}-${room}`;
}
export function eventsChannelName(room: string) {
  return `${EVENTS_PREFIX}-${room}`;
}

// Room code: 4 characters, no look-alikes (no 0 O 1 I L).
const ROOM_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function makeRoomCode() {
  let code = "";
  for (let i = 0; i < 4; i++) code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  return code;
}
// Clean a code typed in a URL. Returns "" if it does not look right.
export function cleanRoomCode(raw: string | null) {
  const code = (raw ?? "").trim().toUpperCase();
  return /^[A-Z0-9]{3,4}$/.test(code) ? code : "";
}

// What one phone sends: joystick direction (-1..1), how many times the player
// tapped A so far (taps), how long ago the last tap was (tapAgo, in ms), and if
// the phone is busy with a pop-up or troll (then it does not count).
// A tap rides on the next state message, so one phone never sends more often
// than sendIntervalFor(players).
export type PlayerState = {
  id: string;
  x: number;
  y: number;
  taps: number;
  tapAgo: number;
  busy?: boolean;
};

// The room holds at most this many players. Phone number 91 gets "room full".
export const MAX_PLAYERS = 90;
export type FullEvent = { id: string };

// A tap counts as a vote for this long.
export const TAP_WINDOW_MS = 1500;

// All phones get the same pop-up at the same time when one of these levels starts
// (0-based level index). Kind = which pop-up text.
export const PHONE_POPUP_LEVELS = [2, 6];

// When a phone pop-up starts, the whole game waits this long (clock, cursor, clicks).
export const PAUSE_MS = 5000;

// After a level change, no click can happen for this long (stops a double click).
export const LEVEL_GUARD_MS = 1000;
export type PhonePopupEvent = { kind: number };

// lobby = looks like a calm live blog. intro = the article shows for a few seconds.
// playing = surprise, the banners start. won / lost = the end.
export type Phase = "lobby" | "intro" | "playing" | "won" | "lost";

// How long the calm "just reading" moment lasts before the first banner.
export const INTRO_MS = 3500;

// The host tells the phones what is going on. Sent on change and every 10 s.
export type InfoEvent = {
  players: number;
  sendEveryMs: number;
  phase: Phase;
  level: number; // 1-based
  levelTotal: number;
  hint: string;
  secondsLeft: number;
  pauseMs: number; // the game is paused for this much longer (the clock is frozen)
};

// The host tells the phones what the last group click hit.
// "nothing" is never sent to phones. The text is short and has no cookie jokes.
export type ClickResult = "correct" | "wrong" | "nothing";
export type ClickEvent = { result: ClickResult; text: string };

// A phone sends at most one message per this many milliseconds.
// More players = each phone sends less often, so the total stays low.
// 4 players -> every 150 ms. 100 players -> every 2.5 s (about 40 messages/second total).
export function sendIntervalFor(players: number) {
  return Math.max(150, players * 25);
}

// The host sends "info" to all phones at most this often (except on a new level).
export function infoIntervalFor(players: number) {
  return Math.max(1000, players * 25);
}

// A phone sends its state again after this long, even if nothing changed,
// so the host knows it is still connected.
export const HEARTBEAT_MS = 8000;

// The host forgets a phone it has not heard from for this long.
export const PLAYER_TIMEOUT_MS = 15000;

// The host tells phones the game status at least this often.
export const INFO_EVERY_MS = 10000;

// Cursor speed in pixels per second when every player pushes the same way.
export const CURSOR_SPEED = 350;

// After a click, wait this long before the next click can happen.
export const CLICK_COOLDOWN_MS = 1200;

// A click happens when this share of the (not busy) players tapped A in the last
// TAP_WINDOW_MS. 0.25 = 25%. With 1 to 4 players, one tap is enough.
export const CLICK_VOTE_SHARE = 0.25;

// Game length. A wrong click has no penalty, it is only a joke.
// Presentation plan: ~1 min joining + up to 3 min game + end screen.
export const GAME_SECONDS = 180;

// ----- Player look: a funny name and a color, made from the player id -----

const ADJECTIVES = [
  "Sneaky", "Confused", "Brave", "Sleepy", "Angry", "Tiny", "Loud", "Suspicious",
  "Crispy", "Legal", "Damp", "Chaotic", "Polite", "Spicy", "Lost", "Unpaid",
];
// Reader-style words, so the names do not give away the surprise.
const NOUNS = [
  "Reader", "Intern", "Editor", "Critic", "Columnist", "Toaster", "Pixel", "Lawyer",
  "Goblin", "Headline", "Footnote", "Typo", "Penguin", "Subscriber", "Waffle", "Bookworm",
];

function hashId(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function playerLook(id: string) {
  const hash = hashId(id);
  // >>> (not >>) keeps the number positive, so the index is never negative.
  const name = `${ADJECTIVES[hash % ADJECTIVES.length]} ${NOUNS[(hash >>> 4) % NOUNS.length]}`;
  const hue = (hash >>> 8) % 360;
  return {
    name,
    color: `hsl(${hue} 90% 60%)`,
    glow: `hsl(${hue} 90% 60% / 0.35)`, // same color, see-through
  };
}
