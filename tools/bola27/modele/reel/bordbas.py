"""Le bord haut de la chaussette : sa lèvre, de 0,6 mm, prenait tout le ciel et le dedans toute l'ombre ; au loin, un pointillé (« en dents de scie »). La lèvre s'éclaire comme l'extérieur.
    python bordbas.py <dossier des pièces> <sortie>"""
import sys, numpy as np
d = dict(np.load(sys.argv[1] + '/bas.npz')); v, n, a = d['v'], d['n'].copy(), d['a'].copy(); h = v[:, 1].max()
s = np.sign(v[:, 0]); e = np.stack([v[:, 0] - s * .137, np.zeros(len(v)), v[:, 2] + .02], 1); e /= np.linalg.norm(e, axis=1, keepdims=True); rad = (n * e).sum(1)
levre = (v[:, 1] > h - .0012) & (n[:, 1] > .5); dedans = (v[:, 1] > h - .006) & (rad < 0)
n[levre] = e[levre] + [0, .10, 0]; n[dedans] = e[dedans] + [0, .10, 0]; n /= np.linalg.norm(n, axis=1, keepdims=True); a[dedans] = np.maximum(a[dedans], 215)
np.savez(sys.argv[2] + '/bas.npz', **{**d, 'n': n, 'a': a}); print('lèvre', levre.sum(), 'dedans', dedans.sum())
