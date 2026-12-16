"""Copy generated assets from D:\ai download into the frontend public folder.

Run:  python scripts/sync_assets.py

The D: folder is the single source of truth. The synced copies are gitignored,
so the app always loads them locally without committing any binaries.
"""

from __future__ import annotations

import hashlib
import shutil
from pathlib import Path

SOURCE = Path(r"D:\ai download\researchradar-assets")
TARGET = Path(__file__).resolve().parent.parent / "frontend" / "public" / "assets"


def digest(path: Path) -> str:
    """Return the SHA-256 of a file so unchanged copies are skipped."""
    return hashlib.sha256(path.read_bytes()).hexdigest()


def sync() -> int:
    """Copy every asset whose checksum differs, and report what changed."""
    if not SOURCE.exists():
        raise SystemExit(f"Missing source folder: {SOURCE}. Run: python scripts/generate_assets.py")
    copied, skipped = 0, 0
    for path in sorted(SOURCE.rglob("*")):
        if not path.is_file():
            continue
        relative = path.relative_to(SOURCE)
        destination = TARGET / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        if destination.exists() and digest(destination) == digest(path):
            skipped += 1
            continue
        shutil.copy2(path, destination)
        print(f"  -> {relative.as_posix()}")
        copied += 1
    print(f"Synced {copied} file(s), {skipped} already up to date -> {TARGET}")
    return copied


if __name__ == "__main__":
    sync()
