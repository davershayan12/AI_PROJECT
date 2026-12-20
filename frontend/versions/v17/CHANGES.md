# Pass v17 - Realistic water for Section 3

## What changed
- Rewrote `WaterSurface.ts` (water shader only). `FrozenWorld.ts` untouched.

## Improvements (in requested order)
1. Reflections: sky reflection now varies horizon->zenith, includes animated
   cloud detail, and blends horizon haze. Fresnel exponent softened to 2.6.
2. Wave detail: layered height field (large swells + medium + fine ripples).
   Fine ripples fade with distance to avoid shimmer. Vertex displacement
   uses 4 crossing waves to break regularity.
3. Specular & glints: softer sun specular (power 48) plus sparkly glints
   (power 96) gated by a noise mask.
4. Depth & colour: shallow-to-deep gradient by radial distance from lake
   centre; foam on wave crests (height threshold).
5. Pointer ripples: canvas ripple texture is now actually painted and
   decayed each frame (previous version never drew it). Ripples expand and
   fade over ~2 s and blend into normals.

## Tunable values
- Wave scales: 0.025 (large), 0.09 (medium), 0.35 (fine) in heightField.
- Reflection strength: `fresnel * 0.7` multiplier.
- Specular power: 48.0; glint power: 96.0.
- Foam threshold: height 0.35..0.55.
- Ripple lifetime: MAX_RIPPLE_AGE (2.0 s), ripple strength uniform 0.6.
- Fine-detail fade distance: 40..160 units.
- Upper-left darkening: 0.45 factor.
- Mobile fallback: 3 octaves vs 5.

## Verification
- npx tsc --noEmit: 0 errors
- npm run build: succeeded
- Browser console: only pre-existing THREE.Clock deprecation warning; no shader/runtime errors
