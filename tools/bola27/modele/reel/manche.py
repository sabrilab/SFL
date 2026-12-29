"""La manche, à la longueur et à la largeur de l'image de Bola (29/12 : la manche descend aux deux tiers du bras, près du biceps ; la nôtre
s'arrêtait à 58 % et s'évasait en cloche : « une épaulette »). Le dernier tiers de la manche s'allonge jusqu'à `bout` ; de là, c'est un tube
droit, à 1 cm du bras, descendu de 2 mm : le dessus touche presque le bras, le jour est dessous, comme une vraie manche qui pend.
(Treizième jury : à 71 % et à 9 mm du bras, « trop longue et trop large, en cloche raide, on voit dedans ».)
(Quatorzième jury : à 6 mm du bras, « moulée sur le biceps, sans épaisseur de tissu, le bras se lit en tube » ; elle garde donc l'ouverture d'avant, 1 cm,
mais droite au lieu d'évasée ; bras levé, c'est le tissu qui la pose sur le bras, `tissu.js`.)
Le nuanceur lit la distance au bout (joueur-sculpte.js, `dM`) : les bandes gardent leur largeur. Changer `bout` ici, là, et dans tissu.js.
    python manche.py <dossier des pièces> [bout]   (réécrit maillot sur place)"""
import sys, numpy as np
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; BOUT = float(sys.argv[2]) if len(sys.argv) > 2 else .368; X0, X1, CY, CZ, RY, RZ, POSE = .300, .348, 1.411, -.035, .0595, .0680, .002
d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); n = d['n'].astype(float); s = np.where(v[:, 0] < 0, -1, 1); X = np.abs(v[:, 0]); assert X.max() < X1 + .001, 'déjà allongée'
t = np.clip((X - X0) / (X1 - X0), 0, 1); X2 = X + (BOUT - X1) * t * t * (2 - t); ex = 1 + (BOUT - X1) / (X1 - X0) * (4 * t - 3 * t * t)    # départ en douceur, pente égale au bout
ry = np.interp(X, [.29, .31, .33, .345], [.052, .054, .057, .059]); rz = np.interp(X, [.29, .31, .33, .345], [.058, .063, .064, .066])     # la manche d'avant, mesurée
k = doux(X2, .305, .350); sy = 1 + (RY / ry - 1) * k; sz = 1 + (RZ / rz - 1) * k
w = v.copy(); w[:, 0] = s * X2; w[:, 1] = CY + (v[:, 1] - CY) * sy - POSE * doux(X2, X0, BOUT); w[:, 2] = CZ + (v[:, 2] - CZ) * sz
n[:, 0] /= ex; n[:, 1] /= sy; n[:, 2] /= sz; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
print('manche : bout', np.abs(w[:, 0]).max().round(4), '; déplacé de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus')
d['v'] = w.astype(d['v'].dtype); d['n'] = n.astype(d['n'].dtype); np.savez(f'{D}/maillot.npz', **d)
