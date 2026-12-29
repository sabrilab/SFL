"""La tête du joueur de base : celle d'homme des « Human Base Meshes » de Blender Studio (CC0, choisie par Bola le 29/12/2026 : tete-studio.npz,
en centièmes de mm, l'origine entre les yeux), remodelée d'après ses images, puis subdivisée. Repère de travail : celui du kit (le jeu, m,
l'origine à l'os de la tête) : l'œil et la ligne des lèvres y sont restés à leur place, tout ce qui se pose dessus (coupes, sourcils, peinture) suit."""
import os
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

MM = .0338 / 32.29  # du millimètre au kit
def k3(P,c,r,a=0.):
    q=np.linalg.norm((np.stack([np.abs(P[:,0]),P[:,1],P[:,2]],1)-c)/np.asarray(r,float),axis=1); return 1-lisse(q,a,1)
def pousser(P,c,r,d,a=0.):
    k=k3(P,np.array(c,float),r,a); s=np.sign(P[:,0]); P[:,0]+=s*k*d[0]; P[:,1]+=k*d[1]; P[:,2]+=k*d[2]
def grossir(P,c,r,e,a=.35):
    k=k3(P,np.array(c,float),r,a); s=np.where(P[:,0]<0,-1,1); X=np.abs(P[:,0]); P[:,0]+=s*k*(X-c[0])*(e[0]-1); P[:,1]+=k*(P[:,1]-c[1])*(e[1]-1); P[:,2]+=k*(P[:,2]-c[2])*(e[2]-1)
REG=dict(oeil=1.31,nez=1.12,bouche=1.08,mach=4.5,menton=1.22,long=-3.,oreille=1.04)
def remodeler(P,R=REG):
    P=P.copy(); x,y,z=P.T
    # la mâchoire : plus large, un angle sous l'oreille ; le menton large
    X=np.abs(P[:,0]); s=np.sign(P[:,0]); k=np.exp(-((P[:,1]+78)/30)**2)*lisse(X,18,48)*lisse(P[:,2],-75,-45)*(1-.6*lisse(P[:,2],0,25)); P[:,0]+=s*R['mach']*k
    grossir(P,(0,-104,8),(48,34,48),(R['menton'],1,1.0)); k=lisse(-P[:,1],62,104)*lisse(P[:,2],-95,-20); P[:,1]-=R['long']*k; pousser(P,(0,-108,14),(34,26,34),(0,0,4))
    # les joues pleines, la pommette en avant
    pousser(P,(46,-34,-6),(30,28,40),(1.5,0,3.5))
    # les yeux, paupières et globe ensemble
    grossir(P,(32.29,0,0),(33,27,34),(R['oeil'],R['oeil'],1.21),.42)
    k=k3(P,np.array((33,9,2.)),(26,10,26)); P[:,1]+=3.6*k   # la paupière du haut découvre l'iris
    # l'arcade
    pousser(P,(30,22,12),(36,15,30),(0,-2.0,4.0))
    # le nez
    grossir(P,(0,-41,22),(28,24,34),(R['nez'],1.06,1.08)); pousser(P,(0,-20,28),(12,30,20),(0,0,1.5))
    # la bouche : large, des lèvres pleines, le coin relevé
    grossir(P,(0,-66,22),(44,22,34),(R['bouche'],1.24,1.06)); pousser(P,(26,-65,10),(15,13,22),(1.5,3.6,-1.0)); pousser(P,(37,-54,4),(16,18,24),(1.0,1.5,2.0))
    # les oreilles
    grossir(P,(74,-20,-92),(34,44,40),(1.10,R['oreille'],R['oreille']),.5)
    k=lisse(P[:,1],-16,14)*lisse(-P[:,2],58,72); X=np.abs(P[:,0]); P[:,0]-=np.sign(P[:,0])*.62*k*np.maximum(X-74,0)   # le haut de l'oreille s'arrondit
    # le visage à la largeur de ses images : 70 pour des yeux à 32 ; la bouche remonte à sa place
    X=np.abs(P[:,0]); k=lisse(P[:,1],-125,-85); P[:,0]=np.sign(P[:,0])*np.where(X>38,38+(X-38)*(1-.16*k),X)
    k=np.exp(-((P[:,1]+74)/17)**4)*lisse(P[:,2],-45,-5)*np.exp(-(P[:,0]/50)**4); P[:,1]+=3.9*k
    k=lisse(np.abs(P[:,0]),67,76)*lisse(P[:,1],-76,-58)*lisse(-P[:,1],-34,-22)*lisse(-P[:,2],58,72); P[:,0]+=np.sign(P[:,0])*5*k   # l'oreille se décolle, on la voit de face
    # le cou d'un sportif
    k=lisse(-P[:,1],92,118)*(1-lisse(-P[:,1],150,185)); P[:,0]*=1+.10*k
    return P
def studio_kit(P): Q = P * MM; Q[:, 1] += OEIL[1]; Q[:, 2] += OEIL[2]; return Q

def monde(P):
    P = P * ECHELLE; P[..., 1] += HAUT; return P

AXE = -.012
def prolonger(o, gorge, bas=1.352, tours=7):
    """Le cou descend jusque sous le maillot : le bord du kit, tiré anneau par anneau vers la gorge du corps (arbre, repère du jeu)."""
    b = bmesh.new(); b.from_mesh(o.data); E = [e for e in b.edges if e.is_boundary]; L = {v for e in E for v in e.verts}; suite = [min(L, key=lambda v: v.index)]; vu = {suite[0]}   # (toujours le même départ et le même sens : jeu.py marie deux versions point par point)
    while True:
        n = [e.other_vert(suite[-1]) for e in suite[-1].link_edges if e.is_boundary and e.other_vert(suite[-1]) not in vu]; n.sort(key=lambda v: v.index)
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
        for i in range(len(suite)): j = (i + 1) % len(suite); q = (prec[i], prec[j], neuf[j], neuf[i]); f = b.faces.new(q); f.normal_update(); n, c = versJeu(np.array([(f.calc_center_median() + f.normal * .01)[:], f.calc_center_median()[:]])); (n - c) @ (c - np.array([0, c[1], AXE])) < 0 and f.normal_flip()   # (chaque face regarde dehors)
        prec = neuf
    b.normal_update(); b.to_mesh(o.data); b.free(); o.data.update()

COL = dict(y=[1.350, 1.390, 1.410, 1.425, 1.440, 1.460, 1.480, 1.500], face=[.084, .082, .079, .0755, .0705, .0640, .0580, .0500], cote=[.104, .096, .090, .085, .080, .0735, .0670, .0600])
def evaser(o):
    """La base du cou remplit le col : elle s'ouvre vers les clavicules et les trapèzes (sinon la doublure du maillot se voit dans le V)."""
    J = versJeu(points(o)); x, y, z = J[:, 0], J[:, 1], J[:, 2] - AXE; r = np.maximum(np.hypot(x, z), 1e-6); c = np.abs(np.arctan2(np.abs(x), z)) / (math.pi / 2)
    f, l = np.interp(y, COL['y'], COL['face']), np.interp(y, COL['y'], COL['cote']); R = f + (l - f) * lisse(c, .15, .95); w = (1 - lisse(y, 1.470, 1.505)) * (1 - lisse(c, 1.05, 1.75))
    d = R - r; e = .006; k = 1 + w * .5 * (d + np.sqrt(d * d + e * e) - e * .4) / r   # (un maximum adouci : pas d'arête à la rencontre)
    J[:, 0] = x * k; J[:, 2] = AXE + z * k; poser(o, jeu(J))

def tete(niveau=1, gorge=None, reg=REG, coupe=-134):
    D = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tete-studio.npz')); P = remodeler(D['p'] / 100., reg); F = D['f'].astype(int)
    c = P[F].mean(1); F = F[c[:, 1] + .35 * np.minimum(c[:, 2] + 60, 0) > coupe]; u, i = np.unique(F, return_inverse=True); o = objet('tete', jeu(monde(studio_kit(P[u]))), i.reshape(-1, 4))
    if gorge is not None: prolonger(o, gorge)
    if gorge is not None:  # la jonction, polie
        g = o.vertex_groups.new(name='cou'); J = versJeu(points(o))
        for i, k in enumerate(lisse(1.562 - J[:, 1] - .5 * np.maximum(J[:, 2], 0), .0, .030) * lisse(J[:, 1], 1.36, 1.40)): g.add([i], float(k), 'REPLACE')
        m = o.modifiers.new('p', 'SMOOTH'); m.vertex_group = 'cou'; m.iterations = 26; m.factor = .5
        appliquer(o); evaser(o)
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
def repere(x, y, z):
    """Autour de la bouche, d'un point de la tête à celui de l'ancienne base, où tout ce qui se peint a été réglé (ancien(), personnage-bola.js)."""
    X = np.abs(x); m = lisse(.052 - X, 0, .014) * lisse(y, .000, .014) * (1 - lisse(y, .037, .049)) * lisse(z, .045, .065); k = np.minimum(1, X / .0300); d = y - .0258 - .0006 * k * k
    c = lisse(.012 - y, 0, .026) * (1 - lisse(-.020 - y, 0, .050)) * lisse(z, -.010, .030) * (1 - m)   # le menton, plus haut que l'ancien
    return x * (1 - .14 * m), y + m * (.0245 + .0010 * k * k + np.where(d > 0, .90, .92) * d - y) - .0115 * c, z
def levres(x, y, z):
    """Ce qui est lèvre (0 à 1), l'arc de Cupidon compris."""
    a = np.abs(x) / .0275; q = np.sqrt(np.clip(1 - a ** 2.2, 0, 1)); h = .0245 + (.0064 + .0016 * np.exp(-((np.abs(x) - .0085) / .0045) ** 2) - .0010 * np.exp(-(x / .0035) ** 2)) * q ** .9; b = .0245 - .0108 * q
    return lisse(y, b - .0008, b + .0008) * lisse(-y, -h - .0007, -h + .0007) * (z > .084) * (a < 1)
def teindre(o, peau='#c98f68', levre=(.80, .49, .54), poil='#17110d', coupe=None, ombre=.30, bouche=True):
    """La peau du joueur : lèvres, rose aux joues, au nez et aux oreilles, l'orbite plus profonde ; coupe(x, y, z) : la part rasée."""
    J = versJeu(points(o)); J[:, 1] -= HAUT; J /= ECHELLE; x, y, z = J.T; S = np.array(lin(peau)[:3]); C = np.tile(S, (len(J), 1)); X = np.abs(x)
    def vers(k, c): C[:] = C * (1 - k[:, None]) + S * np.array(c) * k[:, None]
    tache = lambda c, r: np.exp(-(((X - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2))
    vers(.30 * tache((.045, .055, .085), (.020, .017, .03)), (1.03, .74, .68)); vers(.50 * tache((0, .052, .125), (.017, .012, .02)), (1.02, .72, .66)); vers(.55 * lisse(X, .074, .082) * (np.abs(z) < .05) * lisse(y, .03, .04), (1.0, .70, .63))
    vers(.40 * tache((.034, .101, .088), (.022, .014, .02)), (.74, .58, .53)); vers(.30 * tache((.034, .087, .088), (.018, .006, .02)), (.86, .66, .60)); vers(.25 * tache((0, .150, .09), (.05, .03, .05)), (1.05, 1.0, .96))
    x, y, z = repere(x, y, z)
    L = levres(x, y, z) * bouche; vers(L, levre); vers(.45 * L * lisse(y, .0235, .0262), (.80, .66, .64)); vers(.8 * bouche * np.exp(-((y - .0246) / .0007) ** 2) * (X < .027) * (z > .09), (.34, .16, .14))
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
SOURCIL = ((.0125, .1148, .0040), (.0150, .1153, .0055), (.0200, .1165, .0062), (.0270, .1184, .0063), (.0350, .1204, .0058), (.0430, .1206, .0048), (.0510, .1180, .0032), (.0580, .1134, .0010))   # (24/12) la tête du sourcil s'affine et naît de la peau, plus de bout coupé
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
