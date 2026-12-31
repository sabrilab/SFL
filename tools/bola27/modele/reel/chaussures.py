"""Les chaussures de l'accueil (31/12/2026), sculptées à part, comme les mains (mains.py) : un bout large et lisse, une vraie ouverture où entre la cheville, un talon rond, une semelle et ses crampons.
   python3 tools/bola27/modele/reel/chaussures.py public/jeu/chars/sculpte/chaussures.bin [pas, 0.0030] [dossier du .npz]      (numpy, scipy)
   Une seule chaussure, la gauche, dans la pose de repos du corps ; la droite est son miroir, fait au chargement. L'ombre de chaque point dit le morceau au nuanceur, comme crampon.py :
   64 × morceau + reste ; 0 la tige (le reste : la distance au bord de l'ouverture), 1 la semelle et les crampons, 2 les lacets, 3 la languette et le dedans."""
import sys, json, struct, pathlib, numpy as np
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.interpolate import PchipInterpolator as Pch
from mains import mailler, ombre, ecrire, doux as unir
V = lambda *a: np.array(a, float)
lisse = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def moins(a, b, k): return -unir(-a, -b, k)  # le plus grand des deux, au coin arrondi
# ── la chaussette du corps, lue dans joueur.bin : la chaussure est montée sur ce pied-là, pas sur un pied inventé
def chaussette(p=pathlib.Path(__file__).resolve().parents[4] / 'public/jeu/chars/sculpte/joueur.bin'):
    b = open(p, 'rb').read(); l = struct.unpack('<I', b[:4])[0]; o = 4 + l; al = lambda x: (x + 3) // 4 * 4
    for k, v in json.loads(b[4:o]).items():
        n, m = v['n'], v['t']; P = np.frombuffer(b, '<u2', n * 3, o).reshape(-1, 3) / 65535 * v['b'] + v['a']; o += al(n * 6) + al(n * 3) + al(n) + 2 * al(n * 4); T = np.frombuffer(b, '<u2', m * 3, o).reshape(-1, 3); o += al(m * 6)
        if k == 'bas': return P, T
CENTRE = (.1475, -.0280); HAUTS = np.arange(.084, .1441, .006); NT = 96
def rayons():
    """son rayon autour de la cheville, par hauteur et par angle"""
    P, T = chaussette(); T = T[(P[T][:, :, 0] > .02).all(1)]; R = []
    for y in HAUTS:
        A = []
        for i, j in ((0, 1), (1, 2), (2, 0)):
            a, b = P[T[:, i]], P[T[:, j]]; k = (a[:, 1] < y) != (b[:, 1] < y); a, b = a[k], b[k]; A.append(a + ((y - a[:, 1]) / (b[:, 1] - a[:, 1]))[:, None] * (b - a))
        q = np.concatenate(A); an = np.arctan2(q[:, 0] - CENTRE[0], q[:, 2] - CENTRE[1]); ra = np.hypot(q[:, 0] - CENTRE[0], q[:, 2] - CENTRE[1]); g = np.arange(NT) / NT * 2 * np.pi; R.append(np.interp(g, *(lambda s: (np.sort(an % (2 * np.pi)), ra[s]))(np.argsort(an % (2 * np.pi))), period=2 * np.pi))
    return gaussian_filter1d(gaussian_filter1d(np.array(R), 2.2, axis=1, mode='wrap'), .8, axis=0, mode='nearest')
RAYONS = rayons()
def cheville(p):  # la distance à la chaussette, en rayon ; négative dedans
    dx, dz = p[:, 0] - CENTRE[0], p[:, 2] - CENTRE[1]; a = (np.arctan2(dx, dz) % (2 * np.pi)) / (2 * np.pi) * NT; return np.hypot(dx, dz) - map_coordinates(np.concatenate([RAYONS, RAYONS[:, :1]], 1), [np.clip((p[:, 1] - HAUTS[0]) / .006, 0, len(HAUTS) - 1), a], order=1, mode='nearest')
# ── l'empreinte de la tige : dedans, dehors, du talon à la pointe
Z = [-.0765, -.0680, -.0500, -.0200, .0100, .0400, .0700, .0950, .1180, .1360, .1490, .1565]
DEDANS = [.1435, .1360, .1290, .1250, .1262, .1225, .1190, .1183, .1192, .1220, .1262, .1320]
DEHORS = [.1670, .1745, .1815, .1855, .1905, .2010, .2105, .2135, .2115, .2060, .1990, .1915]
z = np.linspace(Z[0], Z[-1], 70); de, dh = Pch(Z, DEDANS)(z), Pch(Z, DEHORS)(z)
bout = lambda x0, x1, z0, h, n=13: (lambda a: np.stack([(x0 + x1) / 2 + (x1 - x0) / 2 * np.cos(a), z0 + h * np.sin(a)], 1))(np.linspace(0, np.pi, n + 2)[1:-1])
TOUR = np.concatenate([np.stack([dh, z], 1), bout(de[-1], dh[-1], z[-1], .0125), np.stack([de, z], 1)[::-1], bout(dh[0], de[0], z[0], -.0085)])
def rond(T, s=.0075, n=360):  # le tour, sans coin : des points réguliers, adoucis
    Q = np.concatenate([T, T[:1]]); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); u = np.arange(n) / n * l[-1]; R = np.stack([np.interp(u, l, Q[:, k]) for k in (0, 1)], 1)
    f = np.fft.fft(R, axis=0); w = np.fft.fftfreq(n, l[-1] / n); g = np.exp(-2 * (np.pi * w * s) ** 2)[:, None]; return np.fft.ifft(f * g, axis=0).real
TOUR = rond(TOUR)
def pied(x, zz, T=TOUR):  # la distance au tour, négative dedans
    A, B = T, np.roll(T, -1, 0); out = np.empty(len(x))
    for i in range(0, len(x), 20000):
        p = np.stack([x[i:i + 20000], zz[i:i + 20000]], 1)[:, None]; e = B - A; w = p - A; t = np.clip((w * e).sum(-1) / (e * e).sum(-1), 0, 1); d = np.sqrt((((w - t[..., None] * e)) ** 2).sum(-1).min(1))
        c = ((A[:, 1] <= p[..., 1]) != (B[:, 1] <= p[..., 1])) & (p[..., 0] < A[:, 0] + (p[..., 1] - A[:, 1]) / np.where(e[:, 1] == 0, 1, e[:, 1]) * e[:, 0]); out[i:i + 20000] = np.where(c.sum(1) % 2, -d, d)
    return out
# ── le dessus : la ligne du cou-de-pied, et sa place en x
CRETE = Pch([-.10, -.02, .02, .035, .05, .065, .08, .095, .11, .13, .145, .158, .172], [.124, .122, .1165, .1050, .0945, .0850, .0780, .0740, .0717, .0690, .0658, .0608, .0520])
AXE = Pch([-.10, -.03, .02, .06, .10, .14, .18], [.1500, .1500, .1530, .1575, .1615, .1620, .1610])
RESSORT = lambda z: .0140 * lisse(z, .075, .180) + .0050 * np.exp(-((z - .006) / .032) ** 2) + .0014 * lisse(-z, .05, .10)  # la pointe se relève, la voûte se creuse
def corps(p):
    x, y, zz = p.T; h = y - .018 - RESSORT(zz); av = lisse(zz, .02, .10)
    d = pied(x, zz); d = np.where(d < 0, -.028 * (1 - np.exp(d / .028)), d); ar = lisse(-zz, .030, .075)  # (la distance s'éteint au milieu : pas d'arête sur l'empeigne)
    murs = d + (.10 - .06 * av + .07 * ar) * np.maximum(h - .014, 0) - (.0016 + .0044 * ar) * np.exp(-((h - .016 - .008 * ar) / (.012 + .006 * ar)) ** 2)  # des murs qui penchent vers le dedans, un peu ronds ; le talon, plein
    dessus = (y - CRETE(np.clip(zz, -.1, .18)) + (2.6 + .8 * av) * (x - AXE(np.clip(zz, -.1, .18))) ** 2) * .90
    dx = x - AXE(np.clip(zz, -.1, .18)); pli = sum(k * np.exp(-((zz - a + 3.2 * dx * dx) / .0042) ** 2) for a, k in ((.1070, .0017), (.1190, .0013))) * lisse(-np.abs(dx), -.042, -.020)  # le cuir marque deux plis là où le pied plie
    f = moins(murs, dessus + pli, .040 + .004 * av)
    # la cheville : une colonne ovale autour de la chaussette, un doigt plus large qu'elle, qui se fond dans le pied
    col = cheville(p) - .0062; col = moins(col, .056 - y, .02); f = unir(f, col, .020)
    return moins(f, .0180 + RESSORT(zz) - y, .0040)
BORD_DH = Pch([-.10, -.080, -.068, -.054, -.032, -.008, .014, .030], [.1080, .1080, .1050, .0955, .0825, .0865, .0990, .1100]); BORD_DE = Pch([-.10, -.080, -.068, -.054, -.032, -.008, .014, .030], [.1080, .1080, .1055, .0965, .0845, .0885, .1005, .1105])
LARGE = Pch([.0, .025, .060, .100, .13], [.0225, .0205, .0180, .0150, .0150])
def ouverture(p):  # négatif dans le vide : au-dessus du col, et dans la fente du laçage
    x, y, zz = p.T; k = lisse(x, .135, .160); c = np.clip(zz, -.1, .03); col = np.maximum((BORD_DH(c) * k + BORD_DE(c) * (1 - k) - y) * .86, (zz - .030) * .8)
    a = np.clip(zz, .0, .12); dx = np.abs(x - AXE(a)); f = np.where(zz > .094, np.hypot(dx, zz - .094) - LARGE(.094), dx - LARGE(a)); fente = np.maximum(np.maximum(f, .012 - zz), .055 - y)
    return unir(col, fente, .010)
PEAU = .0044
def dedans(p): f = corps(p); return moins(moins(f + PEAU, .056 - p[:, 1], .006), p[:, 2] - .122, .006)
def tige(p): return moins(moins(corps(p), -ouverture(p), .0036), -dedans(p), .0024)
def semelle(p):
    x, y, zz = p.T; m = .0150 + RESSORT(zz) + .0016 * np.exp(-((zz - .005) / .030) ** 2); return moins(pied(x, zz) - .0014, np.abs(y - m) - .0055, .0040)
# ── les pièces menées le long d'une ligne
def tube(P, H, large, haut, n=14, e=2.6):
    """une section ovale (large × haut) le long de P ; H : le dessus en chaque point"""
    P = np.asarray(P); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); L = np.cross(t, H); L /= np.linalg.norm(L, axis=1, keepdims=True); U = np.cross(L, t); a = np.arange(n) / n * 2 * np.pi; c, s = np.cos(a), np.sin(a); c, s = np.sign(c) * np.abs(c) ** (2 / e), np.sign(s) * np.abs(s) ** (2 / e)
    m = len(P); lg, ht = np.broadcast_to(large, m), np.broadcast_to(haut, m); Q = P[:, None] + L[:, None] * (c * lg[:, None])[..., None] + U[:, None] * (s * ht[:, None])[..., None]; X = Q.reshape(-1, 3)
    T = [q for i in range(m - 1) for j in range(n) for q in ((i * n + j, i * n + (j + 1) % n, (i + 1) * n + j), (i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))]
    for i, sens in ((0, 1), (m - 1, -1)): c0 = len(X); X = np.concatenate([X, P[i:i + 1]]); T += [(c0, i * n + (j + (sens > 0)) % n, i * n + (j + (sens < 0)) % n) for j in range(n)]
    return X, np.array(T), np.tile(s, m)
def lumiere(P, T, dehors):  # les normales, tournées vers le dehors
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); [np.add.at(n, T[:, i], f) for i in range(3)]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return (n, T) if ((n * dehors).sum(1)).mean() > 0 else (-n, T[:, ::-1])
def sur(x, zz, f=corps):  # la hauteur du dessus en (x, z)
    a, b = np.full(len(x), .045), np.full(len(x), .140)
    for _ in range(26): m = (a + b) / 2; d = f(np.stack([x, m, zz], 1)) < 0; a = np.where(d, m, a); b = np.where(d, b, m)
    return a
def lacets():
    R = []
    for i, z0 in enumerate([.0355, .0470, .0585, .0700, .0815, .0930]):
        k = np.linspace(-1, 1, 23); w = float(LARGE(z0)) + .0052; x = float(AXE(z0)) + k * w; zz = z0 + .0016 * (-1) ** i * k - .0050 * k * k; y = sur(x, zz); bord = np.clip((np.abs(k) - .82) / .18, 0, 1); y += .0018 - .0040 * bord ** 1.6
        P = np.stack([x, y, zz], 1); H = np.stack([k * .55, 0 * k + 1, 0 * k + .45], 1); Q, T, s = tube(P, H, .0043 * (1 - .20 * bord), .0028); n, T = lumiere(Q, T, Q - np.concatenate([np.repeat(P, 14, 0), P[[0, -1]]]))
        o = np.concatenate([.70 + .30 * np.clip(s + .35, 0, 1), [.6, .6]]); o *= np.concatenate([np.repeat(1 - .35 * bord, 14), [.5, .5]]); R.append((Q, n, T, 128 + o * 63))
    return R
def languette(p):  # une bande qui suit le dessus du pied sous les lacets, puis remonte devant la cheville, couchée contre elle (penchée vers l'avant, elle ne prenait plus la lumière)
    x, y, zz = p.T; q = p.copy(); q[:, 2] = zz + .0020 * lisse(y, .106, .138); f = corps(q); a = np.clip(zz, 0, .12); dx = np.abs(x - AXE(a)); w = LARGE(a) + .0030; w = w + (.0280 - w) * lisse(y, .096, .110)
    return moins(moins(moins(f + .0014, -f - .0066, .0030), dx - w, .0030), np.maximum(np.maximum(zz - .1085, -.018 - zz), y - .1270 + 14 * dx * dx), .0040)
CLOUS = [(.1610, .1480), (.1370, .1270), (.1880, .1240), (.1310, .0960), (.2030, .0920), (.1310, .0600), (.2030, .0560), (.1675, .1030), (.1390, -.0330), (.1800, -.0330), (.1430, -.0640), (.1700, -.0640)]
def clous():
    R = []
    for x, zz in CLOUS:
        h = float(RESSORT(zz)); a = np.arange(14) / 14 * 2 * np.pi; prof = [(.0082, .0128 + h), (.0072, .0108 + h), (.0064, .0060 + h * .6), (.0058, .0032 + h * .5), (.0044, .0021 + h * .5), (.0, .0019 + h * .5)]
        Q = np.concatenate([np.stack([x + r * np.cos(a), np.full(14, y), zz + r * np.sin(a)], 1) for r, y in prof]); T = np.array([q for i in range(len(prof) - 1) for j in range(14) for q in ((i * 14 + j, i * 14 + (j + 1) % 14, (i + 1) * 14 + j), (i * 14 + (j + 1) % 14, (i + 1) * 14 + (j + 1) % 14, (i + 1) * 14 + j))])
        n, T = lumiere(Q, T, Q - V(x, .012 + h, zz)); R.append((Q, n, T, np.full(len(Q), 64 + 63.)))
    return R
def couper(P, n, T, c, f):
    """La partie où f > 0, coupée net le long de f = 0."""
    P, n, c, f = (np.asarray(a, float) for a in (P, n, c, f)); s = f > 0; k = s[T].sum(1); garde = [T[k == 3]]; A = []; m = len(P); ajout = {}
    def milieu(i, j):
        q = (min(i, j), max(i, j))
        if q not in ajout: ajout[q] = m + len(A); t = f[i] / (f[i] - f[j]); A.append((P[i] + t * (P[j] - P[i]), n[i] + t * (n[j] - n[i]), c[i] + t * (c[j] - c[i])))
        return ajout[q]
    R = []
    for t in T[(k == 1) | (k == 2)]:
        seul = np.flatnonzero(s[t] == (s[t].sum() == 1))[0]; a, b, e = t[seul], t[(seul + 1) % 3], t[(seul + 2) % 3]; u, v = milieu(a, b), milieu(a, e)
        R += [(a, u, v)] if s[a] else [(u, b, e), (u, e, v)]
    T = np.concatenate(garde + [np.array(R, int).reshape(-1, 3)]); P = np.concatenate([P, [a[0] for a in A]]) if A else P; n = np.concatenate([n, [a[1] for a in A]]) if A else n; c = np.concatenate([c, [a[2] for a in A]]) if A else c
    q = np.unique(T); r = np.full(len(P), -1); r[q] = np.arange(len(q)); return P[q], n[q] / np.linalg.norm(n[q], axis=1, keepdims=True), r[T], c[q]
def chaussure(h):
    P, n, T = mailler(tige, V(.090, .006, -.096), V(.228, .130, .184), h); d = np.maximum(ouverture(P), 0) / .92; cran = np.clip(np.where(d < .020, 63 - d / .0005, 23 - (d - .020) / .004), 0, 63); R = []
    L = corps(P) + PEAU * .55; q = couper(P, n, T, cran, L); R.append(couper(*q, q[0][:, 1] - .0185 - RESSORT(q[0][:, 2]) + .0030))  # la tige ; ce que la semelle cache, enlevé
    q = couper(P, n, T, np.full(len(P), 200.), -L); R.append(couper(*q, .034 - ouverture(q[0])))  # la doublure : seulement ce qu'on voit par l'ouverture
    P, n, T = mailler(languette, V(.095, .050, -.024), V(.205, .150, .118), .0030); o = ombre(lambda p: unir(languette(p), tige(p), .001), P, n); libre = lisse(P[:, 1], .106, .114); R.append((P, n, T, 192 + 63 * np.clip((.50 + .48 * libre) * (.55 + .45 * np.maximum(o, libre)), 0, 1)))
    P, n, T = mailler(semelle, V(.100, .000, -.100), V(.232, .040, .188), h * 1.15); R.append((P, n, T, np.full(len(P), 64 + 63.))); R += lacets() + clous(); k = 0; Q = []
    for P, n, T, c in R: Q.append((P, n, T + k, c)); k += len(P)
    return [np.concatenate(q) for q in zip(*Q)]
PLIE = ([.070, .0825, .0975, .1125, .1250], [0, .11, .45, .82, 1])  # la part de l'os des orteils, comme la chaussure du match : le pied plie sur le ballon
if __name__ == '__main__':
    P, n, T, c = chaussure(float(sys.argv[2]) if len(sys.argv) > 2 else .0030); None if len(sys.argv) < 4 else np.savez(sys.argv[3] + '/chaussure.npz', P=P, n=n, T=T, o=c)
    ecrire(sys.argv[1], {'gauche': (P, n, np.round(c) / 255, 1 - np.interp(P[:, 2], *PLIE) - np.interp(P[:, 1], [.100, .112, .124, .136], [0, .07, .19, .33]) * (P[:, 2] < .070), T, (32, np.where(P[:, 2] < .070, 4, 33)))})
