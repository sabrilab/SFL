"""Coupes du col : python coupes.py <geo.json> <sortie.png> [maillot.npz]  (demi-plans autour de l'axe du cou, peau en rouge, maillot en noir, bord-côte en bleu)"""
import sys, json, numpy as np
from PIL import Image, ImageDraw
G = json.load(open(sys.argv[1])); AXE = -.010
def segs(P, T, th):
    d = np.array([np.sin(th), 0, np.cos(th)]); nrm = np.array([np.cos(th), 0, -np.sin(th)]); Q = P - [0, 0, AXE]; s = Q @ nrm; A = []
    for i, j in ((0, 1), (1, 2), (2, 0)):
        a, b = T[:, i], T[:, j]; k = (s[a] * s[b] < 0); t = s[a] / (s[a] - s[b] + 1e-30); A.append((k, Q[a] + (Q[b] - Q[a]) * t[:, None]))
    L = []
    for f in range(len(T)):
        pts = [A[e][1][f] for e in range(3) if A[e][0][f]]
        if len(pts) == 2 and (pts[0] @ d > 0 or pts[1] @ d > 0): L.append(((pts[0] @ d, pts[0][1]), (pts[1] @ d, pts[1][1])))
    return L
TH = [0, 12, 25, 40, 60, 90, 120, 150, 165, 180]; W, H, E = 470, 500, 3300; im = Image.new('RGB', (W * 5, H * 2), 'white')
mesh = {n: (np.array(G[n]['v']).reshape(-1, 3), np.array(G[n]['t']).reshape(-1, 3)) for n in ('Bola_tete', 'Bola_maillot', 'Bola_chair') if n in G}; N0 = None
if len(sys.argv) > 3: d = np.load(sys.argv[3]); mesh['Bola_maillot'] = (d['v'], d['t']); N0 = int(sys.argv[4]) if len(sys.argv) > 4 else None
for k, a in enumerate(TH):
    pan = Image.new('RGB', (W, H), 'white'); dr = ImageDraw.Draw(pan); tr = lambda r, y: (25 + r * E, H - 15 - (y - 1.405) * E)
    for n, c in (('Bola_chair', (230, 150, 60)), ('Bola_tete', (220, 40, 40)), ('Bola_maillot', (0, 0, 0))):
        if n not in mesh: continue
        P, T = mesh[n]; T = T[(P[T][:, :, 1].max(1) > 1.38) & (P[T][:, :, 1].min(1) < 1.57)]
        if n == 'Bola_maillot' and N0 is not None:
            for (p, q) in segs(P, T[T.min(1) >= N0], np.radians(a)): dr.line([tr(*p), tr(*q)], fill=(30, 90, 230), width=2)
            T = T[T.min(1) < N0]
        for (p, q) in segs(P, T, np.radians(a)): dr.line([tr(*p), tr(*q)], fill=c, width=2)
    dr.text((8, 6), f'{a} deg', fill=(0, 0, 0))
    for y in (1.42, 1.44, 1.46, 1.48, 1.50, 1.52, 1.54): dr.line([tr(0, y), tr(.004, y)], fill=(120, 120, 120)); dr.text((2, tr(0, y)[1] - 12), f'{y:.2f}', fill=(120, 120, 120))
    for r in (.02, .04, .06, .08, .10, .12): dr.line([tr(r, 1.405), tr(r, 1.408)], fill=(120, 120, 120)); dr.text((tr(r, 1.405)[0] - 8, H - 13), f'{r:.2f}', fill=(120, 120, 120))
    dr.rectangle([0, 0, W - 1, H - 1], outline=(200, 200, 200)); im.paste(pan, ((k % 5) * W, (k // 5) * H))
im.save(sys.argv[2])
