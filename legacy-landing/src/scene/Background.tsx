import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// Slow drifting aurora/dust backdrop rendered behind the papers.
// Replaces a static fill with a "living video" feel at no download cost.

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragmentShader = /* glsl */ `
varying vec2 vUv;
uniform float uTime;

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

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 3; i++) {
    value += amplitude * noise(p);
    p = p * 2.07 + vec2(11.7, 5.3);
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec2 uv = vUv;
  float t = uTime * 0.025;

  // domain-warped fbm gives the slow, liquid drift
  vec2 warp = vec2(fbm(uv * 1.8 + vec2(t, 0.0)), fbm(uv * 1.8 + vec2(4.2 - t, 1.3)));
  float f = fbm(uv * 2.2 + warp * 1.5 + vec2(t * 1.3, -t * 0.6));

  vec3 base = vec3(0.043, 0.059, 0.102);   // scene navy #0b0f1a
  vec3 deep = vec3(0.024, 0.036, 0.066);   // darker pockets
  vec3 teal = vec3(0.07, 0.79, 0.55);      // scanner green
  vec3 warm = vec3(0.42, 0.30, 0.20);      // paper dust

  vec3 col = mix(base, deep, smoothstep(0.15, 0.75, fbm(uv * 1.4 - t)));

  // soft teal aurora glow and a faint warm haze
  float glow = smoothstep(0.38, 0.9, f);
  float band = smoothstep(0.5, 1.0, fbm(uv * vec2(1.2, 2.6) + vec2(0.0, t * 2.2)));
  col += teal * glow * 0.22;
  col += teal * band * smoothstep(0.95, 0.35, uv.y) * 0.16;
  col += warm * glow * 0.08 * smoothstep(0.25, 0.85, uv.y);

  // keep edges dark so the papers stay readable
  float vig = smoothstep(1.3, 0.35, length(uv - 0.5) * 1.7);
  col *= mix(0.75, 1.0, vig);

  gl_FragColor = vec4(col, 1.0);
}
`

export default function Background() {
  const material = useRef<THREE.ShaderMaterial>(null)
  const motion = useRef(1)

  // Freeze the drift for users who prefer reduced motion
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => { motion.current = query.matches ? 0 : 1 }
    sync()
    query.addEventListener?.('change', sync)
    return () => query.removeEventListener?.('change', sync)
  }, [])

  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])

  useFrame(({ clock }) => {
    if (material.current && motion.current) material.current.uniforms.uTime.value = clock.elapsedTime
  })

  return <mesh position={[0, 0, -22]} renderOrder={-1} frustumCulled={false}>
    <planeGeometry args={[92, 50]} />
    <shaderMaterial ref={material} vertexShader={vertexShader} fragmentShader={fragmentShader} uniforms={uniforms} depthWrite={false} />
  </mesh>
}
