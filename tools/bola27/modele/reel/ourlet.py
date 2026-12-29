"""L'ourlet du short, net (29/12, douze jurys : « ourlets dentelés, en double couche », « une pointe de tissu qui pend à l'entrejambe »).
Le repli de l'ourlet avait été réduit à 26 points par jambe, contre une centaine pour le bord du dehors : il dépassait en dents. Il est
retiré (l'envers du tissu est déjà rendu dans l'ombre) ; le bord est lissé et reste droit (treizième jury : remonté de 2 cm côté entrejambe,
« l'ourlet remonte en encoche entre les jambes »). Et le bas de chaque jambe s'écarte de la cuisse : à 3 mm derrière et 7 mm devant, la
peau mordait sur l'ourlet dès que la cuisse pliait (« ourlets en dents de scie », les trois juges) ; il garde `jeu` partout.
    python ourlet.py <dossier des pièces> [jeu=0.012] [monte=0]   (réécrit short sur place ; lit jambe)"""
import sys, numpy as np
from collections import Counter, defaultdict
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; JEU = float(sys.argv[2]) if len(sys.argv) > 2 else .012; MONTE = float(sys.argv[3]) if len(sys.argv) > 3 else 0.; d = dict(np.load(f'{D}/short.npz')); v = d['v'].astype(float); t = d['t']
_, inv = np.unique(np.round(v * 2e4).astype(int), axis=0, return_inverse=True); T = inv[t]
def boucles(T):
    E = Counter(tuple(sorted(e)) for f in T for e in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0]))); G = defaultdict(set)
    for (a, b), n in E.items():
        if n == 1: G[a].add(b); G[b].add(a)
    vu, L = set(), []
    for s in list(G):
        if s in vu: continue
        c, f = [], [s]
        while f:
            i = f.pop()
            if i not in vu: vu.add(i); c.append(i); f += list(G[i])
        L.append(c)
    return L, G
y = np.zeros(inv.max() + 1); y[inv] = v[:, 1]; L, _ = boucles(T); repli = set(i for c in L if len(c) <= 40 and y[c].mean() < .70 for i in c); assert 40 <= len(repli) <= 60, len(repli)
garde = ~np.isin(T, list(repli)).any(1); t, T = t[garde], T[garde]; print('repli retiré :', (~garde).sum(), 'triangles')
# le bord du bas, lissé le long de sa boucle (la hauteur surtout)
L, G = boucles(T); p = np.zeros((inv.max() + 1, 3)); p[inv] = v; bas = [c for c in L if y[c].mean() < .70]; assert len(bas) == 2, [len(c) for c in L]
for k in range(8):
    q = p.copy()
    for c in bas:
        for i in c:
            if len(G[i]) == 2: m = p[list(G[i])].mean(0); q[i, 1] += .5 * (m[1] - p[i, 1]); q[i, [0, 2]] += (.25 if k < 3 else 0) * (m[[0, 2]] - p[i, [0, 2]])
    p = q
bord = np.zeros(len(p), bool); bord[[i for c in bas for i in c]] = True; v = np.where(bord[inv][:, None], p[inv], v)
X = np.abs(v[:, 0]); v[:, 1] += MONTE * doux(X, .105, .055) * doux(v[:, 1], .70, .615)
# le jeu autour de la cuisse : la distance de chaque point du bas à la peau, portée à `jeu` à l'ourlet (rien au-dessus de 0,72), droit depuis l'axe de la cuisse
from scipy.spatial import cKDTree
jb = np.load(f'{D}/jambe.npz'); jv = jb['v'].astype(float); P = jv[jb['t']]; uu = np.random.default_rng(1).random((len(P), 60, 2)); ff = uu.sum(2) > 1; uu[ff] = 1 - uu[ff]
pts = (P[:, None, 0] + uu[..., :1] * (P[:, None, 1] - P[:, None, 0]) + uu[..., 1:] * (P[:, None, 2] - P[:, None, 0])).reshape(-1, 3); pts = pts[(pts[:, 1] > .56) & (pts[:, 0] > 0)]
ys = np.linspace(.57, .66, 10); ax = np.array([[pts[np.abs(pts[:, 1] - y) < .008, 0].mean(), pts[np.abs(pts[:, 1] - y) < .008, 2].mean()] for y in ys])
A = np.abs(v) * [1, 0, 0] + v * [0, 1, 1]; dist, _ = cKDTree(pts).query(A); bas = doux(v[:, 1], .72, .65); pousse = np.maximum(0, JEU * bas - dist) * (bas > 0)
vo = defaultdict(set)
for a, b, c in inv[t]: vo[a] |= {b, c}; vo[b] |= {a, c}; vo[c] |= {a, b}
q = np.zeros(inv.max() + 1); np.maximum.at(q, inv, pousse)
for k in range(6): q = np.maximum(q, np.array([.5 * q[i] + .5 * np.mean([q[j] for j in vo[i]]) if vo[i] else q[i] for i in range(len(q))]))        # lissé, sans jamais passer sous le jeu voulu
cx = np.interp(v[:, 1], ys, ax[:, 0]); cz = np.interp(v[:, 1], ys, ax[:, 1]); rad = np.stack([np.abs(v[:, 0]) - cx, v[:, 2] - cz], 1); rad /= np.linalg.norm(rad, axis=1, keepdims=True) + 1e-9
v[:, 0] += np.sign(v[:, 0]) * rad[:, 0] * q[inv]; v[:, 2] += rad[:, 1] * q[inv]; print('jeu : poussé de', (q.max() * 1000).round(1), 'mm au plus ;', (q > 1e-4).sum(), 'points')
u = np.unique(t); r = np.full(len(v), -1); r[u] = np.arange(len(u)); print('short :', len(u), 'points', len(t), 'triangles ; ourlet', v[u, 1].min().round(4))
for k in ('v', 'n', 'a', 'j', 'w'): d[k] = (v.astype(d['v'].dtype) if k == 'v' else d[k])[u]
d['t'] = r[t].astype(d['t'].dtype); np.savez(f'{D}/short.npz', **d)
