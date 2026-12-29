"""Le short, coupé ample et droit puis tombé sur le vrai bassin et les vraies cuisses.  python short.py <corps_n1.npz> <jeu_short.npz> <geo0.json> <sortie.npz>"""
import sys, json, time, numpy as np
from scipy.spatial import cKDTree, ConvexHull
from jambe import doux
from buste import poser
from tissu import *
c = np.load(sys.argv[1]); d = np.load(sys.argv[2]); G = json.load(open(sys.argv[3]))
N, FOURCHE, HAUTS, BAS_, OUR = 36, .738, 12, 9, .605                      # colonnes par jambe, hauteur de l'entrejambe, rangs au-dessus et au-dessous, l'ourlet
def bassin():
    """Le corps sous le tissu : bassin et cuisses, l'entrejambe arrondie."""
    V = poser(c['v']); m = (V[:, 1] > .38) & (V[:, 1] < 1.01) & (np.abs(c['v'][:, 0]) < np.where(V[:, 1] > .86, .185, .26)); T = c['t'][m[c['t']].all(1)]; i = np.unique(T); r = np.full(len(V), -1); r[i] = np.arange(len(i)); V = V[i]; T = r[T]; M = voisins(T, len(V))
    P = np.where((np.abs(V[:, 0]) < .075) & (V[:, 1] > .70) & (V[:, 1] < .90) & (V[:, 2] > -.02), 1., 0.)
    for _ in range(4): P = M @ P
    for _ in range(140): V = V + (M @ V - V) * P[:, None] * .8
    return V, T
def tranche(V, y, e=.010): m = (np.abs(V[:, 1] - y) < e) & (np.abs(V[:, 0]) < .205); return V[m][:, [0, 2]]
def contour(P, m): # l'enveloppe convexe, écartée de m, en 400 points réguliers, dans le sens devant → dehors → derrière → dedans
    h = P[ConvexHull(P).vertices]; h = np.concatenate([h, h[:1]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(h, axis=0), axis=1))]; u = np.linspace(0, s[-1], 401)[:-1]; q = np.stack([np.interp(u, s, h[:, k]) for k in (0, 1)], 1)
    for _ in range(30): q = q + (.5 * (np.roll(q, 1, 0) + np.roll(q, -1, 0)) - q) * .5
    g = np.roll(q, -1, 0) - np.roll(q, 1, 0); n = np.stack([g[:, 1], -g[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True); return q + n * m
def regulier(q, n, serre=None): s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; u = np.linspace(0, s[-1], n) if serre is None else serre * s[-1]; return np.stack([np.interp(u, s, q[:, k]) for k in (0, 1)], 1)
def patron(V):
    R = []; yh = np.linspace(.965, FOURCHE + .006, HAUTS); yb = np.linspace(FOURCHE - .008, OUR, BAS_)
    H0 = contour(tranche(V, .84), .007); zf0, zb0 = H0[np.abs(H0[:, 0]) < .01, 1].max(), H0[np.abs(H0[:, 0]) < .01, 1].min(); jambe = lambda y: (lambda P: P[P[:, 0] > .004])(tranche(V, y))
    for y in yh:
        k = np.clip((.850 - y) / (.850 - FOURCHE), 0, 1); f = np.sqrt(max(0, 1 - k ** 2.4)); m = .006 + .012 * doux(.93 - y, 0, .17)
        if k <= 0: q = contour(tranche(V, y), m)
        else: zm = .012; P = jambe(max(y, .74)); q = contour(np.concatenate([P, [[-.03, zm + (zf0 - zm) * f], [-.03, zm + (zb0 - zm) * f]]]) if f > .15 else np.concatenate([P, [[-.004, zm + .015], [-.004, zm - .015]]]), m)
        q = q[np.argsort(-np.arctan2(q[:, 1] - .01, q[:, 0] - .06) % (2 * np.pi))]; # on repart de l'intérieur
        a = np.arctan2(q[:, 1] - .01, q[:, 0] - .06); o = np.argsort(-((a + 2 * np.pi - np.pi) % (2 * np.pi))); q = q[o]; q = q[q[:, 0] >= 0]; q[0, 0] = q[-1, 0] = 0; R.append((y, regulier(q, N)))
    for y in yb:
        k = doux(FOURCHE - y, 0, .15); q = contour(jambe(max(y, .56)), .013 + .004 * k); cx, cz = .118, .016; a = np.arctan2(q[:, 1] - cz, q[:, 0] - cx); o = np.argsort(-((a + np.pi) % (2 * np.pi))); q = q[o]; q = np.concatenate([q, q[:1]])
        q = np.stack([q[:, 0] + .003 * k * np.clip((q[:, 0] - .12) / .06, 0, 1), cz + (q[:, 1] - cz) * (1 + .02 * k)], 1); q[:, 0] = np.maximum(q[:, 0], .0035 + .008 * k); R.append((y, regulier(q, N)))
    return R
def coudre(R):
    v = []; idx = []                                                       # la moitié gauche
    for i, (y, q) in enumerate(R):
        ferme = i >= HAUTS; l = [len(v) + k for k in range(N - (1 if ferme else 0))]; v += [[a, y, b] for a, b in (q[:-1] if ferme else q)]; idx.append(l + l[:1] if ferme else l)
    t = []
    for a, b in zip(idx, idx[1:]):
        for k in range(N - 1): t += [[a[k], b[k], b[k + 1]], [a[k], b[k + 1], a[k + 1]]] if (k + len(t)) % 2 else [[a[k], b[k], a[k + 1]], [a[k + 1], b[k], b[k + 1]]]
    v = np.array(v); t = np.array(t); n = len(v); milieu = np.zeros(n, bool); [milieu.__setitem__([l[0], l[-1]], True) for l in idx[:HAUTS]]; r = np.where(milieu, np.arange(n), -1); lib = np.nonzero(~milieu)[0]; r[lib] = n + np.arange(len(lib))
    gauche = np.array(idx[-1][:-1]); fourche = np.array([idx[HAUTS - 1][0], idx[HAUTS - 1][-1], idx[HAUTS][0]])
    t2 = np.concatenate([t, r[t][:, ::-1], [[fourche[0], fourche[1], fourche[2]]], [[fourche[0], r[fourche[2]], fourche[1]]]]); return np.concatenate([v, v[lib] * [-1, 1, 1]]), t2, [gauche, r[gauche]], [np.array(l) for l in idx], r
if __name__ == '__main__':
    t0 = time.time(); V, T = bassin(); R = patron(V); q, t, ourlets, idx, mir = coudre(R); n = len(q); Q0 = voisins(t, n); lib = np.ones(n, bool); lib[bords(t)] = False; ax = np.abs(q[:, 0]) < 1e-6
    for _ in range(14): l = (Q0 @ q - q) * .5; l[:, 1] *= .3; q = q + l * lib[:, None]; q[ax, 0] = 0
    y0 = q[:, 1].copy(); nn = normales(q, t); 
    if (nn[:, 0] * np.sign(q[:, 0]) * (np.abs(q[:, 0]) > .15)).sum() < 0: t = t[:, ::-1]
    np.savez(sys.argv[4][:-4] + '_coupe.npz', v=q, t=t); ten = doux(q[:, 1], .915, .940); f, tf, wf = diviser(q, t, ten[:, None]); f, tf, wf = diviser(f, tf, wf); wf = wf[:, 0]; H = voisins(tf, len(f))
    fixe = np.zeros(len(f), bool); fixe[bords(tf)] = True
    for _ in range(12): f = f + (H @ f - f) * .5 * (~fixe)[:, None]
    if len(sys.argv) > 7: res = np.load(sys.argv[4][:-4] + '_fin.npz')['v']                 # (« forme » en dernier : on garde la chute déjà simulée)
    else:
        b = np.random.default_rng(int(sys.argv[5]) if len(sys.argv) > 5 else 7).normal(size=(len(f), 3))                               # deux jambes qui ne se ressemblent pas
        for _ in range(120): b = H @ b
        b = b / np.abs(b).max() * .014; b[:, 1] = 0; res = tomber(f, tf, [(V, T)], wf, images=36, qualite=6, marge=.004, masse=.25, tension=16, pli=float(sys.argv[6]) if len(sys.argv) > 6 else 25, ample=.004, depart=f + b * (1 - wf)[:, None]); print('simulé', len(f), round(time.time() - t0, 1), 's', np.linalg.norm(res - f, axis=1).max().round(3))
        for k in range(10): res = res + (H @ res - res) * (.5 if k % 2 == 0 else -.52) * (~fixe)[:, None]
        # l'ourlet redevient droit : le décalage de hauteur s'efface en remontant
        h = np.concatenate(ourlets); dy = res[h, 1] - OUR; ar = cKDTree(np.stack([q[h, 0], q[h, 2]], 1)); dd, j = ar.query(res[:, [0, 2]], k=3); w = 1 / (dd + 1e-3); w /= w.sum(1, keepdims=True); res[:, 1] -= (dy[j] * w).sum(1) * doux(OUR + .13 - res[:, 1], 0, .13)
    fn = normales(res, tf); np.savez(sys.argv[4][:-4] + '_fin.npz', v=res, t=tf); v = res[:n].copy(); nv = fn[:n]; ap, NP = cKDTree(V), normales(V, T)
    # chaque jambe tombe droit depuis la cuisse : un tube net, qui garde un tiers de ses plis ; l'ourlet, lui, est presque lisse
    for l in idx[HAUTS:]:
        for cote, b in ((1, l[:-1]), (-1, mir[l[:-1]])):
            p = v[b] * [cote, 1, 1]; yy = p[:, 1].mean(); P = V[V[:, 0] * cote > .004] * [cote, 1, 1]; P = P[(np.abs(P[:, 1] - max(yy, .700)) < .010) & (P[:, 0] < .205)][:, [0, 2]]; C = contour(P, .0125); o = P.mean(0)
            aC = np.arctan2(C[:, 0] - o[0], C[:, 1] - o[1]); u = np.argsort(aC); a_ = np.arctan2(p[:, 0] - o[0], p[:, 2] - o[1]); rC = np.interp(a_, aC[u], np.hypot(*(C - o).T)[u], period=2 * np.pi); ar_ = np.clip(-np.cos(a_), 0, 1); kb = doux(FOURCHE - yy, .0, .09); rC = rC + .0060 * ar_ - .0020 * np.clip(np.cos(a_), 0, 1) + .0120 * np.clip(-np.sin(a_), 0, 1) ** 2 + .0050 * kb * np.clip(np.sin(a_), 0, 1) ** 2     # dedans, les deux jambes se frôlent ; dehors, le tissu tombe droit
            r_ = np.hypot(p[:, 0] - o[0], p[:, 2] - o[1]); e_ = r_ - rC; F_ = np.fft.rfft(e_); F_[4:] = 0; e_ = np.fft.irfft(F_, len(e_)); k_ = doux(FOURCHE - yy, .0, .07); e2 = (r_ - rC) * (1 - k_) + k_ * (.95 - .60 * doux(.68 - yy, 0, .06)) * (e_ - e_.mean())
            q_ = p.copy(); q_[:, 0] = np.maximum(o[0] + np.sin(a_) * (rC + e2), .0025); q_[:, 2] = o[1] + np.cos(a_) * (rC + e2); v[b] = q_ * [cote, 1, 1]
    fes = doux(v[:, 1], .72, .78) * doux(v[:, 1], .93, .86) * doux(-v[:, 2], .03, .08); v[:, 2] += fes * (-v[:, 2] - .03) * .11                    # des fesses de sportif, pas deux ballons
    for _ in range(3): Qv = voisins(t, n); g_ = (~np.isin(np.arange(n), np.concatenate(ourlets)))[:, None] * doux(.80 - v[:, 1], 0, .05)[:, None]; v = v + (Qv @ v - v) * .4 * g_
    nv = normales(v, t)
    for _ in range(12):                                                   # (le maillage du jeu est plus gros : il garde 7 mm de la peau)
        dd, j = ap.query(v, k=5); w = 1 / (dd + 1e-3); w /= w.sum(1, keepdims=True); hh = (((v[:, None] - V[j]) * NP[j]).sum(2) * w).sum(1); m1 = nv * [1, 0, 1]; m1 /= np.linalg.norm(m1, axis=1, keepdims=True) + 1e-9; v = v + m1 * np.clip(.0085 - hh, 0, .003)[:, None] * doux(.80 - v[:, 1], 0, .06)[:, None]
    # l'ourlet replié vers l'intérieur : une épaisseur
    for l in ourlets:
        i0 = len(v); p = v[l]; m = nv[l].copy(); m[:, 1] = 0; m /= np.linalg.norm(m, axis=1, keepdims=True); v = np.concatenate([v, p - m * .0035 + [0, .0006, 0], p - m * .0045 + [0, .020, 0]]); bas = m * .3 - [0, .95, 0]; nv = np.concatenate([nv, bas, -m]); k = len(l); a, b1 = l, i0 + np.arange(k)
        T1 = [];
        for A, B_ in ((a, b1), (b1, b1 + k)):
            for e in range(k): f1 = (e + 1) % k; T1 += [[A[e], B_[e], B_[f1]], [A[e], B_[f1], A[f1]]]
        T1 = np.array(T1); g = np.cross(v[T1[:, 1]] - v[T1[:, 0]], v[T1[:, 2]] - v[T1[:, 0]]); s = (g[2 * k:] * -np.repeat(m, 2, 0)).sum(); t = np.concatenate([t, T1 if s > 0 else T1[:, ::-1]])
    # les os : ceux de l'ancien short (réglés en mouvement), au point le plus proche, puis fondus
    O = np.array(G['Bola_short']['v']).reshape(-1, 3); Wo = np.zeros((len(O), 60)); [np.add.at(Wo, (np.arange(len(O)), d['j'][:, k]), d['w'][:, k] / 255.) for k in range(4)]
    dd, j = cKDTree(O * [1, 1, 1]).query(v, k=5); w = 1 / (dd + 2e-3); w[(np.sign(O[j, 0]) * np.sign(v[:, :1]) < 0) & (np.abs(v[:, :1]) > .004)] *= 1e-3; w /= w.sum(1, keepdims=True); W = (Wo[j] * w[..., None]).sum(1); M = voisins(t, len(v))
    for _ in range(6): W = W + (M @ W - W) * .5
    pur = np.zeros_like(W); pur[v[:, 0] > 0, 3] = 1; pur[v[:, 0] <= 0, 5] = 1; W = W + (pur - W) * doux(.735 - v[:, 1], 0, .05)[:, None]     # la jambe du short suit toute sa cuisse
    J_ = np.argsort(-W, 1)[:, :4]; Wj = np.take_along_axis(W, J_, 1); Wj /= Wj.sum(1, keepdims=True)
    # l'ombre : le ciel que voit chaque point (la jambe et l'autre jambe le cachent)
    from mathutils.bvhtree import BVHTree; from mathutils import Vector
    A = BVHTree.FromPolygons(np.concatenate([res, V]).tolist(), np.concatenate([tf, T + len(res)]).tolist()); g = (1 + 5 ** .5) / 2; K = 72; u = np.arange(K); z = 1 - (2 * u + 1) / K; D = np.stack([np.sqrt(1 - z * z) * np.cos(2 * np.pi * u / g), z, np.sqrt(1 - z * z) * np.sin(2 * np.pi * u / g)], 1); o = np.ones(len(v))
    for i in range(len(v)):
        c1 = D @ nv[i]; L = c1 > .08; p = Vector((v[i] + nv[i] * .003).tolist()); o[i] = sum(x for x, e in zip(c1[L], D[L]) if A.ray_cast(p, Vector(e.tolist()), .5)[0] is None) / c1[L].sum()
    for _ in range(3): o = o + (M @ o - o) * .5
    print('ombre', o.min().round(2), np.median(o).round(2), len(v), 'points', len(t), 'triangles', round(time.time() - t0, 1), 's'); np.savez(sys.argv[4], v=v, n=nv / np.linalg.norm(nv, axis=1, keepdims=True), t=t, a=np.round(np.clip(o, 0, 1) * 255), j=J_, w=Wj, entier=True)
