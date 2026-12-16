/**
 * The loading screen: a filling ring, a live percentage, and a click-to-enable-audio prompt.
 *
 * The click matters: browsers only allow audio to start from a real user gesture,
 * so this is where the wind sound is unlocked.
 */

import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { UI } from '../config/copy'
import { useSession } from '../state/session'

const CIRCUMFERENCE = 301.6 // 2 * PI * r(48), matching the spec's dash array

type LoaderProps = {
  /** 0..1 real asset progress; the ring fills to at least this. */
  progress: number
  /** Called once the fade-out finishes so the scene can take over. */
  onDone: () => void
}

export function Loader({ progress, onDone }: LoaderProps) {
  const { requestSound } = useSession()
  const root = useRef<HTMLButtonElement>(null)
  const ring = useRef<SVGCircleElement>(null)
  const shown = useRef(0)
  const [label, setLabel] = useState(0)
  const finished = useRef(false)

  // Animate the ring; the visible value only ever moves forward.
  useEffect(() => {
    const target = Math.max(shown.current, Math.min(1, progress))
    const state = { value: shown.current }
    const tween = gsap.to(state, {
      value: target,
      duration: 0.6,
      ease: 'power2.out',
      onUpdate: () => {
        shown.current = state.value
        if (ring.current) ring.current.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - state.value))
        setLabel(Math.round(state.value * 100))
      },
    })
    return () => {
      tween.kill()
    }
  }, [progress])

  // When everything is ready, fade the whole loader out and hand over.
  useEffect(() => {
    if (progress < 1 || finished.current) return
    finished.current = true
    const timeline = gsap.timeline({ delay: 0.9, defaults: { duration: 0.3, ease: 'power3.inOut' }, onComplete: onDone })
    timeline.to('.rr-loader__ring', { autoAlpha: 0, duration: 0.8, scale: 0.98, ease: 'power2.in' }, 0.8)
    timeline.to(root.current, {
      autoAlpha: 0,
      duration: 0.75,
      pointerEvents: 'none',
      onComplete: () => {
        if (root.current) root.current.style.display = 'none'
      },
    }, 1.0)
    return () => {
      timeline.kill()
    }
  }, [progress, onDone])

  return (
    <button
      ref={root}
      type="button"
      className="rr-loader"
      aria-label={UI.loaderHint}
      onClick={() => requestSound()}
    >
      <div className="rr-loader__ring">
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <circle cx="50" cy="50" r="48" fill="none" stroke="rgba(238,239,242,.18)" strokeWidth="1" />
          <circle
            ref={ring}
            cx="50"
            cy="50"
            r="48"
            fill="none"
            stroke="var(--rr-ink)"
            strokeWidth="1"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE}
            strokeLinecap="round"
          />
        </svg>
        <span className="rr-loader__number" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={label}>
          {label}
        </span>
      </div>
      <span className="rr-loader__hint">{UI.loaderHint}</span>
    </button>
  )
}
