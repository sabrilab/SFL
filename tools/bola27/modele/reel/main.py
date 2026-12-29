"""La main plus pleine (29/12, quinze jurys face à l'image de Bola : « mains maigres aux doigts longs et fins », « poignets fins », « loin des mains
pleines de l'objectif »). Les doigts grossissent autour de leur os (`doigt`, 38 % ; à 20 %, on ne voyait rien), le pouce un peu moins, la paume
s'épaissit (`paume`, 18 %) et le poignet s'élargit (`poignet`, 14 %) ; aucune longueur ne change (les os ne bougent pas). La pose des doigts, elle,
est aux animations.
    python main.py <dossier des pièces> <os.json> [doigt=0.38] [paume=0.18] [poignet=0.14]   (réécrit bras sur place)"""
import sys, json, numpy as np
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D, OS = sys.argv[1], json.load(open(sys.argv[2])); DOIGT, PAUME, POIGNET = [float(sys.argv[i]) if len(sys.argv) > i else d for i, d in ((3, .38), (4, .18), (5, .14))]
d = dict(np.load(f'{D}/bras.npz')); v = d['v'].astype(float); J = d['j']; W = d['w'].astype(float); W /= W.sum(1, keepdims=True)
P = {o[0]: np.array(o[3:6]) for o in OS}; nom = {o[0]: o[1] for o in OS}; fils = {}
for o in OS:
    pere = [q[0] for q in OS if q[1] == o[2]]
    if pere: fils.setdefault(pere[0], []).append(o[0])
main = next(i for i, n in nom.items() if n.endswith('LeftHand')); avant = next(i for i, n in nom.items() if n.endswith('LeftForeArm'))
doigts = [i for i, n in nom.items() if 'LeftHand' in n and i != main]
def autour(a, b, gain, poids):
    """écarte de l'axe a→b, de `gain` × poids"""
    u = b - a; L = np.linalg.norm(u); u /= L; t = np.clip((v - a) @ u, -.4 * L, 1.6 * L); r = v - (a + t[:, None] * u); return r * (gain * poids)[:, None]
dv = np.zeros_like(v)
for i in doigts:
    f = fils.get(i); a = P[i]; b = P[f[0]] if f else a + (a - P[[k for k, l in fils.items() if i in l][0]])       # le dernier os : dans le prolongement
    w = (W * (J == i)).sum(1); dv += autour(a, b, DOIGT * (.75 if 'Thumb' in nom[i] else 1), w)
wm = (W * (J == main)).sum(1); cy = P[main][1] - .008; k = wm * doux(v[:, 0], P[main][0] - .01, P[main][0] + .05)
dv[:, 1] += (v[:, 1] - cy) * PAUME * k; dv[:, 2] += (v[:, 2] - P[main][2]) * PAUME * .5 * k
wp = ((W * (J == avant)).sum(1) + wm) * doux(v[:, 0], P[main][0] - .11, P[main][0] - .005) * doux(v[:, 0], P[main][0] + .045, P[main][0] + .005)
dv += autour(P[avant], P[main], POIGNET, wp)
w2 = v + dv; print('main : déplacé de', (np.linalg.norm(dv, axis=1).max() * 1000).round(1), 'mm au plus ;', int((np.linalg.norm(dv, axis=1) > 2e-4).sum()), 'points')
d['v'] = w2.astype(d['v'].dtype); np.savez(f'{D}/bras.npz', **d)
