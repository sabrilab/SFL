"""Une pièce de joueur.bin, rouverte en npz pour la retoucher (le chemin inverse d'assembler.py, des deux côtés à la fois).
    python sortir.py <joueur.bin> <dossier> <pièce>…"""
import sys, numpy as np
from bin import lire
E, R = lire(sys.argv[1])
for k in sys.argv[3:]:
    p, n, a, j, w, t = R[k]; e = E[k]; v = np.asarray(p, float).reshape(-1, 3) / 65535 * np.array(e['b']) + np.array(e['a']); n = np.asarray(n, float).reshape(-1, 3); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); w = np.asarray(w, float).reshape(-1, 4)
    np.savez(f'{sys.argv[2]}/{k}.npz', v=v, n=n, a=np.asarray(a, float).ravel(), t=np.asarray(t).reshape(-1, 3).astype(np.int64), j=np.asarray(j).reshape(-1, 4).astype(int), w=w / w.sum(1, keepdims=True), entier=True); print(k, len(v), 'points', len(t), 'triangles')
