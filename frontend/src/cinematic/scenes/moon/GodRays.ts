/**
 * Section 2's god rays.
 *
 * A fan of soft light shafts radiating from the moon toward the camera, drawn as an
 * additive disc of angular streaks. Screen-space and cheap: one quad, no per-ray
 * geometry, and the fan drifts slowly so the section never looks frozen.
 */

import * as THREE from 'three'

const RAY_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RAY_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uStrength;
  uniform float uRays;
  varying vec2 vUv;

  // Cheap hash, used to break the fan into irregular streaks.
  float hash(float n) { return fract(sin(n) * 43758.5453123); }

  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float angle = atan(p.y, p.x);

    // Angular streaks: many narrow beams, each with its own brightness.
    float fan = 0.0;
    for (int i = 0; i < 14; i++) {
      float fi = float(i);
      float offset = hash(fi * 3.17) * 6.283;
      float wav = sin(angle * uRays + offset + uTime * (0.08 + 0.05 * hash(fi)));
      fan += smoothstep(0.55, 1.0, wav) * (0.4 + 0.6 * hash(fi + 7.0));
    }
    fan /= 14.0;

    // Beams are brightest near the moon and fade outward, so the fan has no hard rim.
    float falloff = smoothstep(0.06, 0.42, r) * (1.0 - smoothstep(0.42, 1.0, r));
    // A hot core where the beams converge on the moon.
    float core = smoothstep(0.26, 0.0, r);

    // Restrained: beams should register as light in the air, never as stripes drawn on
    // the moon's face. The fan is drawn over the sphere, so it stays subtle on purpose.
    float alpha = (fan * 0.16 + core * 0.18) * falloff * uStrength * 2.0;
    gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 1.0));
  }
`

export type GodRays = {
  mesh: THREE.Mesh
  update: (time: number, strength: number) => void
  dispose: () => void
}

/** A large additive fan centred on the moon. */
export function createGodRays(options: {
  colour: THREE.Color
  position: [number, number, number]
  size: number
}): GodRays {
  const geometry = new THREE.PlaneGeometry(1, 1)
  const material = new THREE.ShaderMaterial({
    vertexShader: RAY_VERTEX,
    fragmentShader: RAY_FRAGMENT,
    uniforms: {
      uColor: { value: options.colour },
      uTime: { value: 0 },
      uStrength: { value: 0.5 },
      uRays: { value: 26 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  })

  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(...options.position)
  mesh.scale.setScalar(options.size)
  // The fan must face the lens, not the moon's own axis, or it renders edge-on.
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    mesh.quaternion.copy(camera.quaternion)
  }
  // Additive light draws over the scene, so render last. It ignores depth, so the moon
  // does not occlude it; the shader's own radial falloff keeps the centre clean.
  mesh.renderOrder = 10

  return {
    mesh,
    update: (time, strength) => {
      material.uniforms.uTime.value = time
      material.uniforms.uStrength.value = strength
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}
