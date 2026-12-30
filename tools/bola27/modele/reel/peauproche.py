import numpy as np
class Peau:
    """Le point le plus proche sur un maillage (force brute, triangles sous une hauteur)."""
    def __init__(s, P, T):
        s.a = P[T[:, 0]]; s.ab = P[T[:, 1]] - s.a; s.ac = P[T[:, 2]] - s.a; s.b = P[T[:, 1]]; s.c = P[T[:, 2]]
        n = np.cross(s.ab, s.ac); s.n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-20)
        s.d00 = (s.ab * s.ab).sum(1); s.d01 = (s.ab * s.ac).sum(1); s.d11 = (s.ac * s.ac).sum(1); s.den = np.where(np.abs(s.d00 * s.d11 - s.d01 ** 2) < 1e-30, 1e-30, s.d00 * s.d11 - s.d01 ** 2)
    def proche(s, q):
        ap = q - s.a; d20 = (ap * s.ab).sum(1); d21 = (ap * s.ac).sum(1); v = (s.d11 * d20 - s.d01 * d21) / s.den; w = (s.d00 * d21 - s.d01 * d20) / s.den; u = 1 - v - w
        r = s.a + s.ab * v[:, None] + s.ac * w[:, None]; dedans = (u >= 0) & (v >= 0) & (w >= 0)
        def seg(p0, p1): d = p1 - p0; t = np.clip(((q - p0) * d).sum(1) / np.maximum((d * d).sum(1), 1e-30), 0, 1); return p0 + d * t[:, None]
        best = np.where(dedans[:, None], r, seg(s.a, s.b)); bd = ((best - q) ** 2).sum(1)
        for c in (seg(s.b, s.c), seg(s.c, s.a)):
            d = ((c - q) ** 2).sum(1); k = (~dedans) & (d < bd); best[k] = c[k]; bd[k] = d[k]
        i = int(np.argmin(bd)); return best[i], s.n[i], float(np.sqrt(bd[i])) * (1 if (q - best[i]) @ s.n[i] >= 0 else -1)
