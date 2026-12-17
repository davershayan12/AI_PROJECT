/**
 * The cinematic landing root.
 *
 * Page order mirrors the spec: a fixed full-screen canvas, the fixed header and
 * scroll prompt, the section text that rides above the canvas, then the tall empty
 * sections that supply the scroll distance.
 */

import { useCallback, useEffect, useState } from 'react'
import { SECTIONS } from '../cinematic/config/sections'
import { useAssets } from '../cinematic/lib/useAssets'
import { useScrollEngine } from '../cinematic/lib/useScrollEngine'
import { setScrollLocked } from '../cinematic/lib/scrollManager'
import { SceneStage, type CameraSample } from '../cinematic/scene/SceneStage'
import { SessionProvider, useSession } from '../cinematic/state/session'
import { CameraOverlay } from '../cinematic/ui/ProgressOverlay'
import { PAPERS_COPY, CHECK_COPY } from '../cinematic/config/copy'
import { SectionText } from '../cinematic/ui/SectionText'
import { Header } from '../cinematic/ui/Header'
import { Loader } from '../cinematic/ui/Loader'
import { ScrollPrompt } from '../cinematic/ui/ScrollPrompt'
import { SkyText } from '../cinematic/ui/SkyText'
import '../cinematic/ui/cinematic.css'
import '../cinematic/ui/native-scope.css'

function LandingInner() {
  const { textures, progress, error } = useAssets()
  const { introDone, setIntroDone, setIntroProgress } = useSession()
  const [sample, setSample] = useState<CameraSample | null>(null)
  const driversRef = useScrollEngine(() => {
    /* Feature scenes arrive in later phases; drivers already track scroll. */
  })
  const drivers = driversRef.current

  // Intro contract: the page unlocks 2s after the loader hands over (the spec's
  // 2s unlock / 3s scroll-prompt timing).
  useEffect(() => {
    if (!introDone) return
    const unlock = window.setTimeout(() => {
      setScrollLocked(false)
      setIntroProgress(1)
    }, 2000)
    return () => window.clearTimeout(unlock)
  }, [introDone, setIntroProgress])

  const onLoaderDone = useCallback(() => setIntroDone(true), [setIntroDone])

  // Each block fades in as its section takes over and out as the next begins.
  const skyProgress = sample?.progress[0] ?? 0
  const moonProgress = sample?.progress[1] ?? 0
  const skyVisibility = Math.max(0, 1 - skyProgress * 2.6)
  // Section 2's copy reads during the camera's hold, then clears before the dive.
  const moonVisibility = (() => {
    const fadeIn = Math.min(1, Math.max(0, (skyProgress - 0.92) / 0.08))
    const fadeOut = 1 - Math.min(1, Math.max(0, (moonProgress - 0.55) / 0.2))
    return Math.min(fadeIn, fadeOut)
  })()

  // Section 3's copy reads while the camera settles onto the lake.
  const iceProgress = sample?.progress[2] ?? 0
  const iceVisibility = (() => {
    const fadeIn = Math.min(1, Math.max(0, (moonProgress - 0.85) / 0.15))
    const fadeOut = 1 - Math.min(1, Math.max(0, (iceProgress - 0.6) / 0.25))
    return Math.min(fadeIn, fadeOut)
  })()

  return (
    <div className="rr-cine">
      <SceneStage drivers={drivers} textures={textures} onReady={() => undefined} onSample={setSample} />

      <Header />
      <SkyText visibility={skyVisibility} introduced={introDone} />
      <SectionText copy={PAPERS_COPY} visibility={introDone ? moonVisibility : 0} align="end" />
      <SectionText copy={CHECK_COPY} visibility={introDone ? iceVisibility : 0} align="start" />
      <ScrollPrompt visible={introDone && skyVisibility > 0.5} />

      <main>
        {SECTIONS.map((section) => (
          <section
            key={section.id}
            id={`rr-section-${section.index}`}
            className="rr-section"
            style={{ height: `${section.heightVh}vh` }}
            aria-label={section.id}
            aria-hidden="true"
          />
        ))}
      </main>

      <CameraOverlay sample={sample} />
      {error ? <p className="rr-load-error" role="status">{error}</p> : null}
      <Loader progress={progress} onDone={onLoaderDone} />
    </div>
  )
}

export default function CinematicLanding() {
  return (
    <SessionProvider>
      <LandingInner />
    </SessionProvider>
  )
}
