/*
  Le ballon BOLA, celui du site (bola-site, src/scene/panels.ts et ballBake.ts), peint ici sur une toile pour le jeu.

  Douze panneaux identiques en pétale : les douze faces d'un dodécaèdre projetées sur la sphère, chaque arête devenue
  une couture en S dont l'amplitude suit le nombre d'or (demi-arête / φ²). Une face regarde +z : elle porte le logo
  BOLA à l'encre noire ; la face opposée porte le symbole. Cuir blanc cassé #F1F0EB, encre #0B0C0E, comme sur le site.

  La toile est une carte équirectangulaire faite pour THREE.SphereGeometry : au pixel (x, y), la direction est
  (−sin θ cos φ, cos θ, sin θ sin φ), φ = 2π·x/L, θ = π·y/H (c'est le sens de three ; l'inverse imprime le logo en
  miroir). Aucun relief : à la taille du ballon dans le jeu, seule la couture se lit, on la peint un peu plus large
  que sur le site (où elle fait 4 mm) pour que la rotation reste lisible de la caméra télé.
*/
const PHI = (1 + Math.sqrt(5)) / 2;
const n3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const acos = (x) => Math.acos(Math.max(-1, Math.min(1, x)));

// les 12 centres : sommets d'un icosaèdre, tournés pour qu'un panneau regarde +z (celui du logo)
const CENTRES = (() => {
  const brut = [];
  for (const a of [-1, 1]) for (const b of [-PHI, PHI]) brut.push([0, a, b], [a, b, 0], [b, 0, a]);
  const c = brut.map(n3);
  let haut = c[0];
  for (const v of c) if (v[2] > haut[2]) haut = v;
  const al = Math.hypot(haut[1], haut[0]);
  if (al < 1e-9) return c;
  const k = [haut[1] / al, -haut[0] / al, 0], th = Math.acos(haut[2]), cs = Math.cos(th), sn = Math.sin(th);
  return c.map((v) => { const kv = dot(k, v), cr = cross(k, v); return [v[0] * cs + cr[0] * sn + k[0] * kv * (1 - cs), v[1] * cs + cr[1] * sn + k[1] * kv * (1 - cs), v[2] * cs + cr[2] * sn + k[2] * kv * (1 - cs)]; });
})();
// demi-arête : du milieu d'une arête au sommet où trois panneaux se rejoignent ; l'amplitude du S = demi-arête / φ²
const DEMI = (() => {
  const c = CENTRES; let pres = Infinity;
  for (let j = 1; j < c.length; j++) pres = Math.min(pres, acos(dot(c[0], c[j])));
  const vo = c.filter((v, j) => j > 0 && Math.abs(acos(dot(c[0], v)) - pres) < 1e-6);
  const b = vo[0], t = vo.find((v) => v !== b && Math.abs(acos(dot(b, v)) - pres) < 1e-6);
  return acos(dot(n3([c[0][0] + b[0] + t[0], c[0][1] + b[1] + t[1], c[0][2] + b[2] + t[2]]), n3([c[0][0] + b[0], c[0][1] + b[1], c[0][2] + b[2]])));
})();
const COURBE = DEMI / (PHI * PHI);

const PTS = 48, courbes = new Map();
function courbe(x, y) {
  let c = courbes.get(x * 64 + y);
  if (c) return c;
  const X = CENTRES[x], Y = CENTRES[y];
  const m = n3([X[0] + Y[0], X[1] + Y[1], X[2] + Y[2]]), e = n3(cross(X, Y)), u = n3([X[0] - Y[0], X[1] - Y[1], X[2] - Y[2]]);
  c = new Float64Array((PTS + 1) * 3);
  for (let k = 0; k <= PTS; k++) {
    const s = -1 + (2 * k) / PTS, a = s * DEMI, t = Math.tan((COURBE * Math.sin(Math.PI * s)) / 2), ca = Math.cos(a), sa = Math.sin(a);
    c.set(n3([m[0] * ca + e[0] * sa + u[0] * t, m[1] * ca + e[1] * sa + u[1] * t, m[2] * ca + e[2] * sa + u[2] * t]), k * 3);
  }
  courbes.set(x * 64 + y, c); courbes.set(y * 64 + x, c);
  return c;
}
/** La distance (corde) du point p à la couture en S entre les panneaux x et y. */
function distCouture(p, x, y) {
  const c = courbe(x, y);
  let pr = 0, prD = Infinity, best = Infinity;
  for (let k = 0; k <= PTS; k += 4) { const d = (p[0] - c[k * 3]) ** 2 + (p[1] - c[k * 3 + 1]) ** 2 + (p[2] - c[k * 3 + 2]) ** 2; if (d < prD) { prD = d; pr = k; } }
  for (let k = Math.max(0, pr - 5); k < Math.min(PTS, pr + 5); k++) {
    const ax = c[k * 3], ay = c[k * 3 + 1], az = c[k * 3 + 2], bx = c[k * 3 + 3] - ax, by = c[k * 3 + 4] - ay, bz = c[k * 3 + 5] - az;
    const px = p[0] - ax, py = p[1] - ay, pz = p[2] - az, h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
    const d = (px - bx * h) ** 2 + (py - by * h) ** 2 + (pz - bz * h) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** L'alpha d'une image (logo, symbole) dans un tableau, pour l'échantillonner pixel par pixel. */
function masque(im, largeur) {
  if (!im) return null;
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
  if (!w || !h) return null;
  const c = document.createElement('canvas');
  c.width = largeur; c.height = Math.max(1, Math.round((largeur * h) / w));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
  return { a, w: c.width, h: c.height, aspect: w / h };
}
/** Le décalque du site : projection gnomonique autour de la direction c (droite t, haut b), largeur en tangente. */
function encre(p, c, t, b, m, largeur) {
  if (!m) return 0;
  const f = dot(p, c);
  if (f < 0.3) return 0;
  const u = dot(p, t) / f / largeur + 0.5, v = dot(p, b) / f / (largeur / m.aspect) + 0.5;
  if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
  // (bilinéaire : le logo reste net sans crénelage sur la toile)
  const fx = u * (m.w - 1), fy = (1 - v) * (m.h - 1), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(m.w - 1, x0 + 1), y1 = Math.min(m.h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
  const A = m.a;
  return ((A[y0 * m.w + x0] * (1 - tx) + A[y0 * m.w + x1] * tx) * (1 - ty) + (A[y1 * m.w + x0] * (1 - tx) + A[y1 * m.w + x1] * tx) * ty) / 255;
}

/**
 * La toile du ballon BOLA. `largeur` : 1024 (fin) ou 512 ; `logos` : { bola, symbole } (images ou toiles d'une seule
 * couleur, on ne lit que leur alpha) ; sans logos, le ballon garde ses douze pétales.
 */
export function toileBallonBola(largeur = 1024, logos = null) {
  const W = largeur, H = W / 2;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H), D = img.data;
  const mLogo = masque(logos?.bola, 512), mSym = masque(logos?.symbole, 256);
  const C = CENTRES.reduce((m, v) => (v[2] > m[2] ? v : m)), T = n3(cross([0, 1, 0], C)), B = n3(cross(C, T));
  const Cn = [-C[0], -C[1], -C[2]], Tn = [-T[0], -T[1], -T[2]];
  const lLogo = Math.tan((29 * Math.PI) / 180) * 2, lSym = Math.tan((13 * Math.PI) / 180) * 2;
  const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // la couture : un sillon sombre de ~6 mm au cœur, fondu sur ~12 mm (en rayons : 0,11 m)
  const s1 = W >= 1024 ? 0.026 : 0.034, s2 = W >= 1024 ? 0.06 : 0.075;
  const cuir = [241, 240, 235], noir = [11, 12, 14], sillon = [58, 58, 60];
  const p = [0, 0, 0];
  for (let y = 0; y < H; y++) {
    const th = ((y + 0.5) / H) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
    for (let x = 0; x < W; x++) {
      const ph = ((x + 0.5) / W) * Math.PI * 2;
      p[0] = -st * Math.cos(ph); p[1] = ct; p[2] = st * Math.sin(ph);
      // les trois panneaux les plus proches
      let a = 0, b = 1, d3 = 2, da = Infinity, db = Infinity, dc = Infinity;
      for (let k = 0; k < 12; k++) {
        const d = acos(dot(p, CENTRES[k]));
        if (d < da) { dc = db; d3 = b; db = da; b = a; da = d; a = k; } else if (d < db) { dc = db; d3 = b; db = d; b = k; } else if (d < dc) { dc = d; d3 = k; }
      }
      // loin de toute arête (le S ne s'en écarte jamais de plus de son amplitude), pas de couture à mesurer
      let couture = 0;
      if (db - da < 2 * (COURBE + s2)) {
        let d = distCouture(p, a, b);
        if (dc - da < 2 * (COURBE + s2)) d = Math.min(d, distCouture(p, a, d3), distCouture(p, b, d3));
        couture = 1 - lisse(s1, s2, d);
      }
      const e = Math.max(encre(p, C, T, B, mLogo, lLogo), encre(p, Cn, Tn, B, mSym, lSym));
      const o = (y * W + x) * 4;
      for (let i = 0; i < 3; i++) {
        let v = cuir[i] + (noir[i] - cuir[i]) * e;
        v += (sillon[i] - v) * couture * 0.92;
        D[o + i] = Math.round(v);
      }
      D[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}
