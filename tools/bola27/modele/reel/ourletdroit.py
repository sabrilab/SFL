"""L'ourlet du short dans la ligne de la jambe (30/12, l'image de Bola) : le bord replié débordait de 6 à 8 mm, surtout derrière et au dedans ; de face, un petit crochet au coin de la jambe.
Ce qui dépasse de la ligne de la jambe, lue au-dessus de l'ourlet et prolongée, rentre des deux tiers ; l'ourlet garde son épaisseur, son bas s'arrondit.
Le dedans de la jambe tombe droit, de l'entrejambe à l'ourlet : il gonflait de 12 mm à mi-hauteur, et les deux jambes du short se touchaient presque.
    python ourletdroit.py <dossier des pièces> [part gardée=.3] [dedans droit=1]   (réécrit short.npz)"""
import sys, numpy as np
D = sys.argv[1]; G, DE = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .3), (3, 1.))]
d = dict(np.load(f'{D}/short.npz')); V0 = d['v'].astype(float); V = V0.copy(); T = d['t'].astype(int); s = np.where(V[:, 0] < 0, -1, 1); X = np.abs(V[:, 0]).copy(); Y, Z = V[:, 1], V[:, 2]
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
gy = np.arange(.60, .801, .01); xi = np.array([X[(np.abs(Y - q) < .012)].min() for q in gy]); xi = np.convolve(np.pad(xi, 2, 'edge'), np.ones(5) / 5, 'valid'); xl = .002 + (.792 - gy) * .205; mv = np.maximum(xl - xi, 0) * doux(gy, .80, .77) * doux(gy, .600, .630)
xy = np.interp(Y, gy, xi); w = np.clip((.108 - X) / (.108 - xy), 0, 1) ** 1.3 * (Y < .80); X = X + DE * np.interp(Y, gy, mv) * w; print('dedans : rentre de', (1e3 * mv[::2]).round(1), 'mm')
cx, cz = .108, .005; a = np.arctan2(Z - cz, X - cx); r = np.hypot(Z - cz, X - cx)
base = lambda a, K: np.concatenate([[np.ones_like(a)], [f(k * a) for k in range(1, K + 1) for f in (np.cos, np.sin)]]).T
def ligne(y0, y1, K=5):                                                   # le tour du dehors de la jambe entre deux hauteurs
    m = (Y > y0) & (Y < y1); A = base(a[m], K); q = np.linalg.solve(A.T @ A + 1e-4 * np.eye(2 * K + 1), A.T @ r[m]); return q
h1, h2 = ligne(.632, .656), ligne(.665, .700); A = base(a, 5); r1, r2 = A @ h1, A @ h2; pente = np.clip((r1 - r2) / .0385, -.25, .25); att = r1 + pente * (.644 - Y)
ex = r - att; k = doux(Y, .634, .622); rn = r - k * np.maximum(ex - .0008, 0) * (1 - G); V[:, 0] = s * (cx + (X - cx) * rn / np.maximum(r, 1e-6)); V[:, 2] = cz + (Z - cz) * rn / np.maximum(r, 1e-6)
def nor(V):
    _, w = np.unique(np.round(V0 * 1e5).astype(int), axis=0, return_inverse=True); w = w.ravel(); F = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); n = np.zeros((w.max() + 1, 3)); [np.add.at(n, w[T[:, i]], F) for i in range(3)]; n = n[w]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
b = np.linalg.norm(V - V0, axis=1) > 5e-5; n = d['n'].astype(float) + (nor(V) - nor(V0)); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); d['n'] = np.where(b[:, None], n, d['n']); d['v'] = V
np.savez(f'{D}/short.npz', **d); print('ourlet : débord avant %.1f mm au plus, après %.1f ; %d points, %.1f mm au plus' % (1e3 * ex[Y < .62].max(), 1e3 * (rn - att)[Y < .62].max(), b.sum(), 1e3 * np.linalg.norm(V - V0, axis=1).max()))
