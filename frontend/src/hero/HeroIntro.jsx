import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { HERO } from './config'
import './intro.css'

// Opening loader, borrowed from the reference video: a cream paper sheet
// counts the workspace up from 0 to 100% while its numerals change type
// treatment, then the whole sheet lifts away like a turned page, casting a
// shadow on the dark hero underneath. Any click or key skips it.
//
// Two callbacks drive the handoff:
//  onMerge - fired the moment the lift starts, so the hero's paper fan can
//            begin flying in while the sheet is still turning (the two
//            sections become one sequence, not one-then-the-other)
//  onDone  - fired when the sheet is fully gone, so the overlay unmounts
export default function HeroIntro({ onMerge, onDone }) {
  const rootRef = useRef(null)
  const numRef = useRef(null)
  const barRef = useRef(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined

    const { count, settle, lift } = HERO.intro
    const counter = { value: 0 }

    // the numeral style changes as the count climbs, like the video's glyphs
    const styleAt = (value) => (value < 24 ? '1' : value < 56 ? '2' : value < 92 ? '3' : '4')

    const timeline = gsap.timeline({ onComplete: onDone })

    // the brand row and monogram warm up while the counter winds up.
    // fromTo (not from): React remounts can re-run this effect after a first
    // pass already zeroed the opacity, and a from tween would then record 0
    // as the end value - the classic .from() trap.
    timeline.fromTo('.intro-mark', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 0)
    timeline.fromTo('.intro-brand, .intro-tag, .intro-skip', { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.08)

    // counter 0 -> 100 with an eased rhythm (fast start, slow settle)
    timeline.to(counter, {
      value: 100,
      duration: count,
      ease: 'power2.inOut',
      onUpdate: () => {
        const value = Math.round(counter.value)
        if (numRef.current) {
          numRef.current.textContent = String(value)
          numRef.current.dataset.style = styleAt(value)
        }
        if (barRef.current) barRef.current.style.transform = `scaleX(${counter.value / 100})`
      },
    }, 0.35)

    // the finished 100% takes one breath before the page turns
    timeline.fromTo('.intro-num', { scale: 1 }, { scale: 1.035, duration: settle / 2, ease: 'power1.out' }, count + 0.35)
    timeline.to('.intro-num', { scale: 1, duration: settle / 2, ease: 'power1.in' }, count + 0.35 + settle / 2)

    // the page lift: the sheet rotates back around its bottom spine
    const liftAt = count + 0.35 + settle
    timeline.call(onMerge, undefined, liftAt)
    timeline.to('.intro-sheet', {
      rotationX: 84,
      transformOrigin: '50% 100%',
      duration: lift,
      ease: 'power3.in',
    }, liftAt)
    timeline.to('.intro-sheet', { opacity: 0, duration: lift * 0.3 }, liftAt + lift * 0.72)

    // the sheet's shadow slides back toward the spine and fades as it lifts
    timeline.fromTo('.intro-shadow', { opacity: 0 }, { opacity: 0.55, duration: lift * 0.25, ease: 'power1.in' }, liftAt)
    timeline.to('.intro-shadow', { opacity: 0, scaleX: 0.55, duration: lift * 0.6, ease: 'power1.in' }, liftAt + lift * 0.3)

    // dev only: lets us freeze the opening at a given second to check it
    if (import.meta.env.DEV) { window.__introTimeline = timeline; window.__gsap = gsap }

    // any click or key skips straight to the reveal
    const skip = () => timeline.progress(1)
    root.addEventListener('click', skip)
    window.addEventListener('keydown', skip)
    return () => {
      root.removeEventListener('click', skip)
      window.removeEventListener('keydown', skip)
      timeline.kill()
    }
  }, [onMerge, onDone])

  return (
    <div className="intro-root" ref={rootRef} aria-hidden="true">
      {/* the perspective wrapper lets the sheet read as a real page in 3D */}
      <div className="intro-perspective">
        <div className="intro-sheet">
          <div className="intro-brand"><b>RESEARCHRADAR</b><small>DOCUMENT WORKFLOW</small></div>
          <div className="intro-counter">
            <span className="intro-mark">R</span>
            <span className="intro-num" data-style="1" ref={numRef}>0</span>
            <span className="intro-pct">%</span>
          </div>
          <span className="intro-tag">LOCAL PAPERS · FREE SOURCES · YOUR MODEL</span>
          <span className="intro-bar"><i ref={barRef} /></span>
          <span className="intro-skip">CLICK TO SKIP</span>
        </div>
      </div>
      {/* the shadow the turning sheet casts onto the hero beneath it */}
      <div className="intro-shadow" />
    </div>
  )
}
