"""Check a CMake portable installation and complete its distribution notices."""

import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
BINARIES = ("teeworlds.exe", "teeworlds_srv.exe", "SDL2.dll", "freetype.dll")


def check_characters(skins):
    with (skins.parent / "characters/volt.png").open("rb") as png:
        header = png.read(26)
    if header[:8] != b"\x89PNG\r\n\x1a\n" or header[16:] != struct.pack(">IIBB", 1024, 1024, 8, 6):
        raise SystemExit("Expected Volt's 4 by 4 RGBA expression atlas")

    # Check the packaged presets against the atlas layout used by RenderTee.
    sizes = {"body": (512, 512), "feet": (256, 128), "hands": (256, 128), "eyes": (256, 256)}
    for name in ("ag_volt", "ag_rift", "ag_cortex", "ag_vesper"):
        skin = json.loads((skins / (name + ".json")).read_text(encoding="utf-8"))["skin"]
        for part, size in sizes.items():
            eyes = "ag_iris" if name == "ag_vesper" else "ag_focus"
            stem = eyes if part == "eyes" else name
            if skin[part]["filename"] != stem or skin[part]["custom_colors"] is not False:
                raise SystemExit(f"Unexpected skin component: {name}/{part}")
            path = skins / part / (stem + ".png")
            with path.open("rb") as png:
                header = png.read(26)
            if (header[:8] != b"\x89PNG\r\n\x1a\n" or header[12:16] != b"IHDR" or
                    header[16:] != struct.pack(">IIBB", *size, 8, 6)):
                raise SystemExit(f"Expected an 8-bit RGBA atlas of size {size}: {path}")


def check_package(folder):
    check_characters(folder / "data/skins")
    required = [
        *BINARIES, "license.txt", "storage.cfg", "config_directory.bat",
        "data/game.png", "data/fonts/index.json", "data/fonts/DejaVuSans.ttf",
        "data/fonts/SourceHanSans.ttc", "data/maps/dm1.map", "data/maps/ctf1.map",
        "data/maps/license.txt", "data/languages/license.txt", "data/languages/index.json",
    ]
    # Compare against source assets so a missing subdirectory cannot go unnoticed.
    assets = ROOT / "datasrc"
    for source in assets.rglob("*"):
        if source.suffix.lower() in {".png", ".wv", ".map", ".ttf", ".ttc", ".json"}:
            target = folder / "data" / source.relative_to(assets)
            if source == assets / "aliengame/alien_outpost.map":
                target = folder / "data/maps/alien_outpost.map"
            if not target.is_file() or source.read_bytes() != target.read_bytes():
                raise SystemExit(f"Missing or changed asset: {target}")

    for name in required:
        path = folder / name
        if not path.is_file() or not path.stat().st_size:
            raise SystemExit(f"Missing or empty: {path}")

    for name in BINARIES:
        with (folder / name).open("rb") as binary:
            binary.seek(0x3C)
            binary.seek(int.from_bytes(binary.read(4), "little"))
            if binary.read(6) != b"PE\0\0\x64\x86":
                raise SystemExit(f"Expected an x64 PE binary: {name}")


def add_notices(folder):
    shutil.copyfile(ROOT / "datasrc/fonts/LICENSE", folder / "data/fonts/LICENSE")
    shutil.copy(ROOT / "docs/aliengame/LIRE-MOI.txt", folder)
    shutil.copy(ROOT / "docs/aliengame/Alien-Outpost.bat", folder)
    shutil.copy(ROOT / "docs/aliengame/Training.bat", folder)
    notices = folder / "licences"
    notices.mkdir(exist_ok=True)
    external = ROOT / "src/engine/external"
    shutil.copyfile(external / "wavpack/license.txt", notices / "wavpack.txt")
    for name in ("json-parser/json.h", "md5/md5.h", "pnglite/pnglite.h", "zlib/zlib.h"):
        header = (external / name).read_text(encoding="utf-8")
        notice, end, _ = header.partition("*/")
        if not end or "Copyright" not in notice:
            raise SystemExit(f"Cannot find license in {name}")
        (notices / (Path(name).stem + ".txt")).write_text(notice + end + "\n", encoding="utf-8")


def main():
    folder, = Path(sys.argv[1]).resolve().glob("*-win64")
    check_package(folder)
    add_notices(folder)
    if os.name == "nt":
        import ctypes
        for dll in ("SDL2.dll", "freetype.dll"):
            ctypes.WinDLL(str(folder / dll))
        subprocess.run([str(folder / "teeworlds_srv.exe"), "bindaddr 127.0.0.1",
                        "sv_register 0", "sv_gametype ctf", "sv_map alien_outpost", "shutdown"],
                       cwd=folder, check=True, timeout=30)
    else:
        print("Windows runtime checks skipped on this host.")


if __name__ == "__main__":
    main()
