"""Le joueur de base en entier, dans la pose de l'image de Bola : la tête, les cheveux et la barbe de ce dossier, le corps et la
tenue de notre sculpture (tools/bola27/modele/), repris dans Blender. Entrées : la pose exportée du jeu (os et pièces)."""
import json, struct
from cheveux import *
POSE, FIN = '/tmp/blender/pose/', '/tmp/av/bake/neuf-fin/joueur.bin'

OS = json.load(open(POSE + 'os.json'))
def au_repos(nom):
    b = open(FIN, 'rb').read(); l = struct.unpack('<I', b[:4])[0]; de, n, t = json.loads(b[4:4 + l])[nom]; return np.frombuffer(b, '<f4', n * 3, 4 + l + de).reshape(-1, 3).astype(float)
def piece(nom):
    """(points posés, points au repos, triangles), repère du jeu, les points confondus recousus."""
    i = [l[0] for l in OS['L']].index(nom); P = np.fromfile(f'{POSE}{i}.p', '<f4').reshape(-1, 3).astype(float); X = np.fromfile(f'{POSE}{i}.x', '<u4').reshape(-1, 3)
    R = au_repos(nom[5:]) if nom.startswith('Bola_') and nom != 'Bola_yeux' else P
    _, u, inv = np.unique(np.round(R * 2e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); X = inv.ravel()[X]; X = X[(X[:, 0] != X[:, 1]) & (X[:, 1] != X[:, 2]) & (X[:, 0] != X[:, 2])]; P, R = P[u], R[u]
    if nom in ('Bola_bras', 'Bola_maillot'):  # la carrure : les bras s'écartent, la manche et l'épaule suivent
        PO = {k.lower(): np.array(v) for k, v in OS['PO'].items()}; g = next(v for k, v in PO.items() if k.endswith('leftarm')) - next(v for k, v in PO.items() if k.endswith('rightarm')); P = P + g / np.linalg.norm(g) * (CARRURE * np.sign(R[:, 0]) * lisse(np.abs(R[:, 0]), .06, .20) * lisse(R[:, 1], 1.20, 1.36))[:, None]
    return P, R, X
CARRURE = .019
def os_(nom): k = next(k for k in OS['M'] if k.lower().endswith(nom.lower())); return np.array([OS['M'][k][i] for i in range(16)]).reshape(4, 4).T
def bouger(J, M): return J @ M[:3, :3].T + M[:3, 3]
GRAND, BAISSE = 1.25, .030
def tendre(o, J, k, y):
    """La nuque : une nappe tendue du crâne au col (Laplace, bords fixes), puis un peu de muscle au milieu."""
    e = np.empty(len(o.data.edges) * 2, int); o.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); n = len(J); L = k > .02; deg = np.bincount(e.ravel(), minlength=n)[:, None]
    def lap(X): s = X * deg; np.subtract.at(s, e[:, 0], X[e[:, 1]]); np.subtract.at(s, e[:, 1], X[e[:, 0]]); return s
    x = J.copy(); r = -lap(x) * L[:, None]; p = r.copy(); rr = (r * r).sum()
    for _ in range(900):
        q = lap(p) * L[:, None]; al = rr / (p * q).sum(); x += al * p; r -= al * q; r2 = (r * r).sum()
        if r2 < 1e-12: break
        p = r + p * r2 / rr; rr = r2
    t = np.clip((y - 1.42) / .20, 0, 1); d = x - np.array([0, 0, x[L][:, 2].max()]); d[:, 1] = 0; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
    return J + (x + d * (.007 * np.sin(np.pi * t))[:, None] - J) * k[:, None]
def poser_tete(o, repos=False):
    """De la pose de repos à la pose : la tête suit l'os de la tête, le cou celui du cou, le bas le haut du dos.
    repos : la tête reste à la pose de liaison (le jeu l'attache aux os) ; rend les poids (tête, cou, haut du dos)."""
    bpy.context.view_layer.update(); W = np.array(o.matrix_world); P = points(o) @ W[:3, :3].T + W[:3, 3]; J = versJeu(P); y = J[:, 1].copy()
    if o.name.startswith('oeil'): y[:] = 1.64
    k = lisse(y, 1.455, 1.555)[:, None]; pied = np.array([0, 1.50, -.012])
    nuque = lisse(-J[:, 2], -.030, .010); large = (lisse(y, 1.475, 1.545) * (1 - nuque) + lisse(y, 1.500, 1.625) * nuque)[:, None]; g = np.concatenate([large, k, large], 1)  # la nuque ne s'élargit que sous le crâne : pas de bosse
    J = pied + (J - pied) * (1 + (GRAND - 1) * g) - np.array([0, BAISSE, 0]) * k
    if o.name.startswith('oeil'):  # le globe reste un objet : sa matière lit son propre repère
        from mathutils import Matrix
        c = versJeu(W[:3, 3]); c = pied + (c - pied) * GRAND - np.array([0, BAISSE, 0]); K = np.eye(4); K[:3, :3] = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]; H = K @ os_('Head') @ K.T; A = np.eye(4); A[:3, 3] = jeu(c); L = W.copy(); L[:3, 3] = 0; L[:3, :3] *= GRAND; o.matrix_world = Matrix(H @ A @ L); return o
    a = lisse(y, 1.45, 1.60)[:, None]; b = lisse(y, 1.36, 1.49)[:, None]; z0 = J[:, 2].copy()
    H, N, S = (J if repos else bouger(J, os_(n)) for n in ('Head', 'Neck', 'Spine2')); J = H * a + (1 - a) * (N * b + S * (1 - b))
    if o.name == 'tete': J = tendre(o, J, lisse(-z0, -.022, .012) * lisse(y, 1.40, 1.44) * (1 - lisse(y, 1.612, 1.632)), y)
    poser(o, jeu(J)); o.matrix_world.identity(); return (a[:, 0], ((1 - a) * b)[:, 0], ((1 - a) * (1 - b))[:, 0]) if repos else o
def attribut(o, nom, v): a = o.data.attributes.new(nom, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(v, np.float32))
def importer(nom):
    P, R, X = piece(nom); o = objet(nom, jeu(P), X); return o, R

class N:
    """Un nombre dans les nœuds d'une matière : a * 2 + b s'écrit comme en Python."""
    def __init__(s, nt, x): s.nt, s.x = nt, x
    def f(s, op, *q):
        n = s.nt.nodes.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((s,) + q):
            if isinstance(v, N): s.nt.links.new(v.x, n.inputs[i])
            else: n.inputs[i].default_value = v
        return N(s.nt, n.outputs[0])
    def __add__(s, o): return s.f('ADD', o)
    def __sub__(s, o): return s.f('SUBTRACT', o)
    def __mul__(s, o): return s.f('MULTIPLY', o)
    def dans(s, a, b): return s.f('GREATER_THAN', a) * s.f('LESS_THAN', b)
    def sup(s, a): return s.f('GREATER_THAN', a)
    def inf(s, a): return s.f('LESS_THAN', a)
def lire(nt, nom): return N(nt, noeud(nt, 'ShaderNodeAttribute', attribute_name=nom).outputs['Fac'])
def meler(nt, fac, a, b):
    m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; nt.links.new(fac.x, m.inputs['Factor'])
    for k, v in ((6, a), (7, b)):
        if isinstance(v, str): m.inputs[k].default_value = lin(v)
        else: nt.links.new(v, m.inputs[k])
    return m.outputs[2]
def tissu(nom, rugueux=.72, trame=1500.):
    m = matiere(nom, '#ffffff', rugueux, Sheen_Weight=.25, Sheen_Roughness=.5); nt = m.node_tree; w = noeud(nt, 'ShaderNodeTexVoronoi', Scale=trame); b = noeud(nt, 'ShaderNodeBump', Strength=.35, Distance=.0004); nt.links.new(w.outputs[0], b.inputs['Height']); nt.links.new(b.outputs[0], nt.nodes['Principled BSDF'].inputs['Normal']); return m, nt, b
def fin(m, nt, c): nt.links.new(c, nt.nodes['Principled BSDF'].inputs['Base Color']); return m
def logo(nt, fichier, x, y, cx, cy, l, h, c, front):
    """Un écusson imprimé : l'image, centrée en (cx, cy), l sur h, posée sur la couleur c."""
    u = (x - (cx - l / 2)) * (1 / l); v = (y - (cy - h / 2)) * (1 / h); q = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(u.x, q.inputs[0]); nt.links.new(v.x, q.inputs[1]); t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(fichier); t.extension = 'CLIP'; nt.links.new(q.outputs[0], t.inputs[0])
    return meler(nt, N(nt, t.outputs['Alpha']) * front, c, t.outputs['Color'])

def lisser(o, n=6, f=.5):
    m = o.modifiers.new('l', 'SMOOTH'); m.iterations = n; m.factor = f; return appliquer(o)
def polir(o, R, n):
    """Lisser la forme, et sa carte au repos du même geste : les bords imprimés restent droits."""
    q = objet('q', jeu(R), [p.vertices[:] for p in o.data.polygons]); lisser(o, n); lisser(q, n); R = versJeu(points(q)); bpy.data.objects.remove(q); return R
def draper(o, tenu, ample=.05, images=36, raide=4., garde=.004, faces=.30, force=1.):
    """Une vraie simulation de tissu : un peu plus d'étoffe que le corps n'en demande, tenue au col ou à la ceinture (tenu, par point), qui tombe et fait ses plis."""
    g = o.vertex_groups.new(name='tenu')
    for i, k in enumerate(tenu):
        if k > 0: g.add([i], float(k), 'REPLACE')
    grand = o; o = grand.copy(); o.data = grand.data.copy(); bpy.context.scene.collection.objects.link(o)
    if faces < 1: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = faces; appliquer(o)
    c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); n = np.empty(len(c.data.vertices) * 3); c.data.vertices.foreach_get('normal', n); poser(c, points(c) - n.reshape(-1, 3) * garde); lisser(c, 6); c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = .0015; c.collision.cloth_friction = 12
    m = o.modifiers.new('t', 'CLOTH'); S = m.settings; S.quality = 6; S.mass = .22; S.tension_stiffness = S.compression_stiffness = 22; S.shear_stiffness = 8; S.bending_stiffness = raide; S.vertex_group_mass = 'tenu'; S.shrink_min = -ample; S.air_damping = 3; m.collision_settings.distance_min = .0015; m.collision_settings.collision_quality = 3; m.point_cache.frame_end = images
    s = bpy.context.scene; s.frame_end = images
    for f in range(1, images + 1): s.frame_set(f); bpy.context.view_layer.update()
    
    # les plis passent au maillage fin : ses ourlets et ses bords imprimés restent nets
    avant = versJeu(points(o)); appliquer(o); D = versJeu(points(o)) - avant; from scipy.spatial import cKDTree as K; q = versJeu(points(grand)); e, i = K(avant).query(q, k=14); w = np.exp(-(e / .0075) ** 2) + 1e-9; w /= w.sum(1)[:, None]
    poser(grand, jeu(q + (D[i] * w[..., None]).sum(1) * force)); bpy.data.objects.remove(c); bpy.data.objects.remove(o); s.frame_set(1); lisser(grand, 2); return grand
def maillot(poli=8):
    o, R = importer('Bola_maillot'); R = polir(o, R, poli); x, y, z = R.T; X = np.abs(x)
    b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table(); E = [e for e in b.edges if e.is_boundary and all(y[v.index] > 1.36 and X[v.index] < .16 for v in e.verts)]; i = np.array([[v.index for v in e.verts] for e in E]); b.free()
    from scipy.spatial import cKDTree; bord = np.concatenate([R[i[:, 0]] * (1 - t) + R[i[:, 1]] * t for t in (0, .25, .5, .75)]); col = np.where(y > 1.34, cKDTree(bord).query(R)[0], .5)
    for k, v in dict(px=x, py=y, pz=z, col=col, bout=.338 - X, epaule=X - (.176 - .32 * (y - 1.42))).items(): attribut(o, k, v)
    if PLIS: draper(o, np.maximum(lisse(.030 - col, 0, .012), .55 * lisse(y, 1.33, 1.43)), ample=.032, raide=9., faces=.22, force=.75)
    m, nt, bosse = tissu('maillot'); a = {k: lire(nt, k) for k in ('px', 'py', 'pz', 'col', 'bout', 'epaule')}; manche = a['epaule'].sup(0) * a['py'].sup(1.30); corps = manche * -1 + 1
    raie = (a['px'] * (1 / .056)).f('FRACT').sup(.5) * corps; c = meler(nt, raie, '#f1f1ee', '#e4e4e1'); c = meler(nt, manche * (a['bout'].dans(.013, .024) + a['bout'].dans(.032, .043)), c, '#141416'); c = meler(nt, a['col'].inf(.014), c, '#141416')
    couture = (a['epaule'].f('ABSOLUTE').inf(.0010) * a['py'].sup(1.30) + a['pz'].dans(-.0068, -.0052) * a['py'].inf(1.33) * a['px'].f('ABSOLUTE').sup(.11) + a['py'].dans(.9122, .9136) + manche * a['bout'].dans(.0108, .0120) + a['col'].dans(.0148, .0158)).f('MINIMUM', 1.); c = meler(nt, couture * .30, c, '#55555a')
    front = a['pz'].sup(0) * corps; c = logo(nt, POSE + 'sfl.png', a['px'], a['py'], -.09, 1.335, .052, .052 * SFL, c, front); c = logo(nt, POSE + 'bola.png', a['px'], a['py'], .09, 1.335, .064, .064 * BOLA, c, front); fin(m, nt, c); o.data.materials.append(m); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = .0016; s.offset = 0; return o
PLIS = True
SFL, BOLA = 96 / 232, .2367
def short(poli=8):
    o, R = importer('Bola_short'); R = polir(o, R, poli); x, y, z = R.T
    for k, v in dict(px=x, py=y, pz=z).items(): attribut(o, k, v)
    if PLIS: draper(o, lisse(y, .84, .90), ample=.035, raide=7., faces=.45)
    m, nt, b = tissu('short', .78); a = {k: lire(nt, k) for k in ('px', 'py', 'pz')}; k = a['pz'].dans(.0092, .0108) * a['px'].f('ABSOLUTE').sup(.13) + a['py'].dans(.5978, .5992); c = meler(nt, k.f('MINIMUM', 1.), '#17181c', '#08080a'); c = logo(nt, POSE + 'sfl.png', a['px'], a['py'], .150, .640, .039, .039 * SFL, c, a['pz'].sup(0)); fin(m, nt, c); o.data.materials.append(m); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = .0018; s.offset = 0; return o
def bas():
    o, R = importer('Bola_bas'); attribut(o, 'py', R[:, 1]); m, nt, b = tissu('bas', .85); a = lire(nt, 'py'); fin(m, nt, meler(nt, a.dans(.374, .382) + a.dans(.388, .396), '#efefec', '#141416')); o.data.materials.append(m); return o
def chair(nom, peau, mat, poli=3):
    """Bras et jambes : la même peau que le visage, plus rose aux coudes, aux mains et aux genoux."""
    o, R = importer(nom); x, y, z = R.T; X = np.abs(x); lisser(o, poli); n = np.empty(len(R) * 3); o.data.vertices.foreach_get('normal', n); poser(o, points(o) - n.reshape(-1, 3) * (.0075 * lisse(.385 - X, 0, .060) * (y > 1.0))[:, None]); S = np.array(lin(peau)[:3]); C = np.tile(S, (len(R), 1)); k = .45 * lisse(X, .74, .86) + .35 * np.exp(-((y - .515) / .04) ** 2) * (y < .8) + .35 * np.exp(-((X - .462) / .025) ** 2) * (y > .8); C *= 1 + k[:, None] * (np.array([1.0, .72, .64]) - 1)
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).ravel()); o.data.materials.append(mat); return o
def crampons():
    o, _ = importer('Ch38_Shoes'); o.data.materials.append(matiere('crampons', '#131417', .35)); subdiviser(o, 1); return o
def gorge():
    P, R, X = piece('Bola_tete'); g = X[(R[X][:, :, 1] < 1.52).all(1)]; return BVHTree.FromPolygons([tuple(p) for p in R], [tuple(int(i) for i in t) for t in g])
def base(peau='#b9774c', poil='#1a1210', iris='#5a3418', coiffure=boucles, barbe=None):
    """Le joueur de base ; rend toutes ses pièces."""
    mp = matiere_peau(); t = tete(3, gorge()); teindre(t, peau, coupe=degrade()); t.data.materials.append(mp); G = yeux(); mo = matiere_oeil(iris)
    for o in G: o.data.materials.append(mo)
    H = [t, *G]; H += sourcils(t, matiere_brins(poil), epais=.0010); H.append(poils_sourcils(t, matiere_poil(poil))); H += cils(t, G, matiere('cil', '#0a0706', .6)); H.append(coiffure(t, matiere_poil(poil)))
    if barbe: H += barbe(t, poil)
    for o in H: 
        if o.modifiers: appliquer(o)
        poser_tete(o)
    return H + [chair('Bola_bras', peau, mp), chair('Bola_jambe', peau, mp), maillot(), short(), bas(), crampons()]
