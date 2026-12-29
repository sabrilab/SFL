"""Le tombé du maillot (29/12, vingt et un jurys face à l'image de Bola : « taille de guêpe », « cambrure exagérée », « bas du maillot évasé »). Mesuré au milieu
du dos : le maillot rentrait de 3 cm aux reins (8,4 cm à la taille contre 11,5 cm aux omoplates et à l'ourlet), comme collé à un dos très cambré, puis
repartait en jupe ; et de face la taille (13,5 cm) était plus étroite que l'ourlet (14,7 cm). Un maillot ample pend des omoplates et des pectoraux : son dos
descend presque droit. Il n'y a pas de torse sous le maillot, rien ne perce.
`dos` : la part du creux des reins qu'on comble (le dos seul ; les flancs et le devant ne bougent pas). `flanc` : ce que la taille reprend en largeur
(le V vient des épaules, pas d'une taille pincée) ; l'ourlet, posé près du short par `taille.py`, et l'aisselle ne bougent pas.
    python tombe.py <dossier des pièces> [dos=0.55] [flanc=0.008]   (réécrit maillot.npz)"""
import sys, numpy as np
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; DOS, FLANC = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .55), (3, .008))]
d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); n = d['n'].astype(float); t = d['t']
_, soude = np.unique(np.round(v * 1e5), axis=0, return_inverse=True); soude = soude.ravel()
def normales(p):
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); g = np.zeros((soude.max() + 1, 3))
    for k in range(3): np.add.at(g, soude[t[:, k]], f)
    g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-12; return g[soude]
x, y, z = v.T; ax = np.abs(x); torse = 1 - doux(ax, .20, .23)
YS = np.arange(.93, 1.33, .03); milieu = lambda Y: (np.abs(y - Y) < .012) & (ax < .03)
dos = np.array([z[milieu(Y)].min() for Y in YS]); droit = np.interp(YS, [YS[0], YS[-1]], [dos[0], dos[-1]])        # le dos mesuré, et la ligne droite de l'ourlet aux omoplates
g = DOS * np.clip(droit / dos - 1, 0, None)                                                                          # ce qu'il faut rendre au dos, en proportion de sa profondeur
w = v.copy(); w[:, 2] = z * (1 + np.interp(y, YS, g, left=0, right=0) * doux(-z, 0, .03) * torse)
YF = [.95, .98, 1.01, 1.04, 1.07, 1.10, 1.13, 1.16, 1.19, 1.22, 1.25]; KF = [0, .25, .6, .9, 1., 1., .95, .75, .45, .18, 0]; larg = np.array([ax[(np.abs(y - Y) < .012) & (ax < .21)].max() for Y in YF])
w[:, 0] = x * (1 + np.interp(y, YF, FLANC * np.array(KF) / larg, left=0, right=0) * torse)
a, b = normales(v), normales(w); axe = np.cross(a, b); s = np.linalg.norm(axe, axis=1, keepdims=True); c = (a * b).sum(1, keepdims=True); q = axe / (s + 1e-12)   # Rodrigues : la rotation qui mène a sur b
n2 = n * c + np.cross(q, n) * s + q * (q * n).sum(1, keepdims=True) * (1 - c); n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-12
print('tombé : déplacé de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus ;', int((np.linalg.norm(w - v, axis=1) > 2e-4).sum()), 'points ; normales tournées de', np.degrees(np.arcsin(np.clip(s, 0, 1))).max().round(1), '° au plus')
for Y in (.93, .99, 1.05, 1.11, 1.17, 1.23, 1.29): m = milieu(Y); k = (np.abs(y - Y) < .012) & (ax < .21); print(f'  à {Y:.2f} : dos {v[m, 2].min():.3f} → {w[m, 2].min():.3f} ; demi-largeur {np.abs(v[k, 0]).max():.3f} → {np.abs(w[k, 0]).max():.3f}')
d['v'] = w.astype(d['v'].dtype); d['n'] = n2.astype(d['n'].dtype); np.savez(f'{D}/maillot.npz', **d)
