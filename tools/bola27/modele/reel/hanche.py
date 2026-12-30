"""Le short va jusqu'au maillot sur les hanches (30/12, jurys 92 à 96 : « un jour clair entre l'ourlet du maillot et le short, à la hanche levée »).
Sous le maillot, le short se resserrait à la taille : 2 à 3 cm de vide, qu'on voyait cuisse levée. Il prend sur les côtés la largeur du maillot, moins la marge.
    python hanche.py <dossier des pièces> [marge en m]"""
import sys, numpy as np
D, G = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 0.007
S, M = dict(np.load(f'{D}/short.npz')), np.load(f'{D}/maillot.npz'); v, mv = S['v'], M['v']
doux = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
Z0 = 0.005; ang = lambda p: np.arctan2(p[:, 2] - Z0, np.abs(p[:, 0])); ray = lambda p: np.hypot(p[:, 0], p[:, 2] - Z0)
C = mv[(mv[:, 1] < 1.0) & (np.abs(mv[:, 0]) < 0.2)]; ca, cr, cy = ang(C), ray(C), C[:, 1]
haut = np.where(v[:, 1] > 0.80)[0]; a, r, y = ang(v[haut]), ray(v[haut]), v[haut, 1]; cible = r.copy()
for i in range(len(haut)): # le rayon du maillot, là où il passe le plus près de la peau, au même angle et à la même hauteur (au-dessus de son ourlet)
    p = np.exp(-((ca - a[i]) / 0.10) ** 2 - ((cy - max(y[i], 0.905)) / 0.010) ** 2); k = p > 0.10
    if k.any(): cible[i] = cr[k].min() - G
def lisse(q): # au plus près du creux le plus profond du maillot, puis lissé : un pli du maillot ne doit nulle part laisser passer le short
    o = np.empty_like(q)
    for i in range(len(q)): w = np.exp(-((a - a[i]) / 0.12) ** 2 - ((y - y[i]) / 0.012) ** 2); o[i] = (w * q).sum() / w.sum()
    return o
cible = np.minimum(lisse(cible), cible + 0.001)
f = 1 + np.maximum(cible / np.maximum(r, 1e-6) - 1, 0) * doux(0.815, 0.885, y) * doux(0.955, 0.918, y) * doux(1.10, 0.55, np.abs(a)); q = v[haut].copy(); q[:, 0] *= f; q[:, 2] = Z0 + (q[:, 2] - Z0) * f
d = np.linalg.norm(q - v[haut], axis=1); v[haut] = q
t = S['t']; fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); N = np.zeros_like(v); cle = np.unique(np.round(v, 5), axis=0, return_inverse=True)[1].ravel(); A = np.zeros((cle.max() + 1, 3))
for c in range(3): np.add.at(A, cle[t[:, c]], fn)
N = A[cle]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); g = np.where(np.sum(N * S['n'], 1) < 0, -1, 1)[:, None]; bouge = haut[d > 1e-4]; S['n'][bouge] = (N * g)[bouge]
np.savez(f'{D}/short.npz', **S); print('short : hanches élargies de', round(float(d.max()) * 1000, 1), 'mm au plus,', len(bouge), 'points')
