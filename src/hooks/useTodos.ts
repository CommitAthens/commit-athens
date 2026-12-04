import { useCallback, useEffect, useRef, useState } from 'react'
import type { TodoItem } from '../types/todo.ts'

const STORAGE_KEY = 'crashout.todos.v2'
/** Repeat nag interval (seconds) after the initial deadline expires */
const REPEAT_NAG_SECONDS = 15

function loadTodos(): TodoItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as TodoItem[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function useTodos(
  onNagTriggered: (task: TodoItem, nextLevel: number) => void,
  paused: boolean,
) {
  const [todos, setTodos] = useState<TodoItem[]>(loadTodos)
  const [now, setNow] = useState(() => Date.now())
  const onNagRef = useRef(onNagTriggered)
  const pausedRef = useRef(paused)

  useEffect(() => {
    onNagRef.current = onNagTriggered
  }, [onNagTriggered])

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos))
  }, [todos])

  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = Date.now()
      setNow(current)

      if (pausedRef.current) return

      setTodos((prev) => {
        let changed = false
        const toNag: Array<{ task: TodoItem; nextLevel: number }> = []

        const updated = prev.map((todo) => {
          if (todo.completed || todo.dueAt > current) return todo
          changed = true
          const nextLevel = todo.nagCount + 1
          const nextTodo: TodoItem = {
            ...todo,
            nagCount: nextLevel,
            dueAt: current + REPEAT_NAG_SECONDS * 1000,
          }
          toNag.push({ task: nextTodo, nextLevel })
          return nextTodo
        })

        for (const item of toNag) {
          onNagRef.current(item.task, item.nextLevel)
        }

        return changed ? updated : prev
      })
    }, 250)

    return () => window.clearInterval(interval)
  }, [])

  const addTodo = useCallback((title: string, durationSeconds: number) => {
    const createdAt = Date.now()
    const item: TodoItem = {
      id: crypto.randomUUID(),
      title: title.trim(),
      durationSeconds,
      dueAt: createdAt + durationSeconds * 1000,
      completed: false,
      nagCount: 0,
      createdAt,
    }
    setTodos((prev) => [item, ...prev])
  }, [])

  const toggleComplete = useCallback((id: string) => {
    setTodos((prev) =>
      prev.map((todo) =>
        todo.id === id ? { ...todo, completed: !todo.completed } : todo,
      ),
    )
  }, [])

  const deleteTodo = useCallback((id: string) => {
    setTodos((prev) => prev.filter((todo) => todo.id !== id))
  }, [])

  const bumpNagCount = useCallback((id: string) => {
    setTodos((prev) =>
      prev.map((todo) => {
        if (todo.id !== id) return todo
        return {
          ...todo,
          nagCount: todo.nagCount + 1,
          dueAt: Date.now() + REPEAT_NAG_SECONDS * 1000,
        }
      }),
    )
  }, [])

  /** Resets timers and nag counts on incomplete tasks for "Try Again" */
  const resetAfterCrashout = useCallback(() => {
    const restartedAt = Date.now()
    setTodos((prev) =>
      prev.map((todo) =>
        todo.completed
          ? todo
          : {
              ...todo,
              nagCount: 0,
              dueAt: restartedAt + todo.durationSeconds * 1000,
            },
      ),
    )
  }, [])

  return {
    todos,
    now,
    addTodo,
    toggleComplete,
    deleteTodo,
    bumpNagCount,
    resetAfterCrashout,
  }
}
