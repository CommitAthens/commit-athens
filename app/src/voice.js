// Voice: line -> audio bytes.
// ElevenLabs only when VOICE=eleven (the free tier is ~10k characters, about 80 roasts: save it for rehearsal and the demo).
// Otherwise the macOS `say` command.

const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

async function elevenLabs(line) {
  const voice = process.env.ELEVENLABS_VOICE_ID;
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: line, model_id: process.env.ELEVENLABS_MODEL || 'eleven_flash_v2_5' }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return { audio: Buffer.from(await res.arrayBuffer()), mime: 'audio/mpeg' };
}

function macSay(line) {
  return new Promise((resolve, reject) => {
    const file = path.join(os.tmpdir(), `nuisance-${Date.now()}.wav`);
    // WAV, because Chromium can't play the AIFF that `say` writes by default.
    execFile('say', ['-v', process.env.SAY_VOICE || 'Daniel', '-r', '190', '--file-format=WAVE', '--data-format=LEI16@22050', '-o', file, line], (e) => {
      if (e) return reject(e);
      const audio = fs.readFileSync(file);
      fs.unlink(file, () => {});
      resolve({ audio, mime: 'audio/wav' });
    });
  });
}

// Fixed lines (intro, pokes) are cached on disk per voice, so they cost ElevenLabs characters only once.
const CACHE_DIR = path.join(__dirname, '..', '.voice-cache');
function cachePath(line, eleven) {
  const key = require('crypto').createHash('sha1').update(`${eleven ? process.env.ELEVENLABS_VOICE_ID : 'say'}|${line}`).digest('hex');
  return path.join(CACHE_DIR, `${key}.${eleven ? 'mp3' : 'wav'}`);
}

// speak(line, { cache }) -> { audio: Buffer, mime } or null if every voice failed.
async function speak(line, { cache = false } = {}) {
  const t0 = Date.now();
  const eleven = Boolean(process.env.VOICE === 'eleven' && process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID);
  const file = cache && cachePath(line, eleven);
  if (file && fs.existsSync(file)) return { audio: fs.readFileSync(file), mime: eleven ? 'audio/mpeg' : 'audio/wav' };
  try {
    const out = eleven ? await elevenLabs(line) : await macSay(line);
    if (eleven) console.log(`[voice] ElevenLabs used ${line.length} chars`);
    console.log(`[voice] ${Date.now() - t0} ms (${out.mime})`);
    if (file) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      fs.writeFileSync(file, out.audio);
    }
    return out;
  } catch (e) {
    console.error('[voice] failed:', e.message);
    try {
      return await macSay(line);
    } catch {
      return null;
    }
  }
}

module.exports = { speak };
