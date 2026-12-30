"""L'avant-bras sans stries (30/12, jurys 63 et 64 : « stries claires sur l'avant-bras », « reflets striés près du poignet ») : les anneaux y sont étirés, et les muscles redessinés par
`normales.py` y tournaient en longs traits. Les normales et l'ombre seules se fondent, du milieu de l'avant-bras à la main ; la forme ne bouge pas.
    python poignetdoux.py <dossier des pièces> [tours=30] [de=0.545] [a=0.700]   (réécrit bras.npz)"""
import sys, numpy as np
D = sys.argv[1]; T, A, B = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, 30), (3, .545), (4, .700))]
d = dict(np.load(f'{D}/bras.npz')); v = d['v'].astype(float); n = d['n'].astype(float); a = d['a'].astype(float); t = d['t']; x = np.abs(v[:, 0])
cle, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True); inv = inv.ravel(); m = len(cle)  # (les points doublés aux coutures ne font qu'un)
f = lambda q: np.stack([np.bincount(inv, q[:, k], m) for k in range(q.shape[1])], 1) / np.bincount(inv, minlength=m)[:, None]
N, O, X = f(n), f(a[:, None]), f(x[:, None])[:, 0]; P = f(v)
e = np.concatenate([inv[t][:, [0, 1]], inv[t][:, [1, 2]], inv[t][:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); e = e[e[:, 0] != e[:, 1]]
# un voisin de travers (autour du bras) compte autant qu'un voisin de long : c'est autour qu'il faut fondre
L = P[e[:, 0]] - P[e[:, 1]]; w = np.exp(-(np.linalg.norm(L, axis=1) / .012) ** 2) * (1 + 2 * (1 - np.abs(L[:, 0]) / np.maximum(np.linalg.norm(L, axis=1), 1e-9)))
s = np.clip((X - A) / .03, 0, 1) * np.clip((B - X) / .03, 0, 1); s = s * s * (3 - 2 * s)
def moy(q):
    z = np.zeros_like(q); c = np.zeros(m)
    for i, j in ((0, 1), (1, 0)):
        np.add.at(z, e[:, i], q[e[:, j]] * w[:, None]); np.add.at(c, e[:, i], w)
    return z / np.maximum(c, 1e-9)[:, None]
N0 = N.copy()
for _ in range(int(T)):
    N += .5 * s[:, None] * (moy(N) - N); O += .5 * s[:, None] * (moy(O) - O)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
k = s[inv] > 0
d['n'][k] = N[inv][k]; d['a'][k] = O[inv][k, 0]
np.savez(f'{D}/bras.npz', **d); print('poignet : normales tournées de', np.degrees(np.arccos(np.clip((N * N0 / np.maximum(np.linalg.norm(N0, axis=1, keepdims=True), 1e-9)).sum(1), -1, 1)))[s > 0].mean().round(1), 'degrés en moyenne')
