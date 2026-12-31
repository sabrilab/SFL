"""Le col de l'accueil (31/12/2026), sculpté à part, comme les mains et les chaussures : sur l'image de Bola, une bande fine, d'une largeur égale, aux bords nets, et une encoche droite devant.
   python3 colaccueil.py ../../../../public/jeu/chars/sculpte/col.bin [dossier du .npz]      (numpy, scipy ; dans ce dossier)
   Il suit la bande de côte du maillot, lue dans joueur.bin (bordcote.py : 52 tranches de 8 points) : ses deux bords lissés autour du cou, l'encoche redessinée devant, 190 tranches. À relancer si le col du maillot
   change. rendu/pose-accueil.js le monte à la place de l'autre, à l'accueil seulement ; mêmes poids d'os que la bande qu'il remplace."""
import sys, json, struct, pathlib, numpy as np
from scipy.interpolate import RBFInterpolator, splprep, splev
from scipy.ndimage import gaussian_filter1d as flou
def maillot(p=pathlib.Path(__file__).resolve().parents[4] / 'public/jeu/chars/sculpte/joueur.bin'):
    b = open(p, 'rb').read(); l = struct.unpack('<I', b[:4])[0]; o = 4 + l; al = lambda x: (x + 3) // 4 * 4
    for k, v in json.loads(b[4:o]).items():
        n = v['n']; P = np.frombuffer(b, '<u2', n * 3, o).reshape(-1, 3) / 65535 * v['b'] + v['a']; o += al(n * 6) + al(n * 3); A = np.frombuffer(b, 'u1', n, o); o += al(n); J = np.frombuffer(b, 'u1', n * 4, o).reshape(-1, 4); o += n * 4; W = np.frombuffer(b, 'u1', n * 4, o).reshape(-1, 4) / 255; o += n * 4 + al(v['t'] * 6)
        if k == 'maillot': return P, A, J, W
P, A, J, W = maillot(); k = np.flatnonzero(A <= 9); assert len(k) == 416 and (np.diff(k) == 1).all(); P, J, W = P[k], J[k], W[k]; Q = P.reshape(52, 8, 3)
HAUT, BAS = Q[:27, 4], Q[:27, 0]                                         # le côté x ≥ 0, de l'encoche à la nuque
unite = lambda q: q / np.maximum(np.linalg.norm(q, axis=-1, keepdims=True), 1e-12)
# ── devant, les deux bords sont dessinés de face (x, y), puis posés sur le torse
D = Q[[*range(0, 17), *range(36, 52)]][:, [0, 4, 5]].reshape(-1, 3); drap = RBFInterpolator(D[:, :2], D[:, 2], smoothing=2e-7, kernel='thin_plate_spline'); pose = lambda q: np.column_stack([q, drap(np.asarray(q, float))])
DEDANS, DEHORS = [(0, 1.4572), (.0196, 1.4888)], [(0, 1.4418), (.0076, 1.4418), (.0296, 1.4772)]
def creuser(X):  # (l'image) devant, le tour est un U : presque plat en quittant l'encoche, il remonte d'un coup sur les côtés du cou
    x, y, z = X.T; d = .0055 * np.exp(-((x - .040) / .015) ** 2) * (z > -.012) * np.clip((z + .012) / .012, 0, 1); q = np.column_stack([x, y - d]); return np.where((d > 1e-5)[:, None], np.column_stack([q, z + drap(q) - drap(np.column_stack([x, y]))]), X)
def courbe(X, s, n):  # une ligne lisse, à pas égaux
    t, _ = splprep(X.T, s=s, k=3); u = np.linspace(0, 1, 2000); C = np.array(splev(u, t)).T; l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); return np.stack([np.interp(np.linspace(0, l[-1], n), l, C[:, i]) for i in range(3)], 1)
NT, NV, NF = 72, 13, 4
mir = lambda X: np.concatenate([X, X[-2:-6:-1] * [-1, 1, 1]])            # (par-dessus la nuque : la ligne y reste ronde)
def tour(coin, X, s):  # du coin de l'encoche à la nuque
    C = courbe(np.concatenate([[coin], mir(X)]), s, 4000); i = np.argmax((C[:, 0] <= 0) & (C[:, 2] < 0)); C = C[:i + 1]; l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); R = np.stack([np.interp(np.linspace(0, l[-1], NT), l, C[:, k]) for k in range(3)], 1); R[-1, 0] = 0; return R
ci, co = pose([DEDANS[1]])[0], pose([DEHORS[2]])[0]
TI = tour(ci, creuser(HAUT[10:]), 1.2e-5); TO = tour(co, creuser(BAS[10:]), 1.2e-5)
g = np.linspace(0, 1, NV)[:, None]; f = np.linspace(0, 1, NF)[:, None]; seg = lambda a, b, t: np.array(a) + t * (np.array(b) - np.array(a))
FI = pose(np.concatenate([seg(DEDANS[0], DEDANS[0], f), seg(DEDANS[0], DEDANS[1], g)[1:-1]])); FO = pose(np.concatenate([seg(DEHORS[0], DEHORS[1], f), seg(DEHORS[1], DEHORS[2], g)[1:-1]]))
I, O = np.concatenate([FI, TI]), np.concatenate([FO, TO]); coin = len(FI)
def arrondir(L, s):  # les coins, à peine adoucis
    M = np.concatenate([L[1:9][::-1] * [-1, 1, 1], L, L[-9:-1][::-1] * [-1, 1, 1]]); return flou(M, s, axis=0)[8:-8]
w = np.exp(-((np.arange(len(I)) - coin) / 4.) ** 2)[:, None]; I = I * (1 - w) + arrondir(I, .8) * w; O = O * (1 - w) + arrondir(O, 1.0) * w; I[0, 0] = O[0, 0] = 0
# la largeur, égale autour du cou : le dehors est ramené à la même distance du dedans
l = np.linalg.norm(O - I, axis=1); but = np.interp(np.arange(len(I)), [coin, coin + 8, len(I)], [l[coin], .0138, .0138]); m = np.arange(len(I)) > coin; O[m] = I[m] + (O - I)[m] * (but / l)[m, None]
# ── la tranche : une bande plate de 2,6 mm, aux deux bords ronds ; au dehors, elle descend chercher le tissu
PROFIL = np.array([(.03, -1.0), (-.030, .2), (-.018, 1.5), (.035, 2.35), (.14, 2.65), (.5, 2.75), (.84, 2.6), (.955, 2.2), (1.010, 1.3), (1.018, -.4), (.985, -3.4), (.5, -1.3)]) * [1, .001]
OMBRE = np.array([3, 6, 8, 9, 9, 9, 9, 9, 8, 6, 2, 2]); M = len(PROFIL)
C = (I + O) / 2; S2 = np.concatenate([I, I[-2:0:-1] * [-1, 1, 1]]); E2 = np.concatenate([O, O[-2:0:-1] * [-1, 1, 1]]); N = len(S2)   # tout le tour
c = (S2 + E2) / 2; t = unite(np.roll(c, -1, 0) - np.roll(c, 1, 0)); n = unite(np.cross(t, E2 - S2)); n *= np.sign((n * (c - [0, c[:, 1].mean(), -.02])).sum(1))[:, None]
n = unite(flou(n, 2.5, axis=0, mode='wrap'))
X = S2[:, None] + (E2 - S2)[:, None] * PROFIL[None, :, :1] + n[:, None] * PROFIL[None, :, 1:]; X = X.reshape(-1, 3)
T = np.array([q for i in range(N) for j in range(M) for a, b in [((i + 1) % N, (j + 1) % M)] for q in ((i * M + j, a * M + j, a * M + b), (i * M + j, a * M + b, i * M + b))])
fn = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]); nn = np.zeros_like(X); [np.add.at(nn, T[:, i], fn) for i in range(3)]; nn = unite(nn)
if (nn.reshape(N, M, 3)[:, 5] * n).sum(1).mean() < 0: nn, T = -nn, T[:, ::-1]
# ── les os : ceux de la bande d'avant, fondus sur 6 mm
B = np.zeros((len(P), 64)); [np.add.at(B, (np.arange(len(P)), J[:, i]), W[:, i]) for i in range(4)]
d = np.exp(-((X[:, None] - P[None]) ** 2).sum(-1) / .006 ** 2) + 1e-12; F = d @ B / d.sum(1, keepdims=True); js = np.argsort(-F, 1)[:, :4]; ws = np.take_along_axis(F, js, 1); ws /= ws.sum(1, keepdims=True); wq = np.round(ws * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
a, e = X.min(0), np.ptp(X, axis=0); bourre = lambda x: x + b'\0' * (-len(x) % 4)
R = [np.round((X - a) / e * 65535).astype('<u2').tobytes(), np.round(nn * 127).astype('i1').tobytes(), np.tile(OMBRE, N).astype('u1').tobytes(), js.astype('u1').tobytes(), wq.astype('u1').tobytes(), T.astype('<u2').tobytes()]
h = json.dumps({'col': {'n': len(X), 't': len(T), 'a': a.tolist(), 'b': e.tolist()}}, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(sys.argv[1], 'wb').write(struct.pack('<I', len(h)) + h + b''.join(bourre(x) for x in R))
print('col', len(X), len(T), 'largeur', (np.linalg.norm(O - I, axis=1)[[0, 6, coin, coin + 10, coin + 40, -1]] * 1000).round(1))
if len(sys.argv) > 2: np.savez(sys.argv[2] + '/col.npz', P=X, n=nn, T=T, o=np.tile(OMBRE, N))
