/**
 * A bottom-to-top "layer" wipe that composites two scenes in one canvas.
 *
 * The moon and the ice lake cannot share a scene: each has its own sky dome, fog and
 * clear colour, and the moon would be buried behind the ice dome. So each scene is drawn
 * into its own render target, and this material mixes them with a feathered edge that
 * rises as the scroll reaches the end of section 2.
 *
 * Colour space: three renders into a render target in the LINEAR working space (the
 * `outputColorSpace` conversion applies only to the canvas). The scene shaders already end
 * in `#include <colorspace_fragment>`, which is a no-op inside a target, so the round trip
 * here - mix in linear, convert once on the way out - is lossless. Do not change the
 * targets' `texture.colorSpace` after they are allocated: the sRGB internal format is fixed
 * at allocation, so flipping it later double-converts and washes the image out.
 */

import * as THREE from 'three'

/** Screen-height fraction covered by the soft edge. */
const FEATHER = 0.085

const vertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    // Written straight to clip space: the quad fills the screen regardless of the camera.
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D uBelow;
  uniform sampler2D uAbove;
  uniform float uWipe;
  uniform float uFeather;
  uniform float uTime;
  uniform vec3 uEdge;

  varying vec2 vUv;

  // Cheap value noise: only breaks up the edge so it reads as a surface, not a CSS clip.
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  void main() {
    // vUv.y is 0 at the bottom of the screen. The layer arrives from below: everything
    // under a RISING edge belongs to the incoming scene, so the edge sweeps up the frame.
    float edge = uWipe * (1.0 + uFeather) - uFeather;
    float wobble = (noise(vec2(vUv.x * 2.4, uTime * 0.18)) - 0.5) * uFeather * 0.16;
    float d = (edge + wobble) - vUv.y;

    float soft = max(uFeather, 0.0001);
    float mask = smoothstep(0.0, soft, d);

    vec3 below = texture2D(uBelow, vUv).rgb;
    vec3 above = texture2D(uAbove, vUv).rgb;
    vec3 colour = mix(below, above, mask);

    // A soft lit lip along the leading edge, settling as the reveal completes.
    float band = exp(-pow(abs(d) / (soft * 0.34), 2.0));
    float settle = smoothstep(0.0, 0.12, uWipe) * (1.0 - smoothstep(0.86, 1.0, uWipe));
    colour += uEdge * band * settle;

    gl_FragColor = vec4(colour, 1.0);

    #include <colorspace_fragment>

    // One least-significant bit of noise stops the wide feather gradient from banding.
    gl_FragColor.rgb += (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0;
  }
`

export type WipeComposite = {
  /** Mix material, wired to both targets. */
  material: THREE.ShaderMaterial
  /** The tiny scene and camera that draw the full-screen quad. */
  scene: THREE.Scene
  camera: THREE.Camera
  /** Set the reveal: 0 shows only the lower scene, 1 only the upper one. */
  update: (wipe: number, time: number) => void
  dispose: () => void
}

/** Build the compositor: one full-screen quad that mixes two textures. */
export function createWipeComposite(below: THREE.Texture, above: THREE.Texture, edgeColour: THREE.Color): WipeComposite {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uBelow: { value: below },
      uAbove: { value: above },
      uWipe: { value: 0 },
      uFeather: { value: FEATHER },
      uTime: { value: 0 },
      uEdge: { value: edgeColour },
    },
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    // The scenes already applied tone mapping; running it twice dulls the composite.
    toneMapped: false,
  })

  const geometry = new THREE.PlaneGeometry(2, 2)
  const mesh = new THREE.Mesh(geometry, material)
  // The vertex shader ignores the camera, so culling would be based on a false position.
  mesh.frustumCulled = false

  const scene = new THREE.Scene()
  scene.add(mesh)
  const camera = new THREE.Camera()

  return {
    material,
    scene,
    camera,
    update: (wipe, time) => {
      material.uniforms.uWipe.value = wipe
      material.uniforms.uTime.value = time
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}
