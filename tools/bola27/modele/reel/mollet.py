"""Le mollet plus plein sous la chaussette (29/12, les jurys : « mollets et chevilles fins et droits », l'image de Bola : mollet à 6,9 % de la
taille, le nôtre à 6,3 %). La chaussette s'élargit de `plus` au plus fort du mollet, rien à la cheville (le col du crampon) ni en haut
(elle rejoint la peau du genou) ; le tibia, devant, ne bouge presque pas : c'est le muscle, derrière, qui prend.
    python mollet.py <dossier des pièces> [plus=0.09]   (réécrit bas sur place)"""
import sys, numpy as np
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; PLUS = float(sys.argv[2]) if len(sys.argv) > 2 else .09; d = dict(np.load(f'{D}/bas.npz')); v = d['v'].astype(float); n = d['n'].astype(float)
y = v[:, 1]; k = PLUS * doux(y, .17, .30) * doux(y, .455, .395); ys = np.linspace(.12, .48, 13); cx = np.interp(y, ys, [v[np.abs(y - q) < .015, 0].mean() for q in ys]); CZ = .005
ex, ez = 1 + k, 1 + k * 1.15; w = v.copy(); w[:, 0] = cx + (v[:, 0] - cx) * ex; w[:, 2] = CZ + (v[:, 2] - CZ) * ez; n[:, 0] /= ex; n[:, 2] /= ez; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
print('mollet : déplacé de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus ; largeur', ((w[np.abs(y - .36) < .012, 0].max() - w[np.abs(y - .36) < .012, 0].min()) * 1000).round(0), 'mm')
d['v'] = w.astype(d['v'].dtype); d['n'] = n.astype(d['n'].dtype); np.savez(f'{D}/bas.npz', **d)
