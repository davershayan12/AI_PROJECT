/**
 * Reports the intro state up to the session once the loader has finished.
 *
 * Kept as its own component so the main landing file stays readable.
 */

import { useEffect } from 'react'
import { useSession } from '../state/session'

export function SetIntro({ done }: { done: boolean }) {
  const { setIntroDone } = useSession()

  useEffect(() => {
    setIntroDone(done)
  }, [done, setIntroDone])

  return null
}
