# Polychronis demo cache

Set the provider keys and voice IDs from `.env.example` in `.env.local`. Start the production server in live mode, then run the recorder in a second terminal.

```sh
AI_MODE=live npm run build && AI_MODE=live npm start
```

This checkout needs `AI_MODE=live npx next start` in place of `AI_MODE=live npm start`.

```sh
npm run demo:record
npm run demo:record -- --record
```

The first command previews the request and cache path for each demo call. The second uses a running server at `http://localhost:3000`. Use `--base` for another server URL and `--force` to replace existing recordings. Keep the recorder and server on the same TTS voice and model settings so their cache keys match.

The face-to-voice step records the designed voice preview and a fixed TTS line using the configured demo voice. The Respect Mode eulogy is generated locally by its route in all modes and has no cache file.

Commit the generated cache files so the demo can replay with `AI_MODE=cached` without provider access.
