import { PERSONALITY_LIST } from '../config/personalities.ts'
import type { PersonalityId } from '../types/todo.ts'

interface PersonalityPickerProps {
  selected: PersonalityId
  onSelect: (id: PersonalityId) => void
}

export function PersonalityPicker({ selected, onSelect }: PersonalityPickerProps) {
  return (
    <div className="bg-light-surface-container-lowest cloud-card rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between">
        <h2 className="font-headline text-headline-md text-ink">
          Pick Your Nagger
        </h2>
        <span className="font-label text-label-md text-light-on-surface-variant">
          {PERSONALITY_LIST.length} ElevenLabs Voices
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
        {PERSONALITY_LIST.map((p) => {
          const isSelected = p.id === selected
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect(p.id)}
              className={`squish-btn rounded-lg p-gutter-sm text-left flex items-center justify-between gap-gutter-xs cursor-pointer ${
                isSelected
                  ? 'bg-sunny ring-2 ring-ink/15'
                  : 'bg-light-surface-container-low hover:bg-light-surface-container'
              }`}
            >
              <span className="flex items-center gap-gutter-sm min-w-0">
                <span
                  className={`material-symbols-outlined material-fill shrink-0 ${p.iconColorClass}`}
                >
                  {p.icon}
                </span>
                <span className="font-title text-body-md text-ink truncate">
                  {p.label} ({p.voiceName})
                </span>
              </span>
              {isSelected && (
                <span className="bg-light-surface-container-lowest text-ink rounded-full px-gutter-sm py-0.5 font-mono text-[11px] shrink-0">
                  ACTIVE
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
