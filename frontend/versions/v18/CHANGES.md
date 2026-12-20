# Pass v18 - Tame pointer ripples

## What changed
- Throttled pointer ripples: at most one every 90 ms and only if the pointer
  moved at least 14 px since the last one.
- Reduced max ripple count 24 -> 12, strength 0.9 -> 0.6, ripple strength
  uniform 0.6 -> 0.35, lifetime 2.0 -> 1.5 s, expansion speed 40 -> 28.
  Ripples no longer fire on every pixel of movement, so the surface stops
  looking randomly rippled.

## Verification
- npx tsc --noEmit: 0 errors
- npm run build: succeeded
