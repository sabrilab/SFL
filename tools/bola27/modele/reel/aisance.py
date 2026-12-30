"""La manche a de l'aisance dessous (30/12, l'image de Bola : le bord de la manche dépasse le bras de 17 % du côté du torse, et suit l'épaule tout droit dehors ;
la nôtre serrait le bras de partout, « manche moulée »). Le dessous de la manche descend de `aise` au bout, un quart de cela devant et derrière, rien dessus :
le dehors de l'épaule ne change pas (évasée de partout, elle faisait une cloche : dix-huitième jury).
Et le pli du coude (`bras`, s'il est là) : dedans, le passage du bras à l'avant-bras s'étale sur `etale` de part et d'autre du coude au lieu de 5 cm : plié, la
peau s'arrondit au lieu de se casser en une ligne.
    python aisance.py <dossier des pièces> [aise=0.016] [etale=0.085]   (réécrit maillot.npz, et bras.npz s'il est là)"""
import sys, os, numpy as np
from blouse import doux, tourner
CY, CZ, COUDE = 1.411, -.035, .4950
def f(v, A):
    x, y, z = v.T; ax = np.abs(x); r = np.maximum(np.hypot(y - CY, z - CZ), 1e-6); u = (CY - y) / r; k = A * doux(ax, .215, .365) * (y > 1.30)
    return np.stack([x, y - k * doux(u, -.25, .75), z + .28 * k * (z - CZ) / r * doux(u, -.6, .2)], 1)
if __name__ == '__main__':
    D = sys.argv[1]; A = float(sys.argv[2]) if len(sys.argv) > 2 else .016; ET = float(sys.argv[3]) if len(sys.argv) > 3 else .085
    d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); w = f(v, A); d['n'] = tourner(lambda q: f(q, A), v, d['n'].astype(float)); d['v'] = w; np.savez(f'{D}/maillot.npz', **d); print('manche : au plus', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm')
    p = f'{D}/bras.npz'
    if ET > 0 and os.path.exists(p):
        d = dict(np.load(p)); v = d['v'].astype(float); J, W = d['j'].astype(int).copy(), d['w'].astype(float).copy(); x = np.abs(v[:, 0]); dedans = doux(v[:, 2], -.045, -.015); n = 0
        for i in np.flatnonzero((x > .38) & (x < .60)):
            paire = {}
            for j, q in zip(J[i], W[i]): paire[j] = paire.get(j, 0) + q
            hauts, bas = ((11, 12) if set(paire) & {11, 12} else (22, 23))
            a, b = paire.get(hauts, 0), paire.get(bas, 0); s = a + b
            if s < .5: continue
            c = float(doux(x[i], COUDE - ET, COUDE + ET)); c = (b / s) * (1 - dedans[i]) + c * dedans[i]; paire[hauts], paire[bas] = s * (1 - c), s * c
            q = sorted(paire.items(), key=lambda e: -e[1])[:J.shape[1]]; J[i] = [e[0] for e in q] + [0] * (J.shape[1] - len(q)); W[i] = [e[1] for e in q] + [0] * (J.shape[1] - len(q)); n += 1
        d['j'], d['w'] = J.astype(d['j'].dtype), W / W.sum(1, keepdims=True); np.savez(p, **d); print('coude :', n, 'points')
