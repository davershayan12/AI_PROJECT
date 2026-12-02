// Everything the hero fan is tuned by. Change a number here, not in the timeline.
export const HERO = {
  cards: { desktop: 7, mobile: 4 },
  // the beats of the opening, in seconds
  start: { enter: 0.05, scan: 1.32 },
  // the paper loader: count 0->100, one settling breath, then the sheet
  // lifts away around its bottom spine (the hero fan starts mid-lift)
  intro: { count: 1.55, settle: 0.25, lift: 0.85 },
  duration: { enter: 0.95, enterStagger: 0.07, sweep: 1.15, copy: 0.7, copyStagger: 0.06 },
  ease: { out: 'expo.out', in: 'power4.out', soft: 'power2.out' },
  colors: { accent: '#00bc7c' },
  motion: {
    // Windows 'Animation effects' off makes every browser report
    // prefers-reduced-motion: reduce, which would hide the whole opening.
    // The hero is the page's one showpiece, so it plays either way; set this
    // to true for a print-in fallback with no travel.
    respectReducedMotion: false,
  },
}
