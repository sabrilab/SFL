"""La manche tombe en tube autour du bras (30/12, l'image de Bola, le joueur en noir et le joueur en blanc) : son bord suit le bras à un doigt, presque droit.
La nôtre s'ouvrait en cône (41 % plus large au bord qu'à mi-hauteur, 15 % sur l'image) et son tour avait une douzaine de pans (« un cône raide, polygonal »).
On ramène le tour, du milieu de la manche au bord, sur une courbe lisse : le rayon du bras, lissé, plus un jeu. L'ourlet replié garde son épaisseur.
    python manchon.py <dossier des pièces> [jeu dessus=0.008] [jeu dessous=0.013] [debut=0.295] [plein=0.350]      (après contours.py ; lit bras.npz, réécrit maillot.npz)"""
import sys, numpy as np
D = sys.argv[1]; HAUT, BAS, X0, X1 = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .008), (3, .013), (4, .295), (5, .350))]
CY, CZ = 1.414, -.036; RANGS = (.359, .347, .338); doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def couper(d, x0):                                                       # un rang de points neufs à |X| = x0 : les bandes suivent un vrai bord, pas une diagonale
    X = np.abs(d['v'][:, 0]); s = X - x0; s[np.abs(s) < .0009] = 0; t = d['t'].astype(int); neufs = {}; P = {k: [] for k in 'vnajw'}; N = len(X); T = []
    def milieu(i, j):
        c = (min(i, j), max(i, j))
        if c not in neufs:
            i, j = c; u = s[i] / (s[i] - s[j]); neufs[c] = N + len(neufs)
            for k in 'vna': P[k].append(d[k][i] * (1 - u) + d[k][j] * u)
            q = {}
            for m, f in ((i, 1 - u), (j, u)):
                for a, b in zip(d['j'][m], d['w'][m]): q[int(a)] = q.get(int(a), 0) + float(b) * f
            q = sorted(q.items(), key=lambda e: -e[1])[:4]; q += [(0, 0.)] * (4 - len(q)); z = sum(e[1] for e in q); P['j'].append([e[0] for e in q]); P['w'].append([e[1] / z for e in q])
        return neufs[c]
    for f in t:
        g = np.sign(s[f])
        if g.max() <= 0 or g.min() >= 0: T.append(f); continue
        if (g == 0).any(): k = int(np.argmin(np.abs(g))); a, b, c = np.roll(f, -k); m = milieu(b, c); T += [(a, b, m), (a, m, c)]; continue
        k = int(np.argmax(g != np.sign(g.sum()))); a, b, c = np.roll(f, -k); m, o = milieu(a, b), milieu(a, c); T += [(a, m, o), (m, b, c), (m, c, o)]
    for k in P:
        if P[k]: d[k] = np.concatenate([d[k], np.array(P[k]).astype(d[k].dtype)])
    d['t'] = np.array(T).astype(d['t'].dtype)
d = dict(np.load(f'{D}/maillot.npz')); n0 = len(d['v'])
for q in RANGS: couper(d, q)
print('rangs :', n0, '->', len(d['v']), 'points,', len(d['t']), 'triangles'); v, n, t = d['v'].astype(float), d['n'].astype(float), d['t']; b = np.load(f'{D}/bras.npz')['v']; b = b[b[:, 1] > 1.2]
base = lambda a, K: np.concatenate([[np.ones_like(a)], [f(k * a) for k in range(1, K + 1) for f in (np.cos, np.sin)]]).T
def tour(P, x, h, K, garde=None):                                        # le rayon moyen du tour à l'abscisse x, en série de Fourier
    X = np.abs(P[:, 0]); w = np.exp(-((X - x) / h) ** 2); m = w > .02; a = np.arctan2(P[m, 1] - CY, P[m, 2] - CZ); r = np.hypot(P[m, 1] - CY, P[m, 2] - CZ); A = base(a, K) * w[m, None]; return np.linalg.solve(A.T @ A + 1e-6 * np.eye(2 * K + 1), A.T @ (r * w[m]))
XS = np.linspace(.29, .375, 18); BR = np.array([tour(b, max(x, .305), .006, 3) for x in XS])
X = np.abs(v[:, 0]); a = np.arctan2(v[:, 1] - CY, v[:, 2] - CZ); r = np.hypot(v[:, 1] - CY, v[:, 2] - CZ); nr = ((v[:, 1] - CY) * n[:, 1] + (v[:, 2] - CZ) * n[:, 2]) / np.maximum(r, 1e-6)
ma = X > X0 - .02; dehors = ma & (nr > -.15) & (X < .3745)
MA = np.array([tour(v[dehors], x, .010, 4) for x in XS])                  # le tour de la manche d'aujourd'hui, lissé
lire = lambda C, x, a, K: (np.stack([np.interp(x, XS, C[:, k]) for k in range(C.shape[1])], 1) * base(a, K)).sum(1)
rb, rm = lire(BR, X, a, 3), lire(MA, X, a, 4); jeu = HAUT + (BAS - HAUT) * (.5 - .5 * np.sin(a)); but = rb + jeu; k = doux(X, X0, X1)
ecart = np.where(nr > .15, np.clip(r - rm, -.0030, 0) * doux(X, .3655, .3700), np.where(nr < -.15, -.0030, np.clip(r - rm, -.0030, 0)))                                   # (dehors : sur la courbe ; l'ourlet replié et l'envers gardent leur retrait)
r2 = np.where(ma, rm * (1 - k) + but * k + ecart, r); r2 = np.where(ma, r + (r2 - r) * doux(X, X0 - .02, X0 + .012), r)
w = v.copy(); w[:, 1] = CY + (v[:, 1] - CY) * r2 / np.maximum(r, 1e-6); w[:, 2] = CZ + (v[:, 2] - CZ) * r2 / np.maximum(r, 1e-6)
print('jeu mesuré au bord, avant : %.1f à %.1f mm ; après : %.1f à %.1f mm ; déplacement au plus %.1f mm' % (*[f(q[dehors & (X > .355)]) * 1000 for q in (r - rb, r2 - rb) for f in (np.min, np.max)], np.abs(r2 - r)[ma].max() * 1000))
# les normales suivent, recalculées sur la manche (les points au même endroit et du même côté se partagent)
F = np.cross(w[t[:, 1]] - w[t[:, 0]], w[t[:, 2]] - w[t[:, 0]]); _, ou = np.unique(np.round(v * 1e5).astype(int), axis=0, return_inverse=True); ou = ou.ravel(); G = [[] for _ in range(ou.max() + 1)]
for i in np.where(ma)[0]: G[ou[i]].append(i)
acc = np.zeros_like(w)
for f, tr in zip(F, t):
    for i in tr:
        for q in G[ou[i]]:
            if f @ n[q] > .2 * np.linalg.norm(f): acc[q] += f
ok = ma & (np.linalg.norm(acc, axis=1) > 1e-12); g = acc[ok] / np.linalg.norm(acc[ok], axis=1, keepdims=True); q = doux(X[ok], X0 - .02, X0 + .01)[:, None]; g = n[ok] * (1 - q) + g * q; n[ok] = g / np.linalg.norm(g, axis=1, keepdims=True)
d['v'], d['n'] = w, n; np.savez(f'{D}/maillot.npz', **d)
