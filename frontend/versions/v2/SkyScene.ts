/**
 * Section 1 — the reference sky.
 *
 * Assembles the paper vortex, the sky disc and the snow field around the exported
 * shoal origin, and reports its own progress-driven uniforms.
 */

import * as THREE from 'three'
import { PAPER_ASPECT, createSilhouetteSheet, createSheetAttributes } from '../../materials/paperGeometry'
import { createPaperMaterial } from '../../materials/paperMaterial'
import { createSkyDisc, createSnow, type SkyDisc, type SnowField } from './SkyElements'
import { createVortex, type Vortex } from './Vortex'
import type { TextureSet } from '../../lib/useAssets'
import type { SceneContext, SceneHandle } from '../types'

/** The sky's own value, distinct from the page: a cool paper daylight. */
const SKY_EDGE = new THREE.Color(0x3a3740)
const SNOW_COLOUR = new THREE.Color(0xd3d5db)

export function createSkyScene(context: SceneContext): SceneHandle {
  const { textures, origin, quality } = context
  const count = quality === 'low' ? 700 : 1400

  // Textures are optional by type; fall back to a 1x1 white pixel so the scene still draws.
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  white.needsUpdate = true
  const skyTexture = textures.sky ?? white
  const paperTexture = textures.paperClean0 ?? white
  const printTexture = textures.paperScrambled0 ?? white

  const group = new THREE.Group()
  group.position.set(origin[0], origin[1], origin[2])

  const sky: SkyDisc = createSkyDisc(skyTexture, SKY_EDGE)
  group.add(sky.mesh)

  // The vortex sits right of centre on wide screens so the opening copy has room.
  // On phones the copy sits at the bottom, so the vortex lifts and pulls back to fit.
  const wide = window.innerWidth > 900
  const vortexGroup = new THREE.Group()
  if (wide) {
    vortexGroup.position.set(3.4, -0.4, 0)
  } else {
    vortexGroup.position.set(0, 3.1, -9)
    vortexGroup.scale.setScalar(0.82)
  }
  group.add(vortexGroup)

  // Natural cloud layer: soft white planes drifting slowly across the sky.
  const cloudTexture = (() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 512
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'rgba(0,0,0,0)'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * 512
      const y = Math.random() * 512
      const r = 40 + Math.random() * 90
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, 'rgba(255,255,255,0.55)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  })()

  const clouds = new THREE.Group()
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), mat)
    mesh.position.set((Math.random() - 0.5) * 60, 12 + Math.random() * 6, (Math.random() - 0.5) * 60)
    mesh.rotation.x = -Math.PI / 2 + (Math.random() - 0.5) * 0.3
    clouds.add(mesh)
  }
  group.add(clouds)

  const snow: SnowField = createSnow({
    count: quality === 'low' ? 1500 : 3000,
    colour: SNOW_COLOUR,
    viewportHeight: window.innerHeight,
    pixelRatio: Math.min(window.devicePixelRatio, 1.5),
  })
  group.add(snow.points)

  const paperMaterial = createPaperMaterial({ printTexture, paperTexture })
  paperMaterial.uniforms.uAspect.value = PAPER_ASPECT

  const geometry = createSilhouetteSheet()
  const attributes = createSheetAttributes(count)
  geometry.setAttribute('aOffset', attributes.aOffset)
  geometry.setAttribute('aRotation', attributes.aRotation)
  geometry.setAttribute('aPhase', attributes.aPhase)
  geometry.setAttribute('aScale', attributes.aScale)
  geometry.setAttribute('aCurl', new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1))
  geometry.instanceCount = count

  const vortex: Vortex = createVortex({
    count,
    geometry,
    material: paperMaterial,
    origin: [0, 0, 0],
  })
  vortexGroup.add(vortex.mesh)

  return {
    group,
    update: (time) => {
      vortex.update(time)
      sky.update(time)
      clouds.children.forEach((c, i) => {
        c.position.x += Math.sin(time * 0.05 + i) * 0.002
        c.position.z += Math.cos(time * 0.04 + i) * 0.002
      })
      snow.update(time, window.innerHeight, Math.min(window.devicePixelRatio, 1.5))
    },
    dispose: () => {
      vortex.dispose()
      sky.dispose()
      snow.dispose()
      paperMaterial.dispose()
      cloudTexture.dispose()
      white.dispose()
    },
  }
}
