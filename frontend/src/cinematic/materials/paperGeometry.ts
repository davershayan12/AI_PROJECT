/**
 * Geometry generators for the paper that flies through every scene.
 *
 * Each sheet is an A4-proportioned plane, pivoted on its leading edge so the
 * flight code can place it by position + heading with no extra maths per instance.
 *
 * Two variants exist because the scenes need different things:
 *  - `createSheetGeometry` keeps every vertex, so the vertex shader can curl and
 *    flutter it (used for sheets near the camera and per-object instances).
 *  - `createSilhouetteSheet` collapses the sheet onto a single segment that records
 *    its width, which is enough for the shader to curl a whole sheet per instance.
 *    That keeps 1,400 sheets cheap on a CPU-only laptop.
 */

import * as THREE from 'three'

/** A4 sheet proportions: height / width. */
export const PAPER_ASPECT = 1.414

/** Unit sheet: 1 wide, 1.414 tall, in the XY plane, centred on the origin. */
export function createSheetGeometry(segments = 12): THREE.PlaneGeometry {
  return new THREE.PlaneGeometry(1, PAPER_ASPECT, segments, segments)
}

/**
 * Collapsed sheet used by InstancedMesh.
 *
 * Vertices run along Y from the bottom-left corner to the top-left corner, with
 * `aX` carrying the sheet's horizontal coordinate (-0.5 .. 0.5). The vertex shader
 * rebuilds the sheet. Four vertices form two triangles.
 */
export function createSilhouetteSheet(): THREE.InstancedBufferGeometry {
  const geometry = new THREE.InstancedBufferGeometry()

  const positions = new Float32Array([0, 0, 0, 0, PAPER_ASPECT, 0, 0, 0, 0, 0, PAPER_ASPECT, 0])
  const aX = new Float32Array([-0.5, -0.5, 0.5, 0.5])
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aX', new THREE.BufferAttribute(aX, 1))
  geometry.setIndex([0, 1, 2, 2, 1, 3])

  // One instance per sheet; the count is set by the caller.
  geometry.instanceCount = 0
  return geometry
}

/** Per-instance attributes shared by every flying sheet. */
export type SheetInstanceAttributes = {
  /** World position of the sheet's leading-edge corner. */
  aOffset: THREE.InstancedBufferAttribute
  /** Rotation matrix (as a quaternion) for the sheet's heading and bank. */
  aRotation: THREE.InstancedBufferAttribute
  /** Random 0..100, seeds the flutter so no two sheets move together. */
  aPhase: THREE.InstancedBufferAttribute
  /** Uniform scale per sheet. */
  aScale: THREE.InstancedBufferAttribute
}

/** Allocate the per-instance buffers for `count` sheets. */
export function createSheetAttributes(count: number): SheetInstanceAttributes {
  const offset = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  const rotation = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const phase = new THREE.InstancedBufferAttribute(new Float32Array(count), 1)
  const scale = new THREE.InstancedBufferAttribute(new Float32Array(count), 1)
  offset.setUsage(THREE.DynamicDrawUsage)
  rotation.setUsage(THREE.DynamicDrawUsage)
  scale.setUsage(THREE.DynamicDrawUsage)
  return { aOffset: offset, aRotation: rotation, aPhase: phase, aScale: scale }
}
