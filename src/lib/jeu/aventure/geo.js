// Les villes du mode histoire, côté données (22/12/2026) : lire un fichier <ville>.bin (tools/bola27/aventure/donnees.py),
// passer d'une longitude / latitude aux mètres du jeu, savoir si l'on est dans un bâtiment et glisser le long de ses murs.
// Pur, sans three ni DOM : le banc (tools/bola27/aventure/banc.ts) le lit tel quel.
//
// Le repère du monde : x vers l'est, z vers le sud, y vers le haut, en mètres ; l'origine est le centre de REGIONS. Chaque
// ville a son centre (VILLES) ; ses bâtiments sont écrits dans son propre repère, parallèle à celui du monde.

// Trois mondes : le Nord (la métropole et ses trois villes), Rio et Tokyo (une ville chacun ; tools/bola27/aventure/voyage.py).
export const REGIONS = { nord: { lat: 50.63, lon: 3.13, demi: 18000, photo: 'metropole.webp' }, rio: { lat: -22.9712, lon: -43.1836, demi: 18000, photo: 'rio-loin.webp', mer: true }, tokyo: { lat: 35.6596, lon: 139.7008, demi: 18000, photo: 'tokyo-loin.webp' } };
export const VILLES = {
  roubaix: { monde: 'nord', nom: 'Roubaix', lat: 50.6895, lon: 3.1832, demi: 1775, releve: { lat: 50.6895, lon: 3.18 } }, // (releve : l'origine du repère où ses monuments ont été mesurés)
  marcq: { monde: 'nord', nom: 'Marcq-en-Barœul', lat: 50.66465, lon: 3.0935, demi: 900 },
  peronne: { monde: 'nord', nom: 'Péronne-en-Mélantois', lat: 50.5642, lon: 3.1715, demi: 900 },
  rio: { monde: 'rio', nom: 'Rio de Janeiro', lat: -22.9712, lon: -43.1836, demi: 800 },
  tokyo: { monde: 'tokyo', nom: 'Tokyo', lat: 35.6596, lon: 139.7008, demi: 650 },
};
export const AUTOUR = 4800; // m : le demi-côté de la photo des environs d'une ville

const KY = 111240;
const kx = (lat) => { const r = (lat * Math.PI) / 180; return 111412.84 * Math.cos(r) - 93.5 * Math.cos(3 * r); };
/** Une longitude / latitude dans le repère d'un monde. */
export const versMonde = (lat, lon, monde = 'nord') => { const R = REGIONS[monde]; return { x: (lon - R.lon) * kx(R.lat), z: -(lat - R.lat) * KY }; };
for (const v of Object.values(VILLES)) Object.assign(v, versMonde(v.lat, v.lon, v.monde), { kx: kx(v.lat) });
export const villesDe = (monde) => Object.keys(VILLES).filter((n) => VILLES[n].monde === monde);
/** Une longitude / latitude dans le repère de sa ville. */
export const dansVille = (ville, lat, lon) => { const v = VILLES[ville]; return { x: (lon - v.lon) * v.kx, z: -(lat - v.lat) * KY }; };
/** La distance (m) entre deux points de la Terre. */
export function distanceGps(a, b) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(s));
}

export const GENRE = { MAISON: 0, PLAT: 1, EGLISE: 2, GRAND: 3 };
// (PROMENADE et PASSAGE sont des lignes, pas des contours : les pavés en vagues de Copacabana, les passages piétons)
/** Une ville relevée : ce qui est planté sur ses trottoirs, et ce qui ferme ses cours. */
export const OBJET = { LAMPADAIRE: 0, LANTERNE: 1, POTELET: 2, PLOT: 3, PANNEAU: 4, FEU: 5, BANC: 6, CORBEILLE: 7, BORNE_INCENDIE: 8, ABRI: 9, ARMOIRE: 10, BOITE_LETTRES: 11, ARCEAUX: 12, POTEAU: 13, CATENAIRE: 14, FLECHES: 15, AFFICHE: 16, AVALOIR: 17, PLAQUE: 18, MAT: 19 };
export const CLOTURE = { MUR: 0, GRILLE: 1, HAIE: 2, PALISSADE: 3, PORTAIL: 4, GARDE: 5 };
export const SURFACE = { EAU: 0, GRAND_TERRAIN: 1, PETIT_TERRAIN: 2, PISTE: 3, PROMENADE: 4, PASSAGE: 5 };

/**
 * Lit un fichier de ville : { bats, arbres, routes, surfaces }, tout en mètres. Une ville relevée (BOL2, tools/bola27/aventure/
 * releve.mjs) a en plus : { chaussee : ses anneaux, la rue du côté (-uz, ux) de chaque segment ; objets : [{ t, x, z, a, p }] (OBJET ; a : vers la rue) ;
 * clotures : [{ t, h, p }] (CLOTURE) ; passages : [{ x, z, a, l }] ; cheminees : [{ x, z, h, r }] }, et chaque bâtiment son toit
 * { sorte : 0 plat, 1 deux pans, 2 un pan ; dir ; dec }, ses murs sur la rue (rues, un bit par mur), la hauteur du voisin
 * contre chaque mur mitoyen (voisins), ses portes ({ k : le mur, u : le milieu, l }) et ses commerces ({ k, m : le métier }).
 */
export function lireVille(tampon) {
  const v = new DataView(tampon); let o = 0;
  const u8 = () => v.getUint8(o++), i8 = () => v.getInt8(o++), u16 = () => { o += 2; return v.getUint16(o - 2, true); }, u32 = () => { o += 4; return v.getUint32(o - 4, true); }, dm = () => { o += 2; return v.getInt16(o - 2, true) / 10; }, m = () => { o += 2; return v.getInt16(o - 2, true) / 16; };
  const liste = (f) => { const n = u32(), l = new Array(n); for (let k = 0; k < n; k++) l[k] = f(); return l; }, points = (n, f = dm) => { const p = new Float32Array(n * 2); for (let k = 0; k < n * 2; k++) p[k] = f(); return p; }, marque = u32();
  if (marque === 0x314c4f42) return {
    bats: liste(() => { const n = u8(), genre = u8(), mur = u8(), alea = u8() / 255, h = u16() / 10, faite = u16() / 10, mitoyen = u32(); return { genre, mur, alea, h, faite, mitoyen, p: points(n) }; }),
    arbres: liste(() => ({ x: dm(), z: dm(), t: u8() / 10, genre: u8() })),
    routes: liste(() => { const n = u8(), rang = u8(), l = u8() / 10, sens = u8(); return { rang, l, sens, p: points(n) }; }),
    surfaces: liste(() => { const n = u8(), genre = u8(); return { genre, p: points(n) }; }),
  };
  if (marque !== 0x324c4f42) throw new Error('fichier de ville inconnu');
  const ecart = () => { let r = 0, k = 1, q; do { q = u8(); r += (q & 127) * k; k *= 128; } while (q > 127); return r & 1 ? -(r + 1) / 2 : r / 2; }, suite = () => { const n = u16(), p = new Float32Array(n * 2); let x = 0, z = 0; for (let k = 0; k < n; k++) { x += ecart(); z += ecart(); p[k * 2] = x / 16; p[k * 2 + 1] = z / 16; } return p; }, angle = () => (u8() / 256) * 2 * Math.PI;
  return {
    releve: true,
    bats: liste(() => {
      const n = u8(), b = { genre: u8(), mur: u8(), alea: u8() / 255, h: u16() / 20, faite: u16() / 20, mitoyen: u32(), rues: u32() }, t = u8(); b.toit = { sorte: t & 3, dir: (t >> 2) & 1, couleur: t >> 3, dec: i8() / 10 }; b.teinte = u8(); const np = u8(), nb = u8(); b.p = points(n, m); b.voisins = new Float32Array(n); for (let k = 0; k < Math.min(32, n); k++) if (b.mitoyen & (1 << k)) b.voisins[k] = u8() / 5;
      b.portes = Array.from({ length: np }, () => ({ k: u8(), u: u16() / 100, l: u8() / 36 })); b.boutiques = Array.from({ length: nb }, () => ({ k: u8(), m: u8() })); return b;
    }),
    chaussee: liste(suite),
    arbres: liste(() => { const x = m(), z = m(), g = u8(); return { x, z, g: g & 127, jardin: g > 127, h: u8() / 6, r: u8() / 20 }; }),
    objets: liste(() => ({ x: m(), z: m(), t: u8(), a: angle(), p: u8() })),
    clotures: liste(() => ({ t: u8(), h: u8() / 50, p: suite() })),
    passages: liste(() => ({ x: m(), z: m(), a: angle(), l: u8() / 16 })),
    routes: liste(() => { const n = u8(), rang = u8(), l = u8() / 10, sens = u8(); return { rang, l, sens, p: points(n, m) }; }),
    surfaces: liste(() => { const n = u8(), genre = u8(); return { genre, p: points(n, m) }; }),
    cheminees: liste(() => ({ x: m(), z: m(), h: u8() / 4, r: u8() / 40 })),
  };
}

/** Le point (x, z) est-il dans le polygone p (x, z, x, z…) ? */
export function dedans(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const zi = p[i + 1], zj = p[j + 1];
    if ((zi > z) !== (zj > z) && x < ((p[j] - p[i]) * (z - zi)) / (zj - zi) + p[i]) c = !c;
  }
  return c;
}

const CASE = 24; // m : le côté d'une case de la grille des collisions
/** La grille des bâtiments : { hauteur(x, z), glisser(pos, rayon, y), garer(autos), planter(troncs, r, h), clore(clotures), eau(x, z) }. surfaces : celles de la ville, pour son eau. */
export function creerSolide(bats, surfaces = []) {
  const cases = new Map(), cle = (a, b) => (a + 512) * 1024 + (b + 512);
  const boite = (p) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); } return { p, x0, x1, z0, z1 }; };
  const eaux = surfaces.filter((s) => s.genre === SURFACE.EAU).map((s) => boite(s.p));
  const murs = [...bats], ranger = (b, i) => {
    const { x0, x1, z0, z1 } = boite(b.p);
    for (let a = Math.floor((x0 - 1) / CASE); a <= Math.floor((x1 + 1) / CASE); a++) for (let c = Math.floor((z0 - 1) / CASE); c <= Math.floor((z1 + 1) / CASE); c++) {
      const k = cle(a, c); if (!cases.has(k)) cases.set(k, []); cases.get(k).push(i);
    }
  };
  murs.forEach(ranger);
  const ici = (x, z) => cases.get(cle(Math.floor(x / CASE), Math.floor(z / CASE))) ?? [];
  const haies = new Map(), HAIE = 8, tenus = [], range = (x) => Math.floor(x / HAIE); // (les murs et les clôtures : des segments [ax, az, bx, bz, h])
  const ronds = new Map(), RONDE = 6, autour = (x, z) => ronds.get(cle(Math.floor(x / RONDE), Math.floor(z / RONDE)));
  return {
    /** La hauteur du toit au-dessus de (x, z), 0 dans la rue. */
    hauteur(x, z) { let h = 0; for (const i of ici(x, z)) { const b = murs[i]; if (b.h > h && dedans(x, z, b.p)) h = b.h; } return h; },
    /** Les voitures garées ({ x, z, r }, 4 m sur 1,84) : on les contourne, la balle y rebondit. */
    garer(autos) { for (const a of autos) { const c = Math.cos(a.r), s = Math.sin(a.r), p = Float32Array.from([[-2, -0.92], [2, -0.92], [2, 0.92], [-2, 0.92]].flatMap(([u, v]) => [a.x + u * c + v * s, a.z - u * s + v * c])); ranger({ p }, murs.push({ genre: null, h: 1.42, p }) - 1); } },
    /** Les troncs et les réverbères ({ x, z }), ronds, de rayon r et de hauteur h : on les contourne aussi. */
    planter(troncs, r, h) { for (const q of troncs) { const rond = { x: q.x, z: q.z, r, h }; for (let a = Math.floor((q.x - 1) / RONDE); a <= Math.floor((q.x + 1) / RONDE); a++) for (let c = Math.floor((q.z - 1) / RONDE); c <= Math.floor((q.z + 1) / RONDE); c++) { const k = cle(a, c), l = ronds.get(k); if (l) l.push(rond); else ronds.set(k, [rond]); } } },
    /** Les murs, les grilles et les haies d'une ville relevée ([{ h, p }]) : on les longe, la balle y rebondit. Les plus bas s'enjambent. */
    clore(l) { for (const c of l) { if (c.h < 0.75) continue; for (let k = 2; k < c.p.length; k += 2) { const s = [c.p[k - 2], c.p[k - 1], c.p[k], c.p[k + 1], c.h], i = tenus.push(s) - 1; for (let a = range(Math.min(s[0], s[2]) - 0.6); a <= range(Math.max(s[0], s[2]) + 0.6); a++) for (let b = range(Math.min(s[1], s[3]) - 0.6); b <= range(Math.max(s[1], s[3]) + 0.6); b++) { const q = cle(a, b), v = haies.get(q); if (v) v.push(i); else haies.set(q, [i]); } } } },
    /** (x, z) est-il dans l'eau (la mer, un canal, un bassin) ? */
    eau(x, z) { return eaux.some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && dedans(x, z, q.p)); },
    /** Le toit au-dessus de (x, z) : { h, plat (on peut s'y poser) }, ou null dans la rue. */
    toit(x, z) { let t = null; for (const i of ici(x, z)) { const b = murs[i]; if ((!t || b.h > t.h) && dedans(x, z, b.p)) t = b; } return t && { h: t.h, plat: t.genre === GENRE.PLAT || t.genre === GENRE.GRAND }; },
    /** Repousse pos (x, z) hors des murs plus hauts que y : on glisse le long. Rend vrai si un mur a été touché. */
    glisser(pos, rayon, y = 0) {
      let touche = false;
      for (const q of autour(pos.x, pos.z) ?? []) {
        if (y > q.h) continue; const dx = pos.x - q.x, dz = pos.z - q.z, l = Math.hypot(dx, dz), m = q.r + rayon; if (l >= m) continue;
        pos.x = q.x + (l > 1e-6 ? dx / l : 1) * m; pos.z = q.z + (l > 1e-6 ? dz / l : 0) * m; touche = true;
      }
      for (const i of haies.get(cle(range(pos.x), range(pos.z))) ?? []) {
        const [ax, az, bx, bz, h] = tenus[i]; if (y > h - 0.1) continue; const ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((pos.x - ax) * ux + (pos.z - az) * uz) / l2)), cx = ax + ux * t, cz = az + uz * t, dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz), m = rayon + 0.12; if (d >= m) continue;
        const l = Math.sqrt(l2), nx = d > 1e-5 ? dx / d : -uz / l, nz = d > 1e-5 ? dz / d : ux / l; pos.x = cx + nx * m; pos.z = cz + nz * m; touche = true;
      }
      for (let tour = 0; tour < 3; tour++) {
        let bouge = false;
        for (const i of ici(pos.x, pos.z)) {
          const b = murs[i]; if (b.h <= y + 0.4) continue;
          const p = b.p, dans = dedans(pos.x, pos.z, p); let best = Infinity, qx = 0, qz = 0;
          for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) {
            const ax = p[j], az = p[j + 1], ux = p[k] - ax, uz = p[k + 1] - az, l2 = ux * ux + uz * uz || 1;
            const t = Math.max(0, Math.min(1, ((pos.x - ax) * ux + (pos.z - az) * uz) / l2)), cx = ax + ux * t, cz = az + uz * t, d = (pos.x - cx) ** 2 + (pos.z - cz) ** 2;
            if (d < best) { best = d; qx = cx; qz = cz; }
          }
          const d = Math.sqrt(best); if (!dans && d >= rayon) continue;
          let nx = pos.x - qx, nz = pos.z - qz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (dans) { nx = -nx; nz = -nz; }
          pos.x = qx + nx * (rayon + 0.01); pos.z = qz + nz * (rayon + 0.01); bouge = touche = true;
        }
        if (!bouge) break;
      }
      return touche;
    },
    /** Le segment a → b traverse-t-il un mur à la hauteur y ? Rend la part libre (0 à 1). */
    libre(ax, az, bx, bz, y) {
      const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
      for (let k = 1; k <= n; k++) { const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; for (const i of ici(x, z)) if (murs[i].h > y && dedans(x, z, murs[i].p)) return Math.max(0, (k - 1) / n); }
      return 1;
    },
  };
}

/** Le point de la rue le plus près de (x, z), avec la direction de la rue. */
export function rueProche(routes, x, z, largeurMin = 3) {
  let best = Infinity, r = null;
  for (const q of routes) {
    if (q.l < largeurMin) continue;
    for (let k = 2; k < q.p.length; k += 2) {
      const ax = q.p[k - 2], az = q.p[k - 1], ux = q.p[k] - ax, uz = q.p[k + 1] - az, l2 = ux * ux + uz * uz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2)), cx = ax + ux * t, cz = az + uz * t, d = (x - cx) ** 2 + (z - cz) ** 2;
      if (d < best) { best = d; const l = Math.sqrt(l2); r = { x: cx, z: cz, ux: ux / l, uz: uz / l, l: q.l, d: 0 }; }
    }
  }
  if (r) r.d = Math.sqrt(best);
  return r;
}

/** Le rectangle le plus serré autour d'un polygone : centre, demi-côtés, angle (le grand côté suit u). */
export function rectangle(p) {
  let best = null;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1], l = Math.hypot(dx, dz); if (l < 0.5) continue;
    const ux = dx / l, uz = dz / l; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < p.length; k += 2) { const a = p[k] * ux + p[k + 1] * uz, b = -p[k] * uz + p[k + 1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const s = (a1 - a0) * (b1 - b0); if (best && best.s <= s) continue;
    const a = (a0 + a1) / 2, b = (b0 + b1) / 2; best = { s, x: a * ux - b * uz, z: a * uz + b * ux, ux, uz, a: (a1 - a0) / 2, b: (b1 - b0) / 2 };
  }
  if (best && best.b > best.a) { const { a, b, ux, uz } = best; Object.assign(best, { a: b, b: a, ux: -uz, uz: ux }); }
  return best;
}

/**
 * Le plan des rues, calculé ici plutôt que téléchargé : pour chaque pixel d'un carré de demi-côté demi (m), la distance
 * signée au bord de la chaussée la plus proche (128 : le bord ; 16 niveaux par mètre ; plus grand : sur la chaussée).
 */
export function planRues(routes, demi, px) {
  const d = new Uint8Array(px * px), e = px / (2 * demi), M = 7.5;
  for (const r of routes) {
    if (r.l < 3) continue; const R = r.l / 2;
    for (let k = 2; k < r.p.length; k += 2) {
      const ax = r.p[k - 2], az = r.p[k - 1], ux = r.p[k] - ax, uz = r.p[k + 1] - az, l2 = ux * ux + uz * uz || 1, m = R + M;
      const i0 = Math.max(0, Math.floor((Math.min(ax, ax + ux) - m + demi) * e)), i1 = Math.min(px - 1, Math.ceil((Math.max(ax, ax + ux) + m + demi) * e));
      const j0 = Math.max(0, Math.floor((Math.min(az, az + uz) - m + demi) * e)), j1 = Math.min(px - 1, Math.ceil((Math.max(az, az + uz) + m + demi) * e));
      for (let j = j0; j <= j1; j++) {
        const z = (j + 0.5) / e - demi - az;
        for (let i = i0; i <= i1; i++) {
          const x = (i + 0.5) / e - demi - ax; let t = (x * ux + z * uz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const qx = x - ux * t, qz = z - uz * t, v = 128 + (R - Math.sqrt(qx * qx + qz * qz)) * 16, o = j * px + i;
          if (v > d[o]) d[o] = v > 255 ? 255 : v;
        }
      }
    }
  }
  return d;
}

/**
 * Le même plan, d'après les vraies bordures d'une ville relevée (lireVille, chaussee). Rend aussi sens : là où une bordure est à
 * moins de 4 m, son angle (le même codage que sensRues), sur une grille deux fois plus large ; ailleurs, ce que dit sens0.
 */
export function planChaussee(anneaux, demi, px, sens0) {
  const M = 7.4, e = px / (2 * demi), d = new Uint8Array(px * px).fill(Math.round(M * 16)), q = px >> 1, f = q / (2 * demi), sens = Uint8Array.from(sens0), pres = new Float32Array(q * q).fill(16), dans = new Uint8Array(px * px), X = Array.from({ length: px }, () => []);
  for (const p of anneaux) for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) {
    const ax = p[j], az = p[j + 1], bx = p[k], bz = p[k + 1], ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz; if (l2 < 1e-8) continue;
    // la distance, dans une bande autour du segment
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - M + demi) * e)), i1 = Math.min(px - 1, Math.ceil((Math.max(ax, bx) + M + demi) * e)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - M + demi) * e)), j1 = Math.min(px - 1, Math.ceil((Math.max(az, bz) + M + demi) * e));
    for (let b = j0; b <= j1; b++) { const z = (b + 0.5) / e - demi - az; for (let a = i0; a <= i1; a++) { const x = (a + 0.5) / e - demi - ax; let t = (x * ux + z * uz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const gx = x - ux * t, gz = z - uz * t, v = Math.sqrt(gx * gx + gz * gz) * 16, o = b * px + a; if (v < d[o]) d[o] = v; } }
    { let a = Math.atan2(uz, ux) / Math.PI; a = Math.round((((a % 1) + 1) % 1) * 256) % 256; const u0 = Math.max(0, Math.floor((Math.min(ax, bx) - 4 + demi) * f)), u1 = Math.min(q - 1, Math.ceil((Math.max(ax, bx) + 4 + demi) * f)), v0 = Math.max(0, Math.floor((Math.min(az, bz) - 4 + demi) * f)), v1 = Math.min(q - 1, Math.ceil((Math.max(az, bz) + 4 + demi) * f)); for (let b = v0; b <= v1; b++) { const z = (b + 0.5) / f - demi - az; for (let c = u0; c <= u1; c++) { const x = (c + 0.5) / f - demi - ax; let t = (x * ux + z * uz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const g = (x - ux * t) ** 2 + (z - uz * t) ** 2, o = b * q + c; if (g < pres[o]) { pres[o] = g; sens[o] = a; } } } }
    // le côté : où chaque rang de pixels coupe la bordure
    const h0 = Math.max(0, Math.ceil((Math.min(az, bz) + demi) * e - 0.5)), h1 = Math.min(px - 1, Math.ceil((Math.max(az, bz) + demi) * e - 0.5) - 1); for (let b = h0; b <= h1; b++) X[b].push((ax + (ux * ((b + 0.5) / e - demi - az)) / uz + demi) * e - 0.5);
  }
  for (let b = 0; b < px; b++) { const l = X[b].sort((u, v) => u - v); for (let k = 0; k + 1 < l.length; k += 2) dans.fill(1, b * px + Math.max(0, Math.ceil(l[k])), b * px + Math.min(px, Math.floor(l[k + 1]) + 1)); }
  for (let o = 0; o < d.length; o++) d[o] = dans[o] ? 128 + d[o] : 128 - d[o]; return { plan: d, sens };
}

/** Le sens des rues : pour chaque pixel, l'angle (256 pas pour un demi-tour) de la rue la plus proche. Les dalles et les bordures le suivent. */
export function sensRues(routes, demi, px) {
  const d = new Uint8Array(px * px), pres = new Float32Array(px * px).fill(1e9), e = px / (2 * demi), M = 9;
  for (const r of routes) {
    if (r.l < 3) continue; const R = r.l / 2;
    for (let k = 2; k < r.p.length; k += 2) {
      const ax = r.p[k - 2], az = r.p[k - 1], ux = r.p[k] - ax, uz = r.p[k + 1] - az, l2 = ux * ux + uz * uz || 1, m = R + M; let a = Math.atan2(uz, ux) / Math.PI; a = Math.round((((a % 1) + 1) % 1) * 256) % 256;
      const i0 = Math.max(0, Math.floor((Math.min(ax, ax + ux) - m + demi) * e)), i1 = Math.min(px - 1, Math.ceil((Math.max(ax, ax + ux) + m + demi) * e));
      const j0 = Math.max(0, Math.floor((Math.min(az, az + uz) - m + demi) * e)), j1 = Math.min(px - 1, Math.ceil((Math.max(az, az + uz) + m + demi) * e));
      for (let j = j0; j <= j1; j++) {
        const z = (j + 0.5) / e - demi - az;
        for (let i = i0; i <= i1; i++) {
          const x = (i + 0.5) / e - demi - ax; let t = (x * ux + z * uz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const qx = x - ux * t, qz = z - uz * t, v = Math.sqrt(qx * qx + qz * qz) - R, o = j * px + i;
          if (v < pres[o]) { pres[o] = v; d[o] = a; }
        }
      }
    }
  }
  return d;
}
