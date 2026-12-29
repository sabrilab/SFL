"""La jambe et le pied du vrai corps (Human Base Meshes, Blender Studio, CC0), posés sur les os du jeu : la hanche, le genou, la cheville.
Repère du jeu : x > 0 la gauche du joueur, y en haut, z devant, mètres, bras en croix."""
import numpy as np
from scipy.interpolate import PchipInterpolator as Pch
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))

HAUT = Pch([-.012, .0, .085, .131, .30, .500, .62, .74, .90, 1.0], [.0095, .0210, .1120, .1514, .3300, .5393, .6430, .7440, .8848, .975])  # la hauteur : le pied un peu plus haut que nature, les trois joints à leur place
_y = [0, .131, .500, .90]                                             # l'axe de la jambe dans le corps, et dans le jeu
AX, AZ = Pch(_y, [.1690, .1690, .1255, .0950]), Pch(_y, [-.0595, -.0595, .0000, .0150])
BX, BZ = Pch(_y, [.1440, .1440, .1214, .0905]), Pch(_y, [-.0350, -.0350, .0020, .0170])
TOUR = Pch([0, .12, .30, .50, .90], np.radians([-13., -13., -9., -5., 0.]))      # le pied du corps s'ouvre à 20,5° : à 7,5° dans le jeu
LARGE = Pch([0, .06, .12, .20, .32, .44, .50, .60, .74, .90], [.985, 1.0, 1.0, 1.00, 1.03, 1.0, .965, .90, .87, .90])
def poser(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]; yy = np.clip(y, 0, .95); a = TOUR(yy); s = LARGE(yy); dx, dz = (x - AX(yy)) * s, (z - AZ(yy)) * s
    c, d = np.cos(a), np.sin(a); return np.stack([BX(yy) + c * dx + d * dz, HAUT(np.clip(y, -.012, 1.)), BZ(yy) - d * dx + c * dz], 1)
def jambe(base, haut=.80):
    """Les points et les triangles de la jambe gauche, posés."""
    v, t = base['v'], base['t']; m = (v[:, 0] > .0005) & (v[:, 1] < haut); T = t[m[t].all(1)]; i = np.unique(T); r = np.full(len(v), -1); r[i] = np.arange(len(i)); return poser(v[i]), r[T]
if __name__ == '__main__':
    import sys; v, t = jambe(np.load(sys.argv[1])); np.savez(sys.argv[2], v=v, t=t); print(v.min(0).round(4), v.max(0).round(4), len(v))
