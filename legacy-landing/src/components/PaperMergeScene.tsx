import type { ReactNode } from 'react'
import useSmoothScroll from '../hooks/useSmoothScroll'
import Experience from '../scene/Experience'
import Overlay from '../ui/Overlay'
import '../styles.css'

export default function PaperMergeScene({ children }: { children: ReactNode }) {
  useSmoothScroll()

  return <section className="scroll-space" id="paper-workflow" aria-label="From scattered research pages to one compiled document">
    <div className="paper-scroll-fixed">
      <Experience />
      <Overlay />
      <div className="paper-hero-intro">{children}</div>
    </div>
  </section>
}
