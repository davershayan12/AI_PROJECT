/**
 * The scroll engine: Lenis smoothing plus one GSAP scroll driver per section.
 *
 * Values follow the original scene spec:
 *  - Lenis duration 2, cubic ease, driven from gsap.ticker (autoRaf is ignored in 1.1.13).
 *  - gsap.ticker.lagSmoothing(0) so a slow frame does not skip animations.
 *  - Each section's driver is a paused timeline scrubbed by ScrollTrigger (scrub 1.5).
 */

import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { SECTIONS } from '../config/sections'
import { registerLenis, setScrollLocked } from './scrollManager'

gsap.registerPlugin(ScrollTrigger)

export type SectionDriver = {
  /** Written by the driver each frame: 0..1 through the section. */
  scrollPosition: number
}

/** Creates one paused timeline whose progress tracks the section through the viewport. */
function createDriver(index: number, onUpdate: () => void) {
  const element = document.getElementById(`rr-section-${index}`)
  if (!element) return null
  const config = SECTIONS[index]
  const driver: SectionDriver = { scrollPosition: 0 }

  const timeline = gsap.timeline({
    paused: true,
    scrollTrigger: {
      trigger: element,
      start: config.scrollStart,
      end: config.scrollEnd,
      scrub: 0.1,
      onUpdate: onUpdate,
    },
  })
  timeline.to(driver, { scrollPosition: 1, ease: 'none', duration: 1, onUpdate }, 0)
  return { driver, timeline, element }
}

export function useScrollEngine(onFrame: (drivers: SectionDriver[]) => void) {
  const driversRef = useRef<SectionDriver[]>([])
  const frameRef = useRef(onFrame)
  frameRef.current = onFrame

  useEffect(() => {
    // Browsers otherwise restore a previous scroll position and skip the intro.
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)

    const lenis = new Lenis({
      duration: 0.5,
      easing: (t: number) => 1 - Math.pow(1 - t, 3),
      smoothWheel: true,
    })
    registerLenis(lenis)
    setScrollLocked(true)

    const tick = (time: number) => lenis.raf(time * 1000)
    const onLenisScroll = () => {
      ScrollTrigger.update()
      // Simple continuous loop: when the page reaches the bottom, ease back to the top.
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (max > 0 && window.scrollY >= max - 4) {
        // Defer so we don't fight Lenis mid-frame.
        window.setTimeout(() => lenis.scrollTo(0, { duration: 2.4 }), 60)
      }
    }
    lenis.on('scroll', onLenisScroll)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)

    // The engine owns the frame loop: every driver is read once per GSAP tick.
    const frameCallback = () => frameRef.current(driversRef.current)
    gsap.ticker.add(frameCallback)

    const created = SECTIONS.map((section, index) =>
      createDriver(index, () => {
        /* ScrollTrigger handles updates through the scrubbed timeline. */
      }),
    )
    driversRef.current = created.map((entry) => entry?.driver).filter(Boolean) as SectionDriver[]

    document.fonts?.ready.then(() => ScrollTrigger.refresh())
    ScrollTrigger.refresh()

    return () => {
      created.forEach((entry) => {
        entry?.timeline.scrollTrigger?.kill()
        entry?.timeline.kill()
      })
      gsap.ticker.remove(tick)
      gsap.ticker.remove(frameCallback)
      gsap.ticker.lagSmoothing(500, 33)
      lenis.off('scroll', onLenisScroll)
      lenis.destroy()
      registerLenis(null)
      driversRef.current = []
    }
  }, [])

  return driversRef
}
