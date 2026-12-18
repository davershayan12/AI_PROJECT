/**
 * Section 1 -> 2 hand-over: a ripple-hidden hand-over between two independent cameras.
 *
 * The two shots do not share a viewpoint:
 *  - section 1 ends by flying INTO the paper vortex;
 *  - section 2 starts OUTSIDE the earth and travels INWARD toward it.
 *
 * Interpolating between those two camera positions would sweep the lens backwards
 * through empty space (tried; it shows a blank sliver). Instead each camera keeps its own
 * continuous motion and the hand-over is a switch at the ripple's strongest point: the
 * water distortion rises over the last of section 1, reaches full strength exactly at the
 * cut, and falls away as section 2's approach takes over. The eye reads one continuous
 * dive; the two motions never have to meet in world space.
 */

import * as THREE from 'three'

/** Where the ripple starts and finishes, in scroll progress of each section. */
const SKY_RIPPLE_FROM = 0.78
const SKY_RIPPLE_TO = 1
const MOON_RIPPLE_FROM = 0
const MOON_RIPPLE_TO = 0.22

/** Ripple rings per screen height, and how fast they expand. */
const RIPPLE_RINGS = 26
/** Peak UV displacement at full strength; strong enough to read as water. */
const RIPPLE_DISPLACEMENT = 0.045

const RIPPLE_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    // Written straight to clip space: the quad fills the screen whatever the camera.
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const RIPPLE_FRAGMENT = /* glsl */ `
  uniform sampler2D uScene;
  uniform vec2 uCentre;
  uniform float uAmount;
  uniform float uTime;
  uniform float uRings;
  uniform float uDisplacement;

  varying vec2 vUv;

  void main() {
    vec2 delta = vUv - uCentre;
    float distance = length(delta);
    // Rings spread outward from the centre and fade as they go.
    float ring = sin(distance * uRings - uTime * 5.5);
    float envelope = smoothstep(0.85, 0.0, distance) * smoothstep(0.0, 0.12, distance);
    float strength = uAmount * uDisplacement * envelope;
    vec2 uv = vUv + normalize(delta + vec2(1e-6)) * ring * strength;

    // Clamp so the distortion never samples outside the frame and shows an edge.
    uv = clamp(uv, 0.001, 0.999);
    gl_FragColor = vec4(texture2D(uScene, uv).rgb, 1.0);
    #include <colorspace_fragment>
  }
`

export type S12Ripple = {
  /** Mix material, wired to the scene target. */
  material: THREE.ShaderMaterial
  /** The tiny scene and camera that draw the full-screen quad. */
  scene: THREE.Scene
  camera: THREE.Camera
  /** Set the ripple strength (0..1) and its phase. */
  update: (amount: number, time: number) => void
  dispose: () => void
}

/**
 * How far through the S1 -> S2 hand-over the scroll is, 0..1.
 *
 * Section 1's own progress raises the ripple as it dives into the vortex; section 2's
 * early progress lowers it as its approach takes over. Taking the larger keeps the
 * hand-over moving whichever section the scroll is currently inside.
 */
export function s12Blend(skyProgress: number, moonProgress: number): number {
  const out = THREE.MathUtils.smoothstep(skyProgress, SKY_RIPPLE_FROM, SKY_RIPPLE_TO)
  const into = THREE.MathUtils.smoothstep(moonProgress, MOON_RIPPLE_FROM, MOON_RIPPLE_TO)
  return THREE.MathUtils.clamp(Math.max(out, into), 0, 1)
}

/** True while the ripple pass should draw the shared frame. */
export function s12Active(blend: number): boolean {
  return blend > 0 && blend < 1
}

/**
 * Which section's camera is showing at a given blend, 0 = section 1, 1 = section 2.
 *
 * The switch happens at the ripple's peak (blend 0.5), where the distortion is strongest
 * and hiding the cut reads as a single dive through the water surface.
 */
export function s12Owner(blend: number): 0 | 1 {
  return blend >= 0.5 ? 1 : 0
}

/**
 * Ripple strength at a given blend: zero at both ends, strongest in the middle.
 *
 * A sine bump rather than a smoothstep pair, so the distortion eases in and out with
 * matching slope and leaves no visible seam at either end of the hand-over.
 */
export function rippleStrength(blend: number): number {
  return Math.sin(Math.PI * THREE.MathUtils.clamp(blend, 0, 1)) ** 2
}

/** Build the ripple pass: a full-screen quad that distorts the scene target. */
export function createS12Ripple(sceneTexture: THREE.Texture): S12Ripple {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uScene: { value: sceneTexture },
      uCentre: { value: new THREE.Vector2(0.5, 0.52) },
      uAmount: { value: 0 },
      uTime: { value: 0 },
      uRings: { value: RIPPLE_RINGS },
      uDisplacement: { value: RIPPLE_DISPLACEMENT },
    },
    vertexShader: RIPPLE_VERTEX,
    fragmentShader: RIPPLE_FRAGMENT,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  })

  const geometry = new THREE.PlaneGeometry(2, 2)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false

  const scene = new THREE.Scene()
  scene.add(mesh)

  return {
    material,
    scene,
    camera: new THREE.Camera(),
    update: (amount, time) => {
      material.uniforms.uAmount.value = amount
      material.uniforms.uTime.value = time
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}
