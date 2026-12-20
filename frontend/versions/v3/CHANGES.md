# Pass v3 (updated)
- Added realistic cloud layer to sections 2 and 3 (ice lake and improve/scene 4) via dome fragment shader in FrozenWorld.ts.
  * Procedural clouds using FBM (5 octaves) + smoothstep shaping, semi-transparent white, slowly drifting.
  * Blended on top of the existing equirectangular sky dome, preserving horizon/zenith warmth.
  * Boosted visibility: darker base sky, stronger cloud opacity (up to 0.98), larger patches.
  * Carried over from v1: Earth lighting fix in Moon.ts, snow_crystals removed, section 4 parallax, auto-loop.
- Clouds now appear in both section 2 (ice lake proper) and section 3 (improve/scene 4, same ice scene).
- v2 clouds in section 1 reverted; only sections 2+3 have clouds.
- Section 3->4 transition still pending; loop is rewind not seamless.
