"""Les coupes du personnage Bola (23/12/2026, Bola : « au niveau des cheveux, c'est encore assez brouillon […] juste la forme ») : des
masses pleines et nettes, taillées comme dans une pâte. Des mèches larges et une calotte, fondues en un seul volume, puis allégées."""
from cheveux import *

def calotte(t, epais, dedans=.005):
    """La base : la peau du crâne épaissie de epais(x, y, z), fermée par-dessous."""
    me = t.data; V = points(t); J = versJeu(V); J[:, 1] -= HAUT; J /= ECHELLE; e = epais(*J.T); N = np.empty(len(V) * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
    q = [list(p.vertices) for p in me.polygons if max(e[i] for i in p.vertices) > 1e-5]; I = sorted({i for f in q for i in f}); m = {v: k for k, v in enumerate(I)}; n = len(I); F = [[m[i] for i in f] for f in q]; bord = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): bord[(a, b)] = 1
    F2 = F + [[i + n for i in f[::-1]] for f in F] + [[b, a, a + n, b + n] for a, b in bord if (b, a) not in bord]
    return [tuple(p) for p in np.concatenate([V[I] + N[I] * (e[I] - .0002)[:, None], V[I] - N[I] * dedans])], F2
def reduire(o, k, **options):
    """Moins de points, mais la lumière du modèle fin : chaque point gardé reprend la normale de la surface d'avant."""
    if k >= 1: return o
    n = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('normal', n); n = n.reshape(-1, 3); X = [tuple(p.vertices) for p in o.data.polygons]; Q = points(o); T = BVHTree.FromPolygons([tuple(p) for p in Q], X)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = k; [setattr(m, a, v) for a, v in options.items()]; appliquer(o); r = []; m = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('normal', m); m = m.reshape(-1, 3)
    for p, q in zip(points(o), m):
        h, _, f, _ = T.find_nearest(Vector(p)); s = X[f]; w = 1 / (np.linalg.norm(Q[list(s)] - np.array(h), axis=1) + 1e-6); v = w @ n[list(s)]; v /= np.linalg.norm(v) + 1e-12; r.append(v if v @ q > .2 else q)
    a = o.data.attributes.get('fine') or o.data.attributes.new('fine', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.array(r, 'f').ravel()); return o
def peigner(o, t, L):
    """Où chaque point se trouve en travers de sa mèche (0 à 1, 0,5 au milieu) : le jeu y peint des brins qui suivent la mèche."""
    A, B, R = [], [], []
    for v, f in L:
        c = max(len(q) for q in f); n = len(v) // c
        if len(v) % c or c not in (7, 8) or n > 40: continue                # (la calotte n'a pas de sens)
        W = np.array([tuple(p) for p in v]).reshape(n, c, 3); m = W.mean(1); r = np.linalg.norm(W - m[:, None], axis=2).mean(1); A.append(m[:-1]); B.append(m[1:]); R.append((r[:-1] + r[1:]) / 2)
    P = points(o); b = np.full(len(P), .5); T = arbre(t)
    if A:
        A, B, R = np.concatenate(A), np.concatenate(B), np.concatenate(R); D = B - A; l = (D * D).sum(1) + 1e-12
        for i, p in enumerate(P):
            q = np.clip(((p - A) * D).sum(1) / l, 0, 1); e = p - A - D * q[:, None]; k = int(np.argmin(np.linalg.norm(e, axis=1) - R)); N = np.array(T.find_nearest(Vector(p))[1]); w = np.cross(D[k] / math.sqrt(l[k]), N); w /= np.linalg.norm(w) + 1e-9; b[i] = .5 + .5 * np.clip((e[k] @ w) / (R[k] * 1.25), -1, 1)
    E = np.array([e.vertices[:] for e in o.data.edges])                        # adouci d'un voisin à l'autre : pas de zigzag d'un triangle à l'autre
    for _ in range(2):
        s, k = np.zeros(len(b)), np.zeros(len(b)); [(np.add.at(s, E[:, i], b[E[:, 1 - i]]), np.add.at(k, E[:, i], 1)) for i in (0, 1)]; b = .5 * b + .5 * s / np.maximum(k, 1)
    a = o.data.attributes.new('brin', 'FLOAT', 'POINT'); a.data.foreach_set('value', b.astype('f')); return o
def masse(nom, t, L, n, grain=.0021, poli=4, ras_=-.0016, ile=60):
    """Tout fondre en un volume, le polir, retirer ce qui est sous la peau, alléger à n points."""
    V, F = [], []
    for v, f in L: o = len(V); V += [tuple(p) for p in v]; F += [tuple(i + o for i in g) for g in f]
    o = objet(nom, V, F); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = grain; m.adaptivity = 0; appliquer(o)
    m = o.modifiers.new('p', 'SMOOTH'); m.iterations = poli; m.factor = .5; appliquer(o); T = arbre(t); b = bmesh.new(); b.from_mesh(o.data); jeter = []
    for v in b.verts:
        s, N, _, _ = T.find_nearest(v.co)
        if (v.co - s).dot(N) < ras_: jeter.append(v)
    bmesh.ops.delete(b, geom=jeter, context='VERTS')
    vus = set(); iles = []
    for v in b.verts:
        if v in vus: continue
        pile, bloc = [v], []; vus.add(v)
        while pile:
            a = pile.pop(); bloc.append(a)
            for e in a.link_edges:
                w = e.other_vert(a)
                if w not in vus: vus.add(w); pile.append(w)
        iles.append(bloc)
    bmesh.ops.delete(b, geom=[v for i in iles if len(i) < ile for v in i], context='VERTS'); b.to_mesh(o.data); b.free(); o.data.update(); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    k = n / len(o.data.vertices)
    reduire(o, k); peigner(o, t, L)
    o.data.materials.append(bpy.data.materials.get('x') or matiere('x', '#101010')); return o

SOMMET = np.array([0, .205, -.020])
def coiffer(T, p, sens, long, haut, pas=10, chute=0., rayon=.007, bout=.15, arque=.0, bas=-1.):
    """Une mèche plantée en p : elle suit sens(kit) le long du crâne, à haut mètres, et tombe de chute."""
    q = np.array(p, float); C = []; d0 = None
    for k in range(pas):
        u = k / (pas - 1); s, N, _, _ = T.find_nearest(Vector(q)); s, N = np.array(s), np.array(N); h = haut(u) if callable(haut) else haut; ecart = (q - s) @ N
        if ecart < h or not chute: q = s + N * h
        C.append(q.copy()); K = versJeu(q[None])[0]; K[1] -= HAUT; K /= ECHELLE; d = jeu(np.asarray(sens(K, u), float)); d = d - N * (d @ N) * (1 if ecart < h * 1.6 else 0); d = d / (np.linalg.norm(d) + 1e-9); d0 = d if d0 is None else d0 * .45 + d * .55; d0 = d0 / np.linalg.norm(d0)
        if K[1] < bas: break
        q = q + d0 * long / (pas - 1)
    u = np.linspace(0, 1, len(C)); R = rayon * np.minimum(1, .55 + 2.2 * u) * np.sqrt(np.clip(1 - np.clip((u - .45) / .55, 0, 1) ** 2 * (1 - bout ** 2), 0, 1)); return tube(C, R, 8)
dessus = lambda x, y, z: (y > ligne(x, z) + .004) * (y > np.where(z > .03, .140, .140 - .030 * lisse(z, 0, -.07)))
def rase(t, n=520):
    """La tondeuse : une peau de cheveux, nette au front."""
    return masse('rase', t, [calotte(t, lambda x, y, z: .0024 * lisse(y - ligne(x, z), 0, .004) * lisse(y, .098, .160))], n, .0013, 2, -.0004)
def court(t, n=1800, graine=2):
    """Court partout, couché vers l'avant ; la ligne du front reste nette, rien ne coule aux tempes."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: (.0062 + .0030 * lisse(y, .165, .195)) * lisse(y - ligne(x, z), 0, .005) * lisse(y, .116, .162); P, _ = semer(t, 95, lambda x, y, z: (y > ligne(x, z) + .012) * (y > .164), graine, .0098)
    return masse('court', t, [calotte(t, f)] + [coiffer(T, p, lambda K, u: (.35 * K[0] / .06 + .25 + .30 * math.sin(4 * u + 90 * p[0]), .0, 1.), r.uniform(.024, .034), lambda u, h=r.uniform(.8, 1.25): .0085 + .0045 * h * math.sin(math.pi * min(1, .2 + .75 * u)), 9, rayon=r.uniform(.0056, .0070), bout=.34, bas=.1645) for p in P], n, .0018, poli=3, ras_=-.0008)
def releve(t, n=2400, graine=17):
    """Relevé au-dessus du front et couché de côté, les côtés courts."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: (.0095 + .0100 * lisse(z, .01, .07)) * (1 - .72 * lisse(np.abs(x), .034, .062)) * lisse(y - ligne(x, z), 0, .009) * lisse(y, .120, .176); P, _ = semer(t, 80, lambda x, y, z: (y > ligne(x, z) + .003) * (y > .166) * (np.abs(x) < .054), graine, .0102)
    def sens(K, u): av = lisse(K[2], .020, .070); return (.42 - .25 * K[0] / .05, .75 * av * (1 - u), -.45 - .45 * (1 - av))
    return masse('releve', t, [calotte(t, f)] + [coiffer(T, p, lambda K, u, a=r.normal(0, .28): tuple(np.array(sens(K, u)) + np.array([a, 0, .12 * math.sin(5 * u + 9 * a)])), r.uniform(.044, .072), lambda u, d=float(lisse(-p[1], -.01, .07)), k=r.uniform(.72, 1.22): .0095 + (.004 + .0175 * d * k) * math.sin(math.pi * min(1, .10 + .75 * u)), 12, rayon=r.uniform(.0050, .0086), bout=.14, bas=.168) for p in P], n, .0018, 4, -.0008)
def degrade_(t, n=1300, graine=6):
    """Le dégradé : les côtés rasés, le dessus en brosse douce."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: .0130 * lisse(y - ligne(x, z), 0, .007) * lisse(y, .128, .172); P, _ = semer(t, 80, lambda x, y, z: (y > ligne(x, z) + .008) * (y > .158), graine, .0105)
    return masse('degrade', t, [calotte(t, f)] + [coiffer(T, p, lambda K, u: (.9 * K[0] / .06 + r.normal(0, .3), .6, .7), r.uniform(.014, .020), lambda u: .010 + .008 * u, 6, rayon=r.uniform(.0056, .0074), bout=.4) for p in P], n, ras_=-.0008)
def meche(t, n=1700, graine=4):
    """Coiffé en arrière, de larges mèches couchées (l'image de Bola)."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: (.0105 + .006 * lisse(z, .02, .07)) * lisse(y - ligne(x, z), 0, .008) * lisse(y, .126, .170); P, _ = semer(t, 85, lambda x, y, z: (y > ligne(x, z) + .003) * (y > .148), graine, .0105)
    return masse('meche', t, [calotte(t, f)] + [coiffer(T, p, lambda K, u: (.45 * K[0] / .06 + .10, .25 * lisse(K[2], .04, .09), -1.), r.uniform(.055, .080) * (.55 + .45 * lisse(-p[1], -.06, .01)), lambda u: (.0085 + .0125 * lisse(-p[1], .02, .08) * math.sin(math.pi * min(1, .15 + u * .8))) * (1 - .55 * u * lisse(p[1], -.02, .03)), 11, rayon=r.uniform(.0066, .0088)) for p in P], n, .0020, 3, -.0008)
def boucle(t, n=3000, graine=5):
    """De grosses mèches souples et ondulées, qui partent de l'épi ; dégradées sur les côtés (l'image de Bola)."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: (.0100 + .0050 * lisse(y, .175, .200)) * lisse(y - ligne(x, z), 0, .008) * lisse(y, .126, .160)
    P, _ = semer(t, 150, lambda x, y, z: dessus(x, y, z) * (y > .146 - .012 * lisse(-z, 0, .05)), graine, .0104); L = [calotte(t, f)]
    for p in P:
        J = (versJeu(p[None])[0] - [0, HAUT, 0]) / ECHELLE; e = .66 + .34 * float(lisse(J[1], .140, .172)); a, o, g = r.normal(0, .45), r.uniform(0, 6.28), r.uniform(.7, 1.15)
        def sens(K, u, a=a, o=o, g=g):
            dx, dz = K[0] - .008, K[2] + .012; h = np.hypot(dx, dz) + 1e-6; q = a + g * math.sin(o + 5.2 * u); c, i = math.cos(q), math.sin(q); m = min(1, h / .030); return ((dx * c - dz * i) / h * m + (1 - m) * .7, -.25, (dx * i + dz * c) / h * m + (1 - m) * .7)
        L.append(coiffer(T, p, sens, r.uniform(.026, .038) * e * (1 - .38 * float(lisse(J[2], .035, .070))), lambda u, e=e, k=r.uniform(.8, 1.3) + .35 * float(lisse(J[2], .035, .070)): e * (.0085 + .0095 * k * math.sin(math.pi * min(1, .18 + .80 * u))), 11, rayon=r.uniform(.0056, .0074) * e, bout=.34, bas=.128 + .024 * float(lisse(J[2], .025, .055)) - .022 * float(lisse(-J[2], .02, .05))))
    return masse('boucle', t, L, n, .0017, 3, ile=900)
def frise(t, n=4600, graine=21):
    """De grandes boucles en volume, qui débordent des tempes."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: .0200 * lisse(y - ligne(x, z), 0, .020) * lisse(y, .075, .150); P, N = semer(t, 150, lambda x, y, z: (y > ligne(x, z) + .008) * (y > .098), graine, .0112); L = [calotte(t, f)]
    for p, q in zip(P, N):
        J = (versJeu(p[None])[0] - [0, HAUT, 0]) / ECHELLE; e = float(f(*J)); q = q + np.array([0, -.10, -.10 * (J[1] < .13)]); q /= np.linalg.norm(q); u = np.cross(q, r.normal(size=3)); u /= np.linalg.norm(u); w = np.cross(q, u); k = np.linspace(0, 1, 13); a = r.uniform(0, 6.28) + r.uniform(4.6, 6.4) * k * r.choice((-1, 1)); rb = r.uniform(.0090, .0118)
        L.append(tube(p + q * (e * .55 + .017 * k)[:, None] + rb * (1 - .20 * k)[:, None] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w), .0058 * np.sqrt(np.clip(1 - (k * 1.6 - .8) ** 4, .35, 1)), 7))
    return masse('frise', t, L, n, .0017, 6, ile=900)
def afro(t, n=3200, graine=8):
    """Une boule ronde, à peine bosselée."""
    r = np.random.default_rng(graine); f = lambda x, y, z: .036 * lisse(y - ligne(x, z), 0, .030) * lisse(y, .070, .150); P, N = semer(t, 400, lambda x, y, z: (y > ligne(x, z) + .012) * (y > .100), graine, .0064); L = [calotte(t, f)]
    for p, q in zip(P, N):
        J = (versJeu(p[None])[0] - [0, HAUT, 0]) / ECHELLE; e = float(f(*J)); c = p + q * e; s = r.uniform(.0064, .0086) * min(1, .4 + e / .03); L.append(tube([c + np.array([0, 0, h * s]) for h in (-.95, -.6, 0, .6, .95)], s * np.array([.31, .8, 1, .8, .31]), 8))
    return masse('afro', t, L, n, .0019, 3)
def long_(t, n=3800, graine=11):
    """Longs, la raie au milieu, derrière les oreilles, jusqu'à la nuque."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: .0095 * lisse(y - ligne(x, z), 0, .008) * lisse(y, .10, .14); P, _ = semer(t, 210, lambda x, y, z: (y > ligne(x, z) + .003) * (y > .112), graine, .0068)
    def sens(K, u): c = 1. if K[0] >= 0 else -1.; a = lisse(np.abs(K[0]), .02, .07); return (c * .9 * (1 - a), -.35 - 1.5 * a * lisse(K[2], .045, .0) - 1.4 * lisse(-K[2], .03, .08), -1.1 * lisse(K[2], -.075, .0) - .15)
    return masse('long', t, [calotte(t, f)] + [coiffer(T, p, sens, r.uniform(.17, .22), lambda u, h=r.uniform(.0085, .0125), o=r.uniform(0, 6): h + .004 * math.sin(3 * u) + .0012 * math.sin(7 * u + o), 18, chute=1, rayon=r.uniform(.0042, .0068), bout=.08, bas=-.050 + r.uniform(0, .035)) for p in P], n, .0017, 2)
def locks(t, n=2600, graine=13):
    """Des locks : des cordes pleines qui tombent du sommet."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: .0070 * lisse(y - ligne(x, z), 0, .008) * lisse(y, .10, .14); P, _ = semer(t, 74, lambda x, y, z: (y > ligne(x, z) + .008) * (y > .128), graine, .0135); L = [calotte(t, f)]
    for p in P:
        a = r.normal(0, .18)
        def sens(K, u, a=a): d = K - SOMMET; h = np.hypot(d[0], d[2]) + 1e-6; av = lisse(K[2], .03, .08); c = 1. if K[0] >= 0 else -1.; return (.7 * d[0] / h + c * av * 1.3 + a, -.7 - 1.9 * lisse(h, .05, .085) * (1 - .6 * av), d[2] / h * (1 - 1.1 * av) - av * .7)
        L.append(coiffer(T, p, sens, r.uniform(.105, .165), lambda u: .0095 + .003 * u, 16, chute=1, rayon=r.uniform(.0052, .0062), bout=.75, bas=-.02))
    return masse('locks', t, L, n, .0017, 2)
def frange(t, n=1900, graine=31):
    """La frange qui tombe sur le front, un peu de côté ; les côtés courts mais pleins."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: .0100 * lisse(y - ligne(x, z), 0, .007) * lisse(y, .108, .150); P, _ = semer(t, 100, lambda x, y, z: (y > ligne(x, z) + .014) * (y > .152), graine, .0098)
    def sens(K, u): h = np.hypot(K[0], K[2] + .02) + 1e-6; av = lisse(K[2], -.03, .02); return (.40 * av + .55 * K[0] / h, -.25 - .9 * lisse(K[2], .055, .085), (K[2] + .02) / h * (1 - av) + 1.0 * av)
    return masse('frange', t, [calotte(t, f)] + [coiffer(T, p, sens, r.uniform(.040, .058) * (1 + .35 * lisse(-p[1], .0, .05)), lambda u: .0105 - .0045 * u, 11, rayon=r.uniform(.0056, .0074), bout=.22, bas=.139 + r.uniform(0, .008)) for p in P], n, .0019, 3, -.0008)
def plaque(t, n=1900, graine=33):
    """Plaqués en arrière : une nappe lisse, à peine peignée."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: .0060 * lisse(y - ligne(x, z), 0, .006) * lisse(y, .104, .140); P, _ = semer(t, 105, lambda x, y, z: (y > ligne(x, z) + .002) * (y > .128), graine, .0088)
    return masse('plaque', t, [calotte(t, f)] + [coiffer(T, p, lambda K, u: (.25 * K[0] / .06, -.10 - .5 * lisse(np.abs(K[0]), .04, .07), -1.), r.uniform(.060, .085), lambda u: .0072 + .0020 * math.sin(math.pi * u), 11, rayon=r.uniform(.0050, .0066), bout=.12, bas=.108) for p in P], n, .0018, 2, -.0008)
COUPES = {'rase': rase, 'court': court, 'degrade': degrade_, 'meche': meche, 'boucle': boucle, 'frise': frise, 'afro': afro, 'long': long_, 'locks': locks, 'frange': frange, 'plaque': plaque, 'releve': releve}

def barbe_nette(t, nom, long, n, masque=None):
    """La barbe en une masse lisse, taillée net."""
    f = lambda x, y, z: long * lisse(zone_barbe(x, y, z) * (1 if masque is None else masque(x, y, z)), .30, 1.05) * (.78 + .45 * lisse(-y, -.03, .02)); return masse(nom, t, [calotte(t, f, .003)], n, .0015, 3, -.0009)
def ombre_barbe(t):
    """La barbe de deux jours : une teinte sur la peau. Rend l'objet et la part de peau par point."""
    f = lambda x, y, z: .0007 * lisse(zone_barbe(x, y, z), .02, .20); o = coque('ombre', t, f, bpy.data.materials['x'], sub=0); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 1100 / len(o.data.vertices); appliquer(o); J = versJeu(points(o)); J[:, 1] -= HAUT; J /= ECHELLE; k = lisse(zone_barbe(*J.T), .10, .90); return o, np.stack([1 - .52 * k, 1 - .50 * k, 1 - .46 * k], 1)
def anneau(c, a, b, r, forme=2., n=30):
    """Le tour d'un verre (kit), en tube."""
    q = np.linspace(0, 2 * np.pi, n, endpoint=False); C = np.stack([c[0] + a * np.sign(np.cos(q)) * np.abs(np.cos(q)) ** (2 / forme), c[1] + b * np.sign(np.sin(q)) * np.abs(np.sin(q)) ** (2 / forme), np.full(n, c[2])], 1); C[:, 2] -= .22 * np.maximum(np.abs(C[:, 0]) - .02, 0); D = C - np.array(c); D[:, 2] = 0; D /= np.linalg.norm(D, axis=1)[:, None]; V, F = [], []; m = 6
    for i in range(n):
        for k in range(m): w = 2 * math.pi * k / m; V.append(jeu(monde(C[i] + r * (math.cos(w) * D[i] + math.sin(w) * np.array([0, 0, 1])))))
    for i in range(n):
        for k in range(m): j = (i + 1) % n; kk = (k + 1) % m; F.append((i * m + k, j * m + k, j * m + kk, i * m + kk))
    return V, F
def lunettes(nom, a, b, r, forme):
    """Une monture : deux verres, le pont, les branches jusqu'aux oreilles."""
    y, z = .0975, .1170; L = [anneau((s * .0345, y, z), a, b, r, forme) for s in (1, -1)]; ligne_ = lambda Q, r: tube([jeu(monde(np.array(q, float))) for q in Q], [r * ECHELLE] * len(Q), 6)
    L.append(ligne_([(-.0345 + a, y + b * .35, z), (0, y + b * .50, z + .003), (.0345 - a, y + b * .35, z)], r * .9))
    for s in (1, -1): x = .0345 + a; L.append(ligne_([(s * x, y + b * .4, z - .22 * (x - .02)), (s * .0700, y + b * .4, z - .024), (s * .0755, y + .006, .052), (s * .0785, y + .006, .012), (s * .0785, y - .002, -.002)], r * .85))
    V, F = [], []
    for v, f in L: o = len(V); V += [tuple(p) for p in v]; F += [tuple(i + o for i in g) for g in f]
    o = objet(nom, V, F); o.data.materials.append(bpy.data.materials['x']); return o
