"""Le crampon, monté sur la forme d'un vrai pied (29/12, Bola : « elles ont l'air trop plates […] comme un vrai pied ») : le cou-de-pied monte
jusqu'à la cheville, le col entoure la malléole, le talon est plein, la languette dépasse sous de vrais lacets, la semelle suit la voûte.
    python crampon.py <forme.npy> <sortie.npz> [gros=0] [dôme=0.22] [dessous=0.0128] [barrettes=1] [long=0] [profil=0] [barres=0] [col=0] [semelle=0.0212] [nez=0] [épaule=0.20] [cambre=0] [pointe=1.80]
    (barres : 7 = sept lacets droits ; -1 = croisés, épais)
Quatre morceaux, dits au nuanceur par l'ombre de chaque point (0..255 = 64 × morceau + reste) : 0 la tige (le reste dit la distance au bord
de l'ouverture), 1 la semelle et les barrettes, 2 les lacets, 3 la languette et le dedans."""
import sys, os, numpy as np
EV = lambda k, d: float(os.environ.get(k, d))
from forme import Champ
from scipy.interpolate import PchipInterpolator as Pch
C = Champ(np.load(sys.argv[1])); doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
CX, CZ = .1445, -.036                                                   # l'axe de la cheville
epais = lambda z: .0046 + .0022 * doux(z, .070, .130)                    # l'épaisseur de la tige : le bout est plus rembourré
SEMELLE = float(sys.argv[11]) if len(sys.argv) > 11 else .0212             # le haut de la semelle (à plat)
ressort = lambda z: .0085 * doux(z, .085, .185) + .0012 * doux(-z, .05, .10)    # la pointe et le talon se relèvent un peu
CAMBRE = float(sys.argv[14]) if len(sys.argv) > 14 else 0.                # (jurys 32 et 33 : « une semelle en plaque droite ») sous la voûte, la semelle remonte, dessus et dessous
V, X, A, n0 = [], [], [], 0
def poser(P, tris, morceau, reste=1.):
    global n0
    a = np.broadcast_to(np.asarray(reste, float), len(P)); V.append(np.asarray(P, float)); X.append(np.asarray(tris, int).reshape(-1, 3) + n0); A.append(morceau * 64 + np.round(np.clip(a, 0, 1) * 63)); n0 += len(P)
def tisser(m, L, ferme=True): return [q for i in range(L - 1) for j in range(m if ferme else m - 1) for q in ((i * m + j, i * m + (j + 1) % m, (i + 1) * m + j), (i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j))]
def long(P): return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
def etaler(P, s): l = long(P); return np.stack([np.interp(np.asarray(s) * l[-1], l, P[:, k]) for k in range(3)], 1)

# ── l'empreinte : le tour de la semelle, de la pointe au talon, côté dehors puis côté dedans ──
def empreinte(y, marge):
    a = np.linspace(0, 2 * np.pi, 720, endpoint=False); c = np.array([.152, y, .035]); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); P = C.rayon(np.tile(c, (720, 1)), d, .02, .2, 400)
    P = C.pose(np.stack([P[:, 0], P[:, 1], P[:, 2]], 1), .004); P[:, 1] = y
    for _ in range(30): G = C.n(P); G[:, 1] = 0; G /= np.maximum(np.linalg.norm(G, axis=1, keepdims=True), 1e-9); P -= ((C.f(P) - epais(P[:, 2]) - marge) * .8)[:, None] * G
    P[:, 1] = y; return P
def deux(P, N):                                                          # N colonnes, la pointe en 0, le talon en N/2, régulières de chaque côté
    f, b = np.argmax(P[:, 2] + .25 * (P[:, 0] - .150) * 0), np.argmin(P[:, 2]); Q = np.roll(P, -f, 0); b = (b - f) % len(P); Q = np.concatenate([Q, Q[:1]]); h = N // 2
    return np.concatenate([etaler(Q[:b + 1], np.arange(h) / h), etaler(Q[b:], np.arange(h) / h)])
N = 60; E0 = deux(empreinte(.030, 0.), N)

# ── l'ouverture : le bas du laçage, ses deux bords, puis le col, plus bas sous la malléole, plus haut au tendon ──
def arete(z):                                                            # la ligne du cou-de-pied : le plus haut de la forme, un peu vers le gros orteil
    z = np.asarray(z, float); x = np.interp(z, [-.01, .02, .06, .10, .14], [.1465, .1480, .1525, .1580, .1625]); return x
ZB, ZH = .0980, .0230                                                    # le bas et le haut du laçage
def bord(cote, n=60):
    z = np.linspace(ZB, ZH, 34); w = np.interp(z, [ZH, .06, ZB - .006, ZB], [.0165 * EV('OUV', 1), .0130 * EV('OUV', 1), .0095 * EV('OUB', 1), .0]) * cote; x = arete(z) + w; P = C.rayon(np.stack([x, 0 * z + .035, z - .006], 1), np.tile([0, 1., .10], (34, 1)), epais(z), .16)
    a0 = np.arctan2(P[-1, 0] - CX, P[-1, 2] - CZ); a = np.linspace(a0, cote * np.pi, 40)[1:]; k = (a - a0) / (cote * np.pi - a0)
    y = Pch([0, .16, .42, .60, .80, 1.], [P[-1, 1], P[-1, 1] - .0030, .0850 if cote > 0 else .0890, .0855 if cote > 0 else .0895, .0955, .1030])(k)
    Q = C.rayon(np.stack([0 * a + CX, y, 0 * a + CZ - .004], 1), np.stack([np.sin(a), 0 * a, np.cos(a)], 1), .0038, .1); return etaler(np.concatenate([P, Q]), np.linspace(0, 1, 200))
BD, BG = bord(1), bord(-1)
u = np.arange(N // 2 + 1) / (N // 2); place = Pch([0, .10, .22, .40, .56, .70, 1.], [0, .035, .11, .27, .50, .67, 1.])(u)
O1 = np.concatenate([etaler(BD, place[:-1]), etaler(BG, place[1:])[::-1]])
O1[0] = etaler(BD, [0])[0]

# ── la tige : chaque colonne monte de la semelle à l'ouverture, en restant sur la forme ──
z0 = np.clip(E0[:, 2], -.052, .118); c = np.stack([np.interp(z0, [-.05, .02, .12], [.1445, .1480, .1600]), np.interp(z0, [-.05, .0, .05, .10, .12], [.058, .052, .043, .036, .034]), z0], 1)
d0 = E0 - c; d1 = O1 - c; l0, l1 = (np.linalg.norm(d, axis=1, keepdims=True) for d in (d0, d1)); d0 /= l0; d1 /= l1; M = 48; colonnes = np.zeros((N, M + 1, 3)); an = np.arccos(np.clip((d0 * d1).sum(1), -1, 1))[:, None]
for m in range(M + 1):
    k = m / M; d = (np.sin((1 - k) * an) * d0 + np.sin(k * an) * d1) / np.sin(an); P = C.rayon(c, d, 0.0046, .2, 260); colonnes[:, m] = C.pose(P, epais(P[:, 2]), 3) if 0 < m < M else (E0 if m == 0 else O1)
DIST = np.array([.0, .0016, .0042, .0085, .0140, .0210]); NEZ = float(sys.argv[12]) if len(sys.argv) > 12 else 0.; BAS = 9 if NEZ else 7       # les rangs près de l'ouverture (m), puis le reste, régulier
def rangs(P):
    l = long(P); t = l[-1]; d = np.minimum(DIST, t * np.linspace(0, .62, len(DIST))); s = np.concatenate([(np.linspace(0, 1, BAS + 1) ** (1.35 if NEZ else 1.))[:-1] * (t - d[-1]), (t - d)[::-1]]); return np.stack([np.interp(s, l, P[:, k]) for k in range(3)], 1), t - s
R = [rangs(q) for q in colonnes]; G = np.stack([r[0] for r in R], 1); D = np.stack([r[1] for r in R], 1)      # (rangs, colonnes, 3)
L = len(G)
for r in range(1, L - 1): # un lissage léger dans le sens du tour : aucune colonne ne se serre
    pass
col = doux(np.abs((np.arange(N) + N / 2) % N - N / 2) / (N / 2), .44, .60)                                      # (le col, pas le laçage)
Nn = C.n(G.reshape(-1, 3)).reshape(G.shape); dosC = doux(np.abs((np.arange(N) + N / 2) % N - N / 2) / (N / 2), .80, .97)   # (le talon, tout derrière : le bord y rentre au lieu de s'évaser)
bourrelet = np.exp(-((D - .0065) / .0050) ** 2) * .0018 * col[None] * (1 - .75 * dosC[None]) - np.exp(-((D - .0175) / .0050) ** 2) * .0006 * col[None] + np.exp(-((D - .0045) / .0035) ** 2) * .0009 * (1 - col[None])
G = G + Nn * bourrelet[..., None]
G -= Nn * (np.exp(-(D / .0070) ** 2) * .0022 * dosC[None])[..., None]
av = doux(G[..., 2], .085, .125); hz = Nn * [1, 0, 1]; G -= hz * (.0020 * av * np.exp(-((G[..., 1] - .0440) / .0090) ** 2) + .0014 * av)[..., None]     # le bout s'arrondit vers le haut : un dôme
COLS = float(sys.argv[10]) if len(sys.argv) > 10 else 0.; G -= Nn * [1, 0, 1] * (np.exp(-(D / .0110) ** 2) * COLS * (col[None] * (1 - .6 * dosC[None])))[..., None]   # (31e jury : « un col trop ouvert, la cheville posée dedans ») le col se referme sur la cheville
G[0, :, 1] = SEMELLE - .0006 + CAMBRE * np.exp(-((G[0, :, 2] + .004) / .034) ** 2); G[0] -= Nn[0] * [1, 0, 1] * .0010
code = np.where(D < .020, 63 - D / .0005, 23 * np.clip(1 - (D - .020) / np.maximum(D[0][None] - .020, 1e-4), 0, 1)) / 63.   # 63 : au bord ; un cran tous les demi-millimètres sur 2 cm ; puis 23 → 0 à la semelle
# le bord se retourne : l'épaisseur, puis la doublure
def dedans(q, e): i = L - 1 - np.arange(L); P = np.stack([np.stack([np.interp(q, D[i, j], G[i, j, k]) for k in range(3)]) for j in range(N)]); return P - C.n(P) * e
e = .0030 + .0012 * col[:, None]
tige = np.concatenate([G.reshape(-1, 3)]); poser(tige, tisser(N, L), 0, code.ravel())
Lr = [G[-1], dedans(.0004, e * .40) + [0, .0009, 0] * np.ones((N, 1)) * col[:, None], dedans(.0014, e), dedans(.0100, e * 1.05)]; poser(np.concatenate(Lr), tisser(N, 4), 3, np.repeat([.95, .85, .55, .12], N))

# ── la languette : sous les lacets, elle dépasse du col, rembourrée, le bout arrondi ──
zt = np.linspace(ZB - .001, ZH + .004, 12); axeL = C.rayon(np.stack([arete(zt), 0 * zt + .035, zt - .006], 1), np.tile([0, 1., .10], (12, 1)), .0030, .16)
yh = np.linspace(axeL[-1, 1] + .004, axeL[-1, 1] + .019 + EV('HL', 0), 6); haut = C.rayon(np.stack([0 * yh + arete(ZH - .005), yh, 0 * yh - .03], 1), np.tile([0, 0, 1.], (6, 1)), .0030, .12); axeL = np.concatenate([axeL, haut]); lt = long(axeL); T = 13; axeL = etaler(axeL, np.linspace(0, 1, T)); s = np.linspace(0, lt[-1], T)
fin = lt[-1]; larg = np.interp(s, [0, fin * .25, fin * .7, fin * .86, fin], [.0100, .0150 * EV('OUV', 1), .0205 * EV('LANG', 1), .0205 * EV('LANG', 1), .0165 * EV('LANG', 1)]); W = np.linspace(-1, 1, 9); Pl = []
for i in range(T):
    ec = doux(s[i], fin * .72, fin); q = axeL[i] + np.stack([W * larg[i], 0 * W, 0 * W], 1); t0 = .0030 + .0036 * EV('DEC', 1) * ec; q = C.pose(q, t0, 14)
    q[:, 1] -= (.0070 * np.abs(W) ** 2.6) * doux(s[i], fin * .80, fin) ; Pl.append(q)
Pl = np.array(Pl); Nl = C.n(Pl.reshape(-1, 3)).reshape(Pl.shape); dos = Pl - Nl * .0042; bombe = (1 - np.abs(W) ** 4)[None, :, None] * .0010; Pl = Pl + Nl * bombe
# le tour : devant, le bord du haut, derrière
rang = [Pl[i] for i in range(T)] + [Pl[-1] * .55 + dos[-1] * .45 + [0, .0022, 0]] + [dos[-1]] + [dos[i] for i in (T - 2, T - 3, T - 5)]
ombre = [np.full(9, .50 + .5 * doux(s[i], fin * .60, fin * .80)) for i in range(T)] + [np.full(9, 1.)] + [np.full(9, v) for v in (.8, .5, .3, .15)]
poser(np.concatenate(rang), tisser(9, len(rang), False), 3, np.concatenate(ombre))

# ── les lacets : plats, croisés, d'un œillet à l'autre ──
def oeillets(cote): B = bord(cote); q = np.linspace(.055, .435, 6); P = etaler(B, q); n = C.n(P); tg = np.gradient(P, axis=0); d = np.cross(tg, n) * cote; d /= np.linalg.norm(d, axis=1, keepdims=True); d *= np.sign((d * [cote, 0, 0]).sum(1))[:, None]; return C.pose(P + d * .0062, epais(P[:, 2]) + .0004)
OD, OG = oeillets(1), oeillets(-1)
def lacet(a, b, haut, m=9, large=.0025, haute=.0011):
    k = np.linspace(0, 1, m); P = a + (b - a) * k[:, None]; arc = np.sin(np.pi * k); lv = epais(P[:, 2]) + .0012 + haut * np.exp(-((k - .5) / .16) ** 2) - .0024 * (np.exp(-(k / .07) ** 2) + np.exp(-((1 - k) / .07) ** 2)); P = C.pose(P, lv); n = C.n(P)
    tg = np.gradient(P, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); tr = np.cross(n, tg); tr /= np.linalg.norm(tr, axis=1, keepdims=True); Q = []
    for a_ in np.arange(6) / 6 * 2 * np.pi: Q.append(P + tr * (large * np.cos(a_)) + n * (haute * np.sin(a_)))
    poser(np.stack(Q, 1).reshape(-1, 3), tisser(6, m), 2, np.repeat(np.interp(k, [0, .1, .9, 1], [.45, 1, 1, .45]), 6))
BARRES = int(float(sys.argv[9])) if len(sys.argv) > 9 else 0
if BARRES > 0:                                                            # (30/12, l'image de Bola : des lacets droits, épais, en travers de la languette, l'un au-dessus de l'autre)
    q_ = np.linspace(0, 5, BARRES); po = lambda O, q: np.stack([np.interp(q, np.arange(6), O[:, k]) for k in range(3)], 1)
    for a_g, a_d in zip(po(OG, q_), po(OD, q_)): lacet(a_g, a_d, .0008, 9, .0031, .0019)
elif BARRES < 0:                                                         # (jurys 32 et 33 : « des lacets fins qui s'emmêlent », puis « des barreaux d'échelle, jamais croisés ») croisés, mais épais, un dessous et un dessus francs
    e_ = (.0031 * EV('LAC', 1), .0017 * EV('LAH', 1)); lacet(OG[0], OD[0], .0004, 9, *e_)
    for i in range(5): lacet(OD[i], OG[i + 1], .0002, 9, *e_); lacet(OG[i], OD[i + 1], .0030, 9, *e_)
    lacet(OG[5], OD[5], .0016, 9, *e_)
else:
    lacet(OG[0], OD[0], .0)
    for i in range(5): lacet(OD[i], OG[i + 1], .0002); lacet(OG[i], OD[i + 1], .0019)
    lacet(OG[5], OD[5], .0010)

# ── la semelle : un bord franc, plus haut au talon et sous la voûte, le dessous creusé ──
creux = lambda z: np.exp(-((z + .004) / .034) ** 2)
SOUS = float(sys.argv[5]) if len(sys.argv) > 5 else .0128; dessous = lambda z: SOUS + (.0036 + .6 * CAMBRE) * creux(z)
def tour(marge, y, N2=N): P = deux(empreinte(.030, marge), N2); hn = C.n(P) * [1, 0, 1]; P -= hn * (.0014 * doux(P[:, 2], .085, .125))[:, None]; P[:, 1] = y(P[:, 2]) if callable(y) else y; return P
rebord = lambda z: SEMELLE + CAMBRE * creux(z) + .0016 * doux(-z, .035, .075) + .0022 * doux(z, .105, .150)
S_ = [tour(-.0016, rebord), tour(-.0002, lambda z: rebord(z) + .0002), tour(.0004, lambda z: rebord(z) - .0012), tour(.0002, lambda z: dessous(z) + .0018), tour(-.0004, dessous), tour(-.014, lambda z: dessous(z) + .0006)]
poser(np.concatenate(S_), [(a, c_, b) for a, b, c_ in tisser(N, 6)], 1, np.repeat([.75, 1., 1., .85, .62, .5], N)); m = S_[-1].copy()
h = N // 2; pl = [(j, j + 1, N - j - 1) for j in range(1, h - 1)] + [(j, N - j - 1, N - j) for j in range(1, h)] + [(0, 1, N - 1)]; poser(m, [(a, c_, b) for a, b, c_ in pl], 1, .5)
TOUR = tour(0., 0.)
def barrette(z0, k, r0, bas=.0021):                                      # k : 0 côté dedans, 1 côté dehors
    i = np.abs(TOUR[:, 2] - z0); d, g = TOUR[1:N // 2], TOUR[N // 2 + 1:]; xd, xg = d[np.argmin(np.abs(d[:, 2] - z0)), 0], g[np.argmin(np.abs(g[:, 2] - z0)), 0]; x0 = xg + (xd - xg) * k; r0 = r0 * (float(sys.argv[6]) if len(sys.argv) > 6 else 1.)
    a = np.arange(9) / 9 * 2 * np.pi; Q = [np.stack([x0 + r0 * r * np.cos(a), 0 * a + y, z0 + 1.35 * r0 * r * np.sin(a)], 1) for y, r in ((dessous(z0) + .0015, 1.25), (dessous(z0) - .0012, 1.0), (bas + .0012, .66), (bas, .50))]; Q.append(np.array([[x0, bas, z0]])); poser(np.concatenate(Q), tisser(9, 4) + [(27 + j, 27 + (j + 1) % 9, 36) for j in range(9)], 1, np.concatenate([np.repeat([.5, .7, .3, .3], 9), [.3]]))
for z0, k, r0 in ((.128, .24, .0068), (.128, .76, .0068), (.100, .13, .0074), (.098, .87, .0074), (.066, .15, .0074), (.062, .85, .0074), (-.040, .17, .0078), (-.040, .83, .0078), (-.066, .24, .0070), (-.066, .76, .0070)):   # (30/12 : à -0,072, l'évasement des deux derniers sortait derrière le talon, « une pointe noire parasite »)
     barrette(z0, k, r0)

V, X, A = np.concatenate(V), np.concatenate(X), np.concatenate(A); assert np.isfinite(V).all()
V[:, 1] += ressort(V[:, 2]) * np.clip((V[:, 1] + .01) / .0212, 0, 1) if False else ressort(V[:, 2]) * doux(V[:, 1], -.02, .012)
# la silhouette d'une chaussure de foot : le pied garde sa hauteur, l'avant se resserre en ogive, un peu vers le gros orteil, et la pointe descend
zz = V[:, 2]; ax_ = np.interp(zz, [-.08, .02, .08, .13, .18], [.1450, .1490, .1555, .1595, .1600])
# en largeur : la taille se pince sous la voûte, le bout est une ellipse (rond, jamais pointu) ; en hauteur : le cou-de-pied descend en pente, le bout garde son volume
bas_ = doux(-V[:, 1], -.075, -.035); taille = np.exp(-((zz - .004) / .034) ** 2)
rond = np.interp(zz, [.110, .125, .140, .152, .164, .172, .1790], [1, .985, .96, .97, 1.02, 1.04, 1.0])
se = (1 - .05 * doux(zz, -.02, .05) - .085 * doux(zz, .050, .110) - .05 * doux(-zz, .02, .07) - .085 * taille * bas_) * rond * (1 - .040 * doux(zz, .030, .085))      # (un vrai crampon est étroit : 0,34 de large pour 1 de long)
# (29/12, treizième jury, face à l'image de Bola : « pied étroit et pointu vu de dessus », « le pied plus large et plus charnu de l'objectif ») l'avant-pied s'élargit de `gros`
# (10 % essayé), le talon de moitié moins ; la longueur du pied et la hauteur de la semelle ne changent pas. Quatorzième jury : à 10 %, « un sabot, bout large,
# haut et carré » pour un juge, rien de gagné pour les deux autres : le jeu reste à 0
GROS = float(sys.argv[3]) if len(sys.argv) > 3 else 0.; DOME = float(sys.argv[4]) if len(sys.argv) > 4 else .22; se *= 1 + GROS * (.4 + .6 * doux(zz, -.03, .06))
V[:, 0] = ax_ + (V[:, 0] - ax_) * se - .0022 * doux(zz, .115, .175) - .0030 * doux(V[:, 0] - ax_, .020, .050) * doux(zz, .04, .09)
# (29/12, le huitième jury : « longue et basse, une chaussure de ville ») l'avant-pied prend de la hauteur au lieu d'en perdre : un dôme, + 22 % au milieu du bout rapporté,
# moitié moins à la pointe et presque rien sur les flancs (u : 0 sur l'axe, 1 au bord). Monté partout pareil et jusqu'à la pointe, le bout se lisait « sabot, nez vertical,
# coupé droit » (dixième jury) ; la longueur du pied ne change pas (raccourcie de 6 mm, la chaussure devenait pataude)
from scipy.ndimage import gaussian_filter1d as f1_; gz_ = np.linspace(.03, zz.max(), 40); mm_ = V[:, 1] > .010; bz_ = [(np.abs(zz - z) < .006) & mm_ for z in gz_]
xa_ = f1_(np.array([V[b_, 0].max() for b_ in bz_]), 1.5, mode='nearest'); xi_ = f1_(np.array([V[b_, 0].min() for b_ in bz_]), 1.5, mode='nearest')
u_ = np.clip(np.abs(V[:, 0] - np.interp(zz, gz_, (xa_ + xi_) / 2)) / np.maximum(np.interp(zz, gz_, (xa_ - xi_) / 2), .008), 0, 1)
V[:, 1] = np.where(V[:, 1] > .024, .024 + (V[:, 1] - .024) * (1 + DOME * doux(zz, .055, .125) * (1 - .55 * doux(zz, .140, .172)) * (.85 * (1 - u_ ** 2) + .15)), V[:, 1])
# (30/12, jurys 26 et 27, face au joueur en noir : « bout en coque de chaussure de sécurité », six juges sur six) le dessus suit le profil relevé sur l'image de Bola (la chaussure
# blanche de profil) : une seule pente, de la languette à une pointe basse. PROFIL_ : part de la longueur depuis la pointe → hauteur du dessus ; le pied s'allonge de `LONG` devant
ROND = .010; LONG = float(sys.argv[7]) if len(sys.argv) > 7 else 0.; PROF = float(sys.argv[8]) if len(sys.argv) > 8 else 0.
if PROF > 0:
    Lz = zz.max() - zz.min(); part_ = (A // 64).astype(int); gp = np.linspace(zz.min(), zz.max(), 90); ht = np.array([V[(np.abs(zz - z) < .004) & (part_ == 0), 1].max() for z in gp]); ht = f1_(ht, 1.5, mode='nearest')
    f_ = (zz.max() - gp) / Lz; cible = Pch([0, .03, .08, .13, .18, .25, .32, .42], [.0440, .0568 if NEZ else .0525, .0640 if NEZ else .0615, .0672 if NEZ else .0665, .0692, .0735, .0790, ht[np.argmin(np.abs(f_ - .42))]])(np.clip(f_, 0, .42)); cible = np.where(f_ < .42, np.minimum(cible, ht), ht); cible = ht + (cible - ht) * PROF
    base_ = .0225 + ressort(zz); k2 = np.interp(zz, gp, (cible - .0225 - ressort(gp)) / np.maximum(ht - .0225 - ressort(gp), .004)); m2 = V[:, 1] > base_; V[m2, 1] = (base_ + (V[:, 1] - base_) * k2)[m2]
    t2 = np.clip((V[:, 1] - base_) / np.maximum(np.interp(zz, gp, cible) - base_, .004), 0, 1); V[:, 2] -= (NEZ * (1 - np.sqrt(1 - .97 * t2 ** 2)) if NEZ else ROND * t2 ** 2) * doux(zz, .128, .166) * m2      # (la pointe recule en montant : un arrondi, plus d'arête au bord du nez)
if NEZ:                                                                  # (30/12, face à l'image : vu de face, « un bout carré, en boîte ») le dessus de l'avant-pied s'arrondit vers les flancs
    EPAULE = float(sys.argv[13]) if len(sys.argv) > 13 else .20; b3 = .0200 + ressort(zz); m3 = V[:, 1] > b3; V[:, 1] = np.where(m3, b3 + (V[:, 1] - b3) * (1 - EPAULE * doux(u_, .35, 1.) * doux(zz, .070, .125)), V[:, 1])
# le bout : vu de dessus, un arrondi plein (une superellipse), un peu vers le gros orteil ; chaque tranche est ramenée à cette largeur
zt_ = V[:, 2]; gz = np.linspace(.096, zt_.max(), 28); m_ = V[:, 1] > .008; bz = [(np.abs(zt_ - z) < .0045) & m_ for z in gz]; dr = np.array([V[b, 0].max() for b in bz]); ga = np.array([V[b, 0].min() for b in bz])
from scipy.ndimage import gaussian_filter1d as f1; dr, ga = f1(dr, 1.2, mode='nearest'), f1(ga, 1.2, mode='nearest'); tt = np.clip((gz - .100) / (zt_.max() + .0012 - .100), 0, 1); ce = .1715 - .0085 * tt ** 1.4; demi = (dr[1] - ga[1]) / 2 * .95 * np.sqrt(np.maximum(1 - tt ** (float(sys.argv[15]) if len(sys.argv) > 15 else 1.80), .02)); ce += (dr[1] + ga[1]) / 2 - .1715
k_ = doux(zt_, .098, .116); mi_, d1, d0_ = (np.interp(zt_, gz, q) for q in ((dr + ga) / 2, (dr - ga) / 2, demi)); c1 = np.interp(zt_, gz, ce); r_ = np.clip(d0_ / np.maximum(d1, .004), .80, 1.55); V[:, 0] += k_ * (c1 + (V[:, 0] - mi_) * r_ - V[:, 0])
V[:, 2] += LONG * doux(V[:, 2], .015, .150)                                  # (le pied s'allonge entre la voûte et la pointe : les orteils plient au même endroit, à 3 mm près)
F = np.cross(V[X[:, 1]] - V[X[:, 0]], V[X[:, 2]] - V[X[:, 0]]); X = X[np.linalg.norm(F, axis=1) > 1e-11]
def normales(V, X):                                                     # les points posés au même endroit partagent leur lumière, dans un même morceau
    F = np.cross(V[X[:, 1]] - V[X[:, 0]], V[X[:, 2]] - V[X[:, 0]]); n = np.zeros_like(V); [np.add.at(n, X[:, i], F) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
np.savez(sys.argv[2], v=V, t=X, a=A.astype(np.uint8), n=normales(V, X)); print(len(V), 'points', len(X), 'triangles', V.min(0).round(4), V.max(0).round(4))
