"""Le grand revers de la chaussette (30/12, l'image de Bola : un revers de 9 cm replié par-dessus la chaussette, avec son épaisseur ; le nôtre en faisait 4, à peine posé).
Les anneaux du haut se reposent : le même nombre de points et de triangles, le bord du revers descend de y = 0,447 à `bas`, et le tissu s'écarte de `ep`.
    python grandrevers.py <dossier des pièces> [bas=0.400] [ep=0.0045]   (réécrit bas.npz ; `REV` dans BAS suit `bas`)"""
import sys, numpy as np
D = sys.argv[1]; B, E = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .400), (3, .0045))]
d = dict(np.load(f'{D}/bas.npz')); N, L = 28, 35; V = d['v'].astype(float); M = len(V) // (N * L); assert M == 2 and len(V) == 2 * N * L
W = np.zeros((len(V), int(d['j'].max()) + 1)); np.add.at(W, (np.arange(len(V))[:, None], d['j']), d['w'])
i0, i1 = 21, 30                                                          # anneaux 21 (0,381) à 30 : ceux qui bougent
neufs = [B - .0085, B - .0014, B, B + .0038, B + .013, B + .028, B + .044, B + .060]
for c in range(M):
    s = slice(c * N * L, (c + 1) * N * L); P = V[s].reshape(L, N, 3); w = W[s].reshape(L, N, -1); a = d['a'][s].reshape(L, N).astype(float); y = P[:, :, 1].mean(1); print('anneaux', y.round(4)[18:35]) if c == 0 else 0
    base = [i for i in range(16, 26) if y[i] < .4410]; haut = [i for i in range(26, 32) if y[i] > .4540 and y[i] < .4895]
    ctr = P.mean(1, keepdims=True); u = P - ctr; u[..., 1] = 0; u /= np.linalg.norm(u, axis=2, keepdims=True)
    K = np.array([y[i] for i in base] + [y[i] for i in haut]); lerp = lambda Q, h: np.stack([np.stack([np.interp(h, K, Q[:, j, k]) for k in range(Q.shape[2])]) for j in range(N)])
    corps, revers = np.concatenate([P[base], P[haut] - E * u[haut]]), np.concatenate([P[base] + E * u[base], P[haut]]); poids = np.concatenate([w[base], w[haut]])
    i = [k for k in range(L) if .3815 < y[k] < .4765]; i = i[:len(neufs)]; print(len(i), 'anneaux déplacés', y[i].round(4)) if c == 0 else 0
    for k, h in zip(i, neufs):
        e = 0 if h < B - .0001 else (.78 if h < B + .001 else 1)
        P[k] = lerp(corps, h) * (1 - e) + lerp(revers, h) * e; w[k] = lerp(poids, h); a[k] = 225 if h < B - .005 else 130 if h < B - .0001 else 250
    V[s] = P.reshape(-1, 3); W[s] = w.reshape(-1, W.shape[1]); d['a'][s] = a.ravel()
T = d['t']; n = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
for k in range(3): np.add.at(n, T[:, k], f)
n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); g = (d['n'] * n).sum(1); n *= np.sign(np.median(g)); m = (V[:, 1] > B - .012) & (V[:, 1] < .478); d['n'][m] = n[m]
o = np.argsort(-W, 1)[:, :4]; q = np.take_along_axis(W, o, 1); d['j'] = o.astype(d['j'].dtype); d['w'] = (q / q.sum(1, keepdims=True)).astype(d['w'].dtype); d['v'] = V.astype(d['v'].dtype)
np.savez(f'{D}/bas.npz', **d); print('revers : bord à', B, '; écart', E, '; normales', np.degrees(np.arccos(np.clip(g[~m], -1, 1))).mean().round(1), '° ailleurs')
