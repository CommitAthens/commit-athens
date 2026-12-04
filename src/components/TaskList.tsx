import type { TodoItem } from '../types/todo.ts'

interface TaskListProps {
  todos: TodoItem[]
  now: number
  isLoadingNag: boolean
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onNagNow: (task: TodoItem) => void
}

function formatRemaining(msLeft: number): string {
  const sec = Math.max(0, Math.ceil(msLeft / 1000))
  const mins = Math.floor(sec / 60)
  const rem = sec % 60
  return mins > 0 ? `${mins}M ${String(rem).padStart(2, '0')}S` : `${rem}S`
}

export function TaskList({
  todos,
  now,
  isLoadingNag,
  onToggle,
  onDelete,
  onNagNow,
}: TaskListProps) {
  const completedCount = todos.filter((t) => t.completed).length

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between px-gutter-xs">
        <h2 className="font-headline text-headline-lg text-ink">
          Today&apos;s Bean Checklist
        </h2>
        <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
          {completedCount} / {todos.length} DONE
        </span>
      </div>

      {todos.length === 0 ? (
        <div className="bg-light-surface-container-lowest cloud-card rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-display-lg text-light-primary">
            checklist
          </span>
          <p className="font-title text-title-md text-ink">
            No tasks yet! Bean is chilling... for now.
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Add a task with a 10s timer above to see Bean panic as the clock hits zero.
          </p>
        </div>
      ) : (
        todos.map((todo) => {
          const msLeft = Math.max(0, todo.dueAt - now)
          const secLeft = Math.ceil(msLeft / 1000)
          const totalMs = Math.max(1000, todo.durationSeconds * 1000)
          const pctRemaining = Math.min(100, Math.max(0, (msLeft / totalMs) * 100))

          const isCritical = !todo.completed && secLeft <= 5
          const isWarning = !todo.completed && !isCritical && (secLeft <= 10 || pctRemaining <= 40)

          if (todo.completed) {
            return (
              <article
                key={todo.id}
                className="bg-light-surface-container-low cloud-card rounded-xl p-gutter-md flex items-center justify-between gap-gutter-md"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggle(todo.id)}
                    aria-label={`Mark ${todo.title} incomplete`}
                    className="w-9 h-9 rounded-full bg-light-tertiary-container flex items-center justify-center text-light-on-tertiary-container shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined">check</span>
                  </button>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <h3 className="font-title text-title-md text-ink line-through truncate">
                      {todo.title}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Bean is dancing! Crisis averted.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-gutter-xs shrink-0">
                  <span className="bg-light-tertiary-container text-light-on-tertiary-container rounded-full px-gutter-md py-gutter-xs font-label text-label-md">
                    SAVED
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(todo.id)}
                    aria-label="Delete task"
                    className="p-2 text-light-on-surface-variant hover:text-light-error cursor-pointer"
                  >
                    <span className="material-symbols-outlined">delete</span>
                  </button>
                </div>
              </article>
            )
          }

          return (
            <article
              key={todo.id}
              className={`bg-light-surface-container-lowest cloud-card rounded-xl p-gutter-md flex flex-col gap-gutter-sm transition-all ${
                isCritical
                  ? 'ring-4 ring-light-error animate-shake-hard'
                  : isWarning
                    ? 'ring-2 ring-sunny animate-wiggle-mild'
                    : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onToggle(todo.id)}
                    aria-label={`Mark ${todo.title} complete`}
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer squish-btn ${
                      isCritical
                        ? 'bg-light-error text-light-on-error'
                        : isWarning || todo.nagCount > 0
                          ? 'bg-sunny text-ink'
                          : 'bg-light-primary-container text-light-on-primary-container'
                    }`}
                  >
                    <span className="material-symbols-outlined material-fill">
                      {isCritical
                        ? 'priority_high'
                        : isWarning
                          ? 'schedule'
                          : 'radio_button_unchecked'}
                    </span>
                  </button>

                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <h3 className="font-title text-title-md text-ink">
                        {todo.title}
                      </h3>
                      <span
                        className={`rounded-full px-gutter-sm py-0.5 font-mono text-mono-md tabular-nums ${
                          isCritical
                            ? 'bg-light-error text-light-on-error animate-pulse'
                            : isWarning
                              ? 'bg-sunny text-ink'
                              : 'bg-light-primary-container text-light-on-primary-container'
                        }`}
                      >
                        {isCritical
                          ? `🚨 ${formatRemaining(msLeft)} LEFT!!`
                          : `DUE IN ${formatRemaining(msLeft)}`}
                      </span>
                      {todo.nagCount > 0 && (
                        <span className="bg-light-error-container text-light-on-error-container rounded-full px-gutter-sm py-0.5 font-mono text-label-md">
                          NAGGED {todo.nagCount}x
                        </span>
                      )}
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {isCritical
                        ? 'OH NO!! Bean is about to lose a life! Click Save Bean NOW!!'
                        : isWarning
                          ? 'Clock is ticking loud! Bean is starting to sweat...'
                          : 'Bean is cheerful for now. Finish before the timer hits zero.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-xs shrink-0">
                  <button
                    type="button"
                    disabled={isLoadingNag}
                    onClick={() => onNagNow(todo)}
                    className="bg-light-secondary-container text-light-on-secondary-container squish-btn rounded-full px-gutter-md py-gutter-xs font-label text-label-md flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="Trigger a nag immediately (costs 1 Bean life)"
                  >
                    <span className="material-symbols-outlined material-fill text-[16px]">
                      campaign
                    </span>
                    <span>Nag Now</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggle(todo.id)}
                    className={`${
                      isCritical ? 'bg-sunny text-ink' : 'bg-meadow text-ink'
                    } squish-btn rounded-full px-gutter-md py-gutter-xs font-label text-label-md cursor-pointer`}
                  >
                    Save Bean
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(todo.id)}
                    aria-label="Delete task"
                    className="p-1.5 text-light-on-surface-variant hover:text-light-error cursor-pointer"
                  >
                    <span className="material-symbols-outlined">delete</span>
                  </button>
                </div>
              </div>

              {/* Escalating countdown progress bar */}
              <div className="w-full h-2.5 bg-light-surface-container rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    isCritical
                      ? 'bg-light-error'
                      : isWarning
                        ? 'bg-sunny'
                        : 'bg-light-primary'
                  }`}
                  style={{ width: `${pctRemaining}%` }}
                />
              </div>
            </article>
          )
        })
      )}
    </div>
  )
}
