/**
 * One moving camera per scroll section.
 *
 * Faithful to the scene brief:
 *  - film gauge 100, so the vertical FOV is 2*atan(50 / max(aspect, 1) / focal);
 *  - the camera rides its CatmullRom path and looks at a point on its own path;
 *  - each section adds its own Z translation, which sets the working depth;
 *  - sections 3 and 4 add a slow Brownian drift around a pivot;
 *  - on desktop the pointer tilts the camera and rolls it slightly.
 *
 * The section 1 -> 2 hand-over is not done here: it blends the two finished cameras in
 * `scene/s12Handover.ts`, so each section's own camera stays a clean, independent rig.
 *
 * Every number here comes from config/camera.ts and config/sections.ts.
 */

import * as THREE from 'three'
import { RIGS, VORTEX_CENTRE, type CameraRig, type Vec3 } from '../config/camera'
import { SECTIONS } from '../config/sections'
import { brownian, clamp, map } from './math'
import { createMarkerTimelines, type MarkerTimelines } from './markerTimelines'
import type { PointerState } from './pointer'

const FILM_GAUGE = 100
const PIVOT_DISTANCE = 2.5
const TILT = 0.024
const ROLL = -0.05
/** Section 2 dollies in over its first 30%: cameraZTranslate 2.5 -> 0. */
const MOON_DOLLY_DISTANCE = 2.5
const MOON_DOLLY_RANGE = 0.3

/**
 * Section 1 -> 2 hand-over (see `scene/s12Handover.ts`).
 *
 *  - Section 1 ends by flying INSIDE the paper vortex: the ring of sheets is a horizontal
 *    loop centred at world [3.29, -6.45, 0] (radius 4.5, see SkyScene/Vortex), and the
 *    camera finishes at [0, -11.2, 0] below-left of it. Going inside therefore means
 *    moving toward the ring's centre (+x, +y), not along z.
 *  - Section 2 starts OUTSIDE the earth and travels INWARD: its camera sits at z = -23.28
 *    looking toward the earth at z = -17.82, so 'outside' is further away (more negative
 *    z) and it eases toward the planet as its scroll advances.
 *
 * The two moves are separate shots joined by the ripple: section 1's dive ends inside the
 * ring, and section 2's approach picks up outside the earth.
 */
export const S12_HANDOVER = {
  /** Scroll progress of section 1 where the push inside begins and the sky is fully gone. */
  skyInsideFrom: 0.6,
  skyInsideTo: 1,
  /** How far toward the vortex centre (world units) the section 1 camera flies. */
  skyInsideDistance: 5,
  /** How far OUTSIDE (behind) its first marker section 2's camera starts, in world units. */
  moonApproach: 8,
  /** Section 2 travels inward onto its marker over this range (it holds until ~60%). */
  moonApproachFrom: 0,
  moonApproachTo: 0.3,
} as const

export type SectionCamera = {
  index: number
  camera: THREE.PerspectiveCamera
  /** Live position and look-at point, so scenes can follow or face the camera. */
  position: THREE.Vector3
  focus: THREE.Vector3
  focalMillimetres: number
}

type Internals = {
  curve: THREE.CatmullRomCurve3
  targetCurve: THREE.CatmullRomCurve3
  timelines: MarkerTimelines
  pathRangeEnd: number
  zOffset: number
  brownianDrift: boolean
}

export type CameraRigState = {
  cameras: SectionCamera[]
  update: (progress: number[], pointer: PointerState, time: number) => void
  dispose: () => void
}

/** Vertical FOV in degrees for a focal length and viewport aspect, film gauge 100. */
export function fovFor(aspect: number, focalMillimetres: number): number {
  const halfAngle = Math.atan(FILM_GAUGE / 2 / Math.max(aspect, 1) / focalMillimetres)
  return (halfAngle * 2 * 180) / Math.PI
}

/** Turn exported control points into the centripetal CatmullRom curves the brief asks for. */
function buildCurve(points: Vec3[], closed = false): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    closed,
    'centripetal',
  )
}

export function createCameraRig(aspect: number, reducedMotion: boolean): CameraRigState {
  const internals = new Map<number, Internals>()
  const scratch = {
    forward: new THREE.Vector3(),
    pivot: new THREE.Vector3(),
    rotated: new THREE.Vector3(),
  }

  const cameras: SectionCamera[] = RIGS.map((rig: CameraRig, index) => {
    const section = SECTIONS[index]
    const camera = new THREE.PerspectiveCamera(fovFor(aspect, rig.focalLength[0][0]), aspect, 0.1, 4000)
    internals.set(index, {
      curve: buildCurve(rig.cameraPath),
      targetCurve: buildCurve(rig.targetPath),
      timelines: createMarkerTimelines(rig.cameraMarkers, 0, rig.targetMarkers, 0, rig.focalLength),
      pathRangeEnd: section.pathRangeEnd,
      zOffset: section.cameraZOffset,
      brownianDrift: section.brownianDrift && !reducedMotion,
    })
    return {
      index,
      camera,
      position: new THREE.Vector3(),
      focus: new THREE.Vector3(),
      focalMillimetres: rig.focalLength[0][0],
    }
  })

  const update = (progress: number[], pointer: PointerState, time: number) => {
    cameras.forEach((entry) => {
      const data = internals.get(entry.index)
      if (!data) return

      // 1. Travelled distance along this section, scaled to the rig's usable range.
      const sectionProgress = clamp(progress[entry.index] ?? 0, 0, 1)
      data.timelines.seek(sectionProgress * data.pathRangeEnd)

      // 2. Sample both paths, then aim with the film-gauge focal length.
      entry.focalMillimetres = data.timelines.focalValue.value
      entry.camera.fov = fovFor(entry.camera.aspect, entry.focalMillimetres)
      data.curve.getPointAt(clamp(data.timelines.cameraValue.value, 0, 1), entry.position)
      data.targetCurve.getPointAt(clamp(data.timelines.targetValue.value, 0, 1), entry.focus)

      // 3. Place, look at the target, then push back by the section's Z offset.
      entry.camera.position.copy(entry.position)
      entry.camera.up.set(0, 1, 0)
      entry.camera.lookAt(entry.focus)
      entry.camera.position.z -= data.zOffset

      // 3b. "Going inside": section 1 ends by flying INTO the paper vortex. The ring is a
      // horizontal loop centred at VORTEX_CENTRE, so the fly-in moves toward that point
      // in x and y (the camera ends below-left of the ring), not along z.
      if (entry.index === 0) {
        const inside = THREE.MathUtils.smoothstep(
          sectionProgress,
          S12_HANDOVER.skyInsideFrom,
          S12_HANDOVER.skyInsideTo,
        )
        if (inside > 0) {
          const t = S12_HANDOVER.skyInsideDistance * inside
          // Normalise the horizontal offset so the move is a constant distance whatever
          // the path's exact end point, then step toward the ring centre.
          const dx = VORTEX_CENTRE[0] - entry.camera.position.x
          const dy = VORTEX_CENTRE[1] - entry.camera.position.y
          const len = Math.hypot(dx, dy) || 1
          entry.camera.position.x += (dx / len) * Math.min(t, len)
          entry.camera.position.y += (dy / len) * Math.min(t, len)
        }
      }

      // 4. The moon scene dollies forward over its first 30%.
      if (entry.index === 1) {
        const dolly = MOON_DOLLY_DISTANCE * (1 - clamp(sectionProgress / MOON_DOLLY_RANGE, 0, 1))
        entry.camera.position.z += dolly
        // "From the outside": section 2 starts further out in space and settles onto its
        // marker, so the earth is revealed by approach rather than appearing at full size.
        const closing = THREE.MathUtils.smoothstep(
          sectionProgress,
          S12_HANDOVER.moonApproachFrom,
          S12_HANDOVER.moonApproachTo,
        )
        entry.camera.position.z -= S12_HANDOVER.moonApproach * (1 - closing)
      }

      if (data.brownianDrift) {
        const drift = brownian(time)
        entry.camera.translateX(drift.position[0])
        entry.camera.translateY(drift.position[1])
        entry.camera.translateZ(drift.position[2])
        entry.camera.rotateX(drift.rotation[0])
        entry.camera.rotateY(drift.rotation[1])
        entry.camera.rotateZ(drift.rotation[2])
      }

      // 5. Pointer parallax, desktop only: tilt around a pivot ahead, then roll.
      if (pointer.enabled) {
        entry.camera.getWorldDirection(scratch.forward)
        scratch.pivot.copy(entry.camera.position).addScaledVector(scratch.forward, PIVOT_DISTANCE)
        entry.camera.rotateX(pointer.smooth0.y * TILT)
        entry.camera.rotateY(pointer.smooth0.x * TILT)
        entry.camera.rotateZ((pointer.smooth0.x - pointer.smooth1.x) * ROLL)
      }

      // 6. Undo the section offset so geometry sits at its authored depth.
      entry.camera.position.z += data.zOffset
      entry.camera.updateProjectionMatrix()

      // Publish where the camera actually looks (after drift and parallax), so scenes
      // can face the camera and the dev overlay reports the true aim.
      entry.position.copy(entry.camera.position)
      entry.focus.copy(entry.camera.position).addScaledVector(entry.camera.getWorldDirection(scratch.forward), 10)
    })
  }

  const dispose = () => cameras.forEach((entry) => internals.get(entry.index)?.timelines.dispose())

  return { cameras, update, dispose }
}

/** Exposed for the dev overlay: the section whose range contains a given scroll ratio. */
export function sectionAtProgress(progress: number[]): number {
  const active = progress.findIndex((value) => value > 0 && value < 1)
  return active === -1 ? progress.findIndex((value) => value >= 1) : active
}

export { map }
