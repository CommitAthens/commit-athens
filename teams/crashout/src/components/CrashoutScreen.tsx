import { useState } from 'react'
import { PERSONALITIES } from '../config/personalities.ts'
import type { PersonalityId } from '../types/todo.ts'

interface CrashoutScreenProps {
  personality: PersonalityId
  triggeringTask: string | null
  completedCount: number
  totalCount: number
  onTryAgain: () => void
}

const CRASH_BEAN_COLORS: Record<PersonalityId, { body: string; highlight: string }> = {
  happy: { body: '#FFD93D', highlight: '#FFF1A6' },
  sad: { body: '#7EC8E3', highlight: '#BBE6F5' },
  supportive: { body: '#6EE7B7', highlight: '#B5F6DC' },
  passive_aggressive: { body: '#FF85A1', highlight: '#FFC0CF' },
  angry: { body: '#FF5C5C', highlight: '#FFA8A8' },
  micromanager: { body: '#8E9CE6', highlight: '#C6CEFA' },
}

export function CrashoutScreen({
  personality,
  triggeringTask,
  completedCount,
  totalCount,
  onTryAgain,
}: CrashoutScreenProps) {
  const [replayKey, setReplayKey] = useState(0)
  const persona = PERSONALITIES[personality]
  const colors = CRASH_BEAN_COLORS[personality]

  return (
    <div className="fixed inset-0 z-50 crashout-stage overflow-y-auto">
      <main
        key={replayKey}
        className="min-h-screen w-full flex flex-col items-center justify-between px-page-margin py-gutter-md anim-shake"
      >
        {/* Top Status Row */}
        <header className="w-full max-w-6xl flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="bg-light-error-container rounded-full px-gutter-lg py-gutter-xs flex items-center gap-gutter-sm text-light-on-error-container">
            <span className="material-symbols-outlined material-fill">skull</span>
            <span className="font-mono text-mono-md tabular-nums">
              0 / 3 BEAN LIVES LEFT
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {triggeringTask && (
              <span className="bg-light-secondary-container text-light-on-secondary-container rounded-full px-gutter-md py-gutter-xs font-label text-label-md">
                Fatal Task: <strong>{triggeringTask}</strong>
              </span>
            )}
            <span className="bg-light-primary-container text-light-on-primary-container rounded-full px-gutter-md py-gutter-xs font-mono text-mono-md tabular-nums">
              SAVED {completedCount} / {totalCount}
            </span>
            <button
              type="button"
              onClick={() => setReplayKey((k) => k + 1)}
              className="bg-light-surface-container-lowest text-light-secondary rounded-full px-gutter-md py-gutter-xs font-label text-label-md flex items-center gap-gutter-xs hover:bg-light-secondary-container cursor-pointer squish-btn"
            >
              <span className="material-symbols-outlined">replay</span>
              <span>Replay Crash</span>
            </button>
          </div>
        </header>

        {/* Colossal 2-Line Crashout Headline Slamming Onto the Animated Bean */}
        <section className="w-full max-w-6xl flex-1 flex flex-col items-center justify-center py-gutter-md">
          <div className="relative z-20 text-center pointer-events-none select-none w-full">
            <h1 className="anim-mega-text font-display text-display-lg mega-crashout-title text-light-secondary uppercase">
              TOTAL
              <br />
              CRASHOUT!
            </h1>
          </div>

          {/* Squished Bean Character Directly Beneath Impact */}
          <div className="relative z-10 -mt-gutter-xl flex items-center justify-center w-full max-w-md">
            <div className="bg-light-error-container rounded-xl px-gutter-xl py-gutter-md w-full flex items-center justify-center">
              <svg
                width="240"
                height="180"
                viewBox="0 0 280 220"
                aria-label="Knocked out bean character squished beneath giant Total Crashout text"
              >
                {/* Comic Impact Burst Rays */}
                <path
                  d="M140 14 L154 44 L190 22 L176 54 L218 46 L192 74 L238 82 L202 100 L140 82 L78 100 L42 82 L88 74 L62 46 L104 54 L90 22 L126 44 Z"
                  fill="#FFE45E"
                  opacity="0.75"
                />
                <ellipse cx="140" cy="196" rx="84" ry="13" fill="#E6B3BC" />

                {/* Dizzy Stars */}
                <g
                  className="anim-stars"
                  style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                >
                  <path
                    d="M84 26 L88 34 L96 38 L88 42 L84 50 L80 42 L72 38 L80 34 Z"
                    fill="#FFE45E"
                    stroke="#C42B56"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M140 12 L144 20 L152 24 L144 28 L140 36 L136 28 L128 24 L136 20 Z"
                    fill="#FFE45E"
                    stroke="#C42B56"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M196 26 L200 34 L208 38 L200 42 L196 50 L192 42 L184 38 L192 34 Z"
                    fill="#FFE45E"
                    stroke="#C42B56"
                    strokeWidth="2.5"
                  />
                </g>

                {/* Squished Bean Body */}
                <g
                  className="anim-mega-bean"
                  style={{ transformBox: 'fill-box', transformOrigin: '140px 192px' }}
                >
                  <path
                    d="M74 124 Q52 142 62 166"
                    stroke="#233142"
                    strokeWidth="9"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M206 124 Q228 142 218 166"
                    stroke="#233142"
                    strokeWidth="9"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M116 178 L112 194"
                    stroke="#233142"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M164 178 L168 194"
                    stroke="#233142"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />

                  <rect
                    x="74"
                    y="60"
                    width="132"
                    height="126"
                    rx="63"
                    fill={colors.body}
                  />
                  <ellipse
                    cx="106"
                    cy="88"
                    rx="14"
                    ry="8"
                    transform="rotate(-25 106 88)"
                    fill={colors.highlight}
                    opacity="0.7"
                  />
                  <ellipse
                    cx="96"
                    cy="130"
                    rx="12"
                    ry="6"
                    fill="#FF8FA3"
                    opacity="0.65"
                  />
                  <ellipse
                    cx="184"
                    cy="130"
                    rx="12"
                    ry="6"
                    fill="#FF8FA3"
                    opacity="0.65"
                  />

                  <path
                    d="M104 102 L122 120 M122 102 L104 120"
                    stroke="#233142"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M158 102 L176 120 M176 102 L158 120"
                    stroke="#233142"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M124 142 Q140 128 156 142"
                    stroke="#233142"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {personality === 'micromanager' && (
                    <path d="M134 148 L146 148 L140 176 Z" fill="#C42B56" />
                  )}
                  <circle cx="140" cy="144" r="7" fill="#FF8FA3" />
                </g>
              </svg>
            </div>
          </div>

          {/* Compact Personality Speech + CTA */}
          <div className="w-full max-w-3xl mt-gutter-md flex flex-col gap-gutter-md">
            <div className="bg-light-surface-container-low rounded-xl px-gutter-lg py-gutter-md text-center flex flex-col gap-gutter-xs">
              <p className="font-label text-label-md text-light-secondary">
                {persona.voiceName} ({persona.label}) says:
              </p>
              <p className="font-title text-title-md text-ink text-pretty">
                “{persona.crashoutLine}”
              </p>
            </div>

            <button
              type="button"
              onClick={onTryAgain}
              className="w-full bg-meadow text-ink squish-btn rounded-full py-gutter-md px-gutter-xl font-headline text-headline-md flex items-center justify-center gap-gutter-sm cursor-pointer"
            >
              <span className="material-symbols-outlined">refresh</span>
              <span>Try Again (3 Fresh Lives)</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}
