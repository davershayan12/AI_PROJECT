# Pass v1
- Removed snow_crystals: code in SceneStage, TextureKey/URL in useAssets, asset file snow_crystals.webp, camera comment.
- Fixed Earth lighting: Moon.ts shader now uses fixed key light (0.55,0.35,0.75) + soft fill + rim, preserving surface detail, avoiding harsh shadows.
- Section 4: lake no longer follows camera (parallax), removed floating crystal.
- Added simple auto-loop: scroll to top when reaching bottom (useScrollEngine).
- Transitions: existing 1->2 ripple and 2->3 wipe retained; 3->4 not yet faded (noted).
Issues: 3->4 transition still a hard-ish cut; loop is rewind not seamless; section4 may need more polish.
