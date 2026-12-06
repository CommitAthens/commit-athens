import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CrashoutScreen } from './components/CrashoutScreen.tsx'
import { NagBanner } from './components/NagBanner.tsx'
import { PersonalityPicker } from './components/PersonalityPicker.tsx'
import { TaskForm } from './components/TaskForm.tsx'
import { TaskList } from './components/TaskList.tsx'
import { useAudioQueue } from './hooks/useAudioQueue.ts'
import { useTodos } from './hooks/useTodos.ts'
import { requestNag } from './services/nagApi.ts'
import type { PersonalityId, TodoItem } from './types/todo.ts'
import { playUrgentBeep } from './utils/countdownBeep.ts'

const MAX_LIVES = 3

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function App() {
  const [personality, setPersonality] = useState<PersonalityId>('micromanager')
  const [lives, setLives] = useState(MAX_LIVES)
  const [crashedOut, setCrashedOut] = useState(false)
  const [fatalTask, setFatalTask] = useState<string | null>(null)
  const [isLoadingNag, setIsLoadingNag] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const lastBeepSecondRef = useRef<number | null>(null)

  const { currentNag, isSpeaking, isMuted, enqueueNag, stop, toggleMute } =
    useAudioQueue()

  const triggerNag = useCallback(
    async (task: TodoItem, level: number) => {
      setIsLoadingNag(true)
      setError(null)

      // Deduct 1 Bean life per nag; 3rd nag triggers CRASHOUT
      setLives((prev) => {
        const next = Math.max(0, prev - 1)
        if (next === 0) {
          setFatalTask(task.title)
          setCrashedOut(true)
        }
        return next
      })

      try {
        const result = await requestNag({
          task: task.title,
          personality,
          level,
        })
        enqueueNag(result)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to generate nag')
      } finally {
        setIsLoadingNag(false)
      }
    },
    [personality, enqueueNag],
  )

  const {
    todos,
    now,
    addTodo,
    toggleComplete,
    deleteTodo,
    bumpNagCount,
    resetAfterCrashout,
  } = useTodos(triggerNag, crashedOut)

  const handleNagNow = useCallback(
    (task: TodoItem) => {
      if (crashedOut) return
      bumpNagCount(task.id)
      void triggerNag(task, task.nagCount + 1)
    },
    [crashedOut, bumpNagCount, triggerNag],
  )

  const handleReplay = useCallback(() => {
    if (currentNag) {
      enqueueNag(currentNag)
    }
  }, [currentNag, enqueueNag])

  const handleTryAgain = useCallback(() => {
    stop()
    setLives(MAX_LIVES)
    setCrashedOut(false)
    setFatalTask(null)
    setError(null)
    lastBeepSecondRef.current = null
    resetAfterCrashout()
  }, [stop, resetAfterCrashout])

  // Find the most urgent incomplete task to drive obnoxious countdown escalation
  const nearestActive = useMemo(() => {
    const active = todos.filter((t) => !t.completed)
    if (active.length === 0) return null
    return active.reduce((closest, item) =>
      item.dueAt < closest.dueAt ? item : closest,
    )
  }, [todos])

  const nearestMsLeft = nearestActive ? Math.max(0, nearestActive.dueAt - now) : null
  const nearestSecLeft =
    nearestMsLeft !== null ? Math.ceil(nearestMsLeft / 1000) : null

  const panicLevel: 0 | 1 | 2 = useMemo(() => {
    if (crashedOut || !nearestActive || nearestSecLeft === null) return 0
    if (nearestSecLeft <= 5) return 2
    const pctLeft = nearestMsLeft! / Math.max(1000, nearestActive.durationSeconds * 1000)
    if (nearestSecLeft <= 10 || pctLeft <= 0.4) return 1
    return 0
  }, [crashedOut, nearestActive, nearestSecLeft, nearestMsLeft])

  // Escalating obnoxious countdown beeps in the final 5 seconds
  useEffect(() => {
    if (crashedOut || isMuted || nearestSecLeft === null) {
      lastBeepSecondRef.current = null
      return
    }
    if (nearestSecLeft > 0 && nearestSecLeft <= 5) {
      if (lastBeepSecondRef.current !== nearestSecLeft) {
        lastBeepSecondRef.current = nearestSecLeft
        playUrgentBeep(nearestSecLeft)
      }
    } else {
      lastBeepSecondRef.current = null
    }
  }, [crashedOut, isMuted, nearestSecLeft])

  const nagsUsed = MAX_LIVES - lives
  const completedCount = todos.filter((t) => t.completed).length
  const backdropClass =
    panicLevel === 2
      ? 'sky-backdrop-panic'
      : panicLevel === 1
        ? 'sky-backdrop-warning'
        : 'sky-backdrop'

  return (
    <div className={`min-h-screen flex flex-col relative ${backdropClass}`}>
      {/* Obnoxious red siren flash overlay in the final 5 seconds */}
      {panicLevel === 2 && !crashedOut && (
        <div className="fixed inset-0 pointer-events-none z-30 bg-light-error animate-siren-flash" />
      )}

      {/* Obnoxious flashing panic banner in the final 5 seconds */}
      {panicLevel === 2 && nearestActive && !crashedOut && (
        <div className="sticky top-0 z-40 bg-light-error text-light-on-error px-gutter-md py-gutter-sm text-center font-display text-headline-md tracking-wide shadow-lg animate-pulse">
          🚨 {nearestSecLeft}s LEFT!! FINISH “{nearestActive.title}” OR BEAN LOSES A LIFE!! 🚨
        </div>
      )}

      {/* Bright Sky Header */}
      <header className="px-page-margin pt-gutter-lg pb-gutter-sm relative z-10">
        <div className="max-w-7xl mx-auto bg-light-surface-container-lowest cloud-card rounded-xl px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div
              className={`w-12 h-12 rounded-full bg-sunny flex items-center justify-center text-ink ${
                panicLevel === 2 ? 'animate-shake-hard' : ''
              }`}
            >
              <span className="material-symbols-outlined material-fill text-headline-md">
                music_note
              </span>
            </div>
            <div>
              <h1 className="font-display text-headline-lg text-ink tracking-tight">
                Dumb Ways to Procrastinate
              </h1>
              <p className="font-label text-label-md text-light-on-surface-variant">
                3 Bean Lives · Cute ElevenLabs Voice Nags · Don&apos;t Crash Out
              </p>
            </div>
          </div>

          {/* Bean Lives & Nag Counter */}
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div
              className={`bg-light-surface-container-low rounded-full px-gutter-md py-gutter-xs flex items-center gap-gutter-sm ${
                lives === 1 ? 'ring-2 ring-light-error animate-wiggle-mild' : ''
              }`}
            >
              <span className="font-label text-label-md text-ink">
                Bean Lives
              </span>
              <div className="flex items-center gap-gutter-xs">
                {Array.from({ length: MAX_LIVES }).map((_, idx) => {
                  const alive = idx < lives
                  return (
                    <span
                      key={idx}
                      className={`material-symbols-outlined transition-transform ${
                        alive
                          ? 'material-fill text-light-secondary scale-100'
                          : 'text-light-outline-variant scale-75'
                      }`}
                    >
                      favorite
                    </span>
                  )
                })}
              </div>
            </div>

            <div className="bg-light-error-container rounded-full px-gutter-md py-gutter-xs flex items-center gap-gutter-xs text-light-on-error-container">
              <span className="material-symbols-outlined material-fill">
                notifications_active
              </span>
              <span className="font-mono text-mono-md tabular-nums">
                {nagsUsed} / {MAX_LIVES} NAGS
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-page-margin py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start relative z-10">
        {/* Left Column: Cute Bean Stage + Personality Picker (5 cols) */}
        <section className="lg:col-span-5 flex flex-col gap-gutter-lg">
          <NagBanner
            selectedPersonality={personality}
            currentNag={currentNag}
            isSpeaking={isSpeaking}
            isMuted={isMuted}
            panicLevel={panicLevel}
            onToggleMute={toggleMute}
            onStop={stop}
            onReplay={handleReplay}
          />

          <PersonalityPicker selected={personality} onSelect={setPersonality} />
        </section>

        {/* Right Column: Quick Add, Escalation Banner, Task List (7 cols) */}
        <section className="lg:col-span-7 flex flex-col gap-gutter-lg">
          <TaskForm onAdd={addTodo} />

          {error && (
            <div className="bg-light-error-container text-light-on-error-container rounded-xl px-gutter-md py-gutter-sm font-label text-label-md">
              {error}
            </div>
          )}

          {/* Escalation Consequence Banner */}
          <div
            className={`cloud-card rounded-xl p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md transition-colors ${
              panicLevel === 2
                ? 'bg-light-error text-light-on-error animate-shake-hard'
                : 'bg-light-secondary-container text-light-on-secondary-container'
            }`}
          >
            <div className="flex items-center gap-gutter-md">
              <div className="w-12 h-12 rounded-lg bg-light-surface-container-lowest/80 flex items-center justify-center shrink-0 text-light-secondary">
                <span className="material-symbols-outlined material-fill text-headline-lg">
                  {panicLevel === 2
                    ? 'warning'
                    : lives === 1
                      ? 'emergency'
                      : 'local_fire_department'}
                </span>
              </div>
              <div>
                <h2 className="font-headline text-headline-md">
                  {lives === 1
                    ? 'FINAL LIFE! One more nag = CRASHOUT!'
                    : panicLevel === 2
                      ? 'DANGER ZONE! Countdown Almost Zero!'
                      : `Escalation Level ${Math.min(3, nagsUsed + 1)}: ${
                          lives === 3 ? 'Bean Is Watching...' : 'Getting Impatient!'
                        }`}
                </h2>
                <p className="font-body text-body-md opacity-90">
                  {lives} {lives === 1 ? 'life' : 'lives'} left. Every missed timer
                  costs 1 life — at 0 lives, the app crashes out!
                </p>
              </div>
            </div>

            <span className="bg-light-surface-container-lowest text-light-secondary rounded-full px-gutter-md py-gutter-xs font-mono text-mono-md tabular-nums shrink-0">
              {nearestMsLeft !== null
                ? `NEXT: ${formatCountdown(nearestMsLeft)}`
                : 'ALL CLEAR'}
            </span>
          </div>

          <TaskList
            todos={todos}
            now={now}
            isLoadingNag={isLoadingNag}
            onToggle={toggleComplete}
            onDelete={deleteTodo}
            onNagNow={handleNagNow}
          />
        </section>
      </main>

      {/* Crashout Screen Overlay after 3 nags */}
      {crashedOut && (
        <CrashoutScreen
          personality={personality}
          triggeringTask={fatalTask}
          completedCount={completedCount}
          totalCount={todos.length}
          onTryAgain={handleTryAgain}
        />
      )}
    </div>
  )
}
