"""Arrondit les contours : coupe les seules arêtes dont la corde s'écarte trop de la vraie courbe, et pose le milieu sur cette courbe (triangles PN, d'après les normales).
    python contours.py <dossier des pièces> <sortie> <écart, en mm> <pièce[:axe:min:max]…>, « ~pièce » pour n'arrondir que le tour      (la région est mesurée sur |axe|, 0 = X, 1 = Y)
Les points gardent leur place, leurs os et leur ombre ; les nouveaux prennent la moyenne des deux bouts. Une couture (deux points au même endroit) reste fermée : la courbe se lit sur la normale moyenne de l'endroit."""
import sys, numpy as np
def passe(d, ecart, reg, tour=False):
    v, n, a, t, j, w = (d[k] for k in ('v', 'n', 'a', 't', 'j', 'w')); _, ou = np.unique(np.round(v * 1e5).astype(int), axis=0, return_inverse=True); ou = ou.ravel(); s = np.zeros((ou.max() + 1, 3)); np.add.at(s, ou, n); s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-9; m = s[ou]
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); e, qui = np.unique(e, axis=0, return_inverse=True); qui = qui.ravel().reshape(3, -1).T; p, q = e.T; D = v[q] - v[p]
    fl = -((D * m[p]).sum(1)[:, None] * m[p] - (D * m[q]).sum(1)[:, None] * m[q]) / 8; L = np.linalg.norm(D, axis=1); g = np.linalg.norm(fl, axis=1); fl *= np.minimum(1, .12 * L / (g + 1e-9))[:, None]
    ok = (g > ecart / 1000) & (L > .006)
    if reg: X = np.abs(v[:, reg[0]]); ok &= (np.minimum(X[p], X[q]) >= reg[1]) & (np.maximum(X[p], X[q]) <= reg[2])
    if tour: ok &= np.abs(D[:, 1]) < .35 * L      # (la chaussette : le tour seulement, la gorge sous le revers garde ses rangs)
    cle = np.sort(np.stack([ou[p], ou[q]], 1), 1); cle = cle[:, 0] * (ou.max() + 1) + cle[:, 1]; ok = np.isin(cle, cle[ok]) & (cle >= 0)      # (les deux bords d'une couture se coupent ensemble)
    p, q = p[ok], q[ok]; neuf = np.full(len(ok), -1); neuf[ok] = len(v) + np.arange(ok.sum()); D = D[ok]; N = n[p] + n[q]; N = N - (2 * (D * N).sum(1) / ((D * D).sum(1) + 1e-12))[:, None] * D * .5; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    os_ = max(int(j.max()) + 1, 1); W = np.zeros((len(p), os_)); r = np.arange(len(p))
    for k in range(4): np.add.at(W, (r, j[p][:, k]), w[p][:, k] * .5); np.add.at(W, (r, j[q][:, k]), w[q][:, k] * .5)
    J = np.argsort(-W, 1, kind='stable')[:, :4]; W = np.take_along_axis(W, J, 1); W /= W.sum(1, keepdims=True); J = np.where(W > 0, J, 0)
    T = []
    for (x, y, z), (b, c, f) in zip(t, neuf[qui]):      # b sur xy, c sur yz, f sur zx
        k = int(b >= 0) + int(c >= 0) + int(f >= 0)
        if k == 0: T.append((x, y, z)); continue
        if k == 3: T += [(x, b, f), (b, y, c), (f, c, z), (b, c, f)]; continue
        while not (b >= 0 and (k == 1 or c >= 0)): x, y, z, b, c, f = y, z, x, c, f, b
        T += [(x, b, z), (b, y, z)] if k == 1 else [(b, y, c), (x, b, c), (x, c, z)]
    return {**d, 'v': np.concatenate([v, (v[p] + v[q]) / 2 + fl[ok]]), 'n': np.concatenate([n, N]), 'a': np.concatenate([a, np.round((a[p] + a[q]) / 2)]), 't': np.array(T), 'j': np.concatenate([j, J]), 'w': np.concatenate([w, W])}
if __name__ == '__main__':
    E, O, m = sys.argv[1], sys.argv[2], float(sys.argv[3])
    for x in sys.argv[4:]:
        tour = x[0] == '~'; x = x.lstrip('~').split(':'); d = dict(np.load(f'{E}/{x[0]}.npz')); reg = (int(x[1]), float(x[2]), float(x[3])) if len(x) > 1 else None; n0, t0 = len(d['v']), len(d['t'])
        for _ in range(2): d = passe(d, m, reg, tour)
        np.savez(f'{O}/{x[0]}.npz', **d); print(x[0], n0, '->', len(d['v']), 'points,', t0, '->', len(d['t']), 'triangles')
