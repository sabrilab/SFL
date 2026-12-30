"""Le haut de la chaussette serre la jambe (30/12, l'image de Bola) : elle s'ouvrait en seau, un centimètre de vide autour du mollet, et l'on voyait son envers gris.
L'élastique rentre de 3 mm, sa lèvre s'épaissit vers la jambe et s'arrondit : plus d'ouverture, un vrai bord de maille.
    python levre.py <dossier des pièces> [rentre=.003] [jeu=.001]      (lit jambe.npz, réécrit bas.npz)"""
import sys, numpy as np
D = sys.argv[1]; RE, JEU = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .003), (3, .001))]
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
d = dict(np.load(f'{D}/bas.npz')); V0 = d['v'].astype(float); V = V0.copy(); N = d['n'].astype(float); T = d['t'].astype(int); A = d['a']; J = np.load(f'{D}/jambe.npz')['v']
haut = V[:, 1].max(); s = np.where(V[:, 0] < 0, -1, 1); X = np.abs(V[:, 0]); Y = V[:, 1].copy(); Z = V[:, 2]; c = [X[Y > haut - .02].mean(), Z[Y > haut - .02].mean()]
an, r = np.arctan2(Z - c[1], X - c[0]), np.hypot(X - c[0], Z - c[1]); base = lambda a, K: np.concatenate([[np.ones_like(a)], [f(k * a) for k in range(1, K + 1) for f in (np.cos, np.sin)]]).T
def tour(P, m, K=5): x = np.abs(P[m, 0]) - c[0]; z = P[m, 2] - c[1]; B = base(np.arctan2(z, x), K); return np.linalg.solve(B.T @ B + 1e-5 * np.eye(2 * K + 1), B.T @ np.hypot(x, z))
jambe = base(an, 5) @ tour(J, np.abs(J[:, 1] - haut) < .010); nr = (N[:, 0] * s * (X - c[0]) + N[:, 2] * (Z - c[1])) / np.maximum(r, 1e-6)
m = Y > haut - .024; envers = m & ((nr < 0) | (A < 250)); dehors = (Y > haut - .034) & ~envers
rd = r - RE * doux(Y, haut - .034, haut - .004); rd = np.maximum(rd, jambe + .0045); bord = base(an, 5) @ tour(V, dehors & (Y > haut - .006)) - RE; bord = np.maximum(bord, jambe + .0045)
rn = np.where(dehors, rd, r); lip = envers & (Y > haut - .006); f = np.clip((A - 215.) / 20., 0, 1)            # (215 : le fond de la lèvre ; 235 : son milieu)
rn = np.where(lip, (jambe + JEU) * (1 - .55 * f) + bord * .55 * f, rn); Y = np.where(lip, haut - .0030 * (1 - f) + .0002 * f, Y); rn = np.where(envers & ~lip, jambe + JEU * .5, rn)
V[:, 0] = s * (c[0] + (X - c[0]) * rn / np.maximum(r, 1e-6)); V[:, 1] = Y; V[:, 2] = c[1] + (Z - c[1]) * rn / np.maximum(r, 1e-6)
_, w = np.unique(np.round(V0 * 1e5).astype(int), axis=0, return_inverse=True); w = w.ravel()
def nor(V): F = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); n = np.zeros((w.max() + 1, 3)); [np.add.at(n, w[T[:, i]], F) for i in range(3)]; n = n[w]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
b = np.linalg.norm(V - V0, axis=1) > 5e-5; n = N + (nor(V) - nor(V0)); rad = np.c_[s * (X - c[0]) / np.maximum(r, 1e-6), np.zeros(len(r)), (Z - c[1]) / np.maximum(r, 1e-6)]
n = np.where(lip[:, None], rad * .92 + np.array([0, .28, 0]), n); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); d['n'] = np.where(b[:, None], n, N); d['v'] = V      # (la lèvre s'éclaire comme le dehors, sinon elle fait un filet gris)
np.savez(f'{D}/bas.npz', **d); print('lèvre : %d points, %d au bord ; vide autour de la jambe %.1f -> %.1f mm' % (b.sum(), lip.sum(), 1e3 * np.median((r - jambe)[dehors & (V0[:, 1] > haut - .006)]), 1e3 * np.median((rn - jambe)[lip & (f < .5)])))
