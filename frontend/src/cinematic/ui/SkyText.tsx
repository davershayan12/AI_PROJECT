/**
 * Section 1's page text.
 *
 * The words live in the DOM above the canvas, not inside WebGL, so they stay
 * selectable, searchable and readable by screen readers. They fade in once the
 * loader hands over, and out again as the camera leaves the sky.
 */

import type { CSSProperties } from 'react'
import { SKY_COPY } from '../config/copy'

type SkyTextProps = {
  /** 1 while the opening screen is held, falling to 0 as the camera dives. */
  visibility: number
  /** True once the intro has finished; gates the initial fade-in. */
  introduced: boolean
}

/** Opacity is expressed as a style so React re-renders stay cheap. */
function fade(value: number): CSSProperties {
  return {
    opacity: value,
    transform: `translateY(${(1 - value) * 14}px)`,
    transition: 'opacity .6s ease, transform .6s ease',
  }
}

export function SkyText({ visibility, introduced }: SkyTextProps) {
  const shown = introduced ? visibility : 0

  return (
    <div className="rr-copy rr-copy--sky" aria-hidden={shown < 0.1}>
      <div className="rr-copy__block" style={fade(shown)}>
        <p className="rr-copy__eyebrow">{SKY_COPY.eyebrow}</p>
        <h1 className="rr-copy__headline">
          {SKY_COPY.headline.map((line) => (
            <span key={line} className="rr-copy__line">{line}</span>
          ))}
        </h1>
        <p className="rr-copy__body">{SKY_COPY.body}</p>
      </div>
    </div>
  )
}
