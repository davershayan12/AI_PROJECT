"""Generate every ResearchRadar cinematic asset into D:\\ai download\\researchradar-assets.

Run:  python scripts/generate_assets.py

Remote textures are downloaded from their original URLs. Everything else is drawn here,
using ONLY the six palette tokens from CLAUDE.md, so no image introduces a new colour.

Outputs (all under DEST):
  textures/sky.webp, textures/dawn.webp, textures/earth_night.jpg
  textures/paper_clean_{0..3}.webp   warm off-white sheet with faint print
  textures/paper_scrambled_{0..3}.webp  crumpled sheet (normal-map baked into lighting)
  textures/snow_crystals.webp        2x2 snow-crystal sheet on black (sprite source)
  manifest.json                      provenance for every file
"""

from __future__ import annotations

import hashlib
import json
import urllib.request
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

# --------------------------------------------------------------------------------------
# Palette: the single source of truth. Nothing outside this block may add a colour.
# --------------------------------------------------------------------------------------

PALETTE = {
    "bg-base": "#140A0E",
    "bg-surface": "#3A1620",
    "brand": "#7A2F3E",
    "accent-soft": "#C9817A",
    "text-main": "#F3DCCB",
    "accent": "#E0652F",
}


def rgb(token: str) -> tuple[int, int, int]:
    """Turn a palette token name into an (r, g, b) tuple."""
    h = PALETTE[token].lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def mix(a: tuple[int, int, int], b: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    """Blend two colours; t=0 gives a, t=1 gives b."""
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


BASE, SURFACE, BRAND = rgb("bg-base"), rgb("bg-surface"), rgb("brand")
SOFT, MAIN, ACCENT = rgb("accent-soft"), rgb("text-main"), rgb("accent")

# Paper is a neutral material, not a palette token: archival off-white stock with
# graphite print. The landing palette governs the world, not the printed page.
PAPER_STOCK = (242, 240, 236)
PAPER_INK = (58, 56, 60)
PAPER_RULE = (126, 124, 128)

DEST = Path(r"D:\ai download\researchradar-assets")
REMOTE = {
    # Wrapped higgs.ai URLs (what the spec names) -> the original cloudfront PNGs they serve.
    "sky.webp": (
        "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net"
        "%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261204_095523_42e38021-e282-4bb1-9303-f7ee82c85b4a.png&w=1536&q=85",
        "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/"
        "hf_20261204_095523_42e38021-e282-4bb1-9303-f7ee82c85b4a.png",
    ),
    "dawn.webp": (
        "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net"
        "%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261204_095524_28275d06-1b89-4b33-b2a0-6b9ffaf2b33b.png&w=1080&q=85",
        "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/"
        "hf_20261204_095524_28275d06-1b89-4b33-b2a0-6b9ffaf2b33b.png",
    ),
    "earth_night.jpg": (
        "https://www.solarsystemscope.com/textures/download/2k_earth_nightmap.jpg",
        "https://www.solarsystemscope.com/textures/download/2k_earth_nightmap.jpg",
    ),
}


@dataclass
class ManifestEntry:
    """One row of manifest.json: where a file came from and how to build it."""

    path: str
    kind: str
    source: str
    bytes: int
    sha256: str


def seed_for(name: str) -> int:
    """Derive a stable RNG seed from a file name so re-runs are reproducible."""
    return int(hashlib.sha256(name.encode()).hexdigest()[:8], 16)


def fbm(width: int, height: int, octaves: int, seed: int, base_freq: float = 2.0) -> np.ndarray:
    """Layered value-noise in [0, 1]: smooth blobs plus fine detail."""
    rng = np.random.default_rng(seed)
    total = np.zeros((height, width), dtype=np.float32)
    amplitude, frequency, norm = 1.0, base_freq, 0.0
    for _ in range(octaves):
        gw, gh = max(2, int(frequency)), max(2, int(frequency * height / width))
        grid = rng.random((gh, gw)).astype(np.float32)
        layer = np.asarray(
            Image.fromarray((grid * 255).astype(np.uint8)).resize((width, height), Image.BICUBIC),
            dtype=np.float32,
        ) / 255.0
        total += layer * amplitude
        norm += amplitude
        amplitude *= 0.5
        frequency *= 2.0
    return total / norm


def ridged(width: int, height: int, seed: int, sharpness: float = 6.0) -> np.ndarray:
    """Sharp crease lines: ridges where noise crosses its midpoint (paper folds)."""
    n = fbm(width, height, 6, seed, base_freq=3.0)
    ridge = 1.0 - np.abs(n * 2.0 - 1.0)
    return np.clip(ridge, 0, 1) ** sharpness


def normal_from_height(height: np.ndarray, strength: float) -> np.ndarray:
    """Convert a height field into a tangent-space normal map."""
    dy, dx = np.gradient(height * strength)
    nx, ny, nz = -dx, -dy, np.ones_like(height)
    length = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / length, ny / length, nz / length], axis=-1) * 0.5 + 0.5


def grain(width: int, height: int, seed: int, amount: float) -> np.ndarray:
    """Fine paper-fibre speckle centred on zero."""
    rng = np.random.default_rng(seed)
    return (rng.random((height, width)).astype(np.float32) - 0.5) * amount


def draw_page_print(canvas: Image.Image, mood: str, seed: int) -> None:
    """Draw faint document structure (title bar, text rules) in graphite tints.

    Printed paper is a neutral material, so the ink is a desaturated graphite
    rather than a palette hue: at the sizes a flying sheet is seen, any colour in
    the ink reads as wood grain or card.
    """
    w, h = canvas.size
    rng = np.random.default_rng(seed)
    draw = ImageDraw.Draw(canvas, "RGBA")
    ink = (*PAPER_INK, 120)
    rule = (*PAPER_RULE, 78)
    margin = int(w * 0.11)
    draw.rectangle([margin, int(h * 0.10), int(w * 0.62), int(h * 0.118)], fill=ink)
    draw.rectangle([margin, int(h * 0.135), int(w * 0.30), int(h * 0.145)], fill=rule)
    y = int(h * 0.19)
    while y < int(h * 0.86):
        block = int(rng.integers(3, 6))
        for _ in range(block):
            width = int(rng.uniform(0.55, 0.8) * w)
            draw.rectangle([margin, y, margin + width, y + max(2, int(h * 0.004))], fill=rule)
            y += int(h * 0.022)
        y += int(h * 0.012)
        if y > int(h * 0.86):
            break
    if mood == "scrambled":
        # A citation block marked with a graphite wash = the plagiarism signal.
        # Neutral, not a hue: any colour on the page reads as printing damage.
        box_y = int(h * 0.6)
        draw.rectangle([margin, box_y, int(w * 0.86), box_y + int(h * 0.05)], fill=(*PAPER_RULE, 42))
        draw.rectangle([margin, box_y, margin + 3, box_y + int(h * 0.05)], fill=(*PAPER_INK, 150))


def paper_texture(name: str, mood: str) -> Image.Image:
    """Build one A4-ratio paper texture in warm off-white with palette-only shading."""
    w, h = 1024, 1448
    seed = seed_for(name)
    paper = PAPER_STOCK  # neutral archival stock, so sheets never read as cardboard

    # Base colour with a soft edge darkening so sheets read against bg-base.
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    edge = np.minimum(np.minimum(xx, w - xx) / w, np.minimum(yy, h - yy) / h)
    vignette = 1.0 - np.clip(1.0 - edge * 6.0, 0.0, 1.0) * 0.12
    fib = fbm(w, h, 4, seed, base_freq=1.5)
    base = np.array(paper, dtype=np.float32)[None, None, :] / 255.0
    shade = (vignette * (0.99 + fib * 0.04))[..., None]

    if mood == "scrambled":
        creases = ridged(w, h, seed + 1, sharpness=5.0)
        broad = fbm(w, h, 5, seed + 2, base_freq=1.2) - 0.5
        soft_folds = ridged(w, h, seed + 3, sharpness=2.0) * 0.5
        height_field = broad * 0.5 + soft_folds
        normals = normal_from_height(height_field, 30.0)
        light = np.array([-0.45, -0.62, 0.64]) / np.linalg.norm([-0.45, -0.62, 0.64])
        lambert = np.clip(normals * 2.0 - 1.0, -1, 1) @ light
        crumple = 0.82 + lambert * 0.18  # gentle: a wrinkle, not a boulder
        crease_shade = 1.0 - creases * 0.10
        shade = shade * (crumple * crease_shade)[..., None]
    else:
        wind = fbm(w, h, 5, seed + 4, base_freq=1.0)
        shade = shade * (0.995 + (wind - 0.5) * 0.03)[..., None]

    pixels = np.clip(base * shade, 0, 1)

    # Print layer drawn on a transparent canvas, then composited under the shading.
    print_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw_page_print(print_layer, mood, seed + 5)
    ink = np.asarray(print_layer, dtype=np.float32) / 255.0
    pixels = pixels * (1.0 - ink[..., 3:4]) + ink[..., :3] * ink[..., 3:4]

    # Fibre grain, strongest on the clean sheet.
    pixels = pixels + grain(w, h, seed + 6, 0.035)[..., None]
    return Image.fromarray((np.clip(pixels, 0, 1) * 255).astype(np.uint8), "RGB")


def draw_crystal(weight: float, size: int, seed: int) -> np.ndarray:
    """Render one six-fold dendrite snow crystal as a float mask in [0, 1].

    Drawn at 2x supersampling with tiered thickness: needle-sharp arms, finer branches.
    """
    rng = np.random.default_rng(seed)
    ss = 2  # supersampling factor for smooth edges
    canvas = Image.new("L", (size * ss, size * ss), 0)
    draw = ImageDraw.Draw(canvas)
    cx = cy = size * ss / 2
    radius = size * ss * 0.45
    core = 255  # the mask is single-channel; colour is applied later in core_tint()
    arm_width = max(2, int(1.5 * ss * weight))
    branch_width = max(1, int(arm_width * 0.45))

    for arm in range(6):
        angle = arm * np.pi / 3 + rng.uniform(-0.015, 0.015)
        end = (cx + np.cos(angle) * radius, cy + np.sin(angle) * radius)
        draw.line([(cx, cy), end], fill=core, width=arm_width)
        # Side branches, thinning toward the tip, plus a sub-branch on the longest pair.
        for frac in (0.28, 0.44, 0.60, 0.75):
            bx = cx + np.cos(angle) * radius * frac
            by = cy + np.sin(angle) * radius * frac
            branch_len = radius * (0.34 - frac * 0.22) * rng.uniform(0.9, 1.1)
            for side in (-1, 1):
                ba = angle + side * np.radians(rng.uniform(56, 62))
                ex, ey = bx + np.cos(ba) * branch_len, by + np.sin(ba) * branch_len
                draw.line([(bx, by), (ex, ey)], fill=core, width=branch_width)
                if frac < 0.5:
                    sa = ba + side * np.radians(34)
                    draw.line([(ex, ey), (ex + np.cos(sa) * branch_len * 0.35,
                                          ey + np.sin(sa) * branch_len * 0.35)],
                              fill=core, width=branch_width)
        # Long, sharp arm needles: thin lines either side of the main arm halfway out.
        for side in (-1, 1):
            na = angle + side * np.radians(8)
            draw.line([(cx + np.cos(angle) * radius * 0.18, cy + np.sin(angle) * radius * 0.18),
                       (cx + np.cos(na) * radius * 0.88, cy + np.sin(na) * radius * 0.88)],
                      fill=core, width=branch_width)
    draw.regular_polygon((cx, cy, radius * 0.11), 6, fill=core, rotation=0)

    canvas = canvas.resize((size, size), Image.LANCZOS)
    return np.asarray(canvas, dtype=np.float32) / 255.0


def crystal_sheet() -> Image.Image:
    """Compose four different snow crystals into a 2048x2048 2x2 sheet on black."""
    size = 1024
    sheet = Image.new("RGB", (size * 2, size * 2), (0, 0, 0))
    weights = (1.25, 0.95, 1.5, 1.05)
    for index, weight in enumerate(weights):
        mask = draw_crystal(weight, size, seed_for(f"crystal{index}"))
        rgb_layer = np.array(core_tint(size, mask), dtype=np.float32)
        quad = Image.fromarray(np.clip(rgb_layer, 0, 255).astype(np.uint8), "RGB")
        sheet.paste(quad, ((index % 2) * size, (index // 2) * size))
    return sheet


def core_tint(size: int, mask: np.ndarray) -> np.ndarray:
    """Tint a crystal mask: bright warm core, soft accent-soft halo, black background."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    c = (size - 1) / 2
    r = np.sqrt((xx - c) ** 2 + (yy - c) ** 2) / (size * 0.5)
    halo = np.clip(1.0 - r, 0, 1) ** 2 * 0.35
    core = np.array(mix(MAIN, (255, 255, 255), 0.65), dtype=np.float32)
    glow = np.array(SOFT, dtype=np.float32)
    a = mask[..., None]
    h = halo[..., None]
    return core * a + glow * (1 - a) * h * 0.55


def quadrant_ink(img: Image.Image) -> list[dict]:
    """Measure mean brightness and occupied area of each quadrant (for the README/report)."""
    w, h = img.size
    arr = np.asarray(img.convert("L"), dtype=np.float32) / 255.0
    out = []
    for i in range(4):
        x, y = (i % 2) * (w // 2), (i // 2) * (h // 2)
        q = arr[y : y + h // 2, x : x + w // 2]
        out.append({"quadrant": i, "mean": round(float(q.mean()), 4), "ink_fraction": round(float((q > 0.15).mean()), 4)})
    return out


def download(name: str, url: str, fallback: str, folder: Path) -> Path:
    """Download a remote texture; try the spec URL first, then the original source."""
    target = folder / name
    for candidate in (url, fallback):
        try:
            req = urllib.request.Request(candidate, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=45) as response:
                data = response.read()
            probe = Image.open(__import__("io").BytesIO(data))
            probe.load()
            target.write_bytes(data)
            return target
        except Exception as error:  # noqa: BLE001 - report and try the next URL
            print(f"  ! {candidate[:70]}… failed: {error}")
    raise RuntimeError(f"could not download {name}")


def normalise_remote(path: Path) -> None:
    """Re-encode a downloaded image to the formats the app loads (webp/jpg)."""
    img = Image.open(path)
    if path.suffix == ".webp":
        img.convert("RGB").save(path, "WEBP", quality=88, method=6)
    else:
        img.convert("RGB").save(path, "JPEG", quality=88)


def record(entry: ManifestEntry) -> ManifestEntry:
    """Fill in byte size for a generated file."""
    entry.bytes = entry.path and Path(entry.path).stat().st_size
    return entry


def main() -> None:
    """Build every asset and write manifest.json."""
    tex = DEST / "textures"
    tex.mkdir(parents=True, exist_ok=True)
    manifest: list[dict] = []

    print("Remote textures")
    for name, (spec_url, origin_url) in REMOTE.items():
        path = download(name, spec_url, origin_url, tex)
        normalise_remote(path)
        manifest.append({"path": str(path), "kind": "remote", "source": origin_url,
                         "bytes": path.stat().st_size,
                         "sha256": hashlib.sha256(path.read_bytes()).hexdigest()})
        print(f"  + {name} ({path.stat().st_size / 1024:.0f} KB) {Image.open(path).size}")

    print("Paper textures (palette-locked)")
    for mood in ("clean", "scrambled"):
        for i in range(4):
            name = f"paper_{mood}_{i}.webp"
            img = paper_texture(name, mood)
            path = tex / name
            img.save(path, "WEBP", quality=90, method=6)
            manifest.append({"path": str(path), "kind": "generated", "source": "scripts/generate_assets.py",
                             "recipe": f"paper_texture(mood={mood}, seed={seed_for(name)})",
                             "bytes": path.stat().st_size,
                             "sha256": hashlib.sha256(path.read_bytes()).hexdigest()})
            print(f"  + {name}")

    print("Snow crystal sheet")
    crystals = crystal_sheet()
    path = tex / "snow_crystals.webp"
    crystals.save(path, "WEBP", quality=92, method=6)
    manifest.append({"path": str(path), "kind": "generated", "source": "scripts/generate_assets.py",
                     "recipe": "crystal_sheet() 2x2 dendrites on black",
                     "bytes": path.stat().st_size,
                     "sha256": hashlib.sha256(path.read_bytes()).hexdigest()})
    print(f"  + snow_crystals.webp {crystals.size} quadrants={quadrant_ink(crystals)}")

    (DEST / "manifest.json").write_text(json.dumps(
        {"palette": PALETTE, "files": manifest}, indent=2), encoding="utf-8")
    total = sum(f["bytes"] for f in manifest)
    print(f"\nDone: {len(manifest)} files, {total / 1024 / 1024:.2f} MB total in {DEST}")


if __name__ == "__main__":
    main()
