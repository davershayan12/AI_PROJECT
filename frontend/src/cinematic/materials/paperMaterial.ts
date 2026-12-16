/**
 * The paper material: what a sheet looks like and how it moves.
 *
 * Look (from the brief): warm off-white paper, matte, double-sided, with fine fibre
 * grain. Paper is a neutral material, so it uses neutral off-whites rather than a
 * palette token — the palette governs the world, not the printed page.
 *
 * Motion: the brief's "wing flap" becomes a paper flutter — a curl that grows toward
 * the free edge, pinned along the spine so the sheet reads as held. For instanced
 * sheets the whole sheet curls per instance, driven by its own phase.
 */

import * as THREE from 'three'

const SHEET_VERTEX = /* glsl */ `
  attribute float aX;
  attribute vec3 aOffset;
  attribute vec4 aRotation;
  attribute float aPhase;
  attribute float aScale;
  /** > 0 folds the sheet around its spine; 0 leaves a flat sheet. */
  attribute float aCurl;

  uniform float uTime;
  /** How far the free edge swings, in sheet widths. */
  uniform float uFlapAmp;
  /** Flutter speed in radians per second (each sheet scales it by its phase). */
  uniform float uFlapFreq;
  /** Depth of the travelling ripple across the sheet, in sheet widths. */
  uniform float uWaveAmp;
  uniform float uAspect;
  uniform float uFogNear;
  uniform float uFogFar;

  varying vec2 vUv;
  varying float vShade;
  varying float vDepthFade;

  // Rotate a vector by a unit quaternion.
  vec3 applyQuat(vec3 v, vec4 q) {
    vec3 t = 2.0 * cross(q.xyz, v);
    return v + q.w * t + cross(q.xyz, t);
  }

  void main() {
    float along = position.y;              // 0 at the spine, 1 at the long free edge
    float lateral = aX;                    // -0.5 .. 0.5 across the sheet

    // How far a point is from the spine, 0..1. The spine is the short leading edge,
    // so the whole sheet is free to wave and the far edge swings the most.
    float fromSpine = clamp(along, 0.0, 1.0);

    // Each sheet has its own clock, so the vortex never pulses in sync.
    float clock = uTime * uFlapFreq * (0.7 + 0.6 * fract(aPhase * 0.37)) + aPhase;

    vec3 local = vec3(lateral * aScale, along * uAspect * aScale, 0.0);

    // (a) Travelling ripple across the page: two interfering waves sweep from the
    // spine to the far edge, so the sheet visibly undulates like fabric.
    float waveA = sin(fromSpine * 3.6 - clock * 1.7 + lateral * 1.4);
    float waveB = sin(fromSpine * 2.1 + clock * 1.1 - lateral * 2.6 + aPhase * 0.17);
    // Taper to zero at the spine so the sheet stays pinned where it is held.
    float bend = (waveA * 0.65 + waveB * 0.35) * pow(fromSpine, 0.8);
    local.z += uWaveAmp * bend * aScale;

    // (b) The sheet flaps as a whole, hinged on its spine, plus a slow twist so it
    // turns over and catches the light instead of staying edge-on.
    float flap = sin(clock) * uFlapAmp * fromSpine;
    local.z += flap * aScale;
    local.x += sin(clock * 0.7 + aPhase) * 0.28 * fromSpine * aScale;
    local.z += cos(clock * 0.53 + aPhase * 0.6) * 0.22 * fromSpine * fromSpine * aScale;

    // (c) A permanent gentle curl so no sheet is ever perfectly flat.
    local.z += aCurl * abs(lateral) * 0.55 * aScale * fromSpine;
    // Ripple also pulls the sheet in sideways, which reads as paper bending.
    local.x *= 1.0 - 0.10 * abs(bend);

    vec3 world = aOffset + applyQuat(local, aRotation);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);

    vUv = vec2(lateral + 0.5, along);
    // Approximate the bent surface's normal from the wave slope, so the ripple is
    // readable as shading and not just as a silhouette. Without this the deformation
    // is invisible on sheets facing the camera.
    float slope = cos(fromSpine * 3.6 - clock * 1.7 + lateral * 1.4) * 3.6 * uWaveAmp
                + cos(clock) * uFlapAmp * 1.2;
    vec3 normalLocal = normalize(vec3(0.0, -slope * 0.55, 1.0));
    vec3 normalW = normalize(applyQuat(normalLocal, aRotation));
    float facing = abs(dot(normalW, normalize(cameraPosition - world)));
    // Stronger response than before: 0.66 at edge-on, 1.0 face-on.
    vShade = 0.66 + 0.34 * facing;
    // Fade far sheets into the fog so a distant flock does not shimmer.
    vDepthFade = 1.0 - smoothstep(uFogNear, uFogFar, length(cameraPosition - world));
  }
`

const SHEET_FRAGMENT = /* glsl */ `
  uniform sampler2D uPaper;
  uniform sampler2D uPrint;
  uniform vec3 uTint;
  uniform vec3 uFogColor;
  uniform float uOpacity;

  varying vec2 vUv;
  varying float vShade;
  varying float vDepthFade;

  void main() {
    vec3 paper = texture2D(uPaper, vUv).rgb * uTint;
    vec3 print = texture2D(uPrint, vUv).rgb;
    // Multiply the print so ink darkens the sheet, then renormalise: multiplying two
    // sRGB-decoded off-whites (~0.9 each) would otherwise darken the paper to grey.
    vec3 printed = paper * print / 0.94;
    vec3 colour = mix(paper, printed, 0.85) * vShade;
    colour = mix(uFogColor, colour, vDepthFade);
    gl_FragColor = vec4(colour, uOpacity);
    #include <colorspace_fragment>
  }
`

export type PaperMaterialOptions = {
  /** The printed page (clean or scrambled), laid over the paper. */
  printTexture: THREE.Texture
  paperTexture: THREE.Texture
  fogNear?: number
  fogFar?: number
}

/** Build the instanced paper material shared by every flying sheet. */
export function createPaperMaterial({ printTexture, paperTexture, fogNear = 26, fogFar = 110 }: PaperMaterialOptions) {
  return new THREE.ShaderMaterial({
    vertexShader: SHEET_VERTEX,
    fragmentShader: SHEET_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uFlapAmp: { value: 0.42 },
      uFlapFreq: { value: 3.4 },
      uWaveAmp: { value: 0.5 },
      uAspect: { value: 1.414 },
      uPaper: { value: paperTexture },
      uPrint: { value: printTexture },
      uTint: { value: new THREE.Color(0xfaf8f5) },
      uFogColor: { value: new THREE.Color(0x2a2729) },
      uFogNear: { value: fogNear },
      uFogFar: { value: fogFar },
      uOpacity: { value: 1 },
    },
    side: THREE.DoubleSide,
    // Opaque paper: depth testing lets nearer sheets properly hide further ones,
    // which is what stops the dense ring from looking like flat overlapping cards.
    transparent: false,
    depthWrite: true,
  })
}
