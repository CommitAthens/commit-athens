# RelationshipAdvAIsor

Parody projects from the Commit Athens Jokeathon. GaslAIght and Judge Biasworth share a conversation-to-verdict flow.

## Judge Biasworth

Open a case and send your partner the room link. Chat normally, ask a Corner Coach for a private draft, or ask the judge to rule. The judge always sides with whoever opened the room. **Run a demo** plays out a fictional argument so you can try it solo.

![A fictional conversation imported from GaslAIght into a private Judge Biasworth case, with coach cards and verdict controls](docs/judge-biasworth-demo.jpg)

```sh
cd web-judge
node server.js
```

Open <http://localhost:3000>. Node 18 or newer is required. See the [web app README](web-judge/README.md) for AI configuration and tests.

## GaslAIght

The Chrome extension can send a synced conversation to Judge Biasworth. Start the web server on port 3000, then choose **Sync history** and **Open in Judge Biasworth** in the extension. Review the most recent 12 text messages and open a private case to get a verdict or ask a coach.

See the [extension README](extension/README.md) for setup.

The repository also includes the [Allothi app](index.html) and its [presentation](presentation/index.html).
