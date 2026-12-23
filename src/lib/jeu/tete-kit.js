/*
  Les têtes du kit « Universal Base Characters » de Quaternius (CC0), choisi par Sabri le 15/12 « pour la tête
  seulement » : nos corps et nos tenues restent. Les pièces (tête et bout de cou, yeux, sourcils, trois coupes, une
  barbe) sont extraites du kit par tools/bola27/tetes-kit.py dans public/jeu/tetes/ (kit.json, kit.bin, quatre
  textures) ; ici on les charge une fois (chargerKit), puis chaque joueur reçoit sa tête (creerTeteKit), réglée par la
  même apparence que la tête « pâte à modeler » (tete-pate.js, SCHEMA_APPARENCE) :

    peau            la texture du kit, ramenée à la teinte voulue (couleur du matériau = teinte / teinte moyenne du kit)
    yeux            l'iris de la texture repeint à la couleur voulue
    cheveux         rase → rien (le crâne peint du kit) ; court, degrade → Hair_Buzzed ; meche, boucle, afro →
                    Hair_SimpleParted ; long, locks → Hair_Long ; afro → Hair_Buzzed (le chignon double du kit, Hair_Buns,
                    est extrait mais pas utilisé). La version gratuite du kit n'a que ces coupes (les vingt
                    coupes sont dans la version Source, payante).
    barbe           la barbe du kit : pleine, courte (plus claire), bouc (le menton et la moustache seulement)
    forme, joues, machoire, menton   une déformation douce du bas du visage (sous les yeux), appliquée aussi à la barbe

  Même convention que creerTetePate : un objet haut de 2 du menton au sommet du crâne, le visage vers +z, l'origine à la
  base du crâne (l'os de la tête) ; l'appelant le met à l'échelle. Trois ou quatre appels de dessin par joueur.
*/
import * as THREE from 'three';
import { normaliserApparence, PEAUX, TEINTES_CHEVEUX, YEUX } from './tete-pate.js';

let KIT = null, attente = null;
const lin = (hex) => new THREE.Color(hex); // (three convertit le sRGB en linéaire)

/** Charge le kit une fois. Renvoie null s'il manque (le jeu garde alors les têtes « pâte à modeler »). */
export function chargerKit(base = '/jeu/tetes/') {
  if (KIT) return Promise.resolve(KIT);
  attente ??= (async () => {
    try {
      const [meta, bin] = await Promise.all([fetch(base + 'kit.json').then((r) => { if (!r.ok) throw new Error('kit.json'); return r.json(); }), fetch(base + 'kit.bin').then((r) => { if (!r.ok) throw new Error('kit.bin'); return r.arrayBuffer(); })]);
      const image = (nom) => new Promise((ok, non) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => non(new Error(nom)); im.src = base + nom + '.webp'; });
      const [peau, oeil, cheveux1, cheveux2] = await Promise.all(['peau', 'oeil', 'cheveux1', 'cheveux2'].map(image));
      const tex = (im) => { const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
      const pieces = {};
      for (const [nom, d] of Object.entries(meta.pieces)) {
        pieces[nom] = { tex: d.tex, p: new Float32Array(bin, d.p, d.n * 3), nm: new Float32Array(bin, d.nm, d.n * 3), uv: new Float32Array(bin, d.uv, d.n * 2), ix: new Uint16Array(bin, d.ix, d.i), boite: d.boite };
      }
      KIT = { meta, pieces, images: { oeil }, tex: { peau: tex(peau), cheveux1: tex(cheveux1), cheveux2: tex(cheveux2) }, yeux: new Map() };
    } catch (e) { console.warn('[bola27] têtes du kit absentes, têtes « pâte à modeler » gardées', e); KIT = null; }
    return KIT;
  })();
  return attente;
}
export const kitPret = () => !!KIT;

// les repères du visage, en mètres depuis l'os de la tête (mesurés sur le modèle du kit)
const Y_YEUX = 0.098, Y_MENTON = -0.028, Y_HAUT = 0.212;
const LEVER = 0.024;
const UNITE = 2 / (Y_HAUT - Y_MENTON); // → hauteur 2 du menton au sommet
const TYPES = {
  ovale: { L: 1.0, mach: 1.0, menton: 1.0, joues: 0 }, rond: { L: 0.94, mach: 1.07, menton: 1.08, joues: 0.5 }, carre: { L: 0.97, mach: 1.1, menton: 1.12, joues: 0.1 },
  long: { L: 1.1, mach: 0.95, menton: 0.96, joues: -0.6 }, coeur: { L: 1.0, mach: 0.9, menton: 0.82, joues: -0.2 }, losange: { L: 1.03, mach: 0.92, menton: 0.88, joues: -0.4 },
};
const lisse = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** (22/12) Une joueuse : les yeux un peu plus grands (paupières et cils suivent), le nez plus fin et plus court, les lèvres pleines. */
const surLevres = (x, y, z) => (z < 0.085 ? 0 : Math.max(0, 1 - Math.hypot(x / 0.0275, (y - 0.0222) / 0.0098) ** 4));
function feminin(p, o) {
  const x = p[o], y = p[o + 1], z = p[o + 2]; if (z < 0.05) return;
  const s = x < 0 ? -1 : 1, ex = s * 0.034, ey = 0.0972, w = 1 - lisse(Math.hypot(x - ex, (y - ey) * 1.25), 0.012, 0.028); p[o] += (x - ex) * 0.14 * w; p[o + 1] += (y - ey) * 0.3 * w;
  const n = (1 - lisse(Math.abs(x), 0.012, 0.026)) * lisse(y, 0.034, 0.046) * (1 - lisse(y, 0.066, 0.088)); p[o] -= x * 0.2 * n; p[o + 2] -= Math.max(0, z - 0.108) * 0.3 * n;
  p[o + 2] += 0.0026 * surLevres(x, y, z);
}
/** La déformation du bas du visage : rien au-dessus des yeux (les coupes du kit restent ajustées au crâne). */
function deformer(A) {
  const T = TYPES[A.forme] ?? TYPES.ovale;
  const L = T.L, mach = T.mach * (1 + 0.07 * A.machoire), ment = T.menton * (1 + 0.1 * A.menton), joues = T.joues * 0.5 + A.joues * 0.6;
  return (p, o) => {
    if (A.elle) feminin(p, o);
    let x = p[o], y = p[o + 1], z = p[o + 2];
    if (y < Y_YEUX && y > Y_MENTON - 0.03) {
      const bas = lisse(Y_YEUX - y, 0, Y_YEUX - Y_MENTON);          // 0 aux yeux, 1 au menton
      const milieu = Math.sin(Math.PI * Math.min(1, bas));           // les joues : entre les deux
      const devant = lisse(z, -0.01, 0.06);                          // le visage, pas la nuque
      x *= 1 + devant * ((mach - 1) * bas + 0.05 * joues * milieu);
      x *= 1 + devant * (ment - 1) * 0.35 * lisse(bas, 0.75, 1);
      z += devant * (0.004 * joues * milieu + 0.006 * A.menton * lisse(bas, 0.7, 1));
      y = Y_YEUX - (Y_YEUX - y) * (1 + (L - 1) * devant * bas);
    } else if (y <= Y_MENTON - 0.03) {
      y -= (Y_YEUX - Y_MENTON) * (L - 1) * 0.5;                      // le cou suit, à moitié
    }
    // le bout de cou du kit est plus large que le cou de nos corps : il s'affine vers le bas, surtout derrière, pour
    // rentrer dans le col au lieu de dépasser sur la nuque
    if (y < 0.01) {
      // (15/12, Sabri : « le cou est trop gros par rapport au corps ») le cou d'un sportif mince : il s'affine dès la
      // mâchoire, de tous les côtés (un peu moins devant, la gorge), jusqu'à la largeur du cou de nos corps
      const f = 1 - 0.46 * lisse(0.01 - y, 0, 0.06) * (1 - 0.3 * lisse(z, -0.02, 0.05));
      x *= f; z = -0.004 + (z + 0.004) * f;
      // … et il est court : sous la mâchoire, il ne descend que de 5 cm (le col et le cou du corps prennent la suite),
      // sinon la nuque ressort du col dès que la tête se penche
      if (y < -0.03) y = -0.03 - 0.05 * (1 - Math.exp(-(-0.03 - y) / 0.05));
    }
    p[o] = x; p[o + 1] = y; p[o + 2] = z;
  };
}

/** (22/12) Une joueuse : les sourcils du kit affinés autour de leur ligne, et défroncés (le bout du dedans remonte). */
function affiner(p, k) {
  const n = p.length / 3, B = 12, bas = Array(B).fill(9), haut = Array(B).fill(-9), c = (i) => Math.min(B - 1, Math.floor((Math.abs(p[i * 3]) / 0.063) * B)), q = Float32Array.from(p);
  for (let i = 0; i < n; i++) { const b = c(i); bas[b] = Math.min(bas[b], p[i * 3 + 1]); haut[b] = Math.max(haut[b], p[i * 3 + 1]); }
  for (let i = 0; i < n; i++) { const m = (bas[c(i)] + haut[c(i)]) / 2; q[i * 3 + 1] = m + (p[i * 3 + 1] - m) * k + 0.0042 + 0.0022 * lisse(0.044 - Math.abs(p[i * 3]), 0, 0.03); }
  return q;
}
/** Les cheveux attachés : la coupe longue du kit, ce qui pend sous les tempes rentré vers la nuque (le crâne le cache). */
function tirer(p) {
  const q = Float32Array.from(p);
  for (let i = 0; i < q.length; i += 3) { const t = lisse(0.128 - q[i + 1], 0, 0.045); q[i] += (q[i] * 0.3 - q[i]) * t; q[i + 1] += (0.128 - q[i + 1]) * t; q[i + 2] += (-0.07 - q[i + 2]) * t; }
  return q;
}
/** Les cils : un trait au bord de la paupière du haut, relevé au coin (points relevés sur la tête du kit : x, y, z, épaisseur). */
const CIL = [[0.0205, 0.0962, 0.0897, 0.0005], [0.0235, 0.0985, 0.0942, 0.0011], [0.027, 0.1003, 0.0966, 0.0016], [0.031, 0.1016, 0.0979, 0.002], [0.035, 0.1023, 0.098, 0.0023], [0.039, 0.1025, 0.0972, 0.0025], [0.043, 0.1023, 0.0958, 0.0026], [0.0465, 0.1021, 0.0949, 0.0025], [0.049, 0.1031, 0.0937, 0.0018], [0.0515, 0.1047, 0.0924, 0.0003]];
function cils() {
  const P = [], N = [], U = [], I = [];
  for (const s of [1, -1]) CIL.forEach(([x, y, z, e], k) => { const q = P.length / 3; P.push(s * x, y - 0.0004, z + 0.0014, s * x, y + e, z + 0.0009); N.push(0, 0, 1, 0, 0, 1); U.push(0.5, 0.5, 0.5, 0.5); if (k) I.push(q - 2, q - 1, q, q - 1, q + 1, q); });
  return { p: Float32Array.from(P), nm: Float32Array.from(N), uv: Float32Array.from(U), ix: I };
}
/** Une queue de cheval : un fuseau qui part du haut de la nuque et retombe derrière, l'élastique compris dans le fuseau. */
function queue() {
  const T = 14, R = 9, P = [], N = [], U = [], I = [], v = new THREE.Vector3(), c = new THREE.CatmullRomCurve3([[0, 0.168, -0.075], [0, 0.176, -0.118], [0, 0.135, -0.158], [0, 0.066, -0.166], [0, -0.012, -0.142]].map((q) => new THREE.Vector3(...q))), ray = [0.016, 0.017, 0.025, 0.032, 0.036, 0.037, 0.036, 0.034, 0.031, 0.027, 0.022, 0.016, 0.009, 0.001, 0.001];
  for (let k = 0; k <= T; k++) { const o = c.getPoint(k / T), t = c.getTangent(k / T), b = v.set(0, t.z, -t.y).normalize().clone();
    for (let j = 0; j <= R; j++) { const a = (j / R) * Math.PI * 2, r = ray[k] * (1 + 0.1 * Math.sin(a * 5)), nx = Math.cos(a), nb = Math.sin(a); P.push(o.x + nx * r * 1.1, o.y + b.y * nb * r * 0.8, o.z + b.z * nb * r * 0.8); N.push(nx, b.y * nb, b.z * nb); U.push(0.3 + (0.4 * j) / R, 0.3 + (0.4 * k) / T); if (k && j) { const q = k * (R + 1) + j; I.push(q - R - 2, q - 1, q - R - 1, q - 1, q, q - R - 1); } } }
  return { p: Float32Array.from(P), nm: Float32Array.from(N), uv: Float32Array.from(U), ix: I };
}

function geometrie(noms, def, filtre = null) {
  let n = 0;
  const pieceDe = (q) => (typeof q === 'string' ? KIT.pieces[q] : q); // (un nom du kit, ou une pièce faite ici)
  for (const nom of noms) n += pieceDe(nom).p.length / 3;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), IX = [];
  let b = 0;
  for (const nom of noms) {
    const q = pieceDe(nom), k = q.p.length / 3;
    P.set(q.p, b * 3); N.set(q.nm, b * 3); UV.set(q.uv, b * 2);
    for (let i = 0; i < q.ix.length; i += 3) {
      const a = q.ix[i], c = q.ix[i + 1], d = q.ix[i + 2];
      if (filtre && !filtre(nom, q.p, a, c, d)) continue;
      IX.push(a + b, c + b, d + b);
    }
    b += k;
  }
  // (LEVER : la tête du kit posée 2 cm plus haut que l'os, pour que le menton sorte du col montant de nos tenues)
  for (let i = 0; i < n; i++) { if (def) def(P, i * 3); P[i * 3] *= UNITE; P[i * 3 + 1] = (P[i * 3 + 1] + LEVER) * UNITE; P[i * 3 + 2] *= UNITE; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(IX), 1) : new THREE.BufferAttribute(new Uint16Array(IX), 1));
  return g;
}

/** La texture de l'œil avec l'iris repeint (une par couleur, gardée). */
function texOeil(i) {
  let t = KIT.yeux.get(i);
  if (t) return t;
  const im = KIT.images.oeil, c = document.createElement('canvas');
  c.width = im.width; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), D = d.data, col = new THREE.Color(YEUX[i]).convertLinearToSRGB();
  // l'iris : un disque au centre de la texture ; on garde sa lumière (reflet, pupille, bord sombre), on change sa couleur
  const cx = c.width * 0.5, cy = c.height * 0.5, r = c.width * 0.118;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const dd = Math.hypot(x - cx, y - cy);
    if (dd > r) continue;
    const o = (y * c.width + x) * 4, l = (D[o] * 0.5 + D[o + 1] * 0.4 + D[o + 2] * 0.1) / 255;
    if (l > 0.72) continue; // le reflet
    const k = Math.min(1.9, l / 0.3), bord = lisse(r - dd, 0, r * 0.12);
    D[o] += (Math.min(255, col.r * 255 * k) - D[o]) * bord; D[o + 1] += (Math.min(255, col.g * 255 * k) - D[o + 1]) * bord; D[o + 2] += (Math.min(255, col.b * 255 * k) - D[o + 2]) * bord;
  }
  g.putImageData(d, 0, 0);
  t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
  KIT.yeux.set(i, t);
  return t;
}

const COUPE = { rase: null, court: 'Hair_Buzzed', degrade: 'Hair_Buzzed', meche: 'Hair_SimpleParted', boucle: 'Hair_SimpleParted', afro: 'Hair_Buzzed', long: 'Hair_Long', locks: 'Hair_Long', frise: 'Hair_Buzzed', frange: 'Hair_SimpleParted', plaque: 'Hair_Buzzed', releve: 'Hair_SimpleParted', raie: 'Hair_SimpleParted', rideau: 'Hair_SimpleParted', toupet: 'Hair_SimpleParted', milong: 'Hair_Long', epi: 'Hair_SimpleParted', twists: 'Hair_Buzzed', tresses: 'Hair_Buzzed', chignon: 'Hair_Buzzed', degarni: 'Hair_Buzzed' };
/** Les coupes réellement différentes avec ce kit (pour un éditeur) : nom du schéma → ce qu'on voit. */
export const COUPES_KIT = { rase: 'crâne rasé', court: 'très court, ras sur tout le crâne', meche: 'court avec une raie et une mèche sur le côté, un peu de volume', long: 'long, lisse, jusqu’aux épaules' };

/** La tête du kit pour une apparence. chargerKit doit avoir abouti (kitPret) ; sinon null. */
export function creerTeteKit(apparence) {
  if (!KIT) return null;
  const A = normaliserApparence(apparence), def = deformer(A);
  const racine = new THREE.Group(), geos = [], mats = [];
  const piece = (g, m, genre = 'cheveux') => { const me = new THREE.Mesh(g, m); me.castShadow = true; me.userData.genre = genre; geos.push(g); mats.push(m); racine.add(me); return me; };
  // la peau : la texture du kit ramenée à la teinte voulue
  const moy = new THREE.Color().setRGB(...KIT.meta.peauMoy, THREE.SRGBColorSpace), cible = lin(PEAUX[A.peau]);
  // (0,82 : sous les projecteurs du plateau, la teinte exacte brûlait les peaux claires)
  const teinte = new THREE.Color((0.82 * cible.r) / moy.r, (0.82 * cible.g) / moy.g, (0.82 * cible.b) / moy.b);
  const visage = geometrie(['tete'], def);
  if (A.elle) { const q = KIT.pieces.tete.p, C = new Float32Array(q.length).fill(1); for (let i = 0; i < q.length; i += 3) { const w = surLevres(q[i], q[i + 1], q[i + 2]); C[i] += 0.12 * w; C[i + 1] -= 0.3 * w; C[i + 2] -= 0.2 * w; } visage.setAttribute('color', new THREE.BufferAttribute(C, 3)); }
  piece(visage, new THREE.MeshStandardMaterial({ map: KIT.tex.peau, color: teinte, vertexColors: !!A.elle, roughness: 0.62, metalness: 0 }), 'peau');
  piece(geometrie(['yeux'], def), new THREE.MeshStandardMaterial({ map: texOeil(A.yeux), color: new THREE.Color(1, 1, 1).lerp(teinte, 0.35), roughness: 0.35, metalness: 0, transparent: true, alphaTest: 0.02 }), 'oeil').castShadow = false;
  // les poils : sourcils, coupe et barbe ; la texture grise du kit multipliée par la teinte
  const poil = lin(TEINTES_CHEVEUX[A.teinteCheveux]);
  const matPoil = (nomTex, c) => { const m = KIT.meta.teintes[nomTex], mm = new THREE.Color().setRGB(m[0], m[1], m[2], THREE.SRGBColorSpace);
    return new THREE.MeshStandardMaterial({ map: KIT.tex[nomTex], color: new THREE.Color(c.r / mm.r, c.g / mm.g, c.b / mm.b), roughness: 0.7, metalness: 0, side: THREE.DoubleSide }); };
  // (22/12) une joueuse : les cheveux tirés en queue de cheval, longs, ou en deux chignons (le Hair_Buns du kit) ; des
  // sourcils plus fins, et des cils
  const attaches = A.elle && A.cheveux === 'locks', coupe = attaches ? 'Hair_Long' : A.elle && A.cheveux === 'afro' ? 'Hair_Buns' : COUPE[A.cheveux] ?? null, S = KIT.pieces.sourcils;
  const un = A.elle ? [] : ['sourcils'], deux = [];
  if (attaches) un.push((KIT.queue ??= queue()));
  if (coupe) (KIT.pieces[coupe].tex === 'cheveux1' ? un : deux).push(attaches ? (KIT.tires ??= { ...KIT.pieces[coupe], p: tirer(KIT.pieces[coupe].p) }) : coupe);
  // (les cheveux longs et le chignon du kit laissent voir le crâne entre leurs mèches : la coupe rase dessous le couvre)
  if (coupe === 'Hair_Long' || coupe === 'Hair_Buns') un.push('Hair_Buzzed');
  piece(geometrie(un, def), matPoil('cheveux1', poil));
  if (A.elle) piece(geometrie([(KIT.regard ??= { ...S, p: affiner(S.p, 0.42) }), (KIT.cils ??= cils())], def), new THREE.MeshStandardMaterial({ color: poil.clone().multiplyScalar(0.55), roughness: 0.8, metalness: 0, side: THREE.DoubleSide })).castShadow = false;
  if (deux.length) piece(geometrie(deux, def), matPoil('cheveux2', poil));
  if (A.barbe !== 'aucune') {
    // (22/12 : 0,3 et 0,62 en lumière linéaire donnaient une barbe blonde à un brun)
    const c = A.barbe === 'pleine' || A.barbe === 'bouc' ? poil : poil.clone().lerp(cible, A.barbe === 'courte' ? 0.07 : 0.24);
    // le bouc : le menton et la moustache seulement
    const bouc = A.barbe === 'bouc' ? (_n, p, a, b, d) => Math.max(Math.abs(p[a * 3]), Math.abs(p[b * 3]), Math.abs(p[d * 3])) < 0.034 : null;
    piece(geometrie(['Hair_Beard'], def, bouc), matPoil('cheveux1', c));
  }
  racine.userData.dispose = () => { for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); };
  racine.userData.kit = true; racine.name = 'tete_pate';
  return racine;
}
