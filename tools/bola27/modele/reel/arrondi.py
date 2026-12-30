"""Le bas du maillot en arrondi (30/12, l'image de Bola, même zone à la même échelle : l'ourlet part bas sur la hanche et remonte de 3 cm vers le devant ;
juges : « un ourlet bas trop droit », « il ne se casse pas sur la hanche »). S'ajoute à chute.py : la hanche descend encore de `cote`, le devant remonte de `devant`.
La même courbe est dans MAILLOT et SHORT (`chuteB`, joueur-sculpte.js) : la couture la suit, son ombre tombe sur le short.
    python arrondi.py <dossier des pièces : maillot, short> [cote=0.012] [devant=0.010]   (réécrit maillot.npz)"""
import sys, numpy as np
from blouse import doux, tourner
D = sys.argv[1]; C, F = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .012), (3, .010))]
def plus(x, z): r = np.maximum(np.hypot(x, z + .012), 1e-4); s, c = x / r, (z + .012) / r; return C * s ** 2 - F * np.maximum(c, 0) ** 2
def f(v): x, y, z = v.T; k = doux(-y, -.985, -.925) * (np.abs(x) < .23); return np.stack([x, y - plus(x, z) * k, z], 1)
d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); w = f(v); q = tourner(f, v, d['n'].astype(float), 4e-4)
s = np.load(f'{D}/short.npz')['v'].astype(float); tour = lambda p: np.arctan2(p[:, 0], p[:, 2] + .012); ray = lambda p: np.hypot(p[:, 0], p[:, 2] + .012)
# plus bas, le short est plus large : le bas du maillot reste à 7 mm de lui dehors, 4 mm dedans (rayon du short lu à la hauteur du point)
s = s[(s[:, 1] > .84) & (s[:, 1] < .96) & (np.abs(s[:, 0]) < .25)]; ts, rs = tour(s), ray(s); bas = (w[:, 1] < .955) & (np.abs(w[:, 0]) < .23)
env = (q * np.stack([w[:, 0], 0 * w[:, 0], w[:, 2] + .012], 1)).sum(1) < 0; tw, rw = tour(w), ray(w); pousse = np.zeros(len(w))
for i in np.where(bas)[0]:
    k = (np.abs((ts - tw[i] + np.pi) % (2 * np.pi) - np.pi) < .13) & (np.abs(s[:, 1] - w[i, 1]) < .014)
    if k.any(): pousse[i] = max(np.quantile(rs[k], .9) + (.004 if env[i] else .007) - rw[i], 0)
for _ in range(2): pousse[bas] = [np.average(pousse[bas], weights=np.exp(-((np.abs((tw[bas] - tw[i] + np.pi) % (2 * np.pi) - np.pi) / .16) ** 2 + ((w[bas, 1] - w[i, 1]) / .012) ** 2))) for i in np.where(bas)[0]]
m = 1 + pousse * doux(-w[:, 1], -.955, -.925) / np.maximum(rw, 1e-4); w[:, 0] *= m; w[:, 2] = (w[:, 2] + .012) * m - .012
d['v'] = w.astype(d['v'].dtype); d['n'] = q.astype(d['n'].dtype); np.savez(f'{D}/maillot.npz', **d)
print('arrondi : %.1f mm au plus, écarté du short de %.1f mm au plus ; bas du maillot de %.3f à %.3f' % (1e3 * np.linalg.norm(w - v, axis=1).max(), 1e3 * pousse.max(), w[bas, 1].min(), w[bas & (np.abs(tw) < .1), 1].min()))
