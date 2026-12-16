/**
 * The "Scroll to explore" prompt, which rises in once the intro has finished.
 */

import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { UI } from '../config/copy'

type ScrollPromptProps = {
  /** Show the prompt (after the 3s intro point) or hide it (once the landing scrolled away). */
  visible: boolean
  /** Skip the slide animation when the page starts mid-way. */
  immediate?: boolean
}

export function ScrollPrompt({ visible, immediate = false }: ScrollPromptProps) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!root.current) return
    gsap.to(root.current, {
      autoAlpha: visible ? 1 : 0,
      y: visible ? 0 : '4rem',
      duration: immediate ? 0 : 1.5,
      ease: 'expo.out',
      overwrite: true,
    })
  }, [visible, immediate])

  return (
    <div ref={root} className="rr-scroll-prompt" style={{ opacity: 0, visibility: 'hidden' }} aria-hidden="true">
      <span className="rr-scroll-prompt__label">{UI.scrollPrompt}</span>
      <span className="rr-scroll-prompt__line" />
    </div>
  )
}
