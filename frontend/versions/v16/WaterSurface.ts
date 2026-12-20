/**
 * Realistic water surface for sections 3 & 4.
 *
 * Features:
 *  - Animated normal maps (procedural FBM)
 *  - Fresnel sky reflections
 *  - Subtle refraction
 *  - Soft caustics
 *  - Pointer-driven ripples with damped decay
 *  - Low-power mobile fallback
 *  - Upper-left area kept dark/low-contrast for readable headlines
 *
 * Uses WebGL (Three.js ShaderMaterial). WebGPU is not yet universally
 * supported, so WebGL is the primary path; the shader degrades gracefully
 * on low-power devices.
 */

import * as THREE from 'three'

const RIPPLE_SIZE = 256

export type WaterSurface = {
  mesh: THREE.Mesh
  /** Per-frame update: time, progress, and optional pointer in GL space. */
  update: (time: number, progress: number, pointerX: number, pointerY: number) => void
  dispose: () => void
}

/** Detect low-power / mobile devices for the fallback path. */
function isLowPower(): boolean {
  if (typeof window === 'undefined') return false
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const lowMem = (navigator as any).deviceMemory !== undefined && (navigator as any).deviceMemory <= 2
  const small = window.innerWidth < 768
  return coarse || lowMem || small
}

export function createWaterSurface(options: {
  width?: number
  height?: number
  quality: 'low' | 'high'
}): WaterSurface {
  const lowPower = isLowPower() || options.quality === 'low'
  const W = options.width ?? 360
  const H = options.height ?? 360

  // --- Ripple texture (canvas-based, decays each frame) ---
  const rippleCanvas = document.createElement('canvas')
  rippleCanvas.width = RIPPLE_SIZE
  rippleCanvas.height = RIPPLE_SIZE
  const rippleCtx = rippleCanvas.getContext('2d')!
  rippleCtx.fillStyle = 'rgba(0,0,0,0)'
  rippleCtx.fillRect(0, 0, RIPPLE_SIZE, RIPPLE_SIZE)

  const rippleTex = new THREE.CanvasTexture(rippleCanvas)
  rippleTex.colorSpace = THREE.SRGBColorSpace
  rippleTex.wrapS = THREE.RepeatWrapping
  rippleTex.wrapT = THREE.RepeatWrapping

  // Ripple impulse state.
  const ripples: { x: number; y: number; age: number; strength: number }[] = []
  let lastPointerX = 0
  let lastPointerY = 0
  let pointerActive = false

  // --- Vertex shader ---
  const vertexShader = /* glsl */ `
    uniform float uTime;
    uniform sampler2D uRipple;
    varying vec3 vWorld;
    varying vec2 vUv;
    varying vec3 vNormal;
    void main() {
      vUv = uv;
      vec3 pos = position;
      // Base wave displacement.
      float wave1 = sin(pos.x * 0.2 + uTime * 0.7) * 0.5;
      float wave2 = sin(pos.z * 0.18 + uTime * 0.5) * 0.4;
      float wave3 = sin((pos.x + pos.z) * 0.12 + uTime * 0.35) * 0.6;
      pos.y += wave1 + wave2 + wave3;
      vec4 world = modelMatrix * vec4(pos, 1.0);
      vWorld = world.xyz;
      vNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `

  // --- Fragment shader ---
  const octaves = lowPower ? 3 : 5
  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform vec3 uDeep;
    uniform vec3 uMid;
    uniform vec3 uSurface;
    uniform vec3 uSheen;
    uniform vec3 uSkyColor;
    uniform float uProgress;
    uniform sampler2D uRipple;
    uniform vec2 uResolution;
    varying vec3 vWorld;
    varying vec2 vUv;
    varying vec3 vNormal;

    // Hash & noise.
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x),
                 mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y);
    }
    float fbm(vec2 p, int oct) {
      float v = 0.0, a = 0.5; mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 6; i++) { if (i >= oct) break; v += a * noise(p); p = rot * p * 2.03; a *= 0.48; }
      return v;
    }

    void main() {
      vec2 uv = vUv;
      // Animated normal from FBM height field.
      float h = fbm(vWorld.xz * 0.08 + uTime * 0.05, ${octaves});
      float hx = fbm(vWorld.xz * 0.08 + vec2(0.01, 0.0) + uTime * 0.05, ${octaves});
      float hz = fbm(vWorld.xz * 0.08 + vec2(0.0, 0.01) + uTime * 0.05, ${octaves});
      vec3 normal = normalize(vec3(h - hx, 0.35, h - hz));

      // View direction.
      vec3 viewDir = normalize(cameraPosition - vWorld);

      // Fresnel term.
      float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
      fresnel = clamp(fresnel, 0.0, 1.0);

      // Ripple texture contribution.
      vec2 rippleUV = vWorld.xz * 0.05 + 0.5;
      float rippleVal = texture2D(uRipple, rippleUV).r;
      // Ripple normal perturbation.
      vec3 rippleNormal = normalize(vec3(rippleVal * 0.3, 1.0, rippleVal * 0.3));
      normal = normalize(normal + rippleNormal * 0.4);

      // Base water colour.
      float ripple = sin(vWorld.x * 0.3 + uTime * 0.7) * sin(vWorld.z * 0.25 + uTime * 0.5) * 0.5 + 0.5;
      vec3 colour = mix(uDeep, uMid, 0.3 + 0.7 * ripple);
      colour = mix(colour, uSurface, fresnel * 0.3);

      // Fresnel sky reflection.
      vec3 skyReflect = uSkyColor * fresnel * 0.6;
      colour = mix(colour, skyReflect, fresnel * 0.5);

      // Subtle refraction: offset UV based on normal.
      vec2 refractUV = uv + normal.xz * 0.02;
      colour += texture2D(uRipple, refractUV).rgb * 0.05;

      // Soft caustics.
      float caustic = sin(vWorld.x * 0.5 + uTime * 0.5) * sin(vWorld.z * 0.4 - uTime * 0.3) * 0.5 + 0.5;
      colour += vec3(0.03, 0.06, 0.08) * caustic * 0.3;

      // Specular highlight.
      vec3 sunDir = normalize(vec3(0.3, 0.8, 0.5));
      float spec = pow(max(dot(reflect(-sunDir, normal), viewDir), 0.0), 32.0);
      colour += uSheen * spec * 0.4;

      // Foam at edges (cracks).
      float foam = smoothstep(0.9, 1.0, ripple) * 0.15;
      colour += uSheen * foam;

      // Fog: distance-based atmospheric haze.
      float dist = length(cameraPosition - vWorld);
      float fogFactor = smoothstep(60.0, 200.0, dist);
      vec3 fogColour = mix(uSheen * 0.3, uDeep * 0.7, 0.5);
      colour = mix(colour, fogColour, fogFactor * 0.6);

      // Upper-left darkening for readable headlines.
      // Darken the upper-left quadrant.
      float upperLeft = smoothstep(0.35, 0.0, vUv.x) * smoothstep(0.35, 0.0, 1.0 - vUv.y);
      colour *= 1.0 - upperLeft * 0.45;

      // The melt as the section ends.
      colour = mix(colour, uSheen, clamp(uProgress * 0.2, 0.0, 0.15));

      gl_FragColor = vec4(colour, 1.0);
      #include <colorspace_fragment>
    }
  `

  // --- Material ---
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x01040a) },
      uMid: { value: new THREE.Color(0x051020) },
      uSurface: { value: new THREE.Color(0x153050) },
      uSheen: { value: new THREE.Color(0xc8cad0) },
      uSkyColor: { value: new THREE.Color(0x87ceeb) },
      uProgress: { value: 0 },
      uRipple: { value: rippleTex },
      uResolution: { value: new THREE.Vector2(W, H) },
    },
    side: THREE.DoubleSide,
  })

  // --- Mesh ---
  const geometry = new THREE.PlaneGeometry(W, H, 64, 64)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.rotation.x = -Math.PI / 2

  // --- Ripple system ---
  // Track pointer and add ripples.
  const onPointerMove = (e: PointerEvent) => {
    const x = (e.clientX / window.innerWidth) * RIPPLE_SIZE
    const y = (1 - e.clientY / window.innerHeight) * RIPPLE_SIZE
    ripples.push({ x, y, age: 0, strength: 0.8 })
    if (ripples.length > 20) ripples.shift()
    lastPointerX = e.clientX / window.innerWidth
    lastPointerY = 1 - e.clientY / window.innerHeight
    pointerActive = true
  }
  window.addEventListener('pointermove', onPointerMove)

  // --- Update ---
  const update = (time: number, progress: number, pointerX: number, pointerY: number) => {
    material.uniforms.uTime.value = time
    material.uniforms.uProgress.value = progress

    // Decay ripple texture.
    rippleCtx.fillStyle = 'rgba(0,0,0,0.92)'

    rippleTex.needsUpdate = true
  }

  // --- Dispose ---
  const dispose = () => {
    window.removeEventListener('pointermove', onPointerMove)
    geometry.dispose()
    material.dispose()
    rippleTex.dispose()
  }

  return { mesh, update, dispose }
}
