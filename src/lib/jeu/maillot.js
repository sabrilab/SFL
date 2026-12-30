// Le vrai maillot de la ligue sur les joueurs de Bola 27 (17/12, Sabri : « on a aussi travaillé sur des maillots ; fais
// en sorte que ces maillots soient exactement ceux qu'on retrouve dans le jeu »).
//
// La référence : la planche « K-maillots » (maillot noir, maillot blanc, portés), les photos Bola Plus (trio, gros plan
// du blanc) et la story « Signatures » (le dos de KRATOS 6) :
//   - un maillot à manches courtes, col en V : liseré blanc sur le noir, noir sur le blanc ; au dos, le col rond bordé ;
//   - de larges rayures verticales ton sur ton sur le torse ;
//   - au bout de chaque manche, deux bandes (blanches sur le noir, noires sur le blanc) ;
//   - sur la poitrine, l'écusson SFL (blanc, cerclé, lettres noires) côté droit du joueur, le logo BOLA côté gauche ;
//   - au dos, le numéro, gris clair sur le noir, noir sur le blanc ; (22/12) au-dessus, le nom du joueur en capitales, comme
//     sur le vrai maillot (KRATOS 6), quand le match a de vrais joueurs (equipes.js) ;
//   - le short noir pour les deux équipes (personnage.js, TEINTE).
//
// Le footballeur de Sabri (Mixamo Ch38) a un maillot à manches longues dont la texture est un atlas partagé avec le corps.
// On ne touche pas à son maillage : on peint pour lui une texture neuve, à partir des positions 3D de ses sommets au
// repos (la pose en T) et non de ses UV, donc sans dépendre de la façon dont l'atlas est découpé. Chaque triangle du
// maillot est rastérisé dans l'espace UV ; pour chaque pixel, la position 3D interpolée dit ce qui s'y trouve (rayure,
// col, bande de manche, écusson). Ce qui est peau (le V du col, et les avant-bras : le maillot devient à manches
// courtes) est marqué alpha 0, et le shader du maillot y met la teinte de peau du joueur.
//
// Une texture par équipe (1024², partagée par les cinq joueurs) ; le numéro est posé par le shader, depuis une petite
// toile par numéro, à travers la correspondance (ajustée aux moindres carrés) entre le plan du dos et les UV.
import * as THREE from 'three';

const T = 1024; // côté de la texture du maillot

// Les couleurs (sRGB) de chaque tenue. fond / rayure : les deux tons du torse ; lisere : col et bandes ; num : le numéro.
export const KITS = {
  noirs: { fond: [16, 16, 18], rayure: [23, 23, 25], lisere: [238, 238, 236], num: '#d6d6d4', bola: '#f2f2f0' },
  // (29/12, l'image de Bola, « rappel de l'objectif visuel ») les blancs jouent en chaussures blanches : `semelle` la tige, `crampon` les lacets et le bord
  blancs: { fond: [242, 242, 240], rayure: [228, 228, 226], lisere: [18, 18, 20], num: '#141416', bola: '#111113', semelle: [226, 226, 222], crampon: [244, 244, 241] },
};
export const MAILLOTS = Object.keys(KITS);
/** (22/12, le mode histoire) d'autres couleurs sur la même coupe (aventure/tenues.js) ; `logo` : le logo BOLA clair (noirs) ou foncé (blancs). */
export const ajouterKits = (k) => { Object.assign(KITS, k); };

// Les mesures (m, dans le repère du footballeur au repos : y vers le haut, il regarde +z, sa gauche vers +x)
export const M = {
  manche: 0.37, // |x| du bout de la manche courte (au-delà : l'avant-bras, nu)
  bandes: [[0, 0.011, 'fond'], [0.011, 0.023, 'lisere'], [0.023, 0.032, 'fond'], [0.032, 0.044, 'lisere']], // depuis le bout
  rayure: 0.042, // largeur d'une rayure du torse
  epaule: 0.19, // |x| où commence la manche
  vPointe: 1.418, vBord: [0.076, 1.53], vLisere: 0.017, // le col en V : pointe, haut du V, largeur du liseré
  colDos: 0.02, // le liseré du col rond, au dos
  poitrine: 1.372, // hauteur des logos
  ourlet: 0.930, // la couture de l'ourlet du bas (30/12 : le maillot descend de 2 cm, il retombe sur le haut du short ; 4 cm faisaient « tunique » au jury ; tools/bola27/modele/reel/long.py)
  sfl: { x: -0.09, l: 0.08 }, bola: { x: 0.09, l: 0.095 }, // côté droit du joueur (−x) : SFL ; gauche (+x) : BOLA
  numero: { y: 1.23, h: 0.2 }, // le numéro au dos, seul (centre, hauteur)
  plaque: { y: 1.272, l: 0.29, h: 0.348, nom: 1.374, hNom: 0.052, num: 1.2125, hNum: 0.220 }, // le nom et le numéro : la plaque (centre, largeur, hauteur), puis le centre et la hauteur des lettres. (30/12, jury 65) le nom sous la ligne des épaules : plus haut, il montait vers le col et ses lettres se couchaient
};

let logosP = null;
async function svgToile(url, couleur, hauteur) {
  const txt = await (await fetch(url)).text();
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt); await img.decode();
  const c = document.createElement('canvas'); c.height = hauteur; c.width = Math.round((hauteur * img.naturalWidth) / img.naturalHeight);
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = couleur; g.fillRect(0, 0, c.width, c.height);
  return c;
}
/** L'écusson SFL du maillot : une pastille blanche aux coins ronds, cerclée de noir, le sigle en noir. */
function ecussonSfl(sigle) {
  const h = 96, l = 218, c = document.createElement('canvas'); c.width = l; c.height = h;
  const g = c.getContext('2d'), r = 24, e = 5;
  const rond = (x, y, w, hh, rr) => { g.beginPath(); g.roundRect(x, y, w, hh, rr); };
  g.fillStyle = '#101012'; rond(0, 0, l, h, r); g.fill();
  g.fillStyle = '#f4f4f2'; rond(e, e, l - 2 * e, h - 2 * e, r - e); g.fill();
  g.fillStyle = '#101012'; rond(e + 5, e + 5, l - 2 * e - 10, h - 2 * e - 10, r - e - 3); g.fill();
  g.fillStyle = '#f4f4f2'; rond(e + 9, e + 9, l - 2 * e - 18, h - 2 * e - 18, r - e - 6); g.fill();
  const sh = h * 0.58, sw = (sh * sigle.width) / sigle.height;
  g.drawImage(sigle, (l - sw) / 2, (h - sh) / 2, sw, sh);
  return c;
}
export function chargerLogos(base = '/jeu/plateau/') {
  logosP ??= (async () => {
    const [sigle, bolaBlanc, bolaNoir] = await Promise.all([
      svgToile(base + 'sfl.svg', '#101012', 160), svgToile(base + 'logo-blanc.svg', KITS.noirs.bola, 160), svgToile(base + 'logo-blanc.svg', KITS.blancs.bola, 160),
    ]);
    const lire = (c) => ({ l: c.width, h: c.height, d: c.getContext('2d').getImageData(0, 0, c.width, c.height).data });
    const sfl = ecussonSfl(sigle);
    return { sfl: lire(sfl), bola: { noirs: lire(bolaBlanc), blancs: lire(bolaNoir) } };
  })();
  logosP.catch(() => { logosP = null; });
  return logosP;
}

// ── la rastérisation : pour chaque pixel du maillot dans l'espace UV, sa position 3D au repos ──
const rasters = new WeakMap();
function rasteriser(geo) {
  if (rasters.has(geo)) return rasters.get(geo);
  const pos = geo.attributes.position, uv = geo.attributes.uv, idx = geo.index;
  const n = idx ? idx.count : pos.count;
  const P = new Float32Array(T * T * 3), plein = new Uint8Array(T * T), front = new Int8Array(T * T);
  const vi = (k) => (idx ? idx.getX(k) : k);
  for (let t = 0; t < n; t += 3) {
    const a = vi(t), b = vi(t + 1), c = vi(t + 2);
    const ax = uv.getX(a) * T, ay = uv.getY(a) * T, bx = uv.getX(b) * T, by = uv.getY(b) * T, cx = uv.getX(c) * T, cy = uv.getY(c) * T;
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)), x1 = Math.min(T - 1, Math.ceil(Math.max(ax, bx, cx) + 1));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 1)), y1 = Math.min(T - 1, Math.ceil(Math.max(ay, by, cy) + 1));
    const fz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3 > 0 ? 1 : -1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, l3 = 1 - l1 - l2;
      // un peu au-delà des bords (−0,02) : pas de pixel oublié entre deux triangles voisins
      if (l1 < -0.02 || l2 < -0.02 || l3 < -0.02) continue;
      const i = y * T + x;
      if (plein[i] === 2 && Math.min(l1, l2, l3) < 0) continue;
      plein[i] = Math.min(l1, l2, l3) >= 0 ? 2 : 1;
      for (let k = 0; k < 3; k++) P[i * 3 + k] = l1 * pos.getComponent(a, k) + l2 * pos.getComponent(b, k) + l3 * pos.getComponent(c, k);
      front[i] = fz;
    }
  }
  // le col : sur le footballeur Ch38, l'intérieur du col est une petite bande à part dans l'atlas (en bas à gauche,
  // u < 0,1, v > 0,93), qui ferme l'encolure ; on la reconnaît à cela et à sa hauteur. (22/12) L'encolure elle-même est le bord
  // que cette bande partage avec le maillot : le liseré suit ce tracé, segment par segment (avant, il était à moins de deux
  // centimètres d'un sommet : une suite de ronds, l'air d'un papier déchiré).
  const cle = (k) => [0, 1, 2].map((c) => Math.round(pos.getComponent(k, c) * 5000)).join(), dehors = new Set(), aretes = new Map();
  for (let t = 0; t < n; t += 3) {
    const v = [vi(t), vi(t + 1), vi(t + 2)];
    const uc = (uv.getX(v[0]) + uv.getX(v[1]) + uv.getX(v[2])) / 3, vc = (uv.getY(v[0]) + uv.getY(v[1]) + uv.getY(v[2])) / 3;
    const yc = (pos.getY(v[0]) + pos.getY(v[1]) + pos.getY(v[2])) / 3;
    if (yc < 1.4) continue;
    if (!(uc < 0.1 && vc > 0.93 && yc > 1.44)) { for (const k of v) dehors.add(cle(k)); continue; }
    for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3], q = [cle(a), cle(b)].sort().join('|'); aretes.set(q, aretes.has(q) ? null : [a, b]); }
  }
  const cou = [];
  for (const q of aretes.values()) if (q && q.every((k) => dehors.has(cle(k)))) for (const k of q) cou.push(pos.getX(k), pos.getY(k), pos.getZ(k));
  // le plan du dos → UV (moindres carrés, sur les sommets du dos autour du numéro), pour poser le numéro au shader
  const A = [], Bu = [], Bv = [];
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
    if (z < -0.03 && Math.abs(x) < 0.12 && Math.abs(y - M.numero.y) < 0.13) { A.push([x, y, 1]); Bu.push(uv.getX(k)); Bv.push(uv.getY(k)); }
  }
  const r = { P, plein, front, cou: new Float32Array(cou), dos: A.length > 6 ? ajuster(A, Bu, Bv) : null };
  rasters.set(geo, r);
  return r;
}
/** uv = [a b c ; d e f] · (x, y, 1) aux moindres carrés ; rend la matrice inverse (uv → x, y) */
function ajuster(A, Bu, Bv) {
  const N = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], ru = [0, 0, 0], rv = [0, 0, 0];
  A.forEach((a, k) => { for (let i = 0; i < 3; i++) { ru[i] += a[i] * Bu[k]; rv[i] += a[i] * Bv[k]; for (let j = 0; j < 3; j++) N[i][j] += a[i] * a[j]; } });
  const m = new THREE.Matrix3().set(...N[0], ...N[1], ...N[2]).invert();
  const sol = (r) => new THREE.Vector3(...r).applyMatrix3(m);
  const u = sol(ru), v = sol(rv);
  // (x, y, 1) → (u, v, 1)
  const fwd = new THREE.Matrix3().set(u.x, u.y, u.z, v.x, v.y, v.z, 0, 0, 1);
  return fwd.clone().invert();
}

// ── la peinture d'une tenue ──
const textures = new Map();
function peindre(geo, kit, logos) {
  const { P, front, cou } = rasteriser(geo);
  const plein = rasteriser(geo).plein.slice(); // (copie : la dilatation des bords ne touche pas au cache)
  const K = KITS[kit];
  const data = new Uint8Array(T * T * 4);
  const bola = logos.bola[K.logo ?? kit], sfl = logos.sfl;
  const echantillon = (L, u, v) => { // u, v dans [0, 1] → rgba (bilinéaire simple : le plus proche suffit à 1024)
    const x = Math.min(L.l - 1, Math.max(0, Math.round(u * (L.l - 1)))), y = Math.min(L.h - 1, Math.max(0, Math.round(v * (L.h - 1))));
    const o = (y * L.l + x) * 4; return [L.d[o], L.d[o + 1], L.d[o + 2], L.d[o + 3] / 255];
  };
  const logo = (L, cx, larg, x, y) => {
    const haut = (larg * L.h) / L.l, u = (x - (cx - larg / 2)) / larg, v = ((M.poitrine + haut / 2) - y) / haut;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? echantillon(L, u, v) : null;
  };
  const u0 = (i) => ((i % T) + 0.5) / T, v0 = (i) => (Math.floor(i / T) + 0.5) / T;
  const [vx, vy] = M.vBord, pente = (vy - M.vPointe) / vx, norme = Math.hypot(1, pente);
  // un bord adouci sur deux millimètres (un pixel de la toile) : 0 d'un côté, 1 de l'autre
  const bord = (d) => { const t = Math.min(1, Math.max(0, d / 0.0024 + 0.5)); return t * t * (3 - 2 * t); }, vers = (a, b, k) => [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * k);
  /** La distance au tracé de l'encolure. */
  const auCou = (x, y, z) => { let m = 1; for (let k = 0; k < cou.length; k += 6) { const ex = cou[k + 3] - cou[k], ey = cou[k + 4] - cou[k + 1], ez = cou[k + 5] - cou[k + 2], dx = x - cou[k], dy = y - cou[k + 1], dz = z - cou[k + 2], t = Math.min(1, Math.max(0, (dx * ex + dy * ey + dz * ez) / (ex * ex + ey * ey + ez * ez || 1))), d = (dx - ex * t) ** 2 + (dy - ey * t) ** 2 + (dz - ez * t) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
  for (let i = 0; i < T * T; i++) {
    if (!plein[i]) continue;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ax = Math.abs(x), o = i * 4;
    let c = null, peau = 0; // (peau : de 0, le tissu, à 1, la peau du joueur)
    if (ax > M.epaule) {
      // la manche : courte ; au bout, les deux bandes
      const d = M.manche - ax; c = K.fond;
      for (const [d0, d1, t] of M.bandes) c = vers(c, K[t], bord(d - d0) * bord(d1 - d));
      peau = bord(-d);
    } else {
      // le torse : les rayures ton sur ton (centrées sur le milieu du torse)
      c = K[Math.floor(x / M.rayure + 0.5) & 1 ? 'rayure' : 'fond'];
      const anneau = u0(i) < 0.1 && v0(i) > 0.93 && y > 1.44; // l'intérieur du col
      if (anneau) { c = K.lisere; if (z > 0 && ax < vx) peau = 1; }
      else {
        if (front[i] > 0) {
          const L = logo(sfl, M.sfl.x, M.sfl.l, x, y) ?? logo(bola, M.bola.x, M.bola.l, x, y);
          if (L && L[3] > 0) c = vers(c, L, L[3]);
        }
        // le col rond, au dos et sur les côtés du cou : le liseré suit l'encolure
        if (y > 1.4 && ax < 0.17) c = vers(c, K.lisere, bord(M.colDos - auCou(x, y, z)));
        if (front[i] > 0 && ax < vx + 0.02) {
          // le col en V : au-dessus de la ligne intérieure, la peau ; puis le liseré
          const dV = (y - (M.vPointe + pente * ax)) / norme;
          c = vers(c, K.lisere, bord(dV)); peau = bord(dV - M.vLisere);
        }
      }
    }
    data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255 * (1 - peau);
  }
  // les bords des îles d'UV : quelques pixels de plus, recopiés du voisin, pour le filtrage et les mipmaps
  for (let passe = 0; passe < 6; passe++) {
    const vu = new Uint8Array(T * T);
    for (let i = 0; i < T * T; i++) if (plein[i]) vu[i] = 1;
    for (let y = 1; y < T - 1; y++) for (let x = 1; x < T - 1; x++) {
      const i = y * T + x; if (vu[i]) continue;
      for (const j of [i - 1, i + 1, i - T, i + T]) if (vu[j]) { data.copyWithin(i * 4, j * 4, j * 4 + 4); plein[i] = 1; break; }
    }
  }
  // (22/12) le vide entre les îles prend la couleur du tissu : de loin, la carte réduite y mélangeait du transparent, donc de
  // la peau, et les maillots blancs viraient au crème, les noirs au brun
  for (let i = 0; i < T * T; i++) if (!plein[i]) { const o = i * 4; data[o] = K.fond[0]; data[o + 1] = K.fond[1]; data[o + 2] = K.fond[2]; data[o + 3] = 255; }
  const tex = new THREE.DataTexture(data, T, T, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; // les UV du glTF : v vers le bas, comme la texture d'origine
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// ── le numéro (une petite toile par numéro et par tenue) ──
let policeP = null;
function chargerPolice() {
  policeP ??= (async () => { const f = new FontFace('BolaAnton', 'url(/jeu/plateau/anton-latin.woff2)'); await f.load(); document.fonts.add(f); return 'BolaAnton'; })().catch(() => 'Impact, system-ui, sans-serif');
  return policeP;
}
const numeros = new Map();
/** La toile du dos : le numéro seul, ou le nom au-dessus du numéro (la plaque de M.plaque). */
function toileNumero(n, police, nom = null) {
  const cle = `${nom ?? ''}|${n}`;
  if (!numeros.has(cle)) {
    const c = document.createElement('canvas'), Q = M.plaque, px = 320 / Q.l;
    c.width = nom ? 320 : 256; c.height = nom ? Math.round(Q.h * px) : 256;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    // (une ligne de texte posée par la hauteur de ses capitales : centre y, hauteur h, en mètres ; serrée si elle est trop large)
    const poser = (texte, y, h, large) => {
      g.font = `100px ${police}`;
      const b = g.measureText('H0'), cap = b.actualBoundingBoxAscent || 86, taille = (100 * h * px) / cap;
      g.font = `${taille}px ${police}`;
      const w = g.measureText(texte).width, k = Math.min(1, (large * px) / w);
      g.save(); g.translate(c.width / 2, (Q.y + Q.h / 2 - y + h / 2) * px); g.scale(k, 1); g.fillText(texte, 0, 0); g.restore();
    };
    if (nom) { if ('letterSpacing' in g) g.letterSpacing = '2px'; poser(nom.toLocaleUpperCase('fr'), Q.nom, Q.hNom, Q.l * 0.88); if ('letterSpacing' in g) g.letterSpacing = '0px'; poser(String(n), Q.num, Q.hNum, Q.l * 0.96); }
    else { g.textBaseline = 'middle'; g.font = `230px ${police}`; g.fillText(String(n), 128, 136); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.flipY = false;
    numeros.set(cle, t);
  }
  return numeros.get(cle);
}

/**
 * Le maillot d'un joueur : un clone de la matière du maillot (base), avec la texture de sa tenue, sa peau (le V et les
 * avant-bras), son numéro au dos, et son nom si on le donne. Rend null si la tenue n'est pas un maillot de la ligue
 * (spectateurs, arbitre).
 */
export async function maillotPour(o, base, { tenue, peau = null, numero = null, nom = null }) {
  if (!KITS[tenue]) return null;
  const [logos, police] = await Promise.all([chargerLogos(), chargerPolice()]);
  const r = rasteriser(o.geometry);
  if (!textures.has(tenue)) textures.set(tenue, peindre(o.geometry, tenue, logos));
  // (three oublie, en copiant une matière, sa marque LAMPES_JEU et l'appel qui pose les lampes, rendu/lumiere.js : sans eux, le
  // maillot seul gardait les vieilles lumières chaudes de la salle, et le blanc y virait au crème)
  const m = base.clone(); m.defines = { ...base.defines }; m.onBeforeRender = base.onBeforeRender;
  m.map = textures.get(tenue); m.color.set(0xffffff); m.transparent = false; m.alphaTest = 0;
  const U = {
    uPeau: { value: new THREE.Color(peau ?? '#b98a6a') },
    uNum: { value: numero != null ? toileNumero(numero, police, nom) : null },
    uNumOn: { value: numero != null && r.dos ? 1 : 0 },
    uNumC: { value: new THREE.Color(KITS[tenue].num) },
    uDos: { value: r.dos ?? new THREE.Matrix3() },
    uNumY: { value: nom ? new THREE.Vector3(M.plaque.y, M.plaque.l, M.plaque.h) : new THREE.Vector3(M.numero.y, M.numero.h, M.numero.h) }, // centre, largeur, hauteur
  };
  const avant = base.onBeforeCompile;
  m.onBeforeCompile = (s, rr) => {
    avant?.call(m, s, rr);
    Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
        uniform vec3 uPeau, uNumC; uniform sampler2D uNum; uniform float uNumOn; uniform mat3 uDos; uniform vec3 uNumY;`)
      .replace('#include <map_fragment>', `
        vec4 texelColor = texture2D( map, vMapUv );
        // alpha 0 : la peau du joueur (le V du col, les avant-bras)
        partPeau = 1.0 - smoothstep( 0.35, 0.65, texelColor.a ); // (rendu/lumiere.js éclaire cette part comme de la peau)
        vec3 cM = mix( texelColor.rgb, uPeau, partPeau );
        if ( uNumOn > 0.5 ) {
          vec3 q = uDos * vec3( vMapUv, 1.0 ); // (x, y) du dos, en mètres
          vec2 n = vec2( 0.5 - q.x / uNumY.y, 0.5 - ( q.y - uNumY.x ) / uNumY.z );
          if ( n.x > 0.0 && n.x < 1.0 && n.y > 0.0 && n.y < 1.0 ) cM = mix( cM, uNumC, texture2D( uNum, n ).a );
        }
        // l'envers du tissu (le maillot est à double face) : vu par l'encolure, derrière la nuque, c'est le cou qu'on
        // croit voir, pas l'envers du V ; la peau, dans l'ombre
        // (23/12, le nouveau modèle : le vrai cou est là, l'envers est du tissu)
        #ifdef ENVERS_TISSU
        if ( ! gl_FrontFacing ) cM = texelColor.rgb * 0.45;
        #else
        if ( ! gl_FrontFacing ) cM = uPeau * 0.55;
        #endif
        diffuseColor.rgb *= cM;`)
      // (22/12) la peau du V n'a pas les coutures du tissu : le vieux col rond du modèle s'y voyait comme un collier
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * ( 1.0 - partPeau );'));
  };
  const cle = base.customProgramCacheKey?.() ?? '';
  m.customProgramCacheKey = () => cle + '|bola-maillot-v6';
  m.needsUpdate = true;
  return m;
}

/** La toile du nom et du numéro d'un joueur, et sa place dans le dos (centre, largeur, hauteur) : pour la couture (couture.js). */
export async function plaqueDos(numero, nom) {
  if (numero == null) return null;
  const Q = nom ? M.plaque : { y: M.numero.y, l: M.numero.h, h: M.numero.h };
  return { n: numero, toile: toileNumero(numero, await chargerPolice(), nom), place: new THREE.Vector3(Q.y, Q.l, Q.h) };
}
