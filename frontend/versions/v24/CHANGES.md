# Pass v24 - Non-interactive pool water (Option A)

## What changed
- Rewrote WaterSurface.ts as a single procedural water pass.
- Removed all pointer interaction.
- Added scripted drop rings, caustics, refraction, depth tint, glints, Fresnel.
- Tiled floor pattern with caustics.

## Verification
- npx tsc --noEmit: 0 errors
- npm run build: succeeded
