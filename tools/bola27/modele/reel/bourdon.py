"""L'ourlet a une épaisseur (30/12, l'image de Bola : le bas du maillot, le bout des manches et le bas du short finissent par un bord roulé, épais de 5 mm, qui
s'écarte un peu ; les nôtres étaient une feuille coupée net : « sans épaisseur », « des ourlets minces », tous les jurys depuis le seizième).
Au bord de chaque pièce de tissu : un rang de points neufs juste au-dessus, le bord s'écarte de `gros`, puis se roule vers l'intérieur et remonte.
    python bourdon.py <dossier des pièces> [gros=0.0024] [rentre=0.0050] [short|maillot…]   (en dernier ; réécrit les pièces nommées, maillot et short par défaut)"""
import sys, numpy as np
from collections import defaultdict
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; GROS = float(sys.argv[2]) if len(sys.argv) > 2 else .0024; RENTRE = float(sys.argv[3]) if len(sys.argv) > 3 else .0050; QUOI = sys.argv[4:] or ['maillot', 'short']
PROFIL = ((-.0007, .0019, .80, .60), (-.70, .0024, -.10, .99), (-1., .0004, -.96, .28), (-1., -.0085, -1., 0.))        # (rentrée [m, ou part de `rentre`], descente, puis la lumière : dehors, bas)
def bords(d):                                                                                                    # les boucles du bord, dans l'ordre, en points soudés
    v = d['v'].astype(float); _, inv = np.unique(np.round(v * 2e4).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); T = inv[d['t'].astype(int)]; N = defaultdict(int); suite = {}
    for f in T:
        for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])): N[(a, b)] += 1
    for (a, b) in N:
        if (b, a) not in N and a != b: suite.setdefault(a, b)
    L = []
    while suite:
        s = next(iter(suite)); c = []; i = s
        while i in suite: c.append(i); i = suite.pop(i)
        if i == s and len(c) > 20: L.append(c)
    return inv, L
for nom in QUOI:
    d = dict(np.load(f'{D}/{nom}.npz')); v = d['v'].astype(float); n = d['n'].astype(float); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); inv, L = bords(d); n0, t0 = len(v), len(d['t']); T = [d['t'].astype(int)]; A = {k: [d[k]] for k in ('v', 'n', 'a', 'j', 'w')}; A['v'] = [v]; A['n'] = [n]; tot = n0
    for c in L:
        c = np.array(c); rep = np.array([np.flatnonzero(inv == i)[0] for i in c]); P = v[rep]; C = P.mean(0)
        if nom == 'maillot':
            if C[1] > 1.2 and abs(C[0]) < .20: continue                                                          # l'encolure : elle a sa bande de côte
            bas = np.array([0, -1., 0]) if abs(C[0]) < .20 else np.array([np.sign(C[0]), 0, 0])
        else:
            if C[1] > .72: continue                                                                              # la ceinture
            bas = np.array([0, -1., 0])
        m = np.zeros((len(inv), 3)); q = np.stack([n[inv == i].mean(0) for i in c]); o = q - (q @ bas)[:, None] * bas; ext = P - C; ext -= (ext @ bas)[:, None] * bas; o *= np.sign((o * ext).sum(1))[:, None]
        for _ in range(4): o = o + .5 * (np.roll(o, 1, 0) + np.roll(o, -1, 0)); o /= np.linalg.norm(o, axis=1, keepdims=True)
        for i, e in zip(c, o): A['v'][0][inv == i] += e * GROS; A['n'][0][inv == i] = e
        W = A['v'][0][rep]; prec = rep
        for r, b, lo, lb in PROFIL:
            r = r if r > -.01 else -RENTRE * -r; k = np.arange(tot, tot + len(c)); tot += len(c); A['v'].append(W + o * r + bas * b); A['n'].append(o * lo + bas * lb); A['a'].append(d['a'][rep]); A['j'].append(d['j'][rep]); A['w'].append(d['w'][rep]); s = np.roll(np.arange(len(c)), -1)
            T.append(np.stack([prec[s], prec, k], 1)); T.append(np.stack([prec[s], k, k[s]], 1)); prec = k
        print(nom, ': bord de', len(c), 'points, vers', bas)
    for k in A: d[k] = np.concatenate(A[k]).astype(d[k].dtype)
    d['n'] = (np.concatenate(A['n']) / np.maximum(np.linalg.norm(np.concatenate(A['n']), axis=1, keepdims=True), 1e-12)).astype(d['n'].dtype); d['t'] = np.concatenate(T).astype(d['t'].dtype); np.savez(f'{D}/{nom}.npz', **d); print(nom, ':', n0, '->', len(d['v']), 'points,', t0, '->', len(d['t']), 'triangles')
