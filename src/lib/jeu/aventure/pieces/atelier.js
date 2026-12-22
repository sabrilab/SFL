// L'atelier des intérieurs (22/12/2026, Ilyes : « rends des maisons accessibles, qu'on puisse rentrer dedans »). Pur : ni
// three, ni DOM. Une pièce se décrit avec quelques formes (plans.js) ; l'atelier en fait un maillage, et range chaque face
// dans une image de lumière. Cette image est calculée d'avance, hors du jeu, en suivant les rayons d'une surface à l'autre
// (tools/bola27/aventure/cuire.mjs) : le jeu n'a plus qu'à la lire. Le même code sert aux deux : la lumière tombe juste
// tant que la pièce n'a pas changé (signature, que le banc vérifie).
//
// Le repère d'une pièce est celui de sa porte : l'origine au milieu du seuil, au nu de la façade ; x vers la droite de
// celui qui entre, y vers le haut, z vers la rue. L'intérieur est donc du côté des z négatifs. En mètres.
//
// Une surface (un « lot ») est une grille de points ; ses options :
//   c       la couleur (hexadécimal) ; elle teinte la toile
//   t       le nom d'une toile (toiles.js) ; une toile à période se répète, les autres se tendent d'un bord à l'autre
//   l, j    la lumière qu'elle émet : avec les lampes, avec le jour
//   b       son brillant (0 à 1) : elle reflète la porte, la fenêtre et la lampe
//   d       le soin de son image de lumière (1 : DENS points par mètre)
//   passe   les rayons la traversent (un abat-jour, un voilage)
//   z       le nom de sa zone (mur, bas, tissu…) : d'une maison à l'autre, une zone peut changer de couleur

export const DENS = 22, LARGE = 512;
const lin1 = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Une couleur hexadécimale, en linéaire. */
export const lineaire = (h) => [1, 3, 5].map((k) => lin1(parseInt(h.slice(k, k + 2), 16) / 255));
const norme = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

export function creerAtelier(toiles = {}) {
  const lots = [], genes = [], lampes = [], fouilles = [], marques = {}; let c = 1, s = 0, tx = 0, ty = 0, tz = 0;
  const P = (x, y, z) => [x * c + z * s + tx, y + ty, -x * s + z * c + tz], D = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
  const poser = (lot, o) => { lots.push(Object.assign(lot, { c: lineaire(o.c ?? '#ffffff'), t: o.t ?? null, l: o.l ?? 0, j: o.j ?? 0, b: o.b ?? 0, d: o.d ?? 1, passe: !!o.passe, m: o.m ?? null, z: o.z ?? null })); };
  const A = {
    lots, genes, lampes, fouilles, marques, toiles,
    /** Dessine f dans un repère posé en (x, y, z), tourné de ry autour de la verticale. */
    en(x, y, z, ry, f) { const avant = [c, s, tx, ty, tz], q = P(x, y, z), C = Math.cos(ry), S = Math.sin(ry), c0 = c, s0 = s; c = c0 * C - s0 * S; s = s0 * C + c0 * S; [tx, ty, tz] = q; f(A); [c, s, tx, ty, tz] = avant; },
    /** Un rectangle : un coin O, ses deux côtés U et V ; il regarde vers U × V. */
    plat(O, U, V, o = {}) {
      const n = norme([U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]); if (!(Math.hypot(...U) > 1e-4 && Math.hypot(...V) > 1e-4)) return;
      poser({ plat: true, O: P(...O), U: D(...U), V: D(...V), n: D(...n), lu: Math.hypot(...U), lv: Math.hypot(...V) }, o);
    },
    /** Une surface quelconque : us et vs, les places des points (0 à 1) ; f(i, j) rend [x, y, z, nx, ny, nz]. */
    grille(us, vs, f, lu, lv, o = {}) {
      const p = [], n = []; for (let j = 0; j < vs.length; j++) for (let i = 0; i < us.length; i++) { const q = f(i, j); p.push(...P(q[0], q[1], q[2])); n.push(...norme(D(q[3], q[4], q[5]))); }
      poser({ us, vs, p, n, lu, lv }, o);
    },
    /**
     * Une boîte : (x, y, z) le milieu de son dessous. r : l'arrondi des arêtes ; g : le gonflement (un coussin) ; ry : elle
     * tourne sur elle-même ; sans : les faces à ne pas faire (parmi g, d, h, b, f, r : gauche, droite, haut, bas, fond, rue) ; une face peut avoir ses propres options (h: { c: … }).
     */
    boite(x, y, z, l, h, p, o = {}) {
      if (o.ry) { const { ry, ...q } = o; A.en(x, y, z, ry, () => A.boite(0, 0, 0, l, h, p, q)); return; }
      const sans = o.sans ?? '', Y = y + h / 2, F = [['d', [0, 0, -1], [0, 1, 0], [1, 0, 0], p, h, l], ['g', [0, 0, 1], [0, 1, 0], [-1, 0, 0], p, h, l], ['h', [1, 0, 0], [0, 0, -1], [0, 1, 0], l, p, h], ['b', [1, 0, 0], [0, 0, 1], [0, -1, 0], l, p, h], ['r', [1, 0, 0], [0, 1, 0], [0, 0, 1], l, h, p], ['f', [-1, 0, 0], [0, 1, 0], [0, 0, -1], l, h, p]];
      const r = Math.min(o.r ?? 0, l / 2 - 1e-3, h / 2 - 1e-3, p / 2 - 1e-3), g = o.g ?? 0;
      for (const [nom, U, V, N, a, b, e] of F) {
        if (sans.includes(nom)) continue; const q = o[nom] ? { ...o, ...o[nom] } : o;
        if (r <= 0) { const O = [0, 1, 2].map((k) => [x, Y, z][k] + (N[k] * e - U[k] * a - V[k] * b) / 2); A.plat(O, U.map((v) => v * a), V.map((v) => v * b), q); continue; }
        // les bords tournent d'un huitième de tour : la face voisine reprend au même point, avec la même pente
        const K = o.k ?? (r > 0.03 ? 2 : 1), M = g ? 3 : 1, rangs = (w) => { const m = w / 2 - r, L = []; for (let i = 0; i < K; i++) L.push([-m, -Math.tan((Math.PI / 4) * (1 - i / K))]); for (let i = 0; i <= M; i++) L.push([-m + (2 * m * i) / M, 0]); for (let i = 1; i <= K; i++) L.push([m, Math.tan((Math.PI / 4) * (i / K))]); return L; };
        const Lu = rangs(a), Lv = rangs(b), places = (L) => { const d = [0]; for (let i = 1; i < L.length; i++) d.push(d[i - 1] + Math.max(1e-4, Math.hypot(L[i][0] - L[i - 1][0], r * (Math.atan(L[i][1]) - Math.atan(L[i - 1][1]))))); return d.map((v) => v / d[d.length - 1]); };
        A.grille(places(Lu), places(Lv), (i, j) => {
          const [cu, tu] = Lu[i], [cv, tv] = Lv[j], k = 1 / Math.hypot(tu, tv, 1), ma = a / 2 - r, mb = b / 2 - r, fu = cu / ma, fv = cv / mb, bosse = g * (1 - fu * fu) * (1 - fv * fv), pu = g ? (2 * g * fu * (1 - fv * fv)) / ma : 0, pv = g ? (2 * g * fv * (1 - fu * fu)) / mb : 0, w = e / 2 - r + r * k + bosse, du = cu + r * tu * k, dv = cv + r * tv * k;
          return [...[0, 1, 2].map((q2) => [x, Y, z][q2] + U[q2] * du + V[q2] * dv + N[q2] * w), ...[0, 1, 2].map((q2) => U[q2] * (tu * k + pu) + V[q2] * (tv * k + pv) + N[q2] * k)];
        }, a, b, q);
      }
    },
    /** Un objet tourné : profil, [[rayon, hauteur]…] de bas en haut (vu de l'extérieur) ; lisse : les pentes se fondent. */
    tour(x, y, z, profil, o = {}) {
      const n = o.n ?? 14, k = profil.length, d = [0]; for (let i = 1; i < k; i++) d.push(d[i - 1] + Math.hypot(profil[i][0] - profil[i - 1][0], profil[i][1] - profil[i - 1][1])); const L = d[k - 1] || 1, R = Math.max(...profil.map((q) => q[0]));
      if (o.lisse === false && k > 2) { for (let i = 1; i < k; i++) A.tour(x, y, z, [profil[i - 1], profil[i]], { ...o, lisse: true }); return; }
      const pente = profil.map((_, i) => { const a = profil[Math.max(0, i - 1)], b = profil[Math.min(k - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), sens = o.dedans ? -1 : 1;
      A.grille(Array.from({ length: n + 1 }, (_, i) => i / n), d.map((v) => v / L), (i, j) => { const t = -sens * (i / n) * Math.PI * 2, [r, h] = profil[j], [a, b] = pente[j]; return [x + Math.sin(t) * -r, y + h, z + Math.cos(t) * r, Math.sin(t) * -a * sens, b * sens, Math.cos(t) * a * sens]; }, 2 * Math.PI * R, L, o);
    },
    boule(x, y, z, r, o = {}) { const n = o.k ?? 7; A.tour(x, y, z, Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI; return [Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r * (o.e ?? 1)]; }), o); },
    /** Une tige de a à b. */
    tige(a, b, r, o = {}) {
      const d = norme([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = norme([d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]]), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], n = o.n ?? 6, r1 = o.r1 ?? r;
      A.grille(Array.from({ length: n + 1 }, (_, i) => i / n), [0, 1], (i, j) => { const t = (i / n) * Math.PI * 2, C = Math.cos(t), S = Math.sin(t), q = j ? b : a, w = j ? r1 : r; return [...[0, 1, 2].map((k) => q[k] + (u[k] * C + v[k] * S) * w), ...[0, 1, 2].map((k) => u[k] * C + v[k] * S)]; }, 2 * Math.PI * r, l, o);
    },
    /** Un rideau, de x0 à x1 (le long de x), de y0 à y1, à la profondeur z ; il ondule. sens : 1, il regarde la rue ; −1, la pièce. */
    rideau(x0, x1, y0, y1, z, o = {}) {
      const plis = o.plis ?? Math.max(3, Math.round(Math.abs(x1 - x0) / 0.13)), n = plis * 6, a = o.a ?? 0.035, sens = o.sens ?? -1, L = x1 - x0, w = (plis * 2 * Math.PI) / L;
      A.grille(Array.from({ length: n + 1 }, (_, i) => i / n), [0, 1], (i, j) => { const x = sens < 0 ? x1 - (i / n) * L : x0 + (i / n) * L, k = j ? 0.7 : 1.15, p = Math.sin((x - x0) * w) * a * k, dp = Math.cos((x - x0) * w) * a * k * w; return [x, j ? y1 : y0, z + p, -dp * sens, 0, sens]; }, L * 1.25, y1 - y0, o);
    },
    /** Une place prise au sol (centre, côtés) : on la contourne. h : sa hauteur, pour l'œil. */
    gene(x, z, l, p, h = 1) { const q = P(x, 0, z), k = Math.abs(c) > 0.7; genes.push({ x: q[0], z: q[2], a: (k ? l : p) / 2, b: (k ? p : l) / 2, h }); },
    /** Une lampe : une boule de lumière. w : sa force ; cone : [dx, dy, dz, ouverture], si elle n'éclaire que devant elle. */
    lampe(x, y, z, r, w, col = '#ffd6a0', cone = null) { lampes.push({ p: P(x, y, z), r, c: lineaire(col).map((v) => v * w), cone: cone && [...norme(D(cone[0], cone[1], cone[2])), cone[3]] }); },
    /** Une surface qui éclaire (un écran, une porte vitrée) : comme plat, avec sa force. */
    vitre(O, U, V, w, col = '#ffffff') { const n = norme([U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]); lampes.push({ O: P(...O), U: D(...U), V: D(...V), n: D(...n), aire: Math.hypot(...U) * Math.hypot(...V), c: lineaire(col).map((v) => v * w) }); },
    /** Un endroit où fouiller : (x, z) où l'on se tient, y et (ox, oz) là où l'on met la main. */
    fouille(id, x, z, ox, y, oz) { const a = P(x, 0, z), b = P(ox, y, oz); fouilles.push({ id, x: a[0], z: a[2], ox: b[0], y: b[1], oz: b[2] }); },
    /** Un point qui a un nom (la place d'un objet à collectionner, le milieu de la lampe). */
    marque(nom, x, y, z, ry = 0) { const q = P(x, y, z); marques[nom] = { x: q[0], y: q[1], z: q[2], ry: Math.atan2(s, c) + ry }; },
  };
  return A;
}

/** Le point (u, v) d'un lot, de 0 à 1 : [x, y, z, nx, ny, nz]. */
export function pointDe(lot, u, v) {
  if (lot.plat) return [0, 1, 2].map((k) => lot.O[k] + lot.U[k] * u + lot.V[k] * v).concat(lot.n);
  const { us, vs, p, n } = lot, w = us.length; let i = 0, j = 0; while (i < w - 2 && us[i + 1] < u) i++; while (j < vs.length - 2 && vs[j + 1] < v) j++;
  const a = Math.max(0, Math.min(1, (u - us[i]) / (us[i + 1] - us[i] || 1))), b = Math.max(0, Math.min(1, (v - vs[j]) / (vs[j + 1] - vs[j] || 1))), k = (j * w + i) * 3, l = [k, k + 3, k + w * 3, k + w * 3 + 3], q = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b], r = [0, 0, 0, 0, 0, 0];
  // (le point est sur l'un des deux triangles de la maille, là où le jeu le dessine ; la pente, elle, se fond d'un coin à l'autre)
  const t = a >= b ? [1 - a, a - b, 0, b] : [1 - b, 0, b - a, a]; for (let e = 0; e < 4; e++) for (let d = 0; d < 3; d++) { r[d] += p[l[e] + d] * t[e]; r[d + 3] += n[l[e] + d] * q[e]; }
  const m = Math.hypot(r[3], r[4], r[5]) || 1; r[3] /= m; r[4] /= m; r[5] /= m; return r;
}

/** Range chaque lot dans l'image de lumière : rend { cartes: [{ lot, x, y, w, h }], haut }. */
export function ranger(lots, large = LARGE, dens = DENS) {
  const cartes = lots.map((lot) => ({ lot, x: 0, y: 0, w: Math.max(2, Math.min(large - 2, Math.round(lot.lu * dens * lot.d) + 1)), h: Math.max(2, Math.min(large - 2, Math.round(lot.lv * dens * lot.d) + 1)) })), ordre = cartes.map((q, k) => [q, k]).sort((a, b) => b[0].h - a[0].h || b[0].w - a[0].w || a[1] - b[1]);
  // (des étagères, de la plus haute à la plus basse ; une place vide entre deux cartes)
  const rayons = []; let haut = 0; for (const [q] of ordre) { let r = rayons.find((e) => e.h >= q.h && e.x + q.w + 1 <= large); if (!r) { r = { y: haut, h: q.h, x: 0 }; haut += q.h + 1; rayons.push(r); } q.x = r.x; q.y = r.y; r.x += q.w + 1; }
  return { cartes, haut: Math.ceil(haut / 8) * 8 };
}

/**
 * Coud une pièce. atlas : { taille: [l, h], toiles: { nom: { r: [x, y, l, h], m: [u, v] ou null } } }.
 * Rend { pos, nor, col (couleur linéaire, brillant), uvT (toile), uvL (lumière), emi (lampes, jour), idx, haut, cartes } ;
 * carte.i0 à carte.i1 : les triangles de son lot, dans idx.
 */
export function coudre(A, atlas) {
  const { cartes, haut } = ranger(A.lots), pos = [], nor = [], col = [], uvT = [], uvL = [], emi = [], idx = [], [TL, TH] = atlas.taille, blanc = atlas.toiles.blanc; let n = 0;
  for (const carte of cartes) {
    const { lot, x, y, w, h } = carte; carte.i0 = idx.length; const T = lot.t ? atlas.toiles[lot.t] : null; if (lot.t && !T) throw new Error(`toile inconnue : ${lot.t}`); const [rx, ry, rl, rh] = (T ?? blanc).r, e = T ? 0.6 : Math.min(rl, rh) / 2, per = T?.m ?? null, mu = lot.m ?? per;
    const point = (u, v, a, b) => { const q = pointDe(lot, u, v); pos.push(q[0], q[1], q[2]); nor.push(q[3], q[4], q[5]); col.push(...lot.c, lot.b); emi.push(lot.l, lot.j); uvT.push((rx + e + a * (rl - 2 * e)) / TL, 1 - (ry + e + (1 - b) * (rh - 2 * e)) / TH); uvL.push((x + 0.5 + u * (w - 1)) / LARGE, (y + 0.5 + v * (h - 1)) / haut); return n++; };
    if (lot.plat) {
      // une toile à période : une maille par motif, coupée au bord
      const coupes = (L, m) => { if (!m) return [[0, 1, 0, 1]]; const l = []; for (let d = 0; d < L - 1e-4; d += m) { const f = Math.min(L, d + m); l.push([d / L, f / L, 0, (f - d) / m]); } return l; };
      for (const [v0, v1, b0, b1] of coupes(lot.lv, mu?.[1])) for (const [u0, u1, a0, a1] of coupes(lot.lu, mu?.[0])) { const a = point(u0, v0, a0, b0), b = point(u1, v0, a1, b0), c = point(u1, v1, a1, b1), d = point(u0, v1, a0, b1); idx.push(a, b, c, a, c, d); }
    } else {
      const { us, vs } = lot, ku = mu ? Math.min(1, lot.lu / mu[0]) : 1, kv = mu ? Math.min(1, lot.lv / mu[1]) : 1, o = n, W = us.length; for (const v of vs) for (const u of us) point(u, v, u * ku, v * kv);
      for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < W; i++) { const a = o + j * W + i; idx.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
    }
    carte.i1 = idx.length;
  }
  return { pos, nor, col, uvT, uvL, emi, idx, haut, cartes };
}

/** La signature d'une pièce cousue : si elle change, sa lumière est à recuire. */
export function signature(M) { let h = 2166136261; const m = (v) => { h = Math.imul(h ^ (v & 0xffff), 16777619); h = Math.imul(h ^ (v >> 16), 16777619); }; for (const v of M.pos) m(Math.round(v * 500)); for (const v of M.uvL) m(Math.round(v * 8192)); m(M.haut); return (h >>> 0).toString(16); }
