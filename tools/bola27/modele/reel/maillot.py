"""Le maillot, tombé sur le vrai buste, bras le long du corps, puis remis bras en croix (la pose de liaison du jeu).
    python maillot.py <corps_n1.npz> <jeu_maillot.npz> <geo0.json> <os.json> <bras_col.npz> <sortie.npz> [graine] [raideur] [images]"""
import sys, json, time, numpy as np
from scipy.spatial import cKDTree
from buste import buste, doux
from tissu import *
c = np.load(sys.argv[1]); d = np.load(sys.argv[2]); G = json.load(open(sys.argv[3])); OS = {o[0]: np.array(o[3:]) for o in json.load(open(sys.argv[4]))}; bc = np.load(sys.argv[5]); graine = int(sys.argv[7]) if len(sys.argv) > 7 else 3; TAILLE = .070; raide = float(sys.argv[8]) if len(sys.argv) > 8 else 60; images = int(sys.argv[9]) if len(sys.argv) > 9 else 40; t0 = time.time()
def tourner(M, p, a, s): # autour de l'axe z, au point p, de a degrés vers le bas (s : le côté)
    a = -np.radians(a) * s; R = np.eye(4); R[:2, :2] = [[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]; T = np.eye(4); T[:3, 3] = p; I = np.eye(4); I[:3, 3] = -np.asarray(p); return M @ T @ R @ I
def os_bras(a, cl=8, co=0): # les bras baissés de a degrés, la clavicule de cl
    M = np.tile(np.eye(4), (60, 1, 1))
    for s, (K, B1, A1, MA) in ((1, (10, 11, 12, 13)), (-1, (21, 22, 23, 24))):
        k = cl * a / 62; M[K] = tourner(np.eye(4), OS[K], k, s); M[B1] = tourner(M[K], OS[B1], a - k, s); M[A1:A1 + 9] = tourner(M[B1], OS[A1], co, s)
    return M
def lbs(M, v, W): A = np.einsum('ik,kab->iab', W, M); return np.einsum('iab,ib->ia', A[:, :3, :3], v) + A[:, :3, 3], A
v0 = np.array(G['Bola_maillot']['v']).reshape(-1, 3); W0 = np.zeros((len(v0), 60)); [np.add.at(W0, (np.arange(len(v0)), d['j'][:, k]), d['w'][:, k] / 255.) for k in range(4)]; W0 /= W0.sum(1, keepdims=True)
# le tissu du dehors seulement (les ourlets repliés et l'envers du col suivent après)
X = np.abs(v0[:, 0]); N0 = normales(v0, d['t']); ma = doux(X, .17, .23); axe = np.stack([v0[:, 0] * (1 - ma), (v0[:, 1] - 1.417) * ma, v0[:, 2] * (1 - ma) + (v0[:, 2] + .036) * ma], 1); axe /= np.linalg.norm(axe, axis=1, keepdims=True) + 1e-9
fn = np.cross(v0[d['t'][:, 1]] - v0[d['t'][:, 0]], v0[d['t'][:, 2]] - v0[d['t'][:, 0]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12; mi = v0[d['t']].mean(1); pli = (mi[:, 1] < .9345) & (np.abs(mi[:, 0]) < .2) | (np.abs(mi[:, 0]) > .341); fin_col = (mi[:, 1] > 1.43) & (np.abs(mi[:, 0]) < .09); da = (fn * axe[d['t']].mean(1)).sum(1); T0 = d['t'][np.where(pli, da > .5, np.where(fin_col, (da > -.15) | (fn[:, 1] > .1), True))]
u = np.unique(T0); r0 = np.full(len(v0), -1); r0[u] = np.arange(len(u)); vs, ts, r1 = souder(v0[u], r0[T0]); Ws = np.zeros((len(vs), 60)); Ws[r1] = W0[u]
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
e = np.concatenate([ts[:, [0, 1]], ts[:, [1, 2]]]); _, cc = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(vs),) * 2)); g = cc == np.bincount(cc).argmax(); print('dehors', len(vs), 'points', len(ts), 'triangles ; morceaux perdus', (~g).sum()); ts = ts[g[ts].all(1)]
rg = np.full(len(vs), -1); rg[g] = np.arange(g.sum()); vs, Ws, ts = vs[g], Ws[g], rg[ts]; n = len(vs)
# la coupe : lissée, ample, hors du corps
Vb, Tb = buste(c, haut=1.33); Q = voisins(ts, n); bo = np.zeros(n, bool); bo[bords(ts)] = True; y = vs[:, 1]; X = np.abs(vs[:, 0]); col = doux(y, 1.38, 1.43) * (1 - doux(X, .10, .15)); epaule = doux(y, 1.395, 1.44) * (1 - doux(X, .25, .30)); garde = np.maximum(col, .85 * epaule); q = vs.copy()
for _ in range(30): q = q + (Q @ q - q) * (.55 * (1 - garde) * ~bo)[:, None]
ar, NB = cKDTree(Vb), normales(Vb, Tb)
for _ in range(40):
    dd, j = ar.query(q, k=6); w = 1 / (dd + 2e-3); w /= w.sum(1, keepdims=True); h = (((q[:, None] - Vb[j]) * NB[j]).sum(2) * w).sum(1); nn = (NB[j] * w[..., None]).sum(1); nn[:, 1] *= .3; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; ok = (dd[:, 0] < .05) & (X < .20)
    q = q + nn * (np.clip(.008 + .008 * doux(1.20 - y, 0, .2) - h, 0, .004) * ok * (1 - garde))[:, None]; q = q + (Q @ q - q) * (.3 * (1 - garde) * ~bo)[:, None]
em = doux(X, .20, .25); CY, CZ = 1.414, -.036
from scipy.ndimage import gaussian_filter
vb = bc['v'][(bc['v'][:, 0] > .27) & (bc['v'][:, 0] < .46)]; gx, gt = np.linspace(.27, .44, 18), np.arange(48) / 48 * 2 * np.pi; tb = np.arctan2(vb[:, 1] - CY, vb[:, 2] - CZ); rb = np.hypot(vb[:, 1] - CY, vb[:, 2] - CZ); RB = np.zeros((18, 48))
for i, x in enumerate(gx):
    for k, a in enumerate(gt): dq = np.hypot(vb[:, 0] - x, .05 * np.abs((tb - a + np.pi) % (2 * np.pi) - np.pi)); w = np.exp(-(dq / .007) ** 2); RB[i, k] = (rb * w).sum() / w.sum()
RB = gaussian_filter(RB, (1.5, 1.2), mode=('nearest', 'wrap'))
from scipy.ndimage import map_coordinates
rayon = lambda x, a: map_coordinates(RB, [np.clip((x - .27) / .01, 0, 17), (a / (2 * np.pi) * 48) % 48], order=1, mode='grid-wrap')
for _ in range(25):
    a = np.arctan2(q[:, 1] - CY, q[:, 2] - CZ); r = np.hypot(q[:, 1] - CY, q[:, 2] - CZ); cible = np.clip(r, rayon(np.abs(q[:, 0]), a) + .0045, rayon(np.abs(q[:, 0]), a) + .0085 + .004 * doux(X, .26, .34) + .05 * (1 - doux(X, .24, .29))); r2 = r + (cible - r) * .5 * em; q[:, 1] = CY + (q[:, 1] - CY) * r2 / r; q[:, 2] = CZ + (q[:, 2] - CZ) * r2 / r; q = q + (Q @ q - q) * (.35 * em * ~bo)[:, None]
bas = doux(1.24 - y, 0, .26) * (X < .2); q[:, 0] *= 1 + .035 * bas; q[:, 2] = (q[:, 2] - .008) * (1 + .03 * bas) + .008
# les poses
P, C = os_bras(62), os_bras(26); WT = np.zeros((len(Vb), 60)); dd, j = cKDTree(q).query(Vb, k=3); w = 1 / (dd + 2e-3); w /= w.sum(1, keepdims=True); WT = (Ws[j] * w[..., None]).sum(1); corps = [(lbs(P, Vb, WT)[0], Tb)]
WB = np.zeros((len(bc['v']), 60)); WB[:, 11] = bc['w'][:, 0]; WB[:, 12] = bc['w'][:, 1:].sum(1); kb = (bc['v'][:, 0] < .60) & ((bc['v'][:, 0] > .30) | (bc['v'][:, 1] > 1.40)); tb = bc['t'][kb[bc['t']].all(1)]
for s in (1, -1): Wq = WB if s > 0 else WB[:, np.r_[0:11, 0, 0, 0, 14:22, 11, 12, 13, 25:60]]; corps.append((lbs(P, bc['v'] * [s, 1, 1], Wq)[0], tb if s > 0 else tb[:, ::-1]))
sh = np.load(sys.argv[6][:sys.argv[6].rindex('/') + 1] + 'short_fin.npz'); corps.append((sh['v'], sh['t']))                    # il tombe aussi par-dessus le short
ten = np.clip(np.maximum(col, epaule * .9), 0, 1); f, tf, wf = diviser(q, ts, np.concatenate([Ws, ten[:, None]], 1)); Wf, ten = wf[:, :60], wf[:, 60]; H = voisins(tf, len(f)); fb = np.zeros(len(f), bool); fb[bords(tf)] = True
for _ in range(6): f = f + (H @ f - f) * (.5 * (1 - ten) * ~fb)[:, None]
b = np.random.default_rng(graine).normal(size=(len(f), 3))
for _ in range(140): b = H @ b
b = b / np.abs(b).max() * .012 * (1 - ten)[:, None]; pose, A = lbs(P, f, Wf); coupe, _ = lbs(C, f, Wf); print('prêt', len(f), round(time.time() - t0, 1), 's')
np.savez(sys.argv[6][:-4] + '_pose0.npz', v=np.concatenate([pose] + [k[0] for k in corps]), t=np.concatenate([tf] + [k[1] + o for k, o in zip(corps, np.cumsum([len(pose)] + [len(k[0]) for k in corps]))]))
if len(sys.argv) > 11: res = np.load(sys.argv[6][:-4] + '_pose.npz')['v']                  # (« forme » en dernier : on garde la chute déjà simulée)
else:
    res = tomber(coupe, tf, corps, ten, images=images, qualite=6, marge=.0035, masse=.22, tension=14, pli=raide, ample=.0, depart=pose + b); print('simulé', round(time.time() - t0, 1), 's', np.linalg.norm(res - pose, axis=1).max().round(3))
    for k in range(16): res = res + (H @ res - res) * (.5 if k % 2 == 0 else -.52) * (~fb)[:, None]
    np.savez(sys.argv[6][:-4] + '_pose.npz', v=res, t=tf)
lie = np.linalg.solve(A[:, :3, :3], (res - A[:, :3, 3])[..., None])[..., 0]; np.savez(sys.argv[6][:-4] + '_lie.npz', v=lie, t=tf, w=Wf, q=q, ts=ts, n=n, vs=vs, bord=fb)
# sous le bras, la forme cousue : le bras levé ne montre pas de tissu en boule ; la manche garde la moitié de ses plis
XF, yF = np.abs(f[:, 0]), f[:, 1]; k = .92 * np.maximum(doux(XF, .135, .172) * doux(yF, 1.19, 1.27) * (1 - doux(yF, 1.405, 1.435)), doux(XF, .19, .23) * .8); k = np.clip(k, 0, 1)
for _ in range(10): k = H @ k
lie = lie + (f - lie) * k[:, None]
for i in range(14): lie = lie + (H @ lie - lie) * ((.5 if i % 2 == 0 else -.51) * ~fb * (1 - .6 * ten))[:, None]
# les plis un peu plus creusés que nature : le téléphone les voit
m_ = lie.copy()
for _ in range(60): m_ = m_ + (H @ m_ - m_) * (.5 * ~fb)[:, None]
lie = lie + (lie - m_) * (float(sys.argv[10]) if len(sys.argv) > 10 else .6) * ((1 - ten) * (1 - k) * ~fb * doux(XF, .21, .17) * (.25 + .75 * doux(yF, .955, 1.02)))[:, None]
# la coupe d'un maillot de foot : la taille marquée, la poitrine en une seule nappe calme, le bas qui tombe droit ; jamais dans la peau
yl, tor = lie[:, 1], doux(np.abs(lie[:, 0]), .215, .175); pec = tor * doux(yl, 1.00, 1.12) * doux(yl, 1.385, 1.33) * doux(lie[:, 2], -.05, .0) * ~fb; lis_ = lie.copy()
for _ in range(90): lis_ = lis_ + (H @ lis_ - lis_) * (.5 * pec)[:, None]
lie = lie + (lis_ - lie) * (.85 * pec)[:, None]; cr = np.exp(-((yl - 1.105) / .080) ** 2) * tor; lie[:, 0] *= 1 - TAILLE * cr - .020 * doux(yl, 1.06, .95) * tor; lie[:, 2] = -.004 + (lie[:, 2] + .004) * (1 - .55 * TAILLE * cr)
for _ in range(12):
    dd, j = ar.query(lie, k=5); w = 1 / (dd + 2e-3); w /= w.sum(1, keepdims=True); h = (((lie[:, None] - Vb[j]) * NB[j]).sum(2) * w).sum(1); nn = (NB[j] * w[..., None]).sum(1); nn[:, 1] *= .2; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
    lie = lie + nn * (np.clip(.0065 - h, 0, .003) * (dd[:, 0] < .05) * tor * doux(yl, 1.36, 1.30))[:, None]
for i in range(8): lie = lie + (H @ lie - lie) * ((.5 if i % 2 == 0 else -.51) * ~fb * tor)[:, None]
# le haut du dos : la courbe du dos d'avant, plus droite, sinon le nom floqué se déforme et s'efface vers le col
dv = (v0[:, 2] < -.02) & (np.abs(v0[:, 0]) < .20) & (v0[:, 1] > 1.05); dd, j = cKDTree(v0[dv][:, :2]).query(lie[:, :2], k=8); w = 1 / (dd + 4e-3); w /= w.sum(1, keepdims=True); zd = (v0[dv][j, 2] * w).sum(1) - .004
k = doux(yl, 1.14, 1.30) * doux(yl, 1.455, 1.435) * doux(-lie[:, 2], .03, .06) * doux(np.abs(lie[:, 0]), .165, .115) * ~fb; lie[:, 2] += np.maximum(zd - lie[:, 2], 0) * k * .85
for i in range(16): lie = lie + (H @ lie - lie) * (.45 * k)[:, None]
# l'ourlet du bas droit
ob = np.nonzero(fb & (yF < .96))[0]; dy = lie[ob, 1] - .930; dd, j = cKDTree(f[ob][:, [0, 2]]).query(lie[:, [0, 2]], k=4); w = 1 / (dd + 2e-3); w /= w.sum(1, keepdims=True); lie[:, 1] -= (dy[j] * w).sum(1) * doux(1.06 - lie[:, 1], 0, .12) * (XF < .2)
fn = normales(lie, tf); np.savez(sys.argv[6][:-4] + '_fin.npz', v=lie, t=tf)
# tous les points de la pièce : ceux du dehors sont lus, les autres (ourlets, envers) gardent leur écart au tissu le plus proche
fin = np.zeros_like(v0); idx = np.full(len(v0), -1); g2 = rg[r1]; idx[u] = g2; de = idx >= 0; fin[de] = lie[idx[de]]; nv = np.zeros_like(v0); nv[de] = fn[idx[de]]
dd, j = cKDTree(vs).query(v0[~de], k=6); w = 1 / (dd + 1e-3) ** 2; w /= w.sum(1, keepdims=True); fin[~de] = v0[~de] + ((lie[:n] - vs)[j] * w[..., None]).sum(1); a_, T_, r_ = souder(fin, d['t'], 2e-5); nc = normales(a_, T_)[r_]; nv[~de] = nc[~de]
# l'ombre : ce que le maillot se cache à lui-même, bras baissés
from mathutils.bvhtree import BVHTree; from mathutils import Vector
PF, AF = lbs(os_bras(40), lie, Wf); npf = np.einsum('iab,ib->ia', AF[:, :3, :3], fn); npf /= np.linalg.norm(npf, axis=1, keepdims=True); A_ = BVHTree.FromPolygons(PF.tolist(), tf.tolist()); K = 64; q_ = np.arange(K); z = 1 - (2 * q_ + 1) / K; ph = 2 * np.pi * q_ * 2 / (1 + 5 ** .5); D = np.stack([np.sqrt(1 - z * z) * np.cos(ph), z, np.sqrt(1 - z * z) * np.sin(ph)], 1); o = np.ones(n)
for i in range(n):
    c1 = D @ npf[i]; L = c1 > .08; p = Vector((PF[i] + npf[i] * .004).tolist()); o[i] = sum(x for x, e in zip(c1[L], D[L]) if A_.ray_cast(p, Vector(e.tolist()), .4)[0] is None) / c1[L].sum()
for _ in range(14): o = o + (Q @ o - o) * .5
o = .45 + .55 * o; o = o + (1 - o) * .55 * doux(q[:, 2], -.02, .02) * (np.abs(q[:, 0]) < .19)                                                          # (une ombre douce : la lumière du jeu fait le reste)
ov = np.zeros(len(v0)); ov[de] = o[idx[de]]; ov[~de] = (o[j] * w).sum(1); print('ombre', o.min().round(2), np.median(o).round(2)); 
# les ourlets, refaits : le bord se replie dedans, une épaisseur nette (l'ancien repli dépassait)
garde_t = d['t'][~(pli & (da <= .5))]; uz = np.unique(garde_t); rz = np.full(len(v0), -1); rz[uz] = np.arange(len(uz)); TT = [rz[garde_t]]; VV = [fin[uz]]; NN = [nv[uz]]; OO = [ov[uz]]; JJ = [d['j'][uz].astype(int)]; WW = [d['w'][uz] / 255.]; nb = len(uz)
de_soude = np.full(n, -1); ok = de & (rz >= 0); de_soude[idx[ok]] = rz[np.nonzero(ok)[0]]
e = np.concatenate([ts[:, [0, 1]], ts[:, [1, 2]], ts[:, [2, 0]]]); cle = e.min(1) * n + e.max(1); uu, ct = np.unique(cle, return_counts=True); seul = e[np.isin(cle, uu[ct == 1])]; suiv = {}
for a, b in seul: suiv.setdefault(int(a), []).append(int(b))
GR = BVHTree.FromPolygons(VV[0].tolist(), TT[0].tolist()); vus = set(); boucles = []
for a in list(suiv):
    if a in vus: continue
    L = [a]; vus.add(a)
    while True:
        c_ = [b for b in suiv.get(L[-1], []) if b not in vus]
        if not c_: break
        L.append(c_[0]); vus.add(c_[0])
    if len(L) > 12: boucles.append(np.array(L))
for L in boucles:
    p0 = vs[L].mean(0); print('bord', len(L), p0.round(3))
    if not (p0[1] < .96 or abs(p0[0]) > .32): continue
    P_ = lie[L]; m = fn[L].copy(); haut = np.array([0, 1., 0]) if p0[1] < .96 else np.array([-np.sign(p0[0]), 0, 0]); m -= (m @ haut)[:, None] * haut
    for _ in range(3): m = m + .5 * (np.roll(m, 1, 0) + np.roll(m, -1, 0))
    m /= np.linalg.norm(m, axis=1, keepdims=True); k0 = len(L); jj = np.argsort(-Ws[L], 1)[:, :4]; ww = np.take_along_axis(Ws[L], jj, 1); ww /= ww.sum(1, keepdims=True); i0 = nb
    P2 = P_ - m * .0055 + haut * .010                                     # le haut du repli : 5 mm derrière le tissu du jeu, là où il passe vraiment
    for q1 in range(k0):
        h_ = GR.ray_cast(Vector((P_[q1] - m[q1] * .035 + haut * .010).tolist()), Vector(m[q1].tolist()), .08)
        if h_[0] is not None: P2[q1] = np.array(h_[0]) - m[q1] * .0050
    for pp, nn_ in ((P_ - m * .0030 + haut * .0004, m * .2 - haut * .95), (P2, -m)): VV.append(pp); NN.append(nn_); OO.append(o[L] * .8); JJ.append(jj); WW.append(ww); nb += k0
    A0, B1, B2 = de_soude[L], i0 + np.arange(k0), i0 + k0 + np.arange(k0); T_ = []
    for A_1, B_1 in ((A0, B1), (B1, B2)):
        for q1 in range(k0): q2 = (q1 + 1) % k0; T_ += [[A_1[q1], B_1[q1], B_1[q2]], [A_1[q1], B_1[q2], A_1[q2]]]
    T_ = np.array(T_); tout = np.concatenate(VV); g_ = np.cross(tout[T_[:, 1]] - tout[T_[:, 0]], tout[T_[:, 2]] - tout[T_[:, 0]]); TT.append(T_ if (g_[2 * k0:] * -np.repeat(m, 2, 0)).sum() > 0 else T_[:, ::-1])
VV, NN, OO, JJ, WW, TT = (np.concatenate(q) for q in (VV, NN, OO, JJ, WW, TT)); assert TT.min() >= 0
np.savez(sys.argv[6], v=VV, n=NN / (np.linalg.norm(NN, axis=1, keepdims=True) + 1e-9), t=TT, a=np.round(np.clip(OO, 0, 1) * 255), j=JJ, w=WW, entier=True); print(len(VV), 'points', len(TT), 'triangles', round(time.time() - t0, 1), 's')
