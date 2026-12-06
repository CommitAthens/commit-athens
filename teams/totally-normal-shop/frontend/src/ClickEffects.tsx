import { useEffect, useRef } from 'react'
import { playSound, type SoundName } from './sounds'

// When any button or call-to-action is clicked: plays the persona's sound,
// and bursts emoji and sparkles out of it.
export default function ClickEffects({ emoji, sound }: { emoji: string[]; sound?: SoundName }) {
  const layer = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches

    function burst(event: MouseEvent) {
      const target = (event.target as Element | null)?.closest('button, .pay, .cta, .cart-pill')
      if (!target || !layer.current) return

      // The sound switch itself stays quiet, so turning sound off is not noisy.
      if (!target.classList.contains('sound-toggle')) playSound(sound)
      if (still) return

      // Keyboard "clicks" have no pointer position, so use the middle of the button.
      const box = target.getBoundingClientRect()
      const x = event.clientX || box.left + box.width / 2
      const y = event.clientY || box.top + box.height / 2

      const count = 9
      for (let i = 0; i < count; i++) {
        const particle = document.createElement('span')
        const sparkle = i % 3 === 0
        particle.className = sparkle ? 'fx-particle fx-sparkle' : 'fx-particle'
        particle.textContent = sparkle ? '✨' : emoji[Math.floor(Math.random() * emoji.length)]
        particle.style.left = `${x}px`
        particle.style.top = `${y}px`
        layer.current.appendChild(particle)

        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6
        const distance = 50 + Math.random() * 60
        const dx = Math.cos(angle) * distance
        const dy = Math.sin(angle) * distance - 30
        const spin = (Math.random() - 0.5) * 240
        particle
          .animate(
            [
              { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 1 },
              { transform: `translate(calc(-50% + ${dx * 0.7}px), calc(-50% + ${dy * 0.7}px)) scale(1.25) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.5 },
              { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 40}px)) scale(0.8) rotate(${spin}deg)`, opacity: 0 },
            ],
            { duration: 700 + Math.random() * 400, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
          )
          .finished.then(() => particle.remove())
      }
    }

    document.addEventListener('click', burst)
    return () => document.removeEventListener('click', burst)
  }, [emoji, sound])

  return <div ref={layer} className="fx" aria-hidden="true" />
}
