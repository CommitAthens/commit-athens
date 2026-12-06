const UNIVERSITIES = [
  {
    id: "barvard",
    name: "Barvard University",
    motto: "Veritas, more or less.",
    about: [
      "Founded by accident in 1636 (the paperwork says 4:36 in the afternoon), Barvard University is one of the oldest institutions still looking for its own library. Our scholars have spent centuries asking the big questions, chiefly where the lecture hall is.",
      "Students enjoy a historic ivy-covered main hall, which they may admire from the path, and the Graduate Housing and Humanities Annex, which they may live in. The tarp on the roof is included in tuition.",
    ],
  },
  { id: "oxfudge", name: "Oxfudge University", motto: "Old, sticky and prestigious." },
  { id: "cambridge", name: "Cambridge-ish College", motto: "Close enough." },
  { id: "stanfraud", name: "Stanfraud University", motto: "Disrupting attendance since last Tuesday." },
  { id: "mitea", name: "M.I.Tea Institute of Technology", motto: "We steep ourselves in science." },
  { id: "yell", name: "Yell University", motto: "WHAT DID YOU SAY?" },
  { id: "princetont", name: "Princeton't", motto: "Just don't." },
  { id: "colum", name: "Colum-Bee-a University", motto: "Buzzing with potential." },
  { id: "sorebone", name: "Sorebone Université", motto: "Think hard, stretch first." },
  { id: "cornyell", name: "Cornyell University", motto: "Our jokes are accredited." },
  { id: "dartmoth", name: "Dartmoth College", motto: "Drawn to the light." },
  { id: "berklazy", name: "Berklazy University", motto: "We'll get to it." },
];

const SEMESTERS = [
  {
    title: "Semester 1: Foundations of Confusion",
    classes: [
      {
        name: "Introduction to Staring Out of Windows",
        credits: 6,
        instructor: "Prof. Wanda Gaze",
        schedule: "Mondays, whenever it rains",
        room: "Room with a View, 2B",
        description: "A rigorous study of looking outside while appearing to think. Students progress from single-pane windows to the dreaded bay window.",
      },
      {
        name: "Advanced Sock Disappearance Theory",
        credits: 5,
        instructor: "Dr. Otto Pair",
        schedule: "Tuesdays, spin cycle",
        room: "Basement Laundry Lab",
        description: "Where do they go? We follow one sock into the machine and report on what comes back. Bring a pair, leave with a single.",
      },
      {
        name: "The Philosophy of Reheated Pizza",
        credits: 4,
        instructor: "Prof. Mozz Arella",
        schedule: "Wednesdays, 1:00 a.m.",
        room: "Annex Microwave",
        description: "Is it still the same pizza? Covers identity, soggy crusts and the ethics of eating it cold straight from the box.",
      },
      {
        name: "Competitive Napping 101",
        credits: 3,
        instructor: "Coach D. Zing",
        schedule: "Thursdays, right after lunch",
        room: "Hall of Pillows",
        description: "Technique, endurance and waking up with no idea what year it is. The final exam is slept, not written.",
      },
      {
        name: "Pigeon Diplomacy",
        credits: 5,
        instructor: "Ambassador Coo",
        schedule: "Fridays, at the nearest bench",
        room: "Front Lawn",
        description: "Negotiating with the campus pigeons over territory and chips. No student has yet secured a lasting treaty.",
      },
      {
        name: "Underwater Basket Accounting",
        credits: 7,
        instructor: "Prof. Penny Float",
        schedule: "Saturdays, high tide",
        room: "Pool (currently empty)",
        description: "Double-entry bookkeeping for submerged wicker goods. Waterproof calculators are strongly recommended.",
      },
    ],
  },
  {
    title: "Semester 2: Applied Nonsense",
    classes: [
      "Quantum Spoon Mechanics",
      "Medieval Wi-Fi Troubleshooting",
      "Conversational Cactus",
      "The Economics of Imaginary Goats",
      "Interpretive Spreadsheet Dancing",
    ],
  },
  {
    title: "Semester 3: Deeper Into the Soup",
    classes: [
      "Thermodynamics of Cold Feet",
      "Professional Elevator Silence",
      "Ancient Roman Meme Studies",
      "Cheese Navigation Without a Map",
      "Forensic Analysis of Group Chats",
    ],
  },
  {
    title: "Semester 4: The Grand Finale (Allegedly)",
    classes: [
      "Astrophysics for Houseplants",
      "Strategic Procrastination (starts whenever)",
      "Haunted Printer Negotiation",
      "Ethics of the Last Biscuit",
      "Thesis: Why Is the Duck Here?",
    ],
  },
];

// Questions ChatGPA already knows by heart. A message containing every pattern in
// "match" gets the answer straight away; anything else goes to the live desk.
// "question" is the button under the chat.
const CHAT_ANSWERS = [
  {
    question: "Help me pass Introduction to Staring Out of Windows",
    match: [/\b(stare|staring)\b/i, /\bwindows?\b/i],
    answer: [
      "Easy! Your 5-step plan to pass Introduction to Staring Out of Windows (6 ECTS) 🪟",
      "1. Attend on Mondays, but only if it rains. Room with a View 2B. Grab the seat by the glass.",
      "2. Master the single pane: chin on hand, eyes soft, think about absolutely nothing.",
      "3. Practise the Wistful Sigh. It is worth 40% of your grade.",
      "4. When Prof. Wanda Gaze asks what you saw, whisper \"more than I expected\". Never say \"a car\".",
      "5. For the final you face the dreaded bay window. Three sides, one face. Pick a side and commit.",
      "Warning: closing the curtains is an instant fail. 🌧️",
    ].join("\n\n"),
  },
];

// Every application arrives already filled in. One answer per field is picked at
// random on each download. Latin-1 only, and short enough to fit the boxes.
const APPLICATION_ANSWERS = {
  "Full name": ["Sir Reginald Waffle III", "Brenda McSpreadsheet", "Kevin (the other one)"],
  "Age": ["19, or 74 in pigeon years", "Old enough to know better", "Between 3 and the speed of light"],
  "Email address": ["definitely.a.student@example.com", "sock.finder99@example.com", "no.reply.ever@example.com"],
  "High school attended": ["St. Elsewhere Academy for the Mildly Gifted", "The School of Hard Knocks (online)", "Hogwash High"],
  "Year you graduated": ["Last Tuesday", "2019, but emotionally 2007", "Soon, allegedly"],
  "Grade you graduated with": ["A solid maybe", "11/10 (self-assessed)", "Purple"],
  "If you were a kitchen appliance, which one would you be and why?": [
    "A toaster. I do two things at once and one of them is burnt.",
    "The mystery drawer under the oven. Nobody knows what I am for.",
  ],
  "How many ducks could you realistically supervise at once?": [
    "Four. Five if one of them is a team player.",
    "None. I was supervised by a duck once and I am still recovering.",
  ],
  "Describe the color seven without using numbers.": [
    "It is the feeling of a wet sleeve, but confident.",
    "Like beige, if beige had a secret.",
  ],
  "What is your emergency plan if the moon asks for directions?": [
    "Point at the sun, say 'ask him', and leave quickly.",
    "Hand it a map of the wrong planet and wish it luck.",
  ],
  "Which sock do you put on first, and can you defend that choice?": [
    "The left one. My lawyer has advised me to say nothing more.",
    "Whichever one I can find, which is why I am applying.",
  ],
  "Name a vegetable you no longer trust.": [
    "Celery. It knows what it did.",
    "The courgette. Nobody is that smooth by accident.",
  ],
  "You find a door in a sandwich. Do you knock?": [
    "Twice, politely. The ham may be sleeping.",
    "No. I eat around it and deny everything.",
  ],
  "Signature": ["~ a very convincing squiggle ~", "X (my other X is in the wash)"],
  "Date": ["The 32nd of Never", "Yesterday, in advance"],
};

const APPLICATION_QUESTIONS = {
  normal: [
    "Full name",
    "Age",
    "Email address",
    "High school attended",
    "Year you graduated",
    "Grade you graduated with",
  ],
  random: [
    "If you were a kitchen appliance, which one would you be and why?",
    "How many ducks could you realistically supervise at once?",
    "Describe the color seven without using numbers.",
    "What is your emergency plan if the moon asks for directions?",
    "Which sock do you put on first, and can you defend that choice?",
    "Name a vegetable you no longer trust.",
    "You find a door in a sandwich. Do you knock?",
  ],
};
