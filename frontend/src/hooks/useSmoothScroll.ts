import { useEffect } from 'react'
import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { scrollState } from '../state/progress'

gsap.registerPlugin(ScrollTrigger)

export default function useSmoothScroll() {
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const lenis = new Lenis({
      lerp: reducedMotion ? 1 : 0.08,
      smoothWheel: !reducedMotion,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
    })
    const tick = (time: number) => lenis.raf(time * 1000)
    const scrollTrigger = ScrollTrigger.create({
      trigger: '.scroll-space',
      start: 'top top',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => { scrollState.target = self.progress },
    })
    const onLenisScroll = () => ScrollTrigger.update()
    lenis.on('scroll', onLenisScroll)
    gsap.ticker.lagSmoothing(0)
    gsap.ticker.add(tick)
    ScrollTrigger.refresh()

    let active = true
    document.fonts?.ready.then(() => { if (active) ScrollTrigger.refresh() })

    return () => {
      active = false
      scrollTrigger.kill()
      lenis.off('scroll', onLenisScroll)
      gsap.ticker.remove(tick)
      gsap.ticker.lagSmoothing(500, 33)
      lenis.destroy()
      scrollState.target = 0
      scrollState.current = 0
      scrollState.velocity = 0
    }
  }, [])
}
