"""Le col du maillot suit le cou (29/12, fil avatar : le cou s'amincit de 10 %, « cou trop large, cylindrique » ; sur l'image de Bola il fait 0,68 de la
largeur du visage). Autour de l'axe du cou (x = 0, z = −0,010, vertical en pose de liaison), le haut du maillot se resserre : rien sous y = 1,42 ni au-delà de
12,5 cm de l'axe (les épaules et la manche ne bougent pas), le facteur entier sur les côtés et à la nuque, un tiers à la pointe du V, qui reste posée sur le torse.
    python col.py <dossier des pièces> [facteur=0.90]   (réécrit maillot.npz et affiche les points de BORD_COL, à poser dans personnage-bola.js)
Le cou et le col doivent partir ensemble : `COU_FIN` (traitsStudio, fil avatar) et ce facteur disent la même chose."""
import sys, numpy as np
D = sys.argv[1]; FACT = float(sys.argv[2]) if len(sys.argv) > 2 else .90; AXE = -.010
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def col(v):
    x, y, z = np.asarray(v, float).T; k = 1 - (1 - FACT) * doux(y, 1.42, 1.485) * (1 - doux(np.hypot(x, z - AXE), .085, .125)); return np.stack([x * k, y, AXE + (z - AXE) * k], 1)
def tourner(f, v, n, h=1e-4):                                            # les normales suivent la déformation : n' = J⁻ᵀ n
    J = np.stack([(f(v + h * e) - f(v - h * e)) / (2 * h) for e in np.eye(3)], 2); m = np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), n); return m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12)
BORD_COL = [[0.0000, 1.4454, 0.0790], [0.0114, 1.4528, 0.0700], [0.0221, 1.4618, 0.0603], [0.0319, 1.4722, 0.0510], [0.0408, 1.4829, 0.0422], [0.0492, 1.4936, 0.0331], [0.0567, 1.5036, 0.0218], [0.0615, 1.5110, 0.0078], [0.0635, 1.5140, -0.0078], [0.0620, 1.5138, -0.0238], [0.0555, 1.5112, -0.0388], [0.0447, 1.5066, -0.0506], [0.0315, 1.5017, -0.0587], [0.0167, 1.4981, -0.0640], [0.0000, 1.4962, -0.0668]]   # (le bord d'avant : celui de b9ef8cef)
if __name__ == '__main__':
    d = dict(np.load(f'{D}/maillot.npz')); v = d['v'].astype(float); w = col(v); d['n'] = tourner(col, v, d['n'].astype(float)); d['v'] = w; np.savez(f'{D}/maillot.npz', **d)
    print('maillot déplacé de', (np.linalg.norm(w - v, axis=1).max() * 1000).round(1), 'mm au plus,', int((np.linalg.norm(w - v, axis=1) > 1e-5).sum()), 'points sur', len(v))
    print('export const BORD_COL = [' + ', '.join('[' + ', '.join(f'{q:.4f}' for q in p) + ']' for p in col(BORD_COL)) + '];')
