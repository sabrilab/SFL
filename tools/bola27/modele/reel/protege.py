"""Le protège-tibia en vraie plaque sous la chaussette (30/12, l'image de Bola : une plaque aux coins ronds, dont l'épaisseur se voit sur le contour).
La même forme que l'ombre du shader `BAS` (joueur-sculpte.js) : même axe, mêmes bords, mêmes coins. Sur chaque anneau de la chaussette, les deux points qui
encadrent un bord glissent de part et d'autre de lui : le biseau suit le maillage, sans escalier (jury 98 : « une arête torsadée, une corde sous le tissu »).
    python protege.py <dossier des pièces> <épaisseur en m> [demi-largeur du biseau en m]"""
import sys, numpy as np
D, E = sys.argv[1], float(sys.argv[2]); L = float(sys.argv[3]) if len(sys.argv) > 3 else 0.003
S = dict(np.load(f'{D}/bas.npz')); v, n = S['v'], S['n']
doux = lambda a, b, q: (lambda t: t * t * (3 - 2 * t))(np.clip((q - a) / (b - a), 0, 1))
HAUT = 0.3775 # (yC ; le même nombre dans le shader)
def lire(v):
    x, y, z = v.T; yC = y + 0.018 * doux(0.240, 0.377, y); t = y - 0.170; ox, oz = 0.1430 - 0.0607 * t, 0.294 * t * t - 0.035
    a0 = np.arctan2(np.abs(x) - ox, z - oz); b = np.stack([(np.abs(a0 + 0.12) - 0.86) * 0.052, np.maximum(0.193 - y, yC - HAUT + 0.012 * a0 * a0)], 1) + 0.012
    axe = np.stack([(np.abs(x) - ox) * np.sign(x), 0 * x, z - oz], 1); axe /= np.linalg.norm(axe, axis=1, keepdims=True)
    return yC, a0, np.hypot(*np.maximum(b, 0).T) + np.minimum(b.max(1), 0) - 0.0135, axe
# 1. l'anneau juste sous le haut de la plaque et celui juste au-dessus encadrent son bord
yC, a0, sd, axe = lire(v); H = np.unique(np.round(v[(v[:, 1] > 0.19) & (v[:, 1] < 0.368), 1], 3)); H = [h for i, h in enumerate(H) if i == 0 or h - H[i - 1] > 0.003]; print('anneaux', [float(h) for h in H])
R = {h: np.abs(v[:, 1] - h) < 0.0015 for h in H}; bord = HAUT - 0.0015; h0, h1 = H[-2], H[-1]
for h, c in ((h0, -L), (h1, L)):
    k = R[h]; devant = doux(1.25, 0.80, np.abs(a0[k] + 0.12)); cible = bord - 0.012 * np.minimum(np.abs(a0[k]), 0.9) ** 2 + c; y = v[k, 1].copy()
    for _ in range(12): y += cible - (y + 0.018 * doux(0.240, 0.377, y))
    dy = (y - v[k, 1]) * devant; pente = np.gradient(np.interp(np.linspace(0.30, 0.37, 71), *[np.array(q) for q in zip(*sorted((float(g), float(np.hypot(np.abs(v[np.abs(v[:, 1] - g) < 0.0015, 0]) - 0.1430, v[np.abs(v[:, 1] - g) < 0.0015, 2]).mean())) for g in H))]), 0.001)
    v[k, 1] += dy; v[k] += axe[k] * (dy * np.interp(h, np.linspace(0.30, 0.37, 71), pente))[:, None]
# 2. les bords droits : sur chaque anneau, un point dedans, un point dehors
yC, a0, sd, axe = lire(v); B = 0.86 + 0.0015 / 0.052; d = L / 0.052
for cote in (1, -1):
    for h in H:
        k = np.where(R[h] & (v[:, 0] * cote > 0) & (np.abs(a0) < 2.2))[0]
        u, inv = np.unique(np.round(a0[k], 4), return_inverse=True); P = np.stack([v[k[inv == i][0]] for i in range(len(u))]); w = u.copy()
        for s in (1, -1):
            e = -0.12 + s * B; i = np.searchsorted(u, e) # u[i-1] < e <= u[i]
            if 0 < i < len(u): w[i - 1], w[i] = e - d, e + d
        for i in np.where(np.abs(w - u) > 1e-6)[0]: v[k[inv == i]] = [np.interp(w[i], u, P[:, c]) for c in range(3)]
# 3. l'épaisseur
yC, a0, sd, axe = lire(v); pl = doux(L * 1.05, -L * 1.05, sd) * doux(0.205, 0.300, v[:, 1]); v += axe * (E * pl)[:, None]
# les normales : celles de la jambe, lissées ; le bord net est dessiné au pixel par le shader (recalculées, elles montraient des stries en biais, triangle par triangle)
zone = np.where((v[:, 1] > 0.17) & (yC < 0.3935) & (np.abs(a0) < 2.4))[0]; n0 = n.copy()
for i in zone:
    q = zone[(np.abs(v[zone] - v[i]).max(1) < 0.036) & (np.sum(n0[zone] * n0[i], 1) > 0.2)]; w = np.exp(-(((v[q] - v[i]) / np.array([0.012, 0.018, 0.012])) ** 2).sum(1)); m = (w[:, None] * n0[q]).sum(0); n[i] = m / np.linalg.norm(m)
S['v'], S['n'] = v, n; np.savez(f'{D}/bas.npz', **S); print('protège-tibia :', int((pl > 0.01).sum()), 'points,', round(E * 1000, 1), 'mm')
