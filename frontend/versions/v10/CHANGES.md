# Pass v10 - Earth white light fix + text shadow fix
- Moon.ts: reduced rim glow multiplier from 0.6 to 0.12, glow strength 0.55->0.25, halo strength 0.75->0.3
- MoonScene.ts: MOON_GLOW changed from 0xdfe1e8 (near-white) to 0x6a7080 (muted grey-blue)
- cinematic.css: simplified text-shadow from two-layer to single soft shadow (0 2px 8px / 0 2px 6px)
- Opened in Firefox at http://localhost:5178/
- Build passes, tsc clean
