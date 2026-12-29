"""Les coiffures : des mèches pleines, sculptées une à une et plantées sur le crâne, comme dans les images de Bola."""
from tete import *

def ligne(x, z):
    """La hauteur de la ligne des cheveux (kit) : front, tempes, pattes, tour d'oreille, nuque."""
    X = np.abs(x); front = .1600 + .004 * lisse(X, 0, .03) - .006 * lisse(X, .045, .06); a = lisse(z, .076, .050)     # du front à la tempe
    cote = .1330 - .060 * lisse(z, .052, .030); oreille = .118; nuque = .024
    y = front * (1 - a) + cote * a; k = lisse(z, .022, .010); y = y * (1 - k) + oreille * k; k = lisse(z, -.026, -.078); return y * (1 - k) + nuque * k
def degrade(haut=(.075, .150)):
    """La part rasée, pour teindre() : nette à la ligne, de plus en plus dense vers le haut."""
    def f(x, y, z):
        l = np.where(z > .055, .0012, .0040); t = lisse(y - ligne(x, z), -l, l); d = lisse(y, *haut); a = lisse(-z, .012, .060); d = d * (1 - a) + lisse(y, .02, .13) * a; t = t * (1 - a) + lisse(y, .012, .070) * a; return t * (.42 - .12 * a + .56 * d)
    return f
def semer(t, n, garde, graine=3, ecart=.0085):
    """Des points sur la peau, espacés, là où garde(x, y, z) le veut : (position, normale), monde."""
    r = np.random.default_rng(graine); me = t.data; me.calc_loop_triangles(); V = points(t); T = np.array([l.vertices[:] for l in me.loop_triangles]); a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    N = np.cross(b - a, c - a); A = np.linalg.norm(N, axis=1); m = (a + b + c) / 3; J = versJeu(m); J[:, 1] -= HAUT; J /= ECHELLE; A = A * garde(*J.T); i = r.choice(len(T), n * 40, p=A / A.sum()); u, v = r.random((2, len(i))); k = u + v > 1; u[k], v[k] = 1 - u[k], 1 - v[k]
    P = a[i] + (b[i] - a[i]) * u[:, None] + (c[i] - a[i]) * v[:, None]; N = N[i] / np.linalg.norm(N[i], axis=1)[:, None]; pris = []
    from mathutils.kdtree import KDTree
    for j in range(len(P)):
        if all(np.sum((P[j] - P[q]) ** 2) > ecart ** 2 for q in pris): pris.append(j)
        if len(pris) >= n: break
    return P[pris], N[pris]
def tube(C, R, cotes=8, brins=0., tors=2.):
    """Une mèche : le long de C, de rayon R ; les bouts fermés."""
    C = np.asarray(C); n = len(C); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12; u = np.cross(T[0], [.3, .5, .81]); u /= np.linalg.norm(u); V, F = [], []
    for i in range(n):
        u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); w = np.cross(T[i], u)
        for k in range(cotes): q = 2 * math.pi * k / cotes; V.append(C[i] + R[i] * (1 + brins * math.cos(4 * q + tors * i * .5)) * (math.cos(q) * u + math.sin(q) * w))
    for i in range(n - 1):
        for k in range(cotes): a, b = i * cotes + k, i * cotes + (k + 1) % cotes; F.append((a, b, b + cotes, a + cotes))
    F += [tuple(range(cotes))[::-1], tuple((n - 1) * cotes + k for k in range(cotes))]; return V, F
def reunir(nom, L, mat, sub=1):
    V, F = [], []
    for v, f in L: o = len(V); V += v; F += [tuple(i + o for i in g) for g in f]
    o = objet(nom, V, F); o.data.materials.append(mat); subdiviser(o, sub); return o

def poils_sourcils(t, mat, n=210, graine=9, leger=False):
    """Des poils fins sur le sourcil : debout près du nez, couchés vers la tempe."""
    from scipy.interpolate import PchipInterpolator as I; T = arbre(t); r = np.random.default_rng(graine); f = I(np.linspace(0, 1, len(SOURCIL)), np.array(SOURCIL)); L = []
    for s in (1, -1):
        for q, v in zip(np.linspace(-.01, .97, n), r.uniform(-1, 1, n)):
            x, y, d = f(np.clip(q, 0, 1)); dx, dy, _ = f(np.clip(q, 0, 1), 1); a = math.atan2(dy, dx); e = math.radians(68) * (1 - lisse(q, 0, .30)) + math.radians(20) * (1 - q) - math.radians(16) * v * lisse(q, .15, .5); a += e + r.normal(0, .10)
            l = (.0072 - .0022 * q) * r.uniform(.75, 1.1); x0, y0 = x + .001 * r.normal() , y + v * d * .92; C = []
            for k in np.linspace(0, 1, 5):
                h, N = devant(T, s * (x0 + math.cos(a - .35 * k) * l * k), y0 + math.sin(a - .35 * k) * l * k)
                if h is not None: C.append(h + N * (.0007 + .0016 * math.sin(math.pi * (.15 + .75 * k))))
            if len(C) == 5: L.append(tube(C, r.uniform(.00042, .00062) * (1.7 if leger else 1) * np.array([.7, 1, .95, .7, .2]), 3 if leger else 5))
    return reunir('sourcils_poils', L, mat, 0 if leger else 1)
def boucles(t, mat, n=620, graine=5, leger=False):
    """Courts et bouclés, dégradé sur les côtés."""
    r = np.random.default_rng(graine)
    bas = lambda z: (.005 if leger else 0) + np.where(z > .03, .140, .138 - .026 * lisse(z, .0, -.06)); cote = lambda x, z: np.maximum(lisse(np.abs(x), .035, .060), lisse(-z, .0, .04))   # où le côté est court
    taille = lambda x, y, z: 1 - (.40 if leger else .62) * cote(x, z) * (1 - lisse(y, bas(z), bas(z) + .034)); garde = lambda x, y, z: (y > ligne(x, z) + .002) * (y > bas(z)); L = []
    grand = semer(t, n, lambda x, y, z: garde(x, y, z) * (taille(x, y, z) > .72), graine, .0088 if leger else .0062); petit = semer(t, n, lambda x, y, z: garde(x, y, z) * (taille(x, y, z) <= (.90 if leger else .78)), graine + 1, .0058 if leger else .0040)
    for p, q in zip(*(np.concatenate(v) for v in zip(grand, petit))):
        J = versJeu(p[None])[0]; e = float(taille(J[0] / ECHELLE, (J[1] - HAUT) / ECHELLE, J[2] / ECHELLE)); q = q + np.array([0, -.10, .25]); q /= np.linalg.norm(q); u = np.cross(q, r.normal(size=3)); u /= np.linalg.norm(u); w = np.cross(q, u); h = r.uniform(.013, .019) * e ** 1.4; rb = r.uniform(.0030, .0044) * e; tours = r.uniform(1.1, 1.7) * r.choice((-1, 1)) * (.55 + .45 * e) * (.62 if leger else 1); k = np.linspace(0, 1, 6 if leger else 13); prof = np.array([.7, 1, 1.05, 1., .85, .42]) if leger else (.75 + .25 * lisse(k, 0, .3)) * np.sqrt(np.clip(1 - k ** 4, .03, 1)); a = 2 * math.pi * tours * k
        c = p + q * (h * k - .002 * e)[:, None] + (rb * lisse(k, 0, .25) * (1 - .25 * k))[:, None] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w) + np.outer(k ** 2 * .004 * e, u); L.append(tube(c, r.uniform(.0025, .0034) * (1.5 if leger else 1) * e * prof, *((5 if e > .75 else 4, 0) if leger else (16, .20)), r.choice((-1.6, 1.6))))
    return fondre(t, reunir('cheveux', L, mat, 0 if leger else 1), mat, leger)
def fondre(t, o, mat, leger=False):
    """Une masse sombre sous les mèches : on ne voit pas le crâne."""
    h = .0042 if leger else .0016; s0 = .137 if leger else .140; f = lambda x, y, z: h * lisse(y, ligne(x, z) + np.where(z > .05, .004, .022), ligne(x, z) + np.where(z > .05, .010, .050)) * lisse(y, s0, s0 + .016)
    c = coque('fond', t, f, mat); appliquer(c)
    if leger: m = c.modifiers.new('d', 'DECIMATE'); m.ratio = 420 / len(c.data.vertices); appliquer(c)
    appliquer(o); o['fond'] = len(c.data.vertices); actif(o); c.select_set(True); bpy.ops.object.join(); return o
def matiere_poil(c='#1a1210', c2='#3a271c'):
    m = matiere('cheveux', c, .52, Specular_IOR_Level=.35); nt = m.node_tree; p = nt.nodes['Principled BSDF']; n = noeud(nt, 'ShaderNodeTexNoise', Scale=60.); ra = noeud(nt, 'ShaderNodeValToRGB'); nt.links.new(n.outputs[0], ra.inputs[0]); e = ra.color_ramp.elements; e[0].position = .35; e[0].color = lin(c); e[1].position = .75; e[1].color = lin(c2); nt.links.new(ra.outputs[0], p.inputs['Base Color'])
    w = noeud(nt, 'ShaderNodeTexNoise', Scale=420., Detail=3.); b = noeud(nt, 'ShaderNodeBump', Strength=.35, Distance=.0006); nt.links.new(w.outputs[0], b.inputs['Height']); nt.links.new(b.outputs[0], p.inputs['Normal']); return m

def coque(nom, t, epais, mat, graine=1, sub=1, maille=None):
    """Une masse pleine posée sur la peau : epais(x, y, z) en mètres, 0 = rien ; le bord s'amincit jusqu'à la peau."""
    me = t.data; V = points(t); J = versJeu(V); J[:, 1] -= HAUT; J /= ECHELLE; e = epais(*J.T); Nn = np.empty(len(V) * 3); me.vertices.foreach_get('normal', Nn); Nn = Nn.reshape(-1, 3); q = [p.vertices[:] for p in me.polygons if max(e[i] for i in p.vertices) > 1e-5]
    I = sorted({i for f in q for i in f}); m = {v: k for k, v in enumerate(I)}; o = objet(nom, V[I] + Nn[I] * (e[I] - .0004)[:, None], [[m[i] for i in f] for f in q]); o.data.materials.append(mat)
    if sub: subdiviser(o, sub)
    return o
def bruit(p, f, g=0):
    from mathutils import noise
    return np.array([noise.noise(Vector((a * f[0] + g, b * f[1], c * f[2]))) for a, b, c in np.asarray(p)])
def zone_barbe(x, y, z, joue=.0):
    """La barbe pleine : les pattes, la mâchoire, le menton, la moustache ; pas la lèvre."""
    from tete import repere; x, y, z = repere(x, y, z); X = np.abs(x); haut = np.interp(X, [0, .012, .026, .036, .048, .060, .070, .080], [.0425, .0418, .0380, .0310, .0300, .0500, .105, .135]) + joue; bas = np.interp(z, [-.02, .02, .06, .10], [.02, -.012, -.030, -.034])
    k = lisse(haut - y, -.0010, .0028 + .0070 * lisse(X, .028, .045)) * lisse(y - bas, -.002, .008) * lisse(z, .012, .020); bouche = ((x / .0295) ** 2 + ((y - .0232) / np.where(y > .0232, .0098, .0118)) ** 2); k *= 1 - lisse(X, .0725, .0765) * lisse(z, .050, .040) * lisse(y, .005, .035); k *= lisse(bouche, .90, 1.35); nez = lisse(.0425 - y, 0, .002) + (X > .03); oreille = .017 + .015 * lisse(y, -.012, .055); k *= lisse(z, oreille, oreille + .012) * (1 - .70 * lisse(y, .045, .085))   # pas sur le lobe ; la patte s'affine en montant
    k = k * (1 - .60 * (1 - lisse(((X - .0165) / .0090) ** 2 + ((y - .0078) / .0046) ** 2, .10, 1.30))) * (1 - .25 * lisse(y, .028, .031) * (X < .030))   # la peau de part et d'autre de la mouche ; la moustache, plus claire
    return k * np.clip(nez, 0, 1)
def barbe(t, poil, long=.0042):
    """Une barbe taillée, en volume, avec ses brins peignés vers le bas."""
    f = lambda x, y, z: (lambda k: long * k * (.72 + .45 * lisse(-y, -.03, .02)) * (1 + .22 * bruit(np.stack([x, y, z], 1), (260, 70, 260))))(zone_barbe(x, y, z)); return [coque('barbe', t, f, matiere_brins(poil), sub=1)]
def matiere_brins(c, c2=None):
    """Des poils courts : un relief étiré dans le sens du peigne (le haut)."""
    m = matiere('brins', c, .66, Specular_IOR_Level=.3); nt = m.node_tree; p = nt.nodes['Principled BSDF']; k = noeud(nt, 'ShaderNodeTexCoord'); g = noeud(nt, 'ShaderNodeMapping'); g.inputs['Scale'].default_value = (900, 900, 150); w = noeud(nt, 'ShaderNodeTexNoise', Scale=1., Detail=3.); b = noeud(nt, 'ShaderNodeBump', Strength=.8, Distance=.0009); ra = noeud(nt, 'ShaderNodeValToRGB')
    nt.links.new(k.outputs['Object'], g.inputs[0]); nt.links.new(g.outputs[0], w.inputs['Vector']); nt.links.new(w.outputs[0], b.inputs['Height']); nt.links.new(b.outputs[0], p.inputs['Normal']); e = ra.color_ramp.elements; C = np.array(lin(c)); e[0].position = .35; e[0].color = tuple(C * [.45, .45, .45, 1]); e[1].position = .70; e[1].color = tuple(np.minimum(C * [2.4, 2.2, 2.0, 1], 1)) if c2 is None else lin(c2); nt.links.new(w.outputs[0], ra.inputs[0]); nt.links.new(ra.outputs[0], p.inputs['Base Color']); return m
def ras(t, mat):
    """Très court, net au front."""
    f = lambda x, y, z: .0042 * lisse(y - ligne(x, z), 0, .004) * lisse(y, .118, .165) * (1 + .12 * bruit(np.stack([x, y, z], 1), (160, 160, 160))); return coque('cheveux', t, f, matiere_brins('#1a1210') if mat is None or mat.name.startswith('cheveux') and not mat.get('m') else mat)
def meches(t, mat, n=640, graine=4, leger=False):
    """Mi-longs, coiffés en arrière : des mèches plates qui se couvrent, du front vers la nuque."""
    r = np.random.default_rng(graine); T = arbre(t); P, _ = semer(t, n, lambda x, y, z: (y > ligne(x, z) + .003) * (y > .140 - .03 * lisse(z, -.02, -.07)), graine, .0085 if leger else .0050); L = []; m = 7 if leger else 12
    for p in P:
        x0 = p[0]; q = np.array(p); C = []; av = lisse(-q[1], .03, .09); long = r.uniform(.050, .075); h = r.uniform(.0040, .0095) + .009 * av; d = np.array([x0 * 1.6 + r.normal(0, .05), 1., .55 * av]); pas = long / (m - 1)
        for k in range(m):
            s, N, _, _ = T.find_nearest(Vector(q)); s, N = np.array(s), np.array(N); u = k / (m - 1); C.append(s + N * (h * math.sin(math.pi * min(1, u * .62 + .10)) - .001)); d = d - N * (d @ N); d = d / np.linalg.norm(d); q = s + d * pas; d = d + np.array([0, .10, -.10 * (1 - av)])
        u = np.linspace(0, 1, m); L.append(tube(C, (.0062 if leger else .0039) * np.sin(np.pi * np.clip(u * .86 + .10, 0, 1)) ** .6, *((5, 0) if leger else (16, .18)), r.uniform(-.4, .4)))
    return fondre(t, reunir('cheveux', L, mat, 0 if leger else 1), mat, leger)
