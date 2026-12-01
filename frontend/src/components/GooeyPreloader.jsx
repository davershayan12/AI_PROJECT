import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Activity } from 'lucide-react'
import './GooeyPreloader.css'

// The preloader plays once per page load; coming back to Home from another tab skips it.
let hasPlayed = false

// Metaballs: angle is the orbit it comes from, distance/radius are fractions of the short side.
const BLOBS = [
  { angle: 0, distance: 0, radius: 0.062 },
  { angle: -152, distance: 0.104, radius: 0.028 },
  { angle: -42, distance: 0.113, radius: 0.041 },
  { angle: 44, distance: 0.099, radius: 0.022 },
  { angle: 177, distance: 0.076, radius: 0.031 },
  { angle: 104, distance: 0.13, radius: 0.025 },
]

// The counter climbs to 25 / 50 / 75 / 100 in four beats and rests on each one.
const BEATS = [0, 25, 50, 75, 100]
const BEAT_SECONDS = [0.5, 0.45, 0.45, 0.5]
const BEAT_HOLD = 0.12
const MERGE_START = 0.85
const MERGE_AT = 2.2
const REVEAL_HOLD = 0.35

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

export default function GooeyPreloader() {
  const [visible, setVisible] = useState(!hasPlayed)
  const rootRef = useRef(null)
  const blobLayerRef = useRef(null)
  const blobRefs = useRef([])
  const discRef = useRef(null)
  const markRef = useRef(null)
  const counterRef = useRef(null)
  const onesRef = useRef(null)
  const tensRef = useRef(null)
  const hundredsRef = useRef(null)
  const hundredsCellRef = useRef(null)
  const holeRef = useRef(null)
  const gooeyBlurRef = useRef(null)
  const gooeyFilterRef = useRef(null)
  const edgeMaskRef = useRef(null)

  useEffect(() => {
    if (hasPlayed) return undefined

    const root = rootRef.current
    if (!root) return undefined

    const html = document.documentElement
    const prevBodyOverflow = document.body.style.overflow
    const prevHtmlOverflow = html.style.overflow
    document.body.style.overflow = 'hidden'
    html.style.overflow = 'hidden'

    const width = window.innerWidth
    const height = window.innerHeight
    const unit = Math.min(width, height)
    const centerX = width / 2
    const centerY = height * 0.489
    const badgeRadius = unit * 0.09
    const softness = Math.max(7, unit * 0.016)
    root.style.setProperty('--gp-badge', `${badgeRadius}px`)
    // Fixed filter regions: a bounding-box region collapses to nothing while the
    // blobs are still tiny, which makes the SVG filter pathologically slow.
    const gooeyHalf = unit * 0.46
    gooeyBlurRef.current?.setAttribute('stdDeviation', String(softness))
    gooeyFilterRef.current?.setAttribute('x', String(centerX - gooeyHalf))
    gooeyFilterRef.current?.setAttribute('y', String(centerY - gooeyHalf))
    gooeyFilterRef.current?.setAttribute('width', String(gooeyHalf * 2))
    gooeyFilterRef.current?.setAttribute('height', String(gooeyHalf * 2))
    edgeMaskRef.current?.setAttribute('width', String(width))
    edgeMaskRef.current?.setAttribute('height', String(height))

    // Park each blob on its orbit so the first frame already shows a scattered cluster.
    BLOBS.forEach((blob, index) => {
      const node = blobRefs.current[index]
      if (!node) return
      const distance = blob.distance * unit * 2.1
      const angle = blob.angle * (Math.PI / 180)
      node.setAttribute('cx', (centerX + Math.cos(angle) * distance).toFixed(1))
      node.setAttribute('cy', (centerY + Math.sin(angle) * distance).toFixed(1))
    })

    let alive = true
    let finished = false

    // Restores scrolling and unmounts the overlay exactly once.
    const finish = () => {
      if (finished) return
      finished = true
      hasPlayed = true
      document.body.style.overflow = prevBodyOverflow
      html.style.overflow = prevHtmlOverflow
      if (alive) setVisible(false)
    }

    // Writes the odometer wheels for a fractional value between 0 and 100,
    // and slides the whole number across the screen as it climbs.
    const renderDigits = (value) => {
      const clamped = Math.min(100, Math.max(0, value))
      const ones = clamped % 10
      const tens = (clamped / 10) % 10
      const hundreds = Math.floor(clamped / 100)
      if (onesRef.current) onesRef.current.style.transform = `translateY(${-ones}em)`
      if (tensRef.current) tensRef.current.style.transform = `translateY(${-tens}em)`
      if (hundredsRef.current) hundredsRef.current.style.transform = `translateY(${-hundreds}em)`
      if (counterRef.current) {
        const halfBlock = counterRef.current.getBoundingClientRect().width / 2
        const drift = width * (-0.38 + 0.76 * (clamped / 100))
        const limit = width / 2 - halfBlock - 12
        const safeDrift = Math.max(-limit, Math.min(limit, drift))
        counterRef.current.style.transform = `translateX(calc(-50% + ${safeDrift.toFixed(1)}px))`
      }
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const context = gsap.context(() => {
      renderDigits(0)

      // Reduced motion: skip the swirl and show the finished badge, then fade away.
      if (reducedMotion) {
        renderDigits(100)
        if (hundredsCellRef.current) hundredsCellRef.current.style.width = '0.6em'
        if (blobLayerRef.current) blobLayerRef.current.style.opacity = '0'
        if (discRef.current) {
          discRef.current.style.opacity = '1'
          discRef.current.style.transform = 'scale(1)'
        }
        if (markRef.current) markRef.current.style.opacity = '1'
        gsap.to(root, { opacity: 0, duration: 0.4, delay: 0.45, onComplete: finish })
        return
      }

      const counter = { value: 0 }
      const load = gsap.timeline({ defaults: { ease: 'power2.out' } })

      // 1. blobs bloom in
      load.to(blobRefs.current, {
        attr: { r: (index) => BLOBS[index].radius * unit },
        duration: 0.4,
        stagger: 0.03,
        ease: 'power3.out',
      }, 0)

      // 2. blobs spiral inward and melt into one disc
      BLOBS.forEach((blob, index) => {
        const node = blobRefs.current[index]
        if (!node) return
        const orbit = { progress: 0 }
        load.to(orbit, {
          progress: 1,
          duration: MERGE_AT - MERGE_START - index * 0.04,
          delay: index * 0.02,
          ease: 'power3.in',
          onUpdate: () => {
            const remaining = 1 - orbit.progress
            const distance = blob.distance * unit * 2.1 * remaining
            const angle = (blob.angle + 96 * orbit.progress) * (Math.PI / 180)
            node.setAttribute('cx', (centerX + Math.cos(angle) * distance).toFixed(1))
            node.setAttribute('cy', (centerY + Math.sin(angle) * distance).toFixed(1))
          },
        }, MERGE_START)
      })

      // 3. counter steps 0 -> 25 -> 50 -> 75 -> 100
      let at = 0.25
      BEAT_SECONDS.forEach((seconds, index) => {
        load.to(counter, {
          value: BEATS[index + 1],
          duration: seconds,
          ease: 'power2.inOut',
          onUpdate: () => renderDigits(counter.value),
        }, at)
        at += seconds + (index < BEAT_SECONDS.length - 1 ? BEAT_HOLD : 0)
      })

      // the hundreds wheel only opens up when the counter reaches 100
      load.to(hundredsCellRef.current, { width: '0.6em', duration: 0.24, ease: 'power2.out' }, at - 0.09)

      // 4. merged blobs hand over to the badge disc, then the mark fades in
      load.to(blobLayerRef.current, { opacity: 0, duration: 0.32 }, MERGE_AT)
      load.to(discRef.current, { scale: 1, opacity: 1, duration: 0.46, ease: 'power2.out' }, MERGE_AT)
      load.to(markRef.current, { opacity: 1, duration: 0.36, ease: 'power2.out' }, MERGE_AT + 0.38)

      // 5. reveal, played once the page's imagery is ready
      const reveal = gsap.timeline({ paused: true, onComplete: finish })
      reveal.to([discRef.current, markRef.current], { opacity: 0, duration: 0.22, ease: 'power1.out' }, 0)
      reveal.to(counterRef.current, { opacity: 0, duration: 0.3, ease: 'power1.out' }, 0)
      // the hole starts as a point hidden under the badge, then opens onto the page
      reveal.fromTo(holeRef.current, { attr: { r: 0 } }, {
        attr: { r: Math.hypot(width, height) * 0.62 },
        duration: 0.9,
        ease: 'power2.inOut',
      }, 0.06)
      reveal.to(root, { opacity: 0, duration: 0.2 }, 0.9)

      if (import.meta.env.DEV) window.__gp = { load, reveal }

      load.eventCallback('onComplete', () => {
        Promise.all([whenContentReady(), new Promise((resolve) => window.setTimeout(resolve, REVEAL_HOLD * 1000))])
          .then(() => reveal.play())
      })
    }, rootRef)

    // Waits for the page's imagery (and the lazy 3D scene) but never longer than 2.5s.
    const whenContentReady = () => new Promise((resolve) => {
      const started = performance.now()
      const check = () => {
        const settled = document.readyState === 'complete' && !!document.querySelector('.paper-canvas canvas')
        if (settled || performance.now() - started > 2500) resolve()
        else window.setTimeout(check, 120)
      }
      check()
    })

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        gsap.globalTimeline.clear()
        finish()
      }
    }
    window.addEventListener('keydown', onKeyDown)

    return () => {
      alive = false
      window.removeEventListener('keydown', onKeyDown)
      context.revert()
      if (!finished) {
        document.body.style.overflow = prevBodyOverflow
        html.style.overflow = prevHtmlOverflow
      }
    }
  }, [])

  if (!visible) return null

  return <div className="gp-root" ref={rootRef} role="status" aria-label="Loading ResearchRadar">
    {/* dark sheet with a soft hole that opens onto the page */}
    <svg className="gp-cover" aria-hidden="true">
      <defs>
        {/* the hole rim feathers out as it grows, so the reveal stays gooey */}
        <radialGradient id="gp-hole-fade" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#000000" />
          <stop offset="94%" stopColor="#000000" />
          <stop offset="100%" stopColor="#ffffff" />
        </radialGradient>
        <mask id="gp-hole" ref={edgeMaskRef} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <rect x="0" y="0" width="100%" height="100%" fill="#fff" />
          <circle ref={holeRef} cx="50%" cy="48.9%" r="0" fill="url(#gp-hole-fade)" />
        </mask>
      </defs>
      <rect className="gp-cover-sheet" x="0" y="0" width="100%" height="100%" mask="url(#gp-hole)" />
    </svg>

    {/* metaballs, blurred and alpha-crushed so they fuse */}
    <svg className="gp-blobs" aria-hidden="true" ref={blobLayerRef}>
      <defs>
        <filter id="gp-gooey" ref={gooeyFilterRef} filterUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <feGaussianBlur ref={gooeyBlurRef} in="SourceGraphic" stdDeviation="10" result="blur" />
          <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
        </filter>
      </defs>
      <g filter="url(#gp-gooey)">
        {BLOBS.map((blob, index) => <circle
          key={index}
          ref={(node) => { blobRefs.current[index] = node }}
          className="gp-blob"
          cx="50%"
          cy="48.9%"
          r="0"
        />)}
      </g>
    </svg>

    {/* the disc the blobs melt into, with the mark inside */}
    <div className="gp-badge" aria-hidden="true">
      <div className="gp-disc" ref={discRef} />
      <span className="gp-mark" ref={markRef}><Activity /></span>
    </div>

    {/* odometer counter, four beats */}
    <div className="gp-counter" ref={counterRef} aria-hidden="true">
      <span className="gp-digit gp-digit-hundreds" ref={hundredsCellRef}>
        <span className="gp-strip" ref={hundredsRef}>
          <i>0</i><i>1</i>
        </span>
      </span>
      <span className="gp-digit">
        <span className="gp-strip" ref={tensRef}>
          {DIGITS.map((digit) => <i key={digit}>{digit}</i>)}<i>0</i>
        </span>
      </span>
      <span className="gp-digit">
        <span className="gp-strip" ref={onesRef}>
          {DIGITS.map((digit) => <i key={digit}>{digit}</i>)}<i>0</i>
        </span>
      </span>
    </div>
  </div>
}
