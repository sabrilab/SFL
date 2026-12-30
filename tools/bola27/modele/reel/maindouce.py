"""La main moins anguleuse : les jointures plient en rond et la peau entre le pouce et l'index n'a plus de facettes.
Les poids des os, trop tranchés d'une phalange à l'autre, se fondent le long de la peau (jamais d'un doigt à l'autre par le vide) ; la forme se lisse à peine
(aller et retour : le doigt ne maigrit pas) ; les normales sont refaites. Les os ne bougent pas, aucun triangle de plus.
    python maindouce.py <dossier des pièces> <tours des poids 4> <tours de forme 2> <part des normales refaites .6>   (réécrit bras sur place)"""
import sys, numpy as np
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; TP, TF, PN = int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4])
d = dict(np.load(f'{D}/bras.npz')); v = d['v'].astype(float); t = d['t']; n0 = d['n'].astype(float)
_, un, inv = np.unique(np.round(v * 2e4).astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); m = len(un); T = inv[t]; P = v[un].copy()
E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1), axis=0); E = E[E[:, 0] != E[:, 1]]
deg = np.zeros(m); np.add.at(deg, E[:, 0], 1); np.add.at(deg, E[:, 1], 1)
def moyenne(X, w=None):
    w = np.ones(len(E)) if w is None else w; S = np.zeros_like(X); s = np.zeros(m); np.add.at(S, E[:, 0], X[E[:, 1]] * w[:, None]); np.add.at(S, E[:, 1], X[E[:, 0]] * w[:, None]); np.add.at(s, E[:, 0], w); np.add.at(s, E[:, 1], w); return S / np.maximum(s, 1e-9)[:, None]
k = doux(np.abs(P[:, 0]), .60, .66)[:, None]                                                                 # (la main seule : l'avant-bras garde ses poids)
J, W = d['j'], d['w'].astype(float); ech = W.sum(1).max(); nb = J.max() + 1; Q = np.zeros((m, nb)); 
for c in range(4): np.add.at(Q, (np.arange(m), J[un][:, c]), W[un][:, c] / ech)
Q /= Q.sum(1, keepdims=True); lon = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1); w = 1 / np.maximum(lon, 8e-4)
for _ in range(TP): Q = Q * (1 - .5 * k) + moyenne(Q, w) * .5 * k
o = np.argsort(-Q, axis=1)[:, :4]; q = np.take_along_axis(Q, o, 1); q /= q.sum(1, keepdims=True)
for _ in range(TF):                                                                                          # (Taubin : lisser sans maigrir)
    P += .45 * k * (moyenne(P) - P); P -= .47 * k * (moyenne(P) - P)
g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros((m, 3)); [np.add.at(N, T[:, i], g) for i in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
n0u = n0[un]; s = np.sign((N * n0u).sum(1, keepdims=True)); N *= np.where(s == 0, 1, s); kn = PN * k; M = n0u * (1 - kn) + N * kn; M /= np.linalg.norm(M, axis=1, keepdims=True)
dep = np.linalg.norm(P - v[un], axis=1); print('bougé au pire %.1f mm, poids changés %.3f' % (dep.max() * 1000, np.abs(q[:, 0] - np.sort(W[un] / ech, 1)[:, -1])[k[:, 0] > .9].mean()), W.dtype, ech)
touche = (k[inv, 0] > 0)
d['v'] = np.where(touche[:, None], P[inv], v).astype(d['v'].dtype); d['n'] = np.where(touche[:, None], M[inv], n0).astype(d['n'].dtype)
jn = o[inv].astype(J.dtype); wn = q[inv] * ech; d['j'] = np.where(touche[:, None], jn, J).astype(J.dtype); d['w'] = np.where(touche[:, None], wn, W).astype(d['w'].dtype) if d['w'].dtype.kind == 'f' else np.where(touche[:, None], np.round(wn), W).astype(d['w'].dtype)
np.savez(f'{D}/bras.npz', **d)
