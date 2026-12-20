/**
 * Realistic water surface for sections 3 & 4.
 *
 * Features:
 *  - Layered FBM wave height (large swells + medium + fine ripples)
 *  - Fresnel sky reflections with horizon haze and cloud detail
 *  - Subtle refraction
 *  - Soft caustics
 *  - Pointer-driven ripples with damped decay (canvas ripple texture)
 *  - Specular sun highlight + sparkly glints along wave normals
 *  - Shallow-to-deep colour gradient and foam on wave crests
 *  - Distance fade of fine detail (avoids shimmering)
 *  - Low-power mobile fallback (fewer FBM octaves)
 *  - Upper-left area kept dark/low-contrast for readable headlines
 *
 * Tunable values are exposed as uniforms near the top of the fragment shader
 * and as constants in the JS section (wave scales, ripple decay, etc.).
 */

import * as THREE from 'three'

const RIPPLE_SIZE = 256
const MAX_RIPPLE_AGE = 1.5 // seconds a pointer ripple lives

export type WaterSurface = {
  mesh: THREE.Mesh
  update: (time: number, progress: number, pointerX: number, pointerY: number) => void
  dispose: () => void
}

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

  // --- Ripple texture (canvas-based height field, decays each frame) ---
  const rippleCanvas = document.createElement('canvas')
  rippleCanvas.width = RIPPLE_SIZE
  rippleCanvas.height = RIPPLE_SIZE
  const rippleCtx = rippleCanvas.getContext('2d')!
  rippleCtx.clearRect(0, 0, RIPPLE_SIZE, RIPPLE_SIZE)

  const rippleTex = new THREE.CanvasTexture(rippleCanvas)
  rippleTex.colorSpace = THREE.SRGBColorSpace
  rippleTex.wrapS = THREE.RepeatWrapping
  rippleTex.wrapT = THREE.RepeatWrapping

  // Ripple impulse state.
  type Ripple = { x: number; y: number; born: number; strength: number }
  const ripples: Ripple[] = []
  let lastRippleTime = 0
  let lastRippleX = -9999
  let lastRippleY = -9999

  const onPointerMove = (e: PointerEvent) => {
    const now = performance.now() / 1000
    const x = (e.clientX / window.innerWidth) * RIPPLE_SIZE
    const y = (1 - e.clientY / window.innerHeight) * RIPPLE_SIZE
    // Throttle: avoid a ripple on every pixel of movement (looks noisy).
    if (now - lastRippleTime < 0.09) return
    const dx = x - lastRippleX; const dy = y - lastRippleY
    if (dx*dx + dy*dy < 14*14) return
    lastRippleTime = now
    lastRippleX = x; lastRippleY = y
    ripples.push({ x, y, born: now, strength: 0.6 })
    if (ripples.length > 12) ripples.shift()
  }
  window.addEventListener('pointermove', onPointerMove)

  // --- Vertex shader: layered swells for real geometry ---
  const vertexShader = /* glsl */ `
    uniform float uTime;
    varying vec3 vWorld;
    varying vec2 vUv;
    varying vec3 vNormal;
    void main() {
      vUv = uv;
      vec3 pos = position;
      // Large swells + a couple of crossing waves to break regularity.
      float w1 = sin(pos.x * 0.16 + uTime * 0.6) * 0.55;
      float w2 = sin(pos.z * 0.13 + uTime * 0.45) * 0.45;
      float w3 = sin((pos.x * 0.09 + pos.z * 0.11) + uTime * 0.3) * 0.7;
      float w4 = sin(pos.x * 0.35 - pos.z * 0.28 + uTime * 1.0) * 0.18;
      pos.y += w1 + w2 + w3 + w4;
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
    uniform vec3 uShallow;
    uniform vec3 uSurface;
    uniform vec3 uSheen;
    uniform vec3 uSkyHorizon;
    uniform vec3 uSkyZenith;
    uniform vec3 uSunDir;
    uniform float uProgress;
    uniform sampler2D uRipple;
    uniform float uRippleStrength;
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

    // Layered wave height: large swells + medium + fine ripples (fine fades with distance).
    float heightField(vec2 xz, float distToCam) {
      float large = (fbm(xz * 0.025 + vec2(uTime*0.03,  uTime*0.02),  ${octaves})     - 0.5) * 0.6;
      float med   = (fbm(xz * 0.09  + vec2(-uTime*0.05, uTime*0.04), ${octaves - 1}) - 0.5) * 0.3;
      float fineFade = 1.0 - smoothstep(40.0, 160.0, distToCam);
      float fine  = (fbm(xz * 0.35  + vec2(uTime*0.08, -uTime*0.06), ${Math.max(octaves - 2, 2)}) - 0.5) * 0.15 * fineFade;
      return large + med + fine;
    }

    void main() {
      float distToCam = length(cameraPosition - vWorld);

      // Pointer ripple height.
      vec2 rippleUV = vWorld.xz * 0.05 + 0.5;
      float rippleH = texture2D(uRipple, rippleUV).r * uRippleStrength;
      // Ripple normal perturbation.
      float rL = texture2D(uRipple, rippleUV + vec2(-0.01, 0.0)).r;
      float rR = texture2D(uRipple, rippleUV + vec2( 0.01, 0.0)).r;
      float rD = texture2D(uRipple, rippleUV + vec2(0.0, -0.01)).r;
      float rU = texture2D(uRipple, rippleUV + vec2(0.0,  0.01)).r;
      vec3 rippleN = normalize(vec3(rL - rR, 0.6, rD - rU));

      // Wave height + normal from derivatives.
      float eps = 0.15;
      float h  = heightField(vWorld.xz, distToCam) + rippleH;
      float hx = heightField(vWorld.xz + vec2(eps, 0.0), distToCam) + texture2D(uRipple, (vWorld.xz + vec2(eps,0.0))*0.05 + 0.5).r * uRippleStrength;
      float hz = heightField(vWorld.xz + vec2(0.0, eps), distToCam) + texture2D(uRipple, (vWorld.xz + vec2(0.0,eps))*0.05 + 0.5).r * uRippleStrength;
      vec3 normal = normalize(vec3((h - hx) / eps, 1.0, (h - hz) / eps));
      normal = normalize(normal + (rippleN - vec3(0.0,1.0,0.0)) * 0.35);

      vec3 viewDir = normalize(cameraPosition - vWorld);

      // Fresnel term.
      float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.6);
      fresnel = clamp(fresnel, 0.0, 1.0);

      // Shallow-to-deep colour based on distance from lake centre.
      float radial = clamp(length(vWorld.xz) / 160.0, 0.0, 1.0);
      vec3 deepCol = uDeep;
      vec3 colour = mix(uShallow, deepCol, radial);

      // Wave-height based surface tint.
      float waveTint = clamp((h + 0.6) * 0.5, 0.0, 1.0);
      colour = mix(colour, uSurface, waveTint * 0.35);

      // Fresnel sky reflection with cloud detail + horizon haze.
      vec3 reflDir = reflect(-viewDir, normal);
      float skyT = clamp(reflDir.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 skyReflect = mix(uSkyHorizon, uSkyZenith, pow(skyT, 0.6));
      // Cloud-ish detail in the reflection.
      float cloud = fbm(reflDir.xz * 1.4 + vec2(uTime*0.006, uTime*0.004), 4);
      skyReflect = mix(skyReflect, vec3(1.0), clamp((cloud - 0.45) * 1.6, 0.0, 0.6));
      // Horizon haze: blend toward a hazy colour near the horizon.
      float horizonHaze = smoothstep(0.0, 0.35, 1.0 - abs(reflDir.y));
      vec3 hazeCol = mix(uSkyHorizon, uSheen * 0.6, 0.5);
      skyReflect = mix(skyReflect, hazeCol, horizonHaze * 0.5);
      colour = mix(colour, skyReflect, fresnel * 0.7);

      // Subtle refraction: nudge colour by normal.
      vec2 refractUV = vUv + normal.xz * 0.02;
      colour += texture2D(uRipple, refractUV).rgb * 0.03;

      // Soft caustics.
      float caustic = sin(vWorld.x * 0.5 + uTime * 0.5) * sin(vWorld.z * 0.4 - uTime * 0.3) * 0.5 + 0.5;
      colour += vec3(0.03, 0.06, 0.08) * caustic * 0.25;

      // Specular sun highlight (soft) + sparkly glints.
      vec3 sunDir = normalize(uSunDir);
      float spec = pow(max(dot(reflect(-sunDir, normal), viewDir), 0.0), 48.0);
      colour += uSheen * spec * 0.35;
      // Glints: high-frequency sparkle modulated by a noise mask.
      float glintNoise = fbm(vWorld.xz * 1.8 + normal.xz * 4.0 + uTime * 0.2, 3);
      float glint = pow(max(dot(normalize(normal + vec3(0.0,0.4,0.0)), normalize(sunDir + viewDir)), 0.0), 96.0);
      glint *= smoothstep(0.55, 0.85, glintNoise);
      colour += uSheen * glint * 0.45;

      // Foam on wave crests.
      float crest = smoothstep(0.35, 0.55, h);
      float foam = crest * 0.25;
      colour += uSheen * foam;

      // Fog: distance-based atmospheric haze.
      float fogFactor = smoothstep(60.0, 200.0, distToCam);
      vec3 fogColour = mix(uSheen * 0.35, uDeep * 0.7, 0.5);
      colour = mix(colour, fogColour, fogFactor * 0.6);

      // Upper-left darkening for readable headlines.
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
      uShallow: { value: new THREE.Color(0x0a2a4a) },
      uSurface: { value: new THREE.Color(0x1a4a7a) },
      uSheen: { value: new THREE.Color(0xc8cad0) },
      uSkyHorizon: { value: new THREE.Color(0xc9a87a) },
      uSkyZenith: { value: new THREE.Color(0x2c4b6e) },
      uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() },
      uProgress: { value: 0 },
      uRipple: { value: rippleTex },
      uRippleStrength: { value: 0.35 },
    },
    side: THREE.DoubleSide,
  })

  const geometry = new THREE.PlaneGeometry(W, H, 64, 64)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.rotation.x = -Math.PI / 2

  // --- Update ---
  const update = (time: number, progress: number, _pointerX: number, _pointerY: number) => {
    material.uniforms.uTime.value = time
    material.uniforms.uProgress.value = progress

    // Rebuild ripple height field from impulses with decay.
    const now = performance.now() / 1000
    // Remove dead ripples.
    for (let i = ripples.length - 1; i >= 0; i--) {
      if (now - ripples[i].born > MAX_RIPPLE_AGE) ripples.splice(i, 1)
    }
    // Clear canvas.
    rippleCtx.clearRect(0, 0, RIPPLE_SIZE, RIPPLE_SIZE)
    // Draw each ripple as an expanding ring height field.
    for (const r of ripples) {
      const age = now - r.born
      const decay = Math.max(0, 1 - age / MAX_RIPPLE_AGE)
      const radius = 6 + age * 28
      const grad = rippleCtx.createRadialGradient(r.x, r.y, 0, r.x, r.y, radius)
      grad.addColorStop(0, `rgba(255,255,255,${0.9 * decay * r.strength})`)
      grad.addColorStop(0.4, `rgba(180,200,255,${0.5 * decay * r.strength})`)
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      rippleCtx.fillStyle = grad
      rippleCtx.beginPath()
      rippleCtx.arc(r.x, r.y, radius, 0, Math.PI * 2)
      rippleCtx.fill()
    }
    rippleTex.needsUpdate = true
  }

  const dispose = () => {
    window.removeEventListener('pointermove', onPointerMove)
    geometry.dispose()
    material.dispose()
    rippleTex.dispose()
  }

  return { mesh, update, dispose }
}
