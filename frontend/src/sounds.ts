// Sound effects, made on the spot with the Web Audio API so there are no audio files.
// Each persona names one of these in the mock (`sound`).

export type SoundName = 'ooh' | 'chime' | 'honk' | 'meow' | 'woof' | 'harp' | 'squeak'

let context: AudioContext | null = null

type Voice = {
  wave: OscillatorType
  /** Pitch over the note: one value holds, several glide from one to the next. */
  pitch: number[]
  at: number
  length: number
  volume: number
  /** Optional low-pass, to take the edge off harsh waves. */
  muffle?: number
}

function voice(ac: AudioContext, { wave, pitch, at, length, volume, muffle }: Voice) {
  const start = ac.currentTime + at
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = wave
  osc.frequency.setValueAtTime(pitch[0], start)
  pitch.slice(1).forEach((hz, i) => {
    osc.frequency.linearRampToValueAtTime(hz, start + (length * (i + 1)) / (pitch.length - 1))
  })
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)

  let out: AudioNode = osc
  if (muffle) {
    const filter = ac.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = muffle
    osc.connect(filter)
    out = filter
  }
  out.connect(gain).connect(ac.destination)
  osc.start(start)
  osc.stop(start + length + 0.05)
}

function noise(ac: AudioContext, at: number, length: number, volume: number, muffle: number) {
  const start = ac.currentTime + at
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * length), ac.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = ac.createBufferSource()
  source.buffer = buffer
  const filter = ac.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = muffle
  const gain = ac.createGain()
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  source.connect(filter).connect(gain).connect(ac.destination)
  source.start(start)
}

const recipes: Record<SoundName, (ac: AudioContext) => void> = {
  // Gorilla: "ooh ooh ah".
  ooh(ac) {
    voice(ac, { wave: 'triangle', pitch: [300, 230], at: 0, length: 0.14, volume: 0.4, muffle: 900 })
    voice(ac, { wave: 'triangle', pitch: [300, 230], at: 0.17, length: 0.14, volume: 0.4, muffle: 900 })
    voice(ac, { wave: 'triangle', pitch: [360, 520, 380], at: 0.34, length: 0.22, volume: 0.4, muffle: 1400 })
  },
  // Witch: a rising magic sparkle.
  chime(ac) {
    ;[1047, 1319, 1568, 2093, 2637].forEach((hz, i) =>
      voice(ac, { wave: 'sine', pitch: [hz], at: i * 0.06, length: 0.4, volume: 0.16 }),
    )
  },
  // Sedan: a two-tone car horn.
  honk(ac) {
    for (const at of [0, 0.2]) {
      voice(ac, { wave: 'square', pitch: [440], at, length: 0.16, volume: 0.09, muffle: 1800 })
      voice(ac, { wave: 'square', pitch: [554], at, length: 0.16, volume: 0.09, muffle: 1800 })
    }
  },
  // Cat: a meow, up and back down.
  meow(ac) {
    voice(ac, { wave: 'sawtooth', pitch: [520, 950, 880, 560], at: 0, length: 0.5, volume: 0.14, muffle: 1600 })
  },
  // Dog: a short low bark.
  woof(ac) {
    voice(ac, { wave: 'sawtooth', pitch: [260, 95], at: 0, length: 0.16, volume: 0.35, muffle: 700 })
    noise(ac, 0, 0.1, 0.25, 900)
  },
  // Hercules: a harp flourish.
  harp(ac) {
    ;[392, 494, 587, 784, 988].forEach((hz, i) =>
      voice(ac, { wave: 'triangle', pitch: [hz], at: i * 0.055, length: 0.6, volume: 0.2 }),
    )
  },
  // Ant: a very small squeak.
  squeak(ac) {
    voice(ac, { wave: 'sine', pitch: [2600, 3400], at: 0, length: 0.06, volume: 0.07 })
  },
}

export function playSound(name: SoundName | undefined) {
  const recipe = name && recipes[name]
  if (!recipe) return
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
    recipe(context)
  } catch {
    // No audio available; the shop works fine without it.
  }
}
