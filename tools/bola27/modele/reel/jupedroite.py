"""Le bas du maillot tombe droit (30/12, jurys 72 à 76 : « gonflé en bouée au-dessus de l'ourlet », « un ourlet évasé et rigide »). Sous le pli de la taille, la jupe se creusait puis s'ouvrait d'un coup
de 18 mm sur les côtés, à 3 cm de l'ourlet ; sur l'image de Bola, elle s'évase d'un trait droit, du pli à l'ourlet. L'ourlet ne bouge pas (le short reste couvert).
    python jupedroite.py <dossier des pièces> [part=0.85] [haut=1.000] [ourlet=0.925]   (après pli.py et tombe.py ; réécrit maillot.npz)"""
import sys, numpy as np
D = sys.argv[1]; K, YH, YB = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .85), (3, 1.000), (4, .925))]
d = dict(np.load(f'{D}/maillot.npz')); V = d['v'].astype(float); T = d['t']; ZC = -.012; x, y, z = V.T; r = np.hypot(x, z - ZC); th = np.arctan2(x, z - ZC); n = d['n'].astype(float)
dehors = (n[:, 0] * np.sin(th) + n[:, 2] * np.cos(th)) > .2; NA, YS = 72, np.linspace(.915, 1.015, 21); A = (np.arange(NA) + .5) / NA * 2 * np.pi - np.pi; M = np.zeros((NA, len(YS)))
ok = dehors & (np.abs(x) < .20) & (y > .90) & (y < 1.03)
for i, a in enumerate(A):
    e = (th[ok] - a + np.pi) % (2 * np.pi) - np.pi
    for j, h in enumerate(YS): w = np.exp(-(e / .11) ** 2 - ((y[ok] - h) / .0055) ** 2) + 1e-12; M[i, j] = (w * r[ok]).sum() / w.sum()
jh, jb = np.abs(YS - YH).argmin(), np.abs(YS - YB).argmin(); u = np.clip((YH - YS) / (YH - YB), 0, 1)[None]; but = M[:, jh:jh + 1] * (1 - u) + M[:, jb:jb + 1] * u; G = np.clip((but - M) * (u > 0) * (u < 1), 0, .014) * K
k = np.array([.2, .6, .2]); G = sum(k[q] * np.roll(G, q - 1, 0) for q in range(3)); G[:, 1:-1] = .25 * G[:, :-2] + .5 * G[:, 1:-1] + .25 * G[:, 2:]
print('côté : avant', (M[NA * 3 // 4] * 1000).round(1)[::3], 'ajout', (G[NA * 3 // 4] * 1000).round(1)[::3], '; devant : ajout', (G[NA // 2] * 1000).round(1)[::3])
f = (th + np.pi) / (2 * np.pi) * NA - .5; i0 = np.floor(f).astype(int); fi = f - i0; g = np.clip((y - YS[0]) / (YS[1] - YS[0]), 0, len(YS) - 1.001); j0 = g.astype(int); fj = g - j0
B = lambda i, j: G[i % NA, j]; h = (B(i0, j0) * (1 - fi) + B(i0 + 1, j0) * fi) * (1 - fj) + (B(i0, j0 + 1) * (1 - fi) + B(i0 + 1, j0 + 1) * fi) * fj; h *= (y < YS[-1]) & (y > YS[0]) & (np.abs(x) < .215)
def normales(P):
    F = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); _, i = np.unique(np.round(V, 5), axis=0, return_inverse=True); i = i.ravel() * 2 + dehors; q = np.zeros((i.max() + 1, 3)); [np.add.at(q, i[T[:, c]], F) for c in range(3)]; q = q[i]; return q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-12)
W = V.copy(); W[:, 0] += np.sin(th) * h; W[:, 2] += np.cos(th) * h; n0, n1 = normales(V), normales(W); m = ((y < 1.02) & (np.abs(x) < .215))[:, None]; q = np.where(m, n + (n1 - n0) * np.sign((n0 * n).sum(1, keepdims=True)), n)
q /= np.linalg.norm(q, axis=1, keepdims=True)
# (jury 77 : « des facettes, des éclats clairs sur la hanche ») sous le pli, la lumière se lisse : la moyenne des voisins de la même face sur 15 mm ; le bord du pli et l'ourlet gardent la leur
from blouse import doux, tour
sous = y - (1.018 + .0170 * np.sin(tour(x, z) + 2.4) + .0080 * np.sin(2 * tour(x, z) + 1.2) + .0024 * np.sin(5 * tour(x, z) + 2.)); part = .95 * doux(-sous, .010, .026) * doux(y, .921, .932) * (np.abs(x) < .215); I = np.where(part > .01)[0]; Z = np.where((y < 1.03) & (y > .915) & (np.abs(x) < .23))[0]; lis = q.copy()
for i in range(0, len(I), 256):
    c = I[i:i + 256]; w = np.exp(-((W[c][:, None] - W[Z][None]) ** 2).sum(2) / (2 * .015 ** 2)) * np.clip(q[c] @ q[Z].T - .3, 0, 1) * (dehors[c][:, None] == dehors[Z][None]); m2 = w @ q[Z]; lis[c] = m2 / np.maximum(np.linalg.norm(m2, axis=1, keepdims=True), 1e-9)
q = q * (1 - part[:, None]) + lis * part[:, None]
d['n'] = (q / np.linalg.norm(q, axis=1, keepdims=True)).astype(d['n'].dtype); d['v'] = W.astype(d['v'].dtype); np.savez(f'{D}/maillot.npz', **d); print('déplacé de', (h.max() * 1000).round(1), 'mm au plus,', int((h > .001).sum()), 'points')
