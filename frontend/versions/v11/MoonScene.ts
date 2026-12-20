/**
 * Section 2 — the moon.
 *
 * The camera arrives from the sky, holds while the copy reads, then travels toward
 * the moon. This scene adds the moon, its halo, the god-ray fan and three shoals of
 * paper flying the exported paths.
 */

import * as THREE from 'three'
import { EARTH_TRANSFORM, MOON_SCALE_FACTOR, MOON_SHOAL_PATHS } from '../../config/camera'
import { PAPER_ASPECT, createSilhouetteSheet, createSheetAttributes } from '../../materials/paperGeometry'
import { createPaperMaterial } from '../../materials/paperMaterial'
import { createGodRays, type GodRays } from './GodRays'
import { createMoon, type Moon } from './Moon'
import { createShoals, type Shoals } from './Shoals'
import type { SceneContext, SceneHandle } from '../types'

/** Moonlight: silver-white, never a warm hue, so it stays inside the palette. */
const MOON_GLOW = new THREE.Color(0x6a7080)

export function createMoonScene(context: SceneContext): SceneHandle {
  const { textures, quality } = context
  const count = quality === 'low' ? 220 : 520

  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  white.needsUpdate = true

  const group = new THREE.Group()

  // Star field background for section 2.
  const starCount = 800
  const starGeo = new THREE.BufferGeometry()
  const starPos = new Float32Array(starCount * 3)
  const starSize = new Float32Array(starCount)
  for (let i = 0; i < starCount; i++) {
    starPos[i*3] = (Math.random() - 0.5) * 200
    starPos[i*3+1] = (Math.random() - 0.5) * 200
    starPos[i*3+2] = (Math.random() - 0.5) * 200
    starSize[i] = Math.random() * 1.5 + 0.5
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  starGeo.setAttribute('size', new THREE.BufferAttribute(starSize, 1))
  const starMat = new THREE.PointsMaterial({
    color: 0xc8cad0,
    size: 0.6,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  })
  const stars = new THREE.Points(starGeo, starMat)
  group.add(stars)

  // The fan hangs in front of the moon's face, not on its centre. Centred on the moon it
  // would be a 26-unit quad only ~5.5 units from the lens, i.e. the camera inside it.
  const moonScale = EARTH_TRANSFORM.scale * MOON_SCALE_FACTOR
  const rayPosition: [number, number, number] = [
    EARTH_TRANSFORM.position[0],
    EARTH_TRANSFORM.position[1],
    EARTH_TRANSFORM.position[2] + moonScale + 1.2,
  ]
  const rays: GodRays = createGodRays({
    colour: MOON_GLOW,
    position: rayPosition,
    size: 18,
  })
  group.add(rays.mesh)

  const moon: Moon = createMoon({
    texture: textures.earth ?? white,
    glowColour: MOON_GLOW,
    position: EARTH_TRANSFORM.position,
    quaternion: EARTH_TRANSFORM.quaternion,
    scale: moonScale,
  })
  group.add(moon.mesh, moon.halo)

  // Paper shoals: the same upright sheet material as section 1.
  const paperMaterial = createPaperMaterial({
    printTexture: textures.paperScrambled0 ?? white,
    paperTexture: textures.paperClean0 ?? white,
    fogNear: 6,
    fogFar: 40,
  })
  paperMaterial.uniforms.uAspect.value = PAPER_ASPECT

  const geometry = createSilhouetteSheet()
  const attributes = createSheetAttributes(count)
  geometry.setAttribute('aOffset', attributes.aOffset)
  geometry.setAttribute('aRotation', attributes.aRotation)
  geometry.setAttribute('aPhase', attributes.aPhase)
  geometry.setAttribute('aScale', attributes.aScale)
  geometry.setAttribute('aCurl', new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1))
  geometry.instanceCount = count

  const shoals: Shoals = createShoals({
    geometry,
    material: paperMaterial,
    paths: [MOON_SHOAL_PATHS.one, MOON_SHOAL_PATHS.two, MOON_SHOAL_PATHS.three],
    count,
  })
  group.add(shoals.mesh)

  return {
    group,
    update: (time, progress) => {
      moon.update(time, progress)
      // Rays strengthen as the camera turns into the moon's light.
      const rayStrength = 0.35 + Math.min(progress, 1) * 0.45
      rays.update(time, rayStrength)
      shoals.update(time, progress)
    },
    dispose: () => {
      moon.dispose()
      rays.dispose()
      shoals.dispose()
      paperMaterial.dispose()
      starGeo.dispose()
      starMat.dispose()
      white.dispose()
    },
  }
}
