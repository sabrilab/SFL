"""La forme (comme chez un bottier) : le vrai pied du corps, posé dans le jeu, orteils réunis, adouci ; une distance signée sur une grille."""
import numpy as np, sys
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as flou, map_coordinates as lire
H = .0015; O = np.array([.060, -.006, -.125]); N = np.array([128, 160, 212])   # la grille : pas, coin, taille (x, y, z)
def forme(v, t):
    i = v[:, 1] < .27; F = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros_like(v); [np.add.at(n, t[:, k], F) for k in range(3)]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    G = np.stack(np.meshgrid(*[O[k] + H * np.arange(N[k]) for k in range(3)], indexing='ij'), -1).reshape(-1, 3).astype(np.float32)
    d, j = cKDTree(v[i]).query(G, k=1, workers=-1); q = G - v[i][j]; s = np.sign((q * n[i][j]).sum(1)); D = (d * np.where(s == 0, 1, s)).reshape(N)
    # les orteils réunis : gonflé de 11 mm puis dégonflé d'autant
    r = .011; g = edt(D > r) * H; A = edt(D <= r) * H; E = np.where(D <= r, r - A, r + g); C = np.minimum(D, E + 0 * D); C = flou(C, 1.6)
    # la forme descend droit jusqu'à la semelle : sous y1, l'empreinte la plus large
    y = O[1] + H * np.arange(N[1]); k1 = int(round((.0345 - O[1]) / H)); k0 = int(round((.028 - O[1]) / H)); bas = C[:, k0:k1 + 1, :].min(1)
    zz = O[2] + H * np.arange(N[2]); bout = np.clip((zz - .080) / .050, 0, 1)                # à la pointe, le mur est plus bas : le bout est un dôme, pas une boîte
    for k in range(k1): w = np.clip((k1 - 4.5 * bout - k) / 4, 0, 1); C[:, k, :] = np.where(w > 0, np.minimum(C[:, k, :], bas + (1 - w) * .004), C[:, k, :])
    # le bout : un arrondi de chaussure, plus la trace de chaque orteil ; l'empreinte se referme (vue de dessus), puis tout se lisse, de plus en plus vers la pointe
    z = O[2] + H * np.arange(N[2]); av = np.clip((z - .055) / .045, 0, 1); av = av * av * (3 - 2 * av); r2 = .040; P = np.pad(C, ((30, 30), (0, 0), (30, 30)), constant_values=.05); F2 = P.copy()
    for k in range(P.shape[1]):
        q = P[:, k, :]; dans = q < 0
        if not dans.any(): continue
        g = edt(~dans) * H <= r2; ferme = edt(g) * H > r2; e = np.where(ferme, -edt(ferme), edt(~ferme)) * H; F2[:, k, :] = np.minimum(q, np.maximum(e, q - .009))
    F2 = F2[30:-30, :, 30:-30]; C = C + (F2 - C) * av; D2 = flou(C, (6.0, 5.0, 6.0)); C = C + (D2 - C) * av
    # le talon : plein à mi-hauteur, il rentre sous la cheville
    zz = O[2] + H * np.arange(N[2]); tal = np.clip((-.066 - zz) / .025, 0, 1)[None, None, :] * np.exp(-((y - .046) / .020) ** 2)[None, :, None]; C = C - .0032 * tal
    return flou(C, (1.8, 1.8, 1.8))
class Champ:
    def __init__(self, C): self.C = C; self.g = np.gradient(C, H)
    def _u(self, p): return ((p - O) / H).T
    def f(self, p): return lire(self.C, self._u(p), order=1, mode='nearest')
    def n(self, p): g = np.stack([lire(q, self._u(p), order=1, mode='nearest') for q in self.g], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def pose(self, p, t, tours=12):                                     # sur la surface à t de la forme, au plus près
        p = p.copy()
        for _ in range(tours): p -= ((self.f(p) - t) * .9)[:, None] * self.n(p)
        return p
    def rayon(self, c, d, t, loin=.24, n=320):                          # du dedans vers dehors : là où l'on sort de la forme (le dernier passage)
        d = d / np.linalg.norm(d, axis=1, keepdims=True); k = np.linspace(0, loin, n); t = np.broadcast_to(t, len(c)); F = np.stack([self.f(c + d * q) for q in k], 1) - t[:, None]
        i = np.argmax(F > 0, 1); i = np.maximum(i, 1); a, b = F[np.arange(len(c)), i - 1], F[np.arange(len(c)), i]; q = k[i - 1] + (k[i] - k[i - 1]) * np.clip(-a / np.where(b - a == 0, 1, b - a), 0, 1); return c + d * q[:, None]
if __name__ == '__main__':
    d = np.load(sys.argv[1]); C = forme(d['v'], d['t']); np.save(sys.argv[2], C.astype(np.float32)); print(C.shape, C.min())
