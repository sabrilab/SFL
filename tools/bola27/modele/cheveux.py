"""Les cheveux et la barbe : une calotte posée sur le crâne, et des mèches sculptées une à une, prises dans la même pâte."""
from formes import *; import tete as T

def lisiere(P):
    """1 sur le cuir chevelu, 0 dehors : le front, les tempes, l'oreille, la nuque."""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; bord = np.where(z > .02, mele(1.664, 1.7065, doux(.052, .084, z)) + .0035 * bosse(x, .045, .012) * doux(.05, .08, z) - .004 * bosse(x, 0, .02) - .034 * doux(.050, .026, z), np.where(z > -.02, mele(1.655, 1.630, doux(-.02, .012, z)), mele(1.590, 1.655, doux(-.055, -.02, z))))
    return y - bord
def crane(P): return T.tete(P, oreilles=False, cou_=False)

def boucles(graine=3, pas=.0092, rayon=.0062, gros=.0036, haut=.0095, degrade=(1.672, 1.712)):
    """Des boucles courtes : chacune est un anneau ouvert, couché puis redressé, posé au hasard régulier sur le dessus."""
    r = np.random.default_rng(graine); Q = r.normal(size=(60000, 3)); Q /= np.linalg.norm(Q, axis=1)[:, None]; Q = (Q * (.12, .12, .13) + (0, 1.69, .018)).astype(F)
    for _ in range(12): g = gradient(crane, Q); Q = (Q - np.clip(crane(Q), -.03, .03)[:, None] * g / np.maximum((g * g).sum(1), .2)[:, None]).astype(F)
    l = lisiere(Q); Q = Q[(l > .0030 + .0045 * r.random(len(l))) & (Q[:, 1] > degrade[0]) & (np.abs(crane(Q)) < 1e-3)]; pris = []
    for q in Q:
        if not pris or ((np.array(pris) - q) ** 2).sum(1).min() > (pas * (1 if q[1] > degrade[1] else .85)) ** 2: pris.append(q)
        if len(pris) > 900: break
    Q = np.array(pris, F); N = gradient(crane, Q); N /= np.linalg.norm(N, axis=1)[:, None]; A, B, R = [], [], []
    for q, n in zip(Q, N):
        t = float(doux(degrade[0], degrade[1], q[1])) * float(doux(.002, .024, lisiere(q[None])[0]) * .72 + .28); u = np.cross(n, r.normal(size=3)); u /= np.linalg.norm(u); v = np.cross(n, u); a0 = r.uniform(0, 6.28); s = r.choice([-1, 1]); k = r.uniform(.8, 1.25); h0 = haut * t * r.uniform(.55, 1.05); tours = r.uniform(1.1, 1.5); pts = []
        for j in range(9):
            w = j / 8; a = a0 + s * w * tours * 6.283; ray = rayon * k * (1.05 - .55 * w) * (.45 + .55 * t); pts.append(q + n * (h0 * (.45 + .75 * w) + .0005) + (u * np.cos(a) + v * np.sin(a)) * ray)
        for j in range(8): w = j / 8; e = gros * (.42 + .58 * t) * k * (1 - .35 * w); A.append(pts[j]); B.append(pts[j + 1]); R.append(e)
    A, B, R = np.array(A, F), np.array(B, F), np.array(R, F); print('boucles', len(Q)); H = lambda P: haut * (.22 + .32 * doux(degrade[0], degrade[1], P[:, 1])) * doux(.001, .024, lisiere(P)) + .0004 * doux(-.002, .003, lisiere(P)) - .0045 * doux(degrade[0] + .010, degrade[0] - .008, P[:, 1])
    C = .012; cases = {}                                          # les tubes rangés par cases, pour ne lire que les voisins
    for i, m in enumerate(np.floor((A + B) / 2 / C).astype(int)):
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1): cases.setdefault((m[0] + dx, m[1] + dy, m[2] + dz), []).append(i)
    def f(P):
        base = inter(crane(P) - H(P), np.maximum(-(lisiere(P) + .0010) * .8, degrade[0] - .010 - P[:, 1]), .0025); d = np.full(len(P), 1.0, F); key = np.floor(P / C).astype(int); o = np.lexsort(key.T); K = key[o]; cut = np.flatnonzero(np.any(np.diff(K, axis=0) != 0, axis=1)) + 1
        for g in np.split(o, cut):
            L = cases.get(tuple(key[g[0]]))
            if not L: continue
            a, b = A[L], B[L]; e = b - a; w = P[g][:, None] - a[None]; t = np.clip((w * e).sum(2) / (e * e).sum(1), 0, 1); q = np.sqrt(((w - t[:, :, None] * e) ** 2).sum(2)) - R[L]; q.sort(1); d[g] = q[:, 0] if q.shape[1] < 2 else union(q[:, 0], q[:, 1], .0009)
        d = np.where(d > .5, np.maximum(base, .006), d); return union(base, d, .0016)
    return f
