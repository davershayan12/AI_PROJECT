/**
 * A tiny singleton that lets UI components drive scrolling.
 *
 * The header needs to scroll before the engine has mounted, so the engine registers
 * its Lenis instance here and the UI calls through this object.
 */

import type Lenis from 'lenis'

type ScrollApi = {
  lenis: Lenis | null
  /** True while the landing locks the page (loader and intro). */
  locked: boolean
}

const api: ScrollApi = { lenis: null, locked: true }

/** Scroll to a page position over the cinematic 2.5s glide. */
export function scrollToY(top: number) {
  if (api.lenis) {
    api.lenis.scrollTo(top, { duration: 2.5 })
    return
  }
  window.scrollTo({ top, behavior: 'smooth' })
}

/** Top of a scroll section in pixels, plus an optional number of extra viewports. */
export function scrollTopForSection(sectionIndex: number, extraViewports = 0) {
  const section = document.getElementById(`rr-section-${sectionIndex}`)
  if (!section) return 0
  const top = section.getBoundingClientRect().top + window.scrollY
  return top + extraViewports * window.innerHeight
}

/** Called by the scroll engine once Lenis exists. */
export function registerLenis(lenis: Lenis | null) {
  api.lenis = lenis
}

/** Lock or unlock page scrolling (the intro keeps it locked for the first 2s). */
export function setScrollLocked(locked: boolean) {
  api.locked = locked
  if (api.lenis) {
    if (locked) api.lenis.stop()
    else api.lenis.start()
  }
  document.documentElement.classList.toggle('rr-scroll-locked', locked)
}

export const scrollApi = api
