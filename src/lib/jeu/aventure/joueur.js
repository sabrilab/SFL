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

const Q = new THREE.Quaternion(), R = new THREE.Quaternion(), AX = new THREE.Vector3();
/** Prépare les poses faites main : les rotations locales de repos et le repère monde du parent de chaque os. */
function poseur(p) {
  const repos = {}; for (const [k, b] of p.rig.bones) { const parent = b.obj.parent, pk = [...p.rig.bones.values()].find((x) => x.obj === parent); repos[k] = { os: b.obj, q: b.obj.quaternion.clone(), par: pk ? pk.wq.clone() : new THREE.Quaternion() }; }
  const hanches = repos.hips.os.position.clone();
  return (tours, dose = 1) => { // tours : { os: [[axe, degrés]…] } dans le repère du corps (x à sa gauche, y vers la tête, z devant)
    repos.hips.os.position.lerp(hanches, dose);
    for (const [k, r] of Object.entries(repos)) {
      Q.identity(); for (const [axe, deg] of tours[k] ?? []) { AX.set(axe === 'x' ? 1 : 0, axe === 'y' ? 1 : 0, axe === 'z' ? 1 : 0); Q.premultiply(R.setFromAxisAngle(AX, (deg * Math.PI) / 180)); }
      // R dans le repère du corps → dans celui du parent : P⁻¹ · R · P · repos
      R.copy(r.par).invert().multiply(Q).multiply(r.par).multiply(r.q); r.os.quaternion.slerp(R, dose);
    }
  };
}
const o = (k, a) => ({ [`left${k}`]: a(1), [`right${k}`]: a(-1) });
export const POSES = {
  // debout, les bras le long du corps : la photo de sa carte
  portrait: { ...o('arm', (s) => [['z', s * -64], ['y', s * 10]]), ...o('forearm', (s) => [['z', s * -6]]), head: [['x', 3]] },
  // à plat ventre dans l'air, bras et jambes ouverts, cambré ; w : l'agitation du vent
  chute: (t, tx, tz) => { const w = (f, a) => Math.sin(t * f) * a; return { spine: [['x', -9]], spine1: [['x', -8]], neck: [['x', -22]], head: [['x', -18]], ...o('arm', (s) => [['z', s * (12 + w(9 + s, 3) - s * tx * 16)], ['y', s * (-10 + w(7, 3))]]), ...o('forearm', (s) => [['z', s * (62 + w(11 + s, 5))], ['y', s * -12]]), ...o('upleg', (s) => [['z', s * (15 + w(8, 2)) + tx * 6], ['x', 8 + tz * 6]]), ...o('leg', (s) => [['x', 42 + w(10 + s, 6)]]), ...o('foot', () => [['x', 34]]) }; },
  // en piqué : bras le long du corps, jambes serrées
  pique: (t) => { const w = (f, a) => Math.sin(t * f) * a; return { spine: [['x', -3]], neck: [['x', -24]], head: [['x', -14]], ...o('arm', (s) => [['z', s * (-58 + w(13 + s, 2))], ['y', s * 14]]), ...o('forearm', (s) => [['z', s * -8]]), ...o('upleg', (s) => [['z', s * 4]]), ...o('leg', (s) => [['x', 10 + w(14 + s, 3)]]), ...o('foot', () => [['x', 40]]) }; },
  // pendu sous la voile : bras levés aux commandes, jambes souples
  voile: (t, tx) => { const w = (f, a) => Math.sin(t * f) * a; return { spine: [['x', 4]], head: [['x', 10]], ...o('arm', (s) => [['z', s * 62 - tx * 10], ['y', s * -18]]), ...o('forearm', (s) => [['z', s * 26 + w(2.1, 2)]]), ...o('upleg', (s) => [['x', -16 + w(1.6 + s * 0.2, 5)], ['z', s * 4 + tx * 9]]), ...o('leg', (s) => [['x', 24 + w(1.9 + s * 0.3, 7)]]), ...o('foot', () => [['x', 22]]) }; },
};

export async function creerJoueur({ apparence, tenue = 'noirs', crampons = null, numero = 10, packs = ['player', 'player2', 'player3', 'celeb'], teteFine = true, modele = 'footballeur' }) {
  const p = await creerPersonnage({ modele, tenue, apparence, numero, packs, teteFine }), poser = poseur(p); if (crampons) chausser(p, crampons);
  p.corps.traverse((q) => { if (q.isMesh) q.castShadow = true; });
  return Object.assign(p, { poser, chausser: (c) => chausser(p, c) });
}
