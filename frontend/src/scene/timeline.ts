export const PHASE = {
  chaos: [0, 0.12],
  scan: [0.12, 0.42],
  clean: [0.3, 0.55],
  merge: [0.55, 0.82],
  compile: [0.82, 1],
} as const

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))
export const easeInOutCubic = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
export const easeOutExpo = (t: number) => t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
export const easeInOutQuint = (t: number) => t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2
export const easeOutBack = (t: number) => {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

export const scanYForProgress = (p: number) => 10 - easeInOutCubic(range(p, PHASE.scan[0], PHASE.scan[1])) * 20
