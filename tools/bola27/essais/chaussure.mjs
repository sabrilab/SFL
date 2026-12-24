// La chaussure, telle qu'un ballon la touche : mesure le maillage du joueur et dit l'écart avec la table PEAU de
// src/lib/jeu/rendu/pied.js (23/12). À relancer si le modèle du joueur, ou sa chaussure, change.
//
//   node tools/bola27/essais/chaussure.mjs                          l'écart avec la table du jeu (code 1 : plus de 3 mm pour 5 % des ballons)
//   node tools/bola27/essais/chaussure.mjs --ecrire                 la table à recopier dans rendu/pied.js
//   node tools/bola27/essais/chaussure.mjs --modele=x.pak --piece=Chaussures      un autre fichier (.pak ou .glb), un autre maillage
//   node tools/bola27/essais/chaussure.mjs --modele=public/jeu/chars/footballeur.pak --piece=Ch38_Shoes      celle du modèle d'avant
//
// (23/12, le soir : les joueurs portent les crampons du personnage Bola, public/jeu/chars/sculpte/joueur.bin ; c'est eux qu'on mesure)
//
// Comment : les points du maillage que portent les os du pied gauche et de ses orteils, au repos, vus de la cheville (vers la pointe, vers
// le haut, vers l'extérieur de la jambe). Des ballons de 13 à 16 cm de rayon viennent les toucher de partout, sauf là où la jambe les
// arrête d'abord ; on garde le moins de points possible pour que chacun s'arrête à 2 mm près au même endroit.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { unpak } from '../../../src/lib/jeu/pakcodec.js';
import { makeRig } from '../../../src/lib/jeu/library.js';
import { chausser } from '../../../src/lib/jeu/personnage-bola.js';
import { AXE, toucheEn } from '../../../src/lib/jeu/rendu/pied.js';

const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const SQUELETTE = 'public/jeu/chars/footballeur.pak';
const fichier = path.resolve(RACINE, arg('modele', 'public/jeu/chars/sculpte/joueur.bin')), sculpte = fichier.endsWith('.bin'), piece = arg('piece', sculpte ? 'crampons,bas' : 'Ch38_Shoes'); // (la chaussette couvre le cou-de-pied : le ballon la touche aussi)
const RAYONS = [0.13, 0.145, 0.16], PRES = 0.002, HAUTEUR = 1.8; // (HAUTEUR : celle de src/lib/jeu/personnage.js)

/** Le GLB sans ses images (Node n'en lit pas) : la géométrie et le squelette suffisent. */
function sansImages(glb) {
  const v = new DataView(glb.buffer, glb.byteOffset, glb.byteLength), n = v.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + n)));
  delete J.images; delete J.textures; delete J.samplers; J.materials = (J.materials ?? []).map((m) => ({ name: m.name }));
  J.extensionsRequired = (J.extensionsRequired ?? []).filter((e) => !/texture/i.test(e));
  let texte = JSON.stringify(J); while (Buffer.byteLength(texte) % 4) texte += ' ';
  const tete = Buffer.from(texte), reste = Buffer.from(glb.subarray(20 + n)), o = Buffer.alloc(20 + tete.length + reste.length);
  Buffer.from(glb.subarray(0, 20)).copy(o); o.writeUInt32LE(o.length, 8); o.writeUInt32LE(tete.length, 12); tete.copy(o, 20); reste.copy(o, 20 + tete.length);
  return o.buffer.slice(o.byteOffset, o.byteOffset + o.length);
}

/** Les sommets de quelques pièces de la sculpture légère (l'en-tête et l'ordre de src/lib/jeu/joueur-sculpte.js), à la pose de liaison : { p, os, poids }. */
function sommets(noms) {
  const b = fs.readFileSync(fichier), l = b.readUInt32LE(0), E = JSON.parse(b.subarray(4, 4 + l).toString()), S = [];
  for (const nom of noms) if (!E[nom]) throw new Error(`pas de pièce « ${nom} » dans ${fichier} (${Object.keys(E).join(', ')})`);
  let o = 4 + l; const quatre = (n) => Math.ceil(n / 4) * 4;
  for (const [k, { n, t, a, b: e }] of Object.entries(E)) {
    const os = o + quatre(n * 6) + quatre(n * 3) + quatre(n), poids = os + n * 4; // (place, normale, ombre, os, poids, triangles)
    if (noms.includes(k)) for (let i = 0; i < n; i++) S.push({ fait: k !== 'crampons', p: [0, 1, 2].map((c) => a[c] + (b.readUInt16LE(o + (i * 3 + c) * 2) / 65535) * e[c]), os: [...b.subarray(os + i * 4, os + i * 4 + 4)], poids: [...b.subarray(poids + i * 4, poids + i * 4 + 4)].map((x) => x / 255) });
    if (k === 'crampons') for (const x of S) if (!x.fait) { chausser(x.p); x.fait = true; } // (24/12 : le bout bombé, comme dans le jeu)
    o = poids + n * 4 + quatre(t * 6);
  }
  if (o !== b.length) throw new Error(`${fichier} : ${b.length} octets, ${o} lus ; le format de joueur-sculpte.js a changé`);
  return S;
}

/** Les points de la chaussure gauche, vus de la cheville (m) : [vers la pointe, vers le haut, vers l'extérieur]. */
async function lire() {
  await MeshoptDecoder.ready;
  const os = sculpte ? path.resolve(RACINE, SQUELETTE) : fichier; // (la sculpture se pose sur le squelette du modèle d'avant)
  const brut = new Uint8Array(fs.readFileSync(os)), glb = os.endsWith('.pak') ? unpak(brut, path.basename(os, '.pak')) : brut;
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(sansImages(glb), '');
  scene.updateMatrixWorld(true);
  const rig = makeRig(scene, false), F = rig.bones.get('leftfoot'), O = rig.bones.get('lefttoebase'), eps = Math.atan2(O.wp.x - F.wp.x, O.wp.z - F.wp.z);
  const s = Math.sin(eps), c = Math.cos(eps), P = [], v = new THREE.Vector3();
  // (l'échelle du jeu : 1,80 m du plus bas des pieds au plus haut des os, personnage.js)
  let haut = -Infinity, bas = Infinity; scene.traverse((o) => { if (!o.isBone) return; o.getWorldPosition(v); haut = Math.max(haut, v.y); if (/toe|foot/i.test(o.name)) bas = Math.min(bas, v.y); });
  const taille = HAUTEUR / (haut - bas);
  const duPied = (m) => new Set(m.skeleton.bones.flatMap((b, i) => (b === F.obj || b === O.obj || b.parent === O.obj ? [i] : [])));
  const garder = () => P.push([v.x * s + v.z * c, v.y, v.x * c - v.z * s]);
  if (sculpte) scene.traverse((m) => {
    if (!m.isSkinnedMesh || !/body/i.test(m.name) || P.length) return;
    // (les os y sont comptés comme dans personnage.js, preparerOs : ceux du pied gauche sont ceux qui portent sa chaussure)
    const os = new Set(sommets(['crampons']).flatMap((S) => (S.p[0] > 0 ? S.os.filter((_, k) => S.poids[k] > 0.5) : [])));
    for (const S of sommets(piece.split(','))) if (S.os.reduce((w, i, k) => w + (os.has(i) ? S.poids[k] : 0), 0) >= 0.5) { v.set(...S.p).applyMatrix4(m.bindMatrix).sub(F.wp).multiplyScalar(taille); garder(); }
  });
  else scene.traverse((m) => {
    if (!m.isSkinnedMesh || m.name !== piece) return;
    const os = duPied(m), { position, skinIndex, skinWeight } = m.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (os.has(skinIndex.getComponent(i, k))) w += skinWeight.getComponent(i, k);
      if (w < 0.5) continue;
      v.fromBufferAttribute(position, i).applyMatrix4(m.bindMatrix).sub(F.wp).multiplyScalar(taille);
      garder();
    }
  });
  if (!P.length) throw new Error(`pas de maillage « ${piece} » dans ${fichier}`);
  return P;
}

/** Les ballons d'essai : d'où ils visent le pied (un point de son axe), par où ils arrivent, leur rayon. */
function essais() {
  const E = [];
  for (const r of RAYONS) for (const x of [-0.045, 0.03, 0.09, 0.15, 0.2]) for (let i = 0; i < 160; i++) {
    const y = 1 - (2 * (i + 0.5)) / 160, a = i * 2.399963, h = Math.sqrt(1 - y * y), d = [h * Math.cos(a), y, h * Math.sin(a)];
    E.push({ x, r, d });
  }
  return E;
}
/** Où ce ballon s'arrête contre le point p : k le long de d ; -1 s'il ne le touche pas. */
const contre = (e, p) => { const x = p[0] - e.x, y = p[1] - AXE, z = p[2], l = x * e.d[0] + y * e.d[1] + z * e.d[2], q = l * l - x * x - y * y - z * z + e.r * e.r; return q > 0 ? l + Math.sqrt(q) : -1; };

const P = await lire(), JAMBE = 0.045; // (m : le rayon du tibia, au-dessus de la cheville)
const E = essais().filter((e) => {
  e.k = -1; for (const p of P) { const k = contre(e, p); if (k > e.k) { e.k = k; e.p = p; } }
  const y = AXE + e.k * e.d[1]; return Math.hypot(e.x + e.k * e.d[0], y - Math.min(0.4, Math.max(0, y)), e.k * e.d[2]) > e.r + JAMBE;
});

if (process.argv.includes('--ecrire')) {
  // (le plus gros écart d'abord : le point qui l'arrête entre dans la table, et on recommence)
  const T = []; for (const e of E) e.t = -1;
  for (;;) {
    let pire = null; for (const e of E) if (!pire || e.k - e.t > pire.k - pire.t) pire = e;
    if (pire.k - pire.t < PRES || T.length > 300) break;
    const p = pire.p.map((x) => Math.round(x * 1000) / 1000); T.push(p);
    for (const e of E) e.t = Math.max(e.t, contre(e, p)); pire.t = Math.max(pire.t, pire.k - PRES * 0.9);
  }
  T.sort((a, b) => a[0] - b[0]);
  console.log(`// ${T.length} points, ${path.basename(fichier)}, ${piece}`); for (let i = 0; i < T.length; i += 9) console.log('  ' + T.slice(i, i + 9).map((p) => p.map((x) => Math.round(x * 1000)).join(', ')).join(', ') + ',');
} else {
  const D = E.map((e) => ({ e, d: (toucheEn(e.x, AXE, 0, ...e.d, e.r) - e.k) * 1000 })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)), pire = D[0], med = Math.abs(D[D.length >> 1].d);
  const mm = (x) => x.toFixed(1).replace('.', ',') + ' mm', vingtieme = Math.abs(D[Math.floor(D.length * 0.05)].d), juste = vingtieme < 3 && Math.abs(pire.d) < 10;
  console.log(`${juste ? 'ok   ' : 'ÉCHEC'} La chaussure : ${P.length} points, ${E.length} ballons ; la table de rendu/pied.js s'en écarte de ${mm(med)} en médiane, ${mm(vingtieme)} pour 5 %, ${mm(pire.d)} au pire (visée ${mm(pire.e.x * 1000)} devant la cheville, par ${pire.e.d.map((x) => x.toFixed(2)).join(' ')})`);
  process.exit(juste ? 0 : 1);
}
