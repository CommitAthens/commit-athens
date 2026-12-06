import { Router } from 'express'
import {
  isPersonalityId,
  PERSONALITIES,
  PERSONALITY_LIST,
} from '../../src/config/personalities.ts'
import type { NagRequestBody } from '../../src/types/todo.ts'
import {
  listElevenLabsVoices,
  synthesizeWithElevenLabs,
} from '../services/elevenlabs.ts'
import { generateNagText } from '../services/nagText.ts'

export const nagRouter = Router()

/**
 * GET /api/nag/health
 * Quick status check for API keys & server readiness.
 */
nagRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    elevenLabsConfigured: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    modelId: process.env.ELEVENLABS_MODEL_ID?.trim() || 'eleven_flash_v2_5',
  })
})

/**
 * GET /api/nag/personalities
 * Returns all available nagging personalities.
 */
nagRouter.get('/personalities', (_req, res) => {
  res.json({
    personalities: PERSONALITY_LIST.map(
      ({ id, label, emoji, tagline, accentColor, voiceId }) => ({
        id,
        label,
        emoji,
        tagline,
        accentColor,
        voiceId,
      }),
    ),
  })
})

/**
 * GET /api/nag/voices
 * Lists voices from your ElevenLabs account so you can copy voice_id into personalities.ts.
 */
nagRouter.get('/voices', async (_req, res) => {
  try {
    const voices = await listElevenLabsVoices()
    res.json({ count: voices.length, voices })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch voices'
    res.status(503).json({ error: message })
  }
})

/**
 * POST /api/nag/text
 * Generates only the nag text (useful for prompt testing without using ElevenLabs credits).
 */
nagRouter.post('/text', async (req, res) => {
  const { task, personality, level = 1 } = req.body as Partial<NagRequestBody>

  if (!task || typeof task !== 'string' || !task.trim()) {
    res.status(400).json({ error: 'Missing required field: task' })
    return
  }

  if (!isPersonalityId(personality)) {
    res.status(400).json({
      error: 'Invalid personality',
      allowed: Object.keys(PERSONALITIES),
    })
    return
  }

  const safeLevel = Math.max(1, Math.floor(Number(level) || 1))
  const { text, generatedBy } = await generateNagText(
    task.trim(),
    personality,
    safeLevel,
  )

  res.json({ text, personality, level: safeLevel, generatedBy })
})

/**
 * POST /api/nag
 * Main endpoint: generates nag text and synthesizes speech with ElevenLabs.
 * - On success: returns audio/mpeg binary with X-Nag-Text header.
 * - If ElevenLabs is unconfigured or errors: returns JSON with { fallback: true, text }
 *   so the frontend can seamlessly fall back to browser speechSynthesis.
 */
nagRouter.post('/', async (req, res) => {
  const {
    task,
    personality,
    level = 1,
    voiceId,
  } = req.body as Partial<NagRequestBody>

  if (!task || typeof task !== 'string' || !task.trim()) {
    res.status(400).json({ error: 'Missing required field: task' })
    return
  }

  if (!isPersonalityId(personality)) {
    res.status(400).json({
      error: 'Invalid personality',
      allowed: Object.keys(PERSONALITIES),
    })
    return
  }

  const safeLevel = Math.max(1, Math.floor(Number(level) || 1))
  const config = PERSONALITIES[personality]
  const { text, generatedBy } = await generateNagText(
    task.trim(),
    personality,
    safeLevel,
  )

  if (!process.env.ELEVENLABS_API_KEY?.trim()) {
    res.json({
      fallback: true,
      reason: 'ELEVENLABS_API_KEY not set on server',
      text,
      personality,
      level: safeLevel,
      generatedBy,
    })
    return
  }

  try {
    const audioBuffer = await synthesizeWithElevenLabs({
      text,
      voiceId: config.elevenLabsVoiceId || voiceId || config.voiceId,
      voiceSettings: config.voiceSettings,
    })

    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('X-Nag-Text', encodeURIComponent(text))
    res.setHeader('X-Nag-Personality', personality)
    res.setHeader('X-Nag-Level', String(safeLevel))
    res.setHeader('X-Nag-Generated-By', generatedBy)
    res.setHeader(
      'Access-Control-Expose-Headers',
      'X-Nag-Text, X-Nag-Personality, X-Nag-Level, X-Nag-Generated-By',
    )
    res.send(Buffer.from(audioBuffer))
  } catch (error) {
    console.error('[POST /api/nag] ElevenLabs error, returning fallback:', error)
    res.json({
      fallback: true,
      reason: error instanceof Error ? error.message : 'ElevenLabs request failed',
      text,
      personality,
      level: safeLevel,
      generatedBy,
    })
  }
})
