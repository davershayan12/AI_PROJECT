import * as THREE from 'three'

export function createPaperMaterial(dirty: THREE.Texture, clean: THREE.Texture, offset: number) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uDirty: { value: dirty },
      uClean: { value: clean },
      uCrumple: { value: 1 },
      uScanY: { value: 7 },
      uScanWidth: { value: 0.35 },
      uTime: { value: 0 },
      uPaperOffset: { value: offset },
      uClean01: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vCrumpleShade;
      uniform float uCrumple;
      uniform float uTime;
      uniform float uPaperOffset;

      float waveNoise(vec2 p) {
        return 0.5 + 0.5 * sin(p.x * 17.13 + sin(p.y * 12.7 + uPaperOffset) * 2.4 + uTime * 0.08);
      }

      void main() {
        vUv = uv;
        vec3 pos = position;
        float noise = waveNoise(uv * 6.0) * 0.6 + waveNoise(uv * 14.0) * 0.25;
        float displacement = noise * uCrumple * 0.22;
        pos.z += displacement;
        pos.z += sin(uv.x * 3.14159) * 0.15 * uCrumple;
        vCrumpleShade = clamp(displacement * 2.2, 0.0, 1.0);
        vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uDirty;
      uniform sampler2D uClean;
      uniform float uScanY;
      uniform float uScanWidth;
      uniform float uClean01;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vCrumpleShade;

      void main() {
        vec4 dirty = texture2D(uDirty, vUv);
        vec4 clean = texture2D(uClean, vUv);
        float d = vWorldPos.y - uScanY;
        // The beam moves downward: only pages above its current position have been scanned.
        float scanned = smoothstep(0.0, 0.15, d);
        float edge = exp(-pow(d / max(uScanWidth, 0.001), 2.0));
        vec3 color = mix(dirty.rgb, clean.rgb, scanned);
        color += vec3(0.2, 0.7, 1.0) * edge * 0.9;
      color *= 1.0 - vCrumpleShade * 0.12 * (1.0 - scanned);
        color = mix(color, clean.rgb, uClean01);
        gl_FragColor = vec4(color, mix(dirty.a, clean.a, max(scanned, uClean01)) * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}
