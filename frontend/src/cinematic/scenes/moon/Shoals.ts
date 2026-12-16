/**
 * Section 2's paper shoals.
 *
 * Three streams of paper fly along the exported shoal paths (MOON_SHOAL_PATHS). Each
 * sheet rides its stream at its own offset and speed, standing upright and facing
 * outward, so the streams read as flocks crossing the moon's light.
 */

import * as THREE from 'three'
import { createSheetAttributes } from '../../materials/paperGeometry'

export type Shoals = {
  mesh: THREE.Mesh
  update: (time: number, progress: number) => void
  dispose: () => void
}

type Stream = {
  curve: THREE.CatmullRomCurve3
  samples: THREE.Vector3[]
}

/** One sheet's place in its stream. */
type Rider = {
  /** Which stream it belongs to. */
  stream: number
  /** Start position along the stream, 0..1. */
  start: number
  /** How fast it travels relative to the stream. */
  speed: number
  /** Offset from the path, so a stream is a volume, not a line. */
  offset: THREE.Vector3
  scale: number
  phase: number
  lean: number
}

/** Deterministic PRNG so the shoals look identical on every load. */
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

/** A unit quaternion for an upright sheet facing `direction` with a little lean. */
function uprightQuaternion(direction: THREE.Vector3, lean: number, out: THREE.Quaternion) {
  const z = direction.clone().setY(0)
  if (z.lengthSq() < 1e-6) z.set(0, 0, 1)
  z.normalize()
  const x = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), z).normalize()
  const y = new THREE.Vector3().crossVectors(z, x).normalize()
  out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
  return out.premultiply(new THREE.Quaternion().setFromAxisAngle(z, lean))
}

export function createShoals(options: {
  geometry: THREE.BufferGeometry
  material: THREE.ShaderMaterial
  paths: readonly (readonly (readonly number[])[])[]
  count: number
}): Shoals {
  const { geometry, material, count } = options

  const streams: Stream[] = options.paths.map((points) => {
    const curve = new THREE.CatmullRomCurve3(
      points.map((point) => new THREE.Vector3(point[0], point[1], point[2])),
      false,
      'catmullrom',
      0.5,
    )
    return { curve, samples: curve.getSpacedPoints(120) }
  })

  const random = prng(9182)
  const riders: Rider[] = Array.from({ length: count }, () => ({
    stream: Math.floor(random() * streams.length),
    start: random(),
    speed: 0.55 + random() * 0.75,
    // Shoal paths converge near the moon, so the spread must stay tighter than the path.
    // Wider values surrounded the globe on all sides and read as confetti, not a flock.
    offset: new THREE.Vector3((random() * 2 - 1) * 1.1, (random() * 2 - 1) * 0.9, (random() * 2 - 1) * 1.1),
    // Sized so the nearest sheets read as documents but never fill the frame.
    scale: 0.08 + random() * 0.11,
    phase: random() * 100,
    lean: (random() * 2 - 1) * 0.5,
  }))

  const offsetAttribute = geometry.getAttribute('aOffset') as THREE.InstancedBufferAttribute
  const rotationAttribute = geometry.getAttribute('aRotation') as THREE.InstancedBufferAttribute
  const scaleAttribute = geometry.getAttribute('aScale') as THREE.InstancedBufferAttribute
  const phaseAttribute = geometry.getAttribute('aPhase') as THREE.InstancedBufferAttribute

  const phases = phaseAttribute.array as Float32Array
  const scales = scaleAttribute.array as Float32Array
  riders.forEach((rider, index) => {
    phases[index] = rider.phase
    scales[index] = rider.scale
  })
  phaseAttribute.needsUpdate = true
  scaleAttribute.needsUpdate = true

  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false

  const quaternion = new THREE.Quaternion()
  const position = new THREE.Vector3()
  const direction = new THREE.Vector3()

  const sample = (stream: Stream, u: number, out: THREE.Vector3) => {
    const total = stream.samples.length - 1
    const at = Math.min(Math.max(u, 0), 1) * total
    const low = Math.floor(at)
    const high = Math.min(low + 1, total)
    return out.copy(stream.samples[low]).lerp(stream.samples[high], at - low)
  }

  return {
    mesh,
    update: (time, progress) => {
      const offsets = offsetAttribute.array as Float32Array
      const rotations = rotationAttribute.array as Float32Array

      for (let index = 0; index < count; index += 1) {
        const rider = riders[index]
        const stream = streams[rider.stream]
        // Sheets cycle: they fly the stream, exit, and re-enter at the far end.
        const u = ((rider.start + time * 0.035 * rider.speed) % 1 + 1) % 1

        sample(stream, u, position).add(rider.offset)
        // Away from the moon's centre, so pages face the light as they cross it.
        direction.copy(position)
        uprightQuaternion(direction, rider.lean, quaternion)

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

export { createSheetAttributes }
