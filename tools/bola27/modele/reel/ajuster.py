"""Le short et le maillot du jeu, ajustés au vrai corps (29/12, le jury préférait leur tombé à celui du tissu simulé) : la manche suit le bras,
l'ourlet du short passe derrière la cuisse, sans jamais les toucher.
    node cuire.mjs <racine de la version 15ba41a4> tissu.json ; python ajuster.py <tissu.json> <bras.npz> <jambe.npz> <dossier des pièces>"""
import sys, json, numpy as np
R = json.load(open(sys.argv[1])); bras, jambe = np.load(sys.argv[2])['v'], np.load(sys.argv[3])['v']
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); tour = lambda a: (a + np.pi) % (2 * np.pi) - np.pi
def rayon(P, s, a, S, A, ls, la, r):                                     # le rayon du membre (points S le long, A l'angle, r), lu en (s, a) ; le plus grand du voisinage, adouci
    o = np.zeros(len(s))
    for i in range(len(s)): w = np.exp(-((S - s[i]) / ls) ** 2 - (tour(A - a[i]) / la) ** 2); o[i] = (w * r ** 9).sum() / (w * r ** 8).sum()
    return o
def lire(k): q = R[k]; f = lambda n, m: np.array(q[n], float).reshape(-1, m); return f('v', 3), f('n', 3), f('o', 1)[:, 0], np.array(q['t']).reshape(-1, 3), f('j', 4).astype(int), f('w', 4)
def ecrire(k, v, n, o, t, j, w): np.savez(f'{sys.argv[4]}/{k}.npz', v=v, n=n / np.linalg.norm(n, axis=1, keepdims=True), t=t, a=np.round(np.clip(o, 0, 1) * 255), j=j, w=w / w.sum(1, keepdims=True), entier=True); print(k, len(v), 'points', len(t), 'triangles')
# la manche : la doublure (I, le rayon du dedans) suit le bras ; l'épaisseur du bord ne change pas
v, n, o, t, j, w = lire('maillot'); CY, CZ = 1.414, -.036; X = np.abs(v[:, 0]); m = (X > .245) & (v[:, 1] > 1.2); dy, dz = v[m, 1] - CY, v[m, 2] - CZ; r, a = np.hypot(dy, dz), np.arctan2(dy, dz); dedans = (n[m, 1] * dy + n[m, 2] * dz) / r < -.25
q = bras[(bras[:, 0] > .335) & (bras[:, 0] < .42)]; B = rayon(q, np.clip(X[m], .352, .36), a, q[:, 0], np.arctan2(q[:, 1] - CY, q[:, 2] - CZ), .012, .22, np.hypot(q[:, 1] - CY, q[:, 2] - CZ))
I = 1 / rayon(None, X[m], a, X[m], a, .014, .20, 1 / r); c = B + np.clip(I - B, .0035, .0095) + np.minimum(r - I, .0060); k = doux(X[m], .250, .315); r2 = r + (c - r) * k; v[m, 1] = CY + dy * r2 / r; v[m, 2] = CZ + dz * r2 / r; print('manche : écart au bras', (r2 - B)[X[m] > .335].min().round(4)); ecrire('maillot', v, n, o, t, j, w)
# l'ourlet du short
v, n, o, t, j, w = lire('short'); s = np.sign(v[:, 0]); X = np.abs(v[:, 0]); m = (v[:, 1] < .70) & (X > .004); y = v[m, 1]; ax, az = np.interp(y, [.60, .67, .70], [.1190, .1140, .1120]), np.interp(y, [.60, .67, .70], [.0070, .0120, .0135]); dx, dz = X[m] - ax, v[m, 2] - az; r, a = np.hypot(dx, dz), np.arctan2(dx, dz); dedans = (n[m, 0] * s[m] * dx + n[m, 2] * dz) / r < -.25
q = jambe[jambe[:, 1] > .58]; qx, qz = q[:, 0] - np.interp(q[:, 1], [.60, .67, .70], [.1190, .1140, .1120]), q[:, 2] - np.interp(q[:, 1], [.60, .67, .70], [.0070, .0120, .0135]); B = rayon(q, np.clip(y, .59, .665), a, q[:, 1], np.arctan2(qx, qz), .016, .22, np.hypot(qx, qz))
# (29/12, le jury : « un short en cloche ») côté dedans, l'ourlet revient vers la cuisse (11 mm), sur ses quatre derniers centimètres seulement : on ne voit plus son envers en boucle noire sur la cuisse,
# et l'entrejambe reste fermé. Plus près (4,5 mm) et de plus haut (y 0,70), le jury suivant y a lu « un grand V inversé, une jupe fendue »
c = np.where(dedans, np.maximum(r, B + .0045), np.maximum(r, B + .0085)); k = doux(.70 - y, 0, .04); r2 = r + (c - r) * k; r2 = r2 + (np.minimum(r2, B + np.where(dedans, .0110, .0145)) - r2) * doux(.655 - y, 0, .04) * doux(-dx / r, .15, .85); v[m, 0] = s[m] * np.maximum(ax + dx * r2 / r, .0020); v[m, 2] = az + dz * r2 / r; print('short : écart à la cuisse', (r2 - B)[y < .655].min().round(4)); ecrire('short', v, n, o, t, j, w)
