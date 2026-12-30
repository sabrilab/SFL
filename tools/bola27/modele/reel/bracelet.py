"""Le bracelet éponge au bord net (30/12, l'image de Bola, le poignet du joueur en noir) : son bord tombait en dents de scie, d'un point du bras à l'autre.
Des rangs de points neufs à ses deux bords, sur le bras gauche seul : il se lève d'un coup, tout autour, et sa lèvre s'arrondit (`joueur-sculpte.js`, uPoignet).
    python bracelet.py <dossier des pièces>   (réécrit bras.npz)"""
import sys, re, os, numpy as np
D = sys.argv[1]; ici = os.path.dirname(os.path.abspath(__file__)); src = open(f'{ici}/manchon.py').read(); i = src.index('def couper'); j = src.index('d = dict(np.load')
espace = {'np': np}; exec(src[i:j], espace); couper = espace['couper']     # (la même coupe que les rangs de la manche)
d = dict(np.load(f'{D}/bras.npz')); n0 = len(d['v'])
for t in (-1.03, -.95, -.85, .85, .95, 1.03):
    # la main et le bras droit ne se coupent pas : leurs triangles attendent à côté
    v, tr = d['v'], d['t']; m = ((v[tr, 0] < 0) & (v[tr, 1] > 1.2)).all(1); reste = tr[~m]; d['t'] = tr[m]; couper(d, .6440 + .0255 * t); d['t'] = np.concatenate([d['t'], reste.astype(d['t'].dtype)])
n = d['n'].astype(float); d['n'] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); np.savez(f'{D}/bras.npz', **d); print('bracelet :', n0, '->', len(d['v']), 'points')
