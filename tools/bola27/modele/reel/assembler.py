"""Remplace des pièces de joueur.bin par les nouvelles : le côté droit est le miroir du gauche, les os suivent la hauteur.
    python assembler.py <joueur.bin> <sortie.bin> <dossier des pièces> [pièces…]"""
import sys, numpy as np
from bin import lire, ecrire
from scipy.interpolate import PchipInterpolator as Pch
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
CUISSE, TIBIA, PIED, ORTEILS = 3, 4, 32, 33; MIROIR = {3: 5, 4: 6, 32: 35, 33: 36}
GENOU = Pch([.36, .395, .425, .455, .485, .515, .545, .575, .605, .65], [0, .03, .08, .17, .37, .66, .89, .975, .995, 1.])      # la part de la cuisse, mesurée sur la jambe d'avant (réglée en mouvement)
def os_jambe(v):
    y = v[:, 1]; c = GENOU(np.clip(y, .36, .65)); c = np.where(y > .65, 1, np.where(y < .36, 0, c)); t = doux(y, .098, .188); z = v[:, 2]; o = doux(z, .074, .124) * (1 - doux(y, .080, .110)); W = np.zeros((len(v), 4)); J = np.tile([CUISSE, TIBIA, PIED, ORTEILS], (len(v), 1))
    W[:, 0] = c; W[:, 1] = (1 - c) * t; W[:, 2] = (1 - t) * (1 - o); W[:, 3] = (1 - t) * o; return J, W
def quantifier(J, W): # en octets, la somme juste
    W = np.round(W / W.sum(1, keepdims=True) * 255); k = np.argmax(W, 1); W[np.arange(len(W)), k] += 255 - W.sum(1); J = np.where(W > 0, J, 0); i = np.argsort(-W, 1, kind='stable'); return np.take_along_axis(J, i, 1), np.take_along_axis(W, i, 1)
def piece(v, n, o, t, J, W, miroir=MIROIR):
    J, W = quantifier(J, W); D = np.vectorize(lambda q: miroir.get(int(q), 0))(J); D = np.where(W > 0, D, 0); VV = np.concatenate([v, v * [-1, 1, 1]]); NN = np.concatenate([n, n * [-1, 1, 1]]); TT = np.concatenate([t, t[:, ::-1] + len(v)]); a = VV.min(0); b = VV.max(0) - a
    return dict(n=len(VV), t=len(TT), a=a.tolist(), b=b.tolist()), [np.round((VV - a) / b * 65535), np.round(NN * 127), np.tile(o, 2), np.concatenate([J, D]), np.tile(W, (2, 1)), TT]
if __name__ == '__main__':
    E, R = lire(sys.argv[1]); D = sys.argv[3]; quoi = sys.argv[4:] or ['crampons', 'bas', 'jambe']
    for k in quoi:
        d = np.load(f"{D}/{'crampon' if k == 'crampons' else k}.npz"); v = d['v']; o = d['a'] if 'a' in d else np.round(d['o'] * 255); J, W = (d['j'], d['w']) if 'j' in d else os_jambe(v); m = {int(a): int(b) for a, b in d['miroir']} if 'miroir' in d else MIROIR
        if 'entier' in d: J, W = quantifier(J, W); a = v.min(0); b = v.max(0) - a; E[k] = dict(n=len(v), t=len(d['t']), a=a.tolist(), b=b.tolist()); R[k] = [np.round((v - a) / b * 65535), np.round(d['n'] * 127), o, J, W, d['t']]; print(k, len(v), len(d['t'])); continue   # (d'une pièce : les deux côtés ne se ressemblent pas)
        E[k], R[k] = piece(v, d['n'], o, d['t'], J, W, m); print(k, E[k]['n'], E[k]['t'])
    print(ecrire(sys.argv[2], E, R), 'octets')
