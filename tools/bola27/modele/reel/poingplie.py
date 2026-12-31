"""Le poing de l'accueil (31/12/2026), posé sur la cuisse : sculpté comme on le voit, dans le plan de l'écran, au bout du bras plié (brasplie.py).
   Les jointures sont placées sur le poing de l'image de Bola : le dos de la main vers nous, la rangée des phalanges qui descend de gauche à droite, les quatre doigts repliés qui se posent sur le short.
   python3 tools/bola27/modele/reel/poingplie.py public/jeu/chars/sculpte/bras.bin [dossier où garder le maillage]      (numpy)
   écrit les deux pièces, « plie » et « poing », et affiche les lignes entre les doigts, que le nuanceur peint (joueur-sculpte.js).
   Repère : le zoom de brasplie.py (x, y en pixels, y vers le bas), la profondeur en mm vers la caméra."""
import sys, numpy as np
from mains import cone, doux, mailler, ombre
from brasplie import SC, CC, TC, S, NA, ECH, FF, PLAN, vers, lisse, sculpter, bras, ranger, ecrire, pli
DOIGTS = {  # la naissance du doigt, puis ses trois articulations ; les rayons (mm)
    'index': ([(378, 646, 84), (303, 692, 99), (287, 792, 90), (306, 808, 52)], (15.0, 14.0, 13.8, 12.0)),
    'majeur': ([(424, 676, 93), (353, 732, 112), (344, 812, 101), (360, 822, 62)], (15.4, 14.4, 14.0, 12.2)),
    'annulaire': ([(466, 712, 98), (404, 768, 117), (401, 820, 106), (412, 830, 68)], (15.2, 14.2, 13.8, 12.0)),
    'auriculaire': ([(508, 750, 94), (456, 804, 114), (459, 828, 105), (468, 836, 74)], (14.2, 13.4, 13.0, 11.2))}
# (la quatrième ligne affichée : la crête des articulations, sous laquelle les doigts sont dans l'ombre)
PLIS = [((416, 654), (326, 712)), ((460, 694), (376, 752)), ((502, 732), (428, 790))]  # les lignes entre les doigts, sur le dos de la main
POUCE = ([(452, 716, 40), (356, 712, 54), (282, 712, 68), (244, 752, 68)], (18, 15.5, 13.6, 12.2))
POIGNET, TAILLE = np.array([545, 671, 5.]), .89  # (jury 183, « une main trop grosse ») relevée sur l'image, puis ramenée d'un quatorzième autour du poignet
place = lambda p: POIGNET[:len(p)] + (np.array(p, float) - POIGNET[:len(p)]) * TAILLE
m = lambda p: np.array(p, float) / [ECH, ECH, 1000]
def axe(p):  # où l'on est le long du bras : la distance (pixels du zoom), le rayon et l'angle autour de son axe
    z = p[:, :2] * ECH; i = np.empty(len(p), int); C = CC[::6]
    for a in range(0, len(p), 40000): i[a:a + 40000] = ((z[a:a + 40000, None] - C[None]) ** 2).sum(-1).argmin(1) * 6
    i = np.minimum(i, len(SC) - 1); d = z - CC[i]; s = SC[i] + (d * TC[i]).sum(1); c = d @ np.eye(2); u = (c * np.stack([TC[i, 1], -TC[i, 0]], 1)).sum(1) / ECH; w = p[:, 2] - np.interp(s, S, FD)
    return s, np.hypot(u, w), np.arctan2(w, u)
from brasplie import FOND, cle, doux as adoucir
FD = adoucir(lambda x: cle(x, FOND), S, 26); X_, R_ = sculpter()
def tube(p):  # le poignet du bras, tel quel : il commence sous sa peau et finit juste au-dessus
    s, r, a = axe(p); q = np.clip(np.interp(s, S, np.arange(len(S))), 0, np.searchsorted(S, 384)); i = np.minimum(q.astype(int), len(S) - 2); f = q - i; b = (a % (2 * np.pi)) / (2 * np.pi) * NA; j = b.astype(int) % NA; g = b - np.floor(b); k = (j + 1) % NA
    R = (R_[i, j] * (1 - g) + R_[i, k] * g) * (1 - f) + (R_[i + 1, j] * (1 - g) + R_[i + 1, k] * g) * f; R = R + .0004 + .0008 * lisse(s, 356, 392)
    d = (r - R) * .9; e = np.maximum((s - 392) / ECH, 0); d = np.where(e > 0, np.hypot(np.maximum(d + .012, 0), e) - .012, d); return np.maximum(d, (326 - s) / ECH)
def champ(p):  # le poignet à sa taille, la main à la sienne
    W = m(POIGNET); return doux(tube(p), main(W + (p - W) / TAILLE) * TAILLE, .018)
def main(p, serre=.0026):
    d = np.full(len(p), 9.); W = m(POIGNET); D = {n: ([m(q) for q in P], np.array(r) / 1000) for n, (P, r) in DOIGTS.items()}
    for n, (P, r) in D.items(): b = W + (P[0] - W) * .12 + m(((P[0][0] - W[0]) * ECH * .10, (P[0][1] - W[1]) * ECH * .10, 0)); d = doux(d, cone(p, b, P[0] - m((0, 0, 6)), .0215, r[0] * 1.18), .020)
    for P, r in D.values(): d = doux(d, cone(p, W * .52 + P[0] * .48 + m((0, 0, 15)), P[0] - m((0, 0, 1)), .0165, r[0] * 1.04), .024)  # le dos de la main, bombé : il coule jusqu'aux doigts sans arête
    c = (D['majeur'][0][0] + D['annulaire'][0][0]) / 2; d = doux(d, cone(p, W + m((4, -4, 13)), W * .5 + c * .5 + m((0, 0, 14)), .0225, .0235), .022)  # et il part de l'avant-bras sans creux
    d = doux(d, doux(cone(p, m((582, 712, 18)), m((542, 752, 46)), .0200, .0215), cone(p, m((542, 752, 46)), m((496, 778, 79)), .0215, .0178), .010), .020)  # le tranchant de la main : le bord du dehors de l'avant-bras descend droit jusqu'à la cuisse
    d = doux(d, cone(p, m((330, 742, 62)), m((446, 800, 74)), .0225, .0200), .010)  # la paume, derrière les doigts repliés
    q, r = [m(x) for x in POUCE[0]], np.array(POUCE[1]) / 1000; t = np.full(len(p), 9.)
    for i in range(3): t = doux(t, cone(p, q[i], q[i + 1], r[i], r[i + 1]), .005)
    d = doux(d, t, .007); A = B = None
    for P, r in D.values():
        a = cone(p, P[0], P[1], r[0], r[1]); b = doux(cone(p, P[1], P[2], r[1], r[2]), cone(p, P[2], P[3], r[2], r[3]), .0035); A = a if A is None else doux(A, a, .013); B = b if B is None else doux(B, b, serre)
    L = list(D.values())
    for (P, r), (Q, s) in zip(L, L[1:]):  # la chair entre deux doigts serrés : il ne reste qu'une ligne sur le dos, un creux léger devant
        g = [(P[i] + Q[i]) / 2 - m((0, 0, z)) for i, z in enumerate((0, 1.5, 4.5, 3))]; A = doux(A, cone(p, g[0], g[1], .0135, .0115), .006); B = doux(B, cone(p, g[1], g[2], .0105, .0095), .004)
    d = doux(d, doux(A, B, .0045), .0100)
    for a, b in PLIS:  # un sillon fin, qui naît sur le dos de la main et se creuse vers l'articulation
        a, b = np.array(a, float), np.array(b, float); u = (b - a) / np.linalg.norm(b - a); z = p[:, :2] * ECH - a; l = z @ u / np.linalg.norm(b - a); e = np.abs(z @ [-u[1], u[0]]) / ECH; d = d + CREUX * np.exp(-(e / .0034) ** 2) * np.clip(l / .30, 0, 1) * np.clip((1.12 - l) / .12, 0, 1) * (p[:, 2] > .070)
    return d
CREUX = .0014
def faire(h=.0034):
    a, b = m((190, 540, -50)), m((650, 900, 150)); P, n, T = mailler(champ, a, b, h); s = axe(P)[0]; o = ombre(champ, P, n)
    T = T[~(s[T] < 350).all(1)]; q = np.unique(T); r = np.full(len(P), -1); r[q] = np.arange(len(q)); P, n, T, s, o = P[q], n[q], r[T], s[q], o[q]; k = lisse(s, 356, 392)
    X = vers(P * [ECH, ECH, 1]); g = vers((P + n * 1e-4) * [ECH, ECH, 1]) - X; g /= np.linalg.norm(g, axis=1, keepdims=True); return X, g, T, s, 1 - k * (1 - o ** 1.5), P * [ECH, ECH, 1]
def fondre(X, n, s, H, h, z):  # au poignet, les normales des deux pièces, moyennées à un centimètre près : aucun bourrelet ne se lit entre elles
    va, vh = s < 356, z > 352; Q, q = np.concatenate([X[va], H[vh]]), np.concatenate([n[va], h[vh]]); out = []
    for P, k, f in ((X, n, lisse(s, 270, 340)), (H, h, 1 - lisse(z, 362, 420))):
        r = k.copy()
        for i in np.flatnonzero(f > 0): e = np.exp(-((Q - P[i]) ** 2).sum(1) / .010 ** 2) * np.clip(q @ k[i] + .1, 0, 1); a = (e[:, None] * q).sum(0); a = k[i] * (1 - f[i]) + f[i] * a / np.linalg.norm(a); r[i] = a / np.linalg.norm(a)
        out.append(r)
    return out
def lignes():  # au repos : un point, la normale du plan qui porte la ligne et le regard, le sens et la longueur
    R, t = FF[3][:, :3], FF[3][:, 3]; r = lambda q: np.linalg.solve(R, vers(np.array(q, float)) - t); e = np.linalg.solve(R, PLAN[:, 2]); f = lambda v: ', '.join(f'{x:.4f}' for x in v)
    for a, b in [*PLIS, (DOIGTS['index'][0][1][:2], DOIGTS['auriculaire'][0][1][:2])]: A, B = r((*place(a), .1)), r((*place(b), .1)); u = B - A; l = np.linalg.norm(u); c = np.cross(u, e); print('PLI(', f'vec3( {f(A)} ), vec3( {f(c / np.linalg.norm(c))} ), vec3( {f(u / l)} ), {l:.4f} )')
    print('contact', [f(r(place(q) / [1, 1, 1000])) for q in ((300, 824, 75), (466, 848, 92))], 'dehors', f(e / np.linalg.norm(e)), 'bas', f((lambda v: v / np.linalg.norm(v))(np.linalg.solve(R, PLAN[:, 1]))))
if __name__ == '__main__':
    X, n, T, s = bras(); H, h, U, z, o, _ = faire(); nb, np_ = fondre(X, n, s, H, h, z); P, a, W, oo = ranger(X, nb); u = np.tile(np.arange(NA) * 2 * np.pi / NA, len(X) // NA); oo = np.maximum(oo, .85) * (1 - .50 * pli(s + 2, np.angle(np.exp(1j * u)), 38, 13));  # l'ombre du pli : douce sur le biceps, nette sur l'avant-bras
    Q, b, V, oh = ranger(H, np_, lisse(z, 350, 410)); k = lisse(z, 350, 385)
    a_, b_, c_ = (H[U[:, i]] for i in range(3)); U = U if (np.cross(b_ - a_, c_ - a_) * h[U[:, 0]]).sum() > 0 else U[:, ::-1]
    ecrire(sys.argv[1], {'plie': (P, a, W, oo, T), 'poing': (Q, b, V, oh * (1 - k) + o * k, U)}); lignes()
    if len(sys.argv) > 2: np.savez(f'{sys.argv[2]}/poingplie.npz', X=X, n=nb, T=T, H=H, h=np_, U=U, P=P, Q=Q)
