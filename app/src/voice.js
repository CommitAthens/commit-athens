// Voice: line -> audio bytes.
// ElevenLabs when a key is set; otherwise the macOS `say` command, so the app works before the key arrives.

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

// speak(line) -> { audio: Buffer, mime } or null if every voice failed.
async function speak(line) {
  const t0 = Date.now();
  try {
    const out = process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID ? await elevenLabs(line) : await macSay(line);
    console.log(`[voice] ${Date.now() - t0} ms (${out.mime})`);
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
