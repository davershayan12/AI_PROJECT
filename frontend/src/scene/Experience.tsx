import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Preload } from '@react-three/drei'
import * as THREE from 'three'
import Background from './Background'
import Papers from './Papers'
import ScannerBeam from './ScannerBeam'
import FinalDocument from './FinalDocument'
import { createTextureSet } from './textures'
import type { PaperTextureSet } from './textures'
import { easeInOutCubic, PHASE, range } from './timeline'
import { scrollState } from '../state/progress'

function CameraRig() {
  const { camera } = useThree()
  const reducedMotion = useRef(false)
  const target = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncPreference = () => { reducedMotion.current = query.matches }
    syncPreference()
    query.addEventListener?.('change', syncPreference)
    return () => query.removeEventListener?.('change', syncPreference)
  }, [])

  useFrame(({ clock }, delta) => {
    const p = scrollState.current
    const scan = easeInOutCubic(range(p, PHASE.scan[0], PHASE.scan[1]))
    const merge = easeInOutCubic(range(p, PHASE.merge[0], PHASE.merge[1]))
    const compile = easeInOutCubic(range(p, PHASE.compile[0], PHASE.compile[1]))
    let z = THREE.MathUtils.lerp(11, 12.5, scan)
    z = THREE.MathUtils.lerp(z, 8.5, merge)
    z = THREE.MathUtils.lerp(z, 7, compile)
    const drift = reducedMotion.current ? 0 : 1
    target.set(Math.sin(clock.elapsedTime * 0.2) * 0.6 * drift, Math.cos(clock.elapsedTime * 0.15) * 0.3 * drift, z)
    camera.position.x = THREE.MathUtils.damp(camera.position.x, target.x, 3.2, delta)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, target.y, 3.2, delta)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, target.z, 3.2, delta)
    camera.lookAt(0, 0, 0)
  })
  return null
}

function ScrollProgress() {
  useFrame((_, delta) => {
    scrollState.current = THREE.MathUtils.damp(scrollState.current, scrollState.target, 5, delta)
    scrollState.velocity = scrollState.target - scrollState.current
  })
  return null
}

function TextureScene({ textures }: { textures: PaperTextureSet }) {
  return <>
    <ScrollProgress />
    <Background />
    <fog attach="fog" args={['#0b0f1a', 10, 24]} />
    <ambientLight intensity={0.8} />
    <directionalLight position={[-5, 8, 8]} intensity={0.35} color="#fff2d6" />
    <directionalLight position={[6, -4, 5]} intensity={0.2} color="#80bfff" />
    <Papers textures={textures} />
    <ScannerBeam />
    <FinalDocument textures={textures} />
    <CameraRig />
    <Preload all />
  </>
}

export default function Experience() {
  const textures = useMemo(() => createTextureSet(), [])
  const disposeTimer = useRef<number | null>(null)

  useEffect(() => {
    if (disposeTimer.current !== null) window.clearTimeout(disposeTimer.current)
    return () => {
      disposeTimer.current = window.setTimeout(() => {
        ;[...textures.dirty, ...textures.clean, textures.cover, textures.stamp, textures.halo].forEach((texture) => texture.dispose())
      }, 0)
    }
  }, [textures])

  return <Canvas
    className="paper-canvas"
    dpr={[1, 1.6]}
    gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
    camera={{ fov: 40, position: [0, 0, 11], near: 0.1, far: 60 }}
    fallback={<div className="paper-canvas-fallback">Your browser could not start the 3D paper preview.</div>}
  >
    <color attach="background" args={['#0b0f1a']} />
    <TextureScene textures={textures} />
  </Canvas>
}
