/**
 * Section 3's paper flocks.
 *
 * The exported dawn paths are closed loops at three heights: one low over the lake and
 * two high in the sky. Each sheet rides a loop at its own offset, so the three
 * formations read as flocks circling above the ice.
 */

import * as THREE from 'three'
import { createSheetAttributes } from '../../materials/paperGeometry'

export type Flocks = {
  mesh: THREE.Mesh
  update: (time: number, progress: number) => void
  dispose: () => void
}

type Flock = {
  samples: THREE.Vector3[]
}

type Flyer = {
  flock: number
  start: number
  speed: number
  offset: THREE.Vector3
  scale: number
  phase: number
  lean: number
}

/** Deterministic PRNG so the flocks look identical on every load. */
function prng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A unit quaternion standing a sheet upright, facing `direction`. */
function uprightQuaternion(direction: THREE.Vector3, lean: number, out: THREE.Quaternion) {
  const z = direction.clone().setY(0)
  if (z.lengthSq() < 1e-6) z.set(0, 0, 1)
  z.normalize()
  const x = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), z).normalize()
  const y = new THREE.Vector3().crossVectors(z, x).normalize()
  out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
  return out.premultiply(new THREE.Quaternion().setFromAxisAngle(z, lean))
}

export function createFlocks(options: {
  geometry: THREE.BufferGeometry
  material: THREE.ShaderMaterial
  paths: readonly (readonly (readonly number[])[])[]
  count: number
}): Flocks {
  const { geometry, material, count } = options

  const flocks: Flock[] = options.paths.map((points) => {
    const curve = new THREE.CatmullRomCurve3(
      points.map((point) => new THREE.Vector3(point[0], point[1], point[2])),
      true,
      'catmullrom',
      0.5,
    )
    return { samples: curve.getSpacedPoints(160) }
  })

  const random = prng(3311)
  const flyers: Flyer[] = Array.from({ length: count }, () => ({
    flock: Math.floor(random() * flocks.length),
    start: random(),
    speed: 0.6 + random() * 0.8,
    // Wide spread: the high loops span tens of units, so a tight offset would leave the
    // far paths looking like a string of beads.
    offset: new THREE.Vector3((random() * 2 - 1) * 5, (random() * 2 - 1) * 3.5, (random() * 2 - 1) * 5),
    scale: 0.3 + random() * 0.5,
    phase: random() * 100,
    lean: (random() * 2 - 1) * 0.5,
  }))

  const offsetAttribute = geometry.getAttribute('aOffset') as THREE.InstancedBufferAttribute
  const rotationAttribute = geometry.getAttribute('aRotation') as THREE.InstancedBufferAttribute
  const scaleAttribute = geometry.getAttribute('aScale') as THREE.InstancedBufferAttribute
  const phaseAttribute = geometry.getAttribute('aPhase') as THREE.InstancedBufferAttribute

  const phases = phaseAttribute.array as Float32Array
  const scales = scaleAttribute.array as Float32Array
  flyers.forEach((flyer, index) => {
    phases[index] = flyer.phase
    scales[index] = flyer.scale
  })
  phaseAttribute.needsUpdate = true
  scaleAttribute.needsUpdate = true

  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false

  const quaternion = new THREE.Quaternion()
  const position = new THREE.Vector3()
  const direction = new THREE.Vector3()

  const sample = (flock: Flock, u: number, out: THREE.Vector3) => {
    const total = flock.samples.length
    const at = u * total
    const low = Math.floor(at) % total
    const high = (low + 1) % total
    return out.copy(flock.samples[low]).lerp(flock.samples[high], at - Math.floor(at))
  }

  return {
    mesh,
    update: (time, progress) => {
      const offsets = offsetAttribute.array as Float32Array
      const rotations = rotationAttribute.array as Float32Array

      for (let index = 0; index < count; index += 1) {
        const flyer = flyers[index]
        const flock = flocks[flyer.flock]
        // Closed loops: wrap so the formation cycles forever.
        const u = ((flyer.start + time * 0.03 * flyer.speed) % 1 + 1) % 1

        sample(flock, u, position).add(flyer.offset)
        // Face away from the origin, so pages catch the low sun as they cross it.
        direction.copy(position).setY(0)
        uprightQuaternion(direction, flyer.lean, quaternion)

        offsets[index * 3] = position.x
        offsets[index * 3 + 1] = position.y
        offsets[index * 3 + 2] = position.z
        rotations[index * 4] = quaternion.x
        rotations[index * 4 + 1] = quaternion.y
        rotations[index * 4 + 2] = quaternion.z
        rotations[index * 4 + 3] = quaternion.w
      }

      offsetAttribute.needsUpdate = true
      rotationAttribute.needsUpdate = true
      material.uniforms.uTime.value = time
      void progress
    },
    dispose: () => {
      geometry.dispose()
    },
  }
}
