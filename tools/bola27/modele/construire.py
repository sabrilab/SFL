# REMPLACÉ le 29/12/2026 par reel/ (crampon.py, assembler.py) : ne plus écrire dans joueur.bin avec ce script, le nuanceur CRAMPONS lit maintenant un numéro de morceau dans l'ombre.
"""Construit un joueur : ses pièces, leurs os et la peinture de son visage. python3 construire.py <finesse en m> <dossier>"""
import sys, time, json
from formes import *; import corps as C, tete as T, cheveux as H, peau as K; from maille import *
h = float(sys.argv[1]); dossier = sys.argv[2]; seul = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None; t0 = time.time()
def miroir(M): V, X, N, ao = M; n = len(V); m = np.array([-1, 1, 1], F); return np.concatenate([V, V * m]), np.concatenate([X, X[:, ::-1] + n]), np.concatenate([N, N * m]), np.concatenate([ao, ao])
tet = lambda P: T.tete(P)
nuque = lambda V: np.minimum(np.maximum(.008 - C.encolure(V), np.where(V[:, 1] < 1.56, C.maillot(V, 0) - .0005, 1)), np.minimum(V[:, 1] - 1.385, np.where(V[:, 1] < 1.56, .084 - np.abs(V[:, 0]), 1)))
def sous(P): return np.minimum(T.tete(P, oreilles=False), 9)
PIECES = {
 'tete': lambda: (tet, (-.105, 1.37, -.11), (.105, 1.79, .16), h * .42, None, [nuque], ['Ch38_Body'], None),
 'cheveux': lambda: (H.boucles(pas=.0092, rayon=.0060, gros=.0036, haut=.0080, degrade=(1.674, 1.722)), (-.10, 1.58, -.11), (.10, 1.83, .15), h * .42, None, [lambda V: T.tete(V, cou_=False) + .0030], ['Ch38_Body'], None),
 'bras': lambda: (C.bras, (.24, 1.33, -.11), (.90, 1.49, .07), h * .5, miroir, [lambda V: V[:, 0] - .300], ['Ch38_Body', 'Ch38_Shirt'], None),
 'jambe': lambda: (C.jambe, (.03, .38, -.11), (.22, .78, .13), h * .8, miroir, [lambda V: V[:, 1] - .405, lambda V: .745 - V[:, 1]], ['Ch38_Body', 'Ch38_Socks'], None),
 'bas': lambda: (C.bas_, (.05, .06, -.11), (.22, .46, .09), h * .7, miroir, [lambda V: V[:, 1] - .080, lambda V: .437 - V[:, 1]], ['Ch38_Body', 'Ch38_Socks', 'Ch38_Shoes'], .003),
 'maillot': lambda: (C.maillot, (-.38, .88, -.16), (.38, 1.55, .16), h * .8, None, [lambda V: V[:, 1] - .930, lambda V: .338 - np.abs(V[:, 0]), C.encolure], ['Ch38_Shirt', 'Ch38_Shorts'], .0030),
 'crampons': lambda: (C.crampon, (.085, -.004, -.108), (.225, .108, .186), h * .32, miroir, [], ['Ch38_Shoes'], None),
 'short': lambda: (C.short, (-.25, .56, -.14), (.25, 1.01, .15), h, None, [lambda V: V[:, 1] - .605, lambda V: .975 - V[:, 1]], ['Ch38_Shirt', 'Ch38_Shorts'], .0035)}
entete, blocs = {}, []; o = 0
for nom, f in PIECES.items():
    cache = f'/tmp/av/bake/np-{nom}.npz'
    if seul and nom not in seul: Z = np.load(cache); V, X, N, ao, si, sw = (Z[k] for k in ('V', 'X', 'N', 'ao', 'si', 'sw'))
    else:
        f, a, b, pas, mir, coupes, src, ourlet = f(); V, X, N = mailler(f, a, b, pas); M = (V, X, N, ombre(f, V, N))
        for c in coupes: M = trancher(M, c)
        if ourlet: M = ourler(M, ourlet, .004)
        if mir: M = mir(M)
        V, X, N, ao = M; si, sw = os_de(V, src, .030 if nom in ('maillot', 'short') else .010); np.savez(cache, V=V, X=X, N=N, ao=ao, si=si, sw=sw); print(nom, len(V), len(X), round(time.time() - t0, 1), flush=True)
    entete[nom] = [o, len(V), len(X)]
    for q, t in ((V, F), (N, F), (ao, F), (si, np.uint8), (sw, F), (X, np.uint32)): q = np.ascontiguousarray(q, t).tobytes(); blocs.append(q); o += len(q)
j = json.dumps(entete).encode(); j += b' ' * (-len(j) % 4)
open(dossier + '/joueur.bin', 'wb').write(np.uint32(len(j)).tobytes() + j + b''.join(blocs))
if not seul or 'peau' in seul:
    for n, i in zip(('face', 'cote'), K.peindre((.86, .655, .530), (.058, .046, .040))): i.save(f'{dossier}/peau-{n}.png')
print('fini', round(time.time() - t0, 1))
