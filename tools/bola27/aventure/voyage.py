# Le voyage du mode histoire de Bola 27 (22/12/2026) : Rio et Tokyo, au même format que les villes du Nord (donnees.py).
#
# Demande d'Ilyes et Sabri (vocal, 22/12) : « un mode voyage […] Brésil, Japon, un peu comme foot de rue ».
#
# Sources :
#   OpenStreetMap (API 0.6, ODbL, « © OpenStreetMap ») : bâtiments, rues, parcs, plage, terrains de sport ;
#   Tokyo : les photos de l'Institut géographique japonais (地理院タイル, « 国土地理院 »), libres avec mention ;
#   Rio : Sentinel-2 cloudless 2016 d'EOX (CC BY 4.0, données Copernicus) pour la baie ; dans le quartier, le sol est
#   peint d'après OpenStreetMap (plage, parcs, places), faute de photo aérienne libre.
#
#   python3 tools/bola27/aventure/voyage.py --cache /tmp/geo/cache rio tokyo
import argparse, io, math, os, sys, time, xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import donnees as D

LIEUX = {  # centre, demi-côté de la ville (m), demi-côté de la région (m)
    'rio': (-22.9712, -43.1836, 800, 18000),
    'tokyo': (35.6596, 139.7008, 650, 18000),
}
TUILES = {'rio': ('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg', 13), 'tokyo': ('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', 18)}


def osm(nom, cache):
    """Tous les objets du carré : { noeuds: id → (lon, lat, tags), chemins: id → ([ids], tags), relations: [...] }."""
    la, lo, d, _ = LIEUX[nom]; dla, dlo = (d + 120) / D.KY, (d + 120) / D.kx(la); n = 5; N, W, R = {}, {}, {}
    for i in range(n):
        for j in range(n):
            f = os.path.join(cache, f'{nom}-osm-{i}-{j}.xml')
            if not os.path.exists(f):
                b = (lo - dlo + 2 * dlo * i / n, la - dla + 2 * dla * j / n, lo - dlo + 2 * dlo * (i + 1) / n, la - dla + 2 * dla * (j + 1) / n)
                os.makedirs(cache, exist_ok=True); open(f, 'wb').write(D.lire('https://api.openstreetmap.org/api/0.6/map?bbox=' + ','.join(f'{v:.6f}' for v in b))); time.sleep(0.5)
            for e in ET.parse(f).getroot():
                t = {q.get('k'): q.get('v') for q in e.findall('tag')}
                if e.tag == 'node': N[e.get('id')] = (float(e.get('lon')), float(e.get('lat')), t)
                elif e.tag == 'way': W[e.get('id')] = ([q.get('ref') for q in e.findall('nd')], t)
                elif e.tag == 'relation': R[e.get('id')] = ([(q.get('type'), q.get('ref'), q.get('role')) for q in e.findall('member')], t)
    return N, W, R


def nombre(v):
    try: return float(str(v).replace(',', '.').split()[0].rstrip('m'))
    except Exception: return None


def objets(nom, cache):
    """Les objets d'OpenStreetMap, avec les noms de champs de la BD TOPO que lit donnees.ville."""
    N, W, R = osm(nom, cache); pts = lambda ids: [N[i][:2] for i in ids if i in N]; S = {k: [] for k in ('batiment', 'troncon_de_route', 'zone_de_vegetation', 'surface_hydrographique', 'terrain_de_sport')}; plage, cote, verts, places = [], [], [], []
    poly = lambda p: {'type': 'Polygon', 'coordinates': [p]}
    formes = [(pts(ids), t) for ids, t in W.values()]
    for membres, t in R.values():
        if t.get('type') != 'multipolygon': continue
        l = [pts(W[r][0]) for ty, r, role in membres if ty == 'way' and role != 'inner' and r in W and r]
        # les morceaux d'un contour, mis bout à bout
        while l:
            c = l.pop(0); bouge = True
            while bouge and c and c[0] != c[-1]:
                bouge = False
                for k, q in enumerate(l):
                    if not q: continue
                    if q[0] == c[-1]: c = c + q[1:]
                    elif q[-1] == c[-1]: c = c + q[::-1][1:]
                    else: continue
                    l.pop(k); bouge = True; break
            if len(c) > 3: formes.append((c, t))
    LARG = {'motorway': 11, 'trunk': 11, 'primary': 10, 'secondary': 9, 'tertiary': 7.5, 'residential': 6, 'unclassified': 5.5, 'living_street': 5, 'service': 3.6, 'pedestrian': 6, 'footway': 2, 'cycleway': 2.2, 'steps': 2, 'path': 1.8}
    RANG = {'motorway': 1, 'trunk': 1, 'primary': 2, 'secondary': 3, 'tertiary': 4, 'residential': 5, 'unclassified': 5}
    for p, t in formes:
        if len(p) < 2: continue
        ferme = len(p) > 3 and p[0] == p[-1]
        if ferme and t.get('building', 'no') != 'no' and t.get('location') != 'underground':
            h = nombre(t.get('height')) or (nombre(t.get('building:levels')) or 0) * 3.2 or None
            if h is None: # sans hauteur connue : d'après l'emprise. Un kiosque de plage est bas, un immeuble de Copacabana monte à dix ou douze étages
                q = [((x - LIEUX[nom][1]) * D.kx(LIEUX[nom][0]), y * D.KY) for x, y in p]; A = abs(sum(q[k - 1][0] * q[k][1] - q[k][0] * q[k - 1][1] for k in range(1, len(q)))) / 2; v = (abs(hash((round(p[0][0], 5), round(p[0][1], 5)))) % 100) / 100
                h = 3.3 if A < 45 or t.get('building') in ('roof', 'kiosk') else 6 + v * 4 if A < 130 else {'rio': 27 + v * 13, 'tokyo': 7 + v * 9}[nom]
            S['batiment'].append({'geometry': poly(p), 'properties': {'etat_de_l_objet': 'En service', 'hauteur': min(240, h), 'usage_1': '', 'altitude_minimale_toit': None, 'altitude_maximale_toit': None, 'nature': 'Chapelle' if t.get('building') in ('church', 'chapel') else '', 'materiaux_des_murs': '30' if h > 22 else '9'}})
        elif t.get('highway') in LARG and t.get('area') != 'yes' and t.get('tunnel', 'no') == 'no' and t.get('indoor') != 'yes' and (nombre(t.get('layer')) or 0) >= 0:
            v = nombre(t.get('lanes')); w = nombre(t.get('width')) or (v * 3.1 if v else LARG[t['highway']])
            S['troncon_de_route'].append({'geometry': {'type': 'LineString', 'coordinates': p}, 'properties': {'etat_de_l_objet': 'En service', 'position_par_rapport_au_sol': '0' if t.get('bridge', 'no') == 'no' else '2', 'largeur_de_chaussee': w, 'nature': 'Sentier' if t['highway'] in ('footway', 'steps', 'path') else 'Route à 1 chaussée', 'importance': str(RANG.get(t['highway'], 6)), 'sens_de_circulation': 'Sens direct' if t.get('oneway') == 'yes' else ''}})
        elif ferme and t.get('leisure') == 'pitch' and t.get('sport', 'soccer') in ('soccer', 'futsal', 'multi', 'beachsoccer', 'five-a-side'):
            S['terrain_de_sport'].append({'geometry': poly(p), 'properties': {'nature': 'Petit terrain'}})
        elif ferme and t.get('natural') == 'beach': plage.append(p)
        elif ferme and (t.get('leisure') in ('park', 'garden') or t.get('landuse') in ('grass', 'forest', 'recreation_ground', 'village_green') or t.get('natural') in ('wood', 'scrub')):
            verts.append(p)
            if t.get('natural') == 'wood' or t.get('landuse') == 'forest' or t.get('leisure') == 'park': S['zone_de_vegetation'].append({'geometry': poly(p), 'properties': {'nature': 'Bois' if t.get('natural') == 'wood' or t.get('landuse') == 'forest' else 'Forêt ouverte'}})
        elif ferme and t.get('natural') == 'water': S['surface_hydrographique'].append({'geometry': poly(p), 'properties': {'nature': 'Eau'}})
        if t.get('natural') == 'coastline': cote.append(p)
    arbres = [q[:2] for q in N.values() if q[2].get('natural') == 'tree']
    # les passages piétons peints, et (Rio) la chaussée de l'Avenida Atlântica côté mer, qui monte vers le nord-est
    passages = [pts(ids) for ids, t in W.values() if t.get('footway') == 'crossing' and t.get('crossing') != 'unmarked' and t.get('crossing:markings') != 'no' and (t.get('crossing') or t.get('crossing:markings'))]
    avenue = [pts(ids) for ids, t in W.values() if t.get('name') == 'Avenida Atlântica' and t.get('highway') == 'trunk']; avenue = [p for p in avenue if p[-1][0] > p[0][0]]
    return S, plage, cote, verts, arbres, passages, avenue


def photo(la, lo, d, px, cache, nom, zmax=None):
    """L'image satellite du carré, remise à plat depuis les tuiles Mercator."""
    f = os.path.join(cache, f'{nom}-{px}.png')
    if os.path.exists(f): return Image.open(f).convert('RGB')
    ville = nom.split('-')[0]; url, z = TUILES[ville]; pas = 2 * d / px
    while z > 5 and 40075016 * math.cos(math.radians(la)) / (256 * 2 ** z) < pas * 0.62: z -= 1
    n = 256 * 2 ** z; c = (np.arange(px) + 0.5) / px * 2 - 1
    X = (lo + c * d / D.kx(la) + 180) / 360 * n; L = np.radians(la - c * d / D.KY); Y = (1 - np.log(np.tan(L) + 1 / np.cos(L)) / math.pi) / 2 * n
    x0, y0, x1, y1 = int(X[0]) // 256, int(Y[0]) // 256, int(X[-1]) // 256, int(Y[-1]) // 256; m = Image.new('RGB', ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256), (30, 62, 84))
    def tuile(q):
        try: return q, Image.open(io.BytesIO(D.lire(url.format(z=z, x=q[0], y=q[1])))).convert('RGB')
        except Exception: return q, None
    with ThreadPoolExecutor(6) as ex:
        for q, im in ex.map(tuile, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]):
            if im: m.paste(im, ((q[0] - x0) * 256, (q[1] - y0) * 256))
    # (x et y se séparent : d'abord les lignes, puis les colonnes ; la latitude est presque droite à cette échelle)
    im = m.transform((px, px), Image.QUAD, (X[0] - x0 * 256, Y[0] - y0 * 256, X[0] - x0 * 256, Y[-1] - y0 * 256, X[-1] - x0 * 256, Y[-1] - y0 * 256, X[-1] - x0 * 256, Y[0] - y0 * 256), Image.BICUBIC)
    os.makedirs(cache, exist_ok=True); im.save(f); print(nom, 'zoom', z, (x1 - x0 + 1) * (y1 - y0 + 1), 'tuiles'); return im


GRAINES = [(-22.9733, -43.2110), (-22.90, -43.155), (-23.02, -43.18), (-22.93, -43.17), (-22.95, -43.12), (-23.03, -43.33), (-22.84, -43.10)]  # la lagune, la baie, l'océan


def baie(im, la, lo, d):
    """L'image satellite de Rio, l'eau repeinte (la forêt de Tijuca y est presque du même bleu que la mer) et la forêt éclaircie."""
    p = im.width; q = im.resize((p // 2, p // 2), Image.BILINEAR).filter(ImageFilter.GaussianBlur(1.2)); a = np.asarray(q).astype(np.int16); m = (a[..., 2] - a[..., 1] > 7) & (a[..., 0] < 72) & (a[..., 2] < 120); f = q.copy()
    for y, x in GRAINES:
        c = (int(((x - lo) * D.kx(la) + d) / (2 * d) * q.width), int((-(y - la) * D.KY + d) / (2 * d) * q.width))
        if 0 <= min(c) and max(c) < q.width: ImageDraw.floodfill(f, c, (255, 0, 255), thresh=26)
    b = np.asarray(f); m |= (b[..., 0] == 255) & (b[..., 1] == 0) & (b[..., 2] == 255)
    m = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(7)).resize((p, p), Image.BILINEAR); a = np.asarray(im.filter(ImageFilter.GaussianBlur(2))).astype(np.int16)
    foret = Image.fromarray((((a[..., 0] < 66) & (a[..., 1] > a[..., 0])) * 130).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)); im = im.copy(); im.paste(Image.blend(im.point(lambda v: min(255, int(v * 1.5))), Image.new('RGB', im.size, (70, 98, 50)), 0.45), mask=foret)
    rive = np.stack([np.interp(np.arange(256), [0, 128, 172, 232, 255], [c[k] for c in ((70, 158, 158), (62, 150, 154), (30, 114, 134), (15, 80, 112), (15, 80, 112))]) for k in range(3)], 1).astype(np.uint8)
    im.paste(Image.fromarray(rive[np.asarray(m.filter(ImageFilter.GaussianBlur(7)))]), mask=m.filter(ImageFilter.GaussianBlur(1))); return im


def mer(cote, la, lo, d):
    """La mer dans le carré : le trait de côte (la terre à gauche), refermé par le bord du carré, du côté sans la ville."""
    X = D.kx(la); loc = lambda q: ((q[0] - lo) * X, -(q[1] - la) * D.KY); l = [list(map(loc, c)) for c in cote]; fil = []
    if not l: return None
    c = l.pop(0)
    while True:
        k = next((k for k, q in enumerate(l) if math.dist(q[0], c[-1]) < 1), None)
        if k is not None: c = c + l.pop(k)[1:]; continue
        k = next((k for k, q in enumerate(l) if math.dist(q[-1], c[0]) < 1), None)
        if k is None: break
        c = l.pop(k)[:-1] + c
    c = [q for q in c if max(abs(q[0]), abs(q[1])) < d + 900]; B = d + 1500; a, b = c[0], c[-1]
    ang = lambda q: math.atan2(q[1], q[0]); coins = [(B, B), (-B, B), (-B, -B), (B, -B)]
    for sens in (1, -1):
        A, Z = ang(b), ang(a); tour = sorted(((ang(q) - A) * sens % (2 * math.pi), q) for q in coins); fin = (Z - A) * sens % (2 * math.pi); s = max(B / max(abs(b[0]), abs(b[1])), 1), max(B / max(abs(a[0]), abs(a[1])), 1)
        p = c + [(b[0] * s[0], b[1] * s[0])] + [q for t, q in tour if t < fin] + [(a[0] * s[1], a[1] * s[1])]
        if not D.dedans(0, 0, p): return p
    return None


def decaler(l, e):
    """La ligne l (mètres), un point tous les 12 m, poussée de e mètres sur sa droite."""
    q = [l[0]]
    for a, b in zip(l, l[1:]):
        n = max(1, round(math.dist(a, b) / 12)); q += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
    f = lambda k: q[max(0, min(len(q) - 1, k))]; o = []
    for k in range(len(q)):
        m = [sum(f(k + j)[i] for j in (-2, -1, 0, 1, 2)) / 5 for i in (0, 1)]; u = (f(k + 2)[0] - f(k - 2)[0], f(k + 2)[1] - f(k - 2)[1]); n = math.hypot(*u) or 1; o.append((m[0] - u[1] / n * e, m[1] + u[0] / n * e))
    return o


def lieu(nom, cache):
    la, lo, d, region = LIEUX[nom]; S, plage, cote, verts, arbres, passages, avenue = objets(nom, cache); X = D.kx(la); loc = lambda q: ((q[0] - lo) * X, -(q[1] - la) * D.KY); M = mer(cote, la, lo, d) if cote else None
    if M: S['surface_hydrographique'].append({'geometry': {'type': 'Polygon', 'coordinates': [[(lo + x / X, la - z / D.KY) for x, z in M]]}, 'properties': {'nature': 'Mer'}})
    for a in arbres: S['zone_de_vegetation'].append({'geometry': {'type': 'Polygon', 'coordinates': [[(a[0] + u * 3 / X, a[1] + v * 3 / D.KY) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]]}, 'properties': {'nature': 'Haie'}})
    # les lignes : les passages piétons, et la promenade de Copacabana (11 m de pavés en vagues, au bord de la chaussée côté mer)
    dans = lambda l: [q for q in l if max(abs(q[0]), abs(q[1])) < d + 60]; long = lambda l: sum(math.dist(a, b) for a, b in zip(l, l[1:]))
    D.LIGNES = [(5, l) for l in (dans([loc(q) for q in p]) for p in passages) if len(l) > 1 and 3.5 < long(l) < 60]; bord = []
    if avenue:
        l = [list(map(loc, p)) for p in avenue]; l.sort(key=lambda p: p[0][0]); f = []
        for p in l:
            if not f or p[0][0] > f[-1][0] - 5: f += p if not f else p[1:]
        bord = decaler(f, 10.7); D.LIGNES.append((4, dans(bord)))
    D.VILLES[nom] = (la, lo, d); D.wfs = lambda couche, ville, c: S[couche]
    def image(a, o, q, px, c, n):
        im = photo(a, o, q, px, c, n)
        if nom != 'rio': return im
        if not n.endswith('-sol'): return baie(im, a, o, q)
        # le quartier de Rio, peint d'après la carte : les cours, les parcs, les trottoirs et les chaussées, la plage jusqu'à la
        # promenade, puis le rivage (sable mouillé, eau claire, mer) d'après la distance au trait de côte
        g = Image.blend(im.filter(ImageFilter.GaussianBlur(6)), Image.new('RGB', im.size, (134, 126, 114)), 0.72); dr = ImageDraw.Draw(g); e = px / (2 * q); en = lambda l: [((x + q) * e, (z + q) * e) for x, z in l]
        for p in verts: dr.polygon(en(map(loc, p)), fill=(74, 96, 50))
        for marge, teinte in ((5.4, (158, 150, 138)), (0, (95, 91, 87))):
            for r in S['troncon_de_route']:
                w = r['properties']['largeur_de_chaussee']
                if w >= 4.5: dr.line(en(map(loc, r['geometry']['coordinates'])), fill=teinte, width=max(1, round((w + marge) * e)), joint='curve')
        if bord: dr.polygon(en(decaler(bord, 5.5) + [(q * 2, -q * 2), (q * 2, q * 2), (bord[0][0], q * 2)]), fill=(222, 196, 148)); dr.line(en(bord), fill=(186, 180, 170), width=round(11 * e))
        for p in plage: dr.polygon(en(map(loc, p)), fill=(222, 196, 148))
        if M:
            masque = Image.new('L', im.size); ImageDraw.Draw(masque).polygon(en(M), fill=255); v = np.asarray(masque.filter(ImageFilter.GaussianBlur(20))); paliers = [0, 84, 112, 122, 132, 160, 205, 255]
            rive = np.stack([np.interp(np.arange(256), paliers, [c[k] for c in ((222, 196, 148), (222, 196, 148), (178, 148, 106), (158, 140, 108), (96, 160, 164), (52, 140, 146), (22, 100, 126), (15, 80, 112))]) for k in range(3)], 1).astype(np.uint8)
            g.paste(Image.fromarray(rive[v]), mask=Image.fromarray(((v > 84) * 255).astype(np.uint8)))
        bruit = Image.effect_noise((px // 2, px // 2), 26).resize((px, px)); return Image.blend(g, Image.merge('RGB', (bruit,) * 3), 0.06)
    D.photo = image; D.ville(nom, cache)
    image(la, lo, region, 2048, cache, nom + '-loin').save(os.path.join(D.SORTIE, nom + '-loin.webp'), quality=62, method=6)


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('--cache', default='/tmp/geo/cache'); a.add_argument('lieux', nargs='+'); a = a.parse_args()
    for v in a.lieux: lieu(v, a.cache)
