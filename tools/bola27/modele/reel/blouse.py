"""Le maillot blouse sur les hanches (30/12, l'image de Bola : chez les trois joueurs, le tissu retombe en un seul bourrelet, un peu au-dessus de l'ourlet, et le
bas du maillot repart droit dessous ; le nôtre descendait lisse, « moulé », pour tous les juges depuis le vingt-quatrième tour). Le bourrelet est dans la forme :
le tissu s'écarte de `gonfle` au-dessus de la ligne, rien dessous ; la ligne ondule autour du corps (`ligne`, la même dans MAILLOT, qui en peint l'ombre).
    python blouse.py <dossier des pièces> [gonfle=0.009]   (réécrit maillot.npz)"""
import sys, numpy as np
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
Y0 = .990; tour = lambda x, z: np.arctan2(x, z + .012)                                                             # 0 devant, π/2 du côté gauche du joueur, ±π dans le dos
ligne = lambda x, z: Y0 + 0.0190 * np.sin(tour(x, z) + 2.4) + .0070 * np.sin(2 * tour(x, z) + 1.2) + .0020 * np.sin(5 * tour(x, z) + 2.)
ampleur = lambda x, z: np.clip(.46 + .42 * np.sin(tour(x, z) + .9) + .18 * np.sin(3 * tour(x, z) + .4), .04, 1.)   # (trentième et trente et unième jurys : « une ceinture élastique ») en biais, franc devant à gauche, perdu à droite et dans le dos
def f(v, G):
    x, y, z = v.T; dy = y - ligne(x, z); k = G * ampleur(x, z) * doux(dy, -.022, .026) * (1 - doux(dy, .026, .120)) * (np.abs(x) < .23); r = np.maximum(np.hypot(x, z + .012), 1e-6)
    return np.stack([x + k * x / r, y - .35 * k, z + k * (z + .012) / r], 1)
def tourner(f, v, n, h=1e-4):
    J = np.stack([(f(v + h * e) - f(v - h * e)) / (2 * h) for e in np.eye(3)], 2); m = np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), n); return m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12)
if __name__ == '__main__':
    D = sys.argv[1]; G = float(sys.argv[2]) if len(sys.argv) > 2 else .009; d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); w = f(v, G); d['n'] = tourner(lambda q: f(q, G), v, d['n'].astype(float)); d['v'] = w; np.savez(f'{D}/maillot.npz', **d)
    print('blouse : déplacé de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus ;', int((np.linalg.norm(w - v, axis=1) > 1e-4).sum()), 'points')
