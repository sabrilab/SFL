"""Le buste du vrai corps, posé sur les os du jeu (sous le maillot : la poitrine, le dos, la taille)."""
import numpy as np
from scipy.interpolate import PchipInterpolator as Pch
import jambe; from jambe import doux
HB = Pch([.90, 1.0, 1.10, 1.22, 1.325, 1.40, 1.46], [.8848, .975, 1.112, 1.280, 1.4187, 1.490, 1.55])
LB = Pch([.95, 1.05, 1.12, 1.22, 1.40], [.93, .93, .955, .985, 1.0]); PB = Pch([.95, 1.05, 1.20, 1.40], [.94, .94, .92, .95]); ZB = Pch([.95, 1.05, 1.20, 1.32, 1.40], [-.010, -.013, -.018, -.022, -.030])
def poser(p):
    y = p[:, 1]; b = np.stack([p[:, 0] * LB(np.clip(y, .95, 1.4)), HB(np.clip(y, .90, 1.46)), .02 + (p[:, 2] - .02) * PB(np.clip(y, .95, 1.4)) + ZB(np.clip(y, .95, 1.4))], 1); h = jambe.poser(p); h[:, 0] = np.where(p[:, 0] < 0, -jambe.poser(p * [-1, 1, 1])[:, 0], h[:, 0]); h[:, 2] = np.where(p[:, 0] < 0, jambe.poser(p * [-1, 1, 1])[:, 2], h[:, 2]); k = doux(y, .93, 1.02)[:, None]; return h * (1 - k) + b * k
def buste(c, bas=.80, haut=1.40):
    v, t = c['v'], c['t']; lim = np.interp(v[:, 1], [.90, .98, 1.08, 1.14, 1.18, 1.25, 1.33, 1.40], [.20, .20, .185, .180, .172, .178, .20, .17]); m = (v[:, 1] > bas) & (v[:, 1] < haut) & (np.abs(v[:, 0]) < lim); T = t[m[t].all(1)]; i = np.unique(T); r = np.full(len(v), -1); r[i] = np.arange(len(i)); return poser(v[i]), r[T]
