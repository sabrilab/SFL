"""Le bras et la main du vrai corps, amenés du « bras le long du corps » à la pose en T du jeu : chaque os du corps va sur l'os du jeu.
    python bras.py <corps fin.npz> <corps léger.npz> <joueur d'avant : bras.npz> <sortie.npz>"""
import sys, numpy as np
from scipy.spatial import cKDTree
from bras_joints import joints
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); uni = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
fin, leger, avant = np.load(sys.argv[1]), np.load(sys.argv[2]), np.load(sys.argv[3]); V = fin['v']; J = joints(V)
EP, CO, PO = np.array([.188, 1.325, -.015]), np.array([.277, 1.115, -.010]), J['poignet']
# le jeu (os.json) : épaule, coude, poignet, puis les doigts
ep, co, po = np.array([.1862, 1.4187, -.0275]), np.array([.4546, 1.4090, -.0400]), np.array([.6840, 1.4135, -.0320])
DO = {'pouce': [(.6990, 1.3990, -.0010), (.7187, 1.3844, .0187), (.7429, 1.3666, .0360), (.7683, 1.3544, .0465)], 'index': [(.7650, 1.4040, .0093), (.7963, 1.3990, .0144), (.8255, 1.3912, .0190), (.8493, 1.3832, .0226)],
      'majeur': [(.7715, 1.4080, -.0134), (.8049, 1.4040, -.0118), (.8358, 1.3955, -.0106), (.8619, 1.3888, -.0096)], 'annulaire': [(.7723, 1.4090, -.0356), (.8003, 1.4035, -.0357), (.8264, 1.3963, -.0359), (.8496, 1.3926, -.0359)],
      'auriculaire': [(.7647, 1.4085, -.0576), (.7903, 1.4045, -.0581), (.8110, 1.3984, -.0588), (.8290, 1.3918, -.0593)]}
OSD = {'pouce': (14, 15, 16), 'index': (17, 40, 41), 'majeur': (18, 43, 44), 'annulaire': (19, 46, 47), 'auriculaire': (20, 49, 50)}
BR, AV, MA = 11, 12, 13
def repere(u, r): u = uni(np.asarray(u, float)); r = np.asarray(r, float); r = uni(r - (r @ u) * u); return np.stack([u, r, np.cross(u, r)], 1)
def geste(a, b, r, A, B, R, s, sl=None): # le segment a→b va sur A→B ; r → R ; s : la grosseur
    F, G = repere(b - a, r), repere(np.asarray(B) - A, R); l = np.linalg.norm(np.asarray(B) - A) / np.linalg.norm(b - a) if sl is None else sl; M = G @ np.diag([l, s, s]) @ F.T; return M, np.asarray(A) - M @ a
dors = np.array([0, 0, 1.])                                              # devant reste devant
cote = J['index'][0] - J['auriculaire'][0]; COTE = np.array(DO['index'][0]) - np.array(DO['auriculaire'][0]); mc = (J['majeur'][0] + J['annulaire'][0]) / 2; MC = (np.array(DO['majeur'][0]) + np.array(DO['annulaire'][0])) / 2
S_MAIN, S_DOIGT = 1.10, 1.13
T = [geste(EP, CO, dors, ep, co, dors, 1.0), geste(CO, PO, dors, co, po, dors, .97), geste(PO, mc, cote, po, MC, COTE, S_MAIN)]; RM = repere(MC - po, COTE) @ repere(mc - PO, cote).T
noms = [(BR,), (AV,), (MA,)]
AI = {}                                                                   # où va chaque articulation : la base du doigt tient à la main, puis il suit la direction des os du jeu, à sa vraie longueur
for k, q in DO.items():
    Q = [T[2][0] @ J[k][0] + T[2][1]]; Q[0] = Q[0] + (np.array(q[0]) - Q[0]) * (.35 if k != 'pouce' else .30)
    for i in range(3): Q.append(Q[-1] + uni(np.array(q[i + 1]) - np.array(q[i])) * np.linalg.norm(J[k][i + 1] - J[k][i]) * (1.03 if k != 'pouce' else 1.0))
    AI[k] = Q
    for i in range(3): T.append(geste(J[k][i], J[k][i + 1], cote if k != 'pouce' else np.array([1., 0, 0]), Q[i], Q[i + 1], COTE if k != 'pouce' else RM @ np.array([1., 0, 0]), S_DOIGT)); noms.append((OSD[k][i],))
def poids(p):                                                            # la part de chaque os (bras, avant-bras, main, 15 phalanges), pour poser
    n = len(p); W = np.zeros((n, 3 + 15)); u = uni(uni(CO - EP) + uni(PO - CO)); e = doux((p - CO) @ u, -.030, .030); u2 = uni(uni(PO - CO) + uni(mc - PO)); w = doux((p - PO) @ u2, -.022, .016)
    # à quel doigt : le plus près, le long de ses trois phalanges
    D = np.full((n, 5), 9.); S_ = np.zeros((n, 5)); L = np.zeros((n, 5, 4))
    for f, k in enumerate(DO):
        q = J[k]; cum = 0
        for i in range(3):
            a, b = q[i], q[i + 1]; d = b - a; l = np.linalg.norm(d); t = (p - a) @ d / l; tc = np.clip(t, (-.014 if k != 'pouce' else -.026) if i == 0 else 0, l if i < 2 else l + .01); dist = np.linalg.norm(p - a - tc[:, None] * d / l, axis=1); m = dist < D[:, f]; D[m, f] = dist[m]; S_[m, f] = (cum + (t if i == 0 else np.maximum(t, 0)))[m]; cum += l
    f = D.argmin(1); s = S_[np.arange(n), f]; Q = np.zeros((n, 15)); 
    for i, k in enumerate(DO):
        m = f == i; q = J[k]; l1 = np.linalg.norm(q[1] - q[0]); l2 = l1 + np.linalg.norm(q[2] - q[1]); r = .0075; ent = doux(s[m], -.014, .013) if k != 'pouce' else doux(s[m], -.026, .012); a, b = doux(s[m], l1 - r, l1 + r), doux(s[m], l2 - r, l2 + r)
        Q[m, i * 3] = ent * (1 - a); Q[m, i * 3 + 1] = ent * a * (1 - b); Q[m, i * 3 + 2] = ent * b
    doigt = Q.sum(1) * (w > .5); Q *= (w > .5)[:, None]; W[:, 0] = 1 - e; W[:, 1] = e * (1 - w); W[:, 2] = e * w * (1 - doigt); W[:, 3:] = Q; return W / W.sum(1, keepdims=True)
def poser(p): W = poids(p); return sum(W[:, k, None] * (p @ T[k][0].T + T[k][1]) for k in range(len(T))), W
def choisir(v, t, haut): m = (v[:, 0] > .135) & (v[:, 1] > .70) & (v[:, 1] < haut) & ((v[:, 0] > .29) | (v[:, 1] > .98) & (v[:, 0] > np.interp(v[:, 1], [.98, 1.08, 1.17, 1.21, 1.25], [.24, .225, .175, .163, .178])) | (v[:, 1] > .93) & (v[:, 0] > .26)); return m
def isoler(v, t, haut):
    m = choisir(v, t, haut); Tt = t[m[t].all(1)]; p = np.arange(len(v))   # le plus grand morceau d'un seul tenant
    for _ in range(400):
        q = p.copy(); mn = q[Tt].min(1); [np.minimum.at(q, Tt[:, k], mn) for k in range(3)]; q = q[q]
        if (q == p).all(): break
        p = q
    u, c = np.unique(p[Tt[:, 0]], return_counts=True); g = u[c.argmax()]; Tt = Tt[p[Tt[:, 0]] == g]; i = np.unique(Tt); r = np.full(len(v), -1); r[i] = np.arange(len(i)); return i, r[Tt]
def normales(v, t): F = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros_like(v); [np.add.at(n, t[:, k], F) for k in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
i, t = isoler(V, fin['t'], 1.30); P, W = poser(V[i])
# les muscles : le relief du vrai bras, un peu plus marqué (biceps, triceps, dessus de l'avant-bras), l'avant-bras plein sous le coude, le poignet fin
from scipy.ndimage import gaussian_filter as flou, map_coordinates
from scipy.interpolate import griddata
def muscler(P):                                                          # sur une carte du rayon (angle, longueur) : la grosseur moyenne ne bouge pas, seul le relief se creuse
    x = P[:, 0]; a = np.arctan2(P[:, 1] - 1.4115, P[:, 2] + .036); r = np.hypot(P[:, 1] - 1.4115, P[:, 2] + .036); m = (x > .33) & (x < .69); gx, ga_ = np.linspace(.335, .685, 176), np.arange(120) / 120 * 2 * np.pi; aa, xx = np.meshgrid(ga_, gx)
    A_ = np.concatenate([a[m] + 2 * np.pi * q for q in (-1, 0, 1)]); R = griddata(np.stack([A_ * .045, np.tile(x[m], 3)], 1), np.tile(r[m], 3), (aa * .045, xx), method='linear'); R = np.where(np.isfinite(R), R, np.nanmean(R)); md = ('nearest', 'wrap')
    D = flou(R, (2.5, 2.), mode=md) - flou(R, (13, 11), mode=md); D -= D.mean(1, keepdims=True); d = map_coordinates(D, [np.clip((x - .335) / .35 * 175, 0, 175), (a / (2 * np.pi) * 120) % 120], order=1, mode='grid-wrap')
    g = lambda o, l: np.exp(-((x - o) / l) ** 2); L_ = flou(R, (15, 9), mode=md) - R; pli = map_coordinates(L_, [np.clip((x - .335) / .35 * 175, 0, 175), (a / (2 * np.pi) * 120) % 120], order=1, mode='grid-wrap'); f = 1 + 1.0 * pli / np.maximum(r, .01) * g(.452, .050) + RELIEF * d / np.maximum(r, .01) * (1 - .90 * g(.455, .042)) * doux(x, .350, .385) * (1 - doux(x, .620, .660)) + .035 * g(.515, .045) + .040 * g(.390, .050) - .050 * g(.655, .028); Q = P.copy(); Q[:, 1] = 1.4115 + (P[:, 1] - 1.4115) * f; Q[:, 2] = -.036 + (P[:, 2] + .036) * f; return Q
RELIEF = .48
P0 = P; P = muscler(P); np.savez(sys.argv[4].replace('.npz', '_fin.npz'), v=P, t=t); NF = normales(P, t); arbre = cKDTree(P)
# la version du jeu : le corps au premier niveau de détail, réduit là où il est plat (la main garde ses doigts)
j, tl = isoler(leger['v'], leger['t'], 1.30); PL, WL = poser(leger['v'][j]); d, k = cKDTree(P0).query(PL, k=4); w_ = 1 / (d + 1e-4); w_ /= w_.sum(1, keepdims=True); PL = PL + ((P - P0)[k] * w_[..., None]).sum(1); n = uni((NF[k] * w_[..., None]).sum(1))
k_ = PL[:, 0] < .365; PL[k_, 1] = np.maximum(PL[k_, 1], 1.3625 - .25 * np.maximum(0, 1.3625 - PL[k_, 1]) * 0)      # (l'aisselle : ce qui tenait encore au buste)
np.savez(sys.argv[4][:-4] + '_col.npz', v=PL, t=tl, w=WL)                          # (le bras entier, épaule comprise : le maillot tombe dessus)
# plus haut que l'ourlet de la manche, le bras du corps se fond dans le buste (l'aisselle est ouverte) : on le referme en un tube, qui suit son rayon
CY, CZ = 1.414, -.036; m = (PL[:, 0] > .3535)[tl].all(1); tl = tl[m]
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
_, cc = connected_components(coo_matrix((np.ones(2 * len(tl)), (np.r_[tl[:, 0], tl[:, 1]], np.r_[tl[:, 1], tl[:, 2]])), (len(PL),) * 2)); tl = tl[cc[tl[:, 0]] == np.bincount(cc[tl[:, 0]]).argmax()]
gar = np.unique(tl); r = np.full(len(PL), -1); r[gar] = np.arange(len(gar)); tl = r[tl]; PL, WL, n = PL[gar], WL[gar], n[gar]
import subprocess, os, tempfile; ICI = os.path.dirname(os.path.abspath(__file__)); TMP = tempfile.mkdtemp()  # (reduire.mjs prend three dans le dépôt)
imp = doux(PL[:, 0], .66, .70) * .5; np.concatenate([PL, n, imp[:, None]], 1).astype('<f4').tofile(TMP + '/r_p.bin'); tl.astype('<u4').tofile(TMP + '/r_t.bin'); subprocess.run(['node', ICI + '/reduire.mjs', TMP + '/r_p.bin', TMP + '/r_t.bin', TMP + '/r_o.bin', '3500', '.004', os.environ.get('BOLA_RACINE') or os.path.abspath(ICI + '/../../../..')], check=True)
tl = np.fromfile(TMP + '/r_o.bin', '<u4').reshape(-1, 3).astype(int); gar = np.unique(tl); r = np.full(len(PL), -1); r[gar] = np.arange(len(gar)); tl = r[tl]; PL, WL, n = PL[gar], WL[gar], n[gar]
e = np.concatenate([tl[:, [0, 1]], tl[:, [1, 2]], tl[:, [2, 0]]]); cle = e.min(1) * len(PL) + e.max(1); uu, ct = np.unique(cle, return_counts=True); bo = e[np.isin(cle, uu[ct == 1])]; sv = {int(a): int(b) for a, b in bo }; L = [min(sv, key=lambda q: PL[q, 0])]
while sv[L[-1]] != L[0] and len(L) < 500: L.append(sv[L[-1]])
L = np.array(L); print('tour du bras', len(L), 'sur', len(sv))
ang = lambda p: np.arctan2(p[:, 1] - CY, p[:, 2] - CZ); aL = np.unwrap(ang(PL[L])); L, aL = (L, aL) if aL[-1] > aL[0] else (L[::-1], aL[::-1]); q0 = int(np.argmin((aL + np.pi) % (2 * np.pi))); L = np.roll(L, -q0); K = 26; ga = -np.pi + (np.arange(K) + .5) / K * 2 * np.pi; tr = (PL[:, 0] > .354) & (PL[:, 0] < .385); aa = ang(PL[tr]); rr = np.hypot(PL[tr, 1] - CY, PL[tr, 2] - CZ); R0 = np.array([(rr * (w := np.exp(-((aa - q + np.pi) % (2 * np.pi) - np.pi) ** 2 / .03))).sum() / w.sum() for q in ga])
def cousu(A, aA, B, aB): # deux tours, chacun rangé par angle
    T = []; i = k = 0; nA, nB = len(A), len(B)
    while i < nA or k < nB:
        sA = aA[(i + 1) % nA] + 2 * np.pi * ((i + 1) // nA); sB = aB[(k + 1) % nB] + 2 * np.pi * ((k + 1) // nB)
        if k >= nB or i < nA and sA <= sB: T.append([A[i % nA], A[(i + 1) % nA], B[k % nB]]); i += 1
        else: T.append([A[i % nA], B[(k + 1) % nB], B[k % nB]]); k += 1
    return T
# le bord du bras, posé en un anneau net : tous ses points dans un même plan, rangés sans retour en arrière
aL = np.unwrap(ang(PL[L])); aL = (np.maximum.accumulate(aL) + np.minimum.accumulate(aL[::-1])[::-1]) / 2; m_ = aL + np.arange(len(aL)) * 1e-4; rL = np.interp(m_, np.concatenate([ga - 2 * np.pi, ga, ga + 2 * np.pi, ga + 4 * np.pi]), np.tile(R0, 4))
PL[L] = np.stack([np.full(len(L), .3535), CY + rL * np.sin(m_), CZ + rL * np.cos(m_)], 1)
k0 = int(np.argmax(np.diff(np.r_[(m_ + np.pi) % (2 * np.pi), 0]) < 0)) + 1; m_ = (m_ + np.pi) % (2 * np.pi) - np.pi; L, m_ = np.roll(L, -k0), np.roll(m_, -k0)      # (le tour commence à −π, comme les anneaux)
print('rangé', (np.diff(m_) > 0).all(), m_[0].round(2), m_[-1].round(2)); base = len(PL); rangs = [L]; angs = [m_]; nPL, nn_, nW = [PL], [n], [WL]; w0 = np.zeros(WL.shape[1]); w0[0] = 1
# (sous la manche, le bras s affine : bras levé, la peau ne traverse jamais le tissu ; bras en arrière, on le voit entrer dans la manche)
for q, x in enumerate((.340, .318, .292)): f = R0 * (.89, .80, .70)[q]; nPL.append(np.stack([np.full(K, x), CY + f * np.sin(ga), CZ + f * np.cos(ga)], 1)); nn_.append(np.stack([ga * 0, np.sin(ga), np.cos(ga)], 1)); nW.append(np.tile(w0, (K, 1))); rangs.append(base + np.arange(K) + q * K); angs.append(ga)
t2 = np.array(sum((cousu(rangs[q], angs[q], rangs[q + 1], angs[q + 1]) for q in range(3)), [])); PL, n, WL = np.concatenate(nPL), np.concatenate(nn_), np.concatenate(nW); g_ = np.cross(PL[t2[:, 1]] - PL[t2[:, 0]], PL[t2[:, 2]] - PL[t2[:, 0]]); ce = PL[t2].mean(1) - [0, CY, CZ]; ce[:, 0] = 0
t2 = np.where(((g_ * ce).sum(1) < 0)[:, None], t2[:, ::-1], t2)      # (chaque facette vers le dehors : le tour du bras n'est pas régulier)
tl = np.concatenate([tl, t2])
o = 0                                                                    # l'ombre des creux : entre les doigts, sous la paume
for h, w in ((.006, .5), (.016, .5)): dd, _ = arbre.query(PL + n * h); o = o + w * np.clip(dd / h, 0, 1)
o = np.clip((o - .5) / .45, 0, 1)
# les os : ceux du bras d'avant jusqu'au poignet (réglés en mouvement), les nôtres dans la main
g = avant['v'][:, 0] > 0; va, ja, wa = avant['v'][g], avant['j'][g], avant['w'][g] / 255.; dv, kv = cKDTree(va).query(PL, k=5); B = np.zeros((len(PL), 64))
for c in range(5):
    q = 1 / (dv[:, c] + .002); 
    for m in range(4): np.add.at(B, (np.arange(len(PL)), ja[kv[:, c], m]), wa[kv[:, c], m] * q)
B /= B.sum(1, keepdims=True); M = np.zeros_like(B)
for c in range(WL.shape[1]): M[:, noms[c][0]] += WL[:, c]
q = doux(PL[:, 0], .660, .700)[:, None]; bras = B.copy(); bras[:, 14:21] = 0; bras[:, 39:52] = 0; bras /= np.maximum(bras.sum(1, keepdims=True), 1e-6); F = bras * (1 - q) + M * q; o4 = np.argsort(-F, 1)[:, :4]; w4 = np.take_along_axis(F, o4, 1); w4 /= w4.sum(1, keepdims=True)
ot = T[3 + 2]; a, b = J['pouce'][2], J['pouce'][3]; q = a + (b - a) * .62; print('ongle du pouce : normale', np.round(uni(ot[0] @ np.array([.35, .25, .9])), 2)) 
# (les os gauches du jeu et leur pendant à droite, par numéro)
mir = [(3, 5), (4, 6)] + [(i, i + 11) for i in range(10, 21)] + [(32, 35), (33, 36), (34, 37)] + [(i, i + 13) for i in range(39, 52)]
np.savez(sys.argv[4], v=PL, n=n, t=tl, o=o, j=o4, w=w4, miroir=np.array(mir)); print({k: np.round(q, 4).tolist() for k, q in AI.items()}); print(len(PL), 'points', len(tl), 'triangles', PL.min(0).round(3), PL.max(0).round(3))
