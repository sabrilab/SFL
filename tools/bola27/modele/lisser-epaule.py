"""(24/12) La crête de l'épaule du maillot : l'allègement y a laissé des triangles fins comme des aiguilles, dont l'ombre et la normale
sautaient d'un point à l'autre (des tirets sombres sur le noir). Chaque point y prend la moyenne de ses voisins à moins de 14 mm.
À passer une fois sur public/jeu/chars/sculpte/joueur.bin, après l'allègement (alleger.mjs) : python3 lisser-epaule.py [joueur.bin]"""
import json, struct, sys
from pathlib import Path
import numpy as np

fichier = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parents[3] / 'public/jeu/chars/sculpte/joueur.bin')
b = bytearray(fichier.read_bytes()); l = struct.unpack('<I', b[:4])[0]; E = json.loads(b[4:4 + l]); o = 4 + l
arrondi = lambda n: -(-n // 4) * 4
for nom, m in E.items():
    n = m['n']
    if nom != 'maillot':
        o += arrondi(n * 6) + arrondi(n * 3) + arrondi(n) + 2 * n * 4 + arrondi(m['t'] * 6); continue
    P = np.frombuffer(bytes(b[o:o + n * 6]), 'u2').reshape(-1, 3) / 65535 * m['b'] + m['a']; oN = o + arrondi(n * 6); oO = oN + arrondi(n * 3)
    N = np.frombuffer(bytes(b[oN:oN + n * 3]), 'i1').reshape(-1, 3) / 127; O = np.frombuffer(bytes(b[oO:oO + n]), 'u1').astype(float); N2, O2 = N.copy(), O.copy()
    for i in np.where((np.abs(P[:, 0]) > .085) & (np.abs(P[:, 0]) < .20) & (P[:, 1] > 1.42) & (N[:, 1] > .3))[0]:
        d = np.linalg.norm(P - P[i], axis=1); v = (d < .014) & (N @ N[i] > .4); w = (1 - d[v] / .014) ** 1 + .15
        q = (N[v] * w[:, None]).sum(0); N2[i] = q / np.linalg.norm(q); O2[i] = np.percentile(O[v], 70)
    b[oN:oN + n * 3] = np.round(N2 * 127).astype('i1').tobytes(); b[oO:oO + n] = np.round(O2).astype('u1').tobytes(); break
fichier.write_bytes(b)
