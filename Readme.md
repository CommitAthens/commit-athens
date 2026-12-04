# commitathens

**UniRandom**: find a completely random university.

Open `index.html` in a browser. No install or build step.

- Pick from a list of parody universities. Only Barvard University works.
- The campus page has a description of the university and four semesters of very questionable classes. Semester 1 classes can be clicked for details.
- "Apply now" downloads a fillable PDF application.
- "Upload completed PDF" accepts any PDF (nothing is actually uploaded or read) and shows your acceptance letter. Closing it logs you into the student portal.
- In the portal, Advanced Sock Disappearance Theory is a 3-level find-the-sock game. Find all three to pass the class. Progress resets when the page is reloaded.
- ChatGPA, a study assistant, sits beside the portal. It answers live using Claude.

## Running with ChatGPA

You need Node and the [Claude Code](https://claude.com/claude-code) CLI, logged in.

```
node server.js
```

Then open http://localhost:8000. Messages count against your own Claude usage. The server only listens on your computer, and Claude runs with all tools switched off. Opening `index.html` directly still works, but ChatGPA stays asleep. `PORT` and `CHAT_MODEL` (default `haiku`) can be changed with environment variables.
