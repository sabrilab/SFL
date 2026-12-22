// Les villes du mode histoire, côté données (22/12/2026) : lire un fichier <ville>.bin (tools/bola27/aventure/donnees.py),
// passer d'une longitude / latitude aux mètres du jeu, savoir si l'on est dans un bâtiment et glisser le long de ses murs.
// Pur, sans three ni DOM : le banc (tools/bola27/aventure/banc.ts) le lit tel quel.
//
// Le repère du monde : x vers l'est, z vers le sud, y vers le haut, en mètres ; l'origine est le centre de REGIONS. Chaque
// ville a son centre (VILLES) ; ses bâtiments sont écrits dans son propre repère, parallèle à celui du monde.

// Trois mondes : le Nord (la métropole et ses trois villes), Rio et Tokyo (une ville chacun ; tools/bola27/aventure/voyage.py).
export const REGIONS = { nord: { lat: 50.63, lon: 3.13, demi: 18000, photo: 'metropole.webp' }, rio: { lat: -22.9712, lon: -43.1836, demi: 18000, photo: 'rio-loin.webp', mer: true }, tokyo: { lat: 35.6596, lon: 139.7008, demi: 18000, photo: 'tokyo-loin.webp' } };
export const VILLES = {
  roubaix: { monde: 'nord', nom: 'Roubaix', lat: 50.6895, lon: 3.18, demi: 1550 },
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
export const SURFACE = { EAU: 0, GRAND_TERRAIN: 1, PETIT_TERRAIN: 2, PISTE: 3, PROMENADE: 4, PASSAGE: 5 };

/** Lit un fichier de ville : { bats, arbres, routes, surfaces }, tout en mètres. */
export function lireVille(tampon) {
  const v = new DataView(tampon); let o = 0;
  const u8 = () => v.getUint8(o++), u16 = () => { o += 2; return v.getUint16(o - 2, true); }, u32 = () => { o += 4; return v.getUint32(o - 4, true); }, dm = () => { o += 2; return v.getInt16(o - 2, true) / 10; };
  if (u32() !== 0x314c4f42) throw new Error('fichier de ville inconnu');
  const points = (n) => { const p = new Float32Array(n * 2); for (let k = 0; k < n * 2; k++) p[k] = dm(); return p; };
  const bats = Array.from({ length: u32() }, () => { const n = u8(), genre = u8(), mur = u8(), alea = u8() / 255, h = u16() / 10, faite = u16() / 10, mitoyen = u32(); return { genre, mur, alea, h, faite, mitoyen, p: points(n) }; });
  const arbres = Array.from({ length: u32() }, () => ({ x: dm(), z: dm(), t: u8() / 10, genre: u8() }));
  const routes = Array.from({ length: u32() }, () => { const n = u8(), rang = u8(), l = u8() / 10, sens = u8(); return { rang, l, sens, p: points(n) }; });
  const surfaces = Array.from({ length: u32() }, () => { const n = u8(), genre = u8(); return { genre, p: points(n) }; });
  return { bats, arbres, routes, surfaces };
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
/** La grille des bâtiments : { hauteur(x, z), glisser(pos, rayon, y), garer(autos), planter(troncs, r, h), eau(x, z) }. surfaces : celles de la ville, pour son eau. */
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
  const ronds = new Map(), RONDE = 6, autour = (x, z) => ronds.get(cle(Math.floor(x / RONDE), Math.floor(z / RONDE)));
  return {
    /** La hauteur du toit au-dessus de (x, z), 0 dans la rue. */
    hauteur(x, z) { let h = 0; for (const i of ici(x, z)) { const b = murs[i]; if (b.h > h && dedans(x, z, b.p)) h = b.h; } return h; },
    /** Les voitures garées ({ x, z, r }, 4 m sur 1,84) : on les contourne, la balle y rebondit. */
    garer(autos) { for (const a of autos) { const c = Math.cos(a.r), s = Math.sin(a.r), p = Float32Array.from([[-2, -0.92], [2, -0.92], [2, 0.92], [-2, 0.92]].flatMap(([u, v]) => [a.x + u * c + v * s, a.z - u * s + v * c])); ranger({ p }, murs.push({ genre: null, h: 1.42, p }) - 1); } },
    /** Les troncs et les réverbères ({ x, z }), ronds, de rayon r et de hauteur h : on les contourne aussi. */
    planter(troncs, r, h) { for (const q of troncs) { const rond = { x: q.x, z: q.z, r, h }; for (let a = Math.floor((q.x - 1) / RONDE); a <= Math.floor((q.x + 1) / RONDE); a++) for (let c = Math.floor((q.z - 1) / RONDE); c <= Math.floor((q.z + 1) / RONDE); c++) { const k = cle(a, c), l = ronds.get(k); if (l) l.push(rond); else ronds.set(k, [rond]); } } },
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
