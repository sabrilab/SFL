"""Le torse sous le maillot (29/12, seize jurys face à l'image de Bola : « torse plat », « le maillot tombe en boîte »). Mesuré : au milieu, le devant du
maillot était plus avancé au ventre (12,8 cm) qu'à la poitrine (10,8 cm) : une tente, et de profil un ventre. Sur l'image, le maillot suit un torse de
sportif : la poitrine devant, le ventre plat dessous. Le devant recule donc sous la poitrine (`ventre`, 2 cm au plus, au milieu ; l'ourlet, lui, bouge à peine et reste devant le
short) et les pectoraux avancent un peu (`pec`). Le maillage du ventre est lâche (un point tous les 2 cm) : des plis n'y tiendraient pas, ils restent peints.
Les normales tournent avec la surface (on garde leur écart d'avant à la normale du maillage).
    python torse.py <dossier des pièces> [ventre=0.020] [pec=0.006]   (réécrit maillot sur place)"""
import sys, numpy as np
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; VENTRE, PEC = [float(sys.argv[i]) if len(sys.argv) > i else d for i, d in ((2, .020), (3, .006))]
d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); n = d['n'].astype(float); t = d['t']
_, soude = np.unique(np.round(v * 1e5), axis=0, return_inverse=True); soude = soude.ravel()
def normales(p):
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); g = np.zeros((soude.max() + 1, 3))
    for k in range(3): np.add.at(g, soude[t[:, k]], f)
    g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-12; return g[soude]
x, y, z = v.T; ax = np.abs(x); devant = doux(z, 0., .05) * (1 - doux(ax, .17, .21))
ys = [.925, .95, .98, 1.01, 1.04, 1.07, 1.10, 1.13, 1.16, 1.19, 1.22]; dz = np.array([.002, .003, .009, .015, .019, .021, .020, .014, .006, .002, 0]) / .021 * VENTRE
w = v.copy(); w[:, 2] -= np.interp(y, ys, dz, left=dz[0], right=0) * (1 - .55 * doux(ax, .04, .14)) * devant
w[:, 2] += PEC * np.exp(-((ax - .085) ** 2 / (2 * .045 ** 2) + (y - 1.325) ** 2 / (2 * .040 ** 2))) * devant * (1 - doux(y, 1.340, 1.390))      # (rien ne bouge au-dessus de 1,39 : le col et le cou sont au fil avatar)
a, b = normales(v), normales(w); ax_ = np.cross(a, b); s = np.linalg.norm(ax_, axis=1, keepdims=True); c = (a * b).sum(1, keepdims=True); k = ax_ / (s + 1e-12)   # Rodrigues : la rotation qui mène a sur b
n2 = n * c + np.cross(k, n) * s + k * (k * n).sum(1, keepdims=True) * (1 - c); n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-12
print('torse : déplacé de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus ;', int((np.linalg.norm(w - v, axis=1) > 2e-4).sum()), 'points ; normales tournées de', np.degrees(np.arcsin(np.clip(s, 0, 1))).max().round(1), '° au plus')
d['v'] = w.astype(d['v'].dtype); d['n'] = n2.astype(d['n'].dtype); np.savez(f'{D}/maillot.npz', **d)
