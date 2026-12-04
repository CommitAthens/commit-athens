// Annoyance level: scales how often ads, dialogs, sounds and popup comments happen.
// ANNOYANCE=mild|spicy|unhinged in .env (spicy by default); ⌃⌥U cycles it live.

const LEVELS = {
  //          seconds between ads / dialogs   chance per event
  mild: { ad: [90, 150], dialog: [120, 200], sfx: 0.3, react: 0.2 },
  spicy: { ad: [40, 80], dialog: [60, 110], sfx: 0.6, react: 0.35 },
  unhinged: { ad: [15, 30], dialog: [20, 40], sfx: 0.9, react: 0.5 },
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
