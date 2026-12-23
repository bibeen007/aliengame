"""Bundle the local 005C assets, Three.js and the C++ reactor into one file."""
import base64
import html
import json
import os
from pathlib import Path
import struct
import subprocess
import zlib

os.chdir(Path(__file__).resolve().parent)
DATA = Path("../datasrc")
DIST = Path("dist")
NPM = Path("node_modules")


def b64(raw):
    return base64.b64encode(raw).decode("ascii")


def outpost():
    # Teeworlds DATA v4, little endian. Only the trusted Outpost layout is supported.
    raw = (DATA / "aliengame/alien_outpost.map").read_bytes()

    def ints(offset, count):
        return struct.unpack_from(f"<{count}i", raw, offset)

    version, _, _, types, items, blobs, size, _ = ints(4, 8)
    assert raw[:4] == b"DATA" and version == 4
    start = 36 + 12*types
    offsets = ints(start, items)
    chunks = ints(start+items*4, blobs)
    start += (items+blobs*2)*4
    records = {}
    for off in offsets:
        key, length = ints(start+off, 2)
        records.setdefault(key >> 16, []).append(ints(start+off+8, length//4))

    def blob(idx):
        return zlib.decompress(raw[start+size+chunks[idx]:])

    images = [blob(i[4]).rstrip(b"\0").decode() for i in records[2]]
    result = dict(quads=[], tiles=[])
    for group in records[4]:
        for layer in records[5][group[5]:group[5]+group[6]]:
            if layer[1] == 3:
                for q in struct.iter_unpack("<38i", blob(layer[5])):
                    assert q[34] == q[36] == -1
                    result["quads"].append([images[layer[6]], *group[3:5],
                                            *q[:8], *q[26:34], q[13]])
            else:
                assert layer[1:2] == (2,) and layer[3:6] == (4, 270, 120)
                cells = bytearray()
                for idx, flags, repeat, _ in struct.iter_unpack("4B", blob(layer[14])):
                    assert layer[6] & 1 or not flags & ~4, "Unexpected UV transform"
                    cells.extend([idx]*(repeat+1))
                assert len(cells) == 270*120
                if layer[6] & 1:
                    (DIST / "collision.bin").write_bytes(cells)
                    result["collision"] = b64(cells)
                else:
                    assert images[layer[13]] == "ao_hull"
                    result["tiles"].append(b64(cells))
    assert len(result["tiles"]) == 2 and "collision" in result
    return result


def voice_banks():
    # assets/voices/<profile>/<event>/<take>.wav. No requests at runtime.
    banks = {}
    for path in sorted(Path("assets/voices").glob("*/*/*.wav")):
        profile, event = path.parts[2:4]
        banks.setdefault(profile, {}).setdefault(event, []).append(b64(path.read_bytes()))
    return banks


def make_assets():
    images = {name: f"mapres/{name}.png" for name in ("ao_hull","ao_relay","ao_sky","ao_spires")}
    images.update(arm="../web/assets/arm.png", supplies="../web/assets/supplies.png", launcher="../web/assets/launcher.png", blaster="../web/assets/blaster.png", gum="../web/assets/gum.png", particles="particles.png", flux="arsenal/flux.png", volt="characters/volt.png", feet="skins/feet/ag_volt.png",
                  hands="skins/hands/ag_volt.png", combat="arsenal/combat.png")
    sounds = {}
    for path in sorted(Path("assets/effects").glob("*-*.wav")):
        name = path.stem.rsplit("-", 1)[0]
        sounds.setdefault(name, []).append(b64(path.read_bytes()))
    for key, name in dict(jump="foley_foot_left", air="foley_dbljump",
                          reject="hook_noattach").items():
        sounds[key] = [b64(subprocess.check_output([
            "ffmpeg", "-loglevel", "error", "-i", DATA / f"audio/{name}-01.wv",
            "-ar", "24000", "-ac", "1", "-f", "wav", "pipe:1"]))]
    return dict(map=outpost(), voices=voice_banks(), wasm=b64((DIST / "engine.wasm").read_bytes()), sounds=sounds,
                images={k:"data:image/png;base64,"+b64((DATA/v).read_bytes()) for k,v in images.items()})


def bundle():
    assets = make_assets()
    sdk = Path(json.loads(subprocess.check_output([os.getenv("ZIG","zig"), "env"]))["lib_dir"])
    licenses = [Path("../license.txt"), NPM/"three/LICENSE", NPM/"@fontsource/barlow/LICENSE",
                NPM/"@fontsource/bangers/LICENSE", sdk/"libc/musl/COPYRIGHT", sdk/"libc/wasi/libc-bottom-half/cloudlibc/LICENSE",
                *sorted((sdk/"libc/wasi").glob("LICENSE*"))]
    notices = "\n\n".join(f.read_text() for f in licenses)
    css = Path("style.css").read_text()
    for font, weight in (("bangers",400),("barlow",700)):
        font_file = NPM / f"@fontsource/{font}/files/{font}-latin-{weight}-normal.woff2"
        css = css.replace(f"__{font}__",b64(font_file.read_bytes()))
    js = subprocess.check_output([NPM/".bin/esbuild", "game.js", "--bundle", "--format=iife",
                                  "--target=es2020", "--minify", "--legal-comments=inline"]).decode()
    page = Path("index.html").read_text().replace("__LICENSES__",html.escape(notices))
    page = page.replace("__STYLE__",css).replace("__ASSETS__",json.dumps(assets,separators=(",",":")))
    page = page.replace("__SCRIPT__", js.replace("</script", "<\\/script"))
    (DIST/"AlienGame.html").write_text(page)
    (DIST/"index.html").write_text(page)


if __name__ == "__main__":
    bundle()
