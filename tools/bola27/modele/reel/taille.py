"""Le bas du maillot ne s'évase plus (29/12, dix-huit jurys face à l'image de Bola : « le bas du maillot flotte en anneau au-dessus du short », « ourlet évasé, raide »,
« en cloche », « peu de carrure épaules larges / taille fine »). Mesuré : de la taille à l'ourlet, le maillot s'ouvrait de 2 cm, et son bord passait à 2 ou 3 cm du short
sur les côtés et dans le dos. Sur l'image, le maillot tombe droit de la taille et se pose sur le short. Sous la taille, chaque point se rapproche donc de l'axe du corps :
à l'ourlet, le bord arrive à `jeu` du short (le tissu qui bouge, `tissu.js`, peut le faire rentrer de 8 mm : en dessous de 1 cm, le short perce), et rien ne bouge
au-dessus de `haut`. On ne fait que resserrer, jamais élargir. Les normales tournent avec la surface.
    python taille.py <dossier des pièces> [jeu=0.008] [haut=1.13]   (lit maillot.npz et short.npz, réécrit maillot.npz)"""
import sys, numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter1d, minimum_filter1d
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; JEU, HAUT = [float(sys.argv[i]) if len(sys.argv) > i else d for i, d in ((2, .008), (3, 1.13))]; Z0 = -.012
d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); n = d['n'].astype(float); t = d['t']
from scipy.spatial import cKDTree
ang = lambda p: np.arctan2(p[:, 0], p[:, 2] - Z0); ray = lambda p: np.hypot(p[:, 0], p[:, 2] - Z0); st = np.load(f'{D}/short.npz')['t']
def semer(p, tri, n=6):                                                  # des points serrés sur la surface du short (un tous les 3 mm environ)
    a, b, c = p[tri[:, 0]], p[tri[:, 1]], p[tri[:, 2]]; out = [p]
    for i in range(n + 1):
        for j in range(n + 1 - i): out.append(a + (b - a) * (i / n) + (c - a) * (j / n))
    return np.concatenate(out)
s0 = np.load(f'{D}/short.npz')['v'].astype(float); sem = semer(s0, st); haut_s = sem[:, 1].max()
# le short vu de l'axe : son rayon par direction (2°), sur la hauteur que couvre le bas du maillot
NA = 180; y0 = d['v'][:, 1].min() - .012; NY = int(np.ceil((haut_s - y0) / .006));                                              # (de 12 mm sous le bord du maillot à la ceinture : plus bas, la hanche s'élargit, le maillot n'y descend pas)
ka = ((ang(sem) + np.pi) / (2 * np.pi) * NA).astype(int) % NA; ky = np.clip(np.floor((sem[:, 1] - y0) / .006).astype(int), -1, NY - 1); R = np.zeros((NY, NA))
ok = ky >= 0; np.maximum.at(R, (ky[ok], ka[ok]), ray(sem[ok])); R = np.maximum(R, np.roll(R, 1, 1)); R = np.maximum(R, np.roll(R, -1, 1)); Rm = R.max(0)    # (± 2° ; puis le plus large du haut du short, par direction)
bas = v[:, 1].min(); arbre = cKDTree(sem); dist = lambda q: arbre.query(q[q[:, 1] < bas + .05])[0]
ka = ((ang(v) + np.pi) / (2 * np.pi) * NA).astype(int) % NA; f0 = np.minimum(1, (Rm[ka] + JEU) / np.maximum(ray(v), 1e-6))                     # de combien chaque point doit rentrer pour arriver à `jeu` du short
bord = v[:, 1] < bas + .022; F = np.ones(NA); np.minimum.at(F, ka[bord], f0[bord]); vide = np.ones(NA, bool); vide[ka[bord]] = False; i = np.arange(NA); F = np.interp(i, i[~vide], F[~vide], period=NA)
F = np.minimum(1, gaussian_filter1d(np.maximum(F, gaussian_filter1d(F, 3, mode='wrap')), 2, mode='wrap'))                                         # (lissé autour du corps, sans jamais serrer plus que le point le plus proche)
f = np.interp((ang(v) + np.pi) / (2 * np.pi) * NA - .5, i, F, period=NA)
w = 1 - doux(v[:, 1], bas + .020, HAUT); e = 1 - w * (1 - f); p = v.copy(); p[:, 0] = v[:, 0] * e; p[:, 2] = Z0 + (v[:, 2] - Z0) * e
_, soude = np.unique(np.round(v * 1e5), axis=0, return_inverse=True); soude = soude.ravel()
def normales(q):
    g = np.zeros((soude.max() + 1, 3)); c = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]])
    for i in range(3): np.add.at(g, soude[t[:, i]], c)
    g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-12; return g[soude]
a, b = normales(v), normales(p); ax = np.cross(a, b); si = np.linalg.norm(ax, axis=1, keepdims=True); co = (a * b).sum(1, keepdims=True); u = ax / (si + 1e-12)
n2 = n * co + np.cross(u, n) * si + u * (u * n).sum(1, keepdims=True) * (1 - co); n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-12
avant_, apres_ = dist(v), dist(p)
print('taille : le bas du maillot était à', (avant_.min() * 1000).round(1), 'mm du short au plus près (', (np.percentile(avant_[v[v[:, 1] < bas + .05][:, 1] < bas + .022], 50) * 1000).round(1), 'mm au bord, en médiane ) ; il est à', (apres_.min() * 1000).round(1), 'mm (', (np.percentile(apres_[p[p[:, 1] < bas + .05][:, 1] < bas + .022], 50) * 1000).round(1), ') ; resserré de', (np.linalg.norm(p - v, axis=1).max() * 1000).round(1), 'mm au plus ;', int((np.linalg.norm(p - v, axis=1) > 2e-4).sum()), 'points')
d['v'] = p.astype(d['v'].dtype); d['n'] = n2.astype(d['n'].dtype); np.savez(f'{D}/maillot.npz', **d)
