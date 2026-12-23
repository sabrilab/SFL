"""La peinture du visage : deux images, de face et de côté, projetées sur la tête (le shader les mêle selon la normale)."""
from formes import *; import tete as T
from PIL import Image, ImageDraw, ImageFilter
FACE = (-.10, .10, 1.49, 1.79); COTE = (-.11, .16, 1.49, 1.79)
def tracer(f, O, D, n=46):
    t = np.zeros(len(O), F)
    for _ in range(n): t = np.minimum(t + f((O + D * t[:, None]).astype(F)) * .7, .26)
    return O + D * t[:, None], t < .25
def flou(a, r): return np.asarray(Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255)).filter(ImageFilter.GaussianBlur(r)), F) / 255
def peindre(peau, poil, barbe=1.0, l=1024, graine=5):
    r = np.random.default_rng(graine); sortie = []
    for vue, (a0, a1, y0, y1) in (('face', FACE), ('cote', COTE)):
        h = int(l * (y1 - y0) / (a1 - a0)); pl, ph = l // 5, h // 5; U, Y = np.meshgrid(np.linspace(a0, a1, pl), np.linspace(y1, y0, ph)); u, y = U.ravel(), Y.ravel()
        if vue == 'face': P, ok = tracer(lambda P: T.tete(P, cou_=False), np.stack([u, y, np.full_like(u, .19)], 1), np.array([0, 0, -1.]))
        else: P, ok = tracer(lambda P: T.tete(P, oreilles=False, cou_=False), np.stack([np.full_like(u, .13), y, u], 1), np.array([-1., 0, 0]))
        gr = lambda v: np.asarray(Image.fromarray(np.float32(v.reshape(ph, pl))).resize((l, h), Image.BICUBIC)); X, Z = np.abs(gr(P[:, 0])), gr(P[:, 2]); u, Y = np.meshgrid(np.linspace(a0, a1, l), np.linspace(y1, y0, h)); X = np.abs(u) if vue == 'face' else X; Z = u if vue == 'cote' else Z
        px = l / (a1 - a0); C = np.array(peau, F)[None, None] * np.ones((h, l, 1), F); teinte = lambda C, m, c, k: C * (1 - (m * k)[..., None]) + np.array(c, F) * (m * k)[..., None]; P0 = np.array(peau, F)
        br = flou(r.random((h, l)).astype(F), 1.2) - .5; C *= (1 + .10 * br)[..., None]
        rouge = P0 * (1.02, .80, .76); C = teinte(C, np.exp(-((X - .042) / .019) ** 2 - ((Y - 1.614) / .015) ** 2) * (Z > 0), rouge, .62); C = teinte(C, np.exp(-(X / .013) ** 2 - ((Y - 1.608) / .010) ** 2) * (Z > .05), rouge, .75)
        C = teinte(C, np.exp(-((X - .0300) / .020) ** 2 - ((Y - 1.6535) / .0085) ** 2) * (Z > .04), P0 * (.66, .47, .42), .62); C = teinte(C, np.exp(-((X - .0135) / .006) ** 2 - ((Y - 1.6440) / .016) ** 2) * (Z > .05), P0 * (.74, .56, .50), .38)            # l'ombre de l'orbite
        # la barbe : naissante, dense au menton et à la moustache, fondue sur la joue
        B = T.barbe(X, Y, Z) * (1 - .25 * np.exp(-(X / .002) ** 2) * (Y > 1.586))
        r2 = np.sqrt(np.clip(1 - (X / .0262) ** 2, 0, 1)); levres = doux(.0018, -.0006, np.abs(Y - 1.5788) - .0074 * r2) * (Z > .05) * doux(.0266, .0246, X); B = B * (1 - levres)
        im = Image.new('L', (l, h), 0); d = ImageDraw.Draw(im); n = int(90000 * (1 if vue == 'face' else 1.3)); ys, xs = r.integers(0, h, n), r.integers(0, l, n); ok = r.random(n) < B[ys, xs]
        for i, j in zip(ys[ok], xs[ok]): a = r.normal(1.57, .5) + (.5 if vue == 'cote' else (u[i, j] * 9)); L = r.uniform(4, 9); d.line([(j, i), (j - np.cos(a) * L, i + np.sin(a) * L)], fill=int(r.uniform(120, 235)), width=1)
        poils = np.asarray(im.filter(ImageFilter.GaussianBlur(.5)), F) / 255; C = teinte(C, B, P0 * .10 + np.array(poil) * .85, .88 * barbe); C = teinte(C, poils, poil, .85 * barbe)
        # les lèvres
        C = teinte(C, flou(levres, 1.5), P0 * (.90, .60, .57), .62); C = teinte(C, np.exp(-((Y - 1.5786 - 5. * X * X) / .0009) ** 2) * levres, P0 * (.26, .13, .13), 1.)
        # les sourcils : poil à poil
        im = Image.new('L', (l, h), 0); d = ImageDraw.Draw(im)
        if vue == 'face':
            for s in (-1, 1):
                for _ in range(1500):
                    x = .0095 + .047 * r.random(); e = float(T._se(x)); v = r.uniform(-1, 1); yy = float(T._sy(x)) + v * e; t = (x - .0095) / .047; a = mele(1.25, -.15, min(1, t * 1.9)) - v * .45 + r.normal(0, .13); L = r.uniform(.0035, .0060) * (1 - .45 * t); q = lambda x, y: ((s * x - a0) * px, (y1 - y) * px); d.line([q(x, yy), q(x + np.cos(a) * L * .5, yy + np.sin(a) * L * .5), q(x + np.cos(a - .25) * L, yy + np.sin(a - .25) * L * .9)], fill=int(r.uniform(150, 255)), width=2 if r.random() < .6 else 1)
            S = np.asarray(im.filter(ImageFilter.GaussianBlur(.6)), F) / 255; C = teinte(C, T.sourcil(X.ravel(), Y.ravel()).reshape(h, l), P0 * .35 + np.array(poil) * .65, .72); C = teinte(C, S, poil, .92)
            hp, bp = T.haut_paupiere(X), T.bas_paupiere(X); dans = doux(.0165, .0185, X) * doux(.0500, .0475, X)
            C = teinte(C, np.exp(-((Y - hp - .0003) / .0011) ** 2) * dans, np.array(poil) * .6, .95); C = teinte(C, np.exp(-((Y - bp + .0004) / .0008) ** 2) * dans, P0 * (.50, .30, .28), .55)
            C = teinte(C, np.exp(-((Y - hp - .0050) / .0010) ** 2) * dans, P0 * (.55, .42, .40), .5)
            for x in (.0066,): C = teinte(C, np.exp(-((X - x) / .0036) ** 2 - ((Y - 1.6000) / .0020) ** 2), P0 * .2, .65)
        # le cuir chevelu, sous les cheveux et leur dégradé
        import cheveux as H; l_ = H.lisiere(np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1).astype(F)).reshape(h, l); fav = doux(.012, .004, np.abs(Z - .012)) * doux(1.606, 1.622, Y) * (Y < 1.67) * (vue == 'cote'); l_ = l_ + .010 * np.asarray(Image.fromarray(np.uint8(r.random((h // 14, l // 14)) * 255)).resize((l, h), Image.BICUBIC), F) / 255 - .005; sc = np.maximum(doux(-.0040, .0060, l_) * mele(.55, 1, doux(1.655, 1.700, Y)), fav * .6)
        im = Image.new('L', (l, h), 0); d = ImageDraw.Draw(im); n = 90000; ys, xs = r.integers(0, h, n), r.integers(0, l, n); ok = r.random(n) < sc[ys, xs]
        for i, j in zip(ys[ok], xs[ok]): a = r.normal(1.5, .45); L = r.uniform(3, 7); d.line([(j, i), (j - np.cos(a) * L, i + np.sin(a) * L)], fill=int(r.uniform(140, 245)), width=1)
        poils = np.asarray(im.filter(ImageFilter.GaussianBlur(.5)), F) / 255; C = teinte(C, sc, P0 * .25 + np.array(poil) * .75, .72); C = teinte(C, poils, poil, .8)
        sortie.append(Image.fromarray(np.uint8(np.clip(C, 0, 1) * 255)))
    return sortie
