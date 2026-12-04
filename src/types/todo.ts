export type PersonalityId =
  | 'happy'
  | 'sad'
  | 'supportive'
  | 'passive_aggressive'
  | 'angry'
  | 'micromanager'

export interface TodoItem {
  id: string
  title: string
  /** Duration in seconds selected when creating the task */
  durationSeconds: number
  /** Timestamp (ms) when the next nag should fire */
  dueAt: number
  completed: boolean
  /** Escalation level: increments every time this task triggers a nag */
  nagCount: number
  createdAt: number
}

export interface NagRequestBody {
  task: string
  personality: PersonalityId
  /** Escalation level (1 = first reminder, 2 = getting impatient, 3+ = maximum nag) */
  level?: number
  /** Optional override for ElevenLabs voice ID */
  voiceId?: string
}

export interface NagResult {
  text: string
  personality: PersonalityId
  level: number
  audioBlob: Blob | null
  source: 'elevenlabs' | 'browser-fallback'
}

export interface VoiceSettings {
  stability: number
  similarity_boost: number
  style?: number
}

export interface PersonalityConfig {
  id: PersonalityId
  label: string
  voiceName: string
  elevenLabsVoiceId: string
  icon: string
  iconColorClass: string
  emoji: string
  tagline: string
  accentColor: string
  /** Default ElevenLabs voice ID (override anytime via GET /api/nag/voices) */
  voiceId: string
  voiceSettings: VoiceSettings
  systemPrompt: string
  /** Fallback templates indexed by escalation level (0 = level 1, 1 = level 2, 2 = level 3+) */
  templates: [string, string, string]
  /** Final dramatic line shown on the Crashout screen */
  crashoutLine: string
}
