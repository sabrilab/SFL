"""La tête du joueur de base : la topologie du kit (Quaternius, CC0 : de vraies boucles autour des yeux et de la bouche),
remodelée d'après les images de Bola, puis subdivisée. Repère de travail : celui du kit (le jeu, m, l'origine à l'os de la tête)."""
from outils import *

OEIL = np.array([.0338, .0985, .0800]); R_OEIL = .0152
ECHELLE, HAUT = .86, 1.5625  # du kit au corps

def lisse(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def tirer(P, c, r, d, sym=True):
    """L'édition proportionnelle de Blender : ce qui est à moins de r (par axe) du point c suit d ; des deux côtés."""
    c, r, d = (np.broadcast_to(np.asarray(v, float), 3) for v in (c, r, d))
    for s in ((1, -1) if sym and c[0] > .001 else (1,)):
        m = np.array([s, 1, 1]); k = 1 - lisse(np.linalg.norm((P - c * m) / r, axis=1), 0, 1); P += k[:, None] * d * m
def gonfler(P, c, r, e, sym=True, pivot=None):
    """Mise à l'échelle proportionnelle (e par axe) autour de c."""
    c, r, e = (np.broadcast_to(np.asarray(v, float), 3) for v in (c, r, e))
    for s in ((1, -1) if sym and c[0] > .001 else (1,)):
        m = np.array([s, 1, 1]); q = c * m; k = 1 - lisse(np.linalg.norm((P - q) / r, axis=1), .35, 1); P += k[:, None] * (P - q) * (e - 1)

def modeler(P):
    P = P.copy()
    # le crâne : moins carré en haut
    k = lisse(P[:, 1], .13, .21); P[:, 0] *= 1 - .07 * k * lisse(np.abs(P[:, 0]), .02, .08)
    # la mâchoire et le menton : plus francs
    tirer(P, (.060, .006, .030), (.040, .042, .055), (.0080, -.003, .003)); tirer(P, (.0, -.026, .098), (.040, .026, .035), (0, -.005, .004))
    tirer(P, (.020, -.024, .092), (.024, .022, .032), (.0040, -.001, .001))
    # les pommettes, le creux des joues
    tirer(P, (.054, .068, .070), (.026, .022, .034), (.0018, .001, .0025)); tirer(P, (.044, .046, .084), (.026, .024, .030), (.0010, .0006, .0030))
    # l'arcade, un peu plus lourde
    tirer(P, (.034, .119, .098), (.034, .013, .024), (0, .0004, .0026))
    # les yeux : plus grands, plus ouverts
    gonfler(P, (.0338, .0978, .092), (.026, .022, .030), (1.08, 1.06, 1.0)); tirer(P, (.0190, .0985, .094), (.010, .010, .020), (0, .0012, 0)); tirer(P, (.0490, .0985, .086), (.010, .010, .020), (0, -.0010, 0))
    # le nez : l'arête droite, les ailes dessinées
    tirer(P, (0, .078, .116), (.015, .030, .024), (0, 0, .0008)); gonfler(P, (0, .052, .118), (.027, .018, .030), (1.20, 1.10, 1.05)); tirer(P, (0, .053, .128), (.014, .012, .016), (0, .0006, .0016))
    # les lèvres : pleines
    gonfler(P, (0, .0215, .106), (.042, .022, .030), (1.06, 1.26, 1.0)); tirer(P, (0, .0115, .112), (.024, .010, .018), (0, 0, .0026)); tirer(P, (0, .0295, .114), (.022, .009, .018), (0, 0, .0020))
    # le cou : moins large au départ des trapèzes, la gorge du corps prend la suite
    k = lisse(-P[:, 1], -.012, .040) * lisse(-P[:, 2], -.06, .0); P[:, 0] *= 1 - .08 * k; P[:, 2] = np.where(P[:, 2] < -.014, -.014 + (P[:, 2] + .014) * (1 - .50 * k), P[:, 2])
    # la bouche fermée, un début de sourire au coin
    x, y, z = P.T; k = (1 - lisse(np.abs(x), .018, .0275)) * lisse(z, .090, .096); bas = (y < .0249) & (y > .004)
    P[bas, 1] += .0024 * (k * lisse(y, .006, .019))[bas]; haut = (y >= .0249) & (y < .034); P[haut, 1] -= .0014 * (k * lisse(y, .034, .028))[haut]
    tirer(P, (.0275, .0242, .093), (.013, .012, .018), (-.0010, .0016, -.0002))
    return P

def monde(P):
    P = P * ECHELLE; P[..., 1] += HAUT; return P

AXE = -.012
def prolonger(o, gorge, bas=1.352, tours=7):
    """Le cou descend jusque sous le maillot : le bord du kit, tiré anneau par anneau vers la gorge du corps (arbre, repère du jeu)."""
    b = bmesh.new(); b.from_mesh(o.data); E = [e for e in b.edges if e.is_boundary]; L = {v for e in E for v in e.verts}; suite = [next(iter(L))]; vu = {suite[0]}
    while True:
        n = [e.other_vert(suite[-1]) for e in suite[-1].link_edges if e.is_boundary and e.other_vert(suite[-1]) not in vu]
        if not n: break
        suite.append(n[0]); vu.add(n[0])
    J = versJeu(np.array([v.co[:] for v in suite])); A = np.arctan2(J[:, 0], J[:, 2] - AXE); R0 = np.hypot(J[:, 0], J[:, 2] - AXE); prec = suite
    for t in range(1, tours + 1):
        k = t / tours; ici = []
        for i in range(len(suite)):
            y = J[i, 1] + (bas - J[i, 1]) * k; d = Vector((math.sin(A[i]), 0, math.cos(A[i]))); h = gorge.ray_cast(Vector((0, y, AXE)), d)
            r = h[3] if h[0] and h[3] < .19 else None; r = R0[i] * (1 + .5 * k) if r is None else r; q = lisse(k, .0, .55); r = R0[i] * (1 - q) + r * q; ici.append(r)
        ici = np.array(ici); ici = (np.roll(ici, 1) + 2 * ici + np.roll(ici, -1)) / 4
        neuf = [b.verts.new(jeu(np.array([math.sin(A[i]) * ici[i], J[i, 1] + (bas - J[i, 1]) * k, AXE + math.cos(A[i]) * ici[i]]))) for i in range(len(suite))]
        for i in range(len(suite)): j = (i + 1) % len(suite); b.faces.new((prec[i], prec[j], neuf[j], neuf[i]))
        prec = neuf
    bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); o.data.update()

def tete(niveau=2, gorge=None):
    P, X = kit('tete'); P = modeler(P); o = objet('tete', jeu(monde(P)), X); actif(o)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.tris_convert_to_quads(face_threshold=.9, shape_threshold=.9); bpy.ops.object.mode_set(mode='OBJECT')
    g = o.vertex_groups.new(name='rond'); K = versJeu(points(o)); K[:, 1] -= HAUT; K /= ECHELLE; x, y, z = np.abs(K[:, 0]), K[:, 1], K[:, 2]   # les grands volumes, ronds et continus : ni les yeux, ni le nez, ni la bouche, ni l'oreille
    w = 1 - np.maximum.reduce([1 - lisse(np.hypot((x - .0338) / .030, (y - .0985) / .020), .7, 1.2), 1 - lisse(np.hypot(x / .026, (y - .058) / .036), .7, 1.2), 1 - lisse(np.hypot(x / .040, (y - .0235) / .021), .7, 1.2), lisse(x, .066, .074) * lisse(y, .030, .045) * lisse(.045 - z, 0, .010) * lisse(z, -.045, -.030)])
    for i, k in enumerate(w * lisse(z, -.06, .0) * lisse(y, -.05, -.02) * (1 - .62 * lisse(.020 - y, 0, .025) * lisse(z, .03, .07))): g.add([i], float(max(0, k)), 'REPLACE')
    m = o.modifiers.new('r', 'LAPLACIANSMOOTH'); m.vertex_group = 'rond'; m.iterations = 3; m.lambda_factor = .8; m.use_volume_preserve = True; appliquer(o)
    if gorge is not None: prolonger(o, gorge)
    if gorge is not None:  # la jonction, polie
        g = o.vertex_groups.new(name='cou'); J = versJeu(points(o))
        for i, k in enumerate(lisse(1.562 - J[:, 1] - .5 * np.maximum(J[:, 2], 0), .0, .030) * lisse(J[:, 1], 1.36, 1.40)): g.add([i], float(k), 'REPLACE')
        m = o.modifiers.new('p', 'SMOOTH'); m.vertex_group = 'cou'; m.iterations = 26; m.factor = .5
    if niveau: subdiviser(o, niveau); appliquer(o); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    return o

def yeux():
    r = []
    for s in (1, -1):
        c = jeu(monde(OEIL * [s, 1, 1])); bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=48, radius=R_OEIL * ECHELLE, location=c, rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.name = 'oeil'
        for p in o.data.polygons: p.use_smooth = True
        r.append(o)
    return r
def matiere_oeil(iris='#5a3418'):
    """L'œil peint dans son propre repère : l'axe z de la sphère regarde devant."""
    m = bpy.data.materials.new('oeil'); m.use_nodes = True; nt = m.node_tree; L = nt.links.new; p = nt.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = .06; p.inputs['Coat Weight'].default_value = 1.; p.inputs['Coat Roughness'].default_value = .02
    tc = noeud(nt, 'ShaderNodeTexCoord'); sx = noeud(nt, 'ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sx.inputs[0])
    a = noeud(nt, 'ShaderNodeCombineXYZ'); L(sx.outputs[0], a.inputs[0]); L(sx.outputs[1], a.inputs[1]); ln = noeud(nt, 'ShaderNodeVectorMath', operation='LENGTH'); L(a.outputs[0], ln.inputs[0])
    dv = noeud(nt, 'ShaderNodeMath', operation='DIVIDE'); L(ln.outputs['Value'], dv.inputs[0]); dv.inputs[1].default_value = R_OEIL * ECHELLE
    ra = noeud(nt, 'ShaderNodeValToRGB'); L(dv.outputs[0], ra.inputs[0]); e = ra.color_ramp.elements; I = np.array(lin(iris)[:3])
    e[0].position = 0; e[0].color = (.002, .002, .002, 1); e[1].position = 1; e[1].color = (.55, .42, .38, 1)
    for t, c in ((.205, (.002,) * 3), (.225, tuple(I * .75)), (.36, tuple(np.minimum(I * 2.0, 1))), (.435, tuple(I * .55)), (.47, tuple(I * .12)), (.50, (.74, .71, .68)), (.80, (.76, .70, .67))): n = e.new(t); n.color = (*c, 1)
    L(ra.outputs[0], p.inputs['Base Color']); return m

# ── les couleurs, point par point ──
def levres(x, y, z):
    """Ce qui est lèvre (0 à 1), l'arc de Cupidon compris."""
    a = np.abs(x) / .0275; q = np.sqrt(np.clip(1 - a ** 2.2, 0, 1)); h = .0245 + (.0064 + .0016 * np.exp(-((np.abs(x) - .0085) / .0045) ** 2) - .0010 * np.exp(-(x / .0035) ** 2)) * q ** .9; b = .0245 - .0108 * q
    return lisse(y, b - .0008, b + .0008) * lisse(-y, -h - .0007, -h + .0007) * (z > .084) * (a < 1)
def teindre(o, peau='#c98f68', levre=(.80, .49, .54), poil='#17110d', coupe=None, ombre=.30):
    """La peau du joueur : lèvres, rose aux joues, au nez et aux oreilles, l'orbite plus profonde ; coupe(x, y, z) : la part rasée."""
    J = versJeu(points(o)); J[:, 1] -= HAUT; J /= ECHELLE; x, y, z = J.T; S = np.array(lin(peau)[:3]); C = np.tile(S, (len(J), 1)); X = np.abs(x)
    def vers(k, c): C[:] = C * (1 - k[:, None]) + S * np.array(c) * k[:, None]
    tache = lambda c, r: np.exp(-(((X - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2))
    vers(.30 * tache((.045, .055, .085), (.020, .017, .03)), (1.03, .74, .68)); vers(.50 * tache((0, .052, .125), (.017, .012, .02)), (1.02, .72, .66)); vers(.55 * lisse(X, .074, .082) * (np.abs(z) < .05) * lisse(y, .03, .04), (1.0, .70, .63))
    vers(.40 * tache((.034, .101, .088), (.022, .014, .02)), (.74, .58, .53)); vers(.30 * tache((.034, .087, .088), (.018, .006, .02)), (.86, .66, .60)); vers(.25 * tache((0, .150, .09), (.05, .03, .05)), (1.05, 1.0, .96))
    L = levres(x, y, z); vers(L, levre); vers(.45 * L * lisse(y, .0235, .0262), (.80, .66, .64)); vers(.8 * np.exp(-((y - .0246) / .0007) ** 2) * (X < .027) * (z > .09), (.34, .16, .14))
    if ombre: from cheveux import zone_barbe; vers(ombre * zone_barbe(x, y, z, .004), (.60, .62, .66))
    rase = np.zeros(len(J))
    if coupe is not None: k = coupe(x, y, z); C[:] = C * (1 - k[:, None]) + np.array(lin(poil)[:3]) * k[:, None]; rase = k
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([C, 1 - np.clip(rase, 0, 1)[:, None]], 1).ravel())
def matiere_peau(rugueux=.56):
    """La peau : ce que teindre() a posé, des nuances et des pores par-dessus ; le cuir rasé (alpha 0) ne brille pas et a son grain."""
    m = matiere('peau', '#c98f68', rugueux, .22, Specular_IOR_Level=.40, Coat_Weight=.05, Coat_Roughness=.35); nt = m.node_tree; p = nt.nodes['Principled BSDF']; lien = nt.links.new; a = noeud(nt, 'ShaderNodeVertexColor', layer_name='Col')
    def bruit(e, d=3.): return noeud(nt, 'ShaderNodeTexNoise', Scale=e, Detail=d)
    def plage(s, bas, haut, de=.3, a_=.7): r = noeud(nt, 'ShaderNodeMapRange'); lien(s, r.inputs[0]); r.inputs[1].default_value = de; r.inputs[2].default_value = a_; r.inputs[3].default_value = bas; r.inputs[4].default_value = haut; return r.outputs[0]
    def mul(c, f): x = noeud(nt, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); x.inputs[0].default_value = 1; lien(c, x.inputs[6]); lien(f, x.inputs[7]); return x.outputs[2]
    c = mul(a.outputs[0], plage(bruit(38.).outputs[0], .93, 1.05)); t = noeud(nt, 'ShaderNodeCombineColor'); t.inputs[0].default_value = 1; g = plage(bruit(75.).outputs[0], .93, 1.03); lien(g, t.inputs[1]); lien(g, t.inputs[2]); c = mul(c, t.outputs[0])
    poils = bruit(1500., 1.); q = noeud(nt, 'ShaderNodeMix', data_type='RGBA'); lien(a.outputs['Alpha'], q.inputs[0]); lien(mul(a.outputs[0], plage(poils.outputs[0], .45, 1.8)), q.inputs[6]); lien(c, q.inputs[7]); lien(q.outputs[2], p.inputs['Base Color'])
    lien(plage(a.outputs['Alpha'], .10, .40, 0, 1), p.inputs['Specular IOR Level']); r = noeud(nt, 'ShaderNodeMath', operation='MULTIPLY'); lien(plage(a.outputs['Alpha'], .85, rugueux, 0, 1), r.inputs[0]); lien(plage(bruit(120.).outputs[0], .88, 1.12), r.inputs[1]); lien(r.outputs[0], p.inputs['Roughness'])
    v = noeud(nt, 'ShaderNodeTexVoronoi', Scale=1100.); b = noeud(nt, 'ShaderNodeBump', Strength=.14, Distance=.0004); lien(v.outputs[0], b.inputs['Height']); lien(b.outputs[0], p.inputs['Normal']); return m

# ── cils et sourcils : des pièces à part, posées sur la peau ──
from mathutils.bvhtree import BVHTree
def arbre(o): return BVHTree.FromPolygons([v.co[:] for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons])
def devant(T, x, y):
    """Le point de la peau vu de face en (x, y) du kit, et sa normale (monde)."""
    p = jeu(monde(np.array([x, y, .30]))); h = T.ray_cast(Vector(p), Vector((0, 1, 0))); return (np.array(h[0]), np.array(h[1])) if h[0] else (None, None)
def bande(nom, L, epais, mat, sub=2, milieu=None):
    """Un ruban plein : L = liste de (haut, bas, normale) ; bombé au milieu, aminci au bord."""
    V, F = [], []; n = len(L)
    grand = max(np.linalg.norm(np.asarray(h) - np.asarray(b)) for h, b, _ in L); plein = epais
    for i, (h, b, N) in enumerate(L):
        epais = plein * (np.linalg.norm(np.asarray(h) - np.asarray(b)) / grand) ** .6 if nom == 'sourcil' else plein   # le bout mince est aussi plat
        h, b, N = map(np.asarray, (h, b, N)); m = (h + b) / 2; m = m + N * max(0, (np.asarray(milieu[i]) - m) @ N) if milieu is not None else m; V += [h - N * .0006, h * .8 + b * .2 + N * epais * .85, m + N * epais, h * .2 + b * .8 + N * epais * .85, b - N * .0006]
    for i in range(n - 1):
        for k in range(4): a = i * 5 + k; F.append((a, a + 1, a + 6, a + 5))
    F += [(4, 3, 2, 1, 0), tuple((n - 1) * 5 + k for k in range(5))]; o = objet(nom, V, F); subdiviser(o, sub); o.data.materials.append(mat); actif(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o
SOURCIL = ((.0098, .1118, .0007), (.0135, .1128, .0028), (.0185, .1143, .0040), (.026, .1163, .0045), (.034, .1181, .0042), (.0425, .1190, .0033), (.0510, .1166, .0020), (.0595, .1108, .0004))   # (24/12) la tête du sourcil s'affine et naît de la peau, plus de bout coupé
def sourcils(t, mat, pts=SOURCIL, epais=.0024):
    """pts : le long du sourcil, (x, y, demi-hauteur)."""
    T = arbre(t); from scipy.interpolate import PchipInterpolator as I; p = np.array(pts); u = np.linspace(0, 1, len(p)); f = I(u, p); r = []
    for s in (1, -1):
        L, Mi = [], []
        for q in np.linspace(0, 1, 21):
            x, y, d = f(q); dx, dy, _ = f(q, 1); l = math.hypot(dx, dy); nx, ny = -dy / l, dx / l; lean = .25 * (1 - q)
            h, N = devant(T, s * (x + nx * d - lean * d * 0), y + ny * d); b, M = devant(T, s * (x - nx * d), y - ny * d)
            if h is None or b is None: continue
            c, _ = devant(T, s * x, y); L.append((h, b, (N + M) / np.linalg.norm(N + M))); Mi.append(c)
        r.append(bande('sourcil', L, epais, mat, milieu=Mi))
    return r
def cils(t, globes, mat, epais=.0011):
    """Le trait sombre au bord de la paupière du haut."""
    T = arbre(t); r = []
    for s, g in zip((1, -1), globes):
        c = np.array(g.location); L = []; R = R_OEIL * ECHELLE; bord = []
        for x in np.linspace(OEIL[0] - .0150, OEIL[0] + .0172, 33):
            lo, hi = OEIL[1] - .001, OEIL[1] + .016
            def oeil(y):
                p, _ = devant(T, s * x, y); q = jeu(monde(np.array([s * x, y, 0.]))); d2 = R * R - (q[0] - c[0]) ** 2 - (q[2] - c[2]) ** 2; return d2 > 0 and (p is None or p[1] > c[1] - math.sqrt(d2))
            if not oeil(lo): continue
            for _ in range(18): m = (lo + hi) / 2; lo, hi = (m, hi) if oeil(m) else (lo, m)
            bord.append((x, hi))
        bord = np.array(bord); n = len(bord); bord[:, 1] = np.convolve(np.pad(bord[:, 1], 2, mode='edge'), np.ones(5) / 5, 'valid')
        for i, (x, y) in enumerate(bord):
            q = i / (n - 1); e = .00075 + .00125 * math.sin(math.pi * min(1, q * .9 + .08)); p, N = devant(T, s * x, y + e * 1.1); b = np.array(p) + np.array([0, -.0006, -.0021 * e / .0015])
            L.append((p, b, N))
        x, y = bord[-1]; p, N = devant(T, s * (x + .0022), y + .0002); L.append((p + [0, 0, .0004], p - [0, 0, .0004], N)); r.append(bande('cils', L, epais, mat))
    return r
