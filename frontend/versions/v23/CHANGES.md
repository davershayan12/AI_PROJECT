# Pass v23 - Remove Section 4 + tune water

## What changed
- Removed Section 4 (improve/sea parallax) from scroll sections.
- Nav 'improve' now targets section 2.
- Water: stronger Fresnel reflection (0.7->0.85), stronger specular (0.35->0.5).

## Verification
- npx tsc --noEmit: 0 errors
- npm run build: succeeded
