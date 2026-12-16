/**
 * A section's page text.
 *
 * One component for every section: the words live in the DOM above the canvas, so
 * they stay selectable, searchable and readable by screen readers. Each block fades
 * and lifts as its section becomes active.
 */

import type { CSSProperties } from 'react'

export type SectionCopy = {
  eyebrow: string
  headline: readonly string[]
  body: string
  /** Optional short list; rendered as a plain list, never as fake UI. */
  features?: readonly string[]
}

type SectionTextProps = {
  copy: SectionCopy
  /** 0..1: how present this block should be. */
  visibility: number
  /** Side of the screen the block sits on; alternates between sections. */
  align: 'start' | 'end'
}

/** Opacity and lift are inline so React re-renders stay cheap. */
function fade(value: number): CSSProperties {
  return {
    opacity: value,
    transform: `translateY(${(1 - value) * 14}px)`,
    transition: 'opacity .6s ease, transform .6s ease',
  }
}

export function SectionText({ copy, visibility, align }: SectionTextProps) {
  return (
    <div
      className={`rr-copy rr-copy--${align}`}
      aria-hidden={visibility < 0.1}
      // A hidden block must not catch focus or be announced.
      style={{ pointerEvents: 'none' }}
    >
      <div className="rr-copy__block" style={fade(visibility)}>
        <p className="rr-copy__eyebrow">{copy.eyebrow}</p>
        <h2 className="rr-copy__headline">
          {copy.headline.map((line) => (
            <span key={line} className="rr-copy__line">{line}</span>
          ))}
        </h2>
        <p className="rr-copy__body">{copy.body}</p>
        {copy.features ? (
          <ul className="rr-copy__features">
            {copy.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}
