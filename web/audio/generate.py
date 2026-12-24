# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline production only. Never invoked by the browser or the Web build."""
import argparse
import csv
import hashlib
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.interpolate import PchipInterpolator

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / "assets"
RATE = 32000
MODEL_SHA = "58afce0321b8d9c46d7cdf9c16500cc55a793b4220212dba6b70fb788b3baf06"


def master(path, x, target=-17):
    # Match active RMS and leave at least 3 dB of peak headroom.
    x = np.array(x, dtype=float)
    peak = np.max(abs(x))
    if not np.isfinite(peak) or peak < 1e-6:
        raise ValueError(path)
    rms = np.sqrt(np.mean(x[abs(x) > peak * .025] ** 2))
    x *= min(.70 / peak, 10**(target / 20) / rms)
    fade = min(len(x) // 2, RATE // 160)
    x[:32] *= np.linspace(0, 1, 32)
    x[-fade:] *= np.linspace(1, 0, fade)
    path.parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(path, RATE, np.rint(x * 32767).astype('<i2'))
    print(f"{path.stem:15} {len(x) / RATE:5.3f}s  {20*np.log10(max(abs(x))):5.1f} dBFS")


def act(raw, line, args):
    # Pitch-synchronous overlap/add. Preserve consonants and some native prosody.
    import parselmouth as pm
    from parselmouth.praat import call
    fs = 22050
    start, end = np.flatnonzero(abs(raw) > .014 * max(abs(raw)))[[0, -1]]
    raw = raw[max(0, start - 165):end + 440]
    snd = pm.Sound(raw, fs)
    pitch = snd.to_pitch(.005, 72, 360)
    f0 = pitch.selected_array['frequency']
    voiced = f0 > 0
    median = np.median(f0[voiced]) if voiced.any() else 0
    if not median:
        raise ValueError(line["name"])
    shape = np.array(line["pitch_Hz"].split(","), float)
    contour = PchipInterpolator(np.linspace(0, 1, len(shape)), shape)
    manip = call(snd, "To Manipulation", .005, 72, 360)
    tier = call(manip, "Extract pitch tier")
    call(tier, "Remove points between", 0, snd.duration)
    for t, f in zip(pitch.xs()[voiced], f0[voiced]):
        u = t / snd.duration
        hz = contour(u) * args.pitch * np.clip((f / median)**.38, .81, 1.21)
        hz *= 1 + float(line["vibrato"]) * np.sin(t * 44) * min(1, 6*u)
        call(tier, "Add point", t, hz / args.formants)
    call([tier, manip], "Replace pitch tier")
    y = call(manip, "Get resynthesis (overlap-add)").values[0]
    # Shorter vocal tract. The input duration is compensated before synthesis.
    x = signal.resample_poly(y, RATE, round(fs * args.formants))
    x = signal.sosfilt(signal.butter(2, 105, 'highpass', fs=RATE, output='sos'), x)
    # Cut the breath after the laugh and give the growl a raspy undertone.
    if line['name'] == 'ha':
        x = x[:int(len(x)*.72)]
        x *= np.linspace(1, 0, len(x))**.45
    if line['name'] == 'argh':
        x *= 1 + .5 * np.sin(np.arange(len(x))*2*np.pi*53/RATE)
    x += .32 * signal.lfilter(*signal.iirpeak(1200, 1.4, fs=RATE), x)
    return np.tanh(args.drive * x / max(abs(x)))


def voices(args):
    import onnxruntime as ort
    from piper.phonemize_espeak import EspeakPhonemizer
    from piper.phoneme_ids import phonemes_to_ids
    if hashlib.sha256(args.model.read_bytes()).hexdigest() != MODEL_SHA:
        raise ValueError("Unexpected Piper weights")
    ort.set_seed(args.seed)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    session = ort.InferenceSession(str(args.model), options, providers=['CPUExecutionProvider'])
    reader = EspeakPhonemizer()
    with (HERE / "lines.tsv").open(encoding="utf8") as sheet:
        for row in csv.DictReader(sheet, delimiter="\t"):
            if args.only_new and (ASSETS / "voices" / "volt" / row["category"] / (row["name"]+".wav")).exists():
                continue
            phones = row['phonemes'] or sum(reader.phonemize('en-us', row['line']), [])
            ids = phonemes_to_ids(list(phones))
            length = float(row["length"]) * args.formants / (1.32 * args.speed)
            data = dict(input=np.array([ids], np.int64), input_lengths=np.array([len(ids)], np.int64),
                        scales=np.array([.38, length, .16], np.float32))
            raw = session.run(None, data)[0].flatten()
            dst = ASSETS / 'voices' / 'volt' / row['category'] / (row['name'] + '.wav')
            master(dst, act(raw, row, args))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", type=Path)
    parser.add_argument("--pitch", type=float, default=1)
    parser.add_argument("--speed", type=float, default=1)
    parser.add_argument("--formants", type=float, default=1.39)
    parser.add_argument("--drive", type=float, default=1.68)
    parser.add_argument("--seed", type=int, default=816)
    parser.add_argument("--fx-pitch", type=float, default=1)
    parser.add_argument("--variants", type=int, choices=range(1, 9), default=2)
    parser.add_argument("--only-new", action="store_true", help="Generate missing voices only")
    args = parser.parse_args()
    if args.model:
        voices(args)
    if args.only_new:
        raise SystemExit(0)
    import effects
    effects.generate(ASSETS, RATE, master, args)
