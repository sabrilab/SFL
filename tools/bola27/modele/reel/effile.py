"""Les doigts s'affinent vers le bout et leurs jointures se lisent (30/12, trois jurys de suite : « doigts boudinés, phalanges à peine marquées ») : le tour
du doigt se resserre entre deux jointures et vers l'ongle ; la jointure garde sa largeur. Aucune longueur ne change, les os ne bougent pas.
    python effile.py <dossier des pièces> <os.json> [entre=0.08] [bout=0.20] [pouce=1.0]   (après main.py, bracelet.py ; réécrit bras sur place)"""
import sys, json, numpy as np
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D, OS = sys.argv[1], json.load(open(sys.argv[2])); ENTRE, BOUT, POUCE = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((3, .08), (4, .20), (5, 1.))]
d = dict(np.load(f'{D}/bras.npz')); v = d['v'].astype(float); n = d['n'].astype(float); J = d['j']; W = d['w'].astype(float); W /= W.sum(1, keepdims=True); P = {o[1].split('mixamorig')[-1].lstrip('0123456789:_'): (o[0], np.array(o[3:6], float)) for o in OS}; dv = np.zeros_like(v); k0 = np.ones(len(v))
for cote in ('Left', 'Right'):
    for doigt in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
        os_ = [P[f'{cote}Hand{doigt}{i}'] for i in range(1, 5) if f'{cote}Hand{doigt}{i}' in P]; pts = np.array([q[1] for q in os_])
        if len(pts) < 3: print('os manquants', cote, doigt); continue
        w = sum((W * (J == q[0])).sum(1) for q in os_); m = np.where(w > .02)[0]
        if not len(m): continue
        L = np.linalg.norm(np.diff(pts, axis=0), axis=1); cum = np.r_[0, np.cumsum(L)]; best = np.full(len(m), 9.); s = np.zeros(len(m)); pied = np.zeros((len(m), 3))
        for i in range(len(L)):
            u = (pts[i + 1] - pts[i]) / L[i]; t = (v[m] - pts[i]) @ u; t = np.clip(t, 0 if i else -.5 * L[0], L[i] if i < len(L) - 1 else L[i] * 1.6); q = pts[i] + t[:, None] * u; e = np.linalg.norm(v[m] - q, axis=1); ou = e < best; best[ou] = e[ou]; s[ou] = (cum[i] + t)[ou]; pied[ou] = q[ou]
        fin = max(cum[-1], s.max()); creux = np.zeros(len(m))
        for i in range(len(L)):                                          # entre deux jointures : un creux doux, nul sur la jointure
            c = np.clip((s - cum[i]) / L[i], 0, 1); creux = np.maximum(creux, np.where((s >= cum[i]) & (s <= cum[i + 1]), np.sin(np.pi * c) ** 2, 0))
        g = -(ENTRE * creux * doux(s, 0, .35 * L[0]) + BOUT * doux(s, cum[-2] * .75, fin)) * np.clip(w[m], 0, 1) * (POUCE if doigt == 'Thumb' else 1)
        dv[m] += (v[m] - pied) * g[:, None]
d['v'] = (v + dv).astype(d['v'].dtype); e = np.linalg.norm(dv, axis=1); print('doigts : déplacés de', (e.max() * 1000).round(1), 'mm au plus ;', int((e > 2e-4).sum()), 'points'); np.savez(f'{D}/bras.npz', **d)
