// The story: chapters, their palettes, the age you are in each, and what people say.
(() => {
  PC.CHAPTERS = [
    {
      id: "prologue", num: "Prologue", name: "Polychronis", age: 0,
      pal: { b1: "#fff1c9", b2: "#c6e6ff", fg: "#24405f", ac: "#ff6fa8", card: 0.62, line: 0.6 },
      say: "Kalimera! I am Polychronis, your concierge for life. [warmly] Smile, darling. Let me hear your face.",
      calm: "Hello, I am Polychronis. I help you plan the important days of your life.",
    },
    {
      id: "hatch", num: "Chapter I", name: "Hatch · Baptism", age: 1,
      pal: { b1: "#bfe4ff", b2: "#fff4df", fg: "#1d3d66", ac: "#2f8cff", card: 0.62, line: 0.6 },
      say: "A baptism! [excited] Bring both grandpas. Science will settle the name.",
      calm: "A baptism. Let us plan a calm, joyful day for the whole family.",
    },
    {
      id: "match", num: "Chapter II", name: "Match · Wedding", age: 30,
      pal: { b1: "#ffc2d4", b2: "#ffe0b5", fg: "#5e1736", ac: "#ff3d7f", card: 0.58, line: 0.55 },
      say: "A wedding! [whispers] I have already located three aunts. Do not make eye contact.",
      calm: "A wedding. Seating, speeches and music, all arranged for you.",
    },
    {
      id: "dispatch", num: "Chapter III", name: "Dispatch · Your final vacation", age: 80,
      pal: { b1: "#2a2756", b2: "#0f0e26", fg: "#ece6ff", ac: "#b49cff", card: 0.1, line: 0.18 },
      say: "Your final vacation, planned by you. Sea view, naturally. [softly] Reviews are never left.",
      calm: "Your own plan, in your own words. Take all the time you need.",
    },
    {
      id: "finale", num: "Epilogue", name: "Many years", age: 88,
      pal: { b1: "#15123a", b2: "#05040e", fg: "#f6efff", ac: "#ffc96b", card: 0.09, line: 0.16 },
      say: "Polychronis. [warmly] Many years, my friend. Many, many years.",
      calm: "Many years. Thank you for planning with us.",
    },
  ];

  // What the little person on the timeline says when you stop scrolling. [until age, funny, calm]
  PC.QUIPS = [
    [0.7, "Waaah! (Translation: hello.)", "Hello, world."],
    [3, "Whose nose is this?", "So many new faces."],
    [12, "Are we there yet?", "Growing up."],
    [19, "Ugh. Relatives.", "Finding my way."],
    [26, "Should I swipe right?", "Looking for my person."],
    [40, "I do! (Aunt Voula: FINALLY.)", "I do."],
    [60, "Who invited all these cousins?", "Family everywhere."],
    [77, "Book me the sea view.", "Planning ahead, calmly."],
    [999, "Departure: TBD. Hopefully never.", "Many years. Thank you."],
  ];
})();
