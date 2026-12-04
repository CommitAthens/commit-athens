# GaslAIght extension

Jokeathon project (Commit Athens @ Sui Hub). See [../docs/PLAN.md](../docs/PLAN.md).

## Build

```bash
cd extension
npm install
npm run build      # or: npm run watch
npm run typecheck
```

## Load in Chrome

1. Go to `chrome://extensions`, enable **Developer mode**
2. **Load unpacked** → select `extension/dist`
3. Open the extension's **Options** page: paste your Claude API key, your display name, and the Instagram export zip
4. Open a chat at `instagram.com/direct/t/...` and click the GaslAIght icon (or `Alt+G`)

After a rebuild, hit the reload ↻ on the extension card and refresh the Instagram tab.

## Open a chat in Judge Biasworth

Start the [web app](../web-judge/README.md) at `http://localhost:3000`, then reload the built extension. In the extension panel, choose **Sync history**, then **Open in Judge Biasworth**. The latest 12 text messages open as a preview. Choose **Open private case** to import them and get a verdict or coach reply. Imported cases have no invite link.

## Where the TODOs are

| File | Owner | TODO |
|------|-------|------|
| `src/content/selectors.ts` | A | Verify selectors against the live Instagram DOM |
| `src/content/scrape.ts` | A | `readVisibleMessages`, `scrollAndCollect` loop |
| `src/content/forge.ts` | A | Click-to-edit, `insertBubble`, `cropToRect` |
| `src/lib/export.ts` | B | `parseExport` |
| `src/lib/merge.ts` | B | `findOverlap` |
| `src/lib/coach.ts` | B | Tune the prompt |
| `src/content/index.ts` | A+B | Real `isDone` in `onSync` |

Already working: on-demand injection, floating panel, background messaging, tab capture + download,
Claude API call, options page storage, export encoding fix.
