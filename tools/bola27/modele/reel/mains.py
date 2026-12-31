"""Les mains de l'accueil (31/12/2026), sculptées : des doigts en capsules fondues les unes dans les autres (un champ de distances), puis un maillage lisse.
   python3 tools/bola27/modele/reel/mains.py public/jeu/chars/sculpte/mains.bin [pas, 0.0034]      (numpy)
   Deux pièces, dans la pose de repos du corps : « poing » (la gauche, sur la cuisse) et « detendue » (la droite, qui pend). Le poignet reprend celui de joueur.bin,
   rayon, lumière et os : à relancer si le bras change. rendu/pose-accueil.js les monte à la place des mains du match, à l'accueil seulement."""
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
def tube(p, gros=0):
    """le poignet du corps, tel quel : son rayon autour de l'os, lu sur le maillage ; il commence sous la peau et finit juste au-dessus"""
    q = POIGNET[0]; r = np.hypot(q[:, 1] - AXE[0], q[:, 2] - AXE[1]); a = np.arctan2(q[:, 1] - AXE[0], q[:, 2] - AXE[1]); ok = np.abs(q[:, 0] - .665) < .03
    x = np.clip(p[:, 0], .650, .684); R = np.hypot(p[:, 1] - AXE[0], p[:, 2] - AXE[1]); A = np.arctan2(p[:, 1] - AXE[0], p[:, 2] - AXE[1]); out = np.empty(len(p))
    for i in range(0, len(p), 20000):
        s = slice(i, i + 20000); da = np.angle(np.exp(1j * (A[s, None] - a[None, ok]))); w = np.exp(-(da / .16) ** 2 - ((x[s, None] - q[None, ok, 0]) / .0055) ** 2) + 1e-12; out[s] = (w * r[ok]).sum(1) / w.sum(1)
    out += np.interp(x, [.655, .661, .670, .684], [-.0035, -.0014, .0004, .0010]); d = (R - out - gros) * .9; e = np.maximum(p[:, 0] - .684, 0); d = np.where(e > 0, np.hypot(np.maximum(d + .012, 0), e) - .012, d); return np.maximum(d, .657 - p[:, 0])
MCP = {'index': V(.765, 1.4030, .0085), 'majeur': V(.7715, 1.4085, -.0135), 'annulaire': V(.7705, 1.4080, -.0355), 'auriculaire': V(.7630, 1.4040, -.0565)}
def doigt(m, longs, plis, z, r, spire=0):
    """les trois phalanges : longueurs, plis (degrés, cumulés), dérive en z, rayons"""
    P = [m]; a = 0
    for L, f in zip(longs, plis):
        a += np.radians(f); P.append(P[-1] + L * V(np.cos(a) * np.cos(z), -np.sin(a), np.sin(z)))
    return P, r
def poing():
    D = {'index': doigt(MCP['index'], (.0370, .0270, .0170), (38, 92, 66), -.045, (.0127, .0121, .0116, .0104)),
         'majeur': doigt(MCP['majeur'], (.0400, .0290, .0180), (42, 92, 66), -.01, (.0129, .0123, .0118, .0106)),
         'annulaire': doigt(MCP['annulaire'], (.0370, .0275, .0180), (46, 92, 64), .03, (.0125, .0119, .0114, .0102)),
         'auriculaire': doigt(MCP['auriculaire'], (.0310, .0230, .0160), (50, 90, 62), .09, (.0117, .0110, .0104, .0094))}
    pouce = ([V(.7000, 1.3950, .0010), V(.7300, 1.3790, .0135), V(.7620, 1.3640, .0190), V(.7800, 1.3545, .0212)], (.0165, .0140, .0124, .0108))
    return D, pouce
def detendue():
    D = {'index': doigt(MCP['index'], (.0400, .0260, .0210), (16, 30, 18), -.02, (.0118, .0106, .0098, .0082)),
         'majeur': doigt(MCP['majeur'], (.0440, .0290, .0220), (24, 34, 20), -.01, (.0120, .0108, .0100, .0084)),
         'annulaire': doigt(MCP['annulaire'], (.0410, .0270, .0220), (30, 36, 20), .01, (.0115, .0103, .0095, .0080)),
         'auriculaire': doigt(MCP['auriculaire'], (.0320, .0210, .0190), (34, 36, 20), .03, (.0104, .0092, .0085, .0072))}
    return D, ([V(.7000, 1.3950, .0020), V(.7320, 1.3830, .0230), V(.7660, 1.3700, .0290), V(.7950, 1.3570, .0270)], (.0170, .0144, .0126, .0100))
def champ(p, D, pouce, serre=.0012, gros=0):
    # la paume : quatre métacarpiens fondus, et le tube du poignet
    W = [V(.678, 1.4165, -.0190), V(.676, 1.4180, -.0290), V(.676, 1.4175, -.0400), V(.678, 1.4160, -.0480)]; d = tube(p, gros)
    for w, (n, (P, r)) in zip(W, D.items()): d = doux(d, cone(p, w, P[0] - V(.004, .0015, 0), .0185, r[0] * .98), .014)
    d = doux(d, cone(p, V(.690, 1.4000, -.045), V(.745, 1.3930, -.050), .0160, .0135), .012)  # le tranchant de la main
    d = doux(d, cone(p, V(.722, 1.3920, .0120), V(.752, 1.3930, .0080), .0125, .0115), .012)  # la peau entre le pouce et l'index
    q, r = pouce; d = doux(d, cone(p, V(.682, 1.4030, -.0150), q[0], .0165, r[0]), .014); t = np.full(len(p), 9.)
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
    for nom, (D, po) in {'poing': poing(), 'detendue': detendue()}.items():
        f = lambda p: champ(p, D, po, gros=POIGNET_PLEIN if nom == 'poing' else 0); P, n, T = mailler(f, V(.650, 1.310, -.090), V(.880, 1.455, .060), float(sys.argv[2]) if len(sys.argv) > 2 else .0034); o = ombre(f, P, n) ** (2.4 if nom == 'poing' else 1.7); m = poids(P); os = (13, 12)
        k = np.clip((P[:, 0] - .668) / .016, 0, 1)
        for i in np.flatnonzero(k < 1):  # au poignet, la lumière de la peau d'origine
            g = np.exp(-((POIGNET[0] - P[i]) ** 2).sum(1) / .005 ** 2) + 1e-12; q = (g[:, None] * POIGNET[1]).sum(0); n[i] = n[i] * k[i] + (1 - k[i]) * q / np.linalg.norm(q); o[i] = o[i] * k[i] + (1 - k[i])
        n /= np.linalg.norm(n, axis=1, keepdims=True); None if len(sys.argv) < 4 else np.savez(f'{sys.argv[3]}/mains-{nom}.npz', P=P, n=n, T=T, o=o)  # (pour regarder le maillage)
        if nom == 'detendue': P, n, T, os = P * [-1, 1, 1], n * [-1, 1, 1], T[:, ::-1], OS_D
        R[nom] = (P, n, o, m, T, os)
    ecrire(sys.argv[1], R)
