import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PaperTextureSet } from './textures'
import { createPaperMaterial } from './PaperMaterial'
import { createPaperLayouts } from './layout'
import type { PaperLayout } from './layout'
import { easeInOutCubic, easeInOutQuint, easeOutExpo, PHASE, range, scanYForProgress } from './timeline'
import { scrollState } from '../state/progress'

const PAPER_COUNT = 14

type PaperRuntime = {
  position: THREE.Vector3
  rotation: THREE.Quaternion
  scale: number
  idle: THREE.Quaternion
  euler: THREE.Euler
}

export default function Papers({ textures }: { textures: PaperTextureSet }) {
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const layouts = useMemo(() => createPaperLayouts(PAPER_COUNT), [])
  const geometry = useMemo(() => {
    const segments = window.innerWidth < 768 ? [32, 45] : [64, 90]
    return new THREE.PlaneGeometry(2.1, 2.97, segments[0], segments[1])
  }, [])
  const materials = useMemo(() => layouts.map((_, index) => createPaperMaterial(textures.dirty[index % 4], textures.clean[index % 4], index * 0.73)), [layouts, textures])
  const runtime = useMemo<PaperRuntime[]>(() => layouts.map(() => ({
    position: new THREE.Vector3(),
    rotation: new THREE.Quaternion(),
    scale: 1,
    idle: new THREE.Quaternion(),
    euler: new THREE.Euler(),
  })), [layouts])

  useEffect(() => () => {
    geometry.dispose()
    materials.forEach((material) => material.dispose())
  }, [geometry, materials])

  useFrame(({ clock }, delta) => {
    const p = scrollState.current
    const scanY = scanYForProgress(p)
    const floatAmount = 1 - range(p, 0.05, 0.25)

    layouts.forEach((layout: PaperLayout, index) => {
      const mesh = meshes.current[index]
      const material = materials[index]
      const frame = runtime[index]
      if (!mesh || !material) return

      const cleanT = easeInOutQuint(range(p, 0.34 + layout.delay * 0.12, 0.55 + layout.delay * 0.08))
      const stackT = easeInOutQuint(range(p, PHASE.merge[0] + layout.delay * 0.1, PHASE.merge[1]))
      const crumple = 1 - easeInOutCubic(range(p, PHASE.clean[0] + layout.delay * 0.1, PHASE.clean[1] + layout.delay * 0.1))

      frame.position.copy(layout.start).lerp(layout.clean, cleanT).lerp(layout.stack, stackT)
      if (floatAmount > 0) frame.position.y += Math.sin(clock.elapsedTime * 0.6 + index) * 0.08 * floatAmount
      frame.rotation.copy(layout.startRotation).slerp(layout.cleanRotation, cleanT).slerp(layout.stackRotation, stackT)
      if (floatAmount > 0) {
        frame.euler.set(Math.sin(clock.elapsedTime * 0.38 + index * 0.7) * 0.025 * floatAmount, 0, Math.cos(clock.elapsedTime * 0.32 + index) * 0.018 * floatAmount)
        frame.idle.setFromEuler(frame.euler)
        frame.rotation.multiply(frame.idle)
      }

      const scale = THREE.MathUtils.lerp(THREE.MathUtils.lerp(layout.startScale, 0.9, cleanT), 1, stackT)
      mesh.position.copy(frame.position)
      mesh.quaternion.copy(frame.rotation)
      mesh.scale.setScalar(scale)

      material.uniforms.uCrumple.value = crumple
      material.uniforms.uScanY.value = scanY
      material.uniforms.uTime.value = clock.elapsedTime
      material.uniforms.uClean01.value = easeOutExpo(range(p, 0.82, 0.92))
      const dissolve = index === layouts.length - 1 ? 1 : 1 - range(p, 0.82 + index * 0.001, 0.92)
      material.uniforms.uOpacity.value = dissolve
    })
  })

  return <group>
    {layouts.map((_, index) => <mesh key={index} ref={(node) => { meshes.current[index] = node }} geometry={geometry} material={materials[index]} frustumCulled={false} renderOrder={index} />)}
  </group>
}
