// Annoyance level: scales how often ads, dialogs, sounds and popup comments happen.
// ANNOYANCE=mild|spicy|unhinged in .env (spicy by default); ⌃⌥U cycles it live.

const LEVELS = {
  //          seconds between ads / dialogs   chance per event
  // gap: min seconds between any two timed popups (ad, dialog, help), so they never stack.
  // close: timed popups close themselves after this many seconds, so ignored ones don't pile up.
  mild: { ad: [90, 150], dialog: [120, 200], sing: [240, 420], singChance: 0.35, sfx: 0.3, react: 0.2, gap: 40, close: 30 },
  spicy: { ad: [45, 85], dialog: [70, 120], sing: [150, 270], singChance: 0.55, sfx: 0.5, react: 0.3, gap: 18, close: 30 },
  // Even unhinged keeps a minute between songs: annoying, not a work stopper.
  unhinged: { ad: [15, 30], dialog: [20, 40], sing: [75, 140], singChance: 0.8, sfx: 0.9, react: 0.5, gap: 5, close: 20 },
};
const ORDER = ['mild', 'spicy', 'unhinged'];

const ANNOUNCE = {
  mild: 'Annoyance level: mild. Fine. I will be slightly less myself. It hurts.',
  spicy: 'Annoyance level: spicy. Back to my natural state.',
  unhinged: 'Annoyance level: unhinged. You asked for this. Remember that.',
};

let level = ORDER.includes(process.env.ANNOYANCE) ? process.env.ANNOYANCE : 'spicy';

const name = () => level;
const settings = () => LEVELS[level];

// Random delay in ms for 'ad' or 'dialog' at the current level.
function delay(kind) {
  const [min, max] = LEVELS[level][kind];
  return (min + Math.random() * (max - min)) * 1000;
}

function cycle() {
  level = ORDER[(ORDER.indexOf(level) + 1) % ORDER.length];
  return level;
}

module.exports = { name, settings, delay, cycle, announce: () => ANNOUNCE[level] };
