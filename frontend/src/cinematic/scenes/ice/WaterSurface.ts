/**
 * Non-interactive pool water for Section 3.
 *
 * Driven only by uTime (and uProgress for the melt). No pointer input.
 * Procedural: layered waves, Fresnel reflection, refraction, depth tint,
 * caustics, glints, and scripted expanding drop rings.
 */

import * as THREE from 'three'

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

  const octaves = lowPower ? 3 : 5

  // --- Vertex shader: gentle wave displacement ---
  const vertexShader = /* glsl */ `
    uniform float uTime;
    varying vec3 vWorld;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 pos = position;
      float w = sin(pos.x * 0.2 + uTime * 0.7) * 0.6
              + sin(pos.z * 0.17 + uTime * 0.5) * 0.5
              + sin((pos.x + pos.z) * 0.12 + uTime * 0.3) * 0.7;
      pos.y += w;
      vec4 world = modelMatrix * vec4(pos, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `

  // --- Fragment shader ---
  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform vec3 uShallow;
    uniform vec3 uDeep;
    uniform vec3 uWaterTint;
    uniform vec3 uSkyHorizon;
    uniform vec3 uSkyZenith;
    uniform vec3 uSunDir;
    uniform float uProgress;
    varying vec3 vWorld;
    varying vec2 vUv;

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

    // Wave height used for normals.
    float waveHeight(vec2 p) {
      float h = 0.0;
      h += (fbm(p * 0.18 + vec2(uTime*0.06, uTime*0.04), ${octaves}) - 0.5) * 0.5;
      h += (fbm(p * 0.45 + vec2(-uTime*0.1, uTime*0.08), ${Math.max(octaves-1,2)}) - 0.5) * 0.2;
      // scripted expanding drop rings (4 drops on a timer)
      for (int i = 0; i < 4; i++) {
        float fi = float(i);
        vec2 dropPos = vec2(
          hash(vec2(fi, 1.0)) * 6.0 - 3.0,
          hash(vec2(fi, 2.0)) * 6.0 - 3.0
        );
        float cycle = fract(uTime * 0.25 + fi * 0.25);
        float d = length(p - dropPos);
        float ring = sin(d * 6.0 - cycle * 18.0) * exp(-d * 0.6) * exp(-cycle * 2.5);
        h += ring * 0.18;
      }
      return h;
    }

    // Caustic pattern.
    float caustic(vec2 uv, float t) {
      float c = 0.0;
      c += sin(uv.x * 3.0 + t) * sin(uv.y * 2.7 - t * 0.9);
      c += sin(uv.x * 5.1 - t * 0.7) * sin(uv.y * 4.3 + t * 1.1);
      c = c * 0.5 + 0.5;
      return smoothstep(0.3, 0.9, c);
    }

    // Tiled floor pattern.
    vec3 tileColor(vec2 uv) {
      // Smooth gradient floor, no checkerboard.
      float radial = clamp(length(uv - 0.5) * 1.6, 0.0, 1.0);
      vec3 center = vec3(0.18, 0.42, 0.50);
      vec3 edge = vec3(0.06, 0.20, 0.28);
      return mix(center, edge, radial);
    }

    void main() {
      float distToCam = length(cameraPosition - vWorld);

      // Normals from wave height derivatives.
      float eps = 0.12;
      float h  = waveHeight(vWorld.xz);
      float hx = waveHeight(vWorld.xz + vec2(eps, 0.0));
      float hz = waveHeight(vWorld.xz + vec2(0.0, eps));
      vec3 normal = normalize(vec3((h - hx) / eps, 1.0, (h - hz) / eps));

      vec3 viewDir = normalize(cameraPosition - vWorld);

      // Fresnel (Schlick).
      float cosTheta = clamp(dot(normal, viewDir), 0.0, 1.0);
      float fresnel = 0.04 + 0.96 * pow(1.0 - cosTheta, 5.0);

      // Refraction UV offset by normal.
      vec2 refractUV = vUv + normal.xz * 0.06;
      vec3 floorCol = tileColor(refractUV);

      // Caustics, offset by normal.
      vec2 causticUV = vUv * 6.0 + normal.xz * 0.5;
      float c = caustic(causticUV, uTime * 0.6);
      floorCol *= 1.0 + c * 0.7;

      // Depth tint (Beer-Lambert-ish).
      float radial = clamp(length(vWorld.xz) / 120.0, 0.0, 1.0);
      float depth = 0.3 + 0.7 * radial;
      vec3 waterAbsorb = mix(uShallow, uDeep, depth);
      vec3 refracted = mix(floorCol, waterAbsorb, 0.45);

      // Sky reflection.
      vec3 reflDir = reflect(-viewDir, normal);
      float skyT = clamp(reflDir.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 skyReflect = mix(uSkyHorizon, uSkyZenith, pow(skyT, 0.6));

      // Mix reflection and refraction.
      vec3 colour = mix(refracted, skyReflect, fresnel);

      // Surface glints.
      vec3 sunDir = normalize(uSunDir);
      float spec = pow(max(dot(reflect(-sunDir, normal), viewDir), 0.0), 80.0);
      colour += vec3(0.90, 0.81, 0.72) * spec * 0.6;
      // Extra glint sparkle.
      float glint = pow(max(dot(normal, normalize(sunDir + viewDir)), 0.0), 120.0);
      colour += vec3(0.90, 0.81, 0.72) * glint * 0.3;

      // Fog.
      float fogFactor = smoothstep(60.0, 200.0, distToCam);
      colour = mix(colour, uSkyZenith * 0.5, fogFactor * 0.4);

      // Upper-left darkening for readable headlines.
      float upperLeft = smoothstep(0.35, 0.0, vUv.x) * smoothstep(0.35, 0.0, 1.0 - vUv.y);
      colour *= 1.0 - upperLeft * 0.45;

      // Crest foam / frost (chalky mist-white).
      float crest = smoothstep(0.15, 0.35, h);
      colour = mix(colour, vec3(0.847, 0.839, 0.835), crest * 0.35);

      // Melt as section ends.
      colour = mix(colour, vec3(0.7), clamp(uProgress * 0.15, 0.0, 0.15));

      gl_FragColor = vec4(colour, 1.0);
      #include <colorspace_fragment>
    }
  `

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(0x9ba0a8) },
      uDeep: { value: new THREE.Color(0x6e747d) },
      uWaterTint: { value: new THREE.Color(0x1a6a7a) },
      uSkyHorizon: { value: new THREE.Color(0xc8d6dc) },
      uSkyZenith: { value: new THREE.Color(0x6e747d) },
      uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() },
      uProgress: { value: 0 },
    },
    side: THREE.DoubleSide,
  })

  const geometry = new THREE.PlaneGeometry(W, H, 64, 64)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.rotation.x = -Math.PI / 2

  const update = (time: number, progress: number, _pointerX: number, _pointerY: number) => {
    material.uniforms.uTime.value = time
    material.uniforms.uProgress.value = progress
  }

  const dispose = () => {
    geometry.dispose()
    material.dispose()
  }

  return { mesh, update, dispose }
}
