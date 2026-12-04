import type { NagRequestBody, NagResult, PersonalityId } from '../types/todo.ts'

export async function requestNag(body: NagRequestBody): Promise<NagResult> {
  const response = await fetch('/api/nag', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    throw new Error(`Nag request failed with HTTP ${response.status}`)
  }

  const contentType = response.headers.get('content-type') ?? ''

  if (contentType.includes('audio/')) {
    const rawText = response.headers.get('X-Nag-Text')
    const text = rawText ? decodeURIComponent(rawText) : `Do "${body.task}"!`
    const audioBlob = await response.blob()

    return {
      text,
      personality: body.personality,
      level: body.level ?? 1,
      audioBlob,
      source: 'elevenlabs',
    }
  }

  const data = (await response.json()) as {
    text: string
    personality: PersonalityId
    level: number
  }

  return {
    text: data.text,
    personality: data.personality ?? body.personality,
    level: data.level ?? body.level ?? 1,
    audioBlob: null,
    source: 'browser-fallback',
  }
}
