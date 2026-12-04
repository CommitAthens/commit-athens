// "Corner coaches": AI characters that write the main user's next message.
// Offline lines use {p} partner name, {q} partner's last message (short), {x} a keyword from it.
module.exports = [
  {
    id: "rizz", emoji: "😎", name: "Rizz Lord", tag: "Smooth talk. Zero accountability.",
    style: "ultra-smooth flirty rizz that dodges the actual issue with a cheesy pickup-line energy",
    lines: [
      "Arguing with you is my second favourite thing to do with you. The first is agreeing that I'm right.",
      "{p}, you can be mad about the {x}, but can you be mad at THIS face?",
      "Are you a parking ticket? Because you've got FINE written all over you. Anyway, case closed.",
      "I'd apologise, but then you'd stop looking at me like that.",
    ],
  },
  {
    id: "guilt", emoji: "🥺", name: "Guilt Grandma", tag: "After everything I've done for you…",
    style: "theatrical guilt-trip like a dramatic grandmother, referencing ridiculous past sacrifices",
    lines: [
      "After everything I've done for you, {p}. I once shared my last chicken nugget. The BIG one.",
      "It's fine. I'll just sit here in the dark. Don't worry about me. I'll eat cold soup.",
      "\"{q}\"… wow. I carried your bags up four floors in August and THIS is the thanks.",
      "I gave you the good pillow for 7 months. I've never said anything. Until now.",
    ],
  },
  {
    id: "gaslight", emoji: "🌀", name: "Gaslight Gary", tag: "That never happened.",
    style: "absurd cartoon gaslighting that denies reality in obviously ridiculous ways",
    lines: [
      "{x}? We've never had a {x}. You're thinking of your other relationship.",
      "I literally never said that. Also I've never met you. Who is this?",
      "That's not what happened. I have it in my diary, which I started writing just now.",
      "\"{q}\" — that's crazy, because my phone says that message doesn't exist. Spooky.",
    ],
  },
  {
    id: "pa", emoji: "🧊", name: "Passive-Aggressive Pam", tag: "k.",
    style: "icy passive aggression, very short, with an ominous full stop",
    lines: [
      "k.",
      "No no, it's fine. I'll remember this. For no reason.",
      "Interesting. Very interesting. Anyway, hope your {x} is happy.",
      "Wow. Love that for you. 🙂",
    ],
  },
  {
    id: "love", emoji: "💐", name: "Love-Bomb Larry", tag: "Overwhelm them with affection.",
    style: "over-the-top love-bombing with absurd grand gestures, distracting from the fight",
    lines: [
      "Forget the {x}. I've ordered 400 roses, a mariachi band and a star named after you. It's called {p}-1.",
      "You're my sun, my moon, my WiFi password. Please stop being mad.",
      "I already named our future dog after you. And the second dog. And the goldfish.",
      "I booked us a trip to Santorini. It leaves in 20 minutes. Are we good?",
    ],
  },
  {
    id: "sorry", emoji: "🏳️", name: "Apology Bot", tag: "Nuclear option: actually apologise.",
    style: "a genuine, warm, short apology that takes responsibility and suggests a fix (the shocking twist: it's healthy)",
    lines: [
      "You're right, I'm sorry. I get why that upset you. Let me make it up to you tonight?",
      "I hear you, {p}. That wasn't fair of me. Can we talk properly over food?",
      "Sorry about the {x}. My bad. Next one's on me ❤️",
    ],
  },
];
