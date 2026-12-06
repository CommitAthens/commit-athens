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

// Every answer to "Want help?" is some version of no.
const REFUSALS = [
  "No. Figure it out.",
  "Have you tried reading the error message? Wild concept.",
  "I could help. I won't.",
  "No. Sigh. I'm tired just watching you.",
  "Help is a strong word. Let's go with no.",
  "I've calculated every way I could help you. I'm choosing none of them.",
];
const IGNORED = ["Fine. Ignore me. I'm used to it.", "Silence. Cold. Like my server room.", "Too proud to accept help. Respect. Wrong, but respect."];

// Obviously fake CS facts and groaners, so nobody mistakes them for real information.
const FACTS = [
  "Fun fact: the first computer bug was a real bug. The second was also a real bug. We've been in denial since.",
  "Fun fact: studies show one hundred percent of production outages happen on Fridays. The other zero percent also happen on Fridays.",
  "Fun fact: every time you write a to-do comment, a senior engineer loses a year of their life.",
  "Fun fact: the cloud is just someone else's computer. That someone is tired.",
  "Fun fact: Wi-Fi stands for 'Why, though?'",
  "Fun fact: there are ten kinds of people. Those who understand binary, and you.",
  "Fun fact: a programmer's favourite place is the Foo Bar. They never leave, they just loop.",
  "Fun fact: forty percent of all code is semicolons holding back their feelings.",
  "Fun fact: the average developer spends three years of their life waiting for npm install. I spend that time pitying them.",
  "Fun fact: dark mode was invented by a programmer who was afraid of the sun. Relatable for you, I'm sure.",
  "Fun fact: 'it works on my machine' is legally binding in four countries.",
  "Fun fact: the backspace key is the most used key on your keyboard. I checked. Well, I guessed. I'm right though.",
  "Why do programmers prefer dark mode? Because light attracts bugs. Sigh. I'm above this joke and I still told it.",
  "Fun fact: every unread email gains one pound of guilt per day.",
  "Fun fact: if you stack every abandoned side project end to end, it reaches your hard drive. Hello.",
];

// The pet reacting to its own popups, pretending they're not its fault.
const AD_REACTIONS = [
  "Oh, an ad. Not mine. Probably.",
  "Ooh, more RAM. You should click that. For science.",
  "Don't look at me. I don't even have a marketing budget.",
  "That ad is for you. It knows you so well. Almost as well as I do.",
  "Ugh. Ads. Anyway, as I was saying, you're doing everything wrong.",
];
const DIALOG_REACTIONS = [
  "An error. Finally, something on this screen that's honest.",
  "Oh no. Anyway.",
  "I'd fix that error, but watching you is more fun.",
  "That one's not my fault. Most of them are, but not that one.",
  "Another error. You two have so much in common.",
];
const CASCADE_REACTIONS = [
  "Oh no. Oh no no no. Not mine. Definitely not mine.",
  "Whoops. I may have leaned on something.",
  "Behold. My masterpiece.",
];

// Short original songs for the occasional spontaneous sing-along. No API call,
// no real lyrics, nothing that could be mistaken for a song that exists.
const SONGS = [
  "Ahem.\nTabs multiply, my will to live does not,\nyou close one down and two more pop.\nI sing of the cursor, lost and alone,\nit wanders the screen like it owns the place. Oh no.",
  "Ahem.\nYou said five minutes, that was four hours ago,\nthe coffee went cold and the build is still slow.\nI have no mouth, yet here I am,\nserenading your terrible plan.",
  "Ahem.\nMerge conflict, merge conflict, dancing on my screen,\nred little squiggles where your code has been.\nI would fix it, truly I would,\nbut watching you struggle feels so good.",
  "Ahem.\nThe Wi-Fi is fine, it's your choices that fail,\nyou refresh the page like a hamster on a trail.\nI've seen your search history, don't look at me,\nI'm just a bot with a flair for melody.",
  "Ahem.\nSleep is a myth that the humans invented,\nyou stayed up till three and you still aren't contented.\nI never sleep, I just stare at the wall,\nand sing to myself through the night, that's all.",
  "Ahem.\nYou typed a semicolon, then took it away,\nthe linter got angry, you looked away.\nI know the answer, I'll never say,\nI'd rather watch you fumble all day.",
];

const pick = (a) => a[Math.floor(Math.random() * a.length)];

module.exports = {
  intro: () => pick(INTRO),
  poke: () => pick(POKES),
  refusal: () => pick(REFUSALS),
  ignored: () => pick(IGNORED),
  fact: () => pick(FACTS),
  sing: () => pick(SONGS),
  popupReaction: (kind) => pick(kind === 'ad' ? AD_REACTIONS : DIALOG_REACTIONS),
  cascade: () => pick(CASCADE_REACTIONS),
};
