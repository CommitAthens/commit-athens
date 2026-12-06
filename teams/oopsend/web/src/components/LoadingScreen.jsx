import { useEffect, useState } from 'react'

const DURATION_MS = 3600

export default function LoadingScreen({ steps, onDone }) {
  const [step, setStep] = useState(0)
  const [filled, setFilled] = useState(false)

  useEffect(() => {
    const start = requestAnimationFrame(() => setFilled(true))
    const ticker = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), DURATION_MS / steps.length)
    const finish = setTimeout(onDone, DURATION_MS)

    return () => {
      cancelAnimationFrame(start)
      clearInterval(ticker)
      clearTimeout(finish)
    }
  }, [onDone, steps.length])

  return (
    <section className="card animate-pop flex flex-col items-center gap-6 p-8 text-center">
      <div className="animate-wiggle text-8xl" aria-hidden="true">🔮</div>
      <p role="status" className="min-h-14 text-xl font-extrabold">{steps[step]}</p>
      <div className="h-6 w-full overflow-hidden rounded-full border-3 border-ink bg-white">
        <div
          className="h-full bg-grape transition-[width] ease-linear"
          style={{ width: filled ? '100%' : '0%', transitionDuration: `${DURATION_MS}ms` }}
        />
      </div>
    </section>
  )
}
