"""Le maillage fini : on coupe net un bord, on lui donne une épaisseur, et chaque point reçoit les os du squelette."""
from formes import *
import json
def trancher(M, c):
    """Garde c > 0, en coupant les triangles sur la ligne c = 0."""
    V, X, N, ao = M; c = c(V); D = np.concatenate([V, N, ao[:, None]], 1); S = c[X] > 0; k = S.sum(1); T = [X[k == 3]]; neuf = []; memo = {}; n = len(V)
    def pt(a, b):
        q = (a, b) if a < b else (b, a)
        if q not in memo: t = c[q[0]] / (c[q[0]] - c[q[1]]); memo[q] = n + len(neuf); neuf.append(D[q[0]] + (D[q[1]] - D[q[0]]) * t)
        return memo[q]
    P = []
    for t in np.flatnonzero((k == 1) | (k == 2)):
        i = int(np.argmax(S[t])) if k[t] == 1 else int(np.argmin(S[t])); a, b, d = (int(X[t][(i + j) % 3]) for j in range(3)); p, q = pt(a, b), pt(a, d)
        if k[t] == 1: P.append((a, p, q))
        else: P += [(p, b, d), (p, d, q)]
    if P: T.append(np.array(P))
    D = np.concatenate([D, np.array(neuf, F).reshape(-1, 7)]); X = np.concatenate(T); u, i = np.unique(X, return_inverse=True); D = D[u]; m = D[:, 3:6]; m /= np.linalg.norm(m, axis=1)[:, None] + 1e-9; X = i.reshape(-1, 3)
    ar = np.linalg.norm(np.cross(D[X[:, 1], :3] - D[X[:, 0], :3], D[X[:, 2], :3] - D[X[:, 0], :3]), axis=1); return D[:, :3].astype(F), X[ar > 1e-10], m.astype(F), D[:, 6].astype(F)
def ourler(M, e, rentre=.010):
    """L'épaisseur du tissu à ses bords : la tranche, puis un retour dedans."""
    V, X, N, ao = M; E = np.concatenate([X[:, [0, 1]], X[:, [1, 2]], X[:, [2, 0]]]); vus = set(map(tuple, E.tolist())); B = np.array([a for a in vus if (a[1], a[0]) not in vus]); L, inv = np.unique(B, return_inverse=True); inv = inv.reshape(-1, 2); n = len(V); m = len(L)
    t = np.zeros((m, 3)); tr = V[B[:, 1]] - V[B[:, 0]]; np.add.at(t, inv[:, 0], tr); np.add.at(t, inv[:, 1], tr); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; dehors = np.cross(t, N[L]); a = V[L]; b = a - N[L] * e; c = b - dehors * rentre
    V2 = np.concatenate([V, a, b, b, c]); N2 = np.concatenate([N, dehors, dehors, -N[L], -N[L]]); o2 = np.concatenate([ao, ao[L] * .9, ao[L] * .7, ao[L] * .6, ao[L] * .3]); q = lambda p, r: np.concatenate([np.stack([p[inv[:, 0]], r[inv[:, 0]], r[inv[:, 1]]], 1), np.stack([p[inv[:, 0]], r[inv[:, 1]], p[inv[:, 1]]], 1)]); I = lambda k: np.arange(m) + n + k * m
    return V2.astype(F), np.concatenate([X, q(I(0), I(1)), q(I(2), I(3))]), N2.astype(F), o2.astype(F)
_J = None
def os_de(V, pieces, s=.012, k=14):
    """Les os de chaque point : la moyenne lisse de ses voisins sur le modèle d'origine."""
    global _J
    _J = _J or json.load(open('/tmp/av/ch38.json')); p = np.concatenate([np.array(_J[q]['p']).reshape(-1, 3) for q in pieces]).astype(F); I = np.concatenate([np.array(_J[q]['si']).reshape(-1, 4) for q in pieces]).astype(int); W = np.concatenate([np.array(_J[q]['sw']).reshape(-1, 4) for q in pieces]); W = W / W.sum(1)[:, None]
    if 'Ch38_Shorts' in pieces: g = np.concatenate([np.array(_J[q]['p']).reshape(-1, 3)[:, 1] > (.97 if q == 'Ch38_Shirt' else 0) for q in pieces]); p, I, W = p[g], I[g], W[g]     # sous la taille, le maillot suit le short
    nb = I.max() + 1; D = np.zeros((len(p), nb), F); np.add.at(D, (np.arange(len(p))[:, None].repeat(4, 1), I), W); si = np.zeros((len(V), 4), np.uint8); sw = np.zeros((len(V), 4), F)
    for a in range(0, len(V), 1500):
        d = ((V[a:a + 1500, None] - p[None]) ** 2).sum(2); j = np.argpartition(d, k, 1)[:, :k]; e = np.take_along_axis(d, j, 1); m = e.min(1); g = np.exp(-(e - m[:, None]) / (2 * s * s + m[:, None] * .6)); w = (g[:, :, None] * D[j]).sum(1); q = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, q, 1); si[a:a + 1500] = q; sw[a:a + 1500] = v / v.sum(1)[:, None]
    return si, sw
