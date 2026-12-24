"""Le corps et la tenue, sculptés de zéro sur le squelette des animations (pose en T, mètres). Côté gauche du joueur : x > 0."""
from formes import *; import tete as T

def section(a, b, c0, r0, r1, n=2.0):
    """Une section (en travers d'un membre) : rayons r0 et r1, plus ou moins carrée."""
    q = (np.abs(a / r0) ** n + np.abs((b - c0) / r1) ** n + 1e-9) ** (1 / n); return (q - 1) * np.minimum(r0, r1)

# ── le bras et la main ──
_by = courbe([.14, .22, .28, .34, .41, .455, .50, .55, .61, .66, .70], [1.427, 1.425, 1.421, 1.419, 1.418, 1.418, 1.420, 1.421, 1.4215, 1.4195, 1.4150])
_bz = courbe([.14, .22, .34, .455, .55, .66, .70], [-.028, -.029, -.034, -.040, -.040, -.037, -.036])
_rh = courbe([.14, .22, .28, .34, .41, .455, .50, .55, .61, .66, .70], [.050, .0505, .0510, .0488, .0430, .0390, .0402, .0378, .0305, .0240, .0204])
_rl = courbe([.14, .22, .28, .34, .41, .455, .50, .55, .61, .66, .70], [.050, .0505, .0500, .0476, .0424, .0402, .0428, .0408, .0335, .0284, .0298])
DOIGTS = {'pouce': [(.700, 1.408, -.012), (.741, 1.391, .021), (.768, 1.374, .036), (.793, 1.361, .046)], 'index': [(.789, 1.409, .011), (.822, 1.405, .015), (.849, 1.396, .018), (.869, 1.383, .020)],
          'majeur': [(.795, 1.413, -.013), (.831, 1.409, -.011), (.861, 1.398, -.010), (.883, 1.383, -.009)], 'annulaire': [(.794, 1.414, -.036), (.826, 1.408, -.036), (.853, 1.396, -.035), (.873, 1.381, -.034)], 'auriculaire': [(.787, 1.413, -.057), (.813, 1.407, -.059), (.834, 1.397, -.059), (.850, 1.384, -.058)]}
GROS = {'pouce': (.0142, .0126, .0122, .0098), 'index': (.0116, .0106, .0098, .0082), 'majeur': (.0118, .0108, .0100, .0084), 'annulaire': (.0114, .0103, .0095, .0080), 'auriculaire': (.0102, .0092, .0085, .0071)}
def bras(P):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; cy, cz, rh, rl = _by(x), _bz(x), _rh(x), _rl(x); dy, dz = y - cy, z - cz; a = np.arctan2(dy, dz)
    g = lambda m, l: np.exp(-(((a - m + np.pi) % (2 * np.pi) - np.pi) / l) ** 2)
    R = 1 + 0.0  # les muscles : une bosse le long du membre, d'un côté
    m = .0068 * bosse(x, .382, .044) * g(.35, .75) + .0058 * bosse(x, .362, .050) * g(-2.5, .8) + .0050 * bosse(x, .235, .05) * g(1.5, 1.0)     # biceps, triceps, deltoïde
    m += .0062 * bosse(x, .515, .064) * g(.75, .70) + .0040 * bosse(x, .525, .050) * g(-1.2, .8) + .0035 * bosse(x, .520, .055) * g(2.5, .6) - .0022 * bosse(x, .545, .06) * g(1.75, .28) - .0020 * bosse(x, .38, .05) * g(1.35, .3)
    m += .0030 * bosse(x, .462, .014) * g(-2.75, .35) - .0030 * bosse(x, .455, .02) * g(.15, .5) + .0024 * bosse(x, .655, .012) * g(2.55, .35)   # le coude, son pli, l'os du poignet
    m += .0010 * bosse(x, .64, .045) * (g(-.95, .12) + g(-1.6, .12))                                                                             # les tendons
    m = m * 2.0 * doux(.300, .360, x); d = section(dz, dy, 0, rl + m, rh + m, 2.05); d = inter(np.maximum(d, .10 - x), x - .715, .02)
    # la paume, le dos de la main, le pouce, les doigts
    q = P - np.array((.738, 1.4125, -.0225), F); w = .0355 + .10 * np.clip(q[:, 0], -.05, .045); e = np.stack([np.abs(q[:, 0]) - .040, np.abs(q[:, 1] + 1.6 * q[:, 2] ** 2) - .0040, np.abs(q[:, 2]) - w + .012], 1)
    p = np.sqrt((np.maximum(e, 0) ** 2).sum(1)) + np.minimum(e.max(1), 0) - .0122; d = union(d, p, .030)
    d = union(d, ellipse(P, (.728, 1.4010, .0060), (.0300, .0145, .0165), tourne('y', 32)), .010); d = union(d, ellipse(P, (.735, 1.4020, -.0520), (.0310, .0095, .0095)), .010)
    main = d
    for k, o in DOIGTS.items():
        r = GROS[k]; f = tige(P, o[0], o[1], r[0], r[1]); f = union(f, tige(P, o[1], o[2], r[1], r[2]), .0025); f = union(f, tige(P, o[2], o[3], r[2], r[3]), .0025)
        for j in (1, 2): f = union(f, boule(P, np.array(o[j]) + (0, .0014, 0), r[j] * .90), .004)
        if k != 'pouce': tendon = tige(P, (.700, 1.4185, -.036 + (o[0][2] + .036) * .5), np.array(o[0]) + (0, .0035, 0), .0010, .0070); main = union(main, tendon, .012)
        u = np.array(o[3]) - np.array(o[2]); u /= np.linalg.norm(u); h = np.cross((0, 0, 1), u) if k != 'pouce' else np.array((.25, .80, .55)); h /= np.linalg.norm(h); l = np.cross(u, h); q = P - (np.array(o[3]) + h * r[3] * .92 - u * .0005).astype(F); q = np.stack([q @ u.astype(F), q @ h.astype(F), q @ l.astype(F)], 1)
        if k != 'pouce': f = creuse(f, ellipse(q, (0, .0006, 0), (.0070, .0014, r[3] * .78)), .0004)      # l'ongle, dans son lit, sauf au pouce : un ongle peint, plus net
        main = union(main, f, .0058 if k != 'pouce' else .009)
    return main

# ── la jambe ──
_jx = courbe([.06, .10, .15, .25, .35, .43, .50, .60, .72, .85, .95], [.147, .146, .145, .139, .133, .129, .126, .118, .107, .097, .090])
_jz = courbe([.06, .10, .15, .25, .35, .43, .50, .60, .72, .85, .95], [-.034, -.034, -.033, -.026, -.020, -.010, .000, .006, .012, .018, .020])
_jr = courbe([.06, .10, .15, .20, .27, .35, .41, .46, .51, .57, .65, .75, .85, .95], [.0300, .0290, .0302, .0345, .0440, .0515, .0505, .0480, .0502, .0535, .0590, .0680, .0830, .0850])
_jp = courbe([.06, .10, .15, .20, .27, .35, .41, .46, .51, .57, .65, .75, .85, .95], [.0390, .0370, .0362, .0392, .0495, .0575, .0550, .0520, .0552, .0585, .0650, .0750, .0890, .0900])
def jambe(P, plus=0.0):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; dx, dz = x - _jx(y), z - _jz(y); a = np.arctan2(dz, dx); g = lambda m, l: np.exp(-(((a - m + np.pi) % (2 * np.pi) - np.pi) / l) ** 2)
    m = .0070 * bosse(y, .575, .050) * g(2.35, .50) + .0060 * bosse(y, .610, .060) * g(.75, .55) - .0025 * bosse(y, .60, .06) * g(1.55, .25)              # le vaste interne, l'externe
    m += .0060 * bosse(y, .515, .022) * g(1.57, .50) + .0035 * bosse(y, .470, .012) * g(1.57, .28) - .0030 * bosse(y, .490, .010) * g(1.57, .6)          # la rotule, le tendon
    m += .0130 * bosse(y, .350, .052) * g(-2.45, .62) + .0105 * bosse(y, .372, .052) * g(-.75, .58) - .0025 * bosse(y, .33, .06) * g(-1.57, .22)          # le mollet en deux
    m += .0035 * bosse(y, .28, .13) * g(1.45, .22) - .0040 * bosse(y, .495, .03) * g(-1.57, .5) + .0045 * bosse(y, .095, .012) * (g(0, .35) + g(3.14, .35)) # le tibia, le creux du genou, les chevilles
    return section(dx, dz, 0, _jr(y) + m + plus, _jp(y) + m + plus, 2.08)

def bas_(P):
    y = P[:, 1]; a = np.arctan2(P[:, 2] - _jz(y), P[:, 0] - _jx(y)); ep = .0030 + .0026 * bosse(y, .425, .013) - .0009 * bosse(y, .410, .002) + .0007 * np.sin(y * 2 * np.pi / .0052) * doux(.408, .413, y) * 0.4 + .0016 * (bosse(y + .010 * np.sin(a * 2 + 1), .128, .006) + bosse(y + .008 * np.cos(a * 2), .152, .006) * .8 + bosse(y - .007 * np.sin(a + 2), .176, .007) * .6)
    return jambe(P, ep)

# ── le maillot ──
_mw = courbe([.80, .89, .965, 1.035, 1.105, 1.170, 1.23, 1.31, 1.38, 1.43, 1.465, 1.490, 1.508], [.153, .1510, .1465, .1415, .1395, .1450, .1595, .1755, .1740, .1530, .1265, .0900, .0300])
_mf = courbe([.80, .89, .965, 1.035, 1.105, 1.170, 1.23, 1.31, 1.38, 1.43, 1.465, 1.490, 1.508], [.115, .1145, .1110, .1050, .1025, .1070, .1140, .1200, .1040, .0780, .0530, .0300, .0040])
_md = courbe([.80, .89, .965, 1.035, 1.105, 1.170, 1.23, 1.31, 1.38, 1.43, 1.465, 1.490, 1.508], [-.119, -.117, -.105, -.0850, -.0770, -.0860, -.1020, -.1130, -.1090, -.0980, -.0890, -.0740, -.0300])
_vy = courbe([.10, .15, .20, .26, .32, .37], [1.410, 1.411, 1.413, 1.417, 1.418, 1.417]); _vh = courbe([.10, .15, .20, .26, .32, .37], [.034, .039, .0440, .0505, .0575, .0595]); _vl = courbe([.10, .15, .20, .26, .32, .37], [.056, .059, .0610, .0600, .0585, .0590])
# les plis : (devant : 1, derrière : -1, x0, y0, x1, y1, largeur, hauteur) ; ils partent des aisselles, tirent à peine en travers du ventre (24/12 : ses images ont un tissu calme à la taille), tombent à l'ourlet
PLIS = [(1, .165, 1.345, .075, 1.285, .0095, .0045), (1, .160, 1.315, .060, 1.215, .0100, .0042), (1, -.165, 1.345, -.070, 1.300, .0095, .0045), (1, -.162, 1.310, -.055, 1.195, .0105, .0044),
        (1, .150, 1.250, .050, 1.120, .0110, .0022), (1, -.150, 1.235, -.065, 1.105, .0110, .0022), (1, .140, 1.115, -.010, 1.060, .0100, .0014), (1, -.142, 1.090, .030, 1.030, .0100, .0014), (1, .150, 1.040, .020, .985, .0110, .0014), (1, -.150, 1.015, -.030, .950, .0110, .0014), (1, .155, .965, .050, .915, .0110, .0012), (1, -.158, .940, -.070, .890, .0110, .0012),
        (1, .095, .930, .110, .850, .0120, .0040), (1, -.050, .930, -.040, .850, .0130, .0036), (1, -.120, .900, -.135, .850, .0110, .0036), (1, .030, .915, .022, .850, .0120, .0030),
        (-1, .160, 1.340, .070, 1.250, .0110, .0044), (-1, -.160, 1.335, -.060, 1.240, .0110, .0044), (-1, .150, 1.130, .000, 1.060, .0120, .0029), (-1, -.150, 1.110, .010, 1.035, .0120, .0016), (-1, .150, 1.050, .020, 1.000, .0120, .0014), (-1, -.150, 1.020, -.010, .970, .0120, .0014), (-1, .080, .930, .095, .850, .0130, .0040), (-1, -.075, .930, -.090, .850, .0130, .0040), (-1, 0, .92, .005, .85, .013, .003)]
def plis(x, y, z, liste, large=1.0):
    h = np.zeros_like(x)
    for s, x0, y0, x1, y1, l, a in liste:
        vx, vy = x1 - x0, y1 - y0; L = np.hypot(vx, vy); t = ((x - x0) * vx + (y - y0) * vy) / (L * L); c = 0.10 * L * np.sin(np.clip(t, 0, 1) * np.pi); e = ((x - x0) * vy - (y - y0) * vx) / L + c; tt = np.clip(t, -.2, 1.2)
        v = np.exp(-(((tt - .42) / .40) ** 4)) * doux(0, .035, z * s); L2 = l * large * (0.8 + .5 * np.clip(t, 0, 1)); h += a * v * (np.exp(-np.where(e > 0, e / L2, e / (L2 * .62)) ** 2) - .55 * np.exp(-((e + 1.75 * L2) / (L2 * .9)) ** 2))
    return h
def maillot(P, fin=1.0):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.sqrt(x * x + 1e-8); w, f, b = _mw(y), _mf(y), _md(y); c = .010 - .024 * doux(1.38, 1.46, y); dz = z - c; e = np.where(dz > 0, f - c, c - b)
    n = 2.35; q = ((ax / w) ** n + np.abs(dz / e) ** n + 1e-9) ** (1 / n); d = (q - 1) * np.minimum(w, e)
    r = np.where(dz > 0, .0150 * bosse(ax, .074, .046) * bosse(y, 1.318, .052) - .0045 * bosse(ax, .074, .055) * bosse(y, 1.235, .030) - .0050 * bosse(ax, 0, .022) * bosse(y, 1.32, .06) - .0025 * bosse(ax, 0, .018) * bosse(y, 1.16, .09),
                 .0110 * bosse(ax, .086, .045) * bosse(y, 1.345, .060) - .0085 * bosse(ax, 0, .024) * bosse(y, 1.22, .16)); d = d - r
    s = section(z + .030, y - _vy(ax), 0, _vl(ax), _vh(ax), 2.05); s = np.maximum(s, np.maximum(ax - .40, .06 - ax)); s = s - .0040 * bosse(ax, .230, .05) * doux(-.04, .05, y - _vy(ax)) * .4
    d = union(d, s, .058)
    h = .74 * plis(x, y - .037 * doux(1.22, 1.06, y), z, PLIS, 2.05) * doux(.21, .15, ax)
    # les manches : trois plis qui tournent sous le bras, un tombé à l'ourlet
    a = np.arctan2(y - _vy(ax), z + .03); sg = np.where(x > 0, 1, 1.35); v = doux(.17, .23, ax)
    h = h + .95 * v * (.0040 * np.exp(-((ax - .245 - .020 * np.sin(a * sg + .5)) / .0085) ** 2) * (.45 - .55 * np.sin(a)) + .0036 * np.exp(-((ax - .285 - .018 * np.sin(a + 2.0 * sg)) / .0090) ** 2) * (.5 - .5 * np.sin(a + .7)) + .0030 * np.sin(a * 3 + sg) * doux(.29, .345, ax))
    # le col : une bande fine en relief ; les bords cousus des manches et du bas
    e = encolure(P); d = d - .0020 * doux(-.004, .002, e) * doux(.0195, .0125, e) - .0008 * doux(.338, .3265, ax) * 0 - .0009 * doux(.951, .945, y) - .0009 * doux(.323, .329, ax)
    return d - fin * h
def encolure(P):
    """La distance (m) au bord de l'encolure : positive sur le tissu. Ronde derrière, en V doux devant."""
    ax, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; rond = (np.sqrt((ax / .076) ** 2 + ((z + .013) / np.where(z > -.013, .073, .063)) ** 2) - 1) * .068; rond = np.where(y < 1.36, .5, rond)
    v = (1.4175 + 1.00 * np.sqrt(ax * ax + 1e-5) - y) / 1.414 + .12 * doux(.015, -.025, z); return union(rond, v, .006) * 1 if False else np.minimum(rond, v)

# ── le short ──
_sw = courbe([.52, .58, .66, .74, .82, .90, .98], [.0930, .0935, .0940, .0930, .0820, .0690, .0600]); _sd = courbe([.52, .58, .66, .74, .82, .90, .98], [.0900, .0905, .0930, .0970, .1000, .1020, .0950]); _sx = courbe([.52, .58, .66, .74, .82, .90, .98], [.1150, .1130, .1085, .1020, .0925, .0860, .0800])
PLIS_S = [(1, .195, .820, .125, .700, .014, .0040), (1, .060, .800, .110, .690, .015, .0026), (1, .030, .770, .085, .700, .013, .0018), (1, .160, .700, .150, .570, .015, .0050), (1, .095, .680, .090, .570, .015, .0045), (1, .190, .640, .195, .57, .013, .004),
          (-1, .060, .790, .150, .740, .013, .0055), (-1, .050, .755, .130, .690, .013, .0050), (-1, .160, .690, .165, .570, .016, .0055), (-1, .095, .680, .085, .570, .016, .0055)]
def short(P, fin=1.0):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.sqrt(x * x + 1e-8); d = section(ax - _sx(y), z - .012, 0, _sw(y), _sd(y), 2.5); d = np.where(ax < .012, np.maximum(d, (.012 - ax) + d * 0 - .002 + np.where(y < .782, .003, -.02)), d)
    b = section(x, z - .010, 0, courbe([.75, .84, .92, .99], [.150, .168, .163, .155])(y), courbe([.75, .84, .92, .99], [.095, .116, .114, .102])(y), 2.4); b = inter(b, .802 - y, .030); d = union(d, b, .058)
    d = d - .010 * bosse(ax, .075, .05) * bosse(y, .885, .05) * doux(.02, -.06, z)
    d = d - .75 * fin * plis(ax, y - .025, z, PLIS_S, 1.35) * doux(.610, .655, y); return inter(d, np.where(y > .70, maillot(P, .3) + .0070 - .34 * np.maximum(.939 - y, 0), d - .11), .016)

# ── les crampons (23/12, Bola : « un truc plus fin, des crampons stylés, avec le logo Bola ») : bas, minces, la semelle à lames ──
_cz = [-.097, -.088, -.070, -.045, -.015, .020, .060, .100, .135, .158, .172, .178]
_cx = courbe(_cz, [.1425, .1425, .143, .144, .147, .152, .159, .165, .1690, .1700, .1695, .1690])          # l'axe du pied, qui s'ouvre
_cl = courbe(_cz, [.0110, .0215, .0285, .0305, .0288, .0292, .0360, .0408, .0385, .0310, .0205, .0085])        # demi-largeur
_ch = courbe(_cz, [.0660, .0810, .0890, .0875, .0850, .0775, .0620, .0495, .0420, .0372, .0325, .0285])       # le dessus
_cb = courbe(_cz, [.0190, .0165, .0150, .0155, .0200, .0205, .0160, .0140, .0155, .0180, .0215, .0245])       # la semelle
LACETS = [.022, .036, .050, .064, .077]
def crampon(P):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; dx = x - _cx(z); l, h, b = _cl(z), _ch(z), _cb(z); c = b + (h - b) * .34; r = np.where(y > c, h - c, c - b + .004); n = np.where(y > c, 2.05, 2.7)
    dx = dx + .006 * doux(.03, .075, y) * doux(.0, .05, z)                                                      # le cou-de-pied penche vers le dedans
    d = ((np.abs(dx) / l) ** n + (np.abs(y - c) / r) ** n + 1e-9) ** (1 / n); d = (d - 1) * np.minimum(l, r) * .92; d = np.maximum(d, np.maximum(z - .1755, -.0955 - z)); d = inter(d, b - y, .003)
    col = section(x - _jx(y), z - _jz(y) + .002, 0, .0352, .0432, 2.1); col = np.maximum(col, np.abs(y - .086 - .10 * np.maximum(-z - .055, 0)) - .0065) - .0012; d = union(d, col, .012)
    # la languette et les lacets ; la semelle, un filet en relief
    d = d - .0014 * doux(.0165, .0140, np.abs(dx)) * doux(.010, .018, z) * doux(.090, .082, z) * doux(.04, .05, y)
    for k in LACETS: Y = float(_ch(np.array([k]))[0]); X = float(_cx(np.array([k]))[0]) - .006 * float(doux(.03, .075, Y)); d = union(d, tige(P, (X - .0145, Y - .0052, k - .002), (X + .0145, Y - .0052, k + .002), .0014, .0014) if False else np.maximum(np.abs(np.sqrt((z - k - (x - X) * .10) ** 2 + (np.minimum(d, .004) - .0008) ** 2)) - .0021, np.abs(x - X) - .0145), .0010)
    d = d - .0021 * doux(.0110, .0085, y - b) * doux(-.001, .001, y - b) + .0011 * bosse(y - b, .0118, .0013) - .0016 * doux(-.052, -.060, z) * doux(.030, .036, y) * doux(.070, .062, y)    # la semelle déborde, une gorge au-dessus ; le contrefort du talon
    for a, c0, r0 in ((.137, .135, .0078), (.186, .120, .0078), (.140, .092, .0078), (.192, .082, .0078), (.166, .150, .0070), (.128, -.050, .0082), (.160, -.050, .0082), (.131, -.078, .0074), (.156, -.078, .0074)):
        q = P - np.array((a, 0, c0), F); t = np.clip((y - .002) / .020, 0, 1); d = union(d, np.maximum(np.sqrt(q[:, 0] ** 2 + (q[:, 2] / 1.55) ** 2) - r0 * (.50 + .50 * t), np.maximum(.0018 - y, y - .026)), .002)
    return d
