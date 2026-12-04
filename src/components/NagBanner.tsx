import { PERSONALITIES } from '../config/personalities.ts'
import type { NagResult, PersonalityId } from '../types/todo.ts'
import { BeanAvatar } from './BeanAvatar.tsx'

interface NagBannerProps {
  selectedPersonality: PersonalityId
  currentNag: NagResult | null
  isSpeaking: boolean
  isMuted: boolean
  panicLevel: 0 | 1 | 2
  onToggleMute: () => void
  onStop: () => void
  onReplay: () => void
}

export function NagBanner({
  selectedPersonality,
  currentNag,
  isSpeaking,
  isMuted,
  panicLevel,
  onToggleMute,
  onStop,
  onReplay,
}: NagBannerProps) {
  const activePersona = PERSONALITIES[selectedPersonality]

  const quote =
    currentNag?.text ??
    activePersona.templates[0].replace('{task}', 'your next task')

  return (
    <div
      className={`bg-light-surface-container-lowest cloud-card rounded-xl p-gutter-lg flex flex-col gap-gutter-md transition-all ${
        panicLevel === 2 ? 'ring-4 ring-light-secondary animate-alarm-pulse' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <span className="bg-light-primary-container rounded-full px-gutter-md py-gutter-xs font-label text-label-md text-light-on-primary-container flex items-center gap-gutter-xs">
          <span className="material-symbols-outlined material-fill">
            graphic_eq
          </span>
          <span>
            {currentNag?.source === 'elevenlabs'
              ? 'ElevenLabs Live Nag'
              : isSpeaking
                ? 'Nagging Live!'
                : 'ElevenLabs Voice Stage'}
          </span>
        </span>
        <span className="bg-sunny rounded-full px-gutter-md py-gutter-xs font-mono text-mono-md text-ink">
          Voice: {activePersona.voiceName} ({activePersona.label})
        </span>
      </div>

      {/* Cute Reactive Lineless Bean Illustration */}
      <div className="bg-light-surface-container-low rounded-lg overflow-hidden aspect-[4/3] max-h-64 w-full flex items-center justify-center relative">
        <BeanAvatar
          personality={selectedPersonality}
          panicLevel={panicLevel}
          isSpeaking={isSpeaking}
        />
        {panicLevel === 2 && (
          <span className="absolute top-3 right-3 bg-light-error text-light-on-error rounded-full px-gutter-sm py-1 font-mono text-label-md animate-bounce">
            PANIC!!
          </span>
        )}
      </div>

      {/* Soft Speech Bubble */}
      <div className="bg-light-surface-container-low rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
        <p className="font-title text-title-md text-ink text-pretty">
          “{quote}”
        </p>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs">
          {/* Equalizer bars */}
          <div className="flex items-end gap-gutter-xs h-7">
            {[16, 26, 20, 28, 14].map((height, idx) => (
              <span
                key={idx}
                style={{
                  height: `${height}px`,
                  animationDelay: `${idx * 90}ms`,
                }}
                className={`w-1.5 bg-light-primary rounded-full ${
                  isSpeaking ? 'animate-eq' : 'opacity-40'
                }`}
              />
            ))}
            <span className="font-mono text-label-md text-light-on-surface-variant ml-gutter-xs">
              {isSpeaking
                ? 'SPEAKING...'
                : currentNag
                  ? `LEVEL ${currentNag.level}`
                  : 'READY'}
            </span>
          </div>

          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={onToggleMute}
              className="bg-light-surface-container-lowest text-ink squish-btn rounded-full p-2 flex items-center justify-center cursor-pointer"
              title={isMuted ? 'Unmute audio' : 'Mute audio'}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            >
              <span className="material-symbols-outlined material-fill">
                {isMuted ? 'volume_off' : 'volume_up'}
              </span>
            </button>

            {isSpeaking ? (
              <button
                type="button"
                onClick={onStop}
                className="bg-light-secondary text-light-on-secondary squish-btn rounded-full px-gutter-md py-gutter-xs font-label text-label-md flex items-center gap-gutter-xs cursor-pointer"
              >
                <span className="material-symbols-outlined material-fill">
                  stop
                </span>
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onReplay}
                disabled={!currentNag}
                className="bg-light-primary text-light-on-primary squish-btn rounded-full px-gutter-md py-gutter-xs font-label text-label-md flex items-center gap-gutter-xs cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined material-fill">
                  volume_up
                </span>
                <span>Replay Nag</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
