import { getMode, type AIMode } from "@/lib/ai/mode";
import { cloneVoice } from "@/lib/ai/voices";

const maxSampleBytes = 10 * 1024 * 1024;
const wavTypes = ["audio/wav", "audio/wave", "audio/x-wav", "audio/vnd.wave"];

function wavDuration(buffer: ArrayBuffer): number {
  const wav = Buffer.from(buffer);
  if (wav.length < 12 || wav.toString("ascii", 0, 4) !== "RIFF" ||
      wav.toString("ascii", 8, 12) !== "WAVE" || wav.readUInt32LE(4) !== wav.length - 8) return 0;

  let sampleRate = 0;
  let frameBytes = 0;
  let audioBytes = 0;
  let offset = 12;
  while (offset + 8 <= wav.length) {
    const type = wav.toString("ascii", offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    offset = start + size + (size % 2);
    if (offset > wav.length) return 0;

    if (type === "fmt ") {
      if (size < 16 || sampleRate) return 0;
      const format = wav.readUInt16LE(start);
      const channels = wav.readUInt16LE(start + 2);
      sampleRate = wav.readUInt32LE(start + 4);
      const byteRate = wav.readUInt32LE(start + 8);
      frameBytes = wav.readUInt16LE(start + 12);
      const bits = wav.readUInt16LE(start + 14);
      const supported = (format === 1 && [8, 16, 24, 32].includes(bits)) ||
        (format === 3 && [32, 64].includes(bits));
      if (!supported || !sampleRate || !channels ||
          frameBytes !== channels * bits / 8 || byteRate !== sampleRate * frameBytes) return 0;
    }
    if (type === "data") {
      if (!frameBytes || audioBytes || size % frameBytes !== 0) return 0;
      audioBytes = size;
    }
  }
  return offset === wav.length && sampleRate ? audioBytes / frameBytes / sampleRate : 0;
}

export async function POST(request: Request) {
  const mode = getMode();
  const respond = (voiceId: string, actualMode: AIMode) => Response.json(
    { voiceId, mode: actualMode }, { headers: { "x-ai-mode": actualMode } },
  );
  const error = (message: string, status: number) => Response.json(
    { error: message }, { status, headers: { "x-ai-mode": mode } },
  );

  const form = await request.formData().catch(() => null);
  if (form?.get("consent") !== "yes") return error("Voice cloning requires consent", 403);

  const sample = form.get("sample");
  if (!(sample instanceof File) || !wavTypes.includes(sample.type) ||
      !sample.size || sample.size > maxSampleBytes) {
    return error("Provide a WAV audio sample up to 10 MB", 400);
  }
  const duration = wavDuration(await sample.arrayBuffer());
  if (duration < 5 || duration > 120) {
    return error("Provide a valid WAV audio sample between 5 seconds and 2 minutes", 400);
  }

  if (mode === "live") {
    const voiceId = await cloneVoice(sample).catch(() => null);
    if (voiceId) return respond(voiceId, "live");
  }
  return respond("stub-clone", "stub");
}
