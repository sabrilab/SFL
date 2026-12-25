"""L'écart entre deux dossiers d'images de tools/bola27/essais/pareil.mjs : python3 pareil.py <avant> <après> <planche.png> [x,y,l,h : un détail agrandi]"""
import sys, os
import numpy as np
from PIL import Image
a, b, sortie = sys.argv[1:4]
coupe = [int(v) for v in sys.argv[4].split(',')] if len(sys.argv) > 4 else None
lignes = []
for f in sorted(set(os.listdir(a)) & set(os.listdir(b))):
    if not f.endswith('.png'): continue
    A, B = (Image.open(os.path.join(d, f)).convert('RGB') for d in (a, b))
    if B.size != A.size: B = B.resize(A.size, Image.LANCZOS)
    X, Y = np.asarray(A, float), np.asarray(B, float); E = np.abs(X - Y).max(axis=2)
    ys, xs = np.where(E > 24)
    print(f"{f} : écart moyen {np.abs(X - Y).mean():.3f} / 255, {100 * (E > 24).mean():.3f} % des pixels au-delà de 24" + (f", surtout x {np.percentile(xs, 5):.0f}-{np.percentile(xs, 95):.0f} y {np.percentile(ys, 5):.0f}-{np.percentile(ys, 95):.0f}" if len(xs) else ''))
    D = Image.fromarray(np.clip(E * 8, 0, 255).astype('uint8')).convert('RGB'); L = [A, B, D]
    if coupe: x, y, l, h = coupe; k = max(1, round(900 / l)); L = [i.crop((x, y, x + l, y + h)).resize((l * k, h * k), Image.NEAREST) for i in L]
    w, h = L[0].size; P = Image.new('RGB', (w * 3 + 20, h), 'white')
    for i, im in enumerate(L): P.paste(im, (i * (w + 10), 0))
    lignes.append(P)
if lignes:
    P = Image.new('RGB', (lignes[0].width, sum(i.height + 10 for i in lignes)), 'white'); y = 0
    for i in lignes: P.paste(i, (0, y)); y += i.height + 10
    P.save(sortie)
