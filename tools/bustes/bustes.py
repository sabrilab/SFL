"""Étape 2 des bustes d'affiche (tools/bustes/LISEZMOI.md) : détoure chaque
joueur et le recale sur son VISAGE, pour que toutes les têtes aient la même
taille quelle que soit la photo (Bola, 22/12/2026 : « quelqu'un n'a pas une
plus grosse tête qu'un autre »).

    python3 -I tools/bustes/bustes.py <dossier> <modeles> <sortie> <part>/<parts> "Ilyes" "Gaïl" …

Sortie : 1170 × 1118 px, visage de 260 px, milieu des yeux en (585, 325) ;
ces nombres sont recopiés dans matchs/affiches.css (.am-buste).
  <sortie>/<noirs|blancs>/<hex>.webp      la pleine taille (le duel)
  <sortie>/<noirs|blancs>/<hex>-s.webp    la petite (la journée, les vignettes)
"""
import os
import sys

import mediapipe as mp
import numpy as np
import onnxruntime as ort
from mediapipe.tasks import python as mpt
from mediapipe.tasks.python import vision
from PIL import Image, ImageDraw, ImageFilter

DOSSIER, MODELES, SORTIE, PART = sys.argv[1:5]
part, parts = map(int, PART.split("/"))
NOMS = sys.argv[5:][part::parts]

F, CW, CH, EX, EY = 260, 1170, 1118, 585, 325
PETIT = 0.56
# Un drapeau très vif derrière des cheveux clairs ou frisés : on nettoie plus large.
CHEVEUX = {"Isma", "Gaïl"}
# Un maillot noir que le calque passe mal au blanc : le modelé est repris de la photo d'origine.
RELIEF = set(filter(None, os.environ.get("RELIEF", "Zakary").split(",")))

# Un maillot blanc dont le calque a laissé une tache au noir : elle prend le ton du tissu.
TACHE = {"Yacine"}
# Un dessin du drapeau collé à la tête : on ne garde que cette largeur (en visages) au-dessus du menton.
SERRE = {"Aïssa B": 0.56}

OVALE = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
GRIS = np.array([0.3, 0.59, 0.11], dtype=np.float32)

opt = ort.SessionOptions()
opt.intra_op_num_threads = 1
isnet = ort.InferenceSession(f"{MODELES}/isnet.onnx", opt, providers=["CPUExecutionProvider"])
humain = ort.InferenceSession(f"{MODELES}/hs.onnx", opt, providers=["CPUExecutionProvider"])
visages = vision.FaceLandmarker.create_from_options(
    vision.FaceLandmarkerOptions(base_options=mpt.BaseOptions(model_asset_path=f"{MODELES}/fl.task"), num_faces=1, output_facial_transformation_matrixes=True)
)

f32 = lambda im: np.asarray(im, dtype=np.float32)
img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8"))
flou = lambda a, r: f32(img(a).filter(ImageFilter.GaussianBlur(r))) / 255
maxi = lambda a, k: f32(img(a).filter(ImageFilter.MaxFilter(k))) / 255


def mini4(a, k):
    im = img(a)
    w, h = im.size
    return f32(im.resize((w // 4, h // 4), Image.BOX).filter(ImageFilter.MinFilter(k // 4 | 1)).resize((w, h), Image.BILINEAR)) / 255


def visage(chemin):
    """Les repères du visage : yeux, menton, inclinaison, ovale, et sa taille (moyenne de trois mesures)."""
    im = mp.Image.create_from_file(chemin)
    r = visages.detect(im)
    if not r.face_landmarks:
        return None
    L = np.array([[p.x * im.width, p.y * im.height, p.z * im.width] for p in r.face_landmarks[0]])
    M = r.facial_transformation_matrixes[0]
    ecart = np.linalg.norm(L[468] - L[473])
    haut = np.linalg.norm(L[10] - L[152])
    large = np.linalg.norm(L[234] - L[454])
    return dict(
        yeux=((L[468] + L[473]) / 2)[:2],
        menton=L[152][:2],
        haut=haut,
        large=large,
        roulis=np.degrees(np.arctan2(M[1, 0], M[1, 1])),
        ovale=[tuple(p) for p in L[OVALE, :2]],
        taille=(haut * large * 1.262 * ecart * 2.62) ** (1 / 3) / 1.12,
    )


def passer(modele, x):
    y = modele.run(None, {modele.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0, 0]
    return (y - y.min()) / (y.max() - y.min())


def silhouette(src):
    """Le détourage : isnet pour le bord fin, le modèle « humain » pour jeter ce qui n'est pas le joueur."""
    W, H = src.size
    m = passer(isnet, f32(src.resize((1024, 1024), Image.BILINEAR)) / 255 - 0.5)
    m = f32(img(m).resize((W, H), Image.BILINEAR)) / 255
    h = passer(humain, (f32(src.resize((320, 320), Image.BILINEAR)) / 255 - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225])
    h = f32(img(h).resize((W, H), Image.BICUBIC)) / 255
    h = flou(maxi(maxi((h > 0.27).astype(np.float32), 9), 9), 5)
    return np.clip((m - 0.22) / 0.6, 0, 1) * h


def nettoyer(nom, src, peint, m, v, blanc):
    """Le contour débarrassé des couleurs du drapeau ; le visage et le cou ne sont jamais retouchés."""
    px = f32(peint).copy()
    H, W = m.shape
    yy = np.arange(H)[:, None] * np.ones((1, W))
    xs = np.arange(W)[None, :] * np.ones((H, 1))
    cx, my = v["menton"]
    pe = Image.new("L", (W, H))
    d = ImageDraw.Draw(pe)
    d.polygon(v["ovale"], fill=255)
    d.rectangle([cx - v["large"] * 0.42, my - 20, cx + v["large"] * 0.42, my + v["haut"] * 0.35], fill=255)
    peau = flou(maxi(f32(pe) / 255, 9), 3)
    R, G, B = px[..., 0], px[..., 1], px[..., 2]
    lum = px @ GRIS
    haut = yy <= my + v["haut"] * 0.12
    large = nom in CHEVEUX
    rouge = np.clip((R - G - 62) / 46, 0, 1) * np.clip((R - 1.75 * B) / 40, 0, 1) * np.clip((20 - (G - B)) / 9, 0, 1)
    vert = np.clip((G - np.maximum(R, B) - 5) / 16, 0, 1)
    bande = 1 - mini4(m, 77 if large else 37)
    fuite = np.maximum(rouge, vert) * np.clip(bande * 1.4, 0, 1) * (1 - peau)
    net = m * (1 - np.where(haut, fuite, fuite * 0.9))
    # Ce qui reste de couleur dans les cheveux prend la teinte des cheveux.
    ch = (m > 0.9) & (peau < 0.05) & haut & (lum < 70)
    teinte = np.median(px[ch], 0) if ch.sum() > 200 else np.array([28, 24, 22])
    teint = np.maximum(rouge, vert)
    if large:
        rd = np.clip((R - G - 20) / 22, 0, 1) * np.clip((16 - (G - B)) / 10, 0, 1)
        vd = np.clip((G - R + 3) / 9, 0, 1) * np.clip((G - B + 3) / 9, 0, 1)
        teint = np.maximum(teint, np.maximum(rd, vd))
    k = np.maximum(np.clip((px.max(2) - px.min(2) - 34) / 40, 0, 1), teint if large else 0) * np.clip(bande * 1.3, 0, 1) * (1 - peau) * haut * (teint > 0.02)
    cible = teinte[None, None] * np.clip(lum / max(teinte.mean(), 12), 0.5, 1.7)[..., None]
    px = px * (1 - k[..., None]) + cible * k[..., None]
    m = net
    if blanc and nom in RELIEF:
        o = f32(src)
        L0 = o @ GRIS
        s0 = o.max(2) - o.min(2)
        tissu = flou(((L0 < 120) & (s0 < 48) & (yy > my - 10) & (m > 0.3) & ((peau < 0.4) | ((s0 < 30) & (yy > my + 38)))).astype(np.float32), 1.2)[..., None]
        doux = flou(L0 / 255, 1.5) * 255
        neuf = np.clip(211 + np.clip(doux - 8, 0, 70) * 0.6, 0, 250)[..., None] * np.array([0.992, 0.995, 1.0], dtype=np.float32)
        px = px * (1 - tissu) + neuf * tissu
        col = flou(((L0 > 118) & (s0 < 46) & (yy > my - 70) & (yy < my + 100) & (np.abs(xs - cx) < 140) & (m > 0.3)).astype(np.float32), 1)[..., None]
        px = px * (1 - col) + (20 + (255 - L0)[..., None] * 0.12) * col
    if not blanc and nom in TACHE:
        clair = maxi(flou(((lum > 95) & (px.max(2) - px.min(2) < 46) & (yy > my) & (np.abs(xs - cx) > v["large"] * 0.62) & (peau < 0.4)).astype(np.float32), 2.5), 7)[..., None]
        px = px * (1 - clair) + np.clip(16 + (f32(src) @ GRIS - 120)[..., None] * 0.18, 12, 44) * np.array([0.94, 1.0, 1.12], dtype=np.float32) * clair
    if nom in SERRE:
        m = m * np.where(yy < my + v["haut"] * 0.1, np.clip((v["large"] * SERRE[nom] - np.abs(xs - cx)) / 6, 0, 1), 1)
        rose = np.clip((R - G - 6) / 12, 0, 1) * (np.abs(xs - cx) > v["large"] * 0.5) * (yy < my + v["haut"] * 0.75)
        m = m * (1 - maxi(rose, 5))
    m = np.minimum(m, 1) * 0.5 + np.clip((flou(m, 1.2) - 0.08) / 0.84, 0, 1) * 0.5
    # L'épaule coupée par le cadre de la photo : on l'arrondit comme une épaule.
    pad = 80
    gros = f32(img(np.pad(m, pad)).filter(ImageFilter.GaussianBlur(30))) / 255
    rond = np.clip((gros - 0.46) / 0.05, 0, 1)[pad:-pad, pad:-pad]
    arr = np.ones_like(m)
    bas = np.clip((H - 90 - yy) / 40, 0, 1)
    for x, bord in ((xs, m[:, 2]), (W - 1 - xs, m[:, W - 3])):
        if (bord > 0.5).any():
            p = np.clip((130 - x) / 40, 0, 1) * bas
            arr *= ((1 - p) + p * rond) * np.clip((x - 2) / 5, 0, 1)
    return px, m * arr


def recaler(px, m, v):
    """Le buste posé par ses yeux, le visage à sa taille, la tête un peu redressée."""
    e = F / v["taille"]
    ex, ey = v["yeux"]
    a = np.radians(v["roulis"] * 0.6)
    k = 1 if e >= 0.8 else 2
    c, s = np.cos(a) / e, np.sin(a) / e
    A = (c / k, -s / k, ex - c * EX + s * EY, s / k, c / k, ey - s * EX - c * EY)
    pm = np.dstack([px * m[..., None], m * 255]).astype(np.float32)
    q = np.dstack([f32(Image.fromarray(pm[..., i]).transform((CW * k, CH * k), Image.AFFINE, A, Image.BICUBIC).resize((CW, CH), Image.BOX)) for i in range(4)])
    al = q[..., 3:]
    q[..., :3] = np.where(al > 1, q[..., :3] * 255 / np.maximum(al, 1), 0)
    return Image.fromarray(q.clip(0, 255).astype("uint8"), "RGBA")


for nom in NOMS:
    hx = nom.encode().hex()
    chemin = f"{DOSSIER}/src/{hx}.jpg"
    v = visage(chemin) if os.path.exists(chemin) else None
    if v is None:
        print(f"{nom} : pas de visage")
        continue
    src = Image.open(chemin).convert("RGB")
    m = silhouette(src)
    for camp, teinte in (("noirs", "noir"), ("blancs", "blanc")):
        os.makedirs(f"{SORTIE}/{camp}", exist_ok=True)
        px, net = nettoyer(nom, src, Image.open(f"{DOSSIER}/cal/{hx}-{teinte}.png").convert("RGB"), m, v, teinte == "blanc")
        buste = recaler(px, net, v)
        buste.save(f"{SORTIE}/{camp}/{hx}.webp", quality=80, method=4, alpha_quality=88)
        buste.resize((round(CW * PETIT), round(CH * PETIT)), Image.LANCZOS).save(f"{SORTIE}/{camp}/{hx}-s.webp", quality=78, method=4, alpha_quality=85)
    print(f"{nom} : visage {v['taille']:.0f} px, penché de {v['roulis']:.0f}°")
