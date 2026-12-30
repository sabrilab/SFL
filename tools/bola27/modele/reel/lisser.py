"""Le short sans arêtes (30/12, face au joueur en noir de l'image de Bola : « ourlets crénelés », « bas de short en coque rigide ») : la forme et les poids des
os sont lissés sur le maillage (Taubin : sans rétrécir), le bord d'en bas le long de sa boucle seulement. La ceinture ne bouge pas.
    python lisser.py <dossier des pièces> [tours=14] [poids=10] [pièce=short]"""
import sys, numpy as np
from collections import Counter
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; TOURS = int(float(sys.argv[2])) if len(sys.argv) > 2 else 14; POIDS = int(float(sys.argv[3])) if len(sys.argv) > 3 else 10; NOM = sys.argv[4] if len(sys.argv) > 4 else 'short'
d = dict(np.load(f'{D}/{NOM}.npz')); v = d['v'].astype(float); _, un, inv = np.unique(np.round(v * 2e4).astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); n = len(un); T = inv[d['t'].astype(int)]; P = v[un].copy()
E = Counter(tuple(sorted((f[a], f[b]))) for f in T for a, b in ((0, 1), (1, 2), (2, 0)) if f[a] != f[b]); A = np.array(list(E)); B = np.array([e for e, k in E.items() if k == 1]); bord = np.zeros(n, bool); bord[B.ravel()] = True
def voisins(e): L = np.zeros((n, n)); L[e[:, 0], e[:, 1]] = L[e[:, 1], e[:, 0]] = 1; return L
M = voisins(A); Mb = voisins(B); M[bord] = Mb[bord]; M /= np.maximum(M.sum(1, keepdims=True), 1); k = (1 - doux(P[:, 1], .86, .92))[:, None]                      # (le bord ne suit que le bord ; la ceinture reste)
J = np.zeros((n, int(d['j'].max()) + 1)); np.add.at(J, (np.repeat(np.arange(n), 4), d['j'][un].astype(int).ravel()), d['w'][un].astype(float).ravel())
P0 = P.copy()
for _ in range(TOURS): P = P + .5 * k * (M @ P - P); P = P - .53 * k * (M @ P - P)
for _ in range(POIDS): J = J + .5 * k * (M @ J - J)
j = np.argsort(-J, 1)[:, :4]; w = np.take_along_axis(J, j, 1); w /= w.sum(1, keepdims=True)
c = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros((n, 3))
for i in range(3): np.add.at(N, T[:, i], c)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); q = N[inv]; q0 = d['n'].astype(float); q *= np.sign((q * q0).sum(1, keepdims=True) + 1e-9); kk = k[inv]; q = q * kk + q0 * (1 - kk); q /= np.linalg.norm(q, axis=1, keepdims=True)
print(NOM, ': les points bougent de', (np.linalg.norm(P - P0, axis=1) * 1000).max().round(1), 'mm au plus,', (np.linalg.norm(P - P0, axis=1) * 1000).mean().round(2), 'en moyenne')
d['v'] = P[inv].astype(d['v'].dtype); d['n'] = q.astype(d['n'].dtype); d['j'] = j[inv].astype(d['j'].dtype); d['w'] = w[inv].astype(d['w'].dtype); np.savez(f'{D}/{NOM}.npz', **d)
