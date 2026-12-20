# Pass v8 - Fixed shader error + real 3D cloud meshes
- Fixed GLSL 'shade' redefinition error (was causing dome shader to fail)
- Added 8 real 3D cloud plane meshes (canvas texture, 60-120x30-55 size)
- Clouds positioned 15-40 units above lake, spread 200x200
- Each cloud: unique size, position, rotation, opacity (0.6-0.8)
- Slow drift animation
- Dome shader clouds also fixed (no shader errors now)
- Build passes, tsc clean, no console errors (only THREE.Clock deprecation)
