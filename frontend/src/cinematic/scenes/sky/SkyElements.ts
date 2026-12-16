/**
 * Section 1's sky disc and snow.
 *
 * Sky disc: a plane above the camera facing down, showing the overcast sky texture
 * with a soft vignette toward the fog colour. Drawn without depth so it always backs
 * the scene.
 *
 * Snow: soft additive points drifting down and wrapping, sized in screen space.
 */

import * as THREE from 'three'

const SKY_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAGMENT = /* glsl */ `
  uniform sampler2D uSky;
  uniform float uTime;
  uniform vec3 uEdge;
  varying vec2 vUv;
  void main() {
    vec2 c = (vUv - 0.5) / 0.13;
    float r = length(c);
    float a = uTime * 0.01;
    vec2 rotated = mat2(cos(a), -sin(a), sin(a), cos(a)) * c;
    vec3 sky = texture2D(uSky, rotated * 0.42 + 0.5).rgb;
    vec3 colour = pow(sky, vec3(1.3)) * 0.8;
    colour = mix(colour, uEdge, smoothstep(0.35, 1.25, r) * 0.85);
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`

export type SkyDisc = {
  mesh: THREE.Mesh
  update: (time: number) => void
  dispose: () => void
}

/** Build the 90x90 sky plane that faces down at the camera. */
export function createSkyDisc(skyTexture: THREE.Texture, edgeColour: THREE.Color): SkyDisc {
  const geometry = new THREE.PlaneGeometry(90, 90)
  const material = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    uniforms: {
      uSky: { value: skyTexture },
      uTime: { value: 0 },
      uEdge: { value: edgeColour },
    },
    depthWrite: false,
    depthTest: false,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.rotation.x = Math.PI / 2
  mesh.position.y = 34
  mesh.renderOrder = -1

  return {
    mesh,
    update: (time) => {
      material.uniforms.uTime.value = time
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}

const SNOW_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aRand;
  uniform float uTime;
  uniform float uFall;
  uniform float uHeight;
  uniform float uViewportHeight;
  uniform float uPixelRatio;
  varying float vAlpha;
  void main() {
    vec3 pos = position;
    float drop = uFall * uTime * (0.4 + 0.6 * aRand);
    pos.y = mod(pos.y - drop + uHeight * 0.5, uHeight) - uHeight * 0.5;
    pos.x += sin(uTime * 0.3 + aRand * 6.283) * 0.25 * uFall;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * aRand * (uViewportHeight * uPixelRatio * 0.5) / -mv.z;
    vAlpha = smoothstep(0.0, 2.0, -mv.z);
  }
`

const SNOW_FRAGMENT = /* glsl */ `
  uniform vec3 uColour;
  uniform float uOpacity;
  uniform float uSoft;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float disc = 1.0 - smoothstep(1.0 - uSoft, 1.0, d);
    if (disc <= 0.001) discard;
    gl_FragColor = vec4(uColour, disc * vAlpha * uOpacity);
  }
`

export type SnowField = {
  points: THREE.Points
  update: (time: number, viewportHeight: number, pixelRatio: number) => void
  dispose: () => void
}

/** Snow: 3,000 points (1,500 on phones) in a box above the shoal. */
export function createSnow(options: {
  count: number
  colour: THREE.Color
  viewportHeight: number
  pixelRatio: number
}): SnowField {
  const { count } = options
  const geometry = new THREE.BufferGeometry()
  const positions = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const rand = new Float32Array(count)
  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = (Math.random() * 2 - 1) * 10
    positions[index * 3 + 1] = -16 + Math.random() * 16
    positions[index * 3 + 2] = (Math.random() * 2 - 1) * 10
    sizes[index] = 0.66
    rand[index] = 0.022 + Math.random() * 0.044
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 1))

  const material = new THREE.ShaderMaterial({
    vertexShader: SNOW_VERTEX,
    fragmentShader: SNOW_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uFall: { value: 0.6 },
      uHeight: { value: 16 },
      uViewportHeight: { value: options.viewportHeight },
      uPixelRatio: { value: options.pixelRatio },
      uColour: { value: options.colour },
      uOpacity: { value: 0.352 },
      uSoft: { value: 0.6 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false

  return {
    points,
    update: (time, viewportHeight, pixelRatio) => {
      material.uniforms.uTime.value = time
      material.uniforms.uViewportHeight.value = viewportHeight
      material.uniforms.uPixelRatio.value = pixelRatio
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}
