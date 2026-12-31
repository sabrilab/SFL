"""Le bras plié de l'accueil (31/12/2026), le poing sur la cuisse : sculpté plié, dans la pose même où on le voit.
   (pas de commande ici : poingplie.py écrit bras.bin, le bras et le poing ensemble)
   Le bras du match est sculpté tendu : plié, son coude faisait un angle et son avant-bras une quille (tous les juges, vingt tours). Ici les contours sont ceux de l'image de Bola,
   relevés sur elle à la même échelle, puis chaque point est ramené dans la pose de repos par l'inverse de ses os : plié comme à l'accueil, il retombe exactement sur la sculpture.
   Il part sous la manche et finit au poignet, sur la peau d'origine (joueur.bin) : à relancer si le bras ou la pose de l'accueil changent."""
import json, struct, pathlib, numpy as np
from mains import BRAS, POIGNET_PLEIN
RACINE = pathlib.Path(__file__).resolve().parents[4]
# les os de la pose, vus de celui du bras (11) : l'épaule, l'avant-bras, la main ; relevés à l'accueil, au repos
OS = {11: np.eye(4)[:3], 10: np.array([[0.3128, -0.94941, 0.02778, 1.47553], [0.91825, 0.30975, 0.24671, 0.81101], [-0.24284, -0.05167, 0.96869, 0.12073]]), 12: np.array([[0.85581, 0.29755, -0.42315, -0.37126], [-0.36203, 0.92881, -0.07907, 0.26701], [0.3695, 0.22086, 0.9026, -0.4897]]), 13: np.array([[0.46203, -0.31535, -0.92805, 0.75054], [0.47297, 0.97036, -0.09425, -0.36125], [0.85849, -0.36489, 0.55139, -0.00202]])}
# le plan de l'écran : de (x, y) en pixels du zoom et la profondeur (m, vers la caméra) au repère du bras ; le coude y est à (733, 259)
PLAN = np.array([[6.39309e-05, 0.000455685, 0.0441415], [0.000280006, -6.3291e-05, 0.759569], [-0.000332096, 4.30852e-05, 0.648928]])
COUDE, ICI = np.array([.46863, 1.41454, -.04237]), np.array([733.284, 259.032, 0])
vers = lambda q: COUDE + (q - ICI) @ PLAN.T            # zoom → bras
zoom = lambda p: ICI + (p - COUDE) @ np.linalg.inv(PLAN).T
lisse = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def lire_poids():
    b = open(RACINE / 'public/jeu/chars/sculpte/joueur.bin', 'rb').read(); l = struct.unpack('<I', b[:4])[0]; o = 4 + l; al = lambda x: (x + 3) // 4 * 4
    for k, v in json.loads(b[4:o]).items():
        n = v['n']; o += al(n * 6) + al(n * 3); O = np.frombuffer(b, 'u1', n, o) / 255; o += al(n) + 8 * n; T = np.frombuffer(b, '<u2', v['t'] * 3, o).reshape(-1, 3); o += al(v['t'] * 6)
        if k == 'bras': return O, T
P0, N0, J0, W0 = BRAS; O0, T0 = lire_poids(); g = (P0[:, 0] > .28) & (P0[:, 0] < .70) & (P0[:, 1] > 1.2); r = np.cumsum(g) - 1; T0 = r[T0[g[T0].all(1)]]; P0, N0, O0 = P0[g], N0[g], O0[g]
IDS = (10, 11, 12, 13); W0 = np.stack([(W0[g] * (J0[g] == j)).sum(1) for j in IDS], 1); W0 /= W0.sum(1, keepdims=True)
FF = np.stack([OS[j] for j in IDS]); plier = lambda p, w: np.einsum('ij,jkl,il->ik', w, FF, np.c_[p, np.ones(len(p))])[:, :3]
Z0 = zoom(plier(P0, W0)); ECH = 2215.  # pixels du zoom par mètre
# ── l'axe : la chair, pas l'os ; droit du coude au poignet et du coude à la manche, l'angle arrondi
AXE = np.array([[643, -150], [650, -90], [658, -10], [667, 50], [719, 314], [568, 648], [523, 694]], float)
def courbe(sigma=42):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(AXE, axis=0), axis=1))]; t = np.arange(0, s[-1], 1.); C = np.stack([np.interp(t, s, AXE[:, i]) for i in (0, 1)], 1)
    k = np.exp(-(np.arange(-120, 121) / sigma) ** 2 / 2); k /= k.sum(); D = np.stack([np.convolve(np.pad(C[:, i], 120, mode='reflect', reflect_type='odd'), k, 'valid') for i in (0, 1)], 1)
    return t - s[4], D
SC, CC = courbe(); TC = np.gradient(CC, axis=0); TC /= np.linalg.norm(TC, axis=1, keepdims=True)
# ── les contours (pixels du zoom, le long de l'axe, 0 au coude) : dehors, dedans, devant, derrière, et la profondeur de l'axe (m)
cle = lambda s, k: np.interp(s, *np.array(k, float).T)
def doux(f, s, e=16): d = np.linspace(-2.2, 2.2, 23); w = np.exp(-d * d / 2); return sum(a * f(s + e * b) for a, b in zip(w, d)) / w.sum()
DEHORS = [(-420, 88), (-330, 112), (-265, 119), (-200, 116), (-140, 111), (-80, 107), (-30, 107), (0, 112), (30, 113), (65, 111), (100, 109), (140, 103), (180, 94), (220, 85), (260, 76), (300, 70), (340, 67), (420, 64)]
DEDANS = [(-420, 88), (-330, 110), (-265, 117), (-200, 114), (-140, 109), (-90, 103), (-45, 98), (-10, 98), (20, 102), (55, 111), (95, 113), (135, 108), (175, 98), (215, 89), (255, 80), (300, 73), (340, 71), (420, 68)]
DEVANT = [(-420, .0380), (-330, .0469), (-250, .0516), (-180, .0514), (-110, .0472), (-50, .0456), (0, .0472), (50, .0495), (100, .0496), (150, .0456), (200, .0400), (250, .0341), (300, .0300), (340, .0283), (420, .0270)]
DERRIERE = [(-420, .0380), (-330, .0469), (-250, .0507), (-180, .0494), (-110, .0462), (-50, .0451), (0, .0462), (50, .0466), (100, .0452), (150, .0412), (200, .0357), (250, .0301), (300, .0263), (340, .0253), (420, .0250)]
FOND = [(-420, -.0085), (-250, -.0085), (-100, -.0010), (0, .0030), (100, .0028), (220, .0030), (300, .0036), (420, .0050)]
bosse = lambda x, l: np.exp(-(x / l) ** 2)
def pli(s, a, haut=13, bas=13):
    """le pli du coude : une ligne courte, de l'intérieur vers nous, qui remonte vers le biceps ; haut et bas, sa douceur (pixels) de chaque côté"""
    u = np.maximum(np.pi - np.abs(a), 0); d = s + 4 + 34 * u * (a >= 0); return bosse(d, np.where(d < 0, haut, bas)) * np.where(a < 0, lisse(u, .7, .1), lisse(u, 1.30, .45))
def rayon(s, a):
    """le rayon (m) à la distance s de l'axe, dans la direction a : 0 dehors (la pointe du coude), pi/2 vers nous, pi au pli"""
    c, d = np.cos(a), np.sin(a); x = np.where(c > 0, doux(lambda t: cle(t, DEHORS), s), doux(lambda t: cle(t, DEDANS), s)) / ECH; y = np.where(d > 0, doux(lambda t: cle(t, DEVANT), s), doux(lambda t: cle(t, DERRIERE), s))
    n = 2.15; R = (np.abs(c / x) ** n + np.abs(d / y) ** n) ** (-1 / n); w = lambda b: np.angle(np.exp(1j * (a - b)))
    # le long supinateur : il naît sur le côté du bras, passe devant le coude et fait le galbe de l'avant-bras
    R = R + .0030 * bosse(w(np.interp(s, [-90, 180], [.75, 2.15])), .52) * lisse(s, -110, 10) * lisse(s, 230, 90)
    # le creux entre lui et la pointe du coude, puis la pointe, arrondie
    R = R - .0016 * bosse(w(.30), .34) * bosse(s - 62, 46) + .0006 * bosse(w(.05), .60) * bosse(s - 4, 44)
    # le biceps, qui finit au pli
    R = R + .0018 * bosse(w(1.95), .75) * bosse(s + 170, 80) - .0012 * bosse(w(2.35), .45) * bosse(s + 62, 34)
    return R - .0026 * pli(s, a)
def rayons(o, d, A, B, C):  # la distance de o, dans la direction d, à la dernière peau traversée
    e1, e2 = B - A, C - A; out = np.full(len(o), np.nan)
    for i in range(len(o)):
        h = np.cross(d[i], e2); a = (e1 * h).sum(1); ok = np.abs(a) > 1e-14; f = np.where(ok, 1 / np.where(ok, a, 1), 0); s = o[i] - A; u = f * (s * h).sum(1); q = np.cross(s, e1); v = f * (q @ d[i]); t = f * (e2 * q).sum(1)
        k = ok & (u >= -1e-5) & (v >= -1e-5) & (u + v <= 1 + 1e-5) & (t > .004) & (t < .09); out[i] = t[k].max() if k.any() else np.nan
    return out
NA, S = 72, np.r_[np.arange(-400, -120, 13), np.arange(-120, 150, 7), np.arange(150, 402, 10)]
def sculpter():
    a = np.arange(NA) * 2 * np.pi / NA; c = np.stack([np.interp(S, SC, CC[:, i]) for i in (0, 1)], 1); t = np.stack([np.interp(S, SC, TC[:, i]) for i in (0, 1)], 1); p = np.stack([t[:, 1], -t[:, 0]], 1)  # p : vers le dehors
    f = doux(lambda x: cle(x, FOND), S, 26); s, A = np.meshgrid(S, a, indexing='ij'); R = rayon(s, np.angle(np.exp(1j * A)))
    # sous la manche et au poignet, la peau d'origine
    k = 1 - lisse(s, -345, -285); C3 = np.concatenate([c, f[:, None]], 1); V = vers(Z0); o = vers(C3); D = np.cos(A)[..., None] * (vers(C3 + np.c_[p * ECH, 0 * f]) - o)[:, None] + np.sin(A)[..., None] * PLAN[:, 2]; D /= np.linalg.norm(D, axis=-1, keepdims=True)
    m = k > 0; O = np.repeat(o[:, None], NA, 1); r = np.full(R.shape, np.nan); r[m] = rayons(O[m], D[m], *(V[T0[:, i]] for i in range(3)))
    for i in range(len(S)):  # un rayon perdu : ses voisins
        b = np.isnan(r[i]) & m[i]
        if b.any(): r[i][b] = np.interp(np.flatnonzero(b), np.flatnonzero(~b & m[i]), r[i][~b & m[i]], period=NA) if (~b & m[i]).any() else R[i][b]
    R = np.where(m, R * (1 - k) + (np.nan_to_num(r) + POIGNET_PLEIN * (s > 0)) * k, R); return O + D * R[..., None], R
def normales(X):
    d = lambda u: np.gradient(u, axis=0); e = np.roll(X, -1, 1) - np.roll(X, 1, 1); n = np.cross(e, d(X)); n /= np.linalg.norm(n, axis=-1, keepdims=True); return n * np.sign((n * (X - X.mean(1, keepdims=True))).sum(-1).mean())
def triangles(n):
    i, j = np.meshgrid(np.arange(n - 1), np.arange(NA), indexing='ij'); a = i * NA + j; b = i * NA + (j + 1) % NA; return np.concatenate([np.stack([a, b, a + NA], -1).reshape(-1, 3), np.stack([b, b + NA, a + NA], -1).reshape(-1, 3)])
def ranger(X, n, V=None):
    """de la pose au repos : chaque point ramené par l'inverse de ses os, avec les poids tels qu'ils seront lus (l'inverse est exact) ; ceux de la peau d'origine la plus proche, et la main seule où V vaut 1"""
    A = plier(P0, W0); w = np.zeros((len(X), 4)); o = np.zeros(len(X))
    for i, p in enumerate(X): d = np.exp(-((A - p) ** 2).sum(1) / .009 ** 2) + 1e-12; w[i] = (d[:, None] * W0).sum(0) / d.sum(); d = np.exp(-((A - p) ** 2).sum(1) / .006 ** 2) + 1e-12; o[i] = (d * O0).sum() / d.sum()
    if V is not None: w = w * (1 - V[:, None]) + V[:, None] * [0, 0, 0, 1]
    W = np.round(w * 255).astype(int); W[np.arange(len(W)), W.argmax(1)] += 255 - W.sum(1); M = np.einsum('ij,jkl->ikl', W / 255, FF)
    P = np.linalg.solve(M[:, :, :3], (X - M[:, :, 3])[..., None])[..., 0]; m = np.linalg.solve(M[:, :, :3], n[..., None])[..., 0]; return P, m / np.linalg.norm(m, axis=1, keepdims=True), W, o
def ecrire(sortie, pieces):
    E, B = {}, []; bourre = lambda x: x + b'\0' * (-len(x) % 4)
    for nom, (P, m, W, o, T) in pieces.items():
        e, d = P.min(0), np.ptp(P, axis=0); N = len(P); E[nom] = {'n': N, 't': len(T), 'a': e.tolist(), 'b': d.tolist()}
        B += [np.round((P - e) / d * 65535).astype('<u2').tobytes(), np.round(m * 127).astype('i1').tobytes(), np.round(np.clip(o, 0, 1) * 255).astype('u1').tobytes(), np.tile(np.array(IDS, 'u1'), (N, 1)).tobytes(), W.astype('u1').tobytes(), T.astype('<u2').tobytes()]
    h = json.dumps(E, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(sortie, 'wb').write(struct.pack('<I', len(h)) + h + b''.join(bourre(x) for x in B)); print({k: (v['n'], v['t']) for k, v in E.items()})
def bras():
    """le bras dans la pose : ses points, ses normales, ses triangles et la distance de chaque point au coude"""
    X, _ = sculpter(); X = X[:np.searchsorted(S, 378)]; n = normales(X); T = triangles(len(X)); X, n = X.reshape(-1, 3), n.reshape(-1, 3); a, b, c = (X[T[:, i]] for i in range(3))
    return X, n, T if (np.cross(b - a, c - a) * n[T[:, 0]]).sum() > 0 else T[:, ::-1], np.repeat(S[:len(X) // NA], NA)
