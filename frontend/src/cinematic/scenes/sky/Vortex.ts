/**
 * Section 1: the paper vortex.
 *
 * A closed loop winds around the exported shoal origin. Each sheet rides the loop
 * at its own height, distance and speed, banking into the turn, so the swarm reads
 * as a slow upward vortex rather than a flat carousel.
 *
 * Counts follow the brief's phone/desktop split (1,400 on a laptop, 700 on a phone).
 */

import * as THREE from 'three'

const LOOP_RADIUS = 4.5
const LOOP_POINTS = 8
const TANGENT_SAMPLES = 512

export type VortexParams = {
  /** Start position along the loop, 0..1. */
  start: number
  /** Loop speed multiplier, 0.5..1. */
  speed: number
  /** Offset from the loop: radial, vertical, tangential. */
  offset: THREE.Vector3
  /** Sheet size, 0.3..1 scaled by the brief's 0.78. */
  scale: number
  /** Random 0..100, drives the flutter phase. */
  phase: number
  /** Radians of lean off vertical, so the swarm is not a row of rigid placards. */
  lean: number
}

export type Vortex = {
  mesh: THREE.Mesh
  /** Advance every sheet to the given time (seconds). */
  update: (time: number) => void
  dispose: () => void
}

/** Build the closed loop with precomputed positions and tangents. */
function buildLoop(origin: THREE.Vector3) {
  const points: THREE.Vector3[] = []
  for (let index = 0; index < LOOP_POINTS; index += 1) {
    const angle = (index / LOOP_POINTS) * Math.PI * 2
    points.push(new THREE.Vector3(
      origin.x + Math.cos(angle) * LOOP_RADIUS,
      origin.y + Math.sin(angle * 3) * 0.6,
      origin.z + Math.sin(angle) * LOOP_RADIUS,
    ))
  }
  const samples = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.85).getSpacedPoints(TANGENT_SAMPLES)
  return { samples }
}

/** Deterministic per-sheet parameters, so the vortex looks identical on every load. */
export function createVortexParams(count: number, seed = 4242): VortexParams[] {
  // A tiny seeded PRNG keeps the layout stable between reloads.
  let state = seed >>> 0
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return Array.from({ length: count }, () => ({
    start: random(),
    speed: Math.min(1, Math.max(0.5, random())),
    offset: new THREE.Vector3((random() * 2 - 1) * 1, (random() * 2 - 1) * 3, (random() * 2 - 1) * 1),
    scale: (0.3 + random() * 0.7) * 0.78,
    phase: random() * 100,
    // Up to ~40 degrees either way: enough variety to look alive, never sideways.
    lean: (random() * 2 - 1) * 0.7,
  }))
}

/**
 * Stand a sheet upright inside the vortex.
 *
 * The sheet is A4 portrait (long axis = local +Y), so it is placed like a page held up
 * to the light: long axis vertical, facing outward from the vortex axis, with a few
 * degrees of random lean so the swarm is not a rigid carousel.
 *
 * @param radial outward direction from the vortex axis
 * @param lean   radians of random lean around the radial axis, plus a small pitch
 * @param out    quaternion to write into
 */
function uprightQuaternion(radial: THREE.Vector3, lean: number, out: THREE.Quaternion) {
  // +Z (the sheet's face normal) points outward, +Y stays up, +X runs across the sheet.
  const z = radial.clone().setY(0).normalize()
  const x = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), z).normalize()
  const y = new THREE.Vector3().crossVectors(z, x).normalize()
  out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
  // Lean the page off vertical so it reads as paper held loosely, not fixed placards.
  const tilt = new THREE.Quaternion().setFromAxisAngle(z, lean)
  out.premultiply(tilt)
  return out
}

/**
 * Build the vortex mesh. Geometry is created here and returned with the mesh so
 * the scene can add it and dispose of it cleanly.
 */
export function createVortex(options: {
  count: number
  geometry: THREE.BufferGeometry
  material: THREE.ShaderMaterial
  origin: [number, number, number]
}): Vortex {
  const { count, geometry, material } = options
  const origin = new THREE.Vector3(...options.origin)
  const loop = buildLoop(origin)
  const params = createVortexParams(count)

  const offsetAttribute = geometry.getAttribute('aOffset') as THREE.InstancedBufferAttribute
  const rotationAttribute = geometry.getAttribute('aRotation') as THREE.InstancedBufferAttribute
  const scaleAttribute = geometry.getAttribute('aScale') as THREE.InstancedBufferAttribute
  const phaseAttribute = geometry.getAttribute('aPhase') as THREE.InstancedBufferAttribute

  // Seed the static attributes once; only offsets and rotations change per frame.
  const phases = phaseAttribute.array as Float32Array
  const scales = scaleAttribute.array as Float32Array
  params.forEach((param, index) => {
    phases[index] = param.phase
    scales[index] = param.scale
  })
  phaseAttribute.needsUpdate = true
  scaleAttribute.needsUpdate = true

  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false

  const quaternion = new THREE.Quaternion()
  const radial = new THREE.Vector3()
  const position = new THREE.Vector3()
  const total = loop.samples.length

  const update = (time: number) => {
    const offsets = offsetAttribute.array as Float32Array
    const rotations = rotationAttribute.array as Float32Array
    for (let index = 0; index < count; index += 1) {
      const param = params[index]
      const u = ((param.start + time * 0.1 * param.speed) % 1 + 1) % 1
      const sampleIndex = u * total
      const low = Math.floor(sampleIndex) % total
      const high = (low + 1) % total
      const blend = sampleIndex - Math.floor(sampleIndex)

      position.copy(loop.samples[low]).lerp(loop.samples[high], blend).add(param.offset)

      // Face outward from the vortex axis, so pages stand upright like a reading wall
      // and the camera looks into their printed side as the swarm turns.
      radial.copy(loop.samples[low]).lerp(loop.samples[high], blend)
      radial.x -= origin.x
      radial.z -= origin.z
      // The loop is a ring, not a point; a ring centred on the origin has a radial
      // direction equal to its own offset, so use that when the centre is degenerate.
      if (radial.lengthSq() < 1e-6) radial.copy(position).sub(origin)
      radial.normalize()

      uprightQuaternion(radial, param.lean, quaternion)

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
  }

  const dispose = () => {
    geometry.dispose()
  }

  return { mesh, update, dispose }
}
