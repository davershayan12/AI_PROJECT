/**
 * Pointer state for the camera parallax.
 *
 * Pointer coordinates are in GL space (-1..1, y up). Two smoothed copies are kept:
 * `smooth0` reacts quickly and drives tilt, `smooth1` lags and is only used for the
 * roll, so the camera banks a frame or two after it tilts.
 *
 * Pointer input is ignored on touch devices, where the brief disables parallax.
 */

const LERP_SMOOTH0 = 0.032
const LERP_SMOOTH1 = 0.025

export type PointerState = {
  /** Raw GL position, -1..1 with y up. */
  target: { x: number; y: number }
  smooth0: { x: number; y: number }
  smooth1: { x: number; y: number }
  /** False on touch-only devices. */
  enabled: boolean
}

/** Create the shared pointer state; call `step` once per frame. */
export function createPointerState(): PointerState {
  const enabled = !(typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches)
  return { target: { x: 0, y: 0 }, smooth0: { x: 0, y: 0 }, smooth1: { x: 0, y: 0 }, enabled }
}

/** Convert a mouse event to GL coordinates and store it as the target. */
export function trackPointer(state: PointerState, event: MouseEvent) {
  if (!state.enabled) return
  state.target.x = (event.clientX / window.innerWidth) * 2 - 1
  state.target.y = -((event.clientY / window.innerHeight) * 2 - 1)
}

/**
 * Ease both smoothed pointers toward the target.
 *
 * The brief scales the lerp by (dt / 16ms) so the feel does not change with the
 * frame rate; very large frames are clamped so a stall does not snap the camera.
 */
export function stepPointer(state: PointerState, deltaMs: number) {
  if (!state.enabled) {
    state.smooth0.x = 0
    state.smooth0.y = 0
    state.smooth1.x = 0
    state.smooth1.y = 0
    return
  }
  const frames = Math.min(deltaMs, 48) / 16
  state.smooth0.x += (state.target.x - state.smooth0.x) * Math.min(1, LERP_SMOOTH0 * frames)
  state.smooth0.y += (state.target.y - state.smooth0.y) * Math.min(1, LERP_SMOOTH0 * frames)
  state.smooth1.x += (state.target.x - state.smooth1.x) * Math.min(1, LERP_SMOOTH1 * frames)
  state.smooth1.y += (state.target.y - state.smooth1.y) * Math.min(1, LERP_SMOOTH1 * frames)
}
