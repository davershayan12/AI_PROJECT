/**
 * Section 1 -> 2 hand-over: blend the two cameras and ripple the frame like water.
 *
 * The old version cut: section 1's camera stopped, then section 2's camera took over in
 * a single frame, and a dark scrim tried to hide the jump. This one never cuts:
 *  - the two finished cameras are interpolated (position, facing and focal length), so
 *    the lens travels continuously from inside the vortex out to the earth;
 *  - the frame is drawn through a ripple distortion whose strength rises and falls with
 *    the blend, so the hand-over reads as a surface disturbance rather than a wipe.
 *
 * Section 1 pushes in (z goes negative, see S12_HANDOVER.skyInsideDistance) and section
 * 2 starts from outside its first marker, so the interpolated camera always has somewhere
 * to travel between them.
 */

import * as THREE from 'three'

/**
 * Where the blend starts and finishes, in scroll progress.
 *
 * Section 1's scroll range is short, so its progress moves fast: a narrow window would
 * snap the blend through in a few frames. Starting at 0.6 gives the hand-over roughly
 * twice the scroll distance to play out.
 */
const SKY_BLEND_FROM = 0.6
const SKY_BLEND_TO = 1
const MOON_BLEND_FROM = 0
const MOON_BLEND_TO = 0.3

/** Ripple rings per screen height, and how fast they expand. */
const RIPPLE_RINGS = 26
const RIPPLE_SPEED = 5.5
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
 * Section 1 decides the first half (it is the one travelling inside) and section 2 the
 * second (it is the one arriving from outside). Taking the larger keeps the blend moving
 * whichever section the scroll is currently in.
 */
export function s12Blend(skyProgress: number, moonProgress: number): number {
  const out = THREE.MathUtils.smoothstep(skyProgress, SKY_BLEND_FROM, SKY_BLEND_TO)
  const into = THREE.MathUtils.smoothstep(moonProgress, MOON_BLEND_FROM, MOON_BLEND_TO)
  return THREE.MathUtils.clamp(Math.max(out, into), 0, 1)
}

/** True while both sections share the frame. */
export function s12Active(blend: number): boolean {
  return blend > 0 && blend < 1
}

/** Interpolate two section cameras into `target`: position, facing and focal length. */
export function blendS12Camera(
  from: THREE.PerspectiveCamera,
  to: THREE.PerspectiveCamera,
  t: number,
  target: THREE.PerspectiveCamera,
): THREE.PerspectiveCamera {
  target.position.lerpVectors(from.position, to.position, t)
  target.quaternion.slerpQuaternions(from.quaternion, to.quaternion, t)
  target.fov = THREE.MathUtils.lerp(from.fov, to.fov, t)
  target.aspect = from.aspect
  target.near = from.near
  target.far = from.far
  target.updateProjectionMatrix()
  return target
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
