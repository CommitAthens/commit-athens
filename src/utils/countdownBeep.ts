let audioCtx: AudioContext | null = null

/**
 * Plays a short, escalating obnoxious alarm beep in the final seconds before timeout.
 * Uses Web Audio API so zero external sound files are required.
 */
export function playUrgentBeep(secondsLeft: number): void {
  if (typeof window === 'undefined') return
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextClass) return

  try {
    if (!audioCtx) {
      audioCtx = new AudioContextClass()
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume()
    }

    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()

    // Higher pitch & slightly louder the closer to 0
    const urgency = Math.max(0, 6 - secondsLeft)
    osc.type = secondsLeft <= 2 ? 'sawtooth' : 'triangle'
    osc.frequency.setValueAtTime(520 + urgency * 115, audioCtx.currentTime)

    gain.gain.setValueAtTime(0.08 + urgency * 0.02, audioCtx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.14)

    osc.connect(gain)
    gain.connect(audioCtx.destination)

    osc.start()
    osc.stop(audioCtx.currentTime + 0.15)
  } catch {
    // Ignore autoplay restrictions before first user click
  }
}
