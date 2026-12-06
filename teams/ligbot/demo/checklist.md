# Pre-demo checklist (Philip's MacBook)

Do the top section once, ~30 min before. Do "Right before going on" when the team before us starts.

## Once, ~30 min before

- [ ] `git pull` on `main`, then `cd app && npm install`.
- [ ] Screen Recording and Accessibility are granted to Electron. Check: `npm start` logs `[perm] screen recording: granted, accessibility: true`.
- [ ] Claude Code is logged in: `claude -p "say hi"` replies in a few seconds.
- [ ] `app/.env` has `VOICE=eleven`, the ElevenLabs key and the voice ID. Quota on 2026-12-04 20:40: 56 / 10,000 chars used. One full run costs ~3,000. Rehearse with `VOICE=say` except for one final run.
- [ ] Demo accounts only: a demo email inbox and a demo Instagram, logged in, in their own browser window. Nothing real on the projector.
- [ ] Close private tabs, WhatsApp, Discord, Messages, Mail (the real one) and this vault.
- [ ] Rehearse the full script once with a timer, on this exact laptop.
- [ ] Backup video: run 60–90 s of the demo and **film the screen with a phone** (macOS screen recording doesn't capture the app's audio). AirDrop it to the laptop, and keep it ready in QuickTime.

## Right before going on

- [ ] Charger plugged in. `caffeinate -d` running in a spare terminal.
- [ ] Display set to **Mirror** (System Settings → Displays). The app only watches and lives on the primary display, so an extended screen breaks it.
- [ ] Sound output set to the venue speakers (HDMI). Volume around 70%, tested with one roast.
- [ ] Focus / Do Not Disturb on. Notifications off.
- [ ] Wi-Fi connected. Phone hotspot ready as backup.
- [ ] Terminal in `hack/app` with `VOICE=eleven npm start` typed and **not** run yet.
- [ ] Hotkey card (top of `demo/script.md`) printed or on a phone next to the laptop.
