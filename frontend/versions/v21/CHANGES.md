# Pass v21 - Match ice palette, bigger waves

## What changed
- Water colours changed from blue to the ice palette (deep #151417,
  shallow #8d9198, surface #c9cbcf, sky horizon/zenith #c9cbcf/#2c2b31)
  so water matches the dawn sky background.
- Vertex wave amplitudes roughly doubled for visible swells.

## Verification
- npx tsc --noEmit: 0 errors
- npm run build: succeeded
