# ResearchRadar Cinematic Landing — Build Plan (v3)

Rewrites the **home / landing route** as a scroll-driven 3D experience in React.
Four scenes, 2600vh of scroll, one WebGL canvas, GSAP ScrollTrigger, Lenis, shader transitions.

## Palette (settled — supersedes CLAUDE.md for this route)

The pasted brief's colour table is the authority for the landing:

| Token | Hex | Use |
|---|---|---|
| ink | `#EEEFF2` | All text, buttons, magnifier strokes |
| silver | `#D3D5DB` | Wind lines (Section 4) |
| cool grey | `#9A9BA7` | Neutral UI accent |
| warm grey | `#5D585B` | Neutral warm graphite accent |
| dark | `#1F1D1F` | Page background, loader edge, burger menu icon, menu backdrop `rgba(31,29,31,.86)` |
| vignette | `#0E0D0F` | Final pass vignette |

Calm neutral graphite and silver: no blue cast, no green, no teal, and **no accent hue**.
There is no primary-action colour, so CTAs are ink-outlined pills, not coloured chips.
`config/palette.ts` is the single source; no other hex value may be introduced.

4. **Do not touch the backend.** Only `frontend/` files.
5. **Do not commit.** I finish the work, show you the diff and screenshots, and you decide what goes into git.

---

## 1. What changes in the repo

| File | Change |
|---|---|
| `frontend/src/components/LandingPage.jsx` | → import and render `<CinematicLanding />` instead of `PaperMergeScene` |
| `frontend/src/components/PaperMergeScene.tsx` | **deleted** (only this new landing imported it) |
| `frontend/src/scene/*`, `src/ui/Overlay.tsx` | **deleted** (only PaperMergeScene imported them) |
| `frontend/index.html` | title + meta description |
| `frontend/public/assets/` | new (gitignored, synced from D:\) |
| `frontend/scripts/*.mjs` | new: sync downloads, procedural paper textures |
| `frontend/src/cinematic/**` | new: the whole experience |

Workspace pages (`RelatedPapers`, `PlagiarismChecker`, `ChatPapers`, `Improve`, `SettingsView`, `WorkspaceOverview`), `App.jsx`, `backend/` — **untouched**.

Reuse: `PaperMaterial.ts` shader core (crumbly noise + scan-line dissolve) as the starting point for the paper material.

## 2. Assets (all downloaded / written to `D:\ai download\researchradar-assets\`)

| Asset | Source | Used by | Status |
|---|---|---|---|
| Sky texture | higgs.ai webp | S1 vortex disc, S4 cloud layer, S3 ice noise | URL verified |
| Dawn matte | higgs.ai webp | S3 sky dome + lake reflection | URL verified |
| Earth night map | solarsystemscope | S2 moon colour + emissive | URL verified (255 KB JPEG) |
| Crystal sheet | generate procedurally (canvas + `@napi-rs/canvas`) | S4 snow crystals **and** the magnifier lens crystal | no longer missing |
| Paper textures (dirty + clean) | generate procedurally, palette-locked | every paper in every scene | replaces all GLBs |
| Fonts | Exo 2 woff2, self-hosted | all text | download |

`scripts/sync-assets.mjs` copies these into `frontend/public/assets/`; that folder is **gitignored**, so no binaries ever enter the diff.

## 3. Birds → paper: the swap table

| Spec (bird) | New (paper) | Motion |
|---|---|---|
| S1 vortex, 2000 geese | **1,400 sheets** spiralling up into a vortex | sheet faces along its tangent, banks with the spiral, wing-flap → paper `flutter` |
| S1 snow | dust motes in palette tones | unchanged counts |
| S2 three goose shoals (50 each) | **3 streams of 24 sheets** following the exported paths | face along tangent, scale to 0 near path ends |
| S2 snowflake bokeh | bokeh snow (crystal texture, palette-tinted) | unchanged |
| S3 two V-formation flocks (11 each) | **two V-formations of 9 sheets** | V offset logic kept exactly |
| S4 snowy owls / buntings / geese | **three paper tiers**: large "foundation" sheets, medium "candidate" sheets, small "cluster" sheets | reveals at .42 / .62 / .78 kept |
| S4 crystal sprites | snow crystals + lens crystal under the magnifier | one quadrant each |
| GLB prep (Float32, wingspan = 1) | **gone** | — |

**The "wing flap" vertex shader becomes a paper flutter**, which is your own tuning tip:

- `wTip` stays = `pow(clamp(abs(position.z)/.5, 0, 1), 1.5)` → distance from the spine.
- flap → curl: `pos.y += uFlapAmp · wTip · sin(uTime · uFlapFreq · (0.85 + 0.3·fract(aPhase·.37)) + aPhase)`
- `z *= 1 − .08·wTip·max(fl, 0)` stays → gives the sheet a twist.
- pinch the trailing edge so it reads as held at one side.
- `aPhase` per instance (0–100) kept, so no two sheets flap in sync.

## 4. Palette — mapped, not invented

Every colour in the spec is mapped onto your six tokens. **No new hex values.**

| Spec colour | Becomes | Where |
|---|---|---|
| ink `#eeeff2` | `text-main #F3DCCB` | all text, magnifier strokes, UI |
| silver `#d3d5db` | `accent-soft #C9817A` | wind lines |
| dark `#1f1d1f` | `bg-base #140A0E` | page background, loader, buttons |
| vignette `#0e0d0f` | `bg-base` at 80% opacity | final pass |
| sky/fog greys `#55525a`, `#1f1d20`, `#2b292c` | `bg-surface #3A1620` → `bg-base` | fog + dome gradients |
| hemisphere light tints | `text-main` warm / `brand` cool | key + fill light |
| snow-dome highlights `#5f5b60` | `brand #7A2F3E` | S4 dome top |
| dawn zenith `#3a373d` | `bg-surface` | S3 dome |
| button fill `ink` → dark text | `accent #E0652F` → `bg-base` text | pill buttons + menu button (contrast rule) |
| bulb glow | `accent` + `brand` at low opacity | moon glow, sun billboard |

Palette rules that bite here:
- `brand` **never** for text (too low-contrast).
- `accent` used sparingly: one CTA per screen + the primary highlight.
- The moon/sun glows use `accent`/`brand`, not white.
- Light-tint values are derived (mixed) from the tokens, so the scene reads warm-dark instead of graphite-silver.

Exo 2 is kept (typeface ≠ palette).

## 5. File plan

```
frontend/
  index.html
  public/assets/                          (gitignored)
  scripts/sync-assets.mjs                 D:\ → public/assets
  scripts/download-assets.mjs             remote textures
  scripts/generate-paper.mjs              palette-locked paper + crystal sheets
  src/cinematic/
    CinematicLanding.tsx                  layout + render-target pipeline
    config/palette.ts                     the 6 tokens, single source for JS + CSS
    config/scenes.ts                      ALL exported camera paths, markers, ui-markers, instance lists
    config/copy.ts                        headline / block text / nav labels
    lib/quality.ts                        device tier → counts, DPR
    lib/eases.ts                          CustomEase camInOut / customInOut
    lib/math.ts                           map, clamp, smoothstep, brownianMatrix
    hooks/useScrollEngine.ts              Lenis + 4 drivers + camera timelines
    hooks/usePointer.ts                   GL coords + smoothing + parallax
    hooks/useAssets.ts                    texture load + progress %
    materials/paper.ts                    PaperMaterial (flutter + crumple + scan), palette
    materials/softPoints.ts               soft particles
    materials/transitionShaders.ts        circle / tilted wipe / magnifier
    materials/finalPass.ts                fluid offset, aberration, gamma, vignette, grain
    analytics/flowmap.ts                  stable-fluids cursor field
    scenes/paperDerived.ts                2000-instance parameter lists (seeded)
    scenes/vortex|moon|dawn|pass/         four scenes
    post/SectionTargets.tsx               per-section HalfFloat render targets + composite pass
    ui/Loader.tsx, Header.tsx, MenuPanel.tsx, SoundToggle.tsx, ScrollPrompt.tsx
    ui/TextBlocks.tsx, PillButton.tsx, Magnifier.tsx
    ui/cinematic.css                      tokens, type scale, breakpoints
```

Tests (Vitest): paper-material flutter math, `paperDerived` determinism, camera marker/timeline mapping, quality tiers, palette coverage. Visual: Playwright screenshots at 1440 and 390.

## 6. Phases (each phase = run it, screenshot it, show you; **no commits**)

> **Reordered after Phase 4.** The original plan built all infrastructure first and
> left every scene and every word until the end, so four phases in the page was
> scaffolding with nothing on it. From here each phase ships **one section as a
> finished page — scene + its real copy together** — because a scene without its
> text is not something anyone would call a page.

| # | Phase | Done when |
|---|---|---|
| 1 | **Assets** | downloads + generated sheets exist in `D:\ai download\researchradar-assets`, magic bytes valid |
| 2 | **Swap the landing** | original scene removed, `CinematicLanding` mounts, app builds, workspace still works |
| 3 | **Scroll + session shell** | Lenis, loader ring, header / nav / menu / sound, `ScrollTrigger` markers |
| 4 | **Camera engine** | 4 drivers, camera/target timelines, parallax, Brownian drift — verify against the spec table |
| ~~5~~ | ~~S1 vortex alone~~ | **superseded — merged into phase 5b below** |
| **5b** | **Section 1 complete: vortex + copy** | vortex turns, sky disc, snow, and the opening headline / body / eyebrow rendered as a real, legible page at 1440 and 390 |
| 6 | **Section 2 complete: moon + copy** | dome, shafts, moon spin/glow, paper shoals, bokeh, **and its headline block** |
| 7 | **Section 3 complete: ice + copy** | dome, refracting lake, V flush, sun billboard, **and its headline block** |
| 8 | **Section 4 complete: paper pass + copy** | instance lists, paper tiers, crystals, wind lines, **and its closing block** |
| 9 | **Transitions + final pass** | 3 shader transitions, fluid cursor, aberration, vignette, grain |
| 10 | **Text choreography** | entrance/exit timing and the magnifier on the blocks built in 5b–8 |
| 11 | **Performance + responsive + a11y** | quality tiers, reduce-motion, 1024/744 breakpoints, contrast |
| 12 | **Acceptance run** | the spec's checklist item by item, pass/fail with evidence |

**Phase 5b evidence (done):** `screenshots/sky-desktop.png`, `screenshots/sky-phone.png`;
`npx tsc --noEmit` exit 0; 0 console errors at both widths; collision checks
(`promptHitsSound`, `copyHitsSound`, `copyOffScreen`, `headlineFits`) all clean.

**Phase 6 evidence (done):** moon body + halo, god-ray fan, three paper shoals flying
`MOON_SHOAL_PATHS`, own copy block. `screenshots/moon-20.png`, `moon-phone.png`,
`moon-06/13/28.png`; copy opacity ramps 0 → 0.63 → 1 → 0.93 (fades in and out on
schedule); `hitsNav` false at every depth; 0 console errors. God rays needed three
fixes: billboarded to the lens, moved to the moon's *face* (centred on the moon it was
a 26-unit quad 5.5 units away, i.e. the camera inside it), and toned down so they read
as light rather than stripes.


## 7. Risks

- **Paper reads as "flat" at small scale** → far paper uses a flat billboard variant (no per-vertex work), near paper keeps full flutter.
- **Surface count** → thousands of transparent sheets overdraw badly on integrated GPUs. Quality tier may drop S1 to 900 and use fewer additive layers.
- **Browser initiates downloads** → no; `scripts/download-assets` writes to D:\ first.
- **`App.jsx` still imports `ViewTransition` on Tab changes** → unaffected by the landing swap.

## 8. Navigation — the three real features

The spec's three nav items are replaced. These labels are used in the **vertical nav**, the **menu panel**, and the **scroll targets**:

| Nav label | Scrolls to | Section | Also routes to (workspace) |
|---|---|---|---|
| **Reference** | 0 (top) | Section 1 — the vortex | — |
| **Check research paper** | top of Section 2 | Section 2 — the moon | `plagiarism` tab |
| **Improve research paper** | top of Section 4 + 1 viewport | Section 4 — paper pass | `improve` tab |

- Labels are short enough for the vertical rail at `.92rem`; on phones the menu panel centres them.
- The spec's nav timelines (Lenis, 2.5s) are unchanged — only the destinations are re-pointed.
- The scroll prompt line becomes **"Scroll to explore"** (unchanged).
- Section 4's closing pill buttons ("The Sky", "The Birds", "The Journey") reuse the same three labels.
- Hover/focus state uses `accent-soft`, the active one `accent`.

## 9. Decisions confirmed

- Old landing scene removed (confirmed).
- Nav labels → Reference / Check research paper / Improve research paper (confirmed).
- Headline copy re-worded around papers and research.
- Scroll length: build at the spec's 2600vh, trim in Phase 11 only if needed.
- Backend untouched. **No commits** — you review each phase and decide.

**Reply "go" and I start Phase 1.**
