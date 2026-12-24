#!/usr/bin/env python3
"""Leipoo korkeusmallin ja maa-alueen Helsingin kaupungin 1 m korkeusmallista (2021, CC BY 4.0) -> data/elevation.bin + data/elevation.json.
Käyttö: python3 tools/bake-elevation.py   (vaatii Pillow'n ja numpyn sekä pääsyn osoitteeseen kartta.hel.fi)
elevation.bin: 10 m ruudukko desimetreinä. elevation.json: ruudukon tiedot ja land = maa-alue 3 m ruuduissa (js/built.mjs, encodeGrid).
Mallissa on paljas maa ilman taloja, puita ja siltoja, ja meri on tasan nollassa."""
import io, json, math, os, struct, subprocess, sys
import numpy as np
from PIL import Image

ORIGIN = (60.1695, 25.0515)
M_LAT = 110574
M_LON = 111320 * math.cos(math.radians(ORIGIN[0]))
BBOX = dict(s=60.145, w=25.010, n=60.195, e=25.095)
STEP, MASK = 10, 3  # m
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
URL = 'https://kartta.hel.fi/ws/geoserver/avoindata/wcs?service=WCS&version=2.0.1&request=GetCoverage&coverageId=avoindata__Korkeusmalli_2021_1m&format=image/tiff'

def gk25(lat, lon):
    """WGS84 -> ETRS-GK25 (EPSG:3879), Krügerin sarja."""
    f = 1 / 298.257222101; n = f / (2 - f); a1 = 6378137 / (1 + n) * (1 + n * n / 4 + n ** 4 / 64)
    e = math.sqrt(f * (2 - f)); p, l = np.radians(lat), np.radians(lon - 25)
    t = np.sinh(np.arctanh(np.sin(p)) - e * np.arctanh(e * np.sin(p)))
    xi, eta = np.arctan2(t, np.cos(l)), np.arcsinh(np.sin(l) / np.hypot(t, np.cos(l)))
    N, E = xi.copy(), eta.copy()
    for k, h in enumerate((n / 2 - 2 / 3 * n ** 2 + 5 / 16 * n ** 3, 13 / 48 * n ** 2 - 3 / 5 * n ** 3, 61 / 240 * n ** 3), 1):
        N += h * np.sin(2 * k * xi) * np.cosh(2 * k * eta); E += h * np.cos(2 * k * xi) * np.sinh(2 * k * eta)
    return a1 * E + 25500000, a1 * N

lat = lambda n: ORIGIN[0] + n / M_LAT
lon = lambda x: ORIGIN[1] + x / M_LON
wx0, wx1 = (BBOX['w'] - ORIGIN[1]) * M_LON, (BBOX['e'] - ORIGIN[1]) * M_LON
wn0, wn1 = (BBOX['s'] - ORIGIN[0]) * M_LAT, (BBOX['n'] - ORIGIN[0]) * M_LAT
minx, minn = math.floor(wx0 / STEP) * STEP, math.floor(wn0 / STEP) * STEP
w, h = int((wx1 - minx) / STEP) + 2, int((wn1 - minn) / STEP) + 2

ce, cn = gk25(np.array([lat(minn), lat(minn), lat(wn1), lat(wn1)]), np.array([lon(minx), lon(wx1), lon(minx), lon(wx1)]))
e0, e1, n0, n1 = int(ce.min()) - 60, int(ce.max()) + 60, int(cn.min()) - 60, int(cn.max()) + 60
tif = subprocess.run(['curl', '-s', '-m', '110', '--fail', f'{URL}&subset=E({e0},{e1})&subset=N({n0},{n1})&scaleFactor=0.4'], capture_output=True).stdout
if not tif:
    sys.exit('korkeusmallin haku epäonnistui')
dem = np.array(Image.open(io.BytesIO(tif)), dtype='float64')
dem[(dem < -50) | ~np.isfinite(dem)] = 0
H, W = dem.shape

def blur(a, r):                      # liukuva keskiarvo kahdesti
    for _ in range(2):
        for ax in (0, 1):
            pad = [(r + 1, r) if k == ax else (0, 0) for k in (0, 1)]
            c = np.cumsum(np.pad(a, pad, mode='edge'), axis=ax); k = 2 * r + 1
            a = (np.take(c, range(k, c.shape[ax]), axis=ax) - np.take(c, range(0, c.shape[ax] - k), axis=ax)) / k
    return a

def sample(a, x, n):
    E, N = gk25(lat(n), lon(x))
    px, py = np.clip((E - e0) / (e1 - e0) * W - 0.5, 0, W - 1.001), np.clip((n1 - N) / (n1 - n0) * H - 0.5, 0, H - 1.001)
    i, j = px.astype(int), py.astype(int); u, v = px - i, py - j
    return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v

X, N = np.meshgrid(minx + np.arange(w) * STEP, minn + np.arange(h) * STEP)
# keskiarvo vain maapisteistä, jotta ranta ei painu veteen
solid = (dem > 0.12).astype('float64')
share = blur(solid, 1)
mean = np.where(share > 0.01, blur(dem * solid, 1) / np.maximum(share, 0.01), 0)
vals = np.rint(np.where(sample(share, X, N) > 0.05, sample(mean, X, N), 0) * 10).astype(int).ravel()

mw, mh = math.ceil((wx1 - wx0) / MASK), math.ceil((wn1 - wn0) / MASK)
MX, MN = np.meshgrid(wx0 + (np.arange(mw) + 0.5) * MASK, wn1 - (np.arange(mh) + 0.5) * MASK)
flat = (sample(solid, MX, MN) > 0.5).ravel().astype(int)
edges = np.flatnonzero(np.diff(np.concatenate(([0], flat, [0])))).tolist()
runs, end = [], 0
for a, b in zip(edges[::2], edges[1::2]):
    runs += [a - end, b - a, 1]; end = b

open(os.path.join(OUT, 'elevation.bin'), 'wb').write(struct.pack('<%dh' % len(vals), *vals.tolist()))
json.dump(dict(minX=minx, minN=minn, step=STEP, w=w, h=h, unit=0.1, source='Helsingin kaupunki: Korkeusmalli 2021 1 m, CC BY 4.0', land=runs), open(os.path.join(OUT, 'elevation.json'), 'w'), separators=(',', ':'))
print('ruudukko', w, 'x', h, 'max', vals.max() / 10, 'maata', round(100 * flat.mean()), '%', 'jaksoja', len(runs) // 3)
