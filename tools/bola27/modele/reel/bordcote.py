"""Le col en volume : un vrai bord-côte (30/12, l'image de Bola, le joueur en noir : un col rond, épais, monté au pied du cou, avec son encoche devant ;
le nôtre était une bande peinte sur un bord fin, posé 2 cm devant le torse). Deux gestes :
  1. le haut du maillot vient se poser au pied du cou : son bord passe de l'ancienne ligne (BORD_COL d'avant) à la nouvelle, enfermée dans la bande ;
     le déplacement s'éteint en douceur (rien ne bouge à plus de `5 × déplacement` du bord : devant, le haut du torse suit sur 10 cm, sans entonnoir, ni sous y = 1,30) ;
  2. une bande de côte fermée (un tube : aucun bord libre de plus, `encoler` ne voit que le bord du maillot) part de la « ligne intérieure » (le haut du col)
     et descend, drapée sur la peau à `JEU` : 22 mm de large autour du cou, 12 mm le long de l'encoche, 4,9 mm d'épaisseur. Ses points portent une ombre
     de 1 à 9 sur 255 (le maillot ne descend jamais sous 52) : c'est à cela que le nuanceur la reconnaît (joueur-sculpte.js, MAILLOT : `cote`).
    python bordcote.py <dossier des pièces> cou.npz [jeu=0.004]      (cou.npz : la peau du cou et du haut du torse, `Bola_tete` au repos, de y = 1,38 à 1,60)
Réécrit maillot.npz, écrit col.json (BORD_COL et la ligne intérieure, pour personnage-bola.js et pour le cou) et affiche BORD_COL."""
import sys, json, numpy as np
from scipy.ndimage import gaussian_filter1d as flou
from scipy.interpolate import PchipInterpolator as Pch
from scipy.spatial import cKDTree
from peauproche import Peau
D = sys.argv[1]; JEU = float(sys.argv[3]) if len(sys.argv) > 3 else .004; AXE = -.010
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
ANCIEN = np.array([[0.0000, 1.4454, 0.0790], [0.0114, 1.4528, 0.0700], [0.0221, 1.4618, 0.0603], [0.0319, 1.4722, 0.0510], [0.0408, 1.4829, 0.0422], [0.0492, 1.4936, 0.0331], [0.0567, 1.5036, 0.0218], [0.0615, 1.5110, 0.0078], [0.0635, 1.5140, -0.0078], [0.0620, 1.5138, -0.0238], [0.0555, 1.5112, -0.0388], [0.0447, 1.5066, -0.0506], [0.0315, 1.5017, -0.0587], [0.0167, 1.4981, -0.0640], [0.0000, 1.4962, -0.0668]])
# la ligne intérieure, par azimut (0 devant, 180 à la nuque) : l'encoche plonge de 4 cm entre 0 et 10°, puis le col fait le tour du pied du cou
DEG = np.array([0, 4, 8, 11, 14, 18, 25, 35, 45, 60, 90, 120, 150, 180.])
HAUT = np.array([1.4470, 1.4595, 1.4720, 1.4805, 1.4855, 1.4880, 1.4915, 1.4975, 1.5050, 1.5160, 1.5290, 1.5270, 1.5210, 1.5180])
haut = Pch(np.radians(DEG), HAUT); large = lambda a: .012 + .010 * doux(np.degrees(a), 6, 16); SOUS = .0065   # (la bande couvre 6,5 mm de maillot, partout : l'ombre portée du nuanceur, `cK`, tombe à son pied)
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
DEHORS = np.array([[0, 0, 1.4300], [4, .0070, 1.4400], [8, .0135, 1.4500], [11, .0190, 1.4580], [14, .0240, 1.4640], [18, .0295, 1.4690]])   # (tranche en degrés, x, y)
PROFIL = np.array([[1.000, .6], [.78, 2.6], [.39, 3.0], [.08, 2.6], [-.06, 1.0], [-.06, -.8], [.30, -1.9], [1.03, -1.0]]) * [1, .001]   # (part de la largeur, épaisseur)
OMBRE = np.array([8, 9, 9, 9, 8, 6, 2, 3])                          # 1..9 : la bande ; le dedans, contre le cou, est dans l'ombre
cote_ = np.array([pose(I[i] + U[i] * L[i], 0)[0] for i in range(N)]); dg = np.degrees(TH); loin_ = dg >= 34
gx, gy = (Pch(np.concatenate([DEHORS[:, 0], dg[loin_]]), np.concatenate([DEHORS[:, k + 1], cote_[loin_, k]])) for k in (0, 1)); O_ = np.array([devant(float(gx(a)), float(gy(a))) if a < 34 else cote_[i] for i, a in enumerate(dg)]); O_ = np.concatenate([O_[:1], lisse(O_, 1.0)[1:-1], O_[-1:]]); O_[0, 0] = O_[-1, 0] = 0
V_ = O_ - I; W = np.array([pose((I[i] + O_[i]) / 2, 0)[1] for i in range(N)]); W = lisse(W, 1.2); W[0, 0] = W[-1, 0] = 0; W = unite(W)
M = len(PROFIL); S = np.array([[pose(I[i] + V_[i] * u + W[i] * v, v)[0] for u, v in PROFIL] for i in range(N)])   # (N, M, 3), côté x ≥ 0
fd = doux(np.degrees(TH), 16, 40)[:, None]; S = np.stack([np.concatenate([S[:1, j], (lisse(S[:, j], .6) * (1 - fd) + lisse(S[:, j], 1.4) * fd)[1:-1], S[-1:, j]]) for j in range(M)], 1); S[0, :, 0] = 0; S[-1, :, 0] = 0
for i in range(N):                                                       # (le lissage a pu rapprocher un point de la peau : à 1 mm au moins)
    for j in range(M):
        s, nq, dist = pe.proche(S[i, j][None])
        if dist < .001: S[i, j] = s + nq * .001
S[0, :, 0] = 0; S[-1, :, 0] = 0
BORD = np.array([pose(O_[i] - V_[i] * (SOUS / np.linalg.norm(V_[i])), .0003)[0] for i in range(N)]); BORD[0, 0] = BORD[-1, 0] = 0   # le nouveau bord du maillot, enfermé dans la bande

# ── 1. le maillot : son bord va de l'ancienne ligne à la nouvelle ──
d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); n = d['n'].astype(float); assert d['a'].min() >= 10, 'un bord-côte est déjà là'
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
Ff = np.cross(w[d['t'][:, 1]] - w[d['t'][:, 0]], w[d['t'][:, 2]] - w[d['t'][:, 0]]); groupe = [[] for _ in range(nn)]; [groupe[meme[i]].append(i) for i in np.where(detendu)[0]]; acc = np.zeros_like(w)
for f, tr in enumerate(d['t']):
    for i in tr:
        for k in groupe[meme[i]]:
            if Ff[f] @ n2[k] > 0: acc[k] += Ff[f]
ok = detendu & (np.linalg.norm(acc, axis=1) > 1e-12); n2[ok] = unite(acc[ok])
print(f'maillot : {int(bouge.sum())} points déplacés, de {np.linalg.norm(w - v, axis=1).max() * 1000:.1f} mm au plus ; {pousse} sortis de la peau')

# ── 2. la bande de côte : un tube fermé ──
tour = np.concatenate([S, mir(S[1:-1])[::-1]]); K = len(tour); cote = tour.reshape(-1, 3)
tri = np.array([q for i in range(K) for j in range(M) for q in ((i * M + j, ((i + 1) % K) * M + j, i * M + (j + 1) % M), (i * M + (j + 1) % M, ((i + 1) % K) * M + j, ((i + 1) % K) * M + (j + 1) % M))])
F = np.cross(cote[tri[:, 1]] - cote[tri[:, 0]], cote[tri[:, 2]] - cote[tri[:, 0]]); centre = np.repeat(tour.mean(1), M, 0)[tri[:, 0]]
if ((F * (cote[tri].mean(1) - centre)).sum(1) > 0).mean() < .5: tri = tri[:, ::-1]; F = -F
nc = np.zeros_like(cote); [np.add.at(nc, tri[:, k], F) for k in range(3)]; nc = unite(nc)
# les os : ceux du bord du maillot, au plus près (la tranche entière suit le même mélange : la bande ne se tord pas)
bordT = np.concatenate([BORD, mir(BORD[1:-1])[::-1]]); _, vo = cKDTree(w).query(bordT, k=8); nb = int(max(d['j'].max(), 40)) + 1; Jc = np.zeros((K, 4), int); Wc = np.zeros((K, 4))
for i in range(K):
    m = np.zeros(nb); np.add.at(m, d['j'][vo[i]].ravel(), d['w'][vo[i]].ravel().astype(float)); o = np.argsort(-m)[:4]; Jc[i] = o; Wc[i] = m[o] / m[o].sum()
loin = np.array([pe.proche(q[None])[2] for q in cote]); bordM = np.where(au_bord(v) < .0015)[0]; ecart = cKDTree(np.concatenate([np.linspace(a, b, 12) for a, b in zip(bordT, np.roll(bordT, -1, 0))])).query(w[bordM])[0]
print(f'bord-côte : {len(cote)} points, {len(tri)} triangles ; à {loin.min() * 1000:.1f} mm de la peau au plus près ({np.median(loin) * 1000:.1f} en médiane) ; le bord du maillot est à {ecart.max() * 1000:.1f} mm au plus de sa ligne ({len(bordM)} points)')
n0 = len(w); d['v'] = np.concatenate([w, cote]); d['n'] = np.concatenate([n2, nc]); d['t'] = np.concatenate([d['t'], tri + n0]); d['a'] = np.concatenate([d['a'], np.tile(OMBRE, K)]).astype(d['a'].dtype)
d['j'] = np.concatenate([d['j'], np.repeat(Jc, M, 0)]); d['w'] = np.concatenate([d['w'], np.repeat(Wc, M, 0)]); np.savez(f'{D}/maillot.npz', **d)
arr = lambda Q: [[round(float(x), 4) for x in q] for q in Q]; B = arr(BORD[::2])
json.dump({'BORD_COL': B, 'interieur': arr(I), 'bord': arr(BORD), 'premier': n0}, open(f'{D}/col.json', 'w'))
print('premier point du bord-côte :', n0); print('export const BORD_COL = [' + ', '.join('[' + ', '.join(f'{x:.4f}' for x in q) + ']' for q in B) + '];')
