/**
 * The fixed header frame: logo, hairline, the three feature links, menu and sound.
 *
 * All three labels come from config/copy.ts, so wording changes happen in one place.
 */

import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { NAV, UI, type NavItem } from '../config/copy'
import { scrollToY, scrollTopForSection } from '../lib/scrollManager'
import { useSession } from '../state/session'

/** A feather outline: leaf shape, central quill and three barbs. */
function FeatherMark() {
  return (
    <span className="rr-logo__mark">
      <svg viewBox="0 0 19 30" fill="none" aria-hidden="true">
        <path
          d="M9.5 1.5C13.8 6 16.8 11.5 16.8 17.2c0 4.6-3.3 8.3-7.3 8.3S2.2 21.8 2.2 17.2C2.2 11.5 5.2 6 9.5 1.5Z"
          stroke="var(--rr-ink)"
          strokeWidth="1.4"
        />
        <path d="M9.5 2.5v25.5" stroke="var(--rr-ink)" strokeWidth="1.4" strokeLinecap="round" />
        <path
          d="M9.5 18.5 5.6 15M9.5 18.5l3.9-3.5M9.5 23.5l2.8-2.5"
          stroke="var(--rr-ink)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}

/** Scroll to the destination described by a nav item. */
function goTo(item: NavItem) {
  if (item.target === 'top') {
    scrollToY(0)
    return
  }
  scrollToY(scrollTopForSection(item.target.section, item.target.extraViewports ?? 0))
}

function SoundButton() {
  const { soundOn, toggleSound } = useSession()
  return (
    <button
      type="button"
      className={`rr-sound-button${soundOn ? ' is-on' : ''}`}
      aria-pressed={soundOn}
      aria-label={soundOn ? UI.soundOn : UI.soundOff}
      onClick={toggleSound}
    >
      <span className="rr-sound-button__bars" aria-hidden="true">
        {[0, 1, 2, 3].map((bar) => (
          <span
            key={bar}
            className="rr-sound-button__bar"
            style={{ '--rr-bar-delay': `${-0.3 * (bar % 3)}s` } as React.CSSProperties}
          />
        ))}
      </span>
    </button>
  )
}

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Fade the menu over 0.5s, and move focus into it when it opens.
  useEffect(() => {
    const element = menuRef.current
    if (!element) return
    gsap.to(element, {
      autoAlpha: menuOpen ? 1 : 0,
      duration: 0.5,
      ease: 'power2.out',
      onComplete: () => {
        if (menuOpen) element.querySelector<HTMLButtonElement>('.rr-menu__list button')?.focus()
      },
    })
  }, [menuOpen])

  // Escape always closes the menu, like any dialog.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const choose = (item: NavItem) => {
    setMenuOpen(false)
    goTo(item)
  }

  return (
    <header className="rr-header">
      <button type="button" className="rr-logo" onClick={() => scrollToY(0)} aria-label="ResearchRadar home">
        <FeatherMark />
        <span className="rr-logo__wordmark">
          RESEARCH
          <br />
          RADAR
        </span>
      </button>

      <div className="rr-hairline" aria-hidden="true" />

      <div className="rr-nav" role="navigation" aria-label="Research tools">
        {NAV.map((item) => (
          <button key={item.id} type="button" className="rr-nav__item" onClick={() => choose(item)}>
            {item.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="rr-menu-button"
        aria-expanded={menuOpen}
        aria-label={UI.menuOpen}
        onClick={() => setMenuOpen(true)}
      >
        <span className="rr-menu-button__lines" aria-hidden="true">
          {[0, 1, 2].map((line) => (
            <span key={line} className="rr-menu-button__line" />
          ))}
        </span>
      </button>

      <SoundButton />

      <div ref={menuRef} className="rr-menu" role="dialog" aria-modal="true" aria-label="Menu">
        <button type="button" className="rr-menu-close" aria-label={UI.menuClose} onClick={() => setMenuOpen(false)}>
          ✕
        </button>
        <div className="rr-menu__list" role="navigation" aria-label="Research tools">
          {NAV.map((item) => (
            <button key={item.id} type="button" className="rr-nav__item" onClick={() => choose(item)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}
