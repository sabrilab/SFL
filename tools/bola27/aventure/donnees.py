# Les villes du mode histoire de Bola 27 (22/12/2026) : public/jeu/aventure/<ville>.bin, -sol*.webp, -autour.webp.
#
# Demande de Sabri et Ilyes (vocal, 22/12) : on tombe du ciel au-dessus d'une map où flottent les cartes des missions, et
# on atterrit « dans une ville carrément faite en 3D […] des villes comme Roubaix, Marcq-en-Barœul », les vrais stades.
#
# Sources, toutes en Licence Ouverte 2.0 (IGN, Géoplateforme data.geopf.fr, sans clé) :
#   BD TOPO V3 (WFS) : bâtiments (emprise, hauteur, toit, murs), routes (largeur), végétation, eau, terrains de sport ;
#   BD ORTHO (WMS)   : la photo aérienne, posée au sol et sur les toits.
#
#   python3 tools/bola27/aventure/donnees.py --cache /tmp/geo roubaix marcq peronne metropole
#
# Le repère d'une ville : l'origine à son centre (VILLES), x vers l'est, z vers le sud, en mètres (plan tangent). La photo
# est demandée en longitude / latitude, donc droite dans ce repère.
#
# <ville>.bin (petit-boutiste) : "BOL1", puis quatre blocs, chacun précédé de son nombre (uint32) :
#   bâtiments  n(u8) genre(u8 : 0 maison à deux pans, 1 toit plat, 2 église, 3 grand volume) mur(u8 : 0 brique, 1 enduit, 2 béton,
#              3 pierre) alea(u8) haut(u16, dm : l'égout) faite(u16, dm : ce que le toit ajoute) mitoyen(u32 : un bit par mur partagé
#              avec un voisin au moins aussi haut) puis n × (x i16, z i16) en dm ;
#   arbres     x i16, z i16 (dm), taille u8 (dm), genre u8 ;
#   routes     n(u8) importance(u8) largeur(u8, dm) sens(u8) puis n × (x i16, z i16) en dm ;
#   surfaces   n(u8) genre(u8 : 0 eau, 1 terrain de foot ou rugby, 2 petit terrain, 3 piste ; des lignes : 4 promenade
#              pavée, 5 passage piéton) puis n × (x i16, z i16).
import argparse, io, json, math, os, random, struct, sys, urllib.parse, urllib.request
from PIL import Image, ImageChops, ImageDraw, ImageFilter
Image.MAX_IMAGE_PIXELS = None

VILLES = {  # centre (lat, lon), demi-côté (m)
    'roubaix': (50.6895, 3.1832, 1775),
    'marcq': (50.66465, 3.09350, 900),
    'peronne': (50.56420, 3.17150, 900),
}
METROPOLE = (50.6300, 3.1300, 18000)
KY = 111240.0
kx = lambda lat: 111412.84 * math.cos(math.radians(lat)) - 93.5 * math.cos(3 * math.radians(lat))
ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.normpath(os.path.join(ICI, '../../../public/jeu/aventure'))


LIGNES = []  # (genre, points en mètres) : la promenade et les passages piétons, donnés par voyage.py


def lire(url, essais=4):
    for k in range(essais):
        try: return urllib.request.urlopen(url, timeout=180).read()
        except Exception as e: err = e
    raise err


def wfs(couche, ville, cache):
    f = os.path.join(cache, f'{ville}-{couche}.json')
    if os.path.exists(f): return json.load(open(f))
    la, lo, d = VILLES[ville]; dla, dlo = (d + 150) / KY, (d + 150) / kx(la)
    out, debut = [], 0
    while True:
        q = dict(SERVICE='WFS', VERSION='2.0.0', REQUEST='GetFeature', TYPENAMES='BDTOPO_V3:' + couche, SRSNAME='EPSG:4326', OUTPUTFORMAT='application/json', COUNT=5000, STARTINDEX=debut,
                 BBOX=f'{la - dla},{lo - dlo},{la + dla},{lo + dlo},urn:ogc:def:crs:EPSG::4326')
        l = json.loads(lire('https://data.geopf.fr/wfs/ows?' + urllib.parse.urlencode(q)))['features']
        out += l; debut += len(l)
        if len(l) < 5000: break
    os.makedirs(cache, exist_ok=True); json.dump(out, open(f, 'w')); return out


def photo(la, lo, d, px, cache, nom):
    """La photo aérienne du carré de demi-côté d (m), px de côté, demandée par tuiles de 2048."""
    f = os.path.join(cache, f'{nom}-{px}.png')
    if os.path.exists(f): return Image.open(f).convert('RGB')
    im = Image.new('RGB', (px, px)); t = 2048; n = max(1, px // t); w = px // n
    dla, dlo = d / KY, d / kx(la)
    for i in range(n):
        for j in range(n):
            bb = (la + dla - 2 * dla * (j + 1) / n, lo - dlo + 2 * dlo * i / n, la + dla - 2 * dla * j / n, lo - dlo + 2 * dlo * (i + 1) / n)
            q = dict(SERVICE='WMS', VERSION='1.3.0', REQUEST='GetMap', LAYERS='ORTHOIMAGERY.ORTHOPHOTOS', STYLES='', CRS='EPSG:4326', BBOX=','.join(map(str, bb)), WIDTH=w, HEIGHT=w, FORMAT='image/jpeg')
            im.paste(Image.open(io.BytesIO(lire('https://data.geopf.fr/wms-r/wms?' + urllib.parse.urlencode(q)))), (i * w, j * w))
    os.makedirs(cache, exist_ok=True); im.save(f); return im
def boucher(im):
    """La photo de l'IGN s'arrête à la frontière belge (du blanc) : le reste est rempli de la même campagne, prise ailleurs dans l'image."""
    vide = im.convert('L').point(lambda v: 255 if v >= 254 else 0).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(15)); n = im.size[0]
    if not vide.getbbox(): return im
    for autre in (im.transpose(Image.ROTATE_180), im.transpose(Image.FLIP_LEFT_RIGHT), im.transpose(Image.FLIP_TOP_BOTTOM), im.transpose(Image.ROTATE_90).crop((n // 5, 0, n // 5 + n, n))):
        trou = autre.convert('L').point(lambda v: 255 if v >= 254 or v == 0 else 0).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(15)); ok = ImageChops.subtract(vide, trou)
        im = Image.composite(autre, im, ok); vide = ImageChops.multiply(vide, trou)
    return Image.composite(Image.new('RGB', im.size, (96, 100, 78)), im, vide)


def anneaux(g):
    """Les anneaux extérieurs d'une géométrie."""
    c = g['coordinates']
    return [p[0] for p in c] if g['type'] == 'MultiPolygon' else [c[0]] if g['type'] == 'Polygon' else []
def lignes(g):
    return g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]
def aire(p): return abs(sum(p[k - 1][0] * p[k][1] - p[k][0] * p[k - 1][1] for k in range(len(p)))) / 2
def dedans(x, z, p):
    c = False; j = len(p) - 1
    for i in range(len(p)):
        (xi, zi), (xj, zj) = p[i], p[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
        j = i
    return c
def simplifier(p, eps):
    """Douglas-Peucker sur une ligne ouverte."""
    if len(p) < 3: return p
    (ax, az), (bx, bz) = p[0], p[-1]; dx, dz = bx - ax, bz - az; L = math.hypot(dx, dz)
    best, k = 0, 0
    for i in range(1, len(p) - 1):
        x, z = p[i]
        d = abs((x - ax) * dz - (z - az) * dx) / L if L > 1e-6 else math.hypot(x - ax, z - az)
        if d > best: best, k = d, i
    if best <= eps: return [p[0], p[-1]]
    return simplifier(p[:k + 1], eps)[:-1] + simplifier(p[k:], eps)
def simplifier_anneau(p, eps):
    p = p[:-1] if p[0] == p[-1] else p
    if len(p) < 5: return p
    a = 0; b = max(range(len(p)), key=lambda i: math.dist(p[0], p[i]))
    return simplifier(p[a:b + 1], eps)[:-1] + simplifier(p[b:] + [p[0]], eps)[:-1]


def ville(nom, cache):
    la, lo, D = VILLES[nom]; X = kx(la); r = random.Random(27)
    loc = lambda q: ((q[0] - lo) * X, -(q[1] - la) * KY)
    dm = lambda v: max(-32767, min(32767, round(v * 10)))
    ici = lambda p, m=0: any(abs(x) < D + m and abs(z) < D + m for x, z in p)
    # ── les bâtiments
    bats = []
    for f in wfs('batiment', nom, cache):
        P = f['properties']
        if P['etat_de_l_objet'] != 'En service': continue
        for a in anneaux(f['geometry']):
            p = [loc(q) for q in a]
            if not ici(p) or max(abs(v) for q in p for v in q) > 3200: continue
            A = aire(p); h = P['hauteur'] or 0
            if A < 14 or (A < 28 and P['usage_1'] == 'Annexe'): continue
            if h < 2.2: h = 3 if A < 60 else 5
            p = simplifier_anneau(p, 0.35 if A < 400 else 0.6)
            if len(p) < 3 or len(p) > 200: continue
            if sum(p[k - 1][0] * p[k][1] - p[k][0] * p[k - 1][1] for k in range(len(p))) < 0: p = p[::-1]
            mn, mx = P['altitude_minimale_toit'], P['altitude_maximale_toit']
            faite = max(0.0, min(6.0, (mx - mn))) if mn and mx else 0
            eglise = P['nature'] in ('Eglise', 'Chapelle')
            m = (P.get('materiaux_des_murs') or '')[:1]
            mur = 0 if m == '4' or eglise else 2 if m in '35' and m else 3 if m in '12' and m else (0 if r.random() < 0.72 else 1)
            if P['nature'].startswith('Industriel') and m != '4': mur = 2 if r.random() < 0.5 else 0
            genre = 2 if eglise and A > 150 else 0 if A < 260 and len(p) <= 8 and h < 14 else 3 if A > 900 else 1
            bats.append({'p': [(dm(x), dm(z)) for x, z in p], 'h': h, 'f': faite, 'g': genre, 'm': mur, 'a': r.randrange(256), 'A': A})
    # les murs mitoyens : l'arête d'un voisin au moins aussi haut, à 30 cm près (milieu et direction)
    grille = {}
    for i, b in enumerate(bats):
        for k in range(len(b['p'])):
            (x0, z0), (x1, z1) = b['p'][k], b['p'][(k + 1) % len(b['p'])]
            for cx in range(min(x0, x1) // 100, max(x0, x1) // 100 + 1):
                for cz in range(min(z0, z1) // 100, max(z0, z1) // 100 + 1): grille.setdefault((cx, cz), []).append((i, x0, z0, x1, z1))
    caches = 0
    for i, b in enumerate(bats):
        bits = 0
        for k in range(min(32, len(b['p']))):
            (x0, z0), (x1, z1) = b['p'][k], b['p'][(k + 1) % len(b['p'])]
            L = math.hypot(x1 - x0, z1 - z0)
            if L < 1: bits |= 1 << k; continue
            ux, uz = (x1 - x0) / L, (z1 - z0) / L; couvert = []
            vus = set()
            for q in (0.1, 0.5, 0.9):
                mx, mz = x0 + (x1 - x0) * q, z0 + (z1 - z0) * q
                for (j, a0, b0, a1, b1) in grille.get((int(mx // 100), int(mz // 100)), ()):
                    if j == i or bats[j]['h'] < b['h'] - 1.2: continue
                    l = math.hypot(a1 - a0, b1 - b0)
                    if l < 1: continue
                    vx, vz = (a1 - a0) / l, (b1 - b0) / l
                    if abs(ux * vz - uz * vx) > 0.15: continue
                    t = (mx - a0) * vx + (mz - b0) * vz
                    if -4 <= t <= l + 4 and abs((mx - a0) * vz - (mz - b0) * vx) < 4: vus.add(q); break
            if len(vus) == 3: bits |= 1 << k; caches += 1
        b['bits'] = bits
    # ── les routes
    LARG = {'Type autoroutier': 11, 'Bretelle': 5, 'Route à 2 chaussées': 7.5, 'Rond-point': 7, 'Route à 1 chaussée': 6, 'Route empierrée': 4, 'Chemin': 2.4, 'Sentier': 1.6, 'Escalier': 2, 'Piste cyclable': 2.2}
    routes = []
    for f in wfs('troncon_de_route', nom, cache):
        P = f['properties']
        if P.get('fictif') or P['etat_de_l_objet'] != 'En service' or str(P.get('position_par_rapport_au_sol') or '0') not in ('0', '1'): continue
        w = P.get('largeur_de_chaussee') or LARG.get(P['nature'], 5); w = max(1.4, min(20, w))
        for l in lignes(f['geometry']):
            p = simplifier([loc(q) for q in l], 0.25)
            if len(p) > 1 and ici(p, 60): routes.append((p, int(P['importance']) if str(P['importance']).isdigit() else 6, w, 1 if 'Sens' in (P.get('sens_de_circulation') or '') else 0, P['nature']))
    # ── les arbres : semés dans les zones de végétation, à l'écart des bâtiments et des routes
    occ = {}
    for i, b in enumerate(bats):
        xs = [q[0] for q in b['p']]; zs = [q[1] for q in b['p']]
        for cx in range(min(xs) // 200, max(xs) // 200 + 1):
            for cz in range(min(zs) // 200, max(zs) // 200 + 1): occ.setdefault((cx, cz), []).append(i)
    arbres = []
    def poser(x, z, t, g):
        if abs(x) > D or abs(z) > D: return
        X10, Z10 = round(x * 10), round(z * 10)
        if any(dedans(X10, Z10, bats[i]['p']) for i in occ.get((X10 // 200, Z10 // 200), ())): return
        if gRoute[int((z + D) / (2 * D) * 1023.99)][int((x + D) / (2 * D) * 1023.99)] : return
        arbres.append((x, z, t, g))
    petit = Image.new('L', (1024, 1024)); dr = ImageDraw.Draw(petit); e = 1024 / (2 * D)
    for p, _, w, _, _ in routes: dr.line([((x + D) * e, (z + D) * e) for x, z in p], fill=255, width=max(1, round((w + 1) * e)))
    px = petit.load(); gRoute = [[px[i, j] > 0 for i in range(1024)] for j in range(1024)]
    for f in wfs('zone_de_vegetation', nom, cache):
        n = f['properties']['nature']
        pas = {'Haie': 6, 'Bois': 7.5, 'Forêt fermée de feuillus': 7.5, 'Zone arborée': 8.5, 'Forêt ouverte': 11, 'Peupleraie': 7, 'Verger': 7}.get(n, 9)
        for a in anneaux(f['geometry']):
            p = [loc(q) for q in a]
            if not ici(p): continue
            x0, x1 = max(-D, min(q[0] for q in p)), min(D, max(q[0] for q in p)); z0, z1 = max(-D, min(q[1] for q in p)), min(D, max(q[1] for q in p))
            z = z0 + pas / 2
            while z < z1:
                x = x0 + pas / 2
                while x < x1:
                    a_, b_ = x + (r.random() - .5) * pas * .9, z + (r.random() - .5) * pas * .9
                    if dedans(a_, b_, p): poser(a_, b_, 5 + r.random() * 7, 1 if n == 'Peupleraie' or r.random() < .12 else 0)
                    x += pas
                z += pas
    # ── les surfaces : l'eau, les terrains
    surf = []
    for couche, genre in (('surface_hydrographique', 0), ('terrain_de_sport', None)):
        for f in wfs(couche, nom, cache):
            n = f['properties']['nature']; g = genre if genre is not None else 1 if n.startswith('Grand') else 2 if n.startswith('Petit') else 3 if n.startswith('Piste') else 2
            for a in anneaux(f['geometry']):
                p = simplifier_anneau([loc(q) for q in a], 0.4 if g else 0.8)
                if 3 <= len(p) <= 255 and ici(p) and max(abs(v) for q in p for v in q) < 3200: surf.append((g, p))
    surf += [(g, p) for g, p in LIGNES if 2 <= len(p) <= 255 and ici(p)]
    # ── le fichier
    o = io.BytesIO(); o.write(b'BOL1'); W = lambda f, *a: o.write(struct.pack('<' + f, *a))
    W('I', len(bats))
    for b in bats:
        W('BBBBHHI', len(b['p']), b['g'], b['m'], b['a'], round(b['h'] * 10), round(b['f'] * 10), b['bits'])
        for q in b['p']: W('hh', *q)
    W('I', len(arbres))
    for x, z, t, g in arbres: W('hhBB', dm(x), dm(z), round(t * 10), g)
    vraies = [q for q in routes if len(q[0]) <= 255]
    W('I', len(vraies))
    for p, i, w, s, _ in vraies:
        W('BBBB', len(p), i, min(255, round(w * 10)), s)
        for x, z in p: W('hh', dm(x), dm(z))
    W('I', len(surf))
    for g, p in surf:
        W('BB', len(p), g)
        for x, z in p: W('hh', dm(x), dm(z))
    os.makedirs(SORTIE, exist_ok=True); open(os.path.join(SORTIE, nom + '.bin'), 'wb').write(o.getvalue())
    print(nom, len(bats), 'bâtiments,', caches, 'murs mitoyens cachés,', sum(len(b['p']) for b in bats), 'murs,', len(arbres), 'arbres,', len(vraies), 'routes,', len(surf), 'surfaces,', o.tell() // 1024, 'ko')
    # ── les photos : la ville (grande et petite), ses environs
    sol = photo(la, lo, D, 4096 if D > 1000 else 2048, cache, nom + '-sol')
    if D > 1000: sol.save(os.path.join(SORTIE, nom + '-sol.webp'), quality=58, method=6); sol.resize((2048, 2048), Image.LANCZOS).save(os.path.join(SORTIE, nom + '-sol-tel.webp'), quality=62, method=6)
    else: sol.save(os.path.join(SORTIE, nom + '-sol.webp'), quality=62, method=6)
    boucher(photo(la, lo, 4800, 2048, cache, nom + '-autour')).save(os.path.join(SORTIE, nom + '-autour.webp'), quality=58, method=6)


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('--cache', default='/tmp/geo/cache'); a.add_argument('villes', nargs='+'); a = a.parse_args()
    for v in a.villes:
        if v == 'metropole': os.makedirs(SORTIE, exist_ok=True); boucher(photo(*METROPOLE, 2048, a.cache, 'metropole')).save(os.path.join(SORTIE, 'metropole.webp'), quality=62, method=6)
        else: ville(v, a.cache)
