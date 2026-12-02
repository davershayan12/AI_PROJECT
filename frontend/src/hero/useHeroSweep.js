import { useLayoutEffect } from 'react'
import { gsap } from 'gsap'
import { HERO } from './config'
import { heroCards } from './heroLayout'

// Plays the hero once: the sheets swing in from off-stage, land in a sloppy
// pile, a scan line crosses them, and each sheet compiles into the fan at the
// moment the line reaches it. With reduced motion nothing travels - the sheets
// just print in, in order.
//
// It runs in a layout effect so the entrance pose is on screen before the first
// paint; otherwise the pile would flash for a frame.
// `enabled` stays false while the paper loader covers the stage; the timeline
// is built the moment the loader's page-lift begins, so both play together.
export function useHeroSweep(rootRef, { mobile, reduced, enabled = true }) {
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || !enabled) return undefined

    const layout = heroCards(mobile)
    const cards = Array.from(root.querySelectorAll('[data-hero="card"]')).map((fly, index) => ({
      fly,
      sheet: fly.closest('.hero-card'),
      at: parseFloat(fly.closest('.hero-card')?.style.top || '50') / 100,
      enter: layout[index]?.enter,
    }))
    const copy = Array.from(root.querySelectorAll('[data-hero="copy-item"]'))
    const scan = root.querySelector('[data-hero="scan"]')
    const compile = (sheet) => sheet?.setAttribute('data-state', 'compiled')

    // remounts (and dev double-effects) must start from the raw sheets again
    cards.forEach(({ sheet }) => sheet?.setAttribute('data-state', 'raw'))

    if (reduced) {
      const settle = gsap.timeline({ delay: 0.1 })
      cards.forEach(({ sheet }, index) => settle.call(() => compile(sheet), undefined, index * 0.05))
      settle.fromTo(copy, { opacity: 0 }, { opacity: 1, duration: 0.5, stagger: 0.05 }, 0.05)
      return () => settle.kill()
    }

    const context = gsap.context(() => {
      const { enter, enterStagger, sweep, copy: copyIn } = HERO.duration
      const { enter: enterAt, scan: scanAt } = HERO.start
      const vw = window.innerWidth / 100
      const vh = window.innerHeight / 100
      const timeline = gsap.timeline()

      // sheets tumble in from below the stage, each from its own corner
      timeline.from(cards.map((card) => card.fly), {
        x: (index) => (cards[index].enter?.dx ?? 0) * vw,
        y: (index) => (cards[index].enter?.dy ?? 60) * vh,
        rotation: (index) => cards[index].enter?.rot ?? 0,
        rotationY: (index) => cards[index].enter?.ry ?? 0,
        scale: 0.84,
        transformPerspective: 900,
        duration: enter,
        ease: 'back.out(1.1)',
        stagger: enterStagger,
      }, enterAt)

      if (scan) {
        timeline
          .fromTo(scan, { top: '-14%', opacity: 0 }, { top: '104%', opacity: 1, duration: sweep, ease: 'none' }, scanAt)
          .to(scan, { opacity: 0, duration: 0.4 }, scanAt + sweep - 0.15)
      }

      // the line reaches a sheet at the height that sheet sits at
      cards.forEach(({ fly, sheet, at }) => {
        const hit = scanAt + Math.min(at, 1) * sweep
        timeline.call(() => compile(sheet), undefined, hit)
        timeline.to(fly, { x: 0, y: 0, rotation: 0, scale: 1, duration: 0.62, ease: HERO.ease.out }, hit)
      })

      timeline.fromTo(copy, { opacity: 0, y: 16 }, {
        opacity: 1, y: 0, duration: copyIn, stagger: HERO.duration.copyStagger, ease: HERO.ease.soft, clearProps: 'transform',
      }, scanAt + sweep - 0.1)
      // dev only: lets us freeze the opening at a given second to check it
      if (import.meta.env.DEV) window.__heroTimeline = timeline
    }, root)

    return () => context.revert()
  }, [rootRef, mobile, reduced, enabled])
}
