// Ce qui se vend dans les boutiques de la ville (22/12/2026, Sabri : « il marche, comme dans GTA. Il marche et hop, il rentre
// dans la boutique ») : un produit par socle, qui tourne doucement sous son spot. Un maillot est porté par un buste sombre,
// les bras le long du corps ; une paire de crampons est posée comme en vitrine, l'une debout, l'autre appuyée dessus. Les
// murs, les portants et les étagères sont dans la pièce elle-même (pieces/magasins.js), la vitrine sur la rue dans
// devantures.js, les prix dans objets.js.
//
// La lumière est celle de la pièce, pas celle de three (qui ne vaut que pour le joueur) : les sondes (pieces/sondes.js)
// disent ce qui arrive de partout, le spot du socle éclaire de face, et ce qui est verni reflète les lignes du plafond.
import * as THREE from 'three';
import { respirer } from './matieres.js';
import { enVente } from './objets.js';
import { creerJoueur, POSES } from './joueur.js';
import { maillotPour } from '../maillot.js';
import { ajuster, cube } from './pieces/sondes.js';
import { SPOT } from './pieces/magasins.js';
import './tenues.js';

const PORTEE = 1.75, NOIR = '#1d1d20', v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });

const LUMIERE = `{
  vec3 nP = inverseTransformDirection(normal, viewMatrix), vP = normalize(uOeil - vMo), rP = reflect(-vP, nP); float b = 1. - roughnessFactor, f = pow(1. - clamp(dot(nP, vP), 0., 1.), 5.), d1 = max(dot(nP, uDir), 0.), d2 = max(dot(nP, uSpot), 0.), p = mix(5., 110., b * b), k = .04 * (p + 8.) / 8.;
  reflectedLight.directDiffuse = diffuseColor.rgb * (mix(uBas, uHaut, nP.y * .5 + .5) + uCouleur * d1 + uCSpot * d2);
  vec3 s = (uCouleur * d1 * pow(max(dot(nP, normalize(uDir + vP)), 0.), p) + uCSpot * d2 * pow(max(dot(nP, normalize(uSpot + vP)), 0.), p)) * k + mix(uBas, uHaut, smoothstep(-.4, .6, rP.y)) * (.04 + .7 * f) * b;
  // les trois lignes du plafond (uTubes : leur écart, leur hauteur, d'où à où), dans le repère de la porte
  vec2 dP = vMo.xz - uPorte.xy; vec3 q = vec3(dP.x * uPorte.w - dP.y * uPorte.z, vMo.y, dP.x * uPorte.z + dP.y * uPorte.w), r = vec3(rP.x * uPorte.w - rP.z * uPorte.z, rP.y, rP.x * uPorte.z + rP.z * uPorte.w);
  if (r.y > .05 && b > .3) { float t = (uTubes.y - q.y) / r.y, g = .05 + roughnessFactor * (.1 + .3 * t), m = 0.; vec2 h = q.xz + r.xz * t; for (int i = -1; i < 2; i++) m += smoothstep(g, 0., abs(h.x - float(i) * uTubes.x)); s += uCSpot * m * smoothstep(uTubes.z - g, uTubes.z + g, h.y) * (1. - smoothstep(uTubes.w - g, uTubes.w + g, h.y)) * (.05 + .9 * f) * b * (.5 / g); }
  reflectedLight.directSpecular = s;
}
#undef RE_IndirectDiffuse
`; // (sans quoi le liseré de lumière des joueurs, personnage.js, chercherait les lampes de la scène)
/** Éclaire une matière Standard par la lumière L ({ uHaut, uBas… }) au lieu des lampes de la scène. */
function parSondes(mat, L) {
  const avant = mat.onBeforeCompile, cle = mat.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? () => '' : mat.customProgramCacheKey;
  mat.onBeforeCompile = (s, r) => {
    avant?.call(mat, s, r); Object.assign(s.uniforms, L);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMo;').replace('#include <project_vertex>', '#include <project_vertex>\nvMo = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMo; uniform vec3 uHaut, uBas, uDir, uCouleur, uSpot, uCSpot, uOeil; uniform vec4 uPorte, uTubes;')
      .replace('#include <lights_fragment_begin>', '').replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', LUMIERE);
  };
  mat.customProgramCacheKey = () => `${cle.call(mat)}|sondes-v1`; mat.fog = false; return mat;
}

// ── les formes, une fois pour toutes les boutiques ──
let modele = null;
/** Le footballeur du jeu, au repos puis les bras baissés : son maillot, ses chaussures. */
function patron() {
  modele ??= creerJoueur({ apparence: null, tenue: 'marbre', packs: [], teteFine: false }).then((p) => {
    let maillot = null, chaussures = null; p.corps.traverse((o) => { if (!o.isSkinnedMesh) return; if (/shoe/i.test(o.name)) chaussures = o; if (/shirt/i.test(o.name)) maillot = o; });
    p.racine.position.set(0, 0, 0); p.poser(POSES.portrait, 1); p.racine.updateMatrixWorld(true); return { maillot, matiere: maillot.material, relief: chaussures.material.normalMap ?? null, buste: buste(maillot), paire: paire(chaussures.geometry) };
  }).catch((e) => { modele = null; throw e; });
  return modele;
}
const ranger = (pos, nor, uv, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (uv) g.setAttribute('uv', uv.clone()); g.setIndex(ix); return g; };
/**
 * Le maillot tel qu'il tombe quand les bras sont baissés, figé. La pièce du modèle porte aussi les avant-bras : au repos (les
 * bras en croix), tout ce qui est au-delà du bout de la manche ; on les retire. Son col est au-dessus de l'origine, son bas à 0.
 */
function buste(o) {
  const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), sortir = (v, i) => o.applyBoneTransform(i, v).applyMatrix4(o.matrixWorld);
  for (let i = 0; i < n; i++) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(N, i).multiplyScalar(0.002).add(a); sortir(a, i); sortir(b, i).sub(a).normalize(); a.toArray(p, i * 3); b.toArray(q, i * 3); }
  const ix = [], m = g.index ? g.index.count : n, v = (k) => (g.index ? g.index.getX(k) : k); for (let k = 0; k < m; k += 3) { const t = [v(k), v(k + 1), v(k + 2)]; if (Math.min(...t.map((i) => Math.abs(P.getX(i)))) < 0.366) ix.push(...t); }
  let y0 = 9, y1 = -9, zc = 0, nb = 0; const vus = new Set(ix); for (const i of vus) { y0 = Math.min(y0, p[i * 3 + 1]); if (Math.abs(p[i * 3]) < 0.05) y1 = Math.max(y1, p[i * 3 + 1]); } for (const i of vus) if (p[i * 3 + 1] > y1 - 0.03 && Math.abs(p[i * 3]) < 0.08) { zc += p[i * 3 + 2]; nb++; }
  zc /= nb || 1; for (let i = 0; i < n; i++) { p[i * 3 + 1] -= y0; p[i * 3 + 2] -= zc; } const r = ranger(p, q, g.attributes.uv, ix); r.userData.col = y1 - y0; return r;
}
/** Les deux chaussures du modèle, séparées, la pointe devant (+z), la semelle à 0 : l'une posée, l'autre appuyée dessus. */
function paire(g) {
  const P = g.attributes.position, n = g.index ? g.index.count : P.count, v = (k) => (g.index ? g.index.getX(k) : k), moities = [[], []]; for (let k = 0; k < n; k += 3) { const t = [v(k), v(k + 1), v(k + 2)]; moities[P.getX(t[0]) + P.getX(t[1]) + P.getX(t[2]) < 0 ? 0 : 1].push(...t); }
  return moities.map((ix) => { const r = g.clone(); for (const k of Object.keys(r.attributes)) if (!['position', 'normal', 'uv'].includes(k)) r.deleteAttribute(k); r.setIndex(ix); const b = new THREE.Box3(), a = new THREE.Vector3(); for (const i of new Set(ix)) b.expandByPoint(a.fromBufferAttribute(P, i)); const c = b.getCenter(new THREE.Vector3()); r.translate(-c.x, -b.min.y, -c.z); r.userData.taille = b.getSize(new THREE.Vector3()); return r; });
}

/**
 * Garnit la boutique q (maisons-vue.js : sa pièce est montée dans le groupe g). Rend { voir, avancer, eclairer, liberer } ; les
 * produits arrivent un par un, sans arrêter le jeu.
 */
export function garnir(q, g, { reduit = false } = {}) {
  const liste = enVente(q.mission), rangs = [], C = cube(), O = { haut: [0, 0, 0], bas: [0, 0, 0], dir: [0, 1, 0], couleur: [0, 0, 0] }, J = [0, 0, 0], a = new THREE.Vector3(), jetable = [], T = q.atelier.cadre.tubes, chaud = new THREE.Color(SPOT.couleur); let fini = false, tour = 0;
  const gOmbre = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ombre = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; void main() { gl_FragColor = vec4(0., 0., 0., .7 * pow(max(0., 1. - length(vU)), 1.4)); }' }); jetable.push(gOmbre, ombre);
  const garder = (o) => { jetable.push(o); return o; }, maille = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  async function poser(objet, k) {
    const M = q.atelier.marques[`produit${k}`], F = await patron(); if (fini) return; const L = { uHaut: v3(), uBas: v3(), uDir: v3(0, 1, 0), uCouleur: v3(), uSpot: v3(), uCSpot: v3(), uOeil: v3(), uPorte: { value: new THREE.Vector4() }, uTubes: { value: new THREE.Vector4(T.ecart, T.h, T.z0, T.z1) } }, r = { objet, x: M.x, z: M.z, L, tourne: new THREE.Group() };
    const mat = (c, rugueux) => garder(parSondes(new THREE.MeshStandardMaterial({ color: c, roughness: rugueux, metalness: 0 }), L)), metal = mat(NOIR, 0.35);
    if (objet.rayon === 'maillot') {
      const m = garder(parSondes((await maillotPour(F.maillot, F.matiere, { tenue: objet.tenue, peau: new THREE.Color('#2b2b2e'), numero: 27 }).catch(() => null)) ?? F.matiere.clone(), L)); if (fini) return; m.side = THREE.DoubleSide; m.roughness = 0.86; const h = F.buste.userData.col, pied = 0.2;
      r.tourne.add(maille(F.buste, m, 0, pied, 0), maille(garder(new THREE.CylinderGeometry(0.052, 0.062, 0.12, 24)), metal, 0, pied + h - 0.02, 0), maille(garder(new THREE.CylinderGeometry(0.056, 0.056, 0.012, 24)), mat('#c9a878', 0.3), 0, pied + h + 0.046, 0), maille(garder(new THREE.CylinderGeometry(0.013, 0.013, pied + 0.3, 12)), metal, 0, (pied + 0.3) / 2, 0), maille(garder(new THREE.CylinderGeometry(0.13, 0.135, 0.014, 40)), metal, 0, 0.007, 0));
    } else {
      const m = mat(objet.couleur, 0.34); m.normalMap = F.relief; const [A, B] = F.paire, e = 0.44 / A.userData.taille.z, h = A.userData.taille.y * e, l = A.userData.taille.x * e, p = maille(A, m, -l * 0.42, 0, 0.02), s = maille(B, m, l * 0.62, 0, -0.03); for (const c of [p, s]) c.scale.setScalar(e);
      // (la seconde est appuyée sur la première, sur le flanc : on voit sa semelle)
      p.rotation.y = 0.16; s.rotation.set(0, -0.5, -1.02, 'YXZ'); s.position.y = h * 0.34; r.tourne.add(p, s);
    }
    const o = maille(gOmbre, ombre, 0, 0.002, 0), t = objet.rayon === 'maillot' ? 0.44 : 0.62; o.scale.set(t, 1, t); const pose = new THREE.Group(); pose.position.set(M.x, M.y, M.z); pose.add(o, r.tourne); r.pose = pose; g.add(pose); rangs.push(r); if (r.oeil) eclairerUn(r);
  }
  (async () => { for (const [k, o] of liste.entries()) { if (fini) return; await poser(o, k).catch(() => {}); await respirer(); } })();

  /** La lumière d'un socle : les sondes tout près, du côté de la rue (celle d'à côté est dans le socle), et son spot. */
  function eclairerUn(r) {
    const U = q.vue.U, L = r.L, tourner = (v, o) => o.set(v[0] * q.nz + v[2] * q.nx, v[1], -v[0] * q.nx + v[2] * q.nz); ajuster(q.vue.lire(r.x, r.z + 0.7, U.uJour.value.toArray(J), U.uForceL.value, C), O); L.uHaut.value.fromArray(O.haut); L.uBas.value.fromArray(O.bas); L.uCouleur.value.fromArray(O.couleur).multiplyScalar(0.6); tourner(O.dir, L.uDir.value);
    const s = SPOT.de(r.x, r.z), y = 0.86 + (r.objet.rayon === 'maillot' ? 0.45 : 0.16), d = [s[0] - r.x, s[1] - y, s[2] - r.z], l = Math.hypot(...d); tourner(d.map((v) => v / l), L.uSpot.value); L.uCSpot.value.set(chaud.r, chaud.g, chaud.b).multiplyScalar((SPOT.force / (l * l + 0.03)) * U.uForceL.value); g.getWorldPosition(a); L.uPorte.value.set(a.x, a.z, q.nx, q.nz);
  }
  return {
    /** Le produit devant lequel on est ((x, z) dans le repère de la porte), ou null. */
    voir(x, z) { let b = null, d = PORTEE; for (const r of rangs) { const l = Math.hypot(x - r.x, z - r.z); if (l < d) { d = l; b = r.objet; } } return b; },
    avancer(dt) { if (!reduit) tour += dt * 0.42; for (const [k, r] of rangs.entries()) r.tourne.rotation.y = tour + (r.objet.rayon === 'maillot' ? Math.sin(k * 2.4) * 0.5 : k * 1.1); },
    eclairer(cam) { for (const r of rangs) { r.L.uOeil.value.copy(cam.position); r.oeil = true; eclairerUn(r); } },
    get produits() { return rangs; }, liberer() { fini = true; for (const r of rangs) r.pose.removeFromParent(); for (const o of jetable) o.dispose(); },
  };
}
