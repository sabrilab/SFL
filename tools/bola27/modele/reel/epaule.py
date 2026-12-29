"""L'épaule du maillot (29/12, dix-huit jurys face à l'image de Bola : « carrure frêle, épaules étroites et tombantes », « manche en cloche »). Mesuré : entre
l'emmanchure et le bout de la manche, le dessus de la manche se creusait (à 4,4 cm de l'axe du bras à mi-épaule, 6 cm au bout) : pas de deltoïde, un cône qui
s'évase. Bras le long du corps, ce dessus devient le dehors de l'épaule : la carrure en perdait près de 2 cm de chaque côté et la manche partait en aile.
Sous la manche il n'y a pas de peau (le bras commence à 29 cm) : c'est le maillot seul qui fait l'épaule. On lui rend son deltoïde : le dessus monte de
`delto` au plus à mi-épaule (un tiers de cela devant et derrière), rien au bout de la manche (son jeu autour du bras ne change pas), rien au col.
Les os, le bras et sa grosseur ne bougent pas : on avait grossi les membres deux fois, perdu deux fois (« boudin »).
Et le torse (dix-neuvième jury, une fois la tête à sa taille : « torse en tube, sans V ») : de face, les flancs descendaient presque droit de l'aisselle à
l'ourlet. Ils s'écartent sous l'aisselle (le grand dorsal, `vee` au plus) et rentrent à la taille (les trois quarts de `vee`) ; l'ourlet, lui, reste où
`taille.py` l'a posé, près du short. Le milieu du torse ne bouge pas (écussons, col).
Et le bras (trois juges sur six : « l'avant-bras plus épais que le haut du bras ») : s'il y a un bras.npz dans le dossier, le biceps prend `bras` (5 %) juste
sous la manche, l'avant-bras en rend autant à son plus large ; chaque tranche autour de son milieu, le coude, le poignet et le bout de la manche ne bougent pas.
    python epaule.py <dossier des pièces> [delto=0.019] [vee=0.012] [taille=0.005] [bras=0.05]   (réécrit maillot, et bras s'il est là)"""
import sys, os, numpy as np
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; DELTO = float(sys.argv[2]) if len(sys.argv) > 2 else .019; VEE, TAILLE, BRAS = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((3, .012), (4, .005), (5, .05))]; YC, ZC = 1.414, -.036      # l'axe du bras
d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); n = d['n'].astype(float); t = d['t']
_, soude = np.unique(np.round(v * 1e5), axis=0, return_inverse=True); soude = soude.ravel()
def normales(p):
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); g = np.zeros((soude.max() + 1, 3))
    for k in range(3): np.add.at(g, soude[t[:, k]], f)
    g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-12; return g[soude]
x, y, z = v.T; ax = np.abs(x)
XS = [.150, .165, .180, .200, .220, .240, .260, .280, .300, .320, .340, .355]; KS = [0, .05, .16, .58, .90, 1., .95, .63, .42, .12, .04, 0]   # ce qui manquait au dessus de la manche pour qu'il soit bombé
ry, rz = y - YC, z - ZC; r = np.hypot(ry, rz) + 1e-9; u = ry / r                                                   # 1 dessus, 0 devant et derrière, −1 dessous
k = DELTO * np.interp(ax, XS, KS, left=0, right=0) * doux(u, -.5, .85) * doux(y, 1.30, 1.36)
w = v.copy(); w[:, 1] += k * ry / r; w[:, 2] += k * rz / r
YS = [.95, .98, 1.01, 1.04, 1.07, 1.10, 1.13, 1.16, 1.19, 1.22, 1.25, 1.28, 1.31, 1.34, 1.37]; DX = np.array([0, -.16, -.5, -.83, -1., -1., -.83, -.33, .25, .75, 1., 1., .75, .38, 0]); DX = np.where(DX > 0, DX * VEE, DX * TAILLE)
torse = (1 - doux(ax, .20, .23)) * doux(ax, .05, .12); w[:, 0] += np.sign(x) * np.interp(y, YS, DX, left=0, right=0) * torse
a, b = normales(v), normales(w); axe = np.cross(a, b); s = np.linalg.norm(axe, axis=1, keepdims=True); c = (a * b).sum(1, keepdims=True); q = axe / (s + 1e-12)   # Rodrigues : la rotation qui mène a sur b
n2 = n * c + np.cross(q, n) * s + q * (q * n).sum(1, keepdims=True) * (1 - c); n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-12
print('épaule : dessus monté de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus ;', int((np.linalg.norm(w - v, axis=1) > 2e-4).sum()), 'points ; normales tournées de', np.degrees(np.arcsin(np.clip(s, 0, 1))).max().round(1), '° au plus')
for X in (.20, .24, .28, .32, .36): m = np.abs(ax - X) < .008; m &= y > 1.30; print(f'  à {X:.2f} : dessus {v[m, 1].max():.3f} → {w[m, 1].max():.3f}')
for Y in (1.01, 1.10, 1.19, 1.28): m = (np.abs(y - Y) < .012) & (np.abs(z + .005) < .03) & (ax < .26); print(f'  flanc à {Y:.2f} : {np.abs(v[m, 0]).max():.3f} → {np.abs(w[m, 0]).max():.3f}')
d['v'] = w.astype(d['v'].dtype); d['n'] = n2.astype(d['n'].dtype); np.savez(f'{D}/maillot.npz', **d)

if BRAS and os.path.exists(f'{D}/bras.npz'):
    d = dict(np.load(f'{D}/bras.npz')); v = d['v'].astype(float); n = d['n'].astype(float); t = d['t']; _, soude = np.unique(np.round(v * 1e5), axis=0, return_inverse=True); soude = soude.ravel()
    x, y, z = v.T; XT = np.arange(.34, .68, .02); C = np.array([[(q[m].max() + q[m].min()) / 2 for q in (y, z)] for m in (np.abs(x - X) < .008 for X in XT)])   # le milieu de chaque tranche
    f = 1 + BRAS * (np.exp(-((x - .406) / .022) ** 2) - np.exp(-((x - .545) / .045) ** 2)); yc, zc = np.interp(x, XT, C[:, 0]), np.interp(x, XT, C[:, 1])
    w = v.copy(); w[:, 1] = yc + (y - yc) * f; w[:, 2] = zc + (z - zc) * f
    a, b = normales(v), normales(w); axe = np.cross(a, b); s = np.linalg.norm(axe, axis=1, keepdims=True); c = (a * b).sum(1, keepdims=True); q = axe / (s + 1e-12)
    n2 = n * c + np.cross(q, n) * s + q * (q * n).sum(1, keepdims=True) * (1 - c); n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-12
    print('bras : déplacé de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus ; au bout de la manche (0,368) :', (np.linalg.norm(w - v, axis=1)[np.abs(x - .368) < .006].max() * 1000).round(1), 'mm')
    d['v'] = w.astype(d['v'].dtype); d['n'] = n2.astype(d['n'].dtype); np.savez(f'{D}/bras.npz', **d)
