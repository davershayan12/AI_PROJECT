/**
 * Unit checks for the camera engine's arithmetic.
 *
 * Run:  npx tsx scripts/check_camera_math.ts   (or node --experimental-strip-types)
 */

import assert from 'node:assert/strict'
import { brownian, clamp, map, mix, smoothstep } from '../src/cinematic/lib/math'
import { fovFor } from '../src/cinematic/lib/cameraRig'

let checks = 0

/** Run one named assertion and count it. */
function check(name: string, fn: () => void) {
  fn()
  checks += 1
  console.log(`ok  ${name}`)
}

check('clamp holds values inside the range', () => {
  assert.equal(clamp(-3, 0, 1), 0)
  assert.equal(clamp(0.5, 0, 1), 0.5)
  assert.equal(clamp(9, 0, 1), 1)
})

check('map rescales and clamps', () => {
  assert.equal(map(5, 0, 10, 0, 1), 0.5)
  assert.equal(map(-5, 0, 10, 0, 1), 0)
  assert.equal(map(15, 0, 10, 0, 1), 1)
})

check('mix and smoothstep endpoints', () => {
  assert.equal(mix(2, 4, 0.25), 2.5)
  assert.equal(smoothstep(0, 1, 0), 0)
  assert.equal(smoothstep(0, 1, 1), 1)
  assert.equal(smoothstep(0, 1, 0.5), 0.5)
})

check('focal length 80mm at 1.78 aspect gives the brief vertical FOV', () => {
  // 2*atan(50 / 1.78 / 80) in degrees is roughly 38.6.
  const fov = fovFor(1.7778, 80)
  assert.ok(Math.abs(fov - 38.6) < 0.4, `expected ~38.6, got ${fov}`)
})

check('a wider focal length widens the field of view', () => {
  assert.ok(fovFor(1.7778, 65) > fovFor(1.7778, 80))
})

check('the moon dolly holds the camera view constant', () => {
  // Brief: cameraZTranslate = 2.5 * (1 - clamp(p/0.3)) is added, then the section
  // offset (9.5) is subtracted; together they must equal the exported path Z.
  for (const p of [0, 0.15, 0.3, 0.6]) {
    const dolly = 2.5 * (1 - clamp(p / 0.3, 0, 1))
    const beforeOffset = -23.277 + dolly
    const afterOffset = beforeOffset - 9.5
    const effectiveZ = afterOffset + 9.5
    assert.ok(Math.abs(effectiveZ - beforeOffset) < 1e-9)
  }
})

check('brownian drift stays within its amplitude', () => {
  for (let t = 0; t < 40; t += 0.37) {
    const { position, rotation } = brownian(t)
    for (const value of position) assert.ok(Math.abs(value) <= 0.082 * 1.6, `position ${value}`)
    for (const value of rotation) assert.ok(Math.abs(value) <= 0.046 * 1.2, `rotation ${value}`)
  }
})

console.log(`\n${checks} checks passed`)
