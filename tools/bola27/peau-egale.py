"""
La peau du kit, égalisée (22/12).

  python3 -I tools/bola27/peau-egale.py <peau d'origine.webp> public/jeu/tetes

La texture de peau du kit Quaternius (CC0, voir tetes-kit.py) est peinte pour un autre éclairage que le nôtre : le front
et la nuque y sont jaunes, les joues et le cou orangés, les tempes grises. Multipliée par la teinte de peau d'un joueur,
elle donnait un visage plus jaune que ses bras, et une couture au menton (« ça manque de cohérence, surtout au niveau de
la jonction », Sabri, 22/12). Ici on enlève seulement les larges taches de couleur (les basses fréquences de la teinte, et
une partie de celles de la clarté) : les traits, les joues, le nez, les rides et les ombres peintes restent.

`peauMoy` de kit.json (la couleur que le jeu ramène à la teinte du joueur) est refait sur le visage seul, pesé par la
surface des triangles : la même teinte arrive donc au visage, aux oreilles et au cou. La sortie se refait toujours depuis
l'image d'origine (git show 51128dba:public/jeu/tetes/peau.webp), jamais depuis une image déjà égalisée.
"""
import json, os, sys
import numpy as np
from PIL import Image

ENTREE, OUT = sys.argv[1], sys.argv[2]
LARGE, TEINTE, CLARTE = 22, 0.93, 0.5   # la largeur des taches (px sur 512), ce qu'on en retire

def flou(x, s):
    n = int(3 * s); k = np.exp(-.5 * (np.arange(-n, n + 1) / s) ** 2).astype(np.float32); k /= k.sum()
    f = lambda c: np.convolve(c, k, 'valid')
    y = np.apply_along_axis(f, 0, np.pad(x, ((n, n), (0, 0)), 'edge'))
    return np.apply_along_axis(f, 1, np.pad(y, ((0, 0), (n, n)), 'edge')).astype(np.float32)

a = (np.asarray(Image.open(ENTREE).convert('RGB')) / 255.).astype(np.float32); lin = a ** 2.2
r, g, b = lin[..., 0], lin[..., 1], lin[..., 2]; lum = lin @ np.array([.3, .59, .11], np.float32)
# la peau : ni le gris des sous-vêtements, ni le rouge des lèvres et du nez, ni les yeux
chroma = a.max(-1) - a.min(-1)
peau = ((chroma > .1) & (r > g) & (g > b) & (r / np.maximum(g, 1e-3) < 3.0)).astype(np.float32)
LR, LB, LL = np.log(r / np.maximum(g, 1e-4) + 1e-6), np.log(b / np.maximum(g, 1e-4) + 1e-6), np.log(lum + 1e-4)
m = flou(peau, LARGE) + 1e-4
moy = [flou(q * peau, LARGE) / m for q in (LR, LB, LL)]
med = [float(np.median(q[peau > 0])) for q in (LR, LB, LL)]
nr, nb, nl = LR - TEINTE * (moy[0] - med[0]), LB - TEINTE * (moy[1] - med[1]), LL - CLARTE * (moy[2] - med[2])
G = np.exp(nl) / (.3 * np.exp(nr) + .59 + .11 * np.exp(nb))
f = np.clip(flou(peau, 2.0) * 1.4 - .2, 0, 1)[..., None]
sortie = lin * (1 - f) + np.stack([G * np.exp(nr), G, G * np.exp(nb)], -1) * f
img = (np.clip(sortie, 0, 1) ** (1 / 2.2) * 255).round().astype(np.uint8)
Image.fromarray(img).save(os.path.join(OUT, 'peau.webp'), quality=90)

# la teinte moyenne, sur le visage, les oreilles et le cou : le centre de chaque triangle, pesé par sa surface
CHEMIN = os.path.join(OUT, 'kit.json')
kit = json.load(open(CHEMIN)); brut = open(os.path.join(OUT, 'kit.bin'), 'rb').read(); T = kit['pieces']['tete']
P = np.frombuffer(brut, np.float32, T['n'] * 3, T['p']).reshape(-1, 3)
UV = np.frombuffer(brut, np.float32, T['n'] * 2, T['uv']).reshape(-1, 2)
I = np.frombuffer(brut, np.uint16, T['i'], T['ix']).reshape(-1, 3)
c, uv = P[I].mean(1), UV[I].mean(1)
aire = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1)
px = np.clip((uv * 511).round().astype(int), 0, 511); q = img[px[:, 1], px[:, 0]] / 255.
# (le crâne est sous les cheveux, le nez et les lèvres sont rouges exprès : hors de la moyenne)
bon = (peau[px[:, 1], px[:, 0]] > 0) & ((c[:, 1] < 0.02) | ((c[:, 2] > 0.02) & (c[:, 1] < 0.14)))
def mediane(v, w):
    o = np.argsort(v); s = np.cumsum(w[o]); return float(v[o][np.searchsorted(s, s[-1] / 2)])
avant, kit['peauMoy'] = kit['peauMoy'], [round(mediane(q[bon, i], aire[bon]), 4) for i in range(3)]
json.dump(kit, open(CHEMIN, 'w'), separators=(',', ':'))
print('teinte moyenne', avant, '->', kit['peauMoy'])
for nom, z in (('visage', (c[:, 2] > 0.05) & (c[:, 1] > 0.0) & (c[:, 1] < 0.09)), ('front', (c[:, 2] > 0.05) & (c[:, 1] > 0.1) & (c[:, 1] < 0.15)), ('nuque', (c[:, 2] < -0.03) & (c[:, 1] < 0.03)), ('gorge', (c[:, 2] > 0.0) & (c[:, 1] < -0.01)), ('oreilles', (abs(c[:, 0]) > 0.075) & (abs(c[:, 1] - 0.07) < 0.04))):
    z = z & (peau[px[:, 1], px[:, 0]] > 0); av = a[px[z, 1], px[z, 0]]; ap = q[z]
    print(nom, [round(255 * mediane(av[:, i], aire[z])) for i in range(3)], '->', [round(255 * mediane(ap[:, i], aire[z])) for i in range(3)])
