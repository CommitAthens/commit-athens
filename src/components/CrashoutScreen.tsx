import { PERSONALITIES } from '../config/personalities.ts'
import type { PersonalityId } from '../types/todo.ts'
import { BeanAvatar } from './BeanAvatar.tsx'

interface CrashoutScreenProps {
  personality: PersonalityId
  triggeringTask: string | null
  completedCount: number
  totalCount: number
  onTryAgain: () => void
}

export function CrashoutScreen({
  personality,
  triggeringTask,
  completedCount,
  totalCount,
  onTryAgain,
}: CrashoutScreenProps) {
  const persona = PERSONALITIES[personality]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-ink/80 backdrop-blur-sm">
      <div className="animate-crashout-pop max-w-lg w-full bg-light-surface-container-lowest cloud-card rounded-xl p-gutter-xl flex flex-col items-center text-center gap-gutter-md border-4 border-light-secondary">
        <div className="bg-light-error-container text-light-on-error-container rounded-full px-gutter-md py-gutter-xs font-mono text-mono-md flex items-center gap-gutter-xs">
          <span className="material-symbols-outlined material-fill">skull</span>
          <span>0 / 3 BEAN LIVES LEFT</span>
        </div>

        <h1 className="font-display text-display-lg text-light-secondary tracking-wide">
          TOTAL CRASHOUT!
        </h1>

        <div className="w-56 h-48 rounded-lg overflow-hidden">
          <BeanAvatar personality={personality} crashedOut />
        </div>

        <div className="bg-light-surface-container-low rounded-lg p-gutter-md w-full flex flex-col gap-gutter-xs">
          <p className="font-label text-label-md text-light-secondary">
            {persona.voiceName} ({persona.label}) says:
          </p>
          <p className="font-title text-title-md text-ink">
            “{persona.crashoutLine}”
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-gutter-sm w-full">
          {triggeringTask && (
            <span className="bg-light-secondary-container text-light-on-secondary-container rounded-full px-gutter-md py-gutter-xs font-label text-label-md">
              Fatal Task: <strong>{triggeringTask}</strong>
            </span>
          )}
          <span className="bg-light-primary-container text-light-on-primary-container rounded-full px-gutter-md py-gutter-xs font-mono text-mono-md">
            SAVED {completedCount} / {totalCount}
          </span>
        </div>

        <button
          type="button"
          onClick={onTryAgain}
          className="mt-gutter-xs w-full bg-meadow text-ink squish-btn rounded-full px-gutter-xl py-gutter-md font-display text-headline-md flex items-center justify-center gap-gutter-sm cursor-pointer"
        >
          <span className="material-symbols-outlined material-fill text-headline-md">
            replay
          </span>
          <span>Try Again (3 Fresh Lives)</span>
        </button>
      </div>
    </div>
  )
}
