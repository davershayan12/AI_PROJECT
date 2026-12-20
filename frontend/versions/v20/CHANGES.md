# Pass v20 - Reduce ambient randomness, emphasize swells

## What changed
- Large swell amplitude 0.6 -> 0.7, medium 0.3 -> 0.2, fine ripples 0.15 -> 0.05,
  caustics 0.25 -> 0.1. Surface now reads as organized waves rather than
  random noise everywhere.
- Dev server restarted to force shader refresh.

## Verification
- npx tsc --noEmit: 0 errors
- npm run build: succeeded
