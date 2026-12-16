/**
 * Session-wide landing state: intro progress and wind audio.
 *
 * Kept in one context so the loader, header, sound button and scroll engine can
 * share it without prop drilling.
 */

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

type SessionValue = {
  /** 0..1 progress of the intro animation. */
  introProgress: number
  /** True once the loader has handed over to the scene. */
  introDone: boolean
  soundOn: boolean
  toggleSound: () => void
  /** Called by the loader: a click counts as the gesture browsers require for audio. */
  requestSound: () => void
  /** The first sound request happens before the audio engine exists, so it is replayed later. */
  consumePendingSound: () => boolean
  /** Loader and scroll engine report progress through these. */
  setIntroProgress: (value: number) => void
  setIntroDone: (value: boolean) => void
}

const SessionContext = createContext<SessionValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [introProgress, setIntroProgress] = useState(0)
  const [introDone, setIntroDone] = useState(false)
  const [soundOn, setSoundOn] = useState(false)
  const pendingSound = useRef(false)

  const requestSound = useCallback(() => {
    pendingSound.current = true
    setSoundOn(true)
  }, [])

  const toggleSound = useCallback(() => setSoundOn((previous) => !previous), [])

  const consumePendingSound = useCallback(() => {
    const pending = pendingSound.current
    pendingSound.current = false
    return pending
  }, [])

  const value = useMemo<SessionValue>(
    () => ({
      introProgress,
      introDone,
      soundOn,
      toggleSound,
      requestSound,
      consumePendingSound,
      setIntroProgress,
      setIntroDone,
    }),
    [introProgress, introDone, soundOn, toggleSound, requestSound, consumePendingSound],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  /** Read the shared landing state. */
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside <SessionProvider>')
  return value
}

/** Fires the action on Enter or Space, so non-button elements stay keyboard accessible. */
export function onActivateKey(event: KeyboardEvent, action: () => void) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    action()
  }
}
