"""Les articulations du bras gauche dans le vrai corps (relevées sur ses vues, le milieu de l'épaisseur est calculé) et dans le jeu."""
import numpy as np
DEHORS = {'poignet': (.874, .066), 'pouce': [(.861, .115), (.8435, .1365), (.823, .158), (.809, .177)], 'index': [(.816, .1335), (.7856, .150), (.759, .161), (.7408, .165)], 'majeur': [(.809, .113), (.768, .128), (.738, .137), (.7177, .142)],
          'annulaire': [(.803, .089), (.7596, .097), (.731, .106), (.713, .1125)], 'auriculaire': [(.794, .065), (.7596, .0637), (.738, .063), (.7215, .0637)]}   # (y, z)
def milieu(v, y, z, r=.0028):
    i = (np.hypot(v[:, 1] - y, v[:, 2] - z) < r) & (v[:, 0] > .30); 
    if i.sum() < 2: i = (np.hypot(v[:, 1] - y, v[:, 2] - z) < 2.5 * r) & (v[:, 0] > .30)
    return np.array([(v[i, 0].min() + v[i, 0].max()) / 2, y, z])
def joints(v): return {k: (milieu(v, *q) if isinstance(q, tuple) else np.array([milieu(v, *p) for p in q])) for k, q in DEHORS.items()}
if __name__ == '__main__':
    v = np.load('../base/corps.npz')['v']; J = joints(v)
    for k, q in J.items(): print(k, np.round(q, 4).tolist())
    b = v[(v[:, 0] > .15) & (v[:, 1] > .86)]
    for y in np.arange(.90, 1.30, .02): # le milieu du bras, coupé en travers
        u = np.array([.42, -.88, .22]); u /= np.linalg.norm(u); p = np.array([.285 + (1.115 - y) * .45, y, 0.]); q = b[abs((b - p) @ u) < .004]; q = q[np.hypot(q[:, 0] - p[0], q[:, 1] - p[1]) < .075]; print(round(y, 2), q.min(0).round(3), q.max(0).round(3), ((q.min(0) + q.max(0)) / 2).round(3))
