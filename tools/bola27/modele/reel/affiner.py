"""Un maillage plus fin là où les facettes se voient : les longues arêtes sont coupées en deux, le point du milieu posé sur la surface courbe (triangles PN), les os et l'ombre
interpolés, puis la lumière lissée sur ce maillage plus fin. La forme et les points d'avant ne bougent pas.
    python affiner.py <dossier des pièces> <pièce> <longueur en mm> <tours> <part> [axe min max]"""
import sys, numpy as np
D, nom, L, TOURS, PART = sys.argv[1], sys.argv[2], float(sys.argv[3]) / 1e3, int(sys.argv[4]), float(sys.argv[5])
AXE = (int(sys.argv[6]), float(sys.argv[7]), float(sys.argv[8])) if len(sys.argv) > 8 else None
d = dict(np.load(f'{D}/{nom}.npz')); v, n, a, t, j, w = (d[k] for k in 'vnatjw')
def soude(v):
    _, un, inv, c = np.unique(np.round(v * 2e4).astype(int), axis=0, return_index=True, return_inverse=True, return_counts=True); return un, inv.ravel(), c
def couper(v, n, a, t, j, w):
    un, inv, c = soude(v); seul = c[inv] == 1
    E = np.sort(np.stack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]], 1), 2).reshape(-1, 2); U, iu = np.unique(E, axis=0, return_inverse=True); iu = iu.ravel().reshape(-1, 3)
    p, q = v[U[:, 0]], v[U[:, 1]]; lon = np.linalg.norm(p - q, axis=1); oui = lon > L
    if AXE: m = np.abs((p + q) / 2)[:, AXE[0]]; oui &= (m > AXE[1]) & (m < AXE[2])
    k = np.where(oui)[0]; num = np.full(len(U), -1); num[k] = len(v) + np.arange(len(k)); p, q, np_, nq = v[U[k, 0]], v[U[k, 1]], n[U[k, 0]], n[U[k, 1]]; e = q - p
    lisse = (seul[U[k, 0]] & seul[U[k, 1]] & ((np_ * nq).sum(1) > .5))[:, None]
    b1 = (2 * p + q - (e * np_).sum(1, keepdims=True) * np_) / 3; b2 = (2 * q + p + (e * nq).sum(1, keepdims=True) * nq) / 3; M = np.where(lisse, (p + 3 * b1 + 3 * b2 + q) / 8, (p + q) / 2)
    dev = np.linalg.norm(M - (p + q) / 2, axis=1); M = (p + q) / 2 + (M - (p + q) / 2) * np.minimum(1, .0025 / np.maximum(dev, 1e-9))[:, None]
    s = np_ + nq; vij = 2 * (e * s).sum(1, keepdims=True) / np.maximum((e * e).sum(1, keepdims=True), 1e-12); NM = np.where(lisse, s - vij * e, s); NM /= np.maximum(np.linalg.norm(NM, axis=1, keepdims=True), 1e-9)
    JJ = np.zeros((len(k), 4), int); WW = np.zeros((len(k), 4))
    for i, (x, y) in enumerate(U[k]):
        s_ = {}
        for z in (x, y):
            for g, h in zip(j[z], w[z]):
                if h > 0: s_[g] = s_.get(g, 0) + h / 2
        o = sorted(s_.items(), key=lambda g: -g[1])[:4]; h = sum(g[1] for g in o)
        for m_, (g, x_) in enumerate(o): JJ[i, m_] = g; WW[i, m_] = x_ / h * w[U[k[i], 0]].sum()
    T = []; 
    for (A, B, C), (x, y, z) in zip(t, num[iu]):
        r = [x >= 0, y >= 0, z >= 0]; s_ = sum(r)
        if s_ == 0: T.append((A, B, C)); continue
        if s_ == 3: T += [(A, x, z), (x, B, y), (z, y, C), (x, y, z)]; continue
        while not (r[0] and (s_ == 1 or r[1])): A, B, C = B, C, A; x, y, z = y, z, x; r = r[1:] + r[:1]      # (tourne jusqu'à AB coupée, et BC si deux)
        if s_ == 1: T += [(A, x, C), (x, B, C)]
        else: T += [(x, B, y)] + ([(A, x, y), (A, y, C)] if np.linalg.norm((P := np.concatenate([v, M]))[A] - P[y]) < np.linalg.norm(P[x] - P[C]) else [(A, x, C), (x, y, C)])
    return np.concatenate([v, M]), np.concatenate([n, NM]), np.concatenate([a, a[U[k]].mean(1)]), np.array(T), np.concatenate([j, JJ]), np.concatenate([w, WW]), len(k)
n0 = len(v); nt = len(t); v, n, a, t, j, w, k = couper(v, n, a, t, j, w)
un, inv, c = soude(v); N = np.zeros((len(un), 3)); np.add.at(N, inv, n); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); P = v[un]; TT = inv[t]
E = np.unique(np.sort(np.concatenate([TT[:, [0, 1]], TT[:, [1, 2]], TT[:, [2, 0]]]), axis=1), axis=0); E = E[E[:, 0] != E[:, 1]]; g = 1 / np.maximum(np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1), 2e-3)[:, None]
for _ in range(TOURS):
    s = N * g.mean() * 2; np.add.at(s, E[:, 0], N[E[:, 1]] * g); np.add.at(s, E[:, 1], N[E[:, 0]] * g); N = s / np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-9)
f = np.where((c[inv] == 1) , PART, 0.)
if AXE: x = np.abs(v[:, AXE[0]]); f *= np.clip((x - AXE[1]) / .02, 0, 1) * np.clip((AXE[2] - x) / .02, 0, 1)
m = n * (1 - f[:, None]) + N[inv] * f[:, None]; m /= np.linalg.norm(m, axis=1, keepdims=True); print(nom, 'points %d → %d, triangles %d → %d' % (n0, len(v), nt, len(t)), 'lumière tournée de %.1f°' % np.degrees(np.arccos(np.clip((m * n).sum(1), -1, 1))).mean())
d.update(v=v, n=m, a=a, t=t, j=j, w=w); np.savez(f'{D}/{nom}.npz', **d)
