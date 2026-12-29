# REMPLACÉ le 29/12/2026 par reel/ (crampon.py, assembler.py) : ne plus écrire dans joueur.bin avec ce script, le nuanceur CRAMPONS lit maintenant un numéro de morceau dans l'ombre.
"""Le crampon, dessiné anneau par anneau (24/12, à côté des images de Bola) : une tige lisse, le bout arrondi, une semelle fine au bord net,
des barrettes courtes, de vrais lacets en relief. Il remplace la pièce « crampons » de joueur.bin et garde les os de la chaussure d'avant.
    python3 crampon.py <joueur.bin> [sortie]
Repère : la pose de liaison, le sol à y = 0, la pointe vers +z, le pied gauche (x > 0) ; l'autre est son miroir."""
import sys, struct, json, numpy as np
from scipy.interpolate import PchipInterpolator as Pch, griddata
from scipy.spatial import cKDTree

TYPES = ((np.uint16, 3, 'n'), (np.int8, 3, 'n'), (np.uint8, 1, 'n'), (np.uint8, 4, 'n'), (np.uint8, 4, 'n'), (np.uint16, 3, 't'))
cale = lambda x: x + (-x % 4)
def lire(p):
    d = open(p, 'rb').read(); h = struct.unpack('<I', d[:4])[0]; E = json.loads(d[4:4 + h]); o = 4 + h; R = {}
    for k, e in E.items():
        B = []
        for T, m, q in TYPES: s = m * e[q] * np.dtype(T).itemsize; B.append(np.frombuffer(d[o:o + s], T).reshape(-1, m)); o += cale(s)
        R[k] = B
    return E, R
def ecrire(p, E, R):
    j = json.dumps(E, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); s = struct.pack('<I', len(j)) + j
    for k in E:
        for (T, _, _), a in zip(TYPES, R[k]): b = np.ascontiguousarray(a, T).tobytes(); s += b + b'\0' * (-len(b) % 4)
    open(p, 'wb').write(s); return len(s)

doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
_z = np.array([-.097, -.070, -.045, -.015, .020, .060, .100, .130, .150, .165])
axe = Pch(_z, [.1440, .1443, .1450, .1470, .1512, .1575, .1635, .1665, .1672, .1668])            # l'axe du pied, qui s'ouvre
dehors = Pch(_z, [.0260, .0295, .0310, .0315, .0345, .0400, .0420, .0400, .0350, .0290])        # demi-largeurs de l'empreinte
dedans = Pch(_z, [.0260, .0290, .0290, .0270, .0280, .0340, .0400, .0400, .0360, .0300])
dessus = lambda z: .0205 + .0065 * doux(z, .085, .160) + .0015 * doux(-z, .02, .08)                # le haut de la semelle (le shader le recopie)
dessous = lambda z: .0125 + .0045 * np.exp(-((z + .005) / .035) ** 2) + .0065 * doux(z, .100, .162)

N = 44; phi = np.arange(N) / N * 2 * np.pi; T = (1 + np.cos(phi)) / 2; S = np.sin(phi)
def anneau(zf, zb, larg, n=2.35, glisse=0.):
    """Une boucle autour du pied, de la pointe (T = 1) au talon : larg, la part de l'empreinte."""
    z = zb + (zf - zb) * T; bout = np.abs(S) ** (2 / n); w = np.where(S > 0, dehors(z), dedans(z)) * larg
    return np.stack([axe(z) + glisse + np.sign(S) * bout * w, 0 * z, z], 1)
def pente(yf, yb, creux=0., p=1.6): return lambda z, T=T: yb + (yf - yb) * T ** p - creux * (4 * T * (1 - T))

#        s     zf     zb     larg  serre   yf     yb    creux  glisse n
CLES = [(0.00, .1600, -.0925, .965, .0, .0275, .0215, .0010, .000, 2.45),
        (0.08, .1622, -.0945, 1.00, .0, .0325, .0280, .0010, .000, 2.45),
        (0.18, .1605, -.0955, 1.00, .0, .0400, .0370, .0010, .000, 2.40),
        (0.28, .1520, -.0952, .970, .0, .0472, .0460, .0010, .000, 2.35),
        (0.38, .1360, -.0942, .925, .0, .0540, .0550, .0020, -.001, 2.30),
        (0.50, .1100, -.0925, .900, .0, .0610, .0650, .0040, -.002, 2.25),
        (0.62, .0810, -.0905, .920, .0, .0690, .0745, .0050, -.003, 2.20),
        (0.74, .0540, -.0890, .985, .0, .0765, .0735, .0050, -.003, 2.15),
        (0.86, .0330, -.0866, 1.07, .0, .0865, .0790, .0060, -.002, 2.10),
        (1.00, .0190, -.0815, 1.13, .0, .0985, .0850, .0085, -.001, 2.05)]
K = np.array(CLES); f = [Pch(K[:, 0], K[:, i]) for i in range(1, 10)]
def tige(s):
    zf, zb, la, _, yf, yb, cr, gl, n = (g(s) for g in f); A = anneau(zf, zb, la, n, gl); A[:, 1] = pente(yf, yb, cr)(None); b = 1 - doux(s, 0, .06)
    A[:, 1] = A[:, 1] * (1 - b) + (dessus(A[:, 2]) - .0006) * b; return A

V, X, O, G = [], [], [], []; n0 = 0; groupe = 0
def poser(P, tris, ao, plat=False):
    global n0, groupe
    V.append(P); X.append(np.asarray(tris) + n0); O.append(np.broadcast_to(ao, len(P)).astype(float)); G.append(np.full(len(P), groupe)); n0 += len(P); groupe += 1
def tisser(L, ferme=None):
    m = len(L[0]); Q = []
    for i in range(len(L) - 1):
        for j in range(m): a, b = i * m + j, i * m + (j + 1) % m; Q += [(a, a + m, b), (b, a + m, b + m)]
    return Q
# la tige, puis son bord roulé et le dedans du col
s = np.concatenate([[0, .03, .07, .12, .18, .24, .30, .36, .43, .50, .57, .64, .71, .78, .85, .91, .96, 1.]]); L = [tige(v) for v in s]; c = L[-1].mean(0)
def rentre(A, r, dy): d = A - c; d[:, 1] = 0; l = np.linalg.norm(d, axis=1, keepdims=True); B = A - d / l * r; B[:, 1] += dy; return B
L += [rentre(L[-1], .0012, .0012), rentre(L[-1], .0030, .0010), rentre(L[-1], .0040, -.0015), rentre(L[-1], .0045, -.0140)]
ao = np.concatenate([np.full(N, v) for v in [.62, .82, .95] + [1.] * (len(s) - 3) + [1., .85, .55, .25]]); poser(np.concatenate(L), tisser(L), ao); TIGE = np.concatenate(L[3:len(s)])
# la semelle : un filet fin qui déborde, le bord net, le dessous
def plaque(marge, y): A = anneau(.1605 + marge, -.0930 - marge, 1., 2.45); d = np.stack([np.sign(S) * np.abs(S) ** .8, 0 * S, 0 * S], 1); A = A + d * marge; A[:, 1] = y(A[:, 2]); return A
def bande(L, a): poser(np.concatenate(L), [(p, r, q) for p, q, r in tisser(L)], np.repeat(a, N))
bande([plaque(-.0030, dessus), plaque(.0010, dessus)], [.6, .95])
bande([plaque(.0010, dessus), plaque(.0018, lambda z: dessus(z) - .0012), plaque(.0014, lambda z: dessous(z) + .0016), plaque(-.0008, dessous)], [1., 1., .9, .7])
A = plaque(-.0008, dessous); m = A.mean(0); m[1] = dessous(m[2]); B = m + (A - m) * .5; B[:, 1] = dessous(B[:, 2]); P = np.concatenate([A, B, [m]]); tr = [(p, r, q) for p, q, r in tisser([A, B])] + [(N + j, N + (j + 1) % N, 2 * N) for j in range(N)]; poser(P, tr, .6)
# les barrettes : courtes, coniques
for x0, z0, r0 in ((.139, .122, .0072), (.190, .112, .0072), (.137, .080, .0072), (.190, .070, .0072), (.166, .138, .0064), (.129, -.050, .0076), (.161, -.050, .0076), (.134, -.077, .0068), (.156, -.077, .0068)):
    a = np.arange(10) / 10 * 2 * np.pi; R = []
    for y, r in ((dessous(z0) + .002, 1.12), (.0085, .86), (.0085, .84), (.0030, .66), (.0018, .52)): R.append(np.stack([x0 + r0 * r * np.cos(a), 0 * a + y, z0 + 1.3 * r0 * r * np.sin(a)], 1))
    q = np.concatenate(R + [[[x0, .0018, z0]]]); tr = [(i * 10 + j, i * 10 + (j + 1) % 10, i * 10 + 10 + j) for i in range(4) for j in range(10)] + [(i * 10 + (j + 1) % 10, i * 10 + 10 + (j + 1) % 10, i * 10 + 10 + j) for i in range(4) for j in range(10)] + [(40 + j, 40 + (j + 1) % 10, 50) for j in range(10)]; poser(q, tr, np.concatenate([np.repeat([.6, .9, .9, .95, .95], 10), [.95]]))
# les lacets : cinq croisements plats, posés sur le cou-de-pied (le shader les peint aux mêmes endroits)
fin = np.concatenate([tige(v) for v in np.linspace(.12, .99, 90)]); haut = lambda x, z: griddata(fin[:, [0, 2]], fin[:, 1], np.stack([x, z], 1), method='linear')
milieu = lambda z, y: .147 + .17 * np.maximum(z - .02, 0) - .006 * doux(y, .03, .075)
for z0, sens in [(z, k) for z in (.022, .036, .050, .064, .078) for k in (-1, 1)]: # (25/12, le jury) croisés, comme de vrais lacets
    u = np.linspace(-.0150, .0150, 13); z = np.full(13, z0); x = milieu(z, haut(np.full(13, .150), z)) + u; z = z0 + u * .467 * sens; y = haut(x, z) + (.0005 if sens > 0 else 0); ye = .0015 * np.sqrt(np.clip(1 - (u / .0152) ** 4, 0, 1)); R = []
    pz = (haut(x, z + .002) - haut(x, z - .002)) / .004
    for a in np.arange(6) / 6 * 2 * np.pi: R.append(np.stack([x, y + ye * (.25 + .85 * np.sin(a)) + pz * .0017 * np.cos(a), z + .0017 * np.cos(a)], 1))
    tr = []
    for i in range(6):
        for j in range(12): p, q = i * 13 + j, ((i + 1) % 6) * 13 + j; tr += [(p, q, p + 1), (p + 1, q, q + 1)]
    poser(np.concatenate(R), tr, 1.)

V, X, O, G = np.concatenate(V), np.concatenate(X), np.concatenate(O), np.concatenate(G)
assert np.isfinite(V).all(), 'un lacet sort du pied'
F = np.cross(V[X[:, 1]] - V[X[:, 0]], V[X[:, 2]] - V[X[:, 0]]); X = X[np.linalg.norm(F, axis=1) > 1e-12]
def normales(V, X): F = np.cross(V[X[:, 1]] - V[X[:, 0]], V[X[:, 2]] - V[X[:, 0]]); n = np.zeros_like(V); [np.add.at(n, X[:, i], F) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
Nn = normales(V, X)
for g in np.unique(G): # chaque morceau tourné vers le dehors (le filet vers le haut, le dessous vers le sol)
    i = G == g; d = Nn[i, 1].sum() if g == 1 else -Nn[i, 1].sum() if g == 3 else ((V[i] - V[i].mean(0)) * Nn[i]).sum()
    if d < 0: t = i[X[:, 0]]; X[t] = X[t][:, ::-1]; Nn[i] *= -1

E, R = lire(sys.argv[1]); e = E['crampons']; vieux = R['crampons']; Pv = vieux[0] / 65535 * np.array(e['b']) + e['a']; g = Pv[:, 0] > 0
_, i = cKDTree(Pv[g]).query(V, k=6); J, W = vieux[3][g], vieux[4][g].astype(float); os_, w_ = [], []
for l in i:
    D = {}
    for k in l:
        for o, w in zip(J[k], W[k]):
            if w: D[o] = D.get(o, 0) + w
    D = sorted(D.items(), key=lambda t: -t[1])[:4]; t = sum(w for _, w in D); w = [round(255 * w / t) for _, w in D]; w[0] += 255 - sum(w); os_.append([o for o, _ in D] + [0] * (4 - len(D))); w_.append(w + [0] * (4 - len(D)))
# l'autre pied : ses os sont ceux du miroir, lus sur la chaussure d'avant
gauche = np.array(os_); d = Pv[:, 0] < 0; paires = {}
for o in np.unique(gauche[np.array(w_) > 0]):
    c = (Pv[g] * (W * (J == o)).sum(1)[:, None]).sum(0) / (W * (J == o)).sum(); best = None
    for q in np.unique(vieux[3][d][vieux[4][d] > 0]): m = (vieux[4][d] * (vieux[3][d] == q)).sum(1).astype(float); cq = (Pv[d] * m[:, None]).sum(0) / m.sum(); k = np.linalg.norm(cq * [-1, 1, 1] - c); best = min(best or (9, 0), (k, q))
    paires[int(o)] = int(best[1])
print('os', paires); droite = np.vectorize(lambda o: paires.get(int(o), 0))(gauche)
VV = np.concatenate([V, V * [-1, 1, 1]]); NN = np.concatenate([Nn, Nn * [-1, 1, 1]]); XX = np.concatenate([X, X[:, ::-1] + len(V)]); a = VV.min(0); b = VV.max(0) - a
R['crampons'] = [np.round((VV - a) / b * 65535), np.round(NN * 127), np.round(np.tile(O, 2) * 255), np.concatenate([gauche, droite]), np.tile(np.array(w_), (2, 1)), XX]
E['crampons'] = dict(n=len(VV), t=len(XX), a=a.tolist(), b=b.tolist())
print(len(VV), 'points', len(XX), 'triangles', a.round(4), (a + b).round(4), ecrire(sys.argv[2] if len(sys.argv) > 2 else sys.argv[1], E, R), 'octets')
