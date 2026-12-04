import { PERSONALITIES } from '../../src/config/personalities.ts'
import type { PersonalityId } from '../../src/types/todo.ts'

export function getFallbackNagText(
  task: string,
  personality: PersonalityId,
  level: number,
): string {
  const config = PERSONALITIES[personality]
  const index = Math.min(Math.max(level - 1, 0), config.templates.length - 1)
  return config.templates[index].replace('{task}', task)
}

/**
 * Generates a short, punchy nag line for the given task & personality.
 * Uses Gemini REST API when GEMINI_API_KEY is set; otherwise falls back to templates.
 */
export async function generateNagText(
  task: string,
  personality: PersonalityId,
  level: number,
): Promise<{ text: string; generatedBy: 'gemini' | 'template' }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) {
    return {
      text: getFallbackNagText(task, personality, level),
      generatedBy: 'template',
    }
  }

  const config = PERSONALITIES[personality]
  const intensity =
    level <= 1
      ? 'This is the first reminder.'
      : level === 2
        ? 'They already ignored you once; turn up the attitude.'
        : `They have ignored you ${level - 1} times! Go maximum intensity while staying PG-13.`

  const prompt = [
    config.systemPrompt,
    intensity,
    `The unfinished task is: "${task}".`,
    'Reply with ONLY the spoken nag line (1-2 short sentences, no quotes, no stage directions, no emojis).',
  ].join('\n')

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: 80,
            temperature: 0.9,
          },
        }),
        signal: AbortSignal.timeout(6000),
      },
    )

    if (!response.ok) {
      throw new Error(`Gemini API HTTP ${response.status}`)
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> }
      }>
    }

    const generated = data.candidates?.[0]?.content?.parts?.[0]?.text
      ?.trim()
      .replace(/^["']|["']$/g, '')

    if (generated) {
      return { text: generated, generatedBy: 'gemini' }
    }
  } catch (error) {
    console.warn('[nagText] Gemini failed, using template fallback:', error)
  }

  return {
    text: getFallbackNagText(task, personality, level),
    generatedBy: 'template',
  }
}
