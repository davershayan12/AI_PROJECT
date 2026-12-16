/**
 * The four scroll sections.
 *
 * Heights and ScrollTrigger ranges come from the original scene spec and are kept
 * as data so the scene components stay free of magic numbers.
 */

export type SectionConfig = {
  /** Section index, 0-based, used by nav targets and UI layers. */
  index: number
  id: string
  /** Height in viewport units; the sum (see TOTAL_HEIGHT_VH) supplies the scroll distance. */
  heightVh: number
  /** ScrollTrigger range, in the "start end" string form GSAP understands. */
  scrollStart: string
  scrollEnd: string
  /** Where on the camera path (0..1) this section finishes. */
  pathRangeEnd: number
  cameraZOffset: number
  /** Only sections 3 and 4 use the slow Brownian camera drift. */
  brownianDrift: boolean
}

export const SECTIONS: SectionConfig[] = [
  {
    index: 0,
    id: 'sky',
    heightVh: 300,
    scrollStart: 'top top',
    scrollEnd: 'bottom top-=35%',
    pathRangeEnd: 0.6,
    cameraZOffset: 16,
    brownianDrift: false,
  },
  {
    index: 1,
    id: 'papers',
    heightVh: 700,
    scrollStart: 'top top+=35%',
    scrollEnd: 'bottom top-=35%',
    pathRangeEnd: 0.82,
    cameraZOffset: 9.5,
    brownianDrift: false,
  },
  {
    index: 2,
    id: 'check',
    heightVh: 600,
    scrollStart: 'top top+=35%',
    scrollEnd: 'bottom top-=120%',
    pathRangeEnd: 1,
    cameraZOffset: 50,
    brownianDrift: true,
  },
  {
    index: 3,
    id: 'improve',
    heightVh: 1000,
    scrollStart: 'top top+=100%',
    scrollEnd: 'bottom bottom',
    pathRangeEnd: 0.99,
    cameraZOffset: 5,
    brownianDrift: true,
  },
]

/** Total scroll distance; shown in the dev overlay to confirm the page length. */
export const TOTAL_HEIGHT_VH = SECTIONS.reduce((sum, section) => sum + section.heightVh, 0)
