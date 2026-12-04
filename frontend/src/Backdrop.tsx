import type { Kind } from './types'

// The animated background behind a storefront: scenery around the edges,
// small things drifting down, and a character crossing every now and then.
export default function Backdrop({ scene }: { scene: Kind['scene'] }) {
  const floaters = Array.from({ length: 9 }, (_, i) => ({
    emoji: scene.floaters[i % scene.floaters.length],
    left: (i * 37 + 8) % 100,
    size: 18 + ((i * 7) % 16),
    duration: 16 + ((i * 5) % 12),
    delay: -((i * 11) % 24),
  }))

  return (
    <div className="backdrop" aria-hidden="true">
      {scene.scenery.slice(0, 4).map((emoji, i) => (
        <span key={i} className={`scenery scenery-${i}`}>
          {emoji}
        </span>
      ))}
      {floaters.map((f, i) => (
        <span
          key={i}
          className="floater"
          style={{ left: `${f.left}%`, fontSize: f.size, animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s` }}
        >
          {f.emoji}
        </span>
      ))}
      <span className={`flyer ${scene.flyerMove}`}>
        <span className={scene.flyerFlip ? 'flip' : ''}>{scene.flyer}</span>
      </span>
    </div>
  )
}
