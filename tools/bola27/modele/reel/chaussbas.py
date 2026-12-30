"""La chaussette sous le genou (30/12, jury 78 : « la chaussette monte presque sur le genou […] dans l'objectif, le genou est dégagé et bien modelé »). Genou plié, son bord couvrait le bas de la rotule.
Tout le haut descend de `d` ; le revers garde ses 9 cm, la jambe de la chaussette se tasse entre y = 0,24 et 0,395. Chaque point suit le galbe de la jambe à sa nouvelle hauteur, avec les poids de cette hauteur.
    python chaussbas.py <dossier des pièces> [d=0.026]   (après grandrevers.py ; réécrit bas.npz ; `yC` dans BAS suit `d`)"""
import sys, numpy as np
D = sys.argv[1]; d0 = float(sys.argv[2]) if len(sys.argv) > 2 else .026; E, B = .0045, .400
d = dict(np.load(f'{D}/bas.npz')); N, L = 28, 35; V = d['v'].astype(float); M = len(V) // (N * L); V0 = V.copy()
W = np.zeros((len(V), int(d['j'].max()) + 1)); np.add.at(W, (np.arange(len(V))[:, None], d['j']), d['w'])
s = lambda y: (lambda t: t * t * (3 - 2 * t))(np.clip((y - .24) / (.395 - .24), 0, 1))
for c in range(M):
    q = slice(c * N * L, (c + 1) * N * L); P = V[q].reshape(L, N, 3); w = W[q].reshape(L, N, -1); y = P[:, :, 1].mean(1); print(y.round(4)) if c == 0 else 0
    ctr = P.mean(1, keepdims=True); u = P - ctr; u[..., 1] = 0; u /= np.linalg.norm(u, axis=2, keepdims=True); mont = [i for i in range(L) if i == 0 or y[i] > y[:i].max() + 1e-5]
    mont = [i for i in mont if y[i] < B - .001 or y[i] > B + .003]; C = P - E * u * (y > B - .0005)[:, None, None]; K = y[mont]
    lire = lambda Q, h, j: np.stack([np.interp(h, K, Q[mont, j, k]) for k in range(Q.shape[2])], -1)
    Pn, wn = P.copy(), w.copy()
    for j in range(N):
        h = P[:, j, 1]; hn = h - d0 * s(h); e = lire(C, hn, j) - lire(C, h, j); e[:, 1] = hn - h; Pn[:, j] = P[:, j] + e; wn[:, j] = w[:, j] + lire(w, hn, j) - lire(w, h, j)
    V[q] = Pn.reshape(-1, 3); W[q] = np.clip(wn, 0, None).reshape(-1, W.shape[1])
T = d['t']
def normales(V):
    n = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3): np.add.at(n, T[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
a, b = normales(V0), normales(V); n = d['n'] + (b - a) * np.sign((a * d['n']).sum(1, keepdims=True)); d['n'] = (n / np.linalg.norm(n, axis=1, keepdims=True)).astype(d['n'].dtype)
o = np.argsort(-W, 1)[:, :4]; g = np.take_along_axis(W, o, 1); d['j'] = o.astype(d['j'].dtype); d['w'] = (g / g.sum(1, keepdims=True)).astype(d['w'].dtype); d['v'] = V.astype(d['v'].dtype); np.savez(f'{D}/bas.npz', **d)
print('haut', V0[:, 1].max().round(4), '->', V[:, 1].max().round(4), '; déplacé en travers de', (np.linalg.norm((V - V0)[:, [0, 2]], axis=1).max() * 1e3).round(1), 'mm')
