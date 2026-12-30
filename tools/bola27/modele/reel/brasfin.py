"""Le bras un peu plus fin, le coude plus rond (30/12, jurys 60 à 67, tous les juges : « bras trop gonflé », « coude cassé en angle », « avant-bras large » ; mesuré sur l'image : le même bras, 5 % plus mince).
Tout le bras garde son galbe (affiner l'avant-bras seul et élargir le poignet avait perdu, 48) : biceps, coude et avant-bras maigrissent ensemble, le poignet ne change pas ; la pointe du coude se fond.
    python brasfin.py <dossier des pièces> [bras=0.93] [avant=0.93] [lissage du coude=10] [coude=0.94] [pli=0]   (réécrit bras.npz)"""
import sys, numpy as np
D = sys.argv[1]; A, B, C, E, G = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .93), (3, .93), (4, 10), (5, .94), (6, 0))]
d = dict(np.load(f'{D}/bras.npz')); v = d['v'].astype(float); n = d['n'].astype(float); t = d['t']; x = np.abs(v[:, 0])
_, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True); inv = inv.ravel(); m = inv.max() + 1; f = lambda q: np.stack([np.bincount(inv, q[:, k], m) for k in range(q.shape[1])], 1) / np.bincount(inv, minlength=m)[:, None]
P = f(v); T = inv[t]; e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); e = e[e[:, 0] != e[:, 1]]
def norm(P):
    c = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros((m, 3))
    for i in range(3): np.add.at(N, T[:, i], c)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def moy(q):
    z = np.zeros_like(q); c = np.zeros(m)
    for i, j in ((0, 1), (1, 0)): np.add.at(z, e[:, i], q[e[:, j]]); np.add.at(c, e[:, i], 1)
    return z / c[:, None]
P0 = P.copy(); N0 = norm(P); X = np.abs(P[:, 0])
s = np.exp(-((X - .492) / .030) ** 2)[:, None]                           # le coude se fond, sans rétrécir (Taubin)
for _ in range(int(C)): P = P + .5 * s * (moy(P) - P); P = P - .52 * s * (moy(P) - P)
XT = np.arange(.36, .72, .02); CY, CZ = [np.array([(q[k].max() + q[k].min()) / 2 for k in (np.abs(X - a) < .012 for a in XT)]) for q in (P[:, 1], P[:, 2])]
CY, CZ = [np.convolve(np.pad(q, 2, 'edge'), np.ones(5) / 5, 'valid') for q in (CY, CZ)]
k = np.interp(X, [.340, .375, .440, .492, .545, .600, .645, .9], [1, A, A, E, B, .5 + .5 * B, 1, 1]); X = np.abs(P[:, 0])
for i, c in ((1, CY), (2, CZ)):
    o = np.interp(X, XT, c); q = P[:, i] - o
    if i == 2: r = np.clip(q / .03, 0, 1); q = q * (1 + G * (r * r * (3 - 2 * r)) * np.interp(X, [.345, .395, .430, .478, .525, .570], [0, -.6, 0, 1, .4, 0]))  # (le pli du coude se remplit, le biceps y rentre)
    P[:, i] = o + q * k
dN = (norm(P) - N0)[inv]; w = P[inv] - P0[inv]; d['v'] = (v + w).astype(d['v'].dtype); q = n + dN; d['n'] = (q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-12)).astype(d['n'].dtype)
np.savez(f'{D}/bras.npz', **d); print('bras : déplacé de', (np.linalg.norm(w, axis=1).max() * 1000).round(1), 'mm au plus')
