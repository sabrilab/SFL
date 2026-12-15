"""
Les têtes du kit « Universal Base Characters » de Quaternius (CC0, https://quaternius.com/packs/universalbasecharacters.html,
version Standard gratuite) pour Bola 27 : Sabri l'a choisi le 15/12 « pour la tête seulement », nos corps restent.

  python3 -I tools/bola27/tetes-kit.py "<dossier du kit décompressé>" public/jeu/tetes

Du corps entier Superhero_Male, on ne garde que la tête et un bout de cou (les sommets pesés par les os Head et neck_01,
au-dessus de la base du cou), les yeux et les sourcils ; puis les coiffures et la barbe (« Origin at 0 », même repère).
Tout est ramené à l'os de la tête (l'origine), en mètres, le visage vers +z. Sortie : kit.json (les pièces, leurs
plages dans kit.bin, les teintes moyennes des textures), kit.bin (positions, normales, uv en float32, index en uint16)
et les textures recadrées en WebP. Le kit lui-même n'est pas versionné ; seules ces sorties le sont.
"""
import json, struct, sys, os
import numpy as np
from PIL import Image

KIT, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
CT = {5120: 'b', 5121: 'B', 5122: 'h', 5123: 'H', 5125: 'I', 5126: 'f'}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def charger(chemin):
    g = json.load(open(chemin))
    d = os.path.dirname(chemin)
    bufs = [open(os.path.join(d, b['uri']), 'rb').read() for b in g['buffers']]
    def acc(i):
        a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
        n = NC[a['type']]; dt = np.dtype(CT[a['componentType']]); pas = bv.get('byteStride', dt.itemsize * n)
        deb = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        brut = np.frombuffer(bufs[bv['buffer']], dtype=np.uint8, count=pas * (a['count'] - 1) + dt.itemsize * n, offset=deb)
        if pas == dt.itemsize * n: r = np.frombuffer(brut.tobytes(), dtype=dt).reshape(a['count'], n)
        else: r = np.stack([np.frombuffer(brut[k * pas:k * pas + dt.itemsize * n].tobytes(), dtype=dt) for k in range(a['count'])])
        if a.get('normalized'): r = r.astype(np.float32) / np.iinfo(dt).max
        return r
    return g, acc

pieces, blobs, pos_bin = {}, [], [0]
def ajouter(nom, P, N, UV, I, tex):
    P = P.astype(np.float32); N = N.astype(np.float32); UV = UV.astype(np.float32); I = I.astype(np.uint16)
    d = {'tex': tex, 'n': int(len(P)), 'i': int(len(I))}
    for cle, arr in (('p', P), ('nm', N), ('uv', UV), ('ix', I)):
        b = arr.tobytes(); d[cle] = pos_bin[0]; blobs.append(b); pos_bin[0] += len(b)
        if pos_bin[0] % 4: pad = 4 - pos_bin[0] % 4; blobs.append(b'\0' * pad); pos_bin[0] += pad
    d['boite'] = [[round(float(x), 4) for x in P.min(0)], [round(float(x), 4) for x in P.max(0)]]
    pieces[nom] = d

def garder(P, N, UV, I, masque):
    tri = I.reshape(-1, 3); ok = masque[tri].all(1); tri = tri[ok]
    u, inv = np.unique(tri, return_inverse=True)
    return P[u], N[u], UV[u], inv.reshape(-1)

# ── le corps : la tête, les yeux, les sourcils ──
g, acc = charger(os.path.join(KIT, 'Base Characters/Godot - UE/Superhero_Male_FullBody.gltf'))
noms = [n['name'] for n in g['nodes']]
skin = g['skins'][0]; ibm = acc(skin['inverseBindMatrices']).reshape(-1, 4, 4)
jn = [noms[j] for j in skin['joints']]
tete_w = np.linalg.inv(ibm[jn.index('Head')].T)[:3, 3]      # (glTF : matrices en colonnes)
cou_w = np.linalg.inv(ibm[jn.index('neck_01')].T)[:3, 3]
O = tete_w.copy()
print('os de la tête', O.round(4), 'cou', cou_w.round(4))
def prim(nom_noeud):
    m = g['meshes'][g['nodes'][noms.index(nom_noeud)]['mesh']]['primitives'][0]; a = m['attributes']
    return acc(a['POSITION']), acc(a['NORMAL']), acc(a['TEXCOORD_0']), acc(m['indices']).reshape(-1), acc(a['JOINTS_0']), acc(a['WEIGHTS_0'])
P, N, UV, I, J, W = prim('SuperHero_Male')
iT, iC = jn.index('Head'), jn.index('neck_01')
w = np.where(J == iT, W, 0).sum(1) + np.where(J == iC, W, 0).sum(1)
masque = (w > 0.55) & (P[:, 1] > cou_w[1] + 0.02)
Pt, Nt, UVt, It = garder(P, N, UV, I, masque)
# la texture de peau : on recadre la zone de la tête et on y ramène les uv
u0, v0 = UVt.min(0); u1, v1 = UVt.max(0); m = 0.01
u0, v0, u1, v1 = max(0, u0 - m), max(0, v0 - m), min(1, u1 + m), min(1, v1 + m)
im = Image.open(os.path.join(KIT, 'Base Characters/Textures/T_Superhero_Male_Ligh.png')).convert('RGB')
S = im.size[0]
rec = im.crop((int(u0 * S), int(v0 * S), int(u1 * S), int(v1 * S))).resize((512, 512), Image.LANCZOS)
rec.save(os.path.join(OUT, 'peau.webp'), quality=88)
UVt = (UVt - [u0, v0]) / [u1 - u0, v1 - v0]
# la teinte moyenne de la peau du visage (le centre de la face, vu de devant : joues, front, nez)
face = (Pt[:, 2] - O[2] > 0.06) & (np.abs(Pt[:, 0]) < 0.05)
a = np.asarray(rec, dtype=np.float32) / 255
ech = a[np.clip((UVt[face, 1] * 511).astype(int), 0, 511), np.clip((UVt[face, 0] * 511).astype(int), 0, 511)]
peau_moy = [round(float(x), 4) for x in np.median(ech, 0)]
ajouter('tete', Pt - O, Nt, UVt, It, 'peau')
for nom, noeud in (('yeux', 'Eyes'), ('sourcils', 'Eyebrows')):
    p, n, uv, i, _, _ = prim(noeud)
    ajouter(nom, p - O, n, uv, i, 'oeil' if nom == 'yeux' else 'cheveux1')
Image.open(os.path.join(KIT, 'Base Characters/Textures/T_Eye_Brown.png')).save(os.path.join(OUT, 'oeil.webp'), quality=92)

# (les coupes Long et Buns sont ajustées à la tête de la femme : on les ramène à l'os de SA tête, puis à la taille de
# la tête de l'homme, mesurée sur la largeur du crâne au-dessus des oreilles)
gf, accf = charger(os.path.join(KIT, 'Base Characters/Godot - UE/Superhero_Female_FullBody.gltf'))
nf = [n['name'] for n in gf['nodes']]; sf = gf['skins'][0]; jf = [nf[j] for j in sf['joints']]
OF = np.linalg.inv(accf(sf['inverseBindMatrices']).reshape(-1, 4, 4)[jf.index('Head')].T)[:3, 3]
mf = [m for m in gf['meshes'] if len(m['primitives']) and gf['accessors'][m['primitives'][0]['attributes']['POSITION']]['count'] > 3000][0]['primitives'][0]
PF = accf(mf['attributes']['POSITION'])
def crane(Pm, Om):
    q = Pm - Om; h = q[(q[:, 1] > 0.12) & (q[:, 1] < 0.17)]
    return float(h[:, 0].max() - h[:, 0].min()), float(q[:, 1].max())
lh, hh = crane(P, O); lf, hf = crane(PF, OF)
ECH_F = lh / lf
print('tête de la femme', OF.round(4), 'crâne homme', round(lh, 4), round(hh, 4), 'femme', round(lf, 4), round(hf, 4), 'échelle', round(ECH_F, 3))
FEMME = ('Hair_Long', 'Hair_Buns')

# ── les coiffures et la barbe ──
H = os.path.join(KIT, 'Hairstyles/Origin at 0/glTF (Godot)')
teintes = {}
for k in (1, 2):
    t = Image.open(os.path.join(KIT, f'Hairstyles/Textures/T_Hair_{k}_BaseColor.png')).convert('RGB').resize((1024, 1024), Image.LANCZOS)
    t.save(os.path.join(OUT, f'cheveux{k}.webp'), quality=82)
    teintes[f'cheveux{k}'] = [round(float(x), 4) for x in (np.asarray(t, dtype=np.float32) / 255).reshape(-1, 3).mean(0)]
for fichier in sorted(os.listdir(H)):
    if not fichier.endswith('.gltf') or fichier.startswith('Eyebrows'): continue
    gh, ah = charger(os.path.join(H, fichier))
    Ps, Ns, UVs, Is, base = [], [], [], [], 0
    tex = None
    for me in gh['meshes']:
        for pr in me['primitives']:
            a = pr['attributes']; p = ah(a['POSITION']); Ps.append(p); Ns.append(ah(a['NORMAL'])); UVs.append(ah(a['TEXCOORD_0'])); Is.append(ah(pr['indices']).reshape(-1) + base); base += len(p)
            mat = gh['materials'][pr['material']]; uri = gh['images'][gh['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['uri']
            tex = 'cheveux2' if 'Hair_2' in uri else 'cheveux1'
    nom = fichier[:-5]
    if nom == 'Hair_BuzzedFemale': continue
    Pc, Nc = np.concatenate(Ps), np.concatenate(Ns)
    if np.abs(Pc).max() > 10:   # (exporté en centimètres, l'axe de la hauteur sur −z : on le remet en mètres, y vers le haut)
        Pc = np.stack([Pc[:, 0], -Pc[:, 2], Pc[:, 1]], 1) / 100; Nc = np.stack([Nc[:, 0], -Nc[:, 2], Nc[:, 1]], 1)
    Pc = (Pc - OF) * [ECH_F, hh / hf, ECH_F] if nom in FEMME else Pc - O
    ajouter(nom, Pc, Nc, np.concatenate(UVs), np.concatenate(Is), tex)

open(os.path.join(OUT, 'kit.bin'), 'wb').write(b''.join(blobs))
meta = {'source': 'Quaternius, Universal Base Characters (Standard), CC0 1.0', 'peauMoy': peau_moy, 'teintes': teintes, 'pieces': pieces}
json.dump(meta, open(os.path.join(OUT, 'kit.json'), 'w'), separators=(',', ':'))
for k, d in pieces.items(): print(k.ljust(20), 'sommets', d['n'], 'triangles', d['i'] // 3, d['tex'], d['boite'])
print('peau moyenne', peau_moy, teintes, 'bin', pos_bin[0])
