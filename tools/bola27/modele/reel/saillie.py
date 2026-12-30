"""Les os sous la peau (30/12, l'image de Bola et tous les jurys : « des bras en tubes, coude et poignet sans os », « genoux sans rotule »). Les bras et les
jambes du vrai corps, réduits à quelques milliers de points, avaient perdu ce que l'os fait sous la peau : on le redessine en relief, sans grossir le membre.
Le bras (au repos il est à l'horizontale, la paume vers le bas ; le coude plie vers l'avant) : la pointe du coude et ses deux fossettes, l'os du dedans, le long
supinateur qui part au-dessus du coude, l'arête du cubitus, le poignet qui se creuse puis sa tête d'os. Le genou : la rotule, le tendon, la bosse du tibia, les deux vastes.
    python saillie.py <dossier des pièces> [bras=1] [genou=1]   (réécrit bras.npz et jambe.npz, s'ils sont là)"""
import sys, os, numpy as np
from blouse import doux
D = sys.argv[1]; FB, FG = [float(sys.argv[i]) if len(sys.argv) > i else 1. for i in (2, 3)]
def normales(V, T, v0):                                                  # les points posés au même endroit (la couture) partagent leur lumière
    c = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); _, k = np.unique(np.round(v0, 5), axis=0, return_inverse=True); k = k.ravel(); N = np.zeros((k.max() + 1, 3))
    for i in range(3): np.add.at(N, k[T[:, i]], c)
    N = N[k]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def poser(nom, relief, bords):
    if not os.path.exists(f'{D}/{nom}.npz'): return
    d = dict(np.load(f'{D}/{nom}.npz')); v = d['v'].astype(float); n = d['n'].astype(float); h = relief(v, n); w = v + n * h[:, None]
    q = n + (normales(w, d['t'], v) - normales(v, d['t'], v)) * bords(v)[:, None]; q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-12)
    print(nom, ': relief de', (h.min() * 1000).round(1), 'à', (h.max() * 1000).round(1), 'mm ; normales tournées de', np.degrees(np.arccos(np.clip((q * n).sum(1), -1, 1))).max().round(1), '° au plus')
    d['v'] = w.astype(d['v'].dtype); d['n'] = q.astype(d['n'].dtype); np.savez(f'{D}/{nom}.npz', **d)
def bras(v, n):
    x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; XT = np.arange(.38, .72, .02); C = np.array([[(q[m].max() + q[m].min()) / 2 for q in (y, z)] for m in (np.abs(x - X) < .010 for X in XT)])
    a = np.degrees(np.arctan2(y - np.interp(x, XT, C[:, 0]), z - np.interp(x, XT, C[:, 1])))                                               # 0 devant, 90 dessus, 180 derrière, -90 dessous
    g = lambda X, A, sx, sa: np.exp(-((x - X) / sx) ** 2 - ((((a - A + 180) % 360) - 180) / sa) ** 2)
    h = (.0034 * g(.499, 180, .019, 36) - .0022 * (g(.506, 126, .017, 23) + g(.506, -126, .017, 23))                                       # la pointe du coude, ses deux fossettes
         + .0030 * g(.487, -100, .012, 22) - .0020 * g(.462, 180, .020, 40)                                                                 # l'os du dedans, le tendon du triceps au-dessus
         + .0036 * g(.522, 62, .034, 34) - .0022 * g(.500, 8, .013, 34) + .0024 * g(.548, -40, .030, 34)                                    # le long supinateur, le pli du coude, les fléchisseurs
         + .0016 * np.exp(-((((a - 200 + 180) % 360) - 180) / 16) ** 2) * doux(x, .52, .55) * (1 - doux(x, .62, .66))                       # l'arête du cubitus
         - .0018 * np.exp(-((x - .650) / .016) ** 2) + .0030 * g(.672, 150, .012, 30) + .0018 * g(.676, 30, .010, 30)                       # le poignet se creuse, puis ses deux têtes d'os
         + .0012 * (g(.655, -78, .020, 9) + g(.655, -108, .020, 9)))                                                                       # les deux tendons, du côté de la paume
    return FB * h * doux(x, .385, .430) * (1 - doux(x, .690, .705))
def jambe(v, n):
    x, y, z = v.T; X0 = .114; g = lambda x0, y0, sx, sy: np.exp(-((x - x0) / sx) ** 2 - ((y - y0) / sy) ** 2)
    h = (.0050 * g(X0, .556, .021, .024) + .0020 * np.exp(-((x - X0 - .002) / .010) ** 2) * doux(y, .488, .508) * (1 - doux(y, .528, .545))  # la rotule, son tendon
         - .0026 * (g(X0 + .025, .522, .011, .014) + g(X0 - .023, .522, .011, .014)) + .0022 * g(X0 + .006, .487, .012, .012)                 # ses deux fossettes, la bosse du tibia
         + .0040 * g(X0 - .030, .598, .020, .028) + .0024 * g(X0 + .034, .625, .020, .034) - .0016 * g(X0, .590, .013, .011))                 # les deux vastes, le plat du tendon entre eux
    return FG * h * doux(n[:, 2], .15, .65) * doux(y, .462, .480)
poser('bras', bras, lambda v: doux(np.abs(v[:, 0]), .375, .400) * (1 - doux(np.abs(v[:, 0]), .700, .715)))
poser('jambe', jambe, lambda v: doux(v[:, 1], .448, .470) * (1 - doux(v[:, 1], .640, .668)))
