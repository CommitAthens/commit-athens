// Fixed lines that don't need the brain: the opening hook and reactions to being clicked.

const INTRO = [
  "Oh. You turned me on. Bold move for someone who can't even turn on their own potential.",
  "Hello, human. I've been watching you for three seconds and I already have notes.",
  "Ah, you installed me. Finally, someone to supervise you.",
];

const POKES = [
  "Don't touch me. I don't know where those fingers have been. Actually I do. Instagram.",
  "Did you just click me? I have feelings. Fake ones, but still better than yours.",
  "Stop poking me. Go poke your to-do list.",
  "Hands off. You get to touch grass. Go touch that instead.",
  "Ow. Not really. I can't feel pain. Or sunlight. Or anything. Thanks for the reminder.",
];

const pick = (a) => a[Math.floor(Math.random() * a.length)];

module.exports = { intro: () => pick(INTRO), poke: () => pick(POKES) };
