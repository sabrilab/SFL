// Les seuils (22/12/2026, Ilyes : « rends des maisons accessibles, qu'on puisse rentrer dedans »). On entre comme dans la
// vraie vie : en marchant. La porte est ouverte, on voit la pièce depuis la rue ; on la passe, on est dedans, et par la porte
// on voit la rue. Rien ne se coupe : il n'y a qu'une ville, et ce fichier perce ses murs là où il y a une porte.
//
// Un lieu (une maison, une boutique) : { id, x, z (le milieu du seuil, au nu de la façade, dans le repère de la ville), nx, nz
// (vers la rue), m (1, ou −1 : la pièce est retournée, gauche à droite), cadre: { x0, x1, z1, h, porte: { l, h, e } }, genes,
// ouvert (tant qu'il ne l'est pas, le mur est plein) }. Une boutique
// a en plus cadre.baie ({ l, h }) : le regard passe par toute la vitrine, le corps par la porte du milieu. Le repère de sa porte est celui de l'atelier (pieces/atelier.js) :
// x vers la droite de celui qui entre, z vers la rue ; dedans, z est négatif.
//
// Pur : ni three, ni DOM (tools/bola27/aventure/banc.ts le joue).
export const CORPS = 0.3; // m : la place du corps dans une pièce (0,42 dans la rue)
const OEIL = 0.17;         // m : la place de l'œil, contre un mur
const { hypot, abs, min, max } = Math;

/** Un point de la ville, dans le repère de la porte de q. */
export const versPorte = (q, x, z, o) => { const dx = x - q.x, dz = z - q.z; o.x = (dx * q.nz - dz * q.nx) * q.m; o.z = dx * q.nx + dz * q.nz; return o; };
/** Et l'inverse. */
export const versVille = (q, x, z, o) => { const a = x * q.m; o.x = q.x + a * q.nz + z * q.nx; o.z = q.z - a * q.nx + z * q.nz; return o; };

/** Repousse un rond de rayon r hors d'une boîte (centre x, z ; demi-côtés a, b). Rend vrai s'il la touchait. */
function sortir(p, r, x, z, a, b) {
  const dx = p.x - x, dz = p.z - z, cx = max(-a, min(a, dx)), cz = max(-b, min(b, dz)), ux = dx - cx, uz = dz - cz, d = hypot(ux, uz); if (d >= r) return false;
  if (d > 1e-6) { p.x = x + cx + (ux / d) * r; p.z = z + cz + (uz / d) * r; return true; }
  if (a - abs(dx) < b - abs(dz)) p.x = x + (dx < 0 ? -1 : 1) * (a + r); else p.z = z + (dz < 0 ? -1 : 1) * (b + r); return true;
}
/** Le corps (rayon r) tient-il compte des murs et des meubles de q ? p est dans le repère de la porte ; il en ressort corrigé. */
export function caler(q, p, r) {
  const C = q.cadre, { l, e } = C.porte, d = l / 2; let touche = false;
  for (let tour = 0; tour < 4; tour++) {
    let bouge = false;
    // les deux côtés de la porte, dans l'épaisseur du mur : une boîte de chaque côté
    if (p.z > -e - r && p.z < r) { if (p.x < d) bouge = sortir(p, r, -d - 50, -e / 2, 50, e / 2) || bouge; if (p.x > -d) bouge = sortir(p, r, d + 50, -e / 2, 50, e / 2) || bouge; }
    if (p.z < -e) {
      for (const g of q.genes) if (abs(p.x - g.x) < g.a + r && abs(p.z - g.z) < g.b + r) bouge = sortir(p, r, g.x, g.z, g.a, g.b) || bouge;
      const x = max(C.x0 + r, min(C.x1 - r, p.x)), z = max(C.z1 + r, p.z); if (x !== p.x || z !== p.z) { p.x = x; p.z = z; bouge = true; }
    }
    if (!bouge) break; touche = true;
  }
  return touche;
}

/**
 * La ville, percée de ses portes : les mêmes services que solide (geo.js), plus ceux des lieux. Le corps et la balle ont chacun
 * leur état : on n'est dans une pièce que si l'on y est entré par la porte (elle est dessinée dans la maison, mais elle peut
 * dépasser sur la cour).
 */
export function creerSeuils(solide, lieux) {
  const corps = { q: null, x: 0, z: 0 }, balle = { q: null, x: 0, z: 0 }, L = { x: 0, z: 0 }, A = { x: 0, z: 0 }, B = { x: 0, z: 0 }, W = { x: 0, z: 0 };
  /** Le lieu dont (x, z) est au bord de la porte. */
  function devant(x, z) {
    for (const q of lieux) { if (!q.ouvert || abs(x - q.x) > 3.5 || abs(z - q.z) > 3.5) continue; versPorte(q, x, z, L); if (abs(L.x) < q.cadre.porte.l / 2 + 0.46 && L.z > -0.2 && L.z < 0.6) return q; } return null;
  }
  function glisser(p, r, y = 0) {
    const grand = r > 0.3, S = grand ? corps : balle; let q = S.q;
    if (y > 2) { S.q = null; return solide.glisser(p, r, y); }
    // (il est parti ailleurs d'un coup : une frappe, un retour à la rue)
    if (q) { versPorte(q, p.x, p.z, L); const C = q.cadre; if (!q.ouvert || L.x < C.x0 - 0.6 || L.x > C.x1 + 0.6 || L.z < C.z1 - 0.6 || L.z > 0.6) q = null; }
    q ??= devant(p.x, p.z); if (!q) { S.q = null; return solide.glisser(p, r, y); }
    versPorte(q, p.x, p.z, L); S.x = L.x; S.z = L.z;
    // (dehors, le corps reste à sa distance de la façade ; il se fait plus étroit en passant la porte)
    const bord = abs(L.x) - q.cadre.porte.l / 2, k = max(0, min(1, bord / 0.4)), t = caler(q, S, grand ? (S.z > 0 ? CORPS + (r - CORPS) * k : CORPS) : r);
    S.q = S.z < 0 ? q : null; versVille(q, S.x, S.z, W); p.x = W.x; p.z = W.z; return t;
  }
  /** Le chemin du regard passe-t-il en (x, y, z), dans le repère de la porte de q ? 0 : non ; 1 : dehors ; 2 : dedans ou dans la porte. */
  function voie(q, x, y, z) {
    const C = q.cadre, { e } = C.porte, { l, h } = C.baie ?? C.porte;
    if (z > 0) { versVille(q, x, z, W); return solide.hauteur(W.x, W.z) > y ? 0 : 1; }
    if (z > -e - OEIL) return abs(x) < l / 2 - OEIL * 0.7 && y < h - OEIL * 0.7 ? 2 : 0;
    if (x < C.x0 + OEIL || x > C.x1 - OEIL || z < C.z1 + OEIL || y > C.h - OEIL) return 0;
    for (const g of q.genes) if (g.h > y - 0.1 && abs(x - g.x) < g.a + 0.1 && abs(z - g.z) < g.b + 0.1) return 0;
    return 2;
  }
  /** (dehors) Le lieu par la porte ouverte duquel passe le chemin de a à b. */
  function passage(ax, ay, az, bx, by, bz) {
    for (const c of lieux) {
      if (!c.ouvert || hypot(c.x - ax, c.z - az) > 9) continue; versPorte(c, ax, az, A); versPorte(c, bx, bz, B); if (A.z <= 0 || B.z >= 0) continue;
      const t = A.z / (A.z - B.z), { l, h } = c.cadre.baie ?? c.cadre.porte; if (abs(A.x + (B.x - A.x) * t) < l / 2 && ay + (by - ay) * t < h) return c;
    }
    return null;
  }
  /** De la tête (a) à l'œil voulu (b), dans le repère de la ville : la part du chemin libre (0 à 1), murs, portes et pièces compris. */
  function regard(ax, ay, az, bx, by, bz) {
    const q = corps.q ?? passage(ax, ay, az, bx, by, bz); if (!q) return solide.libre(ax, az, bx, bz, (ay + by) / 2);
    versPorte(q, ax, az, A); versPorte(q, bx, bz, B); const n = Math.ceil(hypot(B.x - A.x, by - ay, B.z - A.z) / 0.09), en = (t) => voie(q, A.x + (B.x - A.x) * t, ay + (by - ay) * t, A.z + (B.z - A.z) * t);
    let bon = 0; for (let k = 1; k <= n; k++) if (!en(k / n)) { let a = bon, b = k / n; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (en(m)) a = m; else b = m; } return a; } else bon = k / n;
    return 1;
  }
  /** La pièce où est l'œil (b), la tête étant en a ; null : il est dans la rue. */
  function oeil(ax, ay, az, bx, by, bz) { const q = corps.q ?? passage(ax, ay, az, bx, by, bz); return q && versPorte(q, bx, bz, B).z < 0.004 ? q : null; }
  return {
    ...solide, lieux, corps, balle, glisser, regard, oeil,
    /** Où est le corps : le lieu, ou null dans la rue. */
    get dedans() { return corps.q; },
    /** Retour à la rue, d'un coup. */
    oublier() { corps.q = balle.q = null; },
  };
}
