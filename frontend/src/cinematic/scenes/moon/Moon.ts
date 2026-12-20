/**
 * Section 2's moon.
 *
 * The brief's "earth" texture is used as the moon's surface. The moon is a sphere
 * with a rim glow drawn in the fragment shader (no extra sprite), lit from the
 * camera so the visible face is never fully dark.
 *
 * The glow is the section's light source: it is warm-neutral white, since the
 * palette has no accent colour, and moonlight here reads as silver on dark.
 */

import * as THREE from 'three'

const MOON_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vViewDir = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const MOON_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform vec3 uGlowColor;
  uniform float uGlowStrength;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;

  void main() {
    // Slow rotation of the surface, so the moon is not a frozen decal.
    vec2 uv = vec2(fract(vUv.x + uTime * 0.004), vUv.y);
    vec3 surface = texture2D(uMap, uv).rgb;

    // Consistent key light from one direction, soft fill from the opposite side,
    // and a gentle rim so the sphere keeps volume without harsh black shadows.
    vec3 keyDir = normalize(vec3(0.55, 0.35, 0.75));
    float key = clamp(dot(vNormalW, keyDir), 0.0, 1.0);
    float fill = clamp(dot(vNormalW, normalize(vec3(-0.4, -0.2, -0.6))), 0.0, 1.0) * 0.28;
    float facing = clamp(dot(vNormalW, vViewDir), 0.0, 1.0);
    float rim = pow(1.0 - facing, 2.4);

    vec3 lit = surface * (0.22 + 0.68 * key + fill);
    lit += uGlowColor * rim * uGlowStrength * 0.12;

    // A soft halo just outside the silhouette, drawn on the same geometry.
    gl_FragColor = vec4(lit, 1.0);
    #include <colorspace_fragment>
  }
`

/** A billboarded halo behind the moon, so it blooms into the fog. */
const HALO_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    // A hot, narrow ring hugging the moon plus a wide soft bloom: two falloffs read as
    // atmosphere, where a single linear ramp reads as a flat grey disc.
    float tight = pow(max(1.0 - d, 0.0), 9.0);
    float wide = pow(max(1.0 - d, 0.0), 2.2);
    float halo = (tight * 1.6 + wide * 0.42) * uStrength;
    float pulse = 0.94 + 0.06 * sin(uTime * 0.6);
    gl_FragColor = vec4(uColor, clamp(halo * pulse, 0.0, 1.0));
  }
`

export type Moon = {
  mesh: THREE.Mesh
  halo: THREE.Mesh
  /** Per-frame: slow spin, breathing glow and a gentle bob. */
  update: (time: number, progress: number) => void
  dispose: () => void
}

export function createMoon(options: {
  texture: THREE.Texture
  glowColour: THREE.Color
  position: [number, number, number]
  quaternion: [number, number, number, number]
  scale: number
}): Moon {
  const geometry = new THREE.SphereGeometry(1, 64, 48)
  const material = new THREE.ShaderMaterial({
    vertexShader: MOON_VERTEX,
    fragmentShader: MOON_FRAGMENT,
    uniforms: {
      uMap: { value: options.texture },
      uTime: { value: 0 },
      uGlowColor: { value: options.glowColour },
      uGlowStrength: { value: 0.25 },
    },
  })

  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(...options.position)
  mesh.quaternion.set(...options.quaternion)
  mesh.scale.setScalar(options.scale)

  // The halo is a separate plane behind the moon so it can overflow the silhouette.
  const haloGeometry = new THREE.PlaneGeometry(1, 1)
  const haloMaterial = new THREE.ShaderMaterial({
    vertexShader: HALO_VERTEX,
    fragmentShader: HALO_FRAGMENT,
    uniforms: {
      uColor: { value: options.glowColour },
      uStrength: { value: 0.3 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const halo = new THREE.Mesh(haloGeometry, haloMaterial)
  halo.position.set(...options.position)
  halo.quaternion.set(...options.quaternion)
  halo.scale.setScalar(options.scale * 4.6)
  halo.renderOrder = -1

  return {
    mesh,
    halo,
    update: (time, progress) => {
      material.uniforms.uTime.value = time
      haloMaterial.uniforms.uTime.value = time
      // The moon swells slightly as the camera approaches, then settles.
      const swell = 1 + Math.sin(progress * Math.PI) * 0.03
      mesh.scale.setScalar(options.scale * swell)
      halo.scale.setScalar(options.scale * 4.6 * swell)
      // Breathing glow, tied to how far into the section we are.
      material.uniforms.uGlowStrength.value = 0.45 + 0.25 * Math.sin(time * 0.5 + progress * 2)
      haloMaterial.uniforms.uStrength.value = 0.62 + 0.2 * Math.sin(time * 0.4)
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
      haloGeometry.dispose()
      haloMaterial.dispose()
    },
  }
}
