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

  // Multi-layer FBM for realistic clouds.
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y);
  }
  float fbm(vec2 p, int oct) {
    float v=0.0, a=0.5; mat2 rot=mat2(0.8,0.6,-0.6,0.8);
    for (int i=0;i<6;i++){ if(i>=oct) break; v+=a*noise(p); p=rot*p*2.03; a*=0.48; }
    return v;
  }
  float clouds(vec3 dir, float time) {
    vec2 base = dir.xy * 1.6 + vec2(time*0.006, time*0.004);
    // Large cloud masses.
    float l1 = fbm(base*0.9, 6);
    // Medium detail for cloud edges.
    float l2 = fbm(base*2.1+vec2(3.7,8.1), 4);
    // Fine detail for texture.
    float l3 = fbm(base*4.3+vec2(7.3,2.9), 3);
    // Erosion: subtract fine noise to create fluffy edges.
    float erosion = fbm(base*5.5+vec2(1.1,4.4), 3) * 0.35;
    float n = (l1*0.55 + l2*0.3 + l3*0.15) - erosion*0.4;
    // Height fade: more clouds near horizon.
    float hf = smoothstep(-0.2, 0.5, dir.y);
    // Shape into puffs.
    float c = smoothstep(0.32, 0.58, n) * hf;
    // Cirrus wisps at high altitude.
    float cirrus = smoothstep(0.50, 0.72, fbm(base*7.0+vec2(time*0.015,0.0), 3));
    cirrus *= smoothstep(0.35, 0.85, dir.y);
    c = max(c, cirrus*0.35);
    // Sun lighting influence: brighter where facing sun direction.
    vec3 sunDir = normalize(vec3(0.3, 0.6, 0.5));
    float sunDot = clamp(dot(normalize(dir), sunDir), 0.0, 1.0);
    c *= 0.85 + 0.15 * sunDot;
    return clamp(c, 0.0, 1.0);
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

    // Clouds: darken base, blend white/grey clouds on top.
    float cld = clouds(normalize(vDir), uTime);
    // Cloud shadow: darken the sky where clouds are thick.
    float shadow = smoothstep(0.5, 0.8, cld) * 0.25;
    colour *= (0.78 - shadow);
    float shade = clamp(normalize(vDir).y * 0.5 + 0.5, 0.0, 1.0);
    vec3 cloudColour = mix(vec3(0.72, 0.74, 0.78), vec3(1.0, 1.0, 1.0), shade);
    colour = mix(colour, cloudColour, clamp(cld * 1.6, 0.0, 0.98));

    colour *= 0.92 + 0.08 * sin(uTime * 0.05 + vDir.x);
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`

const LAKE_VERTEX = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 pos = position;
    // Wave displacement for realistic water surface.
    float wave1 = sin(pos.x * 0.2 + uTime * 0.7) * 0.6;
    float wave2 = sin(pos.z * 0.18 + uTime * 0.5) * 0.5;
    float wave3 = sin((pos.x + pos.z) * 0.12 + uTime * 0.35) * 0.7;
    float wave4 = sin(pos.x * 0.5 - pos.z * 0.3 + uTime * 1.1) * 0.25;
    pos.y += wave1 + wave2 + wave3 + wave4;
    vec4 world = modelMatrix * vec4(pos, 1.0);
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

    // Deep, realistic water colour with more vibrant blues.
    vec3 deepColour = vec3(0.01, 0.04, 0.1);
    vec3 midColour = vec3(0.05, 0.15, 0.3);
    vec3 surfaceColour = vec3(0.15, 0.35, 0.55);
    vec3 colour = mix(deepColour, midColour, 0.3 + 0.7 * ripple);
    colour = mix(colour, surfaceColour, spec * 0.5);
    // Fine grain over the base colour.
    colour *= 0.94 + noise(vWorld.xz * 2.6) * 0.12;
    // Foam at crack edges for realism.
    colour += uSheen * cracks * 0.15;
    // Specular highlight for water reflection - stronger.
    colour += uSheen * (spec * 0.7 + glint * 0.5);
    // Subsurface scattering: brighter blue-green where ripple peaks.
    colour += vec3(0.02, 0.08, 0.12) * ripple * 0.4;
    // Caustic-like light patterns on water surface.
    float caustic = sin(vWorld.x * 0.5 + uTime * 0.5) * sin(vWorld.z * 0.4 - uTime * 0.3) * 0.5 + 0.5;
    colour += vec3(0.03, 0.06, 0.08) * caustic * 0.3;
    // Sky reflection: brighter where view angle is shallow.
    float viewAngle = clamp(dot(viewDir, vec3(0.0, 1.0, 0.0)), 0.0, 1.0);
    colour = mix(colour, vec3(0.3, 0.45, 0.6), (1.0 - viewAngle) * 0.2);

    // Fade the far edge into the sky so the lake has no visible boundary.
    float far = smoothstep(0.2, 0.9, length(vUv - 0.5) * 2.0);
    colour = mix(colour, uSheen * 0.34, far * 0.45);

    // Fog: distance-based atmospheric haze for realistic water.
    float dist = length(cameraPosition - vWorld);
    float fogFactor = smoothstep(80.0, 220.0, dist);
    vec3 fogColour = mix(uSheen * 0.4, uDeep * 0.6, 0.5);
    colour = mix(colour, fogColour, fogFactor * 0.7);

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

  // Realistic cloud layer: actual 3D cloud planes above the lake.
  const cloudCanvas = document.createElement('canvas')
  cloudCanvas.width = 512
  cloudCanvas.height = 512
  const cctx = cloudCanvas.getContext('2d')!
  cctx.clearRect(0, 0, 512, 512)
  // Draw several soft cloud blobs.
  for (let i = 0; i < 24; i++) {
    const x = Math.random() * 512
    const y = Math.random() * 512
    const r = 30 + Math.random() * 80
    const grad = cctx.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, 'rgba(255,255,255,0.7)')
    grad.addColorStop(0.4, 'rgba(255,255,255,0.35)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    cctx.fillStyle = grad
    cctx.beginPath()
    cctx.arc(x, y, r, 0, Math.PI * 2)
    cctx.fill()
  }
  const cloudTex = new THREE.CanvasTexture(cloudCanvas)
  cloudTex.colorSpace = THREE.SRGBColorSpace

  const cloudsGroup = new THREE.Group()
  const cloudMeshes: THREE.Mesh[] = []
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.6 + Math.random() * 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const w = 60 + Math.random() * 60
    const h = 30 + Math.random() * 25
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
    mesh.position.set(
      (Math.random() - 0.5) * 200,
      15 + Math.random() * 25,
      (Math.random() - 0.5) * 200
    )
    mesh.rotation.x = -Math.PI / 2 + (Math.random() - 0.5) * 0.15
    mesh.rotation.z = (Math.random() - 0.5) * 0.3
    cloudsGroup.add(mesh)
    cloudMeshes.push(mesh)
  }
  group.add(cloudsGroup)

  // Single glowing paper that appears at the end of section 4.
  const glowPaperCanvas = document.createElement('canvas')
  glowPaperCanvas.width = 256
  glowPaperCanvas.height = 256
  const gctx = glowPaperCanvas.getContext('2d')!
  gctx.fillStyle = 'rgba(255,255,255,0.9)'
  gctx.fillRect(20, 20, 216, 216)
  gctx.strokeStyle = 'rgba(200,200,200,0.5)'
  gctx.lineWidth = 2
  for (let i = 0; i < 8; i++) {
    gctx.beginPath()
    gctx.moveTo(30, 40 + i * 25)
    gctx.lineTo(226, 40 + i * 25)
    gctx.stroke()
  }
  const glowPaperTex = new THREE.CanvasTexture(glowPaperCanvas)
  glowPaperTex.colorSpace = THREE.SRGBColorSpace
  const glowPaperMat = new THREE.MeshBasicMaterial({
    map: glowPaperTex,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const glowPaper = new THREE.Mesh(new THREE.PlaneGeometry(3, 4), glowPaperMat)
  glowPaper.position.set(0, 2, -8)
  glowPaper.visible = false
  group.add(glowPaper)

  return {
    group,
    update: (time, progress) => {
      domeMaterial.uniforms.uTime.value = time
      lakeMaterial.uniforms.uTime.value = time
      lakeMaterial.uniforms.uProgress.value = progress
      // Drift clouds slowly.
      cloudsGroup.children.forEach((c, i) => {
        c.position.x += Math.sin(time * 0.02 + i * 1.3) * 0.015
        c.position.z += Math.cos(time * 0.015 + i * 0.9) * 0.012
      })
      // Glowing paper at the end: appears and pulses when progress is high.
      if (progress > 0.85) {
        glowPaper.visible = true
        const t = (progress - 0.85) / 0.15
        glowPaperMat.opacity = Math.min(t * 0.9, 0.9)
        glowPaper.position.y = 2 + Math.sin(time * 1.5) * 0.3
        glowPaper.rotation.y = time * 0.3
        // Glow pulse
        const pulse = 0.7 + 0.3 * Math.sin(time * 3.0)
        glowPaper.scale.setScalar(1.0 + pulse * 0.05)
      } else {
        glowPaper.visible = false
        glowPaperMat.opacity = 0.0
      }
      // The sun sinks and dims as the section completes.
      sun.position.y = LAKE_Y + 2.5 - progress * 1.5
      sunMaterial.opacity = 0.95 - progress * 0.35
    },
    dispose: () => {
      domeGeometry.dispose()
      domeMaterial.dispose()
      cloudTex.dispose()
      cloudMeshes.forEach(m => { m.geometry.dispose(); (m.material as THREE.Material).dispose() })
      glowPaperTex.dispose()
      glowPaper.geometry.dispose()
      glowPaperMat.dispose()
      lakeGeometry.dispose()
      lakeMaterial.dispose()
      sunGeometry.dispose()
      sunMaterial.dispose()
    },
  }
}
