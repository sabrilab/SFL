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
    E = np.array([e.vertices[:] for e in o.data.edges])                        # la lumière d'une mèche pleine : sans les petites facettes du volume
    for _ in range(6):
        s = n * 1.; [np.add.at(s, E[:, i], n[E[:, 1 - i]]) for i in (0, 1)]; n = s / (np.linalg.norm(s, axis=1, keepdims=True) + 1e-12)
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
            q = np.clip(((p - A) * D).sum(1) / l, 0, 1); e = p - A - D * q[:, None]; ec = np.linalg.norm(e, axis=1) - R; k = int(np.argmin(ec)); N = np.array(T.find_nearest(Vector(p))[1]); w = np.cross(D[k] / math.sqrt(l[k]), N); w /= np.linalg.norm(w) + 1e-9; b[i] = .5 + .5 * np.clip((e[k] @ w) / (R[k] * 1.25), -1, 1) if ec[k] < .0012 else 0.   # loin de toute mèche : la calotte, un duvet court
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
def coiffer(T, p, sens, long, haut, pas=10, chute=0., rayon=.007, bout=.15, arque=.0, bas=-1., colle=0., racine=1.):
    """Une mèche plantée en p : elle suit sens(kit) le long du crâne, à haut mètres, et tombe de chute ; colle la ramène vers la peau quand elle s'en écarte."""
    q = np.array(p, float); C = []; d0 = None
    for k in range(pas):
        u = k / (pas - 1); s, N, _, _ = T.find_nearest(Vector(q)); s, N = np.array(s), np.array(N); h = (haut(u) if callable(haut) else haut) * min(1, racine + (1 - racine) * 5 * u); ecart = (q - s) @ N
        if ecart < h or not chute: q = s + N * h
        C.append(q.copy()); K = versJeu(q[None])[0]; K[1] -= HAUT; K /= ECHELLE; d = jeu(np.asarray(sens(K, u), float)); d = d - N * (d @ N) * (1 if ecart < h * 1.6 else 0); d = d - N * colle * min(1.5, max(0., ecart / h - 1.1)); d = d / (np.linalg.norm(d) + 1e-9); d0 = d if d0 is None else d0 * .45 + d * .55; d0 = d0 / np.linalg.norm(d0)
        if K[1] < bas and k > 1: break
        q = q + d0 * long / (pas - 1)
    u = np.linspace(0, 1, len(C)); R = rayon * np.minimum(1, .55 + 2.2 * u) * np.sqrt(np.clip(1 - np.clip((u - .45) / .55, 0, 1) ** 2 * (1 - bout ** 2), 0, 1)); return tube(C, R, 8)
def lisiere(t, P, x0, x1, bas=.12, pas=.0098, dedans=.0022):
    """Une première rangée de racines, tout au bord du front, de x0 à x1 (repère de la tête) ; celles de P trop près s'effacent."""
    V = points(t); J = versJeu(V); J[:, 1] -= HAUT; J /= ECHELLE; e = np.abs(J[:, 1] - ligne(J[:, 0], J[:, 2]) - dedans); B = V[(e < .0022) * (J[:, 2] > .012) * (J[:, 0] > x0) * (J[:, 0] < x1) * (J[:, 1] > bas)]; R = []
    for p in B[np.argsort(B[:, 0])]:
        if all(np.linalg.norm(p - q) > pas for q in R): R.append(p)
    return np.array(R + [p for p in P if all(np.linalg.norm(p - q) > pas * .8 for q in R)])
def milieu(t, P, ecart=.0046, pas=.0088, fond=-.052):
    """La raie au milieu : une rangée de racines de chaque côté, au ras du trait ; celles de P trop près s'effacent."""
    V = points(t); J = versJeu(V); J[:, 1] -= HAUT; J /= ECHELLE; x = np.abs(J[:, 0]); B = V[(np.abs(x - ecart) < .0024) * (J[:, 1] > ligne(J[:, 0], J[:, 2]) + .003) * (J[:, 1] > .13) * (J[:, 2] > fond)]; R = []
    for c in (1, -1):
        for p in sorted((q for q in B if repere(q)[0] * c > 0), key=lambda q: -repere(q)[2]):
            if all(np.linalg.norm(p - q) > pas for q in R if repere(q)[0] * c > 0): R.append(p)
    return np.array(R + [p for p in P if all(np.linalg.norm(p - q) > pas * .62 for q in R)])
ROND = ((-1.08, -.95), (-.93, .02), (-.50, .72), (.02, 1.08), (.54, .72), (.95, .02), (1.08, -.95)); BRINR = (0., .16, .33, .5, .67, .84, 1.)
def lisser(C, R, n):
    """Le même chemin avec n points, sur une courbe qui passe par tous (Catmull-Rom) : plus de coins au contour."""
    P = np.vstack([2 * C[0] - C[1], C, 2 * C[-1] - C[-2]]); X, Y = [], []
    for t in np.linspace(0, len(C) - 1, n):
        i = min(int(t), len(C) - 2); u = t - i; a, b, c, d = P[i:i + 4]; X.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)); Y.append(R[i] * (1 - u) + R[i + 1] * u)
    return np.array(X), np.array(Y)
def lame(v, T, plat=.62, rond=0):
    """Une mèche de modélisateur : une lame bombée, posée à plat sur le crâne, l'arête au milieu et les bords fins."""
    W = np.array([tuple(p) for p in v]).reshape(-1, 8, 3); C = W.mean(1); R = np.linalg.norm(W - C[:, None], axis=2).mean(1); D = np.gradient(C, axis=0); D /= np.linalg.norm(D, axis=1)[:, None] + 1e-12; V, F = [], []; g = None
    k = [(c - np.array(s)) @ np.array(n) for c in C for s, n, _, _ in [T.find_nearest(Vector(c))]]; d0 = next((i for i in range(len(C) - 2) if k[i + 1] > .0005), 0); C, R, D = C[d0:], R[d0:], D[d0:]; pr = ROND if rond else ((-1.25, -.55), (-.72, .52), (.06, 1.), (.76, .46), (1.25, -.55)); q = len(pr)
    if rond: C, R = lisser(C, R, rond); D = np.gradient(C, axis=0); D /= np.linalg.norm(D, axis=1)[:, None] + 1e-12
    m = len(C)
    for c, r, d in zip(C, R, D):
        n = np.array(T.find_nearest(Vector(c))[1]); w = np.cross(d, n); w /= np.linalg.norm(w) + 1e-9; w = w if g is None or w @ g > 0 else -w; g = w if g is None else g * .4 + w * .6; g = g / np.linalg.norm(g); h = np.cross(g, d); h = h if h @ n > 0 else -h
        V += [c + r * (x * g + plat * y * h) for x, y in pr]
    for i in range(m - 1):
        for k in range(q): a, b = i * q + k, i * q + (k + 1) % q; F.append((a, b, b + q, a + q))
    return V, F + [tuple(range(q))[::-1], tuple((m - 1) * q + k for k in range(q))]
BRIN = (0., .26, .53, .80, 1.)
def cacher(o, t, rayons=56, portee=.10):
    """Retirer ce que personne ne voit : le dessous des lames, les racines sous les pointes d'à côté. (Les normales sont prises avant.)"""
    P = points(o); n = np.empty(len(P) * 3); o.data.vertices.foreach_get('normal', n); n = n.reshape(-1, 3); a = o.data.attributes.new('fine', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', n.astype('f').ravel()); X = [tuple(p.vertices) for p in o.data.polygons]; Q = points(t)
    B = BVHTree.FromPolygons([tuple(p) for p in P] + [tuple(p) for p in Q], X + [tuple(i + len(P) for i in p.vertices) for p in t.data.polygons]); i = np.arange(rayons) + .5; f = np.arccos(1 - 2 * i / rayons); g = (1 + 5 ** .5) / 2; D = np.stack([np.sin(f) * np.cos(2 * np.pi * i / g), np.sin(f) * np.sin(2 * np.pi * i / g), np.cos(f)], 1); m = bmesh.new(); m.from_mesh(o.data); m.normal_update(); jeter = []
    def vu(c, q): return any(B.ray_cast(Vector(c + q * .0003), Vector(d), portee)[0] is None for d in D if d @ q > .02)
    for face in m.faces:
        q = np.array(face.normal); c = np.array(face.calc_center_median()); V = [np.array(v.co) for v in face.verts]; S = [c, *(c + (v - c) * .85 for v in V)]
        if face.calc_area() > 1.2e-5: S += [c + ((V[i] + V[i - 1]) / 2 - c) * h for i in range(len(V)) for h in (.45, .9)] + [c + (v - c) * .45 for v in V]  # les grandes faces de la calotte : un coin peut se voir entre deux mèches
        if not any(vu(k, q) for k in S): jeter.append(face)
    bmesh.ops.delete(m, geom=jeter, context='FACES'); bmesh.ops.delete(m, geom=[v for v in m.verts if not v.link_faces], context='VERTS'); m.to_mesh(o.data); m.free(); o.data.update()
def lames(nom, t, socle, L, plat=.62, fond=0., rond=0):
    """Des mèches qui restent séparées, l'une sur l'autre comme des tuiles, au-dessus d'une calotte : rien n'est fondu, chaque bord se lit."""
    T = arbre(t); o = masse(nom, t, [socle], 700, .0020, 3); V = [tuple(p) for p in points(o)]; F = [tuple(p.vertices) for p in o.data.polygons]; b = [fond] * len(V); bpy.data.objects.remove(o)
    for v, _, *A in L:                                                      # (A : la boule sur laquelle la lame se pose, à la place du crâne)
        k = len(V); v, f = lame(v, A[0] if A else T, plat, rond); V += [tuple(p) for p in v]; F += [tuple(i + k for i in g) for g in f]; b += list(BRINR) * (len(v) // 7) if rond else list(BRIN) * (len(v) // 5)
    o = objet(nom, V, F); a = o.data.attributes.new('brin', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.array(b, 'f')); m = bmesh.new(); m.from_mesh(o.data); bmesh.ops.recalc_face_normals(m, faces=m.faces); m.to_mesh(o.data); m.free(); cacher(o, t, 150 if rond else 56); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    o.data.materials.append(bpy.data.materials.get('x') or matiere('x', '#101010')); return o
def pelote(nom, t, socle, L, n, grain=.0016, poli=3):
    """Des boucles qui se touchent : fondues en une masse pleine, le creux entre deux boucles reste, plus aucun morceau séparé."""
    return masse(nom, t, [socle] + L, n, grain, poli, -.0010, 400)
class Boule:
    """Le crâne gonflé de f : la surface où se posent les mèches, avec les normales du crâne, donc sans marche au bord."""
    def __init__(b, T, f, mini=.0075): b.T, b.f, b.m = T, f, mini
    def find_nearest(b, p): s, n, i, d = b.T.find_nearest(p); return s + n * max(b.m, float(b.f(*repere(s)))), n, i, d
def ondules(t, r, f, n, longueur, rayon, onde, serre, chute, hasard=.0, plein=.6, pas=.0104, mini=.0018):
    """Des mèches ondulées rangées depuis l'épi, posées sur un volume gonflé de f : semées sur ce volume, elles se recouvrent comme des tuiles, sans trou ; elles dépassent à peine du bord."""
    V, F = calotte(t, f); m = len(V) // 2; F = [i for i in F if max(i) < m]; V = np.array(V[:m]); T = arbre(t); B = Boule(T, f); e_ = lambda p: float(f(*repere(T.find_nearest(Vector(p))[0]))); L = []
    A = np.array([(V[i[0]], V[i[1]], V[i[2]]) for i in F] + [(V[i[0]], V[i[2]], V[i[3]]) for i in F if len(i) > 3]); a = np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1); P = np.empty((0, 3))
    for k in r.choice(len(A), 9000, p=a / a.sum()):                          # des racines à distance égale, partout sur le volume
        u, w = sorted(r.random(2)); p = A[k, 0] * u + A[k, 1] * (w - u) + A[k, 2] * (1 - w)
        if len(P) < n and (not len(P) or np.linalg.norm(P - p, axis=1).min() > pas) and e_(p) > mini: P = np.vstack([P, p])
    for p in sorted(P, key=lambda p: repere(p)[1]):
        k = plein + (1 - plein) * min(1, e_(p) / .018); o, a = r.uniform(0, 6.28), r.normal(0, hasard)
        def sens(K, u, o=o, a=a): dx, dz = K[0], K[2] + .030; h = np.hypot(dx, dz) + 1e-6; q = a + onde * math.sin(o + serre * u); c, i = math.cos(q), math.sin(q); return ((dx * c - dz * i) / h, -chute, (dx * i + dz * c) / h)
        v, _ = coiffer(B, p, sens, r.uniform(.9, 1.1) * longueur * k, lambda u, h=r.uniform(.6, 1.2), o=o: .0030 + .0042 * h * math.sin(math.pi * min(1, .10 + .85 * u)) + .0012 * math.sin(o + 1.3 * serre * u), 14, rayon=.008, bas=-1); C = np.array([tuple(q) for q in v]).reshape(-1, 8, 3).mean(1)
        x = next((i for i in range(2, len(C)) if e_(C[i]) < .0010), len(C)) + 2
        if x < len(C):
            C = C[:x]
            if x < 8: continue
        u = np.linspace(0, 1, len(C)); L.append((*tube(C, r.uniform(.9, 1.12) * rayon * k * np.minimum(1, .55 + 2.2 * u) * np.sqrt(np.clip(1 - np.clip((u - .45) / .55, 0, 1) ** 2 * .84, 0, 1)), 8), B))
    return L
dessus = lambda x, y, z: (y > ligne(x, z) + .004) * (y > np.where(z > .03, .140, .140 - .030 * lisse(z, 0, -.07)))
def rase(t, n=520):
    """La tondeuse : une peau de cheveux, nette au front."""
    return masse('rase', t, [calotte(t, lambda x, y, z: .0024 * lisse(y - ligne(x, z), 0, .004) * lisse(y, .098, .160))], n, .0013, 2, -.0004)
def nuque(t, T, r, bas, larg=.0086, n=44, haut_=.0125, pose=0.):
    """L'arrière : des lames plantées autour de l'épi, qui descendent vers la nuque en s'ouvrant un peu."""
    P, _ = semer(t, n, lambda x, y, z: (z < -.020) * (y > bas + .012), int(r.integers(1, 99)), .0128); L = []
    for p in sorted(P, key=lambda p: repere(p)[1]):
        J = repere(p); a = r.normal(0, .06); e = .72 + .28 * float(lisse(J[1], bas, .19))
        L.append(coiffer(T, p, lambda K, u, a=a: (.55 * K[0] / .06 + a, -.75, -.75 * lisse(K[1], .165, .195) - .02), r.uniform(.050, .064) * e, lambda u, e=e, h=r.uniform(.9, 1.1): (-.004 + (.004 + haut_ * e * h) * float(lisse(u, -.35, .50))) * (1 - pose * float(lisse(u, .45, 1))), 11, rayon=r.uniform(.9, 1.1) * larg * e, bout=.05, bas=bas))
    return L
def flancs(t, T, r, bas, larg=.0092, n=46, haut_=.0118, pose=0.):
    """Les côtés : des lames qui passent sans trou de la nuque au front, droites derrière, de plus en plus couchées vers l'avant."""
    P, _ = semer(t, n, lambda x, y, z: (np.abs(x) > .036) * (y > bas + .012) * (y < .196) * (z > -.062) * (z < .046) * (y > ligne(x, z) + .004), int(r.integers(1, 99)), .0122); L = []
    for p in sorted(P, key=lambda p: repere(p)[1]):
        J = repere(p); a = r.normal(0, .05); e = .70 + .30 * float(lisse(J[1], bas, .190))
        def sens(K, u, a=a): v = float(lisse(K[2], -.066, .030)); return (.40 * math.copysign(1, K[0]), -.80 + .28 * v, -.34 + 1.16 * v + a)
        L.append(coiffer(T, p, sens, r.uniform(.044, .058) * e, lambda u, e=e, h=r.uniform(.9, 1.1): (-.004 + (.004 + haut_ * e * h) * float(lisse(u, -.35, .50))) * (1 - pose * float(lisse(u, .40, 1))), 11, rayon=r.uniform(.9, 1.1) * larg * e, bout=.05, bas=bas))
    return L
def sculpter(nom, t, f, vent, larg, creux, n, graine=5, tour=.5, axe=(0, .112, -.012), pointes=None, travers=False, epi=None, tombant=None, pli=-.012):
    """Une seule masse coiffée, taillée comme dans l'argile (ses images) : le volume f, puis de longs sillons qui suivent vent(a, w), le peigne.
    a : l'angle autour de la tête, d'une oreille à l'autre ; w : l'avancée du front vers la nuque ; larg et creux(a, w) : la largeur (en angle) et la profondeur des mèches.
    pointes(x, y, z) : de combien les mèches dépassent, chacune finit en pointe ; travers : elles partent de la raie du milieu et tombent sur les côtés ; epi : elles partent en étoile de ce point ;
    tombant(x, y, z) : de 0 à 1, où la masse s'écarte à l'horizontale et tombe comme un rideau, au lieu de suivre la peau."""
    o = t.copy(); o.data = t.data.copy(); bpy.context.collection.objects.link(o); K = kit(points(o)); e = f(K[:, 0], K[:, 1] + (pointes(*K.T) * 1.3 if pointes else 0), K[:, 2]); b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table()
    if tombant:                                                            # deux rangs de plus : le bord du rideau rentre dans le cou au lieu de s'arrêter en dents
        for _ in range(3): e = np.array([max([e[v.index]] + [.5 * e[r.other_vert(v).index] for r in v.link_edges]) if K[v.index][2] < -.004 else e[v.index] for v in b.verts])
    bmesh.ops.delete(b, geom=[q for q in b.faces if max(e[v.index] for v in q.verts) <= 1e-5], context='FACES'); bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context='VERTS')
    b.to_mesh(o.data); b.free(); m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2; m.subdivision_type = 'SIMPLE'; appliquer(o); T = arbre(t)
    P, N = points(o), []
    N = np.empty(len(P) * 3); o.data.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); A = np.array([ar.vertices[:] for ar in o.data.edges])
    def lisser(v, k):
        for _ in range(k):
            s = v * 1.; c = np.ones(len(v)); [(np.add.at(s, A[:, i], v[A[:, 1 - i]]), np.add.at(c, A[:, i], 1)) for i in (0, 1)]; v = s / c.reshape(-1, *[1] * (v.ndim - 1))
        return v
    N = lisser(N, 30); N /= np.linalg.norm(N, axis=1)[:, None]; K = kit(P); d = K - np.array(axe); r = np.linalg.norm(d, axis=1); w = np.arccos(np.clip(d[:, 2] / r, -1, 1)); a = np.arctan2(d[:, 0], d[:, 1])
    if epi:
        h = np.array(epi) - np.array(axe); h /= np.linalg.norm(h); av = np.array([0, 0, 1.]) - h * h[2]; av /= np.linalg.norm(av); c = np.cross(h, av); w = np.arccos(np.clip(d @ h / r, -1, 1)); a = np.arctan2(d @ c, d @ av)
    if travers: a, w = np.where(a > 0, w, w - 3.2), np.abs(a)
    a0 = a.copy()                                                          # remonter chaque point jusqu'à la racine de sa mèche, au front
    for k in range(40): v = w * (1 - (k + .5) / 40); a0 = a0 - vent(a0, v) * w / 40
    R = np.random.default_rng(graine); ph = R.uniform(0, 6.28, 6); B = [-3.6]
    while B[-1] < 3.4: B.append(B[-1] + larg * R.uniform(.62, 1.42))
    B = np.array(B); s = a0 + larg * .30 * np.sin(2.1 * w + 5 * a0 + ph[0]) + larg * .16 * np.sin(4.7 * w - 9 * a0 + ph[1]); k = np.clip(np.searchsorted(B, s) - 1, 0, len(B) - 2); q = np.clip((s - B[k]) / (B[k + 1] - B[k]), 0, 1); h = R.uniform(.72, 1.25, len(B))[k]
    bombe = np.where(q < .62, np.sin(np.pi / 2 * np.clip(q / .62, 0, 1)) ** .9, np.sqrt(np.clip(1 - ((q - .62) / .38) ** 2, 0, 1)))    # une pente douce, puis un bord franc : chaque mèche passe sur la suivante
    fin = .5 + .5 * np.cos(6.283 * (3 * q + .25 * np.sin(3 * w + ph[2]))); e = np.maximum(0, f(K[:, 0], K[:, 1] + (pointes(*K.T) * h * np.clip(1 - np.abs(2 * q - 1) ** 1.4, 0, 1) if pointes else 0), K[:, 2])); e = lisser(e, 4); c = creux(a, w) * lisse(e, .0008, .0060)
    if tombant:
        b = tombant(*K.T)[:, None]; R = np.stack([K[:, 0], 0 * r, K[:, 2]], 1); R /= np.linalg.norm(R, axis=1)[:, None] + 1e-9; N = N * (1 - b) + np.array([jeu(v) for v in R]) * b; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9; e = e - (.016 + .026 * lisse(pli - K[:, 1], 0, .016)) * np.maximum(b[:, 0], .14) * (1 - lisse(e, 0, .0075))
    if pointes and not tombant: e = e - .0060 * (1 - lisse(e, .0002, .0024)) * lisse(K[:, 2], .030, .050)      # sous les pointes, au front, rien ne reste collé à la peau
    P2 = P + N * (e - .0002 + c * (h * bombe - .55) - .16 * c * fin * bombe)[:, None]; o.data.vertices.foreach_set('co', lisser(P2, 1).ravel()); o.data.update()
    at = o.data.attributes.new('brin', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.where(k % 2, 1 - q, q).astype('f')); o.name = nom; o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    reduire(o, n / len(P)); o.data.materials.clear(); o.data.materials.append(bpy.data.materials.get('x') or matiere('x', '#101010')); return o
def kit(P):
    K = versJeu(P); K[:, 1] -= HAUT; return K / ECHELLE
def court(t, n=4600, graine=5):
    """Court sur les côtés, le dessus plus long, levé au front et couché de côté : de longues mèches souples dans une seule masse (l'image de Bola)."""
    haut = lambda x, y, z: lisse(y, .160, .190)
    f = lambda x, y, z: (.0058 + haut(x, y, z) * (.0060 + .0100 * lisse(z, .000, .062))) * lisse(y - ligne(x, z), 0, .0065) * lisse(y, .122, .172)
    vent = lambda a, w: np.where(a < .55, -.75 * lisse(-a, -.55, .10) , .60 * lisse(a, .55, 1.2)) * lisse(w, .05, .6) * (1 - .85 * lisse(w, .9, 1.7))
    return sculpter('court', t, f, vent, .165, lambda a, w: .0034 + .0016 * lisse(-np.abs(a), -1.1, -.4), n, graine)
def releve(t, n=4600, graine=17):
    """Relevé haut au-dessus du front, une grosse vague qui part vers l'arrière, les côtés ras."""
    f = lambda x, y, z: (.0030 + lisse(y, .164, .190) * (.0070 + .0190 * lisse(z, -.005, .062) * (1 - .55 * lisse(np.abs(x), .030, .062)))) * lisse(y - ligne(x, z), 0, .0070) * lisse(y, .132, .172)
    vent = lambda a, w: -.34 * lisse(w, .05, .6) * (1 - lisse(w, .9, 1.6)) * lisse(-np.abs(a), -1.3, -.6)
    return sculpter('releve', t, f, vent, .19, lambda a, w: .0020 + .0036 * lisse(-np.abs(a), -1.0, -.5), n, graine)
def degrade_(t, n=0, graine=7):
    """Court et bouclé serré sur le dessus, les côtés en dégradé."""
    f = lambda x, y, z: .0085 * lisse(y - ligne(x, z), 0, .008) * lisse(y, .146, .170)
    return grappe('degrade', t, f, graine, 175, .0088, lambda J: .0064, .0056, (.020, .028), (.0062, .0076), 9., lambda z: .160 - .010 * lisse(-z, .0, .06), lambda J: .146, .78)
def meche(t, n=4600, graine=4):
    """Coiffé en arrière, de longues mèches couchées de l'avant à la nuque (l'image de Bola)."""
    f = lambda x, y, z: (.0062 + .0048 * lisse(y, .165, .195) + .0040 * lisse(z, .02, .065)) * lisse(y - ligne(x, z), 0, .0070) * lisse(y, .112, .150)
    vent = lambda a, w: .10 * np.sin(3 * a) * lisse(w, .1, .6) * (1 - lisse(w, 1.0, 1.7))
    return sculpter('meche', t, f, vent, .15, lambda a, w: .0030 + .0008 * lisse(-np.abs(a), -1.1, -.4), n, graine)
def epais(r, fin, gros):
    """Une boucle sur trois est grosse, les autres sont moyennes ou fines : jamais une rangée de boudins pareils."""
    return r.uniform(fin + .72 * (gros - fin), gros) if r.random() < .34 else r.uniform(fin, fin + .46 * (gros - fin))
def virgules(nom, t, f, garde, graine, nb, ecart, long, ray, haut, taille, bas, n, tour=(3.4, 5.0)):
    """Des boucles courtes en virgules, qui s'emboîtent et se fondent en une seule masse bosselée : garde : où elles poussent, taille(J) : de fine à pleine, haut(J) : (le bas, la bosse)."""
    r = np.random.default_rng(graine); T = arbre(t); P, _ = semer(t, nb, garde, graine, ecart); L = []
    for p in P:
        J = repere(p); e = taille(J); h0, h1 = haut(J); o = r.uniform(0, 6.28); c = 1. if r.random() < .5 else -1.; w = r.uniform(*tour)
        def sens(K, u, o=o, c=c, w=w): a = o + c * w * u; return (math.cos(a), -.18, math.sin(a))
        L.append(coiffer(T, p, sens, r.uniform(*long) * e, lambda u, e=e, k=r.uniform(.6, 1.4), h0=h0, h1=h1: e * (h0 + h1 * k * math.sin(math.pi * min(1, .14 + .80 * u))), 11, rayon=r.uniform(*ray) * e, bout=.42, bas=bas(J)))
    return pelote(nom, t, calotte(t, f), L, n, .0009, 1)
def boucle(t, n=8200, graine=11):
    """Une masse sombre de boucles serrées, basse sur le crâne, qui descend et s'amincit sur les tempes (le joueur en noir de l'image de Bola)."""
    front = lambda x, z: ligne(x, z) + .0095 * lisse(z, .030, .060) * (1 - .5 * lisse(np.abs(x), .036, .056))   # (30/12, mesuré sur l'image : la racine au cinquième de la hauteur du visage, la nôtre au quart) le front se dégage
    pied = lambda x, z: np.where(z > .03, .092, .104 - .006 * lisse(.034 - z, 0, .034)); f = lambda x, y, z: (.0014 + .0052 * lisse(y, .124, .156) + .0014 * lisse(y, .172, .200) + .0042 * lisse(y, .150, .180) * (1 - lisse(np.abs(x), .006, .046))) * lisse(y - np.minimum(front(x, z) + .0065 * (1 - lisse(np.abs(x), .026, .038)), np.where(z < .030, .110, 9.)), 0, .008) * lisse(y - .020 * lisse(-z, .015, .040), pied(x, z) - .016, pied(x, z) + .034)
    garde = lambda x, y, z: (y > np.minimum(front(x, z) + .003, np.where(z < .030, .110, 9.))) * (y > pied(x, z) + .020 * lisse(-z, .015, .040))
    bas = lambda J: max(.082 + .018 * float(lisse(-J[2], .015, .040)), (float(front(J[0], J[2])) - (.0112 + .0060 * max(0., math.sin(J[0] * 190 + 1.1) * .6 + math.sin(J[0] * 83 + J[2] * 60) * .6)) * (1 - 1.15 * float(lisse(abs(J[0]), .026, .040)))) * float(J[2] > .046))
    return houle('boucle', t, f, garde, graine, bas, plein=1.)
def houle(nom, t, f, garde, graine, bas, leve=0., plein=0.):
    """(31/12, d'après l'image) Des boucles rondes et lisibles, de tailles mêlées, plus petites vers les tempes ; au front elles passent la racine, aux tempes elles la suivent sans la déborder ; vers le bas des côtés et de la nuque, elles rapetissent et se couchent (m0). leve : la part du volume f sur laquelle les boucles se posent."""
    r = np.random.default_rng(graine); T = arbre(t); T = Boule(T, lambda x, y, z: leve * f(x, y, z), 0.) if leve else T; L = []; P, _ = semer(t, 230, garde, graine, .0100)
    for p in sorted(P, key=lambda p: repere(p)[1] * .4 + repere(p)[2]):
        J = repere(p); pl = plein * float(lisse(J[2], .004, .034)) * float(lisse(J[1], .108, .132)); fl = float(lisse(math.hypot(J[0], .86 * (J[2] + .012)), .044, .074)) * float(lisse(J[1], .096, .118)) * (1 if leve else 1 - .70 * float(lisse(-J[2], .012, .046))); m0 = 1 - float(lisse(J[1], .112, .152)) * 1.; m0 *= 1 - pl; m0 *= float(lisse(-J[2], -.052, -.030)); e = (.52 + .20 * pl + (.48 - .20 * pl) * float(lisse(J[1], .104, .166))) * (1 - .30 * m0); w = r.uniform(3.0, 4.8); onde = math.sin(52 * J[0] + 1.3) + math.sin(44 * J[2] + 31 * J[0] + .4); c = 1. if onde + r.normal(0, .7) > 0 else -1.
        g = r.choice([.78, 1.02, 1.34], p=[.30, .42, .28]); q = float(lisse(abs(J[0]), .036, .054)) * float(lisse(J[2], .004, .030)); o = math.atan2(J[2] + .040, J[0]) - c * .60 + r.normal(0, .22)
        def sens(K, u, o=o, c=c, w=w, q=q): a = o + c * w * u ** 1.5; return (math.cos(a) * (1 - .4 * q), -.40 * (1 - u) - .5 * q, math.sin(a) * (1 - .6 * q) - .35 * q)
        L.append(coiffer(T, p, sens, r.uniform(.040, .054) * e * g * (1 - .40 * q), lambda u, e=e * (1 - .55 * fl * (1 - .7 * pl)), k=r.uniform(.7, 1.25) * (1 - .4 * q) * (1 - .35 * float(lisse(-J[2], .030, .060))) * (1 - .30 * float(lisse(J[2], .050, .072))), b=(1 - .62 * (1 - .7 * pl) * float(lisse(abs(J[0]), .040, .066)) * float(lisse(J[1], .176, .140))) * (1 - .55 * m0), d=1 + plein * float(lisse(J[1], .146, .176)) * (.75 * (1 - float(lisse(abs(J[0]), .006, .046))) - .42 * float(lisse(abs(J[0]), .030, .050))): e * b * d * (.0036 + .0086 * k * math.sin(math.pi * min(1, .10 + .80 * u))), 13, rayon=r.uniform(.0052, .0070) * e * g * (1 - .22 * fl) * (1 - .22 * float(lisse(abs(J[0]), .040, .066)) * float(lisse(J[1], .176, .140))), bout=.16, bas=bas(J) - .007 * m0 * abs(math.sin(J[0] * 911 + J[2] * 737))))
    P, _ = semer(t, 52, lambda x, y, z: garde(x, y, z) * (z > .030) * (np.abs(x) < .062) * (y < ligne(x, z) + .024), graine + 7, .0076)
    for p in P:
        J = repere(p); c = 1. if r.random() < .5 else -1.; o = r.uniform(.25, .8)
        def sens(K, u, o=o, c=c, w=r.uniform(2.0, 3.4)): a = c * (o - w * u); return (math.sin(a) * 1.1, -math.cos(a), .35)
        q = float(lisse(abs(J[0]), .028, .042)); d = r.uniform(.0010, .0085) * q   # (chacune s'arrête à sa hauteur : pas un arc au compas)
        L.append(coiffer(T, p, sens, r.uniform(.026, .038) * (1 - .35 * q), lambda u, k=r.uniform(.8, 1.3) * (1 - .45 * q): .0030 + .0042 * k * math.sin(math.pi * min(1, .14 + .70 * u)), 13, rayon=r.uniform(.0042, .0060) * (1 - .22 * q), bout=.20, bas=bas(J) if q < .05 else float(ligne(J[0], J[2])) - d))
    socle = f if leve else lambda x, y, z: f(x, y, z) * (1 - .45 * lisse(np.hypot(x, .86 * (z + .012)), .044, .074))   # (vu de dos : les boucles amincies s'enfonçaient dans le socle)
    return lames(nom, t, calotte(t, socle), [(*m, T) if leve else m for m in L if len(m[0]) >= 8 * 7], .74, .5, 18 if plein else 0 if nom == 'afro' else 16)   # (l'afro : des lames plus étroites laissaient voir la calotte)
def vagues(nom, t, f, garde, graine, nb, ecart, long, ray, haut, taille, bas, tour=(2.6, 4.0), serre=.62):
    """De larges mèches en virgule : elles partent de l'épi, suivent ensemble le même mouvement et finissent en crochet pointu ; peu nombreuses, chacune se lit."""
    r = np.random.default_rng(graine); T = arbre(t); P, _ = semer(t, nb, garde, graine, ecart); L = []
    for p in sorted(P, key=lambda p: repere(p)[1] * .4 + repere(p)[2]):
        J = repere(p); e = taille(J); h0, h1 = haut(J); w = r.uniform(*tour)
        onde = math.sin(52 * J[0] + 1.3) + math.sin(44 * J[2] + 31 * J[0] + .4); c = 1. if onde + r.normal(0, .25) > 0 else -1.   # (les voisines tournent du même côté)
        dx, dz = J[0], J[2] + .040; o = math.atan2(dz, dx) - c * .55 + r.normal(0, .16)
        def sens(K, u, o=o, c=c, w=w): a = o + c * w * u ** 1.6; return (math.cos(a), -.40 * (1 - u), math.sin(a))
        coin = 1 - .45 * float(lisse(abs(J[0]), .040, .056)) * float(lisse(J[2], .010, .035)); g = r.uniform(.82, 1.16); av = float(lisse(J[2], .045, .070)); coin *= 1 - .28 * av; cote = float(lisse(abs(J[0]), .042, .058)) * (1 - float(lisse(J[1], .158, .182))); arr = float(lisse(-J[2], .040, .070)) * (1 - float(lisse(J[1], .176, .200))); h1 = h1 * (1 - .45 * float(lisse(J[1], .178, .198))) * (1 - .45 * av) * (1 - .72 * arr) * (1 - .62 * cote); h0 = h0 * (1 - .35 * av); g = g * (1 - av) + av * r.choice([.74, .92, 1.08]); coin *= 1 - .22 * arr   # (posées au front et sur la nuque : ni visière, ni marche, ni jour à la tempe ; une frange inégale)
        L.append(coiffer(T, p, sens, r.uniform(*long) * e * coin * g, lambda u, e=e, k=r.uniform(.7, 1.5), h0=h0, h1=h1: e * (h0 + h1 * k * math.sin(math.pi * min(1, .10 + .66 * u))), 13, rayon=r.uniform(*ray) * e * g, bout=.12, bas=bas(J)))
    return lames(nom, t, calotte(t, f), [m for m in L if len(m[0]) >= 8 * 7], serre, .5)   # (coupée trop tôt au bord, une mèche ne laisserait qu'un éclat)
def anneaux(nom, t, f, garde, graine, nb, ecart, long, ray, haut, taille, bas, tour=(3.0, 5.2), serre=.62):
    """Des boucles lisibles une à une : chacune part du crâne, s'enroule en crochet et finit en pointe, le bout soulevé ; elles se recouvrent, celles du front par-dessus."""
    r = np.random.default_rng(graine); T = arbre(t); P, _ = semer(t, nb, garde, graine, ecart); L = []
    for p in sorted(P, key=lambda p: repere(p)[1] * .4 + repere(p)[2]):
        J = repere(p); e = taille(J); h0, h1 = haut(J); c = 1. if r.random() < .5 else -1.; w = r.uniform(*tour)
        dx, dz = J[0], J[2] + .030; o = math.atan2(dz, dx) - c * .9 + r.normal(0, .35)          # part vers l'extérieur de l'épi, puis s'enroule
        def sens(K, u, o=o, c=c, w=w): a = o + c * w * u ** 1.8; return (math.cos(a), -.45 * (1 - u), math.sin(a))
        coin = 1 - .45 * float(lisse(abs(J[0]), .040, .056)) * float(lisse(J[2], .010, .035))   # (aux tempes, plus courtes : pas de crocs)
        g = r.choice([.78, 1., 1.28], p=[.3, .4, .3]); av = float(lisse(J[2], .045, .070)); coin *= 1 - .30 * av; h1 = h1 * (1 - .45 * float(lisse(J[1], .178, .198)))
        L.append(coiffer(T, p, sens, r.uniform(*long) * e * coin * g, lambda u, e=e, k=r.uniform(.6, 1.4), h0=h0, h1=h1: e * (h0 + h1 * k * math.sin(math.pi * min(1, .10 + .72 * u))), 13, rayon=r.uniform(*ray) * e * g, bout=.22, bas=bas(J)))
    return lames(nom, t, calotte(t, f), L, serre, .5)
def grappe(nom, t, f, graine, nb, ecart, haut, vague, long, ray, tour, bord, lisere, garde, bout=.44):
    """Des boucles en volume : chacune part de l'épi, ondule et retombe ; haut(J) : la hauteur de la masse à cet endroit, bord : le plus bas où l'on en plante, lisere : où elles s'arrêtent."""
    r = np.random.default_rng(graine); T = arbre(t); P, _ = semer(t, nb, lambda x, y, z: (y > ligne(x, z) + .004) * (y > bord(z)), graine, ecart); L = [calotte(t, f)]; P = [(p, 0) for p in P] + [(p, 1) for p in P if np.hypot(repere(p)[0], repere(p)[2] + .038) < .032]   # l'épi : des mèches en plus le traversent
    for p, epi in P:
        J = repere(p); e = .74 + .26 * float(lisse(J[1], .110, .165)); o, g = r.uniform(0, 6.28), r.uniform(.40, .66)
        def sens(K, u, o=o, g=g, epi=epi):
            if epi: return (.75 * math.sin(o + 9 * u) - 6 * K[0], -.12, 1.)
            dx, dz = K[0], K[2] + .030; h = np.hypot(dx, dz) + 1e-6; q = g * math.sin(o + tour * u); c, s = math.cos(q), math.sin(q); return ((dx * c - dz * s) / h, -.45, (dx * s + dz * c) / h)
        L.append(coiffer(T, p, sens, r.uniform(*long) * e, lambda u, h=haut(J), k=r.uniform(.7, 1.3), o=o: h + vague * k * math.sin(math.pi * min(1, .16 + .78 * u)), 14, rayon=epais(r, *ray) * e, bout=bout, bas=lisere(J)))
    return lames(nom, t, L[0], L[1:], garde)
def frise(t, n=8200, graine=23):
    """De grandes boucles en volume, qui débordent un peu des tempes et retombent sur le front."""
    f = lambda x, y, z: (.0050 + .0160 * (1 - lisse(np.hypot(x, .86 * (z + .012)), .026, .078))) * lisse(y - ligne(x, z), 0, .012) * lisse(y - .026 * lisse(-z, .015, .050), .100, .134)
    bas = lambda J: max(.106 + .010 * float(lisse(-J[2], .015, .040)), (float(ligne(J[0], J[2])) - (.0100 + .0060 * math.sin(J[0] * 170 + .6)) * (1 - 1.15 * float(lisse(abs(J[0]), .026, .040)))) * float(J[2] > .046))
    return houle('frise', t, f, lambda x, y, z: (y > ligne(x, z) + .003) * (y > .118 + .010 * lisse(-z, .02, .06) + .016 * lisse(z, .0, .03)), graine, bas, .57)
def afro(t, n=0, graine=8):
    """Une boule ronde et pleine de boucles lisibles, qui s'amincit vers le dégradé au lieu de le surplomber."""
    f = lambda x, y, z: (.0250 + .0040 * lisse(y, .165, .195)) * lisse(y - ligne(x, z), 0, .020) * lisse(y - .012 * lisse(-z, .015, .050), .098, .168)
    bas = lambda J: max(.098, (float(ligne(J[0], J[2])) - (.0070 + .0050 * math.sin(J[0] * 170 + .6)) * (1 - 1.15 * float(lisse(abs(J[0]), .026, .040)))) * float(J[2] > .046))
    return houle('afro', t, f, lambda x, y, z: (y > ligne(x, z) + .003) * (y > .108 + .016 * lisse(z, .0, .03)), graine, bas, .62)
def long_(t, n=7000, graine=11, nom='long', fond=-.034):
    """Longs, la raie au milieu : une seule masse qui dégage le front, passe derrière les oreilles et tombe sur la nuque, les pointes inégales."""
    def f(x, y, z):
        arr = lisse(-z - .012 * lisse(y, .070, .100), -.007, .013); bas = ligne(x, z) * (1 - arr) + (fond + .0070 * np.sin(x * 120 + .7) + .0040 * np.sin(x * 260)) * arr; rond = np.maximum(0, .0955 - .0290 * lisse(.078 - y, 0, .085) + .0030 * np.sin(x * 95 + 1.) * lisse(.03 - y, 0, .05) - np.hypot(x * .93, z)) * lisse(.150 - y, 0, .09) * lisse(-z - .016 * lisse(y, .070, .100), -.012, .012)
        nuq = .0085 * np.exp(-((y - .088) / .024) ** 2) * lisse(-z, .010, .055); return np.maximum(rond, .0085 + .0045 * lisse(y, .150, .190) + .0040 * lisse(z, .02, .07) + nuq) * lisse(y - bas, 0, .0085) * (1 - .62 * np.exp(-(x / .0042) ** 2) * lisse(z, -.02, .01) * lisse(y, .15, .17))
    vent = lambda a, w: .16 * np.sin(2 * a) * lisse(w, .5, 1.) + .10 * np.sin(5 * w)
    return sculpter(nom, t, f, vent, .19, lambda a, w: .0040 * lisse(w, .12, .50), n, graine, axe=(0, .030, -.010), epi=(0, .200, .030), tombant=lambda x, y, z: lisse(.165 - y, 0, .095) * lisse(-z, -.014, .010), pointes=lambda x, y, z: .016 * lisse(-z, .030, .045), pli=fond + .022)
def locks(t, n=0, graine=13):
    """Des locks : des cordes séparées, une raie au milieu, qui retombent autour du visage et sur la nuque."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: .0052 * (1 - .60 * lisse(y, .150, .185)) * lisse(y - ligne(x, z), 0, .008) * lisse(y, .050, .080); P, _ = semer(t, 125, lambda x, y, z: (y > ligne(x, z) + .004) * (y > np.where(z < -.03, .078, .124)), graine, .0122); P = milieu(t, lisiere(t, P, -.07, .07, .124, .0125), .0056, .0112); L = []
    for p in sorted(P, key=lambda p: repere(p)[1]):
        J = repere(p); a = r.normal(0, .12); c0 = 1. if J[0] >= 0 else -1.; haute = float(lisse(J[1], .08, .18)); o = r.uniform(0, 6.28)
        def sens(K, u, a=a, c0=c0, o=o): h = np.hypot(K[0], K[2] + .01) + 1e-6; av = lisse(K[2], .005, .050); bord = lisse(h, .045, .080) * (1 - av) + av * lisse(np.abs(K[0]), .056, .074); return ((.80 * K[0] / h * (1 - av) + c0 * 1.05 * av) * (1 - .92 * bord) + a * (1 - bord) + .05 * math.sin(o + 8 * u), -.10 - 2.4 * bord, (K[2] + .01) / h * (1 - av) * (1 - .92 * bord) - .62 * av)
        L.append(coiffer(T, p, sens, .062 + .100 * haute * r.uniform(.85, 1.12), lambda u, k=r.uniform(.85, 1.2), e=haute: (.0066 + .0062 * e) * k, 12, chute=1, racine=.62, rayon=r.uniform(.0056, .0068), bout=.62, bas=-.018 + r.uniform(0, .030)))
    return lames('locks', t, calotte(t, f), L, .95)
def frange(t, n=5200, graine=31):
    """La frange qui tombe sur le front, un peu de côté : de longues mèches qui partent de l'épi, chacune en pointe ; les côtés courts mais pleins."""
    f = lambda x, y, z: (.0072 + .0056 * lisse(y, .150, .188) + .0016 * lisse(z, .04, .08)) * lisse(y - ligne(x, z), 0, .0042) * lisse(y, .112, .142)
    vent = lambda a, w: .80 * lisse(w, .10, .6) * (1 - .4 * lisse(w, .9, 1.4))
    return sculpter('frange', t, f, vent, .27, lambda a, w: .0046 * lisse(w, .06, .35), n, graine, epi=(.006, .200, -.040), pointes=lambda x, y, z: .004 + .012 * lisse(z, .020, .056) * lisse(-np.abs(x), -.070, -.050))  # (26/12, le jury : une frange en dents de scie) des mèches plus larges, couchées de côté, aux pointes courtes
def plaque(t, n=4600, graine=33):
    """Plaqués en arrière : une nappe près du crâne, peignée de sillons serrés."""
    f = lambda x, y, z: (.0050 + .0024 * lisse(y, .165, .195)) * lisse(y - ligne(x, z), 0, .0065) * lisse(y, .102, .128)
    return sculpter('plaque', t, f, lambda a, w: .06 * np.sin(4 * a) * lisse(w, .1, .6) * (1 - lisse(w, 1.0, 1.7)), .13, lambda a, w: .0024 + 0 * a, n, graine)
def repere(p):
    """Un point du monde, dans le repère de la tête (le kit)."""
    return (versJeu(np.asarray(p)[None])[0] - [0, HAUT, 0]) / ECHELLE
def raie(t, n=4600, graine=41):
    """La raie de côté : un sillon net, le dessus couché de l'autre côté et vers l'arrière ; les côtés courts."""
    xr = .031; sillon = lambda x, z: 1 - .70 * np.exp(-((x - xr) / .0034) ** 2) * lisse(z, -.045, -.020)
    f = lambda x, y, z: (.0062 + lisse(y, .158, .188) * (.0060 + .0050 * lisse(z, .000, .062)) * (1 - .75 * lisse(x, xr, xr + .010))) * lisse(y - ligne(x, z), 0, .0065) * lisse(y, .112, .160) * sillon(x, z)
    vent = lambda a, w: np.where(a < .32, -1.05 * lisse(-a, -.32, .05), .55 * lisse(a, .32, .9)) * lisse(w, .02, .5) * (1 - .85 * lisse(w, .9, 1.7))
    return sculpter('raie', t, f, vent, .15, lambda a, w: .0032 + 0 * a, n, graine)
def rideau(t, n=4600, graine=43):
    """La raie au milieu, deux pans souples qui s'ouvrent sur le front et tombent aux tempes."""
    f = lambda x, y, z: (.0070 + .0060 * lisse(y, .150, .185)) * lisse(y - ligne(x, z), 0, .0060) * lisse(y, .100, .140) * (1 - .80 * np.exp(-(x / .0034) ** 2) * lisse(z, -.04, -.01))
    return sculpter('rideau', t, f, lambda a, w: 0 * a, .19, lambda a, w: .0036 * lisse(w, .04, .30), n, graine, travers=True)
def toupet(t, n=6800, graine=45):
    """Des boucles sur le dessus, qui avancent un peu au bord du front ; les côtés rasés."""
    bord = lambda x, z: .158 - .010 * lisse(-z, .0, .06); f = lambda x, y, z: (.0050 + .0125 * (1 - lisse(np.hypot(x, .86 * (z + .006)), .026, .074))) * lisse(y - ligne(x, z), 0, .010) * lisse(y, bord(x, z) - .018, bord(x, z) + .003)
    bas = lambda J: max(.144, (float(ligne(J[0], J[2])) - (.0085 + .0065 * math.sin(J[0] * 190 + 1.1)) * (1 - 1.15 * float(lisse(abs(J[0]), .026, .040)))) * float(J[2] > .046))
    return houle('toupet', t, f, lambda x, y, z: (y > ligne(x, z) + .002) * (y > bord(x, z)), graine, bas, .55)
def milong(t, n=6000, graine=47):
    """Mi-longs : la même masse que les longs, coupée au milieu de la nuque."""
    return long_(t, n, graine, 'milong', .018)
def epi(t, n=0, graine=52):
    """Des mèches pointues dressées vers le haut et le côté, en lames séparées ; les côtés à la tondeuse."""
    r = np.random.default_rng(graine); T = arbre(t); f = lambda x, y, z: .0090 * (1 - .60 * lisse(np.abs(x), .040, .062)) * lisse(y - ligne(x, z), 0, .008) * lisse(y, .142, .172); P, N = semer(t, 78, lambda x, y, z: (y > ligne(x, z) + .001) * (y > .143) * (np.abs(x) < .066), graine, .0122); L = []
    for p, q in zip(P, N):
        J = repere(p); l0 = 1 - .45 * float(lisse(J[0], .025, .060)) * float(lisse(-J[2], .0, .04)); av = float(lisse(J[2], -.02, .07)); d = jeu(np.array([.55 + r.normal(0, .10), .85, .15 - .55 * (1 - av) + r.normal(0, .08)])); l = r.uniform(.030, .038) + .012 * av; l *= l0; k = np.linspace(0, 1, 10)[:, None]; b = jeu(np.array([.85, -.15, -.35]))
        L.append(tube(p + q * .002 + (q * .50 + d * .62) * l * k + b * l * .62 * k ** 2, r.uniform(.0112, .0136) * np.array([.80, 1, 1.08, 1.08, 1.0, .88, .70, .49, .26, .05]), 8))
    return lames('epi', t, calotte(t, f), L, .62)
class Axe:
    """Le fil d'une corde : ses lames se tournent vers le dehors, sans regarder le crâne."""
    def __init__(self, C): self.C = np.asarray(C)
    def find_nearest(self, c): c = np.array(c); q = self.C[np.argmin(((self.C - c) ** 2).sum(1))]; d = c - q; return q, d / (np.linalg.norm(d) + 1e-9), 0, 0
def twists(t, n=0, graine=51):
    """Des vanilles courtes : chacune est une petite corde torsadée, dressée sur le dessus ; dégradé dessous (l'image de Bola)."""
    r = np.random.default_rng(graine); f = lambda x, y, z: .0085 * lisse(y - ligne(x, z), 0, .007) * lisse(y, .134, .158); P, N = semer(t, 100, lambda x, y, z: (y > ligne(x, z) + .001) * (y > .146 - .012 * lisse(-z, .0, .06)), graine, .0118); L = []
    for p, q in zip(P, N):
        J = repere(p); e = .70 + .30 * float(lisse(J[1], .150, .185)); d = q + jeu(np.array([0, .30, .16])) + r.normal(0, .15, 3); d /= np.linalg.norm(d); w = np.cross(d, r.normal(size=3)); w /= np.linalg.norm(w); v = np.cross(d, w); k = np.linspace(0, 1, 8); l = r.uniform(.026, .033) * e; o = r.uniform(0, 6.28); axe = lambda k: p + d * l * k[:, None] + w * (.0075 * k ** 2)[:, None]; A = Axe(axe(np.linspace(-.2, 1.1, 30)))
        for c in (0, math.pi): a = o + c + 5.2 * k; h = .0046 * e * np.array([1, 1, 1, 1, .98, .92, .76, .40]); L.append((*tube(axe(k) + h[:, None] * (np.cos(a)[:, None] * w + np.sin(a)[:, None] * v), .0064 * e * np.array([1, 1.02, 1.04, 1.02, 1, .95, .82, .48]), 8), A))
    return lames('twists', t, calotte(t, f), L, .95)
def tresses(t, n=3600):
    """Des tresses collées : neuf rangs du front à la nuque, la peau nette entre eux."""
    T = arbre(t); C = np.array([0, .105, -.005]); L = []
    for i, a in enumerate(np.linspace(-1, 1, 9)):
        Q = []
        for h in np.linspace(math.radians(78), math.radians(-128), 64):
            x = math.sin(a * 1.02) * (1 - .45 * lisse(-h, .6, 2.2)); c = math.sqrt(max(0, 1 - x * x)); q = C + .13 * np.array([x, c * math.cos(h), c * math.sin(h)]); s, N, _, _ = T.find_nearest(Vector(jeu(monde(q)))); K = repere(s)
            if K[1] < float(ligne(K[0], K[2])) + .003 or K[1] < .040: continue
            Q.append(np.array(s) + np.array(N) * .0030)
        if len(Q) < 12: continue
        Q = np.array(Q); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; m = int(d[-1] / .0016); u = np.linspace(0, d[-1], m); W = np.stack([np.interp(u, d, Q[:, k]) for k in range(3)], 1); R = .0049 * (.80 + .30 * np.abs(np.sin(u / .0088 * math.pi + i))) * np.clip(np.minimum(u, d[-1] - u) / .006, .45, 1)
        for k in range(0, m - 1, 30): L.append(tube(W[k:k + 32], R[k:k + 32], 8))                       # (en tronçons : peigner lit les mèches de moins de 40 rangs)
    return masse('tresses', t, L, n, .0013, 1, -.0010, 200)
def chignon(t, n=4600, graine=53):
    """Attachés : une seule masse tirée en arrière, un chignon haut enroulé derrière la tête."""
    r = np.random.default_rng(graine); B = np.array([0, .178, -.086]); L = []
    def f(x, y, z): bas = np.where(np.abs(x) > .050, .092, .058); return (.0070 + .0040 * lisse(z, .010, .060)) * lisse(y - ligne(x, z), 0, .0070) * lisse(y, bas, bas + .022)
    o = sculpter('tire', t, f, lambda a, w: .05 * np.sin(4 * w), .150, lambda a, w: .0034 * lisse(w, .10, .50), n, graine, axe=(0, .100, -.005), epi=tuple(B))
    c = jeu(monde(B + np.array([0, .014, -.018]))); m = bmesh.new(); bmesh.ops.create_icosphere(m, subdivisions=3, radius=.0215); bmesh.ops.translate(m, verts=m.verts, vec=Vector(c)); A = BVHTree.FromBMesh(m); boule = ([tuple(v.co) for v in m.verts], [tuple(v.index for v in g.verts) for g in m.faces]); m.free(); X = np.array(jeu(np.array([1., 0, 0]))); Y = np.array(jeu(np.array([0, .55, -.83]))); Z = np.cross(X, Y)
    for i in range(16):                                                     # le chignon : des lames enroulées autour, l'une sur l'autre
        i0 = r.uniform(0, 6.28); b = -.85 + 1.75 * i / 15; k = np.linspace(0, 1, 13); a = i0 + 3.4 * k; h = np.clip(b + .30 * k, -.95, .97); q = np.sqrt(1 - h ** 2); L.append((*tube(c + .0225 * (q * np.cos(a))[:, None] * X + .0225 * (q * np.sin(a))[:, None] * Z + .0205 * h[:, None] * Y, .0068 * np.sqrt(np.clip(np.minimum(4 * k + .15, 3 * (1 - k) + .05), 0, 1)), 8), A))
    q = lames('chignon', t, boule, L, .60); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); q.select_set(True); bpy.context.view_layer.objects.active = q; bpy.ops.object.join(); return q
COUPES = {'rase': rase, 'court': court, 'degrade': degrade_, 'meche': meche, 'boucle': boucle, 'frise': frise, 'afro': afro, 'long': long_, 'locks': locks, 'frange': frange, 'plaque': plaque, 'releve': releve,
          'raie': raie, 'rideau': rideau, 'toupet': toupet, 'milong': milong, 'epi': epi, 'twists': twists, 'tresses': tresses, 'chignon': chignon}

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
