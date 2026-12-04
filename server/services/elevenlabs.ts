import type { VoiceSettings } from '../../src/types/todo.ts'

const ELEVENLABS_BASE_URL = 'https://api.elevenlabs.io/v1'

export interface SynthesizeOptions {
  text: string
  voiceId: string
  voiceSettings: VoiceSettings
}

export async function synthesizeWithElevenLabs({
  text,
  voiceId,
  voiceSettings,
}: SynthesizeOptions): Promise<ArrayBuffer> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured')
  }

  const modelId = process.env.ELEVENLABS_MODEL_ID?.trim() || 'eleven_flash_v2_5'
  const url = `${ELEVENLABS_BASE_URL}/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: modelId,
      voice_settings: voiceSettings,
    }),
    signal: AbortSignal.timeout(15000),
  })

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '')
    throw new Error(
      `ElevenLabs TTS failed (${response.status}): ${errorBody.slice(0, 200)}`,
    )
  }

  return response.arrayBuffer()
}

export async function listElevenLabsVoices(): Promise<
  Array<{ voice_id: string; name: string; category?: string; preview_url?: string }>
> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured')
  }

  const response = await fetch(`${ELEVENLABS_BASE_URL}/voices`, {
    headers: { 'xi-api-key': apiKey },
    signal: AbortSignal.timeout(10000),
  })

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '')
    throw new Error(
      `ElevenLabs voices failed (${response.status}): ${errorBody.slice(0, 200)}`,
    )
  }

  const data = (await response.json()) as {
    voices?: Array<{
      voice_id: string
      name: string
      category?: string
      preview_url?: string
    }>
  }

  return (data.voices ?? []).map((v) => ({
    voice_id: v.voice_id,
    name: v.name,
    category: v.category,
    preview_url: v.preview_url,
  }))
}
