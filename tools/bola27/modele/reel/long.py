"""Le maillot descend jusqu'au haut des cuisses (29/12 au soir, le joueur témoin posé sur l'image de Bola, même pose, même cadrage : de la pointe du col
à l'ourlet, son maillot fait 7 cm de plus que le nôtre ; il couvre la hanche et ne laisse voir que 26 cm de short). Sous `haut`, le maillot s'allonge de
`long` (l'ourlet replié descend d'un bloc, l'étirement se répartit au-dessus) ; le dessin est peint dans le repère de repos (joueur-sculpte.js) : rien ne
s'étire, seule la couture de l'ourlet descend (`M.ourlet`, maillot.js). Plus bas, la hanche s'élargit : chaque point reste à `jeu` au moins du short
(mesuré par direction et par hauteur), sans jamais rentrer. Et le bas suit le short : sous 0,97 m il prend peu à peu les os du point du short le plus
proche (le haut des cuisses), sinon la cuisse levée traverse l'ourlet.
    python long.py <dossier des pièces> [long=0.07] [jeu=0.011] [haut=1.20]   (lit maillot.npz et short.npz, réécrit maillot.npz)"""
import sys, numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter
from scipy.spatial import cKDTree
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; LONG, JEU, HAUT = [float(sys.argv[i]) if len(sys.argv) > i else d for i, d in ((2, .07), (3, .011), (4, 1.20))]; Z0 = -.012
d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); n = d['n'].astype(float); t = d['t']; S = np.load(f'{D}/short.npz'); sv = S['v'].astype(float); st = S['t']
ang = lambda p: np.arctan2(p[:, 0], p[:, 2] - Z0); ray = lambda p: np.hypot(p[:, 0], p[:, 2] - Z0)
torse = np.abs(v[:, 0]) < .23; bas = v[torse, 1].min(); p = v.copy(); p[:, 1] -= LONG * (1 - doux(v[:, 1], bas + .03, HAUT)) * torse
def semer(q, tri, k=6):                                                  # des points serrés sur la surface du short (un tous les 3 mm environ)
    a, b, c = q[tri[:, 0]], q[tri[:, 1]], q[tri[:, 2]]; out = [q]
    for i in range(k + 1):
        for j in range(k + 1 - i): out.append(a + (b - a) * (i / k) + (c - a) * (j / k))
    return np.concatenate(out)
sem = semer(sv, st); NA, PAS = 180, .006; y0 = p[:, 1].min() - .018; NY = int(np.ceil((sem[:, 1].max() - y0) / PAS)) + 1
ka = ((ang(sem) + np.pi) / (2 * np.pi) * NA).astype(int) % NA; ky = np.floor((sem[:, 1] - y0) / PAS).astype(int); ok = (ky >= 0) & (ky < NY); R = np.zeros((NY, NA)); np.maximum.at(R, (ky[ok], ka[ok]), ray(sem[ok]))
for _ in range(2): R = np.maximum(R, np.maximum(np.roll(R, 1, 1), np.roll(R, -1, 1)))                                  # ± 4° autour du corps
R = np.maximum(R, np.maximum(np.roll(R, 1, 0), np.roll(R, -1, 0))); R[0] = R[1]; R[-1] = 0                           # ± 6 mm en hauteur
# de combien chaque point du bas doit s'écarter de l'axe pour passer à `jeu` du short : lissé, sans jamais descendre sous le besoin
B = np.zeros((NY, NA)); ja = ((ang(p) + np.pi) / (2 * np.pi) * NA).astype(int) % NA; jy = np.clip(np.floor((p[:, 1] - y0) / PAS).astype(int), 0, NY - 1); dans = torse & (p[:, 1] < y0 + NY * PAS)
besoin = np.where(dans, np.maximum(0, R[jy, ja] + JEU - ray(p)), 0); np.maximum.at(B, (jy[dans], ja[dans]), besoin[dans])
G = np.maximum(B, gaussian_filter(B, (2.5, 3), mode=('nearest', 'wrap'))); G = np.maximum(G, gaussian_filter(G, (1.5, 2), mode=('nearest', 'wrap'))); G = maximum_filter(G, 3, mode=('nearest', 'wrap'))   # (une case de marge : lue entre quatre cases, la poussée ne passe plus sous le besoin)
fy = (p[:, 1] - y0) / PAS - .5; fa = (ang(p) + np.pi) / (2 * np.pi) * NA - .5; i0 = np.clip(np.floor(fy).astype(int), 0, NY - 2); a0 = np.floor(fa).astype(int); ty = np.clip(fy - i0, 0, 1)[:, None]; ta = (fa - a0)[:, None]
g = ((G[i0, a0 % NA][:, None] * (1 - ta) + G[i0, (a0 + 1) % NA][:, None] * ta) * (1 - ty) + (G[i0 + 1, a0 % NA][:, None] * (1 - ta) + G[i0 + 1, (a0 + 1) % NA][:, None] * ta) * ty).ravel()
pousse = np.where(dans, g, 0); e = 1 + pousse / np.maximum(ray(p), 1e-6); p[:, 0] *= e; p[:, 2] = Z0 + (p[:, 2] - Z0) * e   # (le champ lissé seul : poussée point par point, la doublure de l'ourlet rejoignait l'endroit et l'ourlet sortait déchiqueté, vingt-quatrième jury)
# les os : le bas prend ceux du short (hanches et haut des cuisses), peu à peu
arbre = cKDTree(sv); dist, proche = arbre.query(p, k=24); pres = np.exp(-(dist / .035) ** 2); pres /= pres.sum(1, keepdims=True); k = doux(p[:, 1], .97, .90) * torse; J, W = d['j'].astype(int), d['w'].astype(float); sj, sw = S['j'].astype(int), S['w'].astype(float); nb = int(max(J.max(), sj.max())) + 1   # (les os du short, moyennés sur 3,5 cm : pris au point le plus proche, deux voisins de l'ourlet suivaient deux cuisses et l'ourlet faisait des dents en course)
for i in np.where(k > 0)[0]:
    m = np.zeros(nb); np.add.at(m, J[i], W[i] * (1 - k[i])); np.add.at(m, sj[proche[i]].ravel(), (sw[proche[i]] * pres[i][:, None]).ravel() * k[i]); o = np.argsort(-m)[:4]; J[i] = o; W[i] = m[o] / m[o].sum()
_, soude = np.unique(np.round(v * 1e5), axis=0, return_inverse=True); soude = soude.ravel()
def normales(q):
    gq = np.zeros((soude.max() + 1, 3)); c = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]])
    for i in range(3): np.add.at(gq, soude[t[:, i]], c)
    gq /= np.linalg.norm(gq, axis=1, keepdims=True) + 1e-12; return gq[soude]
a, b = normales(v), normales(p); ax = np.cross(a, b); si = np.linalg.norm(ax, axis=1, keepdims=True); co = (a * b).sum(1, keepdims=True); u = ax / (si + 1e-12)
n2 = n * co + np.cross(u, n) * si + u * (u * n).sum(1, keepdims=True) * (1 - co); n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-12
arbre = cKDTree(sem); q = p[torse & (p[:, 1] < p[torse, 1].min() + .09)]; ecart = arbre.query(q)[0]
print(f'long : ourlet de {bas:.3f} à {p[torse, 1].min():.3f} m ; poussé de {pousse.max() * 1000:.1f} mm au plus ; à {ecart.min() * 1000:.1f} mm du short au plus près ({np.median(ecart) * 1000:.1f} en médiane) ; {int((k > 0).sum())} points suivent le short')
d['v'] = p.astype(d['v'].dtype); d['n'] = n2.astype(d['n'].dtype); d['j'] = J.astype(d['j'].dtype); d['w'] = W.astype(d['w'].dtype); np.savez(f'{D}/maillot.npz', **d)
