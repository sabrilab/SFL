"""Les outils de sculpture du joueur Bola 27 (23/12/2026) : un volume est une fonction distance (négative dedans), que l'on
fond avec d'autres ; `mailler` en tire une peau régulière, à la finesse voulue. numpy seul."""
import numpy as np

F = np.float32
def doux(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mele(a, b, t): return a + (b - a) * t
def bosse(x, m, l): return np.exp(-((x - m) / l) ** 2)
def courbe(xs, ys):
    """Une courbe lisse (Hermite, tangentes de Catmull-Rom) qui passe par les points donnés."""
    xs, ys = np.array(xs, float), np.array(ys, float); s = np.diff(ys) / np.diff(xs); h = np.diff(xs)
    m = np.empty_like(ys); m[0], m[-1] = s[0], s[-1]; m[1:-1] = (s[:-1] * h[1:] + s[1:] * h[:-1]) / (h[:-1] + h[1:])
    def f(x):
        x = np.clip(x, xs[0], xs[-1]); i = np.clip(np.searchsorted(xs, x) - 1, 0, len(h) - 1); H = h[i]; t = (x - xs[i]) / H
        return ys[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * H * t * (1 - t) ** 2 + ys[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * H * t * t * (t - 1)
    return f
def union(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def creuse(a, b, k): return -union(-a, b, k)          # a moins b
def inter(a, b, k): return -union(-a, -b, k)
def boule(P, c, r): return np.sqrt(((P - np.array(c, F)) ** 2).sum(1)) - r
def ellipse(P, c, r, rot=None):
    q = P - np.array(c, F)
    if rot is not None: q = q @ np.array(rot, F).T
    r = np.array(r, F); k0 = np.sqrt(((q / r) ** 2).sum(1)); k1 = np.sqrt(((q / (r * r)) ** 2).sum(1)); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def tige(P, a, b, ra, rb):
    a, b = np.array(a, F), np.array(b, F); d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.sqrt(((P - a - t[:, None] * d) ** 2).sum(1)) - (ra + (rb - ra) * t)
def tourne(axe, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    return {'x': [[1, 0, 0], [0, c, s], [0, -s, c]], 'y': [[c, 0, -s], [0, 1, 0], [s, 0, c]], 'z': [[c, s, 0], [-s, c, 0], [0, 0, 1]]}[axe]

def gradient(f, P, e=4e-4):
    g = np.empty_like(P)
    for k in range(3):
        d = np.zeros(3, F); d[k] = e; g[:, k] = f(P + d) - f(P - d)
    return g / (2 * e)

def mailler(f, bas, haut, h, lipschitz=1.6):
    """La surface f = 0 dans la boîte : (points, triangles, normales). Un point par case traversée, ramené sur la surface."""
    bas = np.array(bas, F); n = np.ceil((np.array(haut) - bas) / h / 8).astype(int) * 8 + 1; B = 8
    m = (n - 1) // B; c = np.stack(np.meshgrid(*[np.arange(k) for k in m], indexing='ij'), -1).reshape(-1, 3)
    dc = f((bas + (c + 0.5) * B * h).astype(F)); garde = np.abs(dc) < B * h * 0.87 * lipschitz
    D = np.full(n, 9, F); L = np.arange(B + 1); loc = np.stack(np.meshgrid(L, L, L, indexing='ij'), -1).reshape(-1, 3)
    for i in np.flatnonzero(~garde):
        a = c[i] * B; D[a[0]:a[0] + B + 1, a[1]:a[1] + B + 1, a[2]:a[2] + B + 1] = np.sign(dc[i]) * 9
    g = c[garde]
    for s in range(0, len(g), 512):
        idx = (g[s:s + 512, None] * B + loc[None]).reshape(-1, 3); D[idx[:, 0], idx[:, 1], idx[:, 2]] = f((bas + idx * h).astype(F))
    S = D < 0; q = np.zeros(n - 1, bool); coins = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    sl = lambda a, o: a[o[0]:n[0] - 1 + o[0], o[1]:n[1] - 1 + o[1], o[2]:n[2] - 1 + o[2]]
    som = sum(sl(S, o).astype(np.int8) for o in coins); q = (som > 0) & (som < 8); ids = np.full(n - 1, -1, np.int64); C = np.argwhere(q); ids[q] = np.arange(len(C))
    V = np.zeros((len(C), 3)); W = np.zeros(len(C))
    for o in coins:
        for k in range(3):
            if o[k]: continue
            u = list(o); u[k] = 1; a, b = C + o, C + u; da, db = D[tuple(a.T)], D[tuple(b.T)]; x = (da < 0) != (db < 0); t = np.where(x, da / np.where(x, da - db, 1), 0); p = a.astype(float); p[:, k] += np.clip(t, 0, 1); V[x] += p[x]; W[x] += 1
    V = (bas + V / W[:, None] * h).astype(F); T = []
    for k in range(3):
        i, j = (k + 1) % 3, (k + 2) % 3; a = [slice(None)] * 3; b = [slice(None)] * 3; a[k] = slice(0, -1); b[k] = slice(1, None); x = S[tuple(a)] != S[tuple(b)]; E = np.argwhere(x); E = E[(E[:, i] > 0) & (E[:, j] > 0) & (E[:, i] < n[i] - 1) & (E[:, j] < n[j] - 1)]
        def cel(di, dj): e = E.copy(); e[:, i] -= di; e[:, j] -= dj; return ids[tuple(e.T)]
        Q = np.stack([cel(1, 1), cel(0, 1), cel(0, 0), cel(1, 0)], 1); inv = ~S[tuple(E.T)]; Q[inv] = Q[inv][:, ::-1]; T.append(Q[(Q >= 0).all(1)])
    Q = np.concatenate(T)
    for _ in range(3):
        g = gradient(f, V); d = f(V); V = V - (np.clip(d / np.maximum((g * g).sum(1), 0.05), -h * 0.6, h * 0.6))[:, None] * g; V = V.astype(F)
    l1 = ((V[Q[:, 0]] - V[Q[:, 2]]) ** 2).sum(1) < ((V[Q[:, 1]] - V[Q[:, 3]]) ** 2).sum(1)
    X = np.where(l1[:, None], Q[:, [0, 1, 2, 0, 2, 3]], Q[:, [0, 1, 3, 1, 2, 3]]).reshape(-1, 3); N = gradient(f, V, 7e-4); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    return V, X, N.astype(F)

def ombre(f, V, N, pas=(0.004, 0.009, 0.018, 0.034)):
    """L'ombre propre d'un point : ce que les volumes voisins lui prennent de ciel (1 : rien, 0 : tout)."""
    o = np.zeros(len(V), F)
    for k, h in enumerate(pas): o += np.clip(h - f(V + N * h), 0, h) / h * [0.2, 0.28, 0.28, 0.24][k]
    return np.clip(1 - 1.05 * o, 0, 1)
