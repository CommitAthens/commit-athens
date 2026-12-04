// Roast a screenshot file without Electron: `npm run try-roast -- path/to/shot.png`
// For testing the personality prompt. Converts to a ~1280 px JPEG with macOS `sips`, roasts it, speaks it.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), quiet: true });
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { roast } = require('../src/brain');
const { speak } = require('../src/voice');

async function main() {
  const input = process.argv[2];
  if (!input) {
    console.error('usage: npm run try-roast -- <screenshot.png|jpg> [--quiet]');
    process.exit(1);
  }
  const jpg = path.join(os.tmpdir(), `try-roast-${Date.now()}.jpg`);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-Z', '1280', input, '--out', jpg], { stdio: 'ignore' });
  const result = await roast(fs.readFileSync(jpg).toString('base64'), []);
  fs.unlinkSync(jpg);
  console.log(JSON.stringify(result, null, 2));
  if (process.argv.includes('--quiet')) return;
  const voice = await speak(result.line);
  if (!voice) return;
  const out = path.join(os.tmpdir(), `try-roast.${voice.mime === 'audio/mpeg' ? 'mp3' : 'wav'}`);
  fs.writeFileSync(out, voice.audio);
  execFileSync('afplay', [out]);
}

main();
