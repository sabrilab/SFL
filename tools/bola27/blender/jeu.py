"""La tête du joueur de base pour le jeu : python jeu.py <fichier de sortie>. Des pièces séparées (tête, yeux, sourcils, cils, coupes,
barbe), légères, à la pose de liaison, attachées aux os du footballeur. Les couleurs sont des parts de la peau ou du poil : le jeu les teinte.
Sortie : [u32 taille de l'en-tête][JSON { pièce: { n, t, a, b } }], puis par pièce : positions u16×3, normales i8×3, couleur u8×4 (racine de la
part / 1,6 ; l'ombre en alpha), os u8×4, poids u8×4, triangles u16×3, chaque bloc calé sur 4 octets (joueur-sculpte.js, lire)."""
import sys
from joueur import *
from coupes import *
OSI = [next(i for i, k in enumerate(OS['M']) if k.lower().endswith(n)) for n in ('head', 'neck', 'spine2')]

def alleger(o, n):
    appliquer(o); k = n / len(o.data.vertices)
    return reduire(o, k, use_symmetry=False)
def joindre(L):
    for o in L: appliquer(o)
    actif(L[0]); [o.select_set(True) for o in L]; bpy.ops.object.join(); return L[0]
def tri(o): o.data.calc_loop_triangles(); return np.array([t.vertices[:] for t in o.data.loop_triangles])
def normales(o):
    n = np.empty(len(o.data.vertices) * 3); a = o.data.attributes.get('fine'); a.data.foreach_get('vector', n) if a else o.data.vertices.foreach_get('normal', n); return n.reshape(-1, 3)
def ombres(P, N, T, n=72, portee=.09):
    """Le ciel vu de chaque point, le dessous compté pour moins."""
    g = (1 + 5 ** .5) / 2; i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); D = np.stack([np.sin(f) * np.cos(2 * np.pi * i / g), np.sin(f) * np.sin(2 * np.pi * i / g), np.cos(f)], 1); r = np.empty(len(P))
    for j, (p, q) in enumerate(zip(P, N)):
        c = D @ q; w = np.where(c > .05, c * (.65 + .35 * D[:, 2]), 0); o = Vector(p + q * .0008); r[j] = sum(w[k] for k in np.nonzero(w)[0] if T.ray_cast(o, Vector(D[k]), portee)[0] is None) / w.sum()
    return r
def globes():
    """Les deux yeux : des anneaux posés aux bords de la pupille et de l'iris, une couleur par anneau."""
    V, F, C, Nn = [], [], [], []; R = R_OEIL * ECHELLE; pas = [(0, .004, 1), (.205, .004, 1), (.225, .8, 0), (.35, 1.9, 0), (.43, .7, 0), (.47, .14, 0), (.50, .72, 1), (.75, .74, 1), (.97, .50, 1), (1., .42, 1, 0.), (.90, .36, 1, -1.)]                                      # (24/12, passe 17) le globe fait le tour : de trois quarts, un trou noir au coin du nez
    for s in (1, -1):
        c = monde(OEIL * [s, 1, 1]); o = len(V); m = 28
        for r, v, blanc, *d in pas:
            for k in range(m): a = 2 * math.pi * k / m; q = np.array([r * math.cos(a), r * math.sin(a), (d[0] if d else 1) * math.sqrt(1 - r * r)]); coin = abs(math.cos(a)) * max(0., r - .55) / .45 * (.34 if s * math.cos(a) < 0 else .15); V.append(c + R * q * [1 + coin, 1, 1] - np.array([0, 0, R * coin * (0 if s * math.cos(a) < 0 else .9)])); Nn.append(q); C.append((v, blanc))
        for i in range(len(pas) - 1):
            for k in range(m): a, b = o + i * m + k, o + i * m + (k + 1) % m; F += [(a, a + m, b + m), (a, b + m, b)]
    return np.array(V), np.array(Nn), np.array(F), np.array(C)
SORTIE = {}; FIN = 10000
def garder(nom, o, C, T, minimum=0.):
    """C : la part de couleur (linéaire) par point ; T : ce qui fait de l'ombre."""
    w = poser_tete(o, True); P, N, X = points(o), normales(o), tri(o); W = np.stack([*w, np.zeros(len(P))], 1); SORTIE[nom] = [versJeu(P), versJeu(N), np.asarray(C, float), W, X, o, minimum]; print(nom, len(P), len(X), flush=True)

vide(); PEAU = '#b9774c'; peau = np.array(lin(PEAU)[:3]); m = matiere('x', '#101010')
GO = gorge()
def nue():
    t = tete(1, GO); teindre(t, PEAU, coupe=None, ombre=0, bouche=False); return t
t3 = nue(); G = yeux()
S = alleger(joindre(sourcils(t3, m, epais=.0024)), 520); K = alleger(joindre(cils(t3, G, m)), 560)
H = {k: f(t3) for k, f in COUPES.items()}; seule = lambda x, y, z: 1 - lisse(np.abs(x) - .013 * lisse(y, -.022, .022), .018, .025)
H.update({'courte': barbe_nette(t3, 'courte', .0030, 900), 'pleine': barbe_nette(t3, 'pleine', .0072, 1000), 'bouc': barbe_nette(t3, 'bouc', .0052, 600, seule)}); OM, PO = ombre_barbe(t3)
LU = {'lunettes-epaisses': lunettes('le', .0285, .0215, .0026, 3.), 'lunettes-rondes': lunettes('lr', .0255, .0245, .0011, 2.), 'lunettes-fines': lunettes('lf', .0290, .0225, .0011, 2.6)}
gr = {k: np.ones((len(o.data.vertices), 3)) for k, o in (('sourcils', S), ('cils', K), *H.items(), *LU.items())}
from scipy.interpolate import PchipInterpolator                               # le sourcil : sa marque dans le vert, le travers des poils dans le bleu
q = versJeu(points(S)); q[:, 1] -= HAUT; q /= ECHELLE; p = np.array(SOURCIL); x = np.clip(np.abs(q[:, 0]), p[0, 0], p[-1, 0])
gr['sourcils'] = np.stack([np.ones(len(q)), np.full(len(q), 1.45), 1.6 * np.clip(.5 + .5 * (q[:, 1] - PchipInterpolator(p[:, 0], p[:, 1])(x)) / np.maximum(PchipInterpolator(p[:, 0], p[:, 2])(x), .0004), 0, 1) ** 2], 1)
for k, o in H.items():                                                      # le travers de la mèche, dans le bleu (coupes.py, peigner)
    a = o.data.attributes.get('brin')
    if a: b = np.empty(len(o.data.vertices)); a.data.foreach_get('value', b); gr[k][:, 2] = 1.6 * b ** 2
t0 = tete(0, GO); n0 = len(t0.data.vertices); P3, N3 = points(t3)[:n0], normales(t3)[:n0]; poser(t0, P3); teindre(t0, PEAU, coupe=None, ombre=0, bouche=False)   # les anneaux de l'artiste, posés sur la surface fine
J = versJeu(P3); J[:, 1] -= HAUT; J /= ECHELLE; X = np.abs(J[:, 0]); g = t0.vertex_groups.new(name='fin')          # le visage et l'oreille gardent tous leurs points, le reste s'allège
visage = (J[:, 2] > .040) & ((np.hypot((X - .034) / .026, (J[:, 1] - .0985) / .019) < 1) | (np.hypot(X / .024, (J[:, 1] - .054) / .016) < 1) | (np.hypot(X / .039, (J[:, 1] - .024) / .021) < 1)) & ~((J[:, 2] < .088) & (X < .024) & (J[:, 1] < .060)); oreille = (X > .072) & (J[:, 1] > .040) & (J[:, 1] < .0) & (J[:, 1] < .130) & (np.abs(J[:, 2]) < .05)
g.add([int(i) for i in np.nonzero(visage | oreille)[0]], 1., 'REPLACE'); print('gardés', visage.sum(), oreille.sum(), n0)
reduire(t0, FIN / n0, use_symmetry=False, vertex_group='fin', invert_vertex_group=True, vertex_group_factor=1000.); t3 = t0; C = np.empty(len(t3.data.vertices) * 4); t3.data.color_attributes['Col'].data.foreach_get('color', C); C = C.reshape(-1, 4)[:, :3] / peau
garder('tete', t3, C, None)
for k, o in (('sourcils', S), ('cils', K), *H.items(), *LU.items()): garder(k, o, gr[k], None)
garder('ombre', OM, PO, None)
V, N, F, CO = globes(); e = objet('globes', jeu(V), F); garder('yeux', e, np.stack([CO[:, 0], CO[:, 0], CO[:, 1]], 1), None); SORTIE['yeux'][1] = N
def bvh(L):
    P, X, d = [], [], 0
    for k in L: P.append(jeu(SORTIE[k][0])); X.append(SORTIE[k][4] + d); d += len(P[-1])
    return BVHTree.FromPolygons([tuple(p) for p in np.concatenate(P)], [tuple(int(i) for i in f) for f in np.concatenate(X)])
nus = bvh(['tete', 'yeux']); E, blocs = {}, b''
def bloc(a): b = a.tobytes(); return b + b'\0' * (-len(b) % 4)
for k, (P, N, C, W, X, o, _) in SORTIE.items():
    
    if k == 'tete':   # la lèvre du haut regarde un peu devant : elle prend la lumière au lieu d'un trait noir
        q = P.copy(); q[:, 1] -= 1.548125; q[:, 2] -= .003; q /= 1.075; f = lisse(q[:, 1], .0255, .0265) * (1 - lisse(q[:, 1], .031, .034)) * lisse(.034 - np.abs(q[:, 0]), 0, .006) * lisse(q[:, 2], .088, .100); N = N + np.array([0, 0, 1.1]) * f[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]
    A = ombres(jeu(P), jeu(N), nus if k in ('tete', 'yeux', 'sourcils', 'cils', 'ombre') or k in LU else bvh(['tete', k])); a, b = P.min(0), P.max(0) - P.min(0); w = np.round(W * 255).astype(int); w[:, 0] += 255 - w.sum(1)
    if k == 'tete': q = lisse(P[:, 1], 1.44, 1.52); A = A * q + 1 - q       # sous le col, l'ombre est celle du maillot
    E[k] = dict(n=len(P), t=len(X), a=[round(float(v), 6) for v in a], b=[round(float(v), 6) for v in b])
    blocs += bloc(np.round((P - a) / b * 65535).astype('<u2')) + bloc(np.round(np.clip(N, -1, 1) * 127).astype('i1')) + bloc(np.round(np.concatenate([np.sqrt(np.clip(C / 1.6, 0, 1)), np.clip(A, 0, 1)[:, None]], 1) * 255).astype('u1')) + bloc(np.tile(np.array([*OSI, 0], 'u1'), (len(P), 1))) + bloc(w.astype('u1')) + bloc(X.astype('<u2'))
j = json.dumps(E, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(sys.argv[1], 'wb').write(struct.pack('<I', len(j)) + j + blocs); print(len(j) + len(blocs))
