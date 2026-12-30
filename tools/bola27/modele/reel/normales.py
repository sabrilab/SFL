"""La lumière des bras et des genoux, plus douce (parts positives) ou plus dessinée (parts négatives), la forme intacte : seules les normales sont lissées sur le maillage.
    python normales.py <dossier des pièces> <part bras .6> <tours bras 6> <part main .25> <part jambe .5> <tours jambe 5>"""
import sys, numpy as np
doux = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
D = sys.argv[1]; PB, TB, PM, PJ, TJ = (float(x) for x in sys.argv[2:7])
def lisse(d, tours):
    v = d['v']; _, un, inv = np.unique(np.round(v * 2e4).astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); m = len(un); T = inv[d['t']]
    N = np.zeros((m, 3)); np.add.at(N, inv, d['n']); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); N0 = N.copy(); P = v[un]
    E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1), axis=0); E = E[E[:, 0] != E[:, 1]]; w = 1 / np.maximum(np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1), 1e-4)[:, None]
    for _ in range(int(tours)):
        S = N * w.mean() * .5; np.add.at(S, E[:, 0], N[E[:, 1]] * w); np.add.at(S, E[:, 1], N[E[:, 0]] * w); N = S / np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9)
    return N[inv], N0[inv]
for nom in ('bras', 'jambe'):
    d = dict(np.load(f'{D}/{nom}.npz')); v = d['v']; N, _ = lisse(d, TB if nom == 'bras' else TJ)
    if nom == 'bras': k = PB + (PM - PB) * doux(np.abs(v[:, 0]), .655, .70)      # (au-delà du poignet, la main garde ses doigts)
    else: k = np.full(len(v), PJ)
    n0 = d['n'].copy(); n = d['n'] * (1 - k[:, None]) + N * k[:, None]; d['n'] = n / np.linalg.norm(n, axis=1, keepdims=True); np.savez(f'{D}/{nom}.npz', **d); print(nom, 'écart moyen %.1f°' % np.degrees(np.arccos(np.clip((d['n'] * n0).sum(1), -1, 1))).mean())
