"""Le bout de la chaussure en vrai dôme, la languette large, les crampons fins (30/12, l'image de Bola, même zone à la même échelle).
Le dessus gardait sa hauteur jusqu'à la pointe, puis tombait d'un coup : une paroi, avec un creux derrière (« une chaussure de sécurité », les juges). Il s'arrondit maintenant d'une seule courbe,
sans creux après le laçage, et garde sa hauteur aux orteils : descendu en pente droite (jury 90, 1 sur 3), il redevient « plat ». La longueur, la largeur et la hauteur sous le pied ne bougent pas.
La languette s'élargit et épouse la cheville. Les crampons s'affinent d'un quart, la plaque perd 2 mm d'épaisseur.
    python bout.py <dossier des pièces> [part du dôme=1] [largeur de la languette=1.3] [hauteur de ce qui dépasse=.95] [grosseur des crampons=.76] [plaque rentrée=.0016]   (réécrit crampons.npz)"""
import sys, numpy as np
D = sys.argv[1]; F, LA, HA, CR, PL, PT = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, 1.), (3, 1.3), (4, .95), (5, 1.), (6, 0.), (7, .0045))]
from scipy.interpolate import PchipInterpolator as courbe
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
d = dict(np.load(f'{D}/crampons.npz')); V0 = d['v'].astype(float); T = d['t'].astype(int); part = np.minimum(d['a'].astype(int) // 64, 3); s = np.sign(V0[:, 0]); X = np.abs(V0[:, 0]); Y, Z = V0[:, 1].copy(), V0[:, 2].copy()
tige = part == 0; B = .0195 + .0085 * doux(Z, .085, .185); BB = lambda z: .0195 + .0085 * doux(z, .085, .185)
# le dessus de la tige, d'avant en arrière : relevé, puis la courbe voulue (mètres)
g = np.arange(.045, .1701, .005); h = np.array([Y[tige & (np.abs(Z - q) < .006)].max() for q in g]); av = courbe(g, h)
vz = [.045, .09, .10, .11, .12, .13, .14, .15, .16, .17]; vy = [av(.045), av(.09), .0776, .0757, .0736, .0711, .0678, .0628, .0545, .0410]; vo = courbe(vz, vy)
z = np.clip(Z, .045, .17); r = 1 + F * ((vo(z) - BB(z)) / np.maximum(av(z) - BB(z), .003) - 1); r = np.minimum(r, 1.08); k = (part != 1) & (Y > B) & (Z > .045); Y = np.where(k, B + (Y - B) * r, Y)
# vu de dessus : un bout plein et rond, la place des orteils (la pointe en ogive : « un chausson », jury 91)
gz = np.arange(.09, .1701, .005); xa = np.array([X[tige & (np.abs(Z - q) < .004)].max() for q in gz]); xi = np.array([X[tige & (np.abs(Z - q) < .004)].min() for q in gz]); mi, la = courbe(gz, (xa + xi) / 2), courbe(gz, xa - xi)
lv = courbe([.09, .11, .12, .13, .14, .15, .16, .17], [la(.09), la(.11), la(.12) + .001, la(.13) + PT * .5, la(.14) + PT * .8, la(.15) + PT, la(.16) + PT, la(.17) + PT * .4]); z = np.clip(Z, .09, .17); k = (part < 2) & (Z > .09); r = lv(z) / la(z); X = np.where(k, mi(z) + (X - mi(z)) * r, X)
# la languette est une pièce à part : large en haut, couchée
_, w = np.unique(np.round(V0 * 2e4).astype(int), axis=0, return_inverse=True); w = w.ravel(); c = np.arange(w.max() + 1)
while True:
    q = c.copy(); m = c[w[T]].min(1); [np.minimum.at(q, w[T[:, i]], m) for i in range(3)]
    if (q == c).all(): break
    c = q
seul = c[w]; l = np.isin(seul, [q for q in np.unique(seul) if (part[seul == q] == 3).all() and V0[seul == q, 1].max() > .12]); haut = Y[l].max(); lib = haut - .036; e = l * doux(Y, lib - .012, lib + .014); dx = X - .1495; X += dx * (LA - 1) * e; Z -= e * 7. * (dx * LA) ** 2; m = l & (Y > lib); Y = np.where(m, lib + (Y - lib) * HA, Y); Y -= e * np.maximum(np.abs(dx * LA) - .010, 0) ** 2 * 26.  # (ses coins s'arrondissent)
# les crampons : plus fins, resserrés vers le bas ; la plaque : plus mince
for q in np.unique(seul[part == 1]):
    a = seul == q
    if a.sum() > 60:
        gz = np.arange(-.08, .1701, .01); bas = np.interp(Z, gz, [Y[a & (np.abs(Z - i) < .012)].min() for i in gz]); Y = np.where(a, Y + PL * (1 - np.clip((Y - bas) / .005, 0, 1)), Y); continue
    ht = V0[a, 1].max(); Y = np.where(a & (V0[:, 1] > ht - .002), Y + PL + .001 * (PL > 0), Y)
    cx, cz = X[a].mean(), Z[a].mean(); f = CR * (1 - .16 * (CR < 1) * doux(-V0[:, 1], -.012, -.002)); X = np.where(a, cx + (X - cx) * f, X); Z = np.where(a, cz + (Z - cz) * f, Z)
V = np.c_[s * X, Y, Z]
def nor(V): F_ = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); n = np.zeros_like(V); [np.add.at(n, T[:, i], F_) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
# les normales des points doublés (coutures de pièces) restent communes : on ajoute l'écart, puis on moyenne par position
n, n0 = nor(V), nor(V0); N0 = d['n'].astype(float); N1 = N0 + (n - n0); N1 /= np.maximum(np.linalg.norm(N1, axis=1, keepdims=True), 1e-9); b = np.linalg.norm(n - n0, axis=1) > .01; d['n'] = np.where(b[:, None], N1, N0).astype(d['n'].dtype); d['v'] = V.astype(d['v'].dtype); np.savez(f'{D}/crampons.npz', **d)
print('bout : %d points, %.1f mm au plus ; dessus à z = .14 : %.1f -> %.1f mm ; languette %d points, haut %.1f -> %.1f mm' % ((np.linalg.norm(V - V0, axis=1) > 1e-4).sum(), 1e3 * np.linalg.norm(V - V0, axis=1).max(), 1e3 * av(.14), 1e3 * Y[tige & (np.abs(Z - .14) < .006)].max(), l.sum(), 1e3 * V0[l, 1].max(), 1e3 * Y[l].max()))
