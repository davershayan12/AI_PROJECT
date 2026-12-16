/**
 * Section 1 — the reference sky.
 *
 * Assembles the paper vortex, the sky disc and the snow field around the exported
 * shoal origin, and reports its own progress-driven uniforms.
 */

import * as THREE from 'three'
import { PAPER_ASPECT, createSilhouetteSheet, createSheetAttributes } from '../../materials/paperGeometry'
import { createPaperMaterial } from '../../materials/paperMaterial'
import { createSkyDisc, createSnow, type SkyDisc, type SnowField } from './SkyElements'
import { createVortex, type Vortex } from './Vortex'
import type { TextureSet } from '../../lib/useAssets'
import type { SceneContext, SceneHandle } from '../types'

/** The sky's own value, distinct from the page: a cool paper daylight. */
const SKY_EDGE = new THREE.Color(0x3a3740)
const SNOW_COLOUR = new THREE.Color(0xd3d5db)

export function createSkyScene(context: SceneContext): SceneHandle {
  const { textures, origin, quality } = context
  const count = quality === 'low' ? 700 : 1400

  // Textures are optional by type; fall back to a 1x1 white pixel so the scene still draws.
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  white.needsUpdate = true
  const skyTexture = textures.sky ?? white
  const paperTexture = textures.paperClean0 ?? white
  const printTexture = textures.paperScrambled0 ?? white

  const group = new THREE.Group()
  group.position.set(origin[0], origin[1], origin[2])

  const sky: SkyDisc = createSkyDisc(skyTexture, SKY_EDGE)
  group.add(sky.mesh)

  // The vortex sits right of centre on wide screens so the opening copy has room.
  // On phones the copy sits at the bottom, so the vortex lifts and pulls back to fit.
  const wide = window.innerWidth > 900
  const vortexGroup = new THREE.Group()
  if (wide) {
    vortexGroup.position.set(3.4, -0.4, 0)
  } else {
    vortexGroup.position.set(0, 3.1, -9)
    vortexGroup.scale.setScalar(0.82)
  }
  group.add(vortexGroup)

  const snow: SnowField = createSnow({
    count: quality === 'low' ? 1500 : 3000,
    colour: SNOW_COLOUR,
    viewportHeight: window.innerHeight,
    pixelRatio: Math.min(window.devicePixelRatio, 1.5),
  })
  group.add(snow.points)

  const paperMaterial = createPaperMaterial({ printTexture, paperTexture })
  paperMaterial.uniforms.uAspect.value = PAPER_ASPECT

  const geometry = createSilhouetteSheet()
  const attributes = createSheetAttributes(count)
  geometry.setAttribute('aOffset', attributes.aOffset)
  geometry.setAttribute('aRotation', attributes.aRotation)
  geometry.setAttribute('aPhase', attributes.aPhase)
  geometry.setAttribute('aScale', attributes.aScale)
  geometry.setAttribute('aCurl', new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1))
  geometry.instanceCount = count

  const vortex: Vortex = createVortex({
    count,
    geometry,
    material: paperMaterial,
    origin: [0, 0, 0],
  })
  vortexGroup.add(vortex.mesh)

  return {
    group,
    update: (time) => {
      vortex.update(time)
      sky.update(time)
      snow.update(time, window.innerHeight, Math.min(window.devicePixelRatio, 1.5))
    },
    dispose: () => {
      vortex.dispose()
      sky.dispose()
      snow.dispose()
      paperMaterial.dispose()
      white.dispose()
    },
  }
}
