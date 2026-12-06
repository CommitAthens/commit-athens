import { useState } from 'react'

interface TaskFormProps {
  onAdd: (title: string, durationSeconds: number) => void
}

const PRESETS = [
  { label: '10s (Demo)', seconds: 10 },
  { label: '20s', seconds: 20 },
  { label: '30s', seconds: 30 },
  { label: '1m', seconds: 60 },
  { label: '5m', seconds: 300 },
]

export function TaskForm({ onAdd }: TaskFormProps) {
  const [title, setTitle] = useState('')
  const [seconds, setSeconds] = useState(10)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    onAdd(title, seconds)
    setTitle('')
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-light-surface-container-lowest cloud-card rounded-xl p-gutter-md flex flex-wrap items-center gap-gutter-sm"
    >
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task before Bean gets buried..."
        className="flex-1 min-w-52 bg-light-surface-container-low border-0 rounded-full px-gutter-md py-gutter-sm font-body text-body-md text-ink placeholder:text-light-on-surface-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
      />
      <select
        value={seconds}
        onChange={(e) => setSeconds(Number(e.target.value))}
        aria-label="Countdown timer"
        className="bg-light-surface-container-low border-0 rounded-full px-gutter-md py-gutter-sm font-mono text-mono-md text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
      >
        {PRESETS.map((preset) => (
          <option key={preset.seconds} value={preset.seconds}>
            {preset.label}
          </option>
        ))}
      </select>
      <button
        type="submit"
        className="bg-meadow text-ink squish-btn rounded-full px-gutter-lg py-gutter-sm font-title text-title-md flex items-center gap-gutter-xs cursor-pointer"
      >
        <span className="material-symbols-outlined">add_circle</span>
        <span>Add Task</span>
      </button>
    </form>
  )
}
