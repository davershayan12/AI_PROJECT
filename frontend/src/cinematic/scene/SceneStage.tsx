/**
 * The single fixed WebGL canvas behind the page.
 *
 * Owns the renderer and the frame loop. Each section's content is a scene built by
 * `scenes/*`; the stage shows whichever rig is active and advances the scenes' own
 * timelines. Rigs (cameras) come from `createCameraRig`.
 */

import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { SKY_ORIGIN } from '../config/camera'
import { hexNumber } from '../config/palette'
import { createCameraRig, type CameraRigState } from '../lib/cameraRig'
import { createPointerState, stepPointer, trackPointer } from '../lib/pointer'
import type { TextureSet } from '../lib/useAssets'
import type { SectionDriver } from '../lib/useScrollEngine'
import { createSkyScene } from '../scenes/sky/SkyScene'
import { createMoonScene } from '../scenes/moon/MoonScene'
import { createIceScene } from '../scenes/ice/IceScene'
import type { SceneHandle, Quality } from '../scenes/types'

export type CameraSample = {
  section: number
  progress: number[]
  position: [number, number, number]
  focus: [number, number, number]
  focal: number
}

type StageProps = {
  /** Section drivers, read every frame for camera progress. */
  drivers: SectionDriver[]
  /** Loaded textures; scenes are only built once these are in. */
  textures: TextureSet
  /** Called once the renderer exists. */
  onReady: () => void
  /** Dev overlay hook, sampled four times a second. */
  onSample?: (sample: CameraSample) => void
}

/** Pick a quality tier from the device, so phones get the lighter scene. */
function detectQuality(): Quality {
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8
  const cores = navigator.hardwareConcurrency ?? 4
  const small = window.matchMedia('(max-width: 600px)').matches
  return small || memory <= 4 || cores <= 4 ? 'low' : 'high'
}

/** A faint floor, so downward camera moves read as height. */
function createFloor() {
  const geometry = new THREE.CircleGeometry(60, 64)
  const material = new THREE.MeshBasicMaterial({
    color: hexNumber('warmGrey'),
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = -16
  return { mesh, geometry, material }
}

export function SceneStage({ drivers, textures, onReady, onSample }: StageProps) {
  const mount = useRef<HTMLDivElement>(null)
  const driversRef = useRef(drivers)
  driversRef.current = drivers
  const texturesRef = useRef(textures)
  texturesRef.current = textures
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const onSampleRef = useRef(onSample)
  onSampleRef.current = onSample
  // Set when the sky scene is (re)built, so React's texture updates reach the stage.
  const stageRef = useRef<{ rebuildSky: () => void } | null>(null)

  useEffect(() => {
    const host = mount.current
    if (!host) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setSize(window.innerWidth, window.innerHeight)
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(hexNumber('dark'))
    scene.fog = new THREE.Fog(hexNumber('warmGrey'), 14, 60)

    let rig: CameraRigState = createCameraRig(window.innerWidth / window.innerHeight, reducedMotion)
    const pointer = createPointerState()
    const floor = createFloor()
    scene.add(floor.mesh)

    // The sky and moon scenes are rebuilt when textures arrive, so they get real maps.
    let sky: SceneHandle | null = null
    const buildSky = () => {
      const set = texturesRef.current
      if (!set.sky) return
      if (sky) {
        scene.remove(sky.group)
        sky.dispose()
      }
      sky = createSkyScene({ textures: set, origin: SKY_ORIGIN, quality: detectQuality() })
      scene.add(sky.group)
    }

    // Section 2: the moon, shown once its camera takes over.
    let moonScene: SceneHandle | null = null
    const buildMoon = () => {
      const set = texturesRef.current
      if (!set.earth) return
      if (moonScene) {
        scene.remove(moonScene.group)
        moonScene.dispose()
      }
      moonScene = createMoonScene({ textures: set, origin: [0, 0, 0], quality: detectQuality() })
      scene.add(moonScene.group)
    }

    // Section 3: the frozen lake, shown once its camera takes over.
    let iceScene: SceneHandle | null = null
    const buildIce = () => {
      const set = texturesRef.current
      if (!set.dawn) return
      if (iceScene) {
        scene.remove(iceScene.group)
        iceScene.dispose()
      }
      iceScene = createIceScene({ textures: set, origin: [0, 0, 0], quality: detectQuality() })
      scene.add(iceScene.group)
    }

    stageRef.current = { rebuildSky: () => { buildSky(); buildMoon(); buildIce() } }
    buildSky()
    buildMoon()
    buildIce()

    const clock = new THREE.Clock()
    let frame = 0
    let sampleTimer = 0

    const render = () => {
      frame = requestAnimationFrame(render)
      const delta = clock.getDelta()
      const time = clock.elapsedTime

      stepPointer(pointer, delta * 1000)
      const progress = driversRef.current.map((driver) => driver.scrollPosition)
      rig.update(progress, pointer, time)

      // The last section that has started owns the frame.
      let activeIndex = 0
      progress.forEach((value, index) => {
        if (value > 0) activeIndex = index
      })
      const active = rig.cameras[activeIndex] ?? rig.cameras[0]

      if (sky) {
        const skyProgress = progress[0] ?? 0
        // The opening scene only needs frames while its camera is on it.
        if (activeIndex === 0) sky.update(time, skyProgress)
        sky.group.visible = activeIndex === 0
      }
      if (moonScene) {
        // Section 2 holds on its first marker, so the scene must start advancing as soon
        // as section 1 is finished (which is where its camera begins moving).
        const moonProgress = progress[1] ?? 0
        const entering = moonProgress > 0 || (progress[0] ?? 0) >= 0.999
        if (entering && activeIndex <= 1) moonScene.update(time, moonProgress)
        // Stays drawn until the ice exists, so there is never a frame with nothing in it.
        moonScene.group.visible = activeIndex <= 1 || !iceScene
      }
      if (iceScene) {
        const iceProgress = progress[2] ?? 0
        if (activeIndex >= 2) {
          iceScene.followCamera?.(active.camera)
          iceScene.update(time, iceProgress)
        }
        // Keyed to whose camera is active, never to another section's progress: during a
        // fast scroll the two scrub at different rates, and gating on `progress[1]` left
        // the camera on an empty frame with no scene drawn at all.
        iceScene.group.visible = activeIndex >= 2
      }
      floor.mesh.visible = activeIndex === 0

      renderer.render(scene, active.camera)

      sampleTimer += delta
      if (sampleTimer > 0.25 && onSampleRef.current) {
        sampleTimer = 0
        onSampleRef.current({
          section: activeIndex,
          progress,
          position: [active.camera.position.x, active.camera.position.y, active.camera.position.z],
          focus: [active.focus.x, active.focus.y, active.focus.z],
          focal: active.focalMillimetres,
        })
      }
    }
    render()

    const onPointerMove = (event: MouseEvent) => trackPointer(pointer, event)
    window.addEventListener('pointermove', onPointerMove)

    const onResize = () => {
      rig.dispose()
      rig = createCameraRig(window.innerWidth / window.innerHeight, reducedMotion)
      renderer.setSize(window.innerWidth, window.innerHeight)
    }
    window.addEventListener('resize', onResize)
    onReadyRef.current()

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('resize', onResize)
      stageRef.current = null
      rig.dispose()
      sky?.dispose()
      moonScene?.dispose()
      iceScene?.dispose()
      floor.geometry.dispose()
      floor.material.dispose()
      renderer.dispose()
      host.removeChild(renderer.domElement)
    }
  }, [])

  // Textures load after the stage mounts, so rebuild the sky scene when they land.
  useEffect(() => {
    if (textures.sky) stageRef.current?.rebuildSky()
  }, [textures])

  return <div ref={mount} className="rr-canvas" aria-hidden="true" />
}
