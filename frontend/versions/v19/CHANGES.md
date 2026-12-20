# Pass v19 - Localize pointer ripples (no tiling)

## What changed
- Ripple texture wrapping changed Repeat -> ClampToEdge so a single ripple
  no longer tiles across the whole lake.
- Ripple sampling now uses plane UV (vUv) instead of world-space coords,
  so pointer ripples appear only where the pointer is, not everywhere.

## Verification
- npx tsc --noEmit: 0 errors
- npm run build: succeeded
