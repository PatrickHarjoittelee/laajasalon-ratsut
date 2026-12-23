#!/usr/bin/env python3
"""Leikkaa laukkatallenteesta yksittäiset kavioniskut: assets/kaviot.wav (12 x 0,14 s, mono 22,05 kHz).
Käyttö: ffmpeg -i tallenne.mp3 -ac 1 -ar 44100 t.wav; python3 tools/kaviot.py t.wav   (vaatii numpy ja scipy)"""
import sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import find_peaks, resample_poly

SLOT, PER_BEAT, RATE = .14, 4, 22050
rate, x = wavfile.read(sys.argv[1]); x = x / 32768
hop = int(rate * .005)
env = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x) - hop, hop)])
peaks, _ = find_peaks(env, height=np.percentile(env, 75), distance=12, prominence=np.percentile(env, 95) * .25)
groups = [[]]
for a, b in zip(peaks, [*peaks[1:], peaks[-1] + 99]):       # laukan kolme iskua ja tauko
    groups[-1].append(a * hop)
    if (b - a) * .005 > .15: groups.append([])
groups = [g for g in groups if len(g) == 3]
out = []
for beat in range(3):
    cuts = []
    for g in groups:
        near = x[max(0, g[beat] - int(.03 * rate)):g[beat] + int(.02 * rate)]
        start = max(0, g[beat] - int(.03 * rate)) + int(np.argmax(np.abs(near) > np.abs(near).max() * .1)) - int(.002 * rate)
        length = int((.13 if beat == 2 else min(.085, (g[beat + 1] - g[beat]) / rate - .012)) * rate)
        s = x[start:start + length].copy(); lead, tail = int(.0015 * rate), int(.025 * rate)
        s[:lead] *= np.linspace(0, 1, lead); s[-tail:] *= np.linspace(1, 0, tail) ** 2
        cuts.append((np.abs(s).max(), s))
    for peak, s in sorted(cuts, key=lambda c: -c[0])[:PER_BEAT]:       # voimakkaimmat = vähiten taustaa
        low = resample_poly(s, 1, 2); low *= .89 / np.abs(low).max()
        slot = np.zeros(round(SLOT * RATE)); slot[:len(low)] = low[:len(slot)]; out.append(slot)
target = Path(__file__).resolve().parent.parent / 'assets' / 'kaviot.wav'
wavfile.write(target, RATE, (np.concatenate(out).clip(-1, 1) * 32767).astype(np.int16))
print(len(groups), 'laukka-askelta,', len(out), 'iskua,', target.stat().st_size, 'tavua')
