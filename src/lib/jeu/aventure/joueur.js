// Le corps du joueur dans le mode histoire (22/12/2026) : le footballeur du match (personnage.js), sa tête, le maillot et
// les crampons qu'il porte ; plus deux poses que la bibliothèque n'a pas, la chute libre et la voile, faites en tournant
// les os depuis la pose de repos ; plus le ballon, qui roule devant ses pieds quand il court dans la rue.
import * as THREE from 'three';
import { creerPersonnage, TEINTE } from '../personnage.js';
import { toileBallonBola } from '../rendu/ballon-bola.js';

// les vêtements de tous les jours des gens de la rue (teintes multipliées sur la tenue blanche du footballeur)
export const RUE = {
  rue_gris: { maillot: 0x6f7378, short: 0x1d1f24, chaussettes: 0xe8e8e6 }, rue_marine: { maillot: 0x24324f, short: 0x15171c, chaussettes: 0x15171c }, rue_creme: { maillot: 0xd8cfbb, short: 0x3a3f33, chaussettes: 0xe8e8e6 },
  rue_rouge: { maillot: 0x86262a, short: 0x1a1b1f, chaussettes: 0x1a1b1f }, rue_vert: { maillot: 0x2f5743, short: 0x1b1c20, chaussettes: 0xe8e8e6 }, rue_noir: { maillot: 0x1c1c20, short: 0x4c5058, chaussettes: 0x1c1c20 }, rue_moutarde: { maillot: 0xb07d2c, short: 0x20222a, chaussettes: 0x20222a },
};
Object.assign(TEINTE, RUE);
export const RAYON = 0.11;

let texB = null;
export function creerBallon() {
  if (!texB) { texB = new THREE.CanvasTexture(toileBallonBola(1024)); texB.colorSpace = THREE.SRGBColorSpace; texB.anisotropy = 4; }
  const m = new THREE.Mesh(new THREE.SphereGeometry(RAYON, 28, 20), new THREE.MeshStandardMaterial({ map: texB, roughness: 0.5, metalness: 0 })); m.castShadow = true; return m;
}

/** Chausse un personnage d'une paire de crampons (une couleur), par-dessus la texture du modèle. */
export function chausser(p, couleur) {
  p.corps.traverse((o) => { if (o.isSkinnedMesh && /shoe/i.test(o.name)) { o.material = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.42, metalness: 0.05, normalMap: o.material.normalMap ?? null }); } });
}

// Un pull n'est pas un maillot : sur la toile du modèle, le 7 du dos, l'écusson et les deux sigles des manches laissent la place au
// tissu qui les entoure. [x0, y0, x1, y1], en 1024e de la toile ; elle est deux fois plus petite que l'autre, le tissu n'a rien à montrer.
const MARQUES = [[532, 718, 600, 838], [196, 246, 242, 300], [354, 406, 410, 456], [892, 590, 948, 642]]; let pull = null;
function sansMarques(map) {
  if (pull) return pull; const n = 512, k = n / 1024, c = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = c.getContext('2d'); g.drawImage(map.image, 0, 0, n, n);
  for (const q of MARQUES) {
    const [x0, y0, x1, y1] = q.map((v) => Math.round(v * k)), l = x1 - x0, h = y1 - y0, I = g.getImageData(x0, y0, l, h), D = I.data, au = (x, y, e) => D[(y * l + x) * 4 + e];
    // (chaque ligne va de la couleur d'un bord à celle de l'autre, et chaque colonne aussi : le pli de la toile continue)
    const L = D.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < l - 1; x++) for (let e = 0; e < 3; e++) { const u = x / (l - 1), v = y / (h - 1); L[(y * l + x) * 4 + e] = (au(0, y, e) * (1 - u) + au(l - 1, y, e) * u + au(x, 0, e) * (1 - v) + au(x, h - 1, e) * v) / 2; }
    D.set(L); g.putImageData(I, x0, y0);
  }
  pull = new THREE.CanvasTexture(c); for (const p of ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'anisotropy', 'channel']) pull[p] = map[p]; return pull;
}

const Q = new THREE.Quaternion(), R = new THREE.Quaternion(), AX = new THREE.Vector3();
/** Prépare les poses faites main : les rotations locales de repos et le repère monde du parent de chaque os. */
function poseur(p) {
  const repos = {}; for (const [k, b] of p.rig.bones) { const parent = b.obj.parent, pk = [...p.rig.bones.values()].find((x) => x.obj === parent); repos[k] = { os: b.obj, q: b.obj.quaternion.clone(), par: pk ? pk.wq.clone() : new THREE.Quaternion() }; }
  const hanches = repos.hips.os.position.clone();
  return (tours, dose = 1, seuls = null) => { // tours : { os: [[axe, degrés]…] } dans le repère du corps (x à sa gauche, y vers la tête, z devant) ; seuls : ces os-là, les autres gardent leur pose
    if (!seuls) repos.hips.os.position.lerp(hanches, dose);
    for (const k of seuls ?? Object.keys(repos)) {
      const r = repos[k]; if (!r) continue;
      Q.identity(); for (const [axe, deg] of tours[k] ?? []) { AX.set(axe === 'x' ? 1 : 0, axe === 'y' ? 1 : 0, axe === 'z' ? 1 : 0); Q.premultiply(R.setFromAxisAngle(AX, (deg * Math.PI) / 180)); }
      // R dans le repère du corps → dans celui du parent : P⁻¹ · R · P · repos
      R.copy(r.par).invert().multiply(Q).multiply(r.par).multiply(r.q); r.os.quaternion.slerp(R, dose);
    }
  };
}
// ce qui bouge quand il fouille : le bras droit garde la balle
export const FOUILLE = ['spine', 'spine1', 'neck', 'head', 'leftarm', 'leftforearm', 'lefthand', 'leftupleg', 'leftleg', 'leftfoot', 'rightupleg', 'rightleg', 'rightfoot'];
/** Pour prendre à la hauteur y, à d mètres : l'angle des genoux et celui du dos (degrés), et de combien les hanches descendent (m). */
export function plier(y, d = 0.6) { const a = Math.max(0, Math.min(56, (0.88 - y) * 105)), dos = Math.max(5, Math.min(40, (1.3 - y) * 42 + Math.max(0, d - 0.55) * 50)); return { a, dos, bas: 0.86 * (1 - Math.cos((a * Math.PI) / 180)) }; }
const o = (k, a) => ({ [`left${k}`]: a(1), [`right${k}`]: a(-1) });
export const POSES = {
  // debout, les bras le long du corps : la photo de sa carte
  portrait: { ...o('arm', (s) => [['z', s * -64], ['y', s * 10]]), ...o('forearm', (s) => [['z', s * -6]]), head: [['x', 3]] },
  // à plat ventre dans l'air, bras et jambes ouverts, cambré ; w : l'agitation du vent
  chute: (t, tx, tz) => { const w = (f, a) => Math.sin(t * f) * a; return { spine: [['x', -9]], spine1: [['x', -8]], neck: [['x', -22]], head: [['x', -18]], ...o('arm', (s) => [['z', s * (12 + w(9 + s, 3) - s * tx * 16)], ['y', s * (-10 + w(7, 3))]]), ...o('forearm', (s) => [['z', s * (62 + w(11 + s, 5))], ['y', s * -12]]), ...o('upleg', (s) => [['z', s * (15 + w(8, 2)) + tx * 6], ['x', 8 + tz * 6]]), ...o('leg', (s) => [['x', 42 + w(10 + s, 6)]]), ...o('foot', () => [['x', 34]]) }; },
  // en piqué : bras le long du corps, jambes serrées
  pique: (t) => { const w = (f, a) => Math.sin(t * f) * a; return { spine: [['x', -3]], neck: [['x', -24]], head: [['x', -14]], ...o('arm', (s) => [['z', s * (-58 + w(13 + s, 2))], ['y', s * 14]]), ...o('forearm', (s) => [['z', s * -8]]), ...o('upleg', (s) => [['z', s * 4]]), ...o('leg', (s) => [['x', 10 + w(14 + s, 3)]]), ...o('foot', () => [['x', 40]]) }; },
  // emmené par sa frappe : le bras droit tendu vers le ballon, l'autre le long du corps, les jambes qui traînent, un genou plié
  tire: (t, k) => { const w = (f, a) => Math.sin(t * f) * a * k; return { spine: [['x', -4]], spine1: [['x', -4]], neck: [['x', -20]], head: [['x', -22]], rightarm: [['z', -80 + w(11, 2)], ['y', 12]], rightforearm: [['z', -6]], leftarm: [['z', -62 + w(9, 3)], ['y', 16]], leftforearm: [['y', -24]], leftupleg: [['x', -34 + w(6, 3)], ['z', 4]], leftleg: [['x', 72 + w(7, 4)]], rightupleg: [['x', 10 + w(5, 3)], ['z', -4]], rightleg: [['x', 18 + w(8, 4)]], leftfoot: [['x', 30]], rightfoot: [['x', 38]] }; },
  // en l'air, debout : la chute d'un toit, les bras qui équilibrent, les jambes prêtes à recevoir
  tombe: (t) => { const w = (f, a) => Math.sin(t * f) * a; return { spine: [['x', 6]], head: [['x', 8]], ...o('arm', (s) => [['z', s * (-14 + w(8 + s, 5))], ['y', s * -14]]), ...o('forearm', (s) => [['z', s * 14], ['y', s * -20]]), leftupleg: [['x', -38]], leftleg: [['x', 52]], rightupleg: [['x', -12]], rightleg: [['x', 30]], ...o('foot', () => [['x', 18]]) }; },
  // le ballon sous le bras droit, contre la hanche
  tient: { rightarm: [['z', 60], ['y', -14]], rightforearm: [['y', 62], ['z', 12]], righthand: [['y', 8]] },
  // la main gauche dans un tiroir, sur un canapé, vers une étagère ; y : la hauteur de ce qu'on cherche, d : à quelle distance (m), w : la main qui farfouille
  fouille: (y, d, w) => {
    const { a, dos, bas } = plier(y, d), r = (dos * Math.PI) / 180, epaule = 1.45 - bas - 0.46 * (1 - Math.cos(r)), loin = Math.max(0.3, d - 0.46 * Math.sin(r)), bras = (Math.atan2(epaule - y, loin) * 180) / Math.PI, tendu = Math.min(1, Math.hypot(epaule - y, loin) / 0.62), coude = (1 - tendu) * 70 + 8;
    return { spine: [['x', dos * 0.5]], spine1: [['x', dos * 0.5]], neck: [['x', -dos * 0.2]], head: [['x', Math.max(-12, Math.min(26, bras * 0.42 - dos * 0.3))], ['y', 5]], leftarm: [['z', -4], ['y', -84 + coude * 0.5], ['x', bras - dos + 6 * w]], leftforearm: [['y', -coude - 9 * w]], lefthand: [['x', 14 * w]], ...o('upleg', () => [['x', -a]]), ...o('leg', () => [['x', 2 * a]]), ...o('foot', () => [['x', -a]]) };
  },
  // sous son parapluie : le coude au corps, la main devant l'épaule
  abri: { rightarm: [['z', 66], ['y', 26]], rightforearm: [['x', -20], ['y', 58], ['z', -64]], righthand: [['z', -8]] },
  // pendu sous la voile : bras levés aux commandes, jambes souples
  voile: (t, tx) => { const w = (f, a) => Math.sin(t * f) * a; return { spine: [['x', 4]], head: [['x', 10]], ...o('arm', (s) => [['z', s * 62 - tx * 10], ['y', s * -18]]), ...o('forearm', (s) => [['z', s * 26 + w(2.1, 2)]]), ...o('upleg', (s) => [['x', -16 + w(1.6 + s * 0.2, 5)], ['z', s * 4 + tx * 9]]), ...o('leg', (s) => [['x', 24 + w(1.9 + s * 0.3, 7)]]), ...o('foot', () => [['x', 22]]) }; },
};

export async function creerJoueur({ apparence, tenue = 'noirs', crampons = null, numero = 10, packs = ['player', 'player2', 'player3', 'celeb'], teteFine = true, modele = 'footballeur' }) {
  const p = await creerPersonnage({ modele, tenue, apparence, numero, packs, teteFine }), poser = poseur(p); if (crampons) chausser(p, crampons);
  p.corps.traverse((q) => { if (q.isMesh) q.castShadow = true; if (RUE[tenue] && /shirt/i.test(q.name) && q.material.map?.image) q.material.map = sansMarques(q.material.map); });
  return Object.assign(p, { poser, chausser: (c) => chausser(p, c) });
}
