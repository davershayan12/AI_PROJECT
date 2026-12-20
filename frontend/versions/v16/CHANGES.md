# Pass v16 - Realistic water surface (WebGL) integrated into FrozenWorld
- Created WaterSurface.ts with:
  * Animated normal maps (procedural FBM)
  * Fresnel sky reflections
  * Subtle refraction (UV offset by normal)
  * Soft caustics
  * Pointer-driven ripples with damped decay (canvas ripple texture)
  * Low-power mobile fallback (fewer FBM octaves)
  * Upper-left area darkened for readable headlines
- Integrated WaterSurface into FrozenWorld (replaces old lake shader)
- Build passes, tsc clean
