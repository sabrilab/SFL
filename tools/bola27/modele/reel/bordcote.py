"""Le col en volume : un vrai bord-côte (30/12, l'image de Bola, le joueur en noir : un col rond, épais, monté au pied du cou, avec son encoche devant ;
le nôtre était une bande peinte sur un bord fin, posé 2 cm devant le torse). Deux gestes :
  1. le haut du maillot vient se poser au pied du cou : son bord passe de l'ancienne ligne (BORD_COL d'avant) à la nouvelle, enfermée dans la bande ;
     le déplacement s'éteint en douceur (rien ne bouge à plus de `5 × déplacement` du bord : devant, le haut du torse suit sur 10 cm, sans entonnoir, ni sous y = 1,30) ;
  2. une bande de côte fermée (un tube : aucun bord libre de plus, `encoler` ne voit que le bord du maillot) part de la « ligne intérieure » (`HAUT`, le haut du
     col) : 12,5 mm partout, ronde, avec une petite encoche devant (`DEHORS`), comme sur l'image de Bola (jury 88 : 3 sur 3, « presque trait pour trait »). Elle est
     posée SUR le tissu aux trapèzes et prend les poids du tissu qu'elle couvre : sinon le maillot passe dessus quand l'épaule descend. Ses points portent une ombre
     de 1 à 9 sur 255 (le maillot ne descend jamais sous 52) : c'est à cela que le nuanceur la reconnaît (joueur-sculpte.js, MAILLOT : `cote`).
     Une bande déjà là est d'abord retirée : le script se relance sur son propre résultat.
    python bordcote.py <dossier des pièces> cou.npz [jeu=0.004]      (cou.npz : la peau du cou et du haut du torse, `Bola_tete` au repos, de y = 1,38 à 1,60)
Réécrit maillot.npz, écrit col.json (BORD_COL et la ligne intérieure, pour personnage-bola.js et pour le cou) et affiche BORD_COL."""
import sys, json, re, numpy as np
from scipy.ndimage import gaussian_filter1d as flou
from scipy.interpolate import PchipInterpolator as Pch
from scipy.spatial import cKDTree
from peauproche import Peau
D = sys.argv[1]; JEU = float(sys.argv[3]) if len(sys.argv) > 3 else .004; AXE = -.010
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
JS = open(sys.argv[4] if len(sys.argv) > 4 else '../../../../src/lib/jeu/personnage-bola.js').read(); ANCIEN = np.array(json.loads(re.search(r'BORD_COL = (\[\[.*?\]\]);', JS)[1]))
# la ligne intérieure, par azimut (0 devant, 180 à la nuque) : l'encoche plonge de 4 cm entre 0 et 10°, puis le col fait le tour du pied du cou
DEG = np.array([0, 5, 10, 14, 17, 21, 27, 35, 45, 60, 75, 90, 120, 150, 180.])
HAUT = np.array([1.4640, 1.4735, 1.4830, 1.4895, 1.4905, 1.4905, 1.4905, 1.4912, 1.4940, 1.5010, 1.5110, 1.5200, 1.5250, 1.5205, 1.5180])
haut = Pch(np.radians(DEG), HAUT); large = lambda a: .0125 + 0 * a; SOUS = .0065; PLAQUE = .0030   # (la bande couvre 6,5 mm de maillot, partout : l'ombre portée du nuanceur, `cK`, tombe à son pied)
rad = lambda a: np.stack([np.sin(a), 0 * a, np.cos(a)], -1); mir = lambda q: q * [-1, 1, 1]; unite = lambda q: q / np.maximum(np.linalg.norm(q, axis=-1, keepdims=True), 1e-12)
lisse = lambda Q, s: flou(np.concatenate([mir(Q[1:5])[::-1], Q, mir(Q[-5:-1])[::-1]]), s, axis=0, mode='nearest')[4:-4]   # (le long du col, par-dessus le plan de symétrie)

# ── la peau du cou : son rayon par azimut et par hauteur (le dernier passage d'un rayon parti de l'axe) ──
G = np.load(sys.argv[2]); P = G['v'].astype(float); T = G['t'].astype(int); T = T[(P[T][:, :, 1].min(1) < 1.60) & (P[T][:, :, 1].max(1) > 1.38)]
A0, E1, E2 = P[T[:, 0]], P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]; pe = Peau(P, T)
def rayon(a, y):                                                         # (Möller-Trumbore, tous les triangles d'un coup)
    o = np.array([0, y, AXE]); d = rad(np.float64(a)); h = np.cross(d, E2); det = (E1 * h).sum(1); ok = np.abs(det) > 1e-12; f = 1 / np.where(ok, det, 1); s = o - A0; u = f * (s * h).sum(1); q = np.cross(s, E1); v = f * (q @ d); t = f * (E2 * q).sum(1)
    k = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > .02) & (t < .12); return t[k].max() if k.any() else np.nan
TH = np.radians(np.concatenate([np.linspace(0, 18, 9), np.linspace(18, 180, 19)[1:]])); N = len(TH); yi = haut(TH)
peau = np.array([np.nanmax([rayon(a, y + dy) for dy in (-.002, 0, .002)]) for a, y in zip(TH, yi)]); assert np.isfinite(peau).all()
I = rad(TH) * (peau + JEU)[:, None] + np.stack([0 * TH, yi, 0 * TH + AXE], 1); I = np.concatenate([I[:1], (lambda k, a, b: a * (1 - k) + b * k)(doux(np.degrees(TH), 18, 40)[:, None], lisse(I, .5), lisse(I, 1.8))[1:-1], I[-1:]]); I[0, 0] = I[-1, 0] = 0   # la ligne intérieure (x ≥ 0), de devant à la nuque

# ── le repère de chaque tranche : la tangente, l'épaisseur (la normale de la peau), la bande (sur la peau, d'équerre, vers le dehors du col) ──
tg = np.gradient(np.concatenate([mir(I[1:3])[::-1], I, mir(I[-3:-1])[::-1]]), axis=0)[2:-2]; tg[0] = I[1] - I[0]; tg = unite(tg)   # (devant : d'un seul côté, la pointe de l'encoche est un angle)
def pose(q, v):                                                          # un point drapé : sur la peau la plus proche, à JEU + v
    s, n, dist = pe.proche(q[None]); d = unite(q - s) if dist > 5e-4 else n; return s + d * (JEU + v), d
W = lisse(np.array([pose(q, 0)[1] for q in I]), 1.5); W = unite(W - (W * tg).sum(1, keepdims=True) * tg); U = unite(np.cross(tg, W))
eu = np.ones(N)                                                          # l'onglet de la pointe : la tranche est dans le plan x = 0, étirée (deux fois au plus) pour garder sa largeur
for k in (0, -1):
    m = unite(U[k] * [0, 1, 1]); eu[k] = min(1 / max(U[k] @ m, 1e-6), 2.0) if k == 0 else 1; U[k] = m; W[k] = unite(W[k] * [0, 1, 1])
L = large(TH) * eu
# le dehors de la bande, devant, est dessiné lui aussi (30/12, jury 27, trois juges sur trois pour le col, mais « un cran de chaque côté, là où la bande rejoint la fente ») : décalé
# de la ligne intérieure, il se croisait au coin de l'encoche. Une ligne lisse, de la pointe au côté du cou ; chaque tranche va d'une ligne à l'autre
def devant(x, y, v=0.):                                                  # le point drapé vu de face en (x, y)
    a = np.arcsin(min(x / .06, 1)); 
    for _ in range(12): q = rayon(a, y) + JEU + v; a = np.arcsin(np.clip(x / q, 0, 1))
    return rad(np.float64(a)) * q + [0, y, AXE]
DEHORS = np.array([[0, 0, 1.4480], [2.25, .0052, 1.4480], [9, .0165, 1.4650], [13.5, .0245, 1.4772], [18, .0300, 1.4782], [24, .0360, 1.4785]])   # (tranche en degrés, x, y)
PROFIL = np.array([[1.000, 1.4], [.80, 3.3], [.42, 3.6], [.08, 2.8], [-.06, 1.0], [-.06, -.8], [.30, -1.9], [1.03, -1.0]]) * [1, .001]   # (part de la largeur, épaisseur)
OMBRE = np.array([8, 9, 9, 9, 8, 6, 2, 3])                          # 1..9 : la bande ; le dedans, contre le cou, est dans l'ombre
cote_ = np.array([pose(I[i] + U[i] * L[i], 0)[0] for i in range(N)]); dg = np.degrees(TH); loin_ = dg >= 34
gx, gy = ((lambda a, X=np.concatenate([DEHORS[:, 0], dg[loin_]]), Y=np.concatenate([DEHORS[:, k + 1], cote_[loin_, k]]): np.interp(a, X, Y)) for k in (0, 1)); O_ = np.array([devant(float(gx(a)), float(gy(a))) if a < 34 else cote_[i] for i, a in enumerate(dg)]); fo = doux(dg, 20, 34)[:, None]; O_ = np.concatenate([O_[:1], (lisse(O_, .35) * (1 - fo) + lisse(O_, 1.0) * fo)[1:-1], O_[-1:]]); O_[0, 0] = O_[-1, 0] = 0
V_ = O_ - I; W = np.array([pose((I[i] + O_[i]) / 2, 0)[1] for i in range(N)]); W = lisse(W, 1.2); W[0, 0] = W[-1, 0] = 0; W = unite(W)
M = len(PROFIL); S = np.array([[pose(I[i] + V_[i] * u + W[i] * v, v)[0] for u, v in PROFIL] for i in range(N)])   # (N, M, 3), côté x ≥ 0
fd = doux(np.degrees(TH), 16, 40)[:, None]; S = np.stack([np.concatenate([S[:1, j], (lisse(S[:, j], .35) * (1 - fd) + lisse(S[:, j], 1.4) * fd)[1:-1], S[-1:, j]]) for j in range(M)], 1); S[0, :, 0] = 0; S[-1, :, 0] = 0
for i in range(N):                                                       # (le lissage a pu rapprocher un point de la peau : à 1 mm au moins)
    for j in range(M):
        s, nq, dist = pe.proche(S[i, j][None])
        if dist < .001: S[i, j] = s + nq * .001
S[0, :, 0] = 0; S[-1, :, 0] = 0
BORD = np.array([pose(O_[i] - V_[i] * (SOUS / np.linalg.norm(V_[i])), .0003)[0] for i in range(N)]); BORD[0, 0] = BORD[-1, 0] = 0   # le nouveau bord du maillot, enfermé dans la bande

# ── 1. le maillot : son bord va de l'ancienne ligne à la nouvelle ──
d = dict(np.load(f'{D}/maillot.npz')); bande = np.asarray(d['a']).ravel() < 10                       # (une bande déjà posée s'enlève : on la refait)
if bande.any(): rg = np.cumsum(~bande) - 1; d['t'] = rg[d['t'][~bande[d['t']].any(1)]]; d.update({k: d[k][~bande] for k in 'vnajw'}); print('ancienne bande enlevée :', int(bande.sum()), 'points')
v = d['v'].astype(float); n = d['n'].astype(float); assert d['a'].min() >= 10, 'un bord-côte est déjà là'
az = lambda p: np.arctan2(np.abs(p[..., 0]), p[..., 2] - AXE)
aA = az(ANCIEN); assert (np.diff(aA) > 0).all(); aN = np.maximum.accumulate(az(BORD)) + 1e-6 * np.arange(N)
anc = lambda a: np.stack([np.interp(a, aA, ANCIEN[:, k]) for k in range(3)], -1); neuf = lambda a: np.stack([np.interp(a, aN, BORD[:, k]) for k in range(3)], -1)
def au_bord(p):                                                          # la distance à l'ancien bord (ligne brisée, côté x ≥ 0)
    q = p * [1, 1, 1.]; q[:, 0] = np.abs(q[:, 0]); m = np.full(len(q), 9.)
    for a, b in zip(ANCIEN[:-1], ANCIEN[1:]): e = b - a; t = np.clip(((q - a) @ e) / (e @ e), 0, 1); m = np.minimum(m, np.linalg.norm(q - a - t[:, None] * e, axis=1))
    return m
def poids(p): a = az(p); dep = neuf(a) - anc(a); R = np.maximum(.045, 5.0 * np.linalg.norm(dep, axis=1)); return dep, (1 - doux(au_bord(p), .004, R)) * doux(p[:, 1], 1.30, 1.36)
def poser(p): dep, w = poids(p); dep[:, 0] *= np.where(p[:, 0] < 0, -1, 1); return p + dep * w[:, None]
def tourner(f, v, n, h=1e-4):                                            # les normales suivent : n' = J⁻ᵀ n
    J = np.stack([(f(v + h * e) - f(v - h * e)) / (2 * h) for e in np.eye(3)], 2); m = np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), n); return unite(m)
w = poser(v); bouge = np.linalg.norm(w - v, axis=1) > 1e-6; n2 = n.copy(); n2[bouge] = tourner(poser, v[bouge], n[bouge])
def sortir(w, ou):                                                       # le tissu ne rentre pas dans la peau : à 2,5 mm au moins
    k = 0
    for i in ou:
        s, nq, dist = pe.proche(w[i][None])
        if -.03 < dist < .0025: w[i] = s + nq * .0025; k += 1
    return k
pousse = sortir(w, np.where(bouge & (w[:, 1] > 1.38))[0])
# le tissu déplacé se détend (un pas en dedans, un pas en dehors, cinq fois) : plus de plis en chevrons sous la pointe de l'encoche ; le bord, pris dans la bande, ne bouge pas
_, meme = np.unique(np.round(v * 2e4).astype(np.int64), axis=0, return_inverse=True); meme = meme.ravel(); nn = meme.max() + 1; tw = meme[d['t']]; ar = np.unique(np.sort(np.concatenate([tw[:, [0, 1]], tw[:, [1, 2]], tw[:, [2, 0]]]), 1), axis=0); ar = ar[ar[:, 0] != ar[:, 1]]
compte = np.zeros(nn); np.add.at(compte, ar.ravel(), 1); pw = np.zeros((nn, 3)); np.add.at(pw, meme, w); pw /= np.bincount(meme, minlength=nn)[:, None]
ligne = cKDTree(np.concatenate([np.linspace(a, b, 12) for a, b in zip(BORD[:-1], BORD[1:])])); force = np.zeros(nn); np.maximum.at(force, meme, np.minimum(1, 3 * poids(v)[1]) * doux(ligne.query(np.abs(w) * [1, 0, 0] + w * [0, 1, 1])[0], .006, .014))
for tour in range(10):
    m = np.zeros((nn, 3)); np.add.at(m, ar[:, 0], pw[ar[:, 1]]); np.add.at(m, ar[:, 1], pw[ar[:, 0]]); pw += (.5 if tour % 2 == 0 else -.52) * force[:, None] * (m / np.maximum(compte, 1)[:, None] - pw)
detendu = force[meme] > 0; w[detendu] = pw[meme[detendu]]; pousse += sortir(w, np.where(detendu & (w[:, 1] > 1.38))[0])
# près de la bande, le tissu se plaque : il passait par-dessus elle aux trapèzes (« un bord en dents de scie »)
lo = cKDTree(np.concatenate([np.linspace(a, b, 12) for a, b in zip(O_[:-1], O_[1:])])); li = cKDTree(np.concatenate([np.linspace(a, b, 12) for a, b in zip(I[:-1], I[1:])])); aw = np.abs(w) * [1, 0, 0] + w * [0, 1, 1]; do = lo.query(aw)[0]; di = li.query(aw)[0]; larg = L[np.clip(np.searchsorted(TH, az(w)), 0, N - 1)]; dehors_ = np.where(di < larg, 0., do); plaque = np.zeros(len(w), bool); nb_ = 0
for i in np.where((w[:, 1] > 1.42) & (do < .034))[0]:
    s, nq, dist = pe.proche(w[i][None]); lim = PLAQUE + .16 * dehors_[i] + 9. * dehors_[i] ** 2
    if dist > lim and dist < .05: w[i] = s + unite(w[i] - s) * lim; plaque[i] = True; nb_ += 1
print('plaqués :', nb_)
Ff = np.cross(w[d['t'][:, 1]] - w[d['t'][:, 0]], w[d['t'][:, 2]] - w[d['t'][:, 0]]); groupe = [[] for _ in range(nn)]; [groupe[meme[i]].append(i) for i in np.where(detendu | plaque)[0]]; acc = np.zeros_like(w)
for f, tr in enumerate(d['t']):
    for i in tr:
        for k in groupe[meme[i]]:
            if Ff[f] @ n2[k] > 0: acc[k] += Ff[f]
ok = (detendu | plaque) & (np.linalg.norm(acc, axis=1) > 1e-12); n2[ok] = unite(acc[ok])
print(f'maillot : {int(bouge.sum())} points déplacés, de {np.linalg.norm(w - v, axis=1).max() * 1000:.1f} mm au plus ; {pousse} sortis de la peau')

# ── 2. la bande de côte : un tube fermé ──
# la bande se pose sur le tissu, là où il est plus haut que la peau (les trapèzes) : il passait par-dessus elle
TM = d['t']; TM = TM[(w[TM][:, :, 1].min(1) > 1.40)]; mA, mE, mF = w[TM[:, 0]], w[TM[:, 1]] - w[TM[:, 0]], w[TM[:, 2]] - w[TM[:, 0]]
def tissu(o, dv):                                                        # la hauteur du tissu au-dessus du point, le long de dv
    h = np.cross(dv, mF); det = (mE * h).sum(1); ok = np.abs(det) > 1e-12; f = 1 / np.where(ok, det, 1); s = o - mA; u = f * (s * h).sum(1); q = np.cross(s, mE); g = f * (q @ dv); k_ = f * (mF * q).sum(1); m = ok & (u >= -1e-3) & (g >= -1e-3) & (u + g <= 1.002) & (np.abs(k_) < .022); return k_[m].max() if m.any() else -1.
# aux trapèzes, le tissu part à plat du pied du cou : la bande se couche sur lui (elle descendait le long du cou, dessous)
def haut_t(p):                                                           # la hauteur du tissu à l'aplomb du point
    h = tissu(np.array([p[0], 1.500, p[2]]), np.array([0, 1., 0])); return None if h <= -1 else 1.500 + h
for i in range(N):
    g_ = np.degrees(az(I[i])); k = float(doux(g_, 44, 64) * (1 - doux(g_, 136, 160)))
    if k <= 0: continue
    rd = rad(az(BORD[i])); rB = np.hypot(BORD[i, 0], BORD[i, 2] - AXE); hB = haut_t(rd * rB + [0, 0, AXE])
    if hB is None: hB = BORD[i, 1]
    P_ = [rd * rB + [0, hB, AXE]]                                          # une marche sur le tissu, du bord vers l'épaule, demi-millimètre par demi-millimètre
    for q in range(1, 40):
        p = rd * (rB + q * .0004) + [0, 0, AXE]; h = haut_t(p); P_.append(np.array([p[0], P_[-1][1] if h is None else h, p[2]]))
    P_ = np.array(P_); arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P_, axis=0), axis=1))])
    for j, (long, ep) in {0: (.0068, .0014), 1: (.0046, .0034), 2: (.0, .0042), 7: (.0066, -.0022), 6: (.0, -.0025)}.items():
        p = np.array([np.interp(long, arc, P_[:, q]) for q in range(3)]); q = min(int(np.searchsorted(arc, long)), len(P_) - 2); td = unite(P_[q + 1] - P_[max(q - 3, 0)]); nr = unite(np.array([0, 1., 0]) - td * td[1]); S[i, j] = S[i, j] * (1 - k) + (p + nr * ep) * k
for j in (0, 1, 2, 6, 7): S[1:-1, j] = (S[1:-1, j] * (1 - .8 * doux(np.degrees(TH), 40, 56)[1:-1, None]) + lisse(S[:, j], 1.2)[1:-1] * .8 * doux(np.degrees(TH), 40, 56)[1:-1, None])
H = np.array([[tissu(S[i, j], W[i]) for j in range(4)] for i in range(N)]); monte = np.clip(H + np.array([.0008, .0024, .0020, .0008]), 0, .016); monte[:, 0] = np.maximum(monte[:, 0], .75 * monte[:, 1])
print('la bande monte sur le tissu de', (monte.max(0) * 1000).round(1), 'mm au plus')
from scipy.ndimage import maximum_filter1d
monte = flou(maximum_filter1d(monte, 3, axis=0, mode='nearest'), 1.0, axis=0, mode='nearest')
for j in range(4): S[:, j] += W * monte[:, j:j + 1]
tour = np.concatenate([S, mir(S[1:-1])[::-1]]); K = len(tour); cote = tour.reshape(-1, 3)
tri = np.array([q for i in range(K) for j in range(M) for q in ((i * M + j, ((i + 1) % K) * M + j, i * M + (j + 1) % M), (i * M + (j + 1) % M, ((i + 1) % K) * M + j, ((i + 1) % K) * M + (j + 1) % M))])
F = np.cross(cote[tri[:, 1]] - cote[tri[:, 0]], cote[tri[:, 2]] - cote[tri[:, 0]]); centre = np.repeat(tour.mean(1), M, 0)[tri[:, 0]]
if ((F * (cote[tri].mean(1) - centre)).sum(1) > 0).mean() < .5: tri = tri[:, ::-1]; F = -F
nc = np.zeros_like(cote); [np.add.at(nc, tri[:, k], F) for k in range(3)]; nc = unite(nc)
# les os : ceux du bord du maillot, au plus près (la tranche entière suit le même mélange : la bande ne se tord pas)
bordT = np.concatenate([BORD, mir(BORD[1:-1])[::-1]]); _, vo = cKDTree(w).query(bordT, k=8); nb = int(max(d['j'].max(), 40)) + 1; Jc = np.zeros((K, 4), int); Wc = np.zeros((K, 4)); Mc = np.zeros((K, nb))
for i in range(K):
    m = np.zeros(nb); np.add.at(m, d['j'][vo[i]].ravel(), d['w'][vo[i]].ravel().astype(float)); Mc[i] = m / m.sum(); o = np.argsort(-m)[:4]; Jc[i] = o; Wc[i] = m[o] / m[o].sum()
loin = np.array([pe.proche(q[None])[2] for q in cote]); bordM = np.where(au_bord(v) < .0015)[0]; ecart = cKDTree(np.concatenate([np.linspace(a, b, 12) for a, b in zip(bordT, np.roll(bordT, -1, 0))])).query(w[bordM])[0]
print(f'bord-côte : {len(cote)} points, {len(tri)} triangles ; à {loin.min() * 1000:.1f} mm de la peau au plus près ({np.median(loin) * 1000:.1f} en médiane) ; le bord du maillot est à {ecart.max() * 1000:.1f} mm au plus de sa ligne ({len(bordM)} points)')
n0 = len(w); d['v'] = np.concatenate([w, cote]); d['n'] = np.concatenate([n2, nc]); d['t'] = np.concatenate([d['t'], tri + n0]); d['a'] = np.concatenate([d['a'], np.tile(OMBRE, K)]).astype(d['a'].dtype)
# (30/12) le dehors de la bande suit le tissu sous lui, point par point : l'épaule baissée, le maillot glissait par-dessus elle
g_ = np.array([(a, b, 1 - a - b) for a in np.arange(0, 1.01, .125) for b in np.arange(0, 1.001 - a, .125)]); TP = np.einsum('gk,tkc->tgc', g_, w[TM]); ar_ = cKDTree(TP.reshape(-1, 3)); _, ou_ = ar_.query(cote); TJ, TG = ou_ // len(g_), ou_ % len(g_)
WM = np.zeros((len(w), nb)); [np.add.at(WM, (np.arange(len(w)), d['j'][:, k]), d['w'][:, k].astype(float)) for k in range(4)]; WM /= WM.sum(1, keepdims=True)
PT = np.einsum('ik,ikc->ic', g_[TG], WM[TM[TJ]]); suit = np.tile(np.array([1, 1, .8, .5, .3, .3, .8, 1]), K)[:, None]; PT = PT * suit + np.repeat(Mc, M, 0) * (1 - suit); oj = np.argsort(-PT, 1)[:, :4]; ow = np.take_along_axis(PT, oj, 1); ow /= ow.sum(1, keepdims=True)
ech = float(np.median(d['w'].astype(float).sum(1))); d['j'] = np.concatenate([d['j'], oj]); d['w'] = np.concatenate([d['w'], ow * (1 if d['w'].max() <= 1.0001 else ech)]); np.savez(f'{D}/maillot.npz', **d)
arr = lambda Q: [[round(float(x), 4) for x in q] for q in Q]; B = arr(BORD[::2])
json.dump({'BORD_COL': B, 'interieur': arr(I), 'bord': arr(BORD), 'premier': n0}, open(f'{D}/col.json', 'w'))
print('premier point du bord-côte :', n0); print('export const BORD_COL = [' + ', '.join('[' + ', '.join(f'{x:.4f}' for x in q) + ']' for q in B) + '];')
