"""One-shot sound design. Seconds, Hz, amplitude. No external sound library."""
import numpy as np
from scipy import signal
from scipy.io import wavfile

# Layer names with a matching original keep that recording in the foreground.
DURATIONS = dict(boink=.43, swing=.15, wobble=.23, plop=.30, splatch=.30,
                 ploc=.30, empty=.30, inflate=.21, ploing=.21, deflate=.19,
                 ready=.19, zip=.22, stick=.15, stretch=.21, retract=.17,
                 fwoop=.245, slap=.182, hiss=.63, squeal=.34, kablopop=.49, hollow=.233, heal=.36, pellets=.27, pod=.32)


def render(root, name, rate, rng, pitch):
    n = round(rate * DURATIONS[name])
    t = np.arange(n) / rate
    out = np.zeros(n)

    def tone(delay, length, freqs, level, bend=0, flutter=0):
        u = np.clip((t - delay) / length, 0, 1)
        f = np.interp(u, np.linspace(0, 1, len(freqs)), freqs)
        f *= 1 + bend * np.sin(2*np.pi*u*flutter) * (1-u)
        phase = np.cumsum(f * (2*np.pi*pitch/rate))
        env = np.minimum(1, u * 22) * (1-u)**1.35
        out[:] += level * env * (np.sin(phase) + .16*np.sin(phase*2 + .4))

    def air(delay, length, band, level, peak=.12):
        u = np.clip((t - delay) / length, 0, 1)
        filt = signal.butter(2, band, 'bandpass', fs=rate, output='sos')
        hiss = signal.sosfilt(filt, rng.normal(size=n))
        env = np.interp(u, [0, peak, 1], [0, 1, 0])**1.65
        out[:] += level * env * hiss

    def drops(count, start, end, level):
        for delay in rng.uniform(start, end, count):
            f = rng.uniform(350, 1200)
            tone(delay, rng.uniform(.025, .064), [f*.62, f*1.9, f*2], level)

    if name == 'heal':
        for i, f in enumerate([523,659,784]): tone(i*.069,.213,[f*.77,f,f,f],.21,.05,2)
    elif name == 'pellets':
        for i in range(4): tone(i*.045,.119,[236,533+i*151,415],.22)
    elif name == 'pod':
        tone(0,.31,[113,198,430,335,612],.31,.23,3)
        drops(3,.07,.18,.09)
    elif name == 'boink':
        tone(0, .14, [300, 72, 55], .41)
        tone(.025, .32, [142, 380, 155, 240], .16, .48, 3)
    elif name == 'swing':
        air(0, .145, [240, 3300], .65, .56)
        tone(.025, .125, [240, 620, 225, 82], .17)
    elif name == 'wobble':
        tone(0, .23, [195, 128, 217], .32, .61, 3.3)
        tone(.012, .17, [430, 235, 460], .08, .53, 2.7)
    elif name == 'plop':
        tone(0, .095, [153, 500, 165], .24)
        drops(2, .012, .04, .08)
    elif name == 'splatch':
        air(.004, .113, [400, 3200], .33)
        drops(7, .012, .107, .112)
    elif name == 'ploc':
        tone(0, .079, [612, 170, 227], .19)
        drops(2, .02, .06, .09)
    elif name == 'empty':
        air(0, .12, [640, 2300], .19, .76)
        tone(.052, .12, [189, 417, 830], .12, .27, 3)
    elif name == 'inflate':
        air(0, .19, [520, 4100], .32, .44)
        tone(.01, .2, [118, 202, 528, 604], .33, .077, 3)
        drops(3, .085, .135, .078)
    elif name == 'ploing':
        tone(0, .195, [200, 726, 402, 619], .18, .26, 2.3)
    elif name == 'deflate':
        tone(0, .18, [471, 275, 89], .25, .25, 4)
        air(.01, .166, [450, 3000], .41)
    elif name == 'ready':
        tone(0, .10, [620, 825, 838], .25)
        tone(.057, .126, [930, 1240, 1257], .2)
    elif name == 'zip':
        air(0, .145, [900, 5300], .20, .31)
        tone(.008, .184, [240, 831, 1380, 1680], .105, .063, 4)
    elif name == 'stick':
        air(0, .095, [280, 2400], .55)
        tone(0, .092, [450, 112, 82], .34)
        drops(6, .005, .069, .14)
    elif name == 'stretch':
        tone(0, .2, [181, 277, 467, 580], .19, .17, 6)
        tone(.018, .187, [231, 356, 590], .11, .23, 4)
    elif name == 'retract':
        air(0, .141, [500, 3700], .38, .6)
        tone(0, .168, [820, 480, 155, 85], .31, .14, 3)
        drops(2, .077, .105, .095)
    elif name == 'fwoop':
        air(0, .19, [220, 2200], .43, .27)
        tone(0, .23, [82, 108, 228, 513, 910], .48, .15, 2)
        tone(.044, .15, [285, 152, 74], .31)
        drops(3, .12, .17, .10)
    elif name == 'slap':
        air(0, .123, [420, 2970], .53, .1)
        tone(0, .132, [310, 124, 83], .4)
        drops(11, .01, .106, .143)
    elif name == 'hiss':
        air(0, .61, [1900, 5300], .28, .35)
        tone(.023, .555, [174, 262, 322, 412], .058, .075, 9)
        drops(5, .083, .5, .023)
    elif name == 'squeal':
        tone(0, .149, [672, 1190, 1027, 782], .19, .16, 3)
        tone(.145, .19, [871, 1730, 1307], .23, .18, 5)
        air(.135, .082, [740, 2200], .09)
    elif name == 'kablopop':
        tone(0, .26, [285, 96, 59, 47], .71)
        air(0, .24, [120, 2100], .57, .08)
        tone(.037, .218, [107, 275, 484, 183], .41, .36, 2)
        tone(.132, .235, [208, 621, 440], .31, .28, 4)
        drops(17, .04, .203, .121)
        drops(7, .193, .411, .075)
    elif name == 'hollow':
        air(0, .12, [770, 1890], .15, .7)
        tone(.014, .149, [406, 264, 161], .22, .19, 2)
        tone(.134, .095, [345, 673, 843], .095)
    original = root / (name + '.wav')
    if original.exists():
        fs, samples = wavfile.read(original)
        assert fs == rate
        out += np.interp(np.arange(n)*pitch, np.arange(len(samples)), samples/32768, right=0)
    return np.tanh(out * 1.3)


def generate(root, rate, master, args):
    for i, name in enumerate(DURATIONS):
        for k in range(args.variants):
            rng = np.random.default_rng([args.seed, i, k])
            pitch = args.fx_pitch * (1 if not k else rng.uniform(.91, .96) if k % 2 else rng.uniform(1.04, 1.09))
            x = render(root, name, rate, rng, pitch)
            master(root / "effects" / f"{name}-{k+1}.wav", x, -18)
