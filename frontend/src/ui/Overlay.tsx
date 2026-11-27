import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { scrollState } from '../state/progress'
import { clamp01, range } from '../scene/timeline'

const captions = [
  { title: 'Send it,', subtitle: 'Bring your research pages into one place.', phase: [0.08, 0.23] },
  { title: 'Scan it,', subtitle: 'A light passes through every page and checks the source material.', phase: [0.23, 0.44] },
  { title: 'Fix it.', subtitle: 'Noise fades, pages flatten, and the evidence comes into focus.', phase: [0.44, 0.58] },
  { title: 'Compile it.', subtitle: 'The clean pages align and gather into one readable draft.', phase: [0.58, 0.84] },
  { title: 'Research tools, brought into one workspace.', subtitle: 'From the first search to the last question, keep your research moving with a focused set of tools.', phase: [0.84, 1] },
]

function opacityAt(progress: number, start: number, end: number) {
  const fade = 0.018
  return Math.min(range(progress, start, Math.min(start + fade, end)), 1 - range(progress, Math.max(start, end - fade), end))
}

export default function Overlay() {
  const captionsRef = useRef<(HTMLDivElement | null)[]>([])
  const progressRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  const hintRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const heroIntro = document.querySelector<HTMLElement>('.paper-hero-intro')
    const overlayRoot = document.querySelector<HTMLElement>('.paper-overlay')
    const update = () => {
      const progress = clamp01(scrollState.current)
      const heroOpacity = 1 - range(progress, 0.04, 0.14)
      if (heroIntro) {
        heroIntro.style.opacity = String(heroOpacity)
        heroIntro.style.transform = `translate3d(0, ${-16 * (1 - heroOpacity)}px, 0)`
        heroIntro.style.pointerEvents = heroOpacity > 0.08 ? 'auto' : 'none'
      }
      overlayRoot?.classList.toggle('is-compiled', progress >= 0.84)
      captionsRef.current.forEach((element, index) => {
        if (!element) return
        const [start, end] = captions[index].phase
        const opacity = opacityAt(progress, start, end)
        element.style.opacity = String(opacity)
        element.style.transform = `translate3d(0, ${12 * (1 - opacity)}px, 0)`
        element.style.pointerEvents = opacity > 0.5 ? 'auto' : 'none'
        if (opacity > 0.5) element.setAttribute('aria-hidden', 'false')
        else element.setAttribute('aria-hidden', 'true')
      })
      if (barRef.current) barRef.current.style.transform = `scaleY(${Math.max(0.015, progress)})`
      if (progressRef.current) progressRef.current.setAttribute('aria-valuenow', String(Math.round(progress * 100)))
      if (hintRef.current) hintRef.current.style.opacity = String(1 - range(progress, 0.01, 0.05))
    }
    gsap.ticker.add(update)
    update()
    return () => { gsap.ticker.remove(update) }
  }, [])

  return <div className="paper-overlay" aria-label="Paper compilation story">
    <div className="paper-overlay-brand"><span>R</span><b>RESEARCHRADAR</b><small>DOCUMENT WORKFLOW</small></div>
    <div className="paper-overlay-copy" aria-live="polite">
      {captions.map((caption, index) => <div
        className={`paper-overlay-caption${index === captions.length - 1 ? ' paper-overlay-caption-compiled' : ''}`}
        key={caption.title}
        ref={(element) => { captionsRef.current[index] = element }}
        aria-hidden="true"
      >
        <span className="paper-overlay-step">0{index + 1} / 05</span>
        <h2>{index === captions.length - 1 ? <>Research tools, brought<br />into one workspace.</> : caption.title}</h2>
        <p>{caption.subtitle}</p>
      </div>)}
    </div>
    <div className="paper-overlay-progress" ref={progressRef} role="progressbar" aria-label="Paper workflow progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
      <span ref={barRef} />
    </div>
    <span className="paper-overlay-hint" ref={hintRef}>SCROLL TO COMPILE <i aria-hidden="true" /></span>
  </div>
}
