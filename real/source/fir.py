"""Three light fir trees, one unit high: rings of drooping branches, each a folded card with a painted twig (fir.png)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import numpy as np
fresh(3); random.seed(11); W, H = 1024, 512; img = np.zeros((H, W, 4), np.float32); img[..., :3] = (.05, .10, .06)
def stroke(x0, y0, x1, y1, w, c):
    a, b = max(0, int(min(x0, x1) - w - 1)), min(W, int(max(x0, x1) + w + 2)); d, e = max(0, int(min(y0, y1) - w - 1)), min(H, int(max(y0, y1) + w + 2))
    if a >= b or d >= e: return
    Y, X = np.mgrid[d:e, a:b]; L = max(1e-6, (x1 - x0) ** 2 + (y1 - y0) ** 2); t = np.clip(((X - x0) * (x1 - x0) + (Y - y0) * (y1 - y0)) / L, 0, 1)
    k = np.clip(w * (1 - .55 * t) + .5 - np.hypot(X - x0 - t * (x1 - x0), Y - y0 - t * (y1 - y0)), 0, 1)[..., None]; r = img[d:e, a:b]; r[..., :3] = r[..., :3] * (1 - k) + np.array(c) * k; r[..., 3:] = np.maximum(r[..., 3:], k)
def twig(x, y, a, l, w):
    n = int(l / 5)
    for i in range(n):
        t = i / n; px, py = x + math.cos(a) * l * t, y + math.sin(a) * l * t; g = random.uniform(.7, 1.25); q = 34 * (1 - .45 * t) * random.uniform(.8, 1.1)
        for s in (-1, 1): b = a + s * random.uniform(.65, 1.0); stroke(px, py, px + math.cos(b) * q, py + math.sin(b) * q, 3.3, (.055 * g, .155 * g, .075 * g))
    stroke(x, y, x + math.cos(a) * l, y + math.sin(a) * l, w, (.13, .075, .045))
twig(6, H / 2, 0, W - 50, 7)
for i in range(15):
    x = 40 + i * 60; l = (H * .47) * (1 - (x / W) ** 1.7) * min(1, .55 + x / 260)
    for s in (-1, 1): twig(x + random.uniform(-14, 14), H / 2, s * random.uniform(.72, .9), l * 1.12, 3.5)
srgb = np.where(img[..., :3] < .0031308, img[..., :3] * 12.92, 1.055 * np.maximum(img[..., :3], 1e-6) ** (1 / 2.4) - .055); px = np.dstack([srgb, img[..., 3]])
im = bpy.data.images.new('fir', W, H, alpha=True); im.pixels.foreach_set(px.astype(np.float32).ravel()); im.filepath_raw = os.path.join(OUT, 'fir.png'); im.file_format = 'PNG'; im.save()
out = []
for n in range(3):
    v, f, uv = [], [], []
    rings = 17 + n
    for i in range(rings):
        h = .1 + .86 * (i / (rings - 1)) ** .92; R = .30 * (1 - h) ** .8 + .035; m = max(4, round(9 - 5 * h)); off = random.random() * 6
        for j in range(m):
            a = off + j / m * math.tau + random.uniform(-.18, .18); L = R * random.uniform(.85, 1.15); w = L * .56 + .02; S = 4; base = len(v); lift = random.uniform(.0, .12)
            for s in range(S + 1):
                t = s / S; r = L * t; y = h + L * (lift + .30 * t - .85 * t * t)
                for q in (-1, 0, 1): v.append(at(math.cos(a) * r - math.sin(a) * q * w / 2, y - abs(q) * w * .16, math.sin(a) * r + math.cos(a) * q * w / 2)); uv.append((t, .5 + q * .5))
            for s in range(S):
                for q in (0, 1): k = base + s * 3 + q; f.append((k, k + 3, k + 4, k + 1))
    o = mesh('fir', v, f, 'fir'); lay = o.data.uv_layers.new(name='UVMap')
    for l in o.data.loops: lay.data[l.index].uv = uv[l.vertex_index]
    for p in o.data.polygons:
        if p.normal.z < 0: p.flip()
    t = lathe('trunk', [(0, 0), (.018, 0), (.012, .5), (.002, 1), (0, 1)], 'trunk', 0, 0, 0, 10); out.append(join([o, t], 'fir%d' % n))
export('fir.glb', out)
