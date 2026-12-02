import { useCallback, useRef, useState } from 'react'
import { Activity, ArrowRight } from 'lucide-react'
import HeroCards from './HeroCards'
import HeroIntro from './HeroIntro'
import { useHeroSweep } from './useHeroSweep'
import { useHeroHandoff } from './useHeroHandoff'
import { useMediaQuery } from './useMediaQuery'
import { HERO } from './config'
import './hero.css'

const NAV = [
  ['Paper process', '#paper-workflow'],
  ['Features', '#features'],
  ['Sources', '#integrations'],
  ['Workflow', '#workflow'],
  ['FAQ', '#faq'],
]

// The landing hero. A paper loader counts up and lifts away like a turned
// page; mid-lift the sheets fly in, land messy, a scan crosses them and
// compiles them into the fan, and the copy arrives on top.
export default function HeroStage({ onLaunch }) {
  const rootRef = useRef(null)
  const mobile = useMediaQuery('(max-width: 760px)')
  const prefersReduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const reduced = prefersReduced && HERO.motion.respectReducedMotion
  // With reduced motion the loader never mounts and the fan prints in at once.
  // Otherwise the intro plays and flips `playing` the moment its page-lift
  // starts, so the fan flies in while the sheet is still turning.
  const [playing, setPlaying] = useState(reduced)
  const [introGone, setIntroGone] = useState(reduced)
  const handleMerge = useCallback(() => setPlaying(true), [])
  const handleDone = useCallback(() => setIntroGone(true), [])
  useHeroSweep(rootRef, { mobile, reduced, enabled: playing })
  useHeroHandoff(rootRef)

  return (
    <section className="rr-hero hero-stage" id="top" ref={rootRef}>
      {!introGone && <HeroIntro onMerge={handleMerge} onDone={handleDone} />}
      <HeroCards mobile={mobile} />
      <span className="hero-scan" data-hero="scan" aria-hidden="true" />

      <div className="rr-nav-shell">
        <nav className="rr-nav" aria-label="Main navigation">
          <a href="#top" className="rr-logo"><span><Activity size={16} aria-hidden="true" /></span>ResearchRadar</a>
          <div className="rr-nav-links">
            {NAV.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
          </div>
          <button type="button" onClick={() => onLaunch('overview')}>Open workspace <ArrowRight size={15} aria-hidden="true" /></button>
        </nav>
      </div>

      <div className="rr-hero-content">
        <span className="rr-hero-kicker" data-hero="copy-item"><i />A CLEARER WAY TO WORK WITH RESEARCH</span>
        <h1 id="hero-title" tabIndex={-1}>
          <span className="hero-line"><span data-hero="copy-item">Let your research</span></span>
          <span className="hero-line"><span data-hero="copy-item">reach the <em>next level.</em></span></span>
        </h1>
        <p data-hero="copy-item">Find the papers, passages, and perspectives that move your work forward.</p>
        <button type="button" data-hero="copy-item" onClick={() => onLaunch('overview')}>Explore ResearchRadar <ArrowRight size={16} aria-hidden="true" /></button>
        <small data-hero="copy-item">Your papers · your sources · your local model</small>
      </div>
    </section>
  )
}
