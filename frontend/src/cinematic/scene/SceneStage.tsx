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
import { createCameraRig, S12_HANDOVER, type CameraRigState } from '../lib/cameraRig'
import { createPointerState, stepPointer, trackPointer } from '../lib/pointer'
import type { TextureSet } from '../lib/useAssets'
import type { SectionDriver } from '../lib/useScrollEngine'
import { createSkyScene } from '../scenes/sky/SkyScene'
import { createMoonScene } from '../scenes/moon/MoonScene'
import { createIceScene } from '../scenes/ice/IceScene'
import { createS12Ripple, s12Blend, s12Active, s12Owner, rippleStrength } from './s12Handover'
import { createWipeComposite } from './wipeComposite'
import type { SceneHandle, Quality } from '../scenes/types'

export type CameraSample = {
  section: number
  progress: number[]
  position: [number, number, number]
  focus: [number, number, number]
  focal: number
  /** [blend 0..1, sky presence 0..1 or -1 when the hand-over is not running]. */
  handover?: number[]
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
  const buildCrystalRef = useRef<(() => void) | null>(null)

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

    // Section 4 magnifier crystal: a floating crystal plane that rides in front of the
    // camera over the lake, so the "image" and the sea below read as one composition
    // instead of two detached layers.
    let crystalMesh: THREE.Mesh | null = null
    const buildCrystal = () => {
      const set = texturesRef.current
      if (!set.crystals) return
      if (crystalMesh) {
        scene.remove(crystalMesh)
        crystalMesh.geometry.dispose()
        ;(crystalMesh.material as THREE.Material).dispose()
      }
      const material = new THREE.MeshBasicMaterial({
        map: set.crystals,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      const geometry = new THREE.PlaneGeometry(16, 16)
      crystalMesh = new THREE.Mesh(geometry, material)
      crystalMesh.visible = false
      scene.add(crystalMesh)
    }
    buildCrystal()
    buildCrystalRef.current = buildCrystal

    /*
     * The section 2 -> 3 hand-over.
     *
     * As section 2 ends, the lake arrives as a layer sliding up over the earth. The two
     * scenes cannot share one scene (separate skies, fog and clear colours), so each is
     * drawn to its own target and the wipe composites them.
     */
    const targets = { moon: null as THREE.WebGLRenderTarget | null, ice: null as THREE.WebGLRenderTarget | null }
    let wipe: ReturnType<typeof createWipeComposite> | null = null
    const edgeColour = new THREE.Color(hexNumber('ink')).multiplyScalar(0.16)

    /** Physical-pixel size, after the renderer's pixel-ratio clamp. */
    const drawingBuffer = () => renderer.getDrawingBufferSize(new THREE.Vector2())

    const ensureTargets = () => {
      const size = drawingBuffer()
      if (!targets.moon) {
        const options: THREE.RenderTargetOptions = {
          // Half-float: no banding across the wide feather, and no 8-bit sRGB ambiguity.
          type: THREE.HalfFloatType,
          format: THREE.RGBAFormat,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          generateMipmaps: false,
          depthBuffer: true,
          stencilBuffer: false,
        }
        targets.moon = new THREE.WebGLRenderTarget(size.x, size.y, options)
        targets.ice = new THREE.WebGLRenderTarget(size.x, size.y, options)
      } else {
        targets.moon.setSize(size.x, size.y)
        targets.ice?.setSize(size.x, size.y)
      }
      if (!wipe && targets.moon && targets.ice) {
        wipe = createWipeComposite(targets.moon.texture, targets.ice.texture, edgeColour)
      }
    }

    /**
     * Lazy render target for the section 1 -> 2 ripple pass.
     *
     * Half-float like the wipe targets: the ripple resamples the frame, and 8-bit sRGB
     * would band on the wide dark gradients of the paper vortex.
     */
    const ensureCrossTarget = () => {
      const size = drawingBuffer()
      if (!crossTarget) {
        crossTarget = new THREE.WebGLRenderTarget(size.x, size.y, {
          type: THREE.HalfFloatType,
          format: THREE.RGBAFormat,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          generateMipmaps: false,
          depthBuffer: true,
          stencilBuffer: false,
        })
      } else {
        crossTarget.setSize(size.x, size.y)
      }
      if (!ripple) ripple = createS12Ripple(crossTarget.texture)
    }

    /**
      * How far through the wipe the scroll is, 0..1.
      *
      * Starts while section 2 is still finishing (the camera is closing on the earth) and
      * completes just before section 3's own camera takes over, so no frame is left empty.
      */
    const wipeAmount = (moonProgress: number, iceProgress: number) => {
      const start = THREE.MathUtils.smoothstep(moonProgress, 0.82, 1)
      const end = THREE.MathUtils.smoothstep(iceProgress, 0, 0.16)
      return Math.min(1, Math.max(start, end))
    }

    /*
     * The section 1 -> 2 hand-over: the two cameras are blended continuously and the
     * shared frame is drawn through a water-ripple distortion.
     *
     * Section 1's camera pushes into the vortex while section 2's starts from outside its
     * first marker, so the interpolated lens always has somewhere to travel. There is no
     * cut and no dark scrim: the blend itself is the transition, and the ripple hides the
     * moment the two scenes overlap.
     */
    let ripple: ReturnType<typeof createS12Ripple> | null = null
    let crossTarget: THREE.WebGLRenderTarget | null = null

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

      // During the 2 -> 3 hand-over the frame is shared, so it keeps section 2's camera:
      // that is the one closing on the earth, and the lake is anchored to it.
      const wipeValue = activeIndex === 2 ? wipeAmount(progress[1] ?? 0, progress[2] ?? 0) : 0
      const blending = wipeValue > 0 && wipeValue < 1 && !reducedMotion
      if (blending) activeIndex = 1

      const active = rig.cameras[activeIndex] ?? rig.cameras[0]

      // Section 1 -> 2: the scroll itself says how far through the cross we are.
      const blend = s12Blend(progress[0] ?? 0, progress[1] ?? 0)
      const crossing = s12Active(blend) && !blending && !reducedMotion && sky !== null && moonScene !== null

      if (sky) {
        const skyProgress = progress[0] ?? 0
        // The opening scene only needs frames while its camera is on it, or in the cross.
        if (activeIndex === 0 || crossing) sky.update(time, skyProgress)
      }
      if (moonScene) {
        // Section 2 holds on its first marker, so the scene must start advancing as soon
        // as section 1 is finished (which is where its camera begins moving).
        const moonProgress = progress[1] ?? 0
        const entering = moonProgress > 0 || (progress[0] ?? 0) >= 0.999 || crossing
        if (entering && activeIndex <= 1) moonScene.update(time, moonProgress)
        // Stays drawn until the ice exists, so there is never a frame with nothing in it.
        moonScene.group.visible = activeIndex <= 1 || crossing || !iceScene
      }
      if (iceScene) {
        const iceProgress = progress[2] ?? 0
        if (activeIndex >= 2) {
          // In section 4 the camera travels over the lake instead of the lake following
          // it, so the sea below and the sky above read as one connected scene with
          // real parallax instead of a detached backdrop sliding under the lens.
          if (activeIndex === 2) iceScene.followCamera?.(active.camera)
          iceScene.update(time, iceProgress)
        } else if (blending) {
          // Anchored to section 2's camera while it is only showing through the wipe.
          iceScene.followCamera?.(active.camera)
          iceScene.update(time, iceProgress)
        }
        // Keyed to whose camera is active, never to another section's progress: during a
        // fast scroll the two scrub at different rates, and gating on `progress[1]` left
        // the camera on an empty frame with no scene drawn at all.
        iceScene.group.visible = activeIndex >= 2 || blending
      }
      floor.mesh.visible = activeIndex === 0 && !crossing

      // The hand-over shows one section's own camera at a time: section 1's dive into the
      // vortex, then (at the ripple's peak) section 2's approach from outside the earth.
      // The switch is hidden by the strongest part of the ripple.
      const owner = crossing ? s12Owner(blend) : 0
      let camera = active.camera
      if (crossing) {
        camera = rig.cameras[owner]?.camera ?? active.camera
        // Only the owner's scene is drawn; the ripple pass distorts its frame.
        if (sky) sky.group.visible = owner === 0
        if (moonScene) moonScene.group.visible = owner === 1
      } else if (sky) {
        sky.group.visible = activeIndex === 0
      }

      if (crossing) {
        ensureCrossTarget()
        if (ripple && crossTarget) {
          ripple.update(rippleStrength(blend), time)
          renderer.setRenderTarget(crossTarget)
          renderer.render(scene, camera)
          renderer.setRenderTarget(null)
          renderer.setScissorTest(false)
          renderer.setViewport(0, 0, renderer.domElement.width, renderer.domElement.height)
          renderer.render(ripple.scene, ripple.camera)
        }
      } else if (blending && moonScene && iceScene) {
        ensureTargets()
        const moon = targets.moon
        const ice = targets.ice
        if (wipe && moon && ice) {
          wipe.update(wipeValue, time)

          // Both scenes are drawn alone into their own targets, so each keeps its own sky.
          moonScene.group.visible = true
          iceScene.group.visible = false
          renderer.setRenderTarget(moon)
          renderer.render(scene, active.camera)

          moonScene.group.visible = false
          iceScene.group.visible = true
          renderer.setRenderTarget(ice)
          renderer.render(scene, active.camera)

          // Back to the canvas, with no leftover viewport or scissor from the passes.
          renderer.setRenderTarget(null)
          renderer.setScissorTest(false)
          renderer.setViewport(0, 0, renderer.domElement.width, renderer.domElement.height)
          renderer.render(wipe.scene, wipe.camera)

          // Restore the normal visibility rules for the next frame.
          moonScene.group.visible = true
          iceScene.group.visible = activeIndex >= 2 || blending
        }
      } else {
        renderer.render(scene, camera)
      }

      if (crystalMesh) {
        crystalMesh.visible = activeIndex === 3
        if (crystalMesh.visible) {
          const dir = new THREE.Vector3()
          camera.getWorldDirection(dir)
          crystalMesh.position.copy(camera.position).add(dir.multiplyScalar(12))
          crystalMesh.position.y -= 2
          crystalMesh.lookAt(camera.position)
        }
      }

      sampleTimer += delta
      if (sampleTimer > 0.25 && onSampleRef.current) {
        sampleTimer = 0
        onSampleRef.current({
          section: activeIndex,
          // Not shown to anyone: carries the hand-over's own numbers for the dev scripts.
          handover: [blend, crossing ? rippleStrength(blend) : -1],
          progress,
          position: [camera.position.x, camera.position.y, camera.position.z],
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
      // Targets follow the drawing buffer, not innerWidth * dpr (the ratio is clamped).
      if (targets.moon) {
        const size = drawingBuffer()
        targets.moon.setSize(size.x, size.y)
        targets.ice?.setSize(size.x, size.y)
      }
    }
    window.addEventListener('resize', onResize)
    onReadyRef.current()

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('resize', onResize)
      stageRef.current = null
      rig.dispose()
      wipe?.dispose()
      ripple?.dispose()
      targets.moon?.dispose()
      targets.ice?.dispose()
      crossTarget?.dispose()
      sky?.dispose()
      moonScene?.dispose()
      iceScene?.dispose()
      if (crystalMesh) {
        scene.remove(crystalMesh)
        crystalMesh.geometry.dispose()
        ;(crystalMesh.material as THREE.Material).dispose()
      }
      floor.geometry.dispose()
      floor.material.dispose()
      renderer.dispose()
      host.removeChild(renderer.domElement)
    }
  }, [])

  // Textures load after the stage mounts, so rebuild the sky scene when they land.
  useEffect(() => {
    if (textures.sky) stageRef.current?.rebuildSky()
    if (textures.crystals) buildCrystalRef.current?.()
  }, [textures])

  return <div ref={mount} className="rr-canvas" aria-hidden="true" />
}
