import { useEffect, useRef, useState } from 'react'
import './GooeyPreloader.css'

// Plays once per page load; revisiting the landing tab skips it.
let hasPlayed = false

const LOAD_MS = 3200      // blobs drift + merge while the counter rolls up
const HOLD_MS = 700       // badge pause at 100
const REVEAL_MS = 950     // gooey expand that uncovers the page
const MAX_SCENE_WAIT_MS = 2500 // extra patience for the lazy 3D scene

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)
const clamp01 = (t) => Math.min(1, Math.max(0, t))

// Metaball start offsets (viewport fractions from center), radii and merge delays.
const BLOBS = [
  { dx: -0.36, dy: -0.30, r: 42, delay: 0.00 },
  { dx: 0.38, dy: -0.24, r: 32, delay: 0.08 },
  { dx: -0.28, dy: 0.36, r: 28, delay: 0.16 },
  { dx: 0.32, dy: 0.38, r: 38, delay: 0.05 },
  { dx: 0.02, dy: -0.46, r: 24, delay: 0.22 },
  { dx: -0.50, dy: 0.08, r: 22, delay: 0.12 },
  { dx: 0.55, dy: 0.14, r: 20, delay: 0.28 },
]

const BADGE_R = 46

// Gooey SVG filter: blur the blobs, then hard-cut the alpha back so they fuse.
const GOOEY_FILTER = (
  <filter id="gp-gooey">
    <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="blur" />
    <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -8" />
  </filter>
)

export default function GooeyPreloader() {
  const [phase, setPhase] = useState('load')
  const blobRefs = useRef([])
  const holeRef = useRef(null)
  const holeBlurRef = useRef(null)
  const markRef = useRef(null)
  const tensStrip = useRef(null)
  const onesStrip = useRef(null)
  const hundredRef = useRef(null)

  useEffect(() => {
    if (hasPlayed) return undefined

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.body.style.overflow = 'hidden'

    const loadMs = reduced ? 750 : LOAD_MS
    const startTime = performance.now()
    let holdUntil = null
    let sceneWaitStart = null
    let revealStart = null
    let raf = 0
    let lastTens = -1
    let lastOnes = -1

    const finish = () => {
      hasPlayed = true
      document.body.style.overflow = ''
      setPhase('done')
    }

    const tick = (now) => {
      const width = window.innerWidth
      const height = window.innerHeight
      const centerX = width / 2
      const centerY = height * 0.44
      const elapsed = now - startTime

      if (!revealStart) {
        // --- load phase: drift, merge, count up ---
        const p = clamp01(elapsed / loadMs)

        blobRefs.current.forEach((circle, index) => {
          if (!circle) return
          const blob = BLOBS[index]
          const merge = reduced ? 1 : easeInOutCubic(clamp01((p - blob.delay) / (1 - blob.delay)))
          const wobble = reduced ? 0 : 1 - merge
          const x = centerX + blob.dx * width * (1 - merge)
            + Math.sin(now * 0.0011 * (1 + index * 0.23) + index * 2.1) * 26 * wobble
          const y = centerY + blob.dy * height * (1 - merge)
            + Math.cos(now * 0.0009 * (1 + index * 0.31) + index * 1.7) * 22 * wobble
          const radius = index === 0 ? BADGE_R : blob.r * (1 - merge)
          circle.setAttribute('cx', x.toFixed(1))
          circle.setAttribute('cy', y.toFixed(1))
          circle.setAttribute('r', Math.max(0.1, radius).toFixed(1))
        })

        // counter with plateaus at 25 / 50 / 75 like the reference loop
        const quarter = p * 4
        const step = Math.min(4, Math.floor(quarter))
        const value = reduced ? 100 : Math.min(100, step * 25 + Math.round(easeOutCubic(quarter - step) * 25 * 0.99))

        const tens = Math.floor(value / 10) % 10
        const ones = value % 10
        if (tens !== lastTens && tensStrip.current) tensStrip.current.style.transform = `translateY(-${tens}em)`
        if (ones !== lastOnes && onesStrip.current) onesStrip.current.style.transform = `translateY(-${ones}em)`
        lastTens = tens
        lastOnes = ones
        if (hundredRef.current) hundredRef.current.style.opacity = value >= 100 ? '1' : '0'
        if (markRef.current) markRef.current.style.opacity = p >= 1 ? '1' : '0'

        // hold the badge once merged, and wait for the 3D scene before revealing
        if (p >= 1) {
          if (!sceneWaitStart) sceneWaitStart = now
          const sceneReady = document.querySelector('.paper-canvas canvas')
          if (!holdUntil && (sceneReady || now - sceneWaitStart > MAX_SCENE_WAIT_MS)) holdUntil = now + HOLD_MS
          if (holdUntil && now >= holdUntil) {
            revealStart = now
            setPhase(reduced ? 'fade' : 'reveal')
          }
        }
      } else if (reduced) {
        // --- reduced motion: fade the overlay straight out ---
        window.setTimeout(finish, 480)
        return
      } else {
        // --- reveal phase: gooey hole grows from the badge to the screen edges ---
        const q = clamp01((now - revealStart) / REVEAL_MS)
        const cover = Math.hypot(width / 2, height / 2) * 1.22
        const radius = BADGE_R + (cover - BADGE_R) * easeInOutCubic(q)
        if (holeRef.current) holeRef.current.setAttribute('r', radius.toFixed(1))
        if (holeBlurRef.current) holeBlurRef.current.setAttribute('stdDeviation', Math.min(46, Math.max(9, radius * 0.055)).toFixed(1))
        if (q >= 1) { finish(); return }
      }

      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      document.body.style.overflow = ''
    }
  }, [])

  if (hasPlayed) return null

  return (
    <div className="gp-root" data-phase={phase} aria-hidden="true">
      <div className="gp-bg" />

      {/* cream metaballs that merge into the badge */}
      <svg className="gp-svg" xmlns="http://www.w3.org/2000/svg">
        <defs>{GOOEY_FILTER}</defs>
        <g className="gp-blobs" filter="url(#gp-gooey)">
          {BLOBS.map((_, index) => (
            <circle key={index} className="gp-blob" ref={(node) => { blobRefs.current[index] = node }} cx="-100" cy="-100" r="0" />
          ))}
        </g>
      </svg>

      {/* dark sheet with a growing gooey hole used during the reveal */}
      <svg className="gp-hole-svg" xmlns="http://www.w3.org/2000/svg" style={{ visibility: phase === 'reveal' ? 'visible' : 'hidden' }}>
        <defs>
          <filter id="gp-gooey-hole">
            <feGaussianBlur ref={holeBlurRef} in="SourceGraphic" stdDeviation="9" result="blur" />
            <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -8" />
          </filter>
          <mask id="gp-hole-mask" maskUnits="userSpaceOnUse">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            <g filter="url(#gp-gooey-hole)">
              <circle ref={holeRef} cx="50%" cy="44%" r="0" fill="black" />
            </g>
          </mask>
        </defs>
        <rect className="gp-hole-rect" x="0" y="0" width="100%" height="100%" mask="url(#gp-hole-mask)" />
      </svg>

      {/* big rolling counter, bottom center */}
      <div className="gp-counter">
        <span className="gp-hundred" ref={hundredRef}>1</span>
        <span className="gp-digit"><span className="gp-digit-strip" ref={tensStrip}>
          {Array.from({ length: 10 }, (_, digit) => <i key={digit}>{digit}</i>)}
        </span></span>
        <span className="gp-digit"><span className="gp-digit-strip" ref={onesStrip}>
          {Array.from({ length: 10 }, (_, digit) => <i key={digit}>{digit}</i>)}
        </span></span>
      </div>

      {/* dark logo mark shown inside the merged badge */}
      <div className="gp-mark" ref={markRef}>R</div>
    </div>
  )
}
