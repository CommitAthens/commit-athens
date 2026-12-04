import 'dotenv/config'
import express from 'express'
import { nagRouter } from './routes/nag.ts'

const app = express()
const port = Number(process.env.PORT) || 3001

app.use(express.json())

app.use('/api/nag', nagRouter)

app.listen(port, () => {
  const hasElevenLabs = Boolean(process.env.ELEVENLABS_API_KEY?.trim())
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim())

  console.log(`[crashout-api] Listening on http://localhost:${port}`)
  console.log(
    `[crashout-api] ElevenLabs: ${hasElevenLabs ? 'ready' : 'NOT SET (browser speech fallback active)'}`,
  )
  console.log(
    `[crashout-api] Gemini: ${hasGemini ? 'ready' : 'NOT SET (using personality templates)'}`,
  )
})
