# Pass v4 - Realistic clouds (iteration 1)
- Rewrote cloud shader in FrozenWorld.ts dome fragment with:
  * FBM (6 octaves) multi-layer noise for natural cloud shapes
  * Three cloud layers at different scales for depth
  * Cumulus puff shaping via smoothstep
  * Cirrus wisps at high altitude
  * Height fade (more clouds near horizon)
  * Depth shading: grey undersides, white tops
  * Slow wind drift animation
- Darkened base sky for better cloud contrast
- Clouds appear in sections 2 and 3 (ice scene)
- No clouds in section 1 (per user request)
