import { useCallback, useEffect, useRef, useState } from 'react'
import type { NagResult } from '../types/todo.ts'

export function useAudioQueue() {
  const [currentNag, setCurrentNag] = useState<NagResult | null>(null)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isMuted, setIsMuted] = useState(false)

  const queueRef = useRef<NagResult[]>([])
  const isPlayingRef = useRef(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const isMutedRef = useRef(isMuted)

  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  const playNext = useCallback(() => {
    if (isPlayingRef.current) return
    const next = queueRef.current.shift()
    if (!next) {
      setIsSpeaking(false)
      return
    }

    isPlayingRef.current = true
    setCurrentNag(next)
    setIsSpeaking(true)

    const finish = () => {
      isPlayingRef.current = false
      setIsSpeaking(false)
      playNext()
    }

    if (isMutedRef.current) {
      window.setTimeout(finish, 2500)
      return
    }

    if (next.audioBlob) {
      const url = URL.createObjectURL(next.audioBlob)
      const audio = new Audio(url)
      audioRef.current = audio

      const cleanup = () => {
        URL.revokeObjectURL(url)
        audioRef.current = null
        finish()
      }

      audio.onended = cleanup
      audio.onerror = cleanup
      audio.play().catch(cleanup)
      return
    }

    if (typeof window.speechSynthesis !== 'undefined') {
      const utterance = new SpeechSynthesisUtterance(next.text)
      utterance.onend = finish
      utterance.onerror = finish
      window.speechSynthesis.speak(utterance)
      return
    }

    globalThis.setTimeout(finish, 2500)
  }, [])

  const enqueueNag = useCallback(
    (nag: NagResult) => {
      queueRef.current.push(nag)
      playNext()
    },
    [playNext],
  )

  const stop = useCallback(() => {
    queueRef.current = []
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    isPlayingRef.current = false
    setIsSpeaking(false)
  }, [])

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      if (next) stop()
      return next
    })
  }, [stop])

  return {
    currentNag,
    isSpeaking,
    isMuted,
    enqueueNag,
    stop,
    toggleMute,
  }
}
