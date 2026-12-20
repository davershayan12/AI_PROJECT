# Pass v6 - Realistic clouds (final iteration)
- Multi-layer FBM cloud shader (6 octaves, 3 layers + erosion + cirrus)
- Cloud shadows: sky darkens where clouds are thick
- Warm/cool cloud color variation (warm near horizon, cool at zenith)
- Sun lighting influence on cloud brightness
- Height fade for natural distribution
- Darkened base sky for contrast
- Clouds in sections 2 and 3 only (not section 1)
- Build passes, tsc clean, no console errors
- Dev server running on port 5174
