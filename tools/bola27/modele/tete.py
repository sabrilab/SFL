"""La tête et le cou, sculptés de zéro d'après les cinq images de Bola. Repères (m) : yeux y 1,6495 et x 0,0325 ; bouche 1,579 ; menton 1,53."""
from formes import *

OEIL = (0.0325, 1.6495, 0.0925); R_OEIL = 0.0145
haut_paupiere = courbe([0.0175, 0.021, 0.026, 0.032, 0.039, 0.0445, 0.0485], [1.6464, 1.6487, 1.6509, 1.6522, 1.6523, 1.6511, 1.6492])
bas_paupiere = courbe([0.0175, 0.021, 0.026, 0.032, 0.039, 0.0445, 0.0485], [1.6460, 1.6450, 1.6443, 1.6440, 1.6444, 1.6459, 1.6487])
cou_x = courbe([1.40, 1.45, 1.49, 1.54, 1.60], [0.075, 0.062, 0.0560, 0.0555, 0.0580])
cou_z = courbe([1.40, 1.45, 1.49, 1.54, 1.60], [0.066, 0.058, 0.0560, 0.0560, 0.0600])
cou_c = courbe([1.40, 1.45, 1.49, 1.54, 1.60], [-0.028, -0.016, -0.0050, 0.0040, 0.0060])

def levre_z(ax): return 0.1128 - 8.5 * ax * ax

# la tête vue de face (demi-largeur), et son profil devant et derrière, du menton au front
larg = courbe([1.515, 1.530, 1.545, 1.560, 1.580, 1.600, 1.625, 1.650, 1.680, 1.720], [0.0185, 0.0250, 0.0360, 0.0465, 0.0562, 0.0628, 0.0685, 0.0715, 0.0725, 0.0640])
devant = courbe([1.515, 1.527, 1.540, 1.557, 1.580, 1.602, 1.630, 1.650, 1.668, 1.690, 1.720], [0.0980, 0.1080, 0.1130, 0.1080, 0.1115, 0.1105, 0.1070, 0.1050, 0.1105, 0.1085, 0.0960])
derriere = courbe([1.515, 1.560, 1.600, 1.640, 1.680, 1.720], [-0.030, -0.048, -0.062, -0.072, -0.072, -0.062])
carre = courbe([1.515, 1.545, 1.580, 1.620, 1.660, 1.720], [2.0, 1.95, 2.05, 2.25, 2.45, 2.3])

def visage(ax, y, z):
    w, f, r, n = larg(y), devant(y), derriere(y), carre(y); c = 0.024; dz = z - c; p = np.where(dz > 0, dz / (f - c), dz / (r - c)); n = np.where(dz > 0, n, 2.1)
    q = ((ax / w) ** n + np.abs(p) ** n + 1e-9) ** (1 / n); d = (q - 1) * np.where(dz > 0, w * 0.92, w)
    bas = (1.5285 + 0.40 * np.clip(0.100 - z, -0.05, 0.2) - y) * 0.93 - 0.10 * ax; d = inter(d, bas, 0.012); return inter(d, y - 1.700, 0.03)

def cou(P, ax):
    y, z = P[:, 1], P[:, 2]; a, b, c = cou_x(y), cou_z(y), cou_c(y); q = np.sqrt((ax / a) ** 2 + ((z - c) / b) ** 2); d = (q - 1) * np.minimum(a, b)
    A = np.stack([ax, y, z], 1)
    d = np.maximum(d, y - 1.610)
    d = union(d, tige(A, (0.0580, 1.605, -0.012), (0.0130, 1.462, 0.0385), 0.0125, 0.0085), 0.013)   # le muscle de l'oreille au sternum
    d = union(d, tige(A, (0.0200, 1.575, -0.042), (0.0900, 1.410, -0.048), 0.0230, 0.0220), 0.034)   # le trapèze
    d = union(d, tige(A, (0.0160, 1.456, 0.0330), (0.1300, 1.470, -0.006), 0.0085, 0.0085), 0.020)   # la clavicule
    d = union(d, ellipse(A, (0, 1.515, 0.0500), (0.0100, 0.0140, 0.0100)), 0.014)                     # la pomme d'Adam
    d = creuse(d, boule(A, (0, 1.463, 0.0560), 0.0120), 0.018)
    t = ellipse(A, (0, 1.36, -0.012), (0.155, 0.112, 0.080)); return union(d, t, 0.05)                # le haut du torse

def tete(P, oreilles=True, cou_=True):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.sqrt(x * x + 1e-8); A = np.stack([ax, y, z], 1).astype(F)
    d = union(ellipse(A, (0, 1.6900, 0.0180), (0.0768, 0.0920, 0.0965)), visage(ax, y, z), 0.022)     # le crâne et la face
    d = union(d, tige(A, (0.0560, 1.5720, 0.0180), (0.0140, 1.5385, 0.0960), 0.0085, 0.0110), 0.016)   # la mâchoire
    d = union(d, ellipse(A, (0, 1.5395, 0.1000), (0.0170, 0.0110, 0.0130)), 0.018)                    # le menton
    d = union(d, ellipse(A, (0.0430, 1.6220, 0.0720), (0.0190, 0.0090, 0.0170), tourne('y', -38)), 0.026)  # la pommette
    d = union(d, ellipse(A, (0.0400, 1.6010, 0.0650), (0.0140, 0.0190, 0.0190), tourne('y', -30)), 0.030)   # le plein de la joue
    d = union(d, tige(A, (0.0110, 1.6630, 0.1056), (0.0500, 1.6690, 0.0808), 0.0082, 0.0070), 0.014)  # l'arcade
    d = creuse(d, ellipse(A, (0.0320, 1.6500, 0.1130), (0.0190, 0.0110, 0.0135)), 0.012)              # l'orbite
    d = creuse(d, boule(A, (0.0165, 1.6530, 0.1165), 0.0070), 0.010)
    # le nez : l'arête, le bout, les ailes, les narines
    zc = mele(.1285, .1060, np.clip((y - 1.6140) / .048, 0, 1)); dn = z - zc; ouv = np.clip(-dn, 0, .03); Q = np.stack([ax / (1 + 26 * ouv), y, zc + np.where(dn < 0, dn * .25, dn)], 1).astype(F)
    n = tige(Q, (0, 1.6620, 0.1055), (0, 1.6135, 0.1290), 0.0052, 0.0064)
    n = union(n, ellipse(A, (0, 1.6090, 0.1300), (0.0080, 0.0068, 0.0088)), 0.007)
    n = union(n, ellipse(A, (0.0098, 1.6066, 0.1175), (0.0050, 0.0056, 0.0100), tourne('y', 24)), 0.013)
    n = creuse(n, ellipse(A, (0.0062, 1.5992, 0.1205), (0.0030, 0.0028, 0.0056), tourne('y', 14)), 0.003)
    d = union(d, n, 0.0135)
    d = creuse(d, tige(A, (0, 1.6000, 0.1185), (0, 1.5905, 0.1190), 0.0034, 0.0040), 0.004)           # sous le nez
    # la barbe : une épaisseur
    d = d - epais_barbe * barbe(ax, y, z)
    # les lèvres (un peu moins larges que le masque)
    axm = ax; ax = ax * 1.10
    r = np.clip(1 - (ax / 0.0268) ** 2, 0, 1) ** .85; zl = levre_z(ax) - 0.03 * np.clip(ax - 0.0262, 0, 1) * 30
    yh = 1.5822 + 0.0016 * bosse(ax, 0.0062, 0.0036) - 0.0004 * (ax / 0.0272) ** 2; yb = 1.5752 + 0.0072 * (ax / 0.0272) ** 2
    lh = np.sqrt((y - yh) ** 2 + ((z - zl + 0.0008) * 0.9) ** 2) - (0.0005 + 0.0036 * r); lb = np.sqrt((y - yb) ** 2 + ((z - zl + 0.0012) * 0.95) ** 2) - (0.0006 + 0.0046 * r)
    ici = 0.02 * np.clip(ax - 0.0275, 0, 1) * 40; d = union(d, union(lh, lb, 0.0009) + ici, 0.0048)
    fente = np.sqrt((y - (1.5786 + 0.0036 * (ax / 0.0272) ** 2)) ** 2 + ((z - zl - 0.0045) * 0.28) ** 2) - 0.0007 * np.sqrt(np.clip(1.12 - (ax / 0.0285) ** 2, 0, 1)); d = creuse(d, np.where(ax < 0.0300, fente, fente + (ax - 0.03)), 0.0016)
    ax = axm
    d = creuse(d, boule(A, (0.0276, 1.5818, 0.1085), 0.0026), 0.008)                                  # la commissure
    d = creuse(d, ellipse(A, (0, 1.5605, 0.1190), (0.0140, 0.0035, 0.0045)), 0.012)                   # sous la lèvre
    # l'oeil : les paupières sont une coque posée sur le globe, ouverte en amande
    g = boule(A, OEIL, R_OEIL); h, b = haut_paupiere(ax), bas_paupiere(ax); m = (h + b) / 2; trou = np.where((ax > 0.0175) & (ax < 0.0485), np.abs(y - m) - (h - b) / 2, np.maximum(0.0175 - ax, ax - 0.0485) + np.abs(y - m) * 0.7)
    trou = np.maximum(trou, 0.09 - z)
    bourrelet = 0.0031 + 0.0008 * bosse(y, h + 0.0012, 0.0016) + 0.0005 * bosse(y, b - 0.001, 0.0014); d = union(d, g - bourrelet, 0.0065)
    pli = np.abs(y - (h + 0.0042 - 0.0010 * doux(0.036, 0.047, ax))); d = d + 0.0005 * bosse(pli, 0, 0.0009) * doux(0.017, 0.022, ax) * doux(0.052, 0.046, ax) * doux(0.085, 0.095, z)  # le pli
    d = creuse(d, trou * 0.8, 0.0011); d = np.where((g < 0.012) & (z > 0.07), np.maximum(d, -(g - 0.0003)), d)
    d = d - .0008 * sourcil(ax, y) * doux(.05, .07, z)
    if oreilles: d = union(d, oreille(A), 0.006)
    if cou_: d = union(d, cou(P, ax), 0.020)
    return d

_sy = courbe([.0095, .0180, .0300, .0420, .0500, .0565], [1.6586, 1.6614, 1.6654, 1.6680, 1.6664, 1.6612]); _se = courbe([.0095, .0180, .0300, .0420, .0500, .0565], [.0036, .0042, .0040, .0032, .0020, .0006])
def sourcil(ax, y):
    """1 dans le sourcil, 0 dehors."""
    e = _se(ax); return doux(1.25, .75, np.abs(y - _sy(ax)) / e) * doux(.0085, .0125, ax) * doux(.0570, .0540, ax)
epais_barbe = .0016
def barbe(X, Y, Z):
    """1 dans la barbe : favoris, mâchoire, menton, moustache ; elle s'arrête net sur la joue et sous la mâchoire."""
    haut = np.where(Z > .0, mele(1.640, 1.5810, doux(.004, .066, Z)), 1.70); joue = doux(.0035, -.0035, Y - haut) * doux(-.004, .010, Z) * doux(1.524, 1.542, Y + .16 * np.maximum(Z - .05, 0))
    mou = doux(.0022, -.0010, np.abs(Y - (1.5915 - 9. * X * X)) - (.0042 - .030 * X)) * doux(.037, .027, X) * (1 - .35 * np.exp(-(X / .0022) ** 2)) * (Z > .05); coin = np.exp(-((X - .0325) / .0050) ** 2) * doux(1.590, 1.578, Y) * (Z > .05)
    libre = np.exp(-(((X / .0255) ** 2 + ((Y - 1.5765) / .0130) ** 2) ** 2)); mouche = np.exp(-(X / .0065) ** 4 - ((Y - 1.5635) / .0050) ** 4)
    fav = doux(-.004, .003, Z) * doux(.027, .019, Z) * doux(1.615, 1.63, Y) * doux(1.695, 1.688, Y) * .92; joue = np.maximum(joue, fav); return np.clip(np.maximum(np.maximum(joue * (1 - libre), mou), np.maximum(coin * (1 - libre * .8), mouche * .8)), 0, 1)
def oreille(A):
    q = (A - np.array([0.0755, 1.6370, -0.0020], F)) * 1.09 @ np.array(tourne('y', -15), F).T @ np.array(tourne('x', -8), F).T; w, v, u = q[:, 0], q[:, 1], -q[:, 2]
    # le pavillon : un ovale plus large en haut, son ourlet, la conque, le lobe
    lu = 0.0155 + 0.10 * np.clip(v, -0.03, 0.03) * 0.9; e = np.sqrt(((u - 0.0030) / lu) ** 2 + (v / 0.0290) ** 2); ev = 0.0060 * np.clip((u + 0.012) / 0.028, 0, 1)
    w = w - ev; ourlet = np.sqrt(((e - 0.90) * 0.0185) ** 2 + (w - 0.0012) ** 2) - 0.0034; fond = np.maximum((e - 0.93) * 0.017, np.abs(w + 0.0018) - 0.0020)
    d = union(ourlet, fond, 0.003); anti = np.sqrt((np.sqrt(((u + 0.0005) / 0.0098) ** 2 + ((v + 0.002) / 0.0195) ** 2) - 0.92) ** 2 * 1.4e-4 + (w - 0.0004) ** 2) - 0.0023; d = union(d, np.where(u > -0.004, anti, anti + 0.004), 0.0025)
    d = creuse(d, ellipse(np.stack([w, v, u], 1), (0.0040, -0.0020, -0.0010), (0.0050, 0.0125, 0.0072)), 0.003)
    d = union(d, ellipse(np.stack([w, v, u], 1), (0.0008, -0.0265, -0.0035), (0.0034, 0.0078, 0.0068)), 0.004); d = union(d, ellipse(np.stack([w, v, u], 1), (0.0010, -0.0030, -0.0125), (0.0035, 0.0065, 0.0035)), 0.003); return d
