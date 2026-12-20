/**
 * Section 2 — the moon.
 *
 * The camera arrives from the sky, holds while the copy reads, then travels toward
 * the moon. This scene adds the moon, its halo, the god-ray fan and three shoals of
 * paper flying the exported paths.
 */

import * as THREE from 'three'
import { EARTH_TRANSFORM, MOON_SCALE_FACTOR, MOON_SHOAL_PATHS } from '../../config/camera'
import { PAPER_ASPECT, createSilhouetteSheet, createSheetAttributes } from '../../materials/paperGeometry'
import { createPaperMaterial } from '../../materials/paperMaterial'
import { createGodRays, type GodRays } from './GodRays'
import { createMoon, type Moon } from './Moon'
import { createShoals, type Shoals } from './Shoals'
import type { SceneContext, SceneHandle } from '../types'

/** Moonlight: silver-white, never a warm hue, so it stays inside the palette. */
const MOON_GLOW = new THREE.Color(0x6a7080)

export function createMoonScene(context: SceneContext): SceneHandle {
  const { textures, quality } = context
  const count = quality === 'low' ? 220 : 520

  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  white.needsUpdate = true

  const group = new THREE.Group()

  // Star field background for section 2.
  const starCount = 800
  const starGeo = new THREE.BufferGeometry()
  const starPos = new Float32Array(starCount * 3)
  const starSize = new Float32Array(starCount)
  for (let i = 0; i < starCount; i++) {
    starPos[i*3] = (Math.random() - 0.5) * 200
    starPos[i*3+1] = (Math.random() - 0.5) * 200
    starPos[i*3+2] = (Math.random() - 0.5) * 200
    starSize[i] = Math.random() * 1.5 + 0.5
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  starGeo.setAttribute('size', new THREE.BufferAttribute(starSize, 1))
  const starMat = new THREE.PointsMaterial({
    color: 0xc8cad0,
    size: 0.6,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  })
  const stars = new THREE.Points(starGeo, starMat)
  group.add(stars)

  // Nebula backdrop for section 2.
  const nebulaCanvas = document.createElement('canvas')
  nebulaCanvas.width = 512
  nebulaCanvas.height = 512
  const nctx = nebulaCanvas.getContext('2d')!
  nctx.fillStyle = 'rgba(0,0,0,0)'
  nctx.fillRect(0, 0, 512, 512)
  // Draw several colored nebula clouds.
  const nebulaColors = ['rgba(80,60,120,0.4)', 'rgba(40,80,140,0.35)', 'rgba(100,50,90,0.3)', 'rgba(60,100,120,0.25)']
  for (let i = 0; i < 8; i++) {
    const x = Math.random() * 512
    const y = Math.random() * 512
    const r = 60 + Math.random() * 120
    const grad = nctx.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, nebulaColors[i % nebulaColors.length])
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    nctx.fillStyle = grad
    nctx.beginPath()
    nctx.arc(x, y, r, 0, Math.PI * 2)
    nctx.fill()
  }
  const nebulaTex = new THREE.CanvasTexture(nebulaCanvas)
  nebulaTex.colorSpace = THREE.SRGBColorSpace
  const nebulaMat = new THREE.MeshBasicMaterial({
    map: nebulaTex,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
  const nebula = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), nebulaMat)
  nebula.position.set(0, 0, -120)
  group.add(nebula)

  // Galaxy disk backdrop for section 2.
  const galaxyCanvas = document.createElement('canvas')
  galaxyCanvas.width = 512
  galaxyCanvas.height = 512
  const gctx = galaxyCanvas.getContext('2d')!
  gctx.fillStyle = 'rgba(0,0,0,0)'
  gctx.fillRect(0, 0, 512, 512)
  // Spiral arms.
  for (let arm = 0; arm < 3; arm++) {
    const baseAngle = (arm / 3) * Math.PI * 2
    for (let i = 0; i < 200; i++) {
      const t = i / 200
      const r = t * 220
      const angle = baseAngle + t * Math.PI * 3 + (Math.random() - 0.5) * 0.3
      const x = 256 + Math.cos(angle) * r
      const y = 256 + Math.sin(angle) * r
      const size = (1 - t) * 3 + 0.5
      const brightness = (1 - t) * 0.6 + 0.1
      gctx.fillStyle = `rgba(200, 180, 220, ${brightness})`
      gctx.beginPath()
      gctx.arc(x, y, size, 0, Math.PI * 2)
      gctx.fill()
    }
  }
  // Core glow.
  const coreGrad = gctx.createRadialGradient(256, 256, 0, 256, 256, 40)
  coreGrad.addColorStop(0, 'rgba(220, 200, 240, 0.8)')
  coreGrad.addColorStop(1, 'rgba(0,0,0,0)')
  gctx.fillStyle = coreGrad
  gctx.beginPath()
  gctx.arc(256, 256, 40, 0, Math.PI * 2)
  gctx.fill()
  const galaxyTex = new THREE.CanvasTexture(galaxyCanvas)
  galaxyTex.colorSpace = THREE.SRGBColorSpace
  const galaxyMat = new THREE.MeshBasicMaterial({
    map: galaxyTex,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
  const galaxy = new THREE.Mesh(new THREE.PlaneGeometry(250, 250), galaxyMat)
  galaxy.position.set(0, 0, -180)
  galaxy.rotation.x = Math.PI * 0.15
  group.add(galaxy)

  // The fan hangs in front of the moon's face, not on its centre. Centred on the moon it
  // would be a 26-unit quad only ~5.5 units from the lens, i.e. the camera inside it.
  const moonScale = EARTH_TRANSFORM.scale * MOON_SCALE_FACTOR
  const rayPosition: [number, number, number] = [
    EARTH_TRANSFORM.position[0],
    EARTH_TRANSFORM.position[1],
    EARTH_TRANSFORM.position[2] + moonScale + 1.2,
  ]
  const rays: GodRays = createGodRays({
    colour: MOON_GLOW,
    position: rayPosition,
    size: 18,
  })
  group.add(rays.mesh)

  const moon: Moon = createMoon({
    texture: textures.earth ?? white,
    glowColour: MOON_GLOW,
    position: EARTH_TRANSFORM.position,
    quaternion: EARTH_TRANSFORM.quaternion,
    scale: moonScale,
  })
  group.add(moon.mesh, moon.halo)

  // Paper shoals: the same upright sheet material as section 1.
  const paperMaterial = createPaperMaterial({
    printTexture: textures.paperScrambled0 ?? white,
    paperTexture: textures.paperClean0 ?? white,
    fogNear: 6,
    fogFar: 40,
  })
  paperMaterial.uniforms.uAspect.value = PAPER_ASPECT

  const geometry = createSilhouetteSheet()
  const attributes = createSheetAttributes(count)
  geometry.setAttribute('aOffset', attributes.aOffset)
  geometry.setAttribute('aRotation', attributes.aRotation)
  geometry.setAttribute('aPhase', attributes.aPhase)
  geometry.setAttribute('aScale', attributes.aScale)
  geometry.setAttribute('aCurl', new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1))
  geometry.instanceCount = count

  const shoals: Shoals = createShoals({
    geometry,
    material: paperMaterial,
    paths: [MOON_SHOAL_PATHS.one, MOON_SHOAL_PATHS.two, MOON_SHOAL_PATHS.three],
    count,
  })
  group.add(shoals.mesh)

  return {
    group,
    update: (time, progress) => {
      moon.update(time, progress)
      // Rays strengthen as the camera turns into the moon's light.
      const rayStrength = 0.35 + Math.min(progress, 1) * 0.45
      rays.update(time, rayStrength)
      shoals.update(time, progress)
    },
    dispose: () => {
      moon.dispose()
      rays.dispose()
      shoals.dispose()
      paperMaterial.dispose()
      starGeo.dispose()
      starMat.dispose()
      nebulaTex.dispose()
      nebula.geometry.dispose()
      nebulaMat.dispose()
      galaxyTex.dispose()
      galaxy.geometry.dispose()
      galaxyMat.dispose()
      white.dispose()
    },
  }
}
