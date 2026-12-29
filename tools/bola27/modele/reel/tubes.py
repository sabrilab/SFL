"""La peau de la jambe et la chaussette : la surface du vrai corps, lue tout autour de l'axe de la jambe (rayon selon l'angle et la hauteur),
puis reposée en anneaux réguliers. La chaussette ajoute son épaisseur, le protège-tibia et le revers.
    python tubes.py <jambe_haute.npz> <jambe.npz> <bas.npz>"""
import sys, numpy as np
from scipy.interpolate import griddata, PchipInterpolator as Pch
from scipy.ndimage import gaussian_filter as flou, map_coordinates
from scipy.spatial import cKDTree
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
Y0, Y1, NY, NA = .066, .795, 730, 360                                    # la carte : 1 mm, 1°
ys = np.linspace(Y0, Y1, NY); al = np.arange(NA) / NA * 2 * np.pi
_h = [.06, .13, .17, .25, .35, .45, .54, .62, .70, .80]
axe_x = Pch(_h, [.1440, .1440, .1430, .1380, .1310, .1260, .1230, .1180, .1100, .1020]); axe_z = Pch(_h, [-.0330, -.0345, -.0350, -.0330, -.0260, -.0120, .0020, .0100, .0150, .0170])
def carte(v):
    m = (v[:, 1] > Y0 - .01) & (v[:, 1] < Y1 + .004) & (v[:, 0] < .30); v = v[m]; a = np.arctan2(v[:, 0] - axe_x(v[:, 1]), v[:, 2] - axe_z(v[:, 1])); r = np.hypot(v[:, 0] - axe_x(v[:, 1]), v[:, 2] - axe_z(v[:, 1]))
    A = np.concatenate([a, a + 2 * np.pi, a - 2 * np.pi]); Q = np.stack([A * .06, np.tile(v[:, 1], 3)], 1); g = (A > -.4) & (A < 2 * np.pi + .4); aa, yy = np.meshgrid(al, ys); G = griddata(Q[g], np.tile(r, 3)[g], (aa * .06, yy), method='linear'); return np.where(np.isfinite(G), G, np.nanmean(G))
def points(R, a, y):                                                      # la carte lue en (angle, hauteur), et la lumière de la surface fine
    def f(a, y): r = map_coordinates(R, [np.clip((y - Y0) / (Y1 - Y0) * (NY - 1), 0, NY - 1), (a / (2 * np.pi) * NA) % NA], order=1, mode='grid-wrap'); return np.stack([axe_x(y) + r * np.sin(a), y, axe_z(y) + r * np.cos(a)], -1)
    P = f(a, y); da = f(a + .03, y) - f(a - .03, y); dy = f(a, y + .003) - f(a, y - .003); n = np.cross(da, dy); return P, n / np.linalg.norm(n, axis=-1, keepdims=True)
def ombre(R, a, y):                                                       # le creux : ce que la surface voisine cache du ciel
    P, n = points(R, a, y); B, _ = points(R, *np.meshgrid(al[::4], ys[::5])); T = cKDTree(B.reshape(-1, 3)); s = 0
    for h, w in ((.012, .5), (.028, .5)): d, _ = T.query((P + n * h).reshape(-1, 3)); s = s + w * np.clip(d.reshape(P.shape[:-1]) / h, 0, 1)
    return np.clip((s - .55) / .43, 0, 1)
def tisser(m, L): return [q for i in range(L - 1) for j in range(m) for q in ((i * m + j, i * m + (j + 1) % m, (i + 1) * m + j), (i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j))]
def angles(n, serre=.35): u = np.arange(n) / n * 2 * np.pi; return u - serre * np.sin(u)      # plus de points devant : la rotule, le tibia
if __name__ == '__main__':
    d = np.load(sys.argv[1]); R = carte(d['v']); R = flou(R, (1.2, 1.2), mode=('nearest', 'wrap')); np.save(sys.argv[2].replace('.npz', '_carte.npy'), R)
    # ── la peau : du revers de la chaussette au milieu de la cuisse ──
    aa, yy = np.meshgrid(al, ys); lisse = flou(R, (9, 11), mode=('nearest', 'wrap')); q = doux(np.abs(aa - 1.5 * np.pi), 1.25, .75) * doux(yy, .475, .500) * doux(yy, .600, .575); R = R + (lisse - R) * q      # le dedans du genou : les facettes du modèle s'y voyaient
    S = R.copy(); av = np.cos(aa); fin = flou(R, (3, 3), mode=('nearest', 'wrap')); large = flou(R, (16, 12), mode=('nearest', 'wrap')); S = R + .55 * (fin - large) * doux(yy, .45, .49) * doux(yy, .66, .60)      # le genou un peu plus marqué : on le voit de loin
    S = np.where(yy < .4700, S - .0045 * doux(yy, .474, .452), S)          # sous le revers, la peau rentre
    S = S - .0090 * doux(yy, .548, .625) * doux(np.abs(aa - 1.5 * np.pi), 1.40, .45)      # le dedans de la cuisse : en foulée, l'autre jambe ne traverse pas l'ourlet
    S = S - .0090 * doux(yy, .608, .650)                                  # sous le short, la cuisse s'affine : elle ne perce jamais le tissu
    y = np.concatenate([np.linspace(.4460, .6100, 21), np.linspace(.6250, .6700, 4)]); a = angles(30); A, Y = np.meshgrid(a, y); P, n = points(S, A, Y); o = ombre(S, A, Y)
    np.savez(sys.argv[2], v=P.reshape(-1, 3), n=n.reshape(-1, 3), t=np.array(tisser(30, len(y))), o=o.ravel())
    # ── la chaussette ──
    H0, H1 = .0800, .4900; T = flou(R, (5, 5), mode=('nearest', 'wrap')); g = lambda v, o, l: np.exp(-((v - o) / l) ** 2)
    ep = -.0016 + .0032 * doux(yy, .080, .104); a0 = np.where(aa > np.pi, aa - 2 * np.pi, aa)
    haut = .392 - .012 * np.abs(a0) ** 2; pl = doux(np.abs(a0 + .12), .98, .74) * doux(yy, .178, .210) * doux(yy, haut + .003, haut - .018); T = T * (1 + .050 * g(yy, .345, .070) * (.55 - .45 * np.cos(aa - .35)) - .055 * g(yy, .142, .046)) + ep + .0031 * pl                                        # le protège-tibia, devant, un peu vers le dedans
    T += .0024 * doux(yy, .4520, .4555) * doux(yy, .4925, .4865) + .0007 * doux(yy, .4400, .4520)                                                                        # le revers, replié
    T += .0016 * (g(yy + .004 * np.sin(2 * aa + 1), .150, .0040) + .7 * g(yy + .003 * np.sin(2 * aa - .6), .163, .0040)) * (.6 + .4 * np.cos(aa - .3)) - .0008 * g(yy, .1565, .0030)   # le tissu se tasse à la cheville
    y = np.concatenate([[.0680, .0780, .0880, .0980], np.linspace(.1130, .1720, 7), np.linspace(.1840, .2020, 3), np.linspace(.222, .368, 7), np.linspace(.381, .4400, 5), [.4510, .4552, .4640, .4760, .4850, .4890]]); a = angles(28, .30); A, Y = np.meshgrid(a, y); P, n = points(T, A, Y); o = ombre(T, A, Y); o = np.where((Y > .125) & (Y < .19), .55 + .45 * o, o)
    c = np.stack([axe_x(Y[-1]), Y[-1], axe_z(Y[-1])], 1); ra = P[-1] - c; lr = np.linalg.norm(ra, axis=1, keepdims=True); L1 = P[-1] - ra / lr * .0020 + [0, .0006, 0]; 
    def dedans(h, e): Q, _ = points(T, a, np.full(len(a), h)); u = Q - np.stack([axe_x(Q[:, 1]), Q[:, 1], axe_z(Q[:, 1])], 1); return Q - u / np.linalg.norm(u, axis=1, keepdims=True) * e
    L2, L3 = dedans(.4865, .0040), dedans(.4700, .0052)                    # la doublure suit la chaussette par-dedans : elle ne la traverse plus devant
    P = np.concatenate([P, L1[None], L2[None], L3[None]]); up = np.tile([[0, 1., 0]], (len(a), 1)); n = np.concatenate([n, (n[-1] * .4 + up)[None], (up - ra / lr)[None], (-ra / lr)[None]]); n /= np.linalg.norm(n, axis=-1, keepdims=True); o = np.concatenate([o, [o[-1], o[-1] * .6, o[-1] * .25]])
    np.savez(sys.argv[3], v=P.reshape(-1, 3), n=n.reshape(-1, 3), t=np.array(tisser(28, len(P))), o=o.ravel()); print('jambe', 30 * 28, 'bas', P.shape)
