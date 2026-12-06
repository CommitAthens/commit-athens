/**
 * Emojis the matcher never returns, even when typed directly. Text that would
 * have matched one gets the next-best emoji instead. Not part of the Python
 * reference: added because moderation is deferred (PRD D10) and these are the
 * obvious ways to spoil the game. Skin tones and U+FE0F are ignored when checking.
 */
export const BLOCKED_EMOJIS: readonly string[] = [
  "🖕", // middle finger
  "🔫", // pistol
  "💣", // bomb
  "🗡", // dagger
  "⚔", // crossed swords
  "🧨", // firecracker
  "💩", // pile of poo
  "⚰", // coffin
  "⚱", // funeral urn
  "🪦", // headstone
  "☠", // skull and crossbones
  "💀", // skull
  "🩸", // drop of blood
  "🚬", // smoking
  "🍆", // aubergine
  "🍑", // peach
  "☢", // radioactive
  "☣", // biohazard
];
