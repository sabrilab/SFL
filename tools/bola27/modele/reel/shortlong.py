"""Le short descend au-dessus du genou (30/12, mesuré sur l'image de Bola : l'ourlet à 0,336 de la taille du joueur, le nôtre à 0,350). Les jambes s'allongent de `d` sous l'entrejambe ; la ceinture et l'entrejambe ne bougent pas.
    python shortlong.py <dossier des pièces> [d=0.015]   (réécrit short.npz ; dans SHORT, la piqûre, la lune, l'étiquette et l'envers suivent, et l'ombre de l'ourlet sur la cuisse dans PEAU)"""
import sys, numpy as np
D = sys.argv[1]; m = float(sys.argv[2]) if len(sys.argv) > 2 else .015; d = dict(np.load(f'{D}/short.npz')); v = d['v'].astype(float); y = v[:, 1]
u = np.clip((.80 - y) / .18, 0, 1); du = np.where((u > 0) & (u < 1), 6 * u * (1 - u) / .18, 0) * m; v[:, 1] = y - m * u * u * (3 - 2 * u)
n = d['n'].astype(float); n[:, 1] /= 1 + du; d['n'] = (n / np.linalg.norm(n, axis=1, keepdims=True)).astype(d['n'].dtype); d['v'] = v.astype(d['v'].dtype); np.savez(f'{D}/short.npz', **d); print('ourlet', y.min().round(4), '->', v[:, 1].min().round(4))
