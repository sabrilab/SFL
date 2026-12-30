"""Le maillot pend de la poitrine (30/12, tous les jurys depuis le vingt-quatrième : « moulé sous les pectoraux », « une seconde peau », « un effet corset »).
Mesuré devant, à 9 cm du milieu : 12,1 cm aux pectoraux, 9,4 cm dix centimètres plus bas : le tissu collait dans le creux. Un maillot pend des pectoraux et
se repose sur le ventre et le bord du short. Pour chaque colonne du devant, on tend la corde (l'enveloppe) entre les bosses et on rend `part` du creux ;
sur les flancs, la taille prend `flanc` (le V reste : tout droit, il a perdu, « un sac », trente-cinquième jury).
    python drape.py <dossier des pièces> [part=0.75] [flanc=0.004]   (avant blouse.py ; réécrit maillot.npz)"""
import sys, numpy as np
from scipy.interpolate import RegularGridInterpolator
from scipy.ndimage import gaussian_filter
from blouse import doux, tourner
D = sys.argv[1]; PART, FLANC = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .75), (3, .004))]
d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); n = d['n'].astype(float); t = d['t']
XS, YS = np.arange(-.21, .2101, .01), np.arange(.93, 1.3701, .01); H = np.zeros((len(XS), len(YS)))               # la surface du devant, lue sur les triangles
T = v[t]; T = T[(T[:, :, 2].min(1) > -.02) & (np.abs(T[:, :, 0]).max(1) < .24)]; a, b, c = T[:, 0], T[:, 1], T[:, 2]
e, g = b - a, c - a; det = e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]; ok = np.abs(det) > 1e-10; a, e, g, det = a[ok], e[ok], g[ok], det[ok]
for i, X in enumerate(XS):
    for j, Y in enumerate(YS):
        px, py = X - a[:, 0], Y - a[:, 1]; u, w = (px * g[:, 1] - py * g[:, 0]) / det, (e[:, 0] * py - e[:, 1] * px) / det; m = (u > -.01) & (w > -.01) & (u + w < 1.01)
        H[i, j] = (a[m, 2] + u[m] * e[m, 2] + w[m] * g[m, 2]).max() if m.any() else np.nan
C = np.zeros_like(H)
for i in range(len(XS)):
    k = np.where(~np.isnan(H[i]))[0]
    if len(k) < 8: continue
    q = [k[0]]                                                                                                   # l'enveloppe haute, à la façon d'un fil tendu
    for j in k[1:]:
        while len(q) > 1 and (H[i, q[-1]] - H[i, q[-2]]) * (YS[j] - YS[q[-2]]) <= (H[i, j] - H[i, q[-2]]) * (YS[q[-1]] - YS[q[-2]]): q.pop()
        q.append(j)
    C[i, k] = np.interp(YS[k], YS[q], H[i, q]) - H[i, k]
C = gaussian_filter(C, (1.6, 1.3)); C *= (1 - doux(np.abs(XS), .125, .175))[:, None]; F = RegularGridInterpolator((XS, YS), PART * C, bounds_error=False, fill_value=0.)
def f(p):
    x, y, z = p.T; k = F(np.stack([x, y], 1)) * doux(z, 0., .05); s = FLANC * np.exp(-((y - 1.13) / .075) ** 2) * doux(np.abs(x), .06, .13) * (np.abs(x) < .215)
    return np.stack([x + np.sign(x) * s, y, z + k], 1)
w = f(v); d['n'] = tourner(f, v, n, 1e-3); d['v'] = w; np.savez(f'{D}/maillot.npz', **d)
print('drapé : déplacé de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus ;', int((np.linalg.norm(w - v, axis=1) > 1e-4).sum()), 'points')
for X in (0, .05, .09, .12): print(f'  à {X:.2f} :', ' '.join(f'{(H[i, j] + PART * C[i, j]) * 100:.1f}/{H[i, j] * 100:.1f}' for i in [np.argmin(np.abs(XS - X))] for j in range(2, 44, 4)))
