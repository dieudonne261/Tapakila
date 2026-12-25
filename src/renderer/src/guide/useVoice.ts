import { useEffect, useRef, useState } from 'react'
import type { StepId } from './steps'
import { voiceUrl } from './voices'

export type VoiceState = 'playing' | 'paused' | 'ended' | 'failed'

/** Lit la voix de l'étape `id` ; `turn` change pour la relire. Le son s'arrête avec le composant. */
export function useVoice(id: StepId, turn: number) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [state, setState] = useState<VoiceState>('playing')

  useEffect(() => {
    let alive = true
    const voice = new Audio(voiceUrl(id))
    audio.current = voice
    setState('playing')
    voice.onended = () => setState('ended')
    // Son impossible (aucune sortie audio) : le texte reste, et les boutons marchent toujours.
    voice.play().catch(() => alive && setState((s) => (s === 'playing' ? 'failed' : s)))
    return () => {
      alive = false
      voice.onended = null
      voice.pause()
    }
  }, [id, turn])

  const pause = (): void => {
    audio.current?.pause()
    setState('paused')
  }
  const play = (): void => {
    setState('playing')
    audio.current?.play().catch(() => setState('failed'))
  }
  /** Part déjà dite, de 0 à 1 : lue à chaque image, pour un anneau qui avance sans à-coups. */
  const spoken = useRef((): number => {
    const voice = audio.current
    return voice && voice.duration > 0 ? Math.min(1, voice.currentTime / voice.duration) : 0
  }).current
  return { state, pause, play, spoken }
}
