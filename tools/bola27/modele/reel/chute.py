"""L'ourlet du maillot qui tombe (30/12, l'image de Bola : le bas du maillot n'est pas une ligne droite, il descend sur les hanches, remonte devant, et son bord épais
se détache du short). Le bas du maillot, sous le pli de la taille, descend de `cote` sur les deux hanches, un peu plus à droite qu'à gauche, et son dernier centimètre s'écarte
de `bord`, arrondi. La même courbe est dans MAILLOT et SHORT (`chuteB`, joueur-sculpte.js) : la couture de l'ourlet la suit, son ombre tombe sur le short.
    python chute.py <dossier des pièces> [cote=0.014] [biais=0.009] [bord=0.003]   (après pli.py ; réécrit maillot.npz)"""
import sys, numpy as np
from blouse import doux, tourner
D = sys.argv[1]; C, B, L = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .014), (3, .009), (4, .003))]
def chute(x, z): r = np.maximum(np.hypot(x, z + .012), 1e-4); s, c = x / r, (z + .012) / r; return C * s ** 2 - B * (.80 * s + .50 * c)
def f(v):
    x, y, z = v.T; ici = np.abs(x) < .23; k = doux(-y, -.988, -.935) * ici; r = np.maximum(np.hypot(x, z + .012), 1e-4); e = L * np.exp(-((y - .9150) / .0070) ** 2) * ici
    return np.stack([x + e * x / r, y - chute(x, z) * k, z + e * (z + .012) / r], 1)
if __name__ == '__main__':
    d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); n = d['n'].astype(float); w = f(v); q = tourner(f, v, n, 4e-4)
    # le short ne perce plus dans le dos : l'ourlet reste à 9 mm de lui (dedans : 6 mm), en douceur le long du tour
    s = np.load(f'{D}/short.npz')['v'].astype(float); tour = lambda p: np.arctan2(p[:, 0], p[:, 2] + .012); ray = lambda p: np.hypot(p[:, 0], p[:, 2] + .012); A = np.linspace(-np.pi, np.pi, 73)[:-1]; s = s[(s[:, 1] > .870) & (s[:, 1] < .945)]
    S = np.array([ray(s[np.abs((tour(s) - a + np.pi) % (2 * np.pi) - np.pi) < .12]).max() for a in A]); S = np.array([np.mean([S[(i + k) % 72] for k in range(-2, 3)]) for i in range(72)])
    env = (q * np.stack([w[:, 0], 0 * w[:, 0], w[:, 2] + .012], 1)).sum(1) < 0; r = ray(w); cible = np.interp(tour(w), np.append(A, np.pi), np.append(S, S[0])) + np.where(env, .006, .009); k = doux(-w[:, 1], -.960, -.925) * (np.abs(w[:, 0]) < .23); m = 1 + np.maximum(cible - r, 0) * k / np.maximum(r, 1e-4); w[:, 0] *= m; w[:, 2] = (w[:, 2] + .012) * m - .012; print('écarté du short de %.1f mm au plus' % (1e3 * (np.maximum(cible - r, 0) * k).max()))
    d['v'] = w.astype(d['v'].dtype); d['n'] = q.astype(d['n'].dtype); np.savez(f'{D}/maillot.npz', **d)
    b = np.abs(w[:, 0]) < .22; print('chute : %.1f mm au plus, bas du maillot de %.4f à %.4f' % (1e3 * np.linalg.norm(w - v, axis=1).max(), w[b, 1].min(), .91 - chute(np.array([0.]), np.array([.13]))[0]))
