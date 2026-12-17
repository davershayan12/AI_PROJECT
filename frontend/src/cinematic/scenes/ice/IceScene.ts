/**
 * Section 3 — the ice lake.
 *
 * The camera descends onto a frozen lake under a dawn dome, with three flocks of paper
 * circling above it.
 */

import * as THREE from 'three'
import { DAWN_FLOCK_PATHS } from '../../config/camera'
import { PAPER_ASPECT, createSilhouetteSheet, createSheetAttributes } from '../../materials/paperGeometry'
import { createPaperMaterial } from '../../materials/paperMaterial'
import { createFlocks, type Flocks } from './Flocks'
import { createFrozenWorld, type FrozenWorld } from './FrozenWorld'
import type { SceneContext, SceneHandle } from '../types'

export function createIceScene(context: SceneContext): SceneHandle {
  const { textures, quality } = context
  const count = quality === 'low' ? 260 : 620

  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  white.needsUpdate = true

  const group = new THREE.Group()

  const world: FrozenWorld = createFrozenWorld({
    skyTexture: textures.dawn ?? white,
    quality,
  })
  group.add(world.group)

  const paperMaterial = createPaperMaterial({
    printTexture: textures.paperClean0 ?? white,
    paperTexture: textures.paperClean0 ?? white,
    fogNear: 40,
    fogFar: 200,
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

  const flocks: Flocks = createFlocks({
    geometry,
    material: paperMaterial,
    paths: [DAWN_FLOCK_PATHS.low, DAWN_FLOCK_PATHS.highOne, DAWN_FLOCK_PATHS.highTwo],
    count,
  })
  group.add(flocks.mesh)

  return {
    group,
    // The rig descends 50 units while looking down at the lake, so the whole frozen world
    // rides with the lens. Built at a fixed y it is abandoned the moment the camera moves,
    // leaving nothing but empty sky in frame.
    followCamera: (camera) => {
      camera.getWorldPosition(group.position)
      // The lake sits flat beneath the viewer, and the dome and flocks keep their offsets.
      group.position.y -= 26
    },
    update: (time, progress) => {
      world.update(time, progress)
      flocks.update(time, progress)
    },
    dispose: () => {
      world.dispose()
      flocks.dispose()
      paperMaterial.dispose()
      white.dispose()
    },
  }
}
