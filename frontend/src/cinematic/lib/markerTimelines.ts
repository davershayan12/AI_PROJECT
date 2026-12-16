/**
 * Builds the marker timelines that translate section progress into camera motion.
 *
 * A tween runs between each pair of markers, so `[0, 0], [0, .596], [1, 1]` means:
 * hold still until 59.6% of the section, then travel from 0 to 1. The camera curve
 * uses camInOut for every segment when there is more than one marker pair; the
 * target curve is linear. That tilt is what makes the look-at trail the move.
 *
 * The timelines are paused; every frame simply sets their progress to the scene's
 * travelled distance, so there is exactly one smoothing layer (ScrollTrigger's scrub).
 */

import type { Marker } from '../config/camera'
import { gsap } from 'gsap'
import { camInOut } from './eases'
import { clamp } from './math'

export type TimelineValue = { value: number }

/** A tween target GSAP's typings accept: a plain object with a numeric `value`. */
type ValueHolder = Record<string, number>

/** Copy a holder's value into a public readout object. */
function sync(sink: TimelineValue, holder: ValueHolder) {
  sink.value = holder.value
}

export type MarkerTimelines = {
  /** Progress along the camera path, 0..1 after `seek`. */
  cameraValue: TimelineValue
  /** Progress along the look-at path. */
  targetValue: TimelineValue
  /** Focal length in millimetres. */
  focalValue: TimelineValue
  /** Move all three to a travelled distance (0..1). */
  seek: (progress: number) => void
  dispose: () => void
}

/** Build one paused timeline that tweens `state.value` through the given markers. */
function buildTimeline(
  holder: ValueHolder,
  markers: Marker[],
  values: number[],
  ease: string | undefined,
  startValue: number,
): gsap.core.Timeline {
  const timeline = gsap.timeline({ paused: true })
  holder.value = startValue
  for (let index = 0; index < markers.length - 1; index += 1) {
    const from = markers[index]
    const to = markers[index + 1]
    const duration = Math.max(to[1] - from[1], 1e-6)
    // `from` carries the segment's start, then `to` animates across the segment.
    timeline.from(holder, { value: values[index], duration: 0, immediateRender: false }, from[1])
    timeline.to(holder, { value: values[index + 1], ease, duration }, from[1])
  }
  return timeline
}

export function createMarkerTimelines(
  cameraMarkers: Marker[],
  cameraCurveSamples: number,
  targetMarkers: Marker[],
  targetCurveSamples: number,
  focalLengths: Marker[],
): MarkerTimelines & { camera: gsap.core.Timeline, target: gsap.core.Timeline } {
  const cameraValue: TimelineValue = { value: 0 }
  const targetValue: TimelineValue = { value: 0 }
  const focalValue: TimelineValue = { value: focalLengths[0]?.[0] ?? 80 }
  const cameraHolder: ValueHolder = { value: 0 }
  const targetHolder: ValueHolder = { value: 0 }
  const focalHolder: ValueHolder = { value: focalLengths[0]?.[0] ?? 80 }

  // More than one marker pair means a multi-segment move, which gets the custom ease.
  const ease = cameraMarkers.length > 2 ? camInOut() : undefined

  const camera = buildTimeline(
    cameraHolder,
    cameraMarkers,
    cameraMarkers.map((marker) => marker[0]),
    ease,
    cameraMarkers[0]?.[0] ?? 0,
  )

  const target = buildTimeline(
    targetHolder,
    targetMarkers,
    targetMarkers.map((marker) => marker[0]),
    ease,
    targetMarkers[0]?.[0] ?? 0,
  )

  // Focal length rides the camera markers and lands on focalLength[0] when an
  // entry is missing, exactly as the brief describes.
  const focal = gsap.timeline({ paused: true })
  for (let index = 0; index < cameraMarkers.length - 1; index += 1) {
    const toTime = cameraMarkers[index + 1][1]
    const fromTime = cameraMarkers[index][1]
    const fromMillimetres = focalLengths[index]?.[0] ?? focalLengths[0]?.[0] ?? 80
    const toMillimetres = focalLengths[index + 1]?.[0] ?? focalLengths[0]?.[0] ?? 80
    focal.from(focalHolder, { value: fromMillimetres, duration: 0, immediateRender: false }, fromTime)
    focal.to(focalHolder, { value: toMillimetres, ease, duration: Math.max(toTime - fromTime, 1e-6) }, fromTime)
  }

  void cameraCurveSamples
  void targetCurveSamples

  const seek = (progress: number) => {
    const at = clamp(progress, 0, 1)
    camera.progress(at)
    target.progress(at)
    focal.progress(at)
    // Publish the tweens' results for the camera rig and the dev overlay.
    sync(cameraValue, cameraHolder)
    sync(targetValue, targetHolder)
    sync(focalValue, focalHolder)
  }

  const dispose = () => {
    camera.kill()
    target.kill()
    focal.kill()
  }

  return {
    cameraValue,
    targetValue,
    focalValue,
    camera,
    target,
    seek,
    dispose,
  }
}
