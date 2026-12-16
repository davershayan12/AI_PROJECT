/**
 * Shared types for the four scroll scenes.
 *
 * A scene receives the loaded textures, the rig origin for its section and a quality
 * tier, then returns a group plus an update and dispose pair. The stage owns the
 * frame loop; scenes never touch the renderer.
 */

import type * as THREE from 'three'
import type { TextureSet } from '../lib/useAssets'

export type Quality = 'low' | 'high'

export type SceneContext = {
  textures: TextureSet
  /** Where the scene's rig looks, in world units. */
  origin: [number, number, number]
  quality: Quality
}

export type SceneHandle = {
  group: THREE.Group
  /** Called every frame with elapsed seconds and the section's own progress. */
  update: (time: number, progress: number) => void
  dispose: () => void
}
