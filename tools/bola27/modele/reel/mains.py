"""La main de l'accueil qui pend (31/12/2026), sculptée : des doigts en capsules fondues les unes dans les autres (un champ de distances), puis un maillage lisse.
   Les doigts sont placés dans le plan de l'écran, sur ceux de l'image de Bola (`im`, ECRAN), puis ramenés au repos de l'os de la main : à relever de nouveau si la pose du bras droit change.
   python3 tools/bola27/modele/reel/mains.py public/jeu/chars/sculpte/mains.bin [pas, 0.0034]      (numpy)
   Une pièce, dans la pose de repos du corps : « detendue » (la droite). Le poignet reprend celui de joueur.bin, rayon, lumière et os : à relancer si le bras change.
   rendu/pose-accueil.js la monte à la place de la main du match, à l'accueil seulement. L'autre main, le poing sur la cuisse : poingplie.py, qui se sert des outils d'ici."""
import sys, json, struct, pathlib, numpy as np
V = lambda *a: np.array(a, float)
def doux(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25  # union fondue
def cone(p, a, b, ra, rb):  # une capsule dont le rayon change
    d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)
def lire_bras(p=pathlib.Path(__file__).resolve().parents[4] / 'public/jeu/chars/sculpte/joueur.bin'):
    b = open(p, 'rb').read(); l = struct.unpack('<I', b[:4])[0]; o = 4 + l; al = lambda x: (x + 3) // 4 * 4
    for k, v in json.loads(b[4:o]).items():
        n = v['n']; q = np.frombuffer(b, '<u2', n * 3, o).reshape(-1, 3) / 65535 * v['b'] + v['a']; o += al(n * 6); m = np.frombuffer(b, 'i1', n * 3, o).reshape(-1, 3) / 127; o += al(n * 3); o += al(n); J = np.frombuffer(b, 'u1', n * 4, o).reshape(-1, 4); o += n * 4; W = np.frombuffer(b, 'u1', n * 4, o).reshape(-1, 4) / 255; o += n * 4; o += al(v['t'] * 6)
        if k == 'bras': return q, m, J, W
BRAS = lire_bras(); m = (BRAS[0][:, 0] > .60) & (BRAS[0][:, 0] < .72); POIGNET = [a[m] for a in BRAS]; AXE = (1.4172, -.0345); OS_D = (24, 23)
POIGNET_PLEIN = .0026  # (31/12) le poing : le poignet aussi plein que l'avant-bras sculpté qui y arrive (brasplie.py), comme sur l'image de Bola
def tube(p):
    """le poignet du corps, tel quel : son rayon autour de l'os, lu sur le maillage ; il commence sous la peau et finit juste au-dessus"""
    q = POIGNET[0]; r = np.hypot(q[:, 1] - AXE[0], q[:, 2] - AXE[1]); a = np.arctan2(q[:, 1] - AXE[0], q[:, 2] - AXE[1]); ok = np.abs(q[:, 0] - .665) < .03
    x = np.clip(p[:, 0], .650, .684); R = np.hypot(p[:, 1] - AXE[0], p[:, 2] - AXE[1]); A = np.arctan2(p[:, 1] - AXE[0], p[:, 2] - AXE[1]); out = np.empty(len(p))
    for i in range(0, len(p), 20000):
        s = slice(i, i + 20000); da = np.angle(np.exp(1j * (A[s, None] - a[None, ok]))); w = np.exp(-(da / .16) ** 2 - ((x[s, None] - q[None, ok, 0]) / .0055) ** 2) + 1e-12; out[s] = (w * r[ok]).sum(1) / w.sum(1)
    out += np.interp(x, [.655, .661, .670, .684], [-.0035, -.0014, .0004, .0010]); d = (R - out) * .9; e = np.maximum(p[:, 0] - .684, 0); d = np.where(e > 0, np.hypot(np.maximum(d + .012, 0), e) - .012, d); return np.maximum(d, .657 - p[:, 0])
# la main qui pend, relevée sur l'image de Bola : x, y en pixels d'un zoom (12 fois l'accueil à 1170 px de haut, le poignet de l'image posé sur le nôtre), z en mm vers la caméra ; ECRAN les ramène au repos de la main
ECRAN = np.array([[-6.00429e-05, -1.15497e-04, 9.77975e-05], [1.50366e-04, -5.74481e-05, 2.44722e-05], [-7.13201e-05, 2.72576e-04, 9.75128e-04], [7.28511e-01, 1.40062, -2.82909e-02]]); PX = 1 / 6147  # (m de la main au repos par pixel)
im = lambda x, y, z: np.array([x - 400, y - 900, z, 1.]) @ ECRAN
def detendue():
    """les doigts vus du côté du pouce : l'index descend puis se replie vers la cuisse, les trois autres dépassent derrière lui, le pouce pend devant"""
    d = lambda P, r: ([im(*p) for p in P], np.array(r) * PX)
    D = {'index': d([(212, 985, 26), (228, 1225, 30), (300, 1370, 30), (362, 1436, 28)], (74, 66, 60, 50)),
         'majeur': d([(222, 1000, 4), (262, 1235, 4), (395, 1322, 4), (520, 1368, 2)], (74, 64, 58, 50)),
         'annulaire': d([(246, 985, -18), (312, 1170, -20), (440, 1225, -22), (572, 1268, -24)], (70, 60, 53, 45)),
         'auriculaire': d([(285, 950, -38), (372, 1085, -42), (480, 1118, -45), (585, 1148, -48)], (62, 52, 46, 39))}
    return D, d([(484, 640, 14), (456, 862, 37), (430, 1040, 46), (418, 1172, 44)], (110, 90, 77, 56))
def champ(p, D, pouce, serre=.0012):
    # la paume : quatre métacarpiens fondus, et le tube du poignet
    W = [V(.672, 1.4180, -.0200), V(.670, 1.4200, -.0290), V(.670, 1.4195, -.0395), V(.672, 1.4175, -.0470)]; d = tube(p); P = [q[0][0] for q in D.values()]
    for w, (n, (Q, r)) in zip(W, D.items()): d = doux(d, cone(p, w, Q[0], .0188, r[0] * .98), .014)
    d = doux(d, cone(p, W[3] * .6 + P[3] * .4, P[3], .0150, .0110), .012)  # le tranchant de la main
    d = doux(d, cone(p, im(400, 700, -8), im(338, 985, -14), .0170, .0120), .012)  # le creux de la main
    q, r = pouce; d = doux(d, cone(p, V(.682, 1.4060, -.0170), q[0], .0165, r[0]), .016); d = doux(d, cone(p, q[0] * .6 + P[0] * .4, q[0] * .15 + P[0] * .85, .0125, .0105), .012)  # la chair entre le pouce et l'index
    t = np.full(len(p), 9.)
    for i in range(3): t = doux(t, cone(p, q[i], q[i + 1], r[i], r[i + 1]), .004)
    d = doux(d, t, .008); F = []
    for P, r in D.values():
        f = np.full(len(p), 9.)
        for i in range(3): f = doux(f, cone(p, P[i], P[i + 1], r[i], r[i + 1]), .0030)
        F.append(doux(f, np.linalg.norm(p - P[1], axis=1) - r[1] * 1.02, .003))
    e = F[0]
    for f in F[1:]: e = doux(e, f, serre)
    return doux(d, e, .0065)
def mailler(f, a, b, h):
    """Un filet de surface : un point par case traversée, ramené sur la surface."""
    N = np.ceil((b - a) / h).astype(int) + 1; X = [a[i] + h * np.arange(N[i]) for i in range(3)]; G = np.stack(np.meshgrid(*X, indexing='ij'), -1); d = f(G.reshape(-1, 3)).reshape(N); s = d < 0
    c = np.zeros(N - 1, int); m = np.zeros((*(N - 1), 3)); k = np.zeros(N - 1)
    C = [(i, j, l) for i in (0, 1) for j in (0, 1) for l in (0, 1)]; co = lambda A, o: A[o[0]:N[0] - 1 + o[0], o[1]:N[1] - 1 + o[1], o[2]:N[2] - 1 + o[2]]
    for o in C:
        for ax in range(3):
            if o[ax]: continue
            q = list(o); q[ax] = 1; d0, d1 = co(d, o), co(d, q); x = (d0 < 0) != (d1 < 0); t = np.where(x, d0 / np.where(x, d0 - d1, 1), 0); w = np.array(o, float) + np.zeros((*x.shape, 3)); w[..., ax] = t; m += w * x[..., None]; k += x
    act = k > 0; I = np.full(N - 1, -1); I[act] = np.arange(act.sum()); ij = np.argwhere(act); P = a + h * (ij + m[act] / k[act][:, None]); T = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; A = np.moveaxis(s, ax, 0); x = A[:-1] != A[1:]; e = np.argwhere(x); e = e[:, [0, 1, 2]]; r = np.zeros((len(e), 3), int); autres = [i for i in range(3) if i != ax]; r[:, ax] = e[:, 0]; r[:, autres[0]] = e[:, 1]; r[:, autres[1]] = e[:, 2]
        ok = (r[:, u] > 0) & (r[:, v] > 0) & (r[:, u] < N[u] - 1) & (r[:, v] < N[v] - 1); r = r[ok]; plein = s[tuple(r.T)]; U, W = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[v]
        q = [I[tuple((r - U - W).T)], I[tuple((r - W).T)], I[tuple(r.T)], I[tuple((r - U).T)]]; q = np.stack(q, 1); q[~plein] = q[~plein][:, ::-1]; T += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    T = np.concatenate(T); assert T.min() >= 0
    g = lambda p: np.stack([(f(p + e) - f(p - e)) / 6e-4 for e in np.eye(3) * 3e-4], 1)
    proj = lambda P, n: P - np.clip(f(P), -h / 2, h / 2)[:, None] * n / np.maximum((n * n).sum(1, keepdims=True), .25)
    for _ in range(3): P = proj(P, g(P))
    # des triangles réguliers : chaque point glisse vers le milieu de ses voisins, le long de la peau
    E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0); c = np.bincount(E.ravel(), minlength=len(P))[:, None]
    for _ in range(6):
        s = np.zeros_like(P); np.add.at(s, E[:, 0], P[E[:, 1]]); np.add.at(s, E[:, 1], P[E[:, 0]]); n = g(P); u = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); d = s / c - P; P = proj(P + .5 * (d - (d * u).sum(1, keepdims=True) * u), n)
    P = proj(P, g(P)); n = g(P); n /= np.linalg.norm(n, axis=1, keepdims=True)
    # le bout ouvert, caché sous la peau du poignet : pas de bouchon
    T = T[~(P[T][:, :, 0] < a[0] + .0085).all(1)]; q = np.unique(T); r = np.full(len(P), -1); r[q] = np.arange(len(q)); return P[q], n[q], r[T]
def ombre(f, P, n):  # l'air autour du point : 1 dehors, 0 au fond d'un creux
    o = np.zeros(len(P)); s = 0
    for l, w in ((.0015, 1.), (.003, 1.), (.006, .8), (.012, .5)): o += w * np.clip(f(P + n * l) / l, 0, 1); s += w
    return o / s
def poids(P):  # au poignet, les os de la peau d'origine ; plus loin, la main seule
    q, _, J, W = POIGNET; w = np.zeros(len(P)); a = W[:, :] * (J == 13); a = a.sum(1)
    for i, p in enumerate(P):
        if p[0] < .705: k = np.exp(-((q - p) ** 2).sum(1) / .005 ** 2) + 1e-12; w[i] = (k * a).sum() / k.sum()
    k = np.clip((P[:, 0] - .680) / .025, 0, 1); k = k * k * (3 - 2 * k); return np.where(P[:, 0] < .705, w + (1 - w) * k, 1)
def ecrire(sortie, pieces):
    E, B = {}, []; bourre = lambda x: x + b'\0' * (-len(x) % 4)
    for nom, (P, n, o, m, T, os) in pieces.items():
        a, e = P.min(0), np.ptp(P, axis=0); N = len(P); J = np.zeros((N, 4), 'u1'); J[:, 0] = os[0]; J[:, 1] = os[1]; w = np.zeros((N, 4), 'u1'); w[:, 0] = np.round(m * 255); w[:, 1] = 255 - w[:, 0]; E[nom] = {'n': N, 't': len(T), 'a': a.tolist(), 'b': e.tolist()}
        B += [np.round((P - a) / e * 65535).astype('<u2').tobytes(), np.round(n * 127).astype('i1').tobytes(), np.round(np.clip(o, 0, 1) * 255).astype('u1').tobytes(), J.tobytes(), w.tobytes(), T.astype('<u2').tobytes()]
    h = json.dumps(E, separators=(',', ':')).encode(); h += b' ' * (-(len(h)) % 4); open(sortie, 'wb').write(struct.pack('<I', len(h)) + h + b''.join(bourre(x) for x in B)); print({k: (v['n'], v['t']) for k, v in E.items()})
if __name__ == '__main__':
    R = {}
    for nom, (D, po) in {'detendue': detendue()}.items():
        f = lambda p: champ(p, D, po); P, n, T = mailler(f, V(.650, 1.310, -.090), V(.880, 1.455, .060), float(sys.argv[2]) if len(sys.argv) > 2 else .0034); o = np.maximum(ombre(f, P, n) ** 1.7, .42); m = poids(P); os = (13, 12)
        k = np.clip((P[:, 0] - .668) / .016, 0, 1)
        for i in np.flatnonzero(k < 1):  # au poignet, la lumière de la peau d'origine
            g = np.exp(-((POIGNET[0] - P[i]) ** 2).sum(1) / .005 ** 2) + 1e-12; q = (g[:, None] * POIGNET[1]).sum(0); n[i] = n[i] * k[i] + (1 - k[i]) * q / np.linalg.norm(q); o[i] = o[i] * k[i] + (1 - k[i])
        n /= np.linalg.norm(n, axis=1, keepdims=True); None if len(sys.argv) < 4 else np.savez(f'{sys.argv[3]}/mains-{nom}.npz', P=P, n=n, T=T, o=o)  # (pour regarder le maillage)
        if nom == 'detendue': P, n, T, os = P * [-1, 1, 1], n * [-1, 1, 1], T[:, ::-1], OS_D
        R[nom] = (P, n, o, m, T, os)
    ecrire(sys.argv[1], R)
