# Les données du décor « hippodrome de Marcq » de Bola 27 (15/12/2026) : src/lib/jeu/hippodrome-donnees.js.
#
# Source : OpenStreetMap (© les contributeurs d'OpenStreetMap, ODbL), téléchargé par l'API 0.6 :
#   curl -A bola27 "https://api.openstreetmap.org/api/0.6/map.json?bbox=3.0880,50.6615,3.1000,50.6690" -o osm.json
#   python3 -I tools/bola27/hippodrome/donnees.py osm.json > src/lib/jeu/hippodrome-donnees.js
# Les allées de l'intérieur de l'hippodrome manquent dans OSM : relevées sur l'orthophoto de l'IGN (Géoplateforme,
# ORTHOIMAGERY.ORTHOPHOTOS, Licence Ouverte 2.0), en points du repère local (ALLEES, plus bas).
#
# Le repère : le centre du premier city (le chemin OSM 1391976630, 35 × 25 m, le plus près du passage de la piste),
# x le long du grand côté, z en travers, la piste (et le passage) du côté z < 0 ; en mètres. C'est le repère du plateau
# du jeu (la caméra de la télé est du côté z < 0).
import json, math, sys

d = json.load(open(sys.argv[1]))['elements']
nodes = {e['id']: (e['lat'], e['lon']) for e in d if e['type'] == 'node'}
ways = {e['id']: e for e in d if e['type'] == 'way'}
CITY = 1391976630
pts = [nodes[n] for n in ways[CITY]['nodes']][:4]
clat = sum(p[0] for p in pts) / 4; clon = sum(p[1] for p in pts) / 4
kx = 111320 * math.cos(math.radians(clat)); ky = 110574
es = lambda p: ((p[1] - clon) * kx, -(p[0] - clat) * ky)
c = [es(p) for p in pts]
s = [(c[(i + 1) % 4][0] - c[i][0], c[(i + 1) % 4][1] - c[i][1]) for i in range(4)]
L = [math.hypot(*v) for v in s]; i = max(range(4), key=lambda k: L[k]); u = (s[i][0] / L[i], s[i][1] / L[i])
th = math.atan2(u[1], u[0])
rot = lambda p, t: (p[0] * math.cos(t) + p[1] * math.sin(t), -p[0] * math.sin(t) + p[1] * math.cos(t))
if rot(es((50.66470, 3.09440)), th)[1] > 0: th += math.pi
loc = lambda p: [round(v, 1) for v in rot(es(p), th)]
R = 340
proche = lambda ps: any(math.hypot(*p) < R for p in ps)
plat = lambda ps: [v for p in ps for v in p]

bat, chem, arbres, terr, pistes, parks, haies = [], [], [], [], [], [], []
LARG = {'footway': 2.2, 'path': 1.8, 'cycleway': 2.5, 'bridleway': 3, 'steps': 2, 'service': 4.5, 'residential': 7, 'tertiary': 8, 'secondary': 9, 'primary': 11, 'primary_link': 6}
HAUT = {'apartments': 13, 'house': 7.5, 'detached': 7.5, 'semidetached_house': 7.5, 'terrace': 8.5, 'garage': 3, 'garages': 3, 'service': 4, 'church': 15, 'office': 14, 'retail': 6, 'commercial': 8}
for e in d:
    t = e.get('tags', {})
    if e['type'] == 'node' and t.get('natural') == 'tree':
        p = loc((e['lat'], e['lon']))
        if math.hypot(*p) < R: arbres += p
def aire(p): return abs(sum(p[k][0] * p[(k + 1) % len(p)][1] - p[(k + 1) % len(p)][0] * p[k][1] for k in range(len(p))) / 2)
for w in ways.values():
    t = w.get('tags', {}); ps = [loc(nodes[n]) for n in w['nodes'] if n in nodes]
    if not ps or not proche(ps): continue
    ferme = ps[0] == ps[-1]
    if 'building' in t:
        p = ps[:-1] if ferme else ps
        if len(p) < 3: continue
        h = None
        try: h = float(t['height'])
        except Exception: pass
        if h is None and t.get('building:levels', '').replace('.', '').isdigit(): h = float(t['building:levels']) * 3 + 1.5
        if h is None: h = HAUT.get(t['building'], 6.5)
        # la tribune de l'hippodrome (le plus grand bâtiment, derrière la piste)
        if aire(p) > 3000 and -200 < p[0][1] < -100: h = 16
        bat.append([round(h, 1)] + plat(p))
    elif t.get('leisure') == 'pitch' and w['id'] != CITY:
        terr.append({'sport': t.get('sport', ''), 'sol': t.get('surface', ''), 'p': plat(ps[:-1] if ferme else ps)})
    elif t.get('highway') in LARG:
        chem.append([LARG[t['highway']]] + plat(ps))
    elif t.get('natural') == 'tree_row':
        for a, b in zip(ps, ps[1:]):
            n = max(1, int(math.dist(a, b) / 7))
            for k in range(n): arbres += [round(a[0] + (b[0] - a[0]) * k / n, 1), round(a[1] + (b[1] - a[1]) * k / n, 1)]
    elif t.get('amenity') == 'parking': parks.append(plat(ps[:-1] if ferme else ps))
    elif t.get('barrier') == 'hedge': haies.append(plat(ps))
for r in [e for e in d if e['type'] == 'relation' and e.get('tags', {}).get('leisure') == 'track']:
    # chaque anneau : les chemins du rôle bout à bout
    for role in ('outer', 'inner'):
        brins = [[loc(nodes[n]) for n in ways[m['ref']]['nodes'] if n in nodes] for m in r['members'] if m['type'] == 'way' and m['role'] == role and m['ref'] in ways]
        anneau = brins.pop(0) if brins else []
        while brins:
            for k, b in enumerate(brins):
                if b[0] == anneau[-1]: anneau += b[1:]; brins.pop(k); break
                if b[-1] == anneau[-1]: anneau += b[::-1][1:]; brins.pop(k); break
            else: anneau += brins.pop(0)
        pistes.append({'sol': r['tags'].get('surface'), 'role': role, 'p': plat(anneau)})

ALLEES = [  # largeur, puis les points (relevés sur l'orthophoto)
    [3, 68.9, -30.7, 37.2, -32.6, 11.6, -31.2, -6.7, -25.2, -24.3, -13.9, -45.6, 6.8, -56.7, 27.8, -65.7, 51.9, -70.0, 71.1],
    [3.5, -65.4, -11.9, -45.6, 6.8, -21.0, 24.2, 1.2, 32.4, 10.2, 35.1, 25.8, 38.1, 35.3, 37.8],
    [2.5, -45.6, 6.8, -19.5, -11.6],
]
J = lambda v: json.dumps(v, separators=(',', ':'))
print("// Généré par tools/bola27/hippodrome/donnees.py : ne pas modifier à la main.")
print("// © les contributeurs d'OpenStreetMap (ODbL) ; allées relevées sur l'orthophoto de l'IGN (Licence Ouverte 2.0).")
print("// Repère local (m) : le centre du premier city de l'hippodrome de Marcq-en-Barœul, x le long du grand côté, la piste du côté z < 0.")
print(f"export const BATIMENTS = {J(bat)}; // [hauteur, x, z, x, z, …]")
print(f"export const CHEMINS = {J(chem + ALLEES)}; // [largeur, x, z, …]")
print(f"export const ARBRES = {J(arbres)}; // x, z, x, z, …")
print(f"export const TERRAINS = {J(terr)};")
print(f"export const PISTES = {J(pistes)};")
print(f"export const PARKINGS = {J(parks)};")
print(f"export const HAIES = {J(haies)};")
print(f"// {len(bat)} bâtiments, {len(chem)} chemins, {len(arbres)//2} arbres", file=sys.stderr)
