"""Le vrai pli de la taille (30/12, l'image de Bola, les joueurs en blanc et en noir : le haut du maillot retombe en bourrelet par-dessus le bas, une dizaine de
centimètres au-dessus de l'ourlet, puis le bas repart en s'évasant). Le bourrelet de blouse.py restait mou : le maillage n'avait qu'un rang de points tous les 2 cm.
On coupe donc les triangles le long du pli (sept rangs neufs), le tissu du dessus déborde de `pli` et pend un peu, le bas repart dessous sans serrer et s'ouvre de
`jupe` à l'ourlet. Le bord est rond et le pli s'efface par endroits (`ampleur`) : net et tout autour, il a perdu (trente-neuvième jury : « deux maillots superposés »).
    python pli.py <dossier des pièces> [pli=0.0105] [jupe=0.007] [haut=1.018]   (à la place de blouse.py, après drape.py ; réécrit maillot.npz)"""
import sys, numpy as np
from blouse import doux, tour, tourner
D = sys.argv[1]; G, E, Y0 = [float(sys.argv[i]) if len(sys.argv) > i else q for i, q in ((2, .0105), (3, .007), (4, 1.018))]
ligne = lambda x, z: Y0 + .0170 * np.sin(tour(x, z) + 2.4) + .0080 * np.sin(2 * tour(x, z) + 1.2) + .0024 * np.sin(5 * tour(x, z) + 2.)   # la même dans MAILLOT
ampleur = lambda x, z: np.clip(.48 + .28 * np.sin(tour(x, z) + .9) - .30 * np.cos(2 * tour(x, z)) + .20 * np.sin(3 * tour(x, z) + .4), 0., 1.)
RANGS = (.034, .018, .007, -.003, -.011, -.020, -.034)
def couper(d, niveau):                                                                                            # un rang de points neufs là où dy = niveau
    v = d['v'].astype(float); s = v[:, 1] - ligne(v[:, 0], v[:, 2]) - niveau; s[np.abs(s) < .0012] = 0; dedans = np.abs(v[:, 0]) < .215; t = d['t'].astype(int); neufs = {}; P = {k: [] for k in ('v', 'n', 'a', 'j', 'w')}; N = len(v); T = []
    def milieu(i, j):
        c = (min(i, j), max(i, j))
        if c not in neufs:
            i, j = c; u = s[i] / (s[i] - s[j]); neufs[c] = N + len(neufs)
            for k in ('v', 'n', 'a'): P[k].append(d[k][i] * (1 - u) + d[k][j] * u)
            q = {}
            for m, f in ((i, 1 - u), (j, u)):
                for a, b in zip(d['j'][m], d['w'][m]): q[int(a)] = q.get(int(a), 0) + float(b) * f
            q = sorted(q.items(), key=lambda e: -e[1])[:4]; q += [(0, 0.)] * (4 - len(q)); z = sum(e[1] for e in q); P['j'].append([e[0] for e in q]); P['w'].append([e[1] / z for e in q])
        return neufs[c]
    for f in t:
        g = np.sign(s[f])
        if not dedans[f].all() or g.max() <= 0 or g.min() >= 0: T.append(f); continue
        if (g == 0).any(): k = int(np.argmin(np.abs(g))); a, b, c = np.roll(f, -k); m = milieu(b, c); T += [(a, b, m), (a, m, c)]; continue
        k = int(np.argmax(g != np.sign(g.sum()))); a, b, c = np.roll(f, -k); m, o = milieu(a, b), milieu(a, c); T += [(a, m, o), (m, b, c), (m, c, o)]
    for k in P:
        if P[k]: d[k] = np.concatenate([d[k], np.array(P[k]).astype(d[k].dtype)])
    d['t'] = np.array(T).astype(d['t'].dtype); return len(neufs)
def f(v):
    x, y, z = v.T; dy = y - ligne(x, z); a = ampleur(x, z) * (np.abs(x) < .23); r = np.maximum(np.hypot(x, z + .012), 1e-6)
    s = doux(dy, -.0195, .0118); haut = G * (1 - doux(dy, .006, .105)) ** 1.25 * s; bas = E * doux(-dy, .004, .085); k = (haut * a + bas * (1 - s)) * (np.abs(x) < .23); tombe = .0022 * a * np.exp(-(np.maximum(dy - .004, 0) / .022) ** 2) * s   # le bord du pli est rond
    return np.stack([x + k * x / r, y - tombe, z + k * (z + .012) / r], 1)
if __name__ == '__main__':
    d = dict(np.load(f'{D}/maillot.npz')); n0 = len(d['v'])
    for q in RANGS: couper(d, q)
    v = d['v'].astype(float); n = d['n'].astype(float); n /= np.linalg.norm(n, axis=1, keepdims=True); w = f(v)
    q = tourner(f, v, n, 4e-4)                                                                                    # la lumière vient de la formule, pas des facettes : « un pli sec et froissé »
    d['v'] = w.astype(d['v'].dtype); d['n'] = q.astype(d['n'].dtype); np.savez(f'{D}/maillot.npz', **d)
    print('pli :', n0, '->', len(v), 'points,', len(d['t']), 'triangles ; déplacé de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus')
