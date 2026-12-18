/**
 * Exported camera data for each scroll section.
 *
 * These are the numbers from the scene brief's camera export, kept verbatim:
 *  - `cameraPath` / `targetPath`: CatmullRom control points the camera and its
 *    look-at target travel along.
 *  - `cameraMarkers` / `targetMarkers`: [pathProgress, time] pairs. A tween runs
 *    between consecutive markers, so a marker pair can hold a move still.
 *  - `focalLength`: [millimetres, time]; focal-length[0] closes the last segment.
 *  - `uiMarkers`: when each text block's timeline starts, in the same 0..1 space.
 *
 * Path progress is multiplied by the section's `pathRangeEnd` before sampling,
 * so a section can use only part of its curve.
 */

export type Vec3 = [number, number, number]
export type Marker = [number, number]

export type CameraRig = {
  focalLength: Marker[]
  cameraMarkers: Marker[]
  targetMarkers: Marker[]
  uiMarkers: Marker[]
  cameraPath: Vec3[]
  targetPath: Vec3[]
}

export const RIG_SKY: CameraRig = {
  focalLength: [[80, 0], [80, 0.0693]],
  cameraMarkers: [[0, 0], [1, 1]],
  targetMarkers: [[0, 0], [1, 1]],
  uiMarkers: [[0, 0], [0.3686, 0.3686]],
  cameraPath: [[0, -16.1408, 0], [0, -7.9607, 0]],
  targetPath: [[0, -9.3537, 0], [0, -0.5669, 0]],
}

/** Shoal paths used by the moon scene's paper streams. */
export const MOON_SHOAL_PATHS = {
  one: [[3.9386, -4.3706, -20.5378], [0.2552, -6.0128, -20.299], [-4.2074, -6.1072, -19.7174]],
  two: [[-4.0513, -3.9438, -18.7252], [-2.2827, -3.2139, -17.2501], [0.4138, -4.7276, -13.6991]],
  three: [[0.8226, -3.8194, -13.3795], [3.2274, -3.8977, -15.9616], [4.6625, -5.4632, -18.9568]],
} as const

export const RIG_MOON: CameraRig = {
  focalLength: [[65, -0.0017], [80, 1]],
  cameraMarkers: [[0, 0], [0, 0.596], [1, 1]],
  targetMarkers: [[0, 0], [0, 0.596], [1, 1]],
  uiMarkers: [[0, 0.0818], [0, 0.207], [0, 0.3322], [0, 0.4574], [0, 0.5826], [0.3044, 0.7162]],
  cameraPath: [
    [0, -4.7923, -23.277],
    [0.285, -3.8584, -22.0058],
    [0.8017, -3.729, -20.9838],
    [0.9678, -4.6098, -20.7366],
    [0.9688, -7.3717, -20.7359],
  ],
  targetPath: [
    [0, -4.7923, -17.8219],
    [0.5203, -4.4738, -17.8219],
    [1.2697, -4.4301, -17.8219],
    [1.6758, -4.8978, -17.8219],
    [1.7095, -5.8607, -17.8219],
    [1.7095, -8.4414, -17.8219],
  ],
}

/** Closed flight loops for the ice scene's paper formations. */
export const DAWN_FLOCK_PATHS = {
  low: [[-27.1326, -7.5064, 10.0115], [-18.4386, -5.5285, 13.842], [-5.9891, -5.7797, 13.0373], [-9.7526, -10.8618, 6.8248], [-23.2146, -11.149, 5.3777]],
  highOne: [[-62.4246, 34.883, 36.2124], [-41.4013, 41.6774, 6.9572], [-6.7597, 39.4798, 35.2546], [-34.7444, 34.8221, 64.1752]],
  highTwo: [[-2.5218, 45.2605, 90.0159], [27.4012, 49.1621, 48.127], [76.134, 47.9214, 88.2157], [36.516, 47.6197, 129.3197]],
} as const

export const RIG_DAWN: CameraRig = {
  focalLength: [[80, 0], [80, 0.0763]],
  cameraMarkers: [[0, 0], [1, 1]],
  targetMarkers: [[0, 0], [1, 1]],
  uiMarkers: [[0.2902, 0.2892], [0.8276, 0.8273]],
  cameraPath: [[0, 41.3504, -25], [0, -12.7566, -25]],
  targetPath: [[0, 50.0032, 0], [0, -20.2228, 0]],
}

export const RIG_PASS: CameraRig = {
  focalLength: [[80, 0], [80, 0.0238]],
  cameraMarkers: [[0, 0], [1, 1]],
  targetMarkers: [[0, -0.0013], [1, 0.8048], [1, 1]],
  uiMarkers: [[0.2003, 0.2003], [0.4982, 0.4981], [0.6809, 0.6809], [0.8311, 0.831], [0.9287, 0.9287]],
  cameraPath: [
    [0, -6, 55.1432],
    [0, -6, -0.0855],
    [0, -6, -1.8722],
    [-1.2914, -5.9606, -2.3088],
    [-1.7217, -5.921, -1.4372],
    [-1.5363, -5.8354, -0.1971],
    [-0.7147, -5.675, 0.7562],
    [0.1514, -5.5373, 1.1893],
    [2.1304, -5.4238, 1.3347],
    [2.9056, -7.2787, 1.0157],
    [2.9056, -10.0813, 1.0157],
  ],
  targetPath: [[0, -6, 61.9111], [0, -6, 56.8927], [0, -6, 16.9843], [0, -6, 5.7415], [0, -6, 0.0024]],
}

/** Rigs in section order, matching SECTIONS. */
export const RIGS: CameraRig[] = [RIG_SKY, RIG_MOON, RIG_DAWN, RIG_PASS]

/** Where section 1 opens its sub-scene (the exported shoal empty). */
export const SKY_ORIGIN: Vec3 = [-0.1145, -6.0547, 0]

/**
 * Centre of section 1's paper vortex ring, in world units.
 *
 * The vortex group sits at [3.4, -0.4, 0] inside the sky group (which is placed at
 * SKY_ORIGIN); the ring itself is a horizontal loop of radius 4.5 around that point.
 * The section 1 -> 2 hand-over flies the camera into this centre.
 */
export const VORTEX_CENTRE: Vec3 = [
  SKY_ORIGIN[0] + 3.4,
  SKY_ORIGIN[1] - 0.4,
  SKY_ORIGIN[2],
]

/** The moon's own transform, exported separately from the camera data. */
export const EARTH_TRANSFORM = {
  position: [0, -4.7923, -17.8219] as Vec3,
  quaternion: [-0.159, 0, 0, 0.9873] as [number, number, number, number],
  scale: 2.834,
}

/**
 * How much of the exported moon scale to use.
 *
 * The brief's 2.834 puts the sphere far past the edges of the frame at this focal
 * length: it fills the viewport from corner to corner and stops reading as a body in
 * space. 0.62 leaves the moon's curve visible with room around it, while still being
 * the section's dominant form. Raise toward 1 to approach the brief's framing.
 */
export const MOON_SCALE_FACTOR = 0.62

/** Section 4's magnifier crystal sits this far in front of the start camera. */
export const PASS_START_CAMERA: Vec3 = [0, -6, 55.14]
