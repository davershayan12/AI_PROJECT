/**
 * Small, dependency-free math helpers used by the camera and shaders.
 *
 * Kept in one file so scene code reads like the brief ("mix", "smoothstep", "map")
 * instead of repeating arithmetic.
 */

/** Clamp a number into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Linear interpolation; t=0 gives a, t=1 gives b. */
export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** Rescale value from [inMin, inMax] to [outMin, outMax], clamped to the output range. */
export function map(value: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
  if (inMax === inMin) return outMin
  const t = clamp((value - inMin) / (inMax - inMin), 0, 1)
  return mix(outMin, outMax, t)
}

/** Hermite smoothstep between two edges. */
export function smoothstep(edge0: number, edge1: number, value: number): number {
  if (edge0 === edge1) return value < edge0 ? 0 : 1
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Fractional part, always positive. */
export function fract(value: number): number {
  return value - Math.floor(value)
}

/** Deterministic pseudo-random in [0, 1) from an integer seed (mulberry32). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Slow, organic camera drift built from sums of sines.
 *
 * The brief asks for a "Brownian matrix" with position amplitude .082, rotation
 * amplitude .046, frequencies .29 / .1 and speed .8. It is applied around a pivot
 * ahead of the camera so the whole view sways rather than just translating.
 */
export type Brownian = {
  position: [number, number, number]
  rotation: [number, number, number]
}

export function brownian(time: number, drift = 1): Brownian {
  const speed = 0.8 * drift
  const t = time * speed
  const p = 0.082
  const r = 0.046
  const f1 = 0.29
  const f2 = 0.1
  return {
    position: [
      (Math.sin(t * f1) + 0.5 * Math.sin(t * f2 * 1.7 + 1.3)) * p,
      (Math.cos(t * f1 * 0.83 + 2.1) + 0.5 * Math.sin(t * f2 * 2.1)) * p,
      (Math.sin(t * f1 * 0.61 + 0.7) + 0.5 * Math.cos(t * f2 * 1.3 + 2.4)) * p * 0.6,
    ],
    rotation: [
      Math.sin(t * f2 * 1.1 + 0.4) * r,
      Math.cos(t * f1 * 0.47 + 1.9) * r,
      Math.sin(t * f2 * 0.9 + 3.1) * r * 0.5,
    ],
  }
}

/** Frame-rate independent smoothing: reach `target` with a time constant `smoothing`. */
export function damp(current: number, target: number, smoothing: number, delta: number): number {
  return mix(target, current, Math.exp(-smoothing * delta))
}
