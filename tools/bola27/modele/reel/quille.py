"""Le mollet n'est plus une quille (30/12, jurys 26 à 28, tous les juges : « mollet en quille, cheville trop fine »). Mesuré sur le joueur en noir de l'image
de Bola : au plus fort, le mollet n'est pas plus large que le revers de la chaussette, et la cheville en fait 0,58 ; chez nous 1,16 et 0,53. La chaussette perd
donc de la largeur au mollet, en prend à la cheville et au revers, qui devient un vrai rebord. Rien ne bouge sous 11 cm (le col de la chaussure).
    python quille.py <dossier des pièces> [force=1] [revers=0.0030]   (réécrit bas.npz)"""
import sys, numpy as np
from scipy.interpolate import PchipInterpolator as Pch
from tubes import axe_x, axe_z
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; F = float(sys.argv[2]) if len(sys.argv) > 2 else 1.; REVERS = float(sys.argv[3]) if len(sys.argv) > 3 else .0030
LARGE = Pch([.060, .108, .130, .150, .180, .210, .260, .310, .355, .395, .430, .450, .500], [1., 1., 1.06, 1.15, 1.13, 1.07, .985, .925, .900, .915, .985, 1.03, 1.03])
def f(v):
    x, y, z = v.T; cx, cz = axe_x(np.clip(y, .06, .80)), axe_z(np.clip(y, .06, .80)); k = 1 + F * (LARGE(np.clip(y, .06, .50)) - 1); dx, dz = (x - cx) * k, (z - cz) * k
    r = np.maximum(np.hypot(dx, dz), 1e-6); b = REVERS * doux(y, .4490, .4575); return np.stack([cx + dx * (1 + b / r), y, cz + dz * (1 + b / r)], 1)
def tourner(f, v, n, h=1e-4):                                            # les normales suivent la déformation : n' = J⁻ᵀ n
    J = np.stack([(f(v + h * e) - f(v - h * e)) / (2 * h) for e in np.eye(3)], 2); m = np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), n); return m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12)
if __name__ == '__main__':
    d = dict(np.load(f'{D}/bas.npz')); v = d['v'].astype(float); w = f(v); d['n'] = tourner(f, v, d['n'].astype(float)); d['v'] = w; np.savez(f'{D}/bas.npz', **d)
    L = lambda q, y: np.ptp(q[np.abs(q[:, 1] - y) < .009, 0]) * 100
    print('chaussette : déplacée de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus ; largeur (cm) avant → après :', ' ; '.join(f'{q:.2f} {L(v, q):.1f} → {L(w, q):.1f}' for q in (.15, .21, .30, .36, .42, .48)))
