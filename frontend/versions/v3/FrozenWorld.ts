/**
 * Section 3's frozen lake, sky dome and low sun.
 *
 * The rig for this section rises from y=41 down to y=−12 while looking upward from
 * y=50 to y=−20, so the camera travels above a lake and settles onto it. Everything
 * here is built around the world origin the rig looks at.
 *
 * - Sky: a large dome with the dawn texture, brightest at the horizon.
 * - Lake: a plane with a refraction-ish ripple and a strong specular streak toward the
 *   sun, which is what makes ice read as ice rather than as a grey floor.
 * - Sun: a small warm-white disc sitting on the horizon line.
 */

import * as THREE from 'three'

const SKY_DOME_RADIUS = 260
const LAKE_Y = -22

const DOME_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const DOME_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform vec3 uHorizon;
  uniform vec3 uZenith;
  varying vec3 vDir;

  // Simple procedural clouds: based on 3D noise applied to a hemisphere.
  float clouds(vec3 dir) {
    // Rotating grid noise for cloud movement
    float n = 0.0;
    vec2 p = dir.xy * 0.5 + vec2(10.0, 10.0);
    vec2 i = floor(p);
    vec2 f = fract(p);
    // Smoothstep-based interpolation
    vec2 a = i * vec2(1.0, 52.0) + vec2(12.9898, 78.233);
    vec2 b = i * vec2(1.0, 52.0) + vec2(23.875, 63.342);
    float t = 0.6 + 0.4 * sin(17.0 * p.y + 13.0);
    n = mix(mix(sin(a.x * a.y), sin(a.x + a.y), f.x),
             mix(sin(b.x * b.y), sin(b.x + b.y), f.x), 0.5);
    n = mix(n, n * 4.0 / 5.0 + 0.25 * sin(7.0 * p.x + 3.0 * p.y), 0.2);
    // Map to cloud opacity (0=clear, 1=cloudy)
    return smoothstep(0.45, 0.85, n);
  }

  void main() {
    // Equirectangular lookup across the dome.
    vec2 uv = vec2(atan(vDir.z, vDir.x) / 6.2832 + 0.5, acos(clamp(vDir.y, -1.0, 1.0)) / 3.1416);
    vec3 sky = texture2D(uMap, uv * vec2(1.0, 0.55)).rgb;

    // Warm the band at the horizon and cool toward the top, so the dome reads as a sky
    // with depth instead of a wrapped photograph.
    float height = clamp(vDir.y, 0.0, 1.0);
    vec3 grade = mix(uHorizon, uZenith, pow(height, 0.7));
    vec3 colour = mix(sky, grade, 0.55) + sky * 0.35;

    // Add clouds: white and semi-transparent, moving slowly over time
    float c = clouds(normalize(vDir));
    vec3 cloudColour = vec3(1.0, 1.0, 1.0) * pow(c, 2.0) * 0.45;
    colour = mix(colour, cloudColour, c);

    colour *= 0.92 + 0.08 * sin(uTime * 0.05 + vDir.x);
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`

const LAKE_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const LAKE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uIce;
  uniform vec3 uDeep;
  uniform vec3 uSheen;
  uniform vec3 uSunDir;
  uniform float uProgress;
  varying vec3 vWorld;
  varying vec2 vUv;

  // A little hash noise, so the ice grain is irregular.
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  // Value noise interpolated between cells. A raw hash at integer cells paints a visible
  // checkerboard when the camera is low and close; smoothing the cells gives grain.
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  void main() {
    // Cracks: sharp ridged lines in two directions, so the lake reads as fractured ice
    // rather than a rippling liquid. A wider threshold makes broad soft waves.
    vec2 p = vWorld.xz * 0.18;
    float crackA = abs(sin(p.x * 3.1 + p.y * 1.7 + noise(p) * 2.0));
    float crackB = abs(sin(p.y * 2.3 - p.x * 1.1 + noise(p + 7.0) * 3.0));
    float cracks = smoothstep(0.965, 1.0, crackA) + smoothstep(0.972, 1.0, crackB) * 0.7;

    // Drifting ripple, so the surface is alive without looking liquid.
    float ripple = sin(p.x * 6.0 + uTime * 0.35) * sin(p.y * 5.0 - uTime * 0.28) * 0.5 + 0.5;

    // Specular streak toward the sun: the single effect that makes ice convincing.
    vec3 viewDir = normalize(cameraPosition - vWorld);
    vec3 sunDir = normalize(uSunDir);
    float spec = pow(max(dot(reflect(-sunDir, vec3(0.0, 1.0, 0.0)), viewDir), 0.0), 28.0);
    float glint = pow(max(dot(normalize(vec3(ripple - 0.5, 1.0, ripple - 0.5)), normalize(sunDir + viewDir)), 0.0), 60.0);

    vec3 colour = mix(uDeep, uIce, 0.35 + 0.65 * ripple);
    // Fine grain over the base colour; this is what stops the lake reading as a flat texture.
    colour *= 0.94 + noise(vWorld.xz * 2.6) * 0.12;
    colour += uSheen * (cracks * 0.3 + spec * 0.45 + glint * 0.3);

    // Fade the far edge into the sky so the lake has no visible boundary.
    float far = smoothstep(0.2, 0.9, length(vUv - 0.5) * 2.0);
    colour = mix(colour, uSheen * 0.34, far * 0.45);

    // The melt as the section ends: the ice brightens toward white.
    colour = mix(colour, uSheen, clamp(uProgress * 0.3, 0.0, 0.22));

    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`

export type FrozenWorld = {
  group: THREE.Group
  update: (time: number, progress: number) => void
  dispose: () => void
}

/** Build the dome, lake and sun. */
export function createFrozenWorld(options: {
  skyTexture: THREE.Texture
  quality: 'low' | 'high'
}): FrozenWorld {
  const group = new THREE.Group()

  const horizon = new THREE.Color(0xc9cbcf)
  const zenith = new THREE.Color(0x2c2b31)
  const ice = new THREE.Color(0x8d9198)
  const deep = new THREE.Color(0x151417)
  const sheen = new THREE.Color(0xc8cad0)

  // Sky dome: the inside of a big sphere.
  const domeGeometry = new THREE.SphereGeometry(SKY_DOME_RADIUS, 48, 32)
  const domeMaterial = new THREE.ShaderMaterial({
    vertexShader: DOME_VERTEX,
    fragmentShader: DOME_FRAGMENT,
    uniforms: {
      uMap: { value: options.skyTexture },
      uTime: { value: 0 },
      uHorizon: { value: horizon },
      uZenith: { value: zenith },
    },
    side: THREE.BackSide,
    depthWrite: false,
  })
  const dome = new THREE.Mesh(domeGeometry, domeMaterial)
  dome.renderOrder = -5
  group.add(dome)

  // Lake: a big plane under the camera path.
  const lakeGeometry = new THREE.PlaneGeometry(360, 360, 1, 1)
  const lakeMaterial = new THREE.ShaderMaterial({
    vertexShader: LAKE_VERTEX,
    fragmentShader: LAKE_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uIce: { value: ice },
      uDeep: { value: deep },
      uSheen: { value: sheen },
      uSunDir: { value: new THREE.Vector3(0.12, -0.05, 1) },
      uProgress: { value: 0 },
    },
  })
  const lake = new THREE.Mesh(lakeGeometry, lakeMaterial)
  lake.rotation.x = -Math.PI / 2
  lake.position.y = LAKE_Y
  group.add(lake)

  // Sun: a small disc low on the horizon, behind the lake.
  const sunGeometry = new THREE.CircleGeometry(3.4, 48)
  const sunMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xf6f4ef),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  })
  const sun = new THREE.Mesh(sunGeometry, sunMaterial)
  sun.position.set(10, LAKE_Y + 2.5, 150)
  group.add(sun)

  return {
    group,
    update: (time, progress) => {
      domeMaterial.uniforms.uTime.value = time
      lakeMaterial.uniforms.uTime.value = time
      lakeMaterial.uniforms.uProgress.value = progress
      // The sun sinks and dims as the section completes.
      sun.position.y = LAKE_Y + 2.5 - progress * 1.5
      sunMaterial.opacity = 0.95 - progress * 0.35
    },
    dispose: () => {
      domeGeometry.dispose()
      domeMaterial.dispose()
      lakeGeometry.dispose()
      lakeMaterial.dispose()
      sunGeometry.dispose()
      sunMaterial.dispose()
    },
  }
}
