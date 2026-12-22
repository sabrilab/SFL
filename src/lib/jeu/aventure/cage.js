// La cage de rue (22/12/2026, Sabri : « le gameplay, il doit être unifié partout […] mais aussi dans les mini-jeux »). Le un
// contre un se joue sur le terrain de rue du moteur des matchs (sim/constantes.js, TERRAINS.rue) : la cage est ce terrain, au
// centimètre. Là où la balle rebondit, on voit un mur ; là où elle meurt, un filet.
//
//   le sol      une résine peinte aux couleurs de la ville, le symbole BOLA au rond central ;
//   les murs    un bandeau noir (BOLA et le nom du lieu), des barreaux jusqu'à 1,60 m, puis un filet noir à grosses mailles ;
//               en haut des barreaux court un fil de lumière, qui s'allume avec la rue et luit dans la résine ;
//   les portes  au milieu des longs : ouvertes dans la ville, fermées pendant le duel. Le fond derrière le joueur s'efface
//               alors : la caméra est là (duel-vue.js).
//
// Le repère du groupe est celui du moteur : x d'un mur à l'autre, z dans la longueur, le joueur attaque vers −z (duel.js,
// reperes : une rotation pure de celui de la ville). Tout est dessiné ici, aucun fichier.
import * as THREE from 'three';
import { TERRAINS } from '../sim/constantes.js';
import { creerPetitBut } from '../rendu/petit-but.js';
import { reperes } from './duel.js';
import { eclairer, eclairerCorps } from './lumiere.js';
import { peindreLogo, LOGO } from './logo.js';
import { toile, souder } from './matieres.js';
import { matiereObjets, bte } from './mobilier.js';
import { matMaille, maillage, coudre } from './terrains.js';

const T = TERRAINS.rue, X = T.Tl / 2, Z = T.TL / 2, LB = T.L / 2, DUR = T.panneau, HAUT = T.panneau + T.filet;
const PORTE = 0.8, LINTEAU = 2.3, BAS = 0.62, MOTIF = 9.9; // la demi-largeur et la hauteur des portes, le bandeau, sa longueur avant de se répéter
const NOIR = '#0d0e10', ACIER = '#17191c', BLANC = '#f1f1ed', FIL = [7.4, 8, 8.8];
/** La peinture de chaque ville : [le jeu, devant les buts] (linéaire). */
const PEINTURE = { nord: [[0.052, 0.056, 0.064], [0.235, 0.062, 0.042]], rio: [[0.016, 0.105, 0.088], [0.52, 0.3, 0.035]], tokyo: [[0.03, 0.04, 0.105], [0.42, 0.045, 0.035]] };

/** Le symbole du rond central (un masque), et le bandeau des murs, avec le nom du lieu. */
function peindreSymbole() { const [c, g] = toile(512, 512), l = (512 / 112.4) * 1000 * 0.98; peindreLogo(g, 256 - (73.2 * l) / 1000, 256 - (159.7 * l) / 1000, l, '#fff', { symbole: true }); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }
function peindreBandeau(lieu) {
  const [c, g] = toile(2048, 112), h = 58, logo = (x, k = 1) => { const l = (h * k) / LOGO; peindreLogo(g, x, 56 - (h * k) / 2, l, '#f4f4f0'); return l; }; g.fillStyle = NOIR; g.fillRect(0, 0, 2048, 112); g.fillStyle = '#f4f4f0'; g.textBaseline = 'middle';
  let t = 62; do g.font = `800 ${t -= 2}px Inter, Arial, sans-serif`; while (g.measureText(lieu).width > 760); const L = g.measureText(lieu).width, pas = (2048 - 2 * (h / LOGO) - L) / 3; logo(pas / 2); g.fillText(lieu, pas * 1.5 + h / LOGO, 58); logo(pas * 2.5 + h / LOGO + L);
  const x = new THREE.CanvasTexture(c); x.wrapS = THREE.RepeatWrapping; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x;
}

function matiereSol(monde, symbole, { ux, uz }) {
  const mat = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), [a, b] = PEINTURE[monde], propres = { cA: { value: new THREE.Vector3(...a) }, cB: { value: new THREE.Vector3(...b) }, tSymbole: { value: symbole }, uAxe: { value: new THREE.Vector2(ux, uz) } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, propres); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vP; uniform vec3 cA, cB; uniform sampler2D tSymbole; uniform vec2 uAxe;
      float trait(float d, float w, float aa) { return smoothstep(w + aa, w - aa, abs(d)) * min(1., w / aa); }`)
      .replace('#include <color_fragment>', `
      vec2 p = vP, m = abs(p); float dist = length(vMo - cameraPosition), aa = clamp(max(fwidth(p.x), fwidth(p.y)) * .8, .003, 1.2), net = 1. - smoothstep(5., 30., dist); vec4 g1 = texture2D(tBruit, vMo.xz / 1.9), g2 = texture2D(tBruit, vMo.xz / 7.7 + .31), g3 = texture2D(tBruit, vMo.xz / 31. + .77);
      float dB = length(vec2(p.x, m.y - ${LB.toFixed(1)})), dC = length(p), fond = smoothstep(${LB.toFixed(1)} - aa, ${LB.toFixed(1)} + aa, m.y); const float w = .038;
      vec3 c = mix(cA, cB, smoothstep(2.75 + aa, 2.75 - aa, dB)); c = mix(c, cA * .5, max(fond, smoothstep(1.75 + aa, 1.75 - aa, dC)));
      // les lignes : les deux lignes de but, la ligne du milieu, les bords, les arcs, le rond et son symbole
      float dans = step(m.y, ${LB.toFixed(1)} + w), l = trait(m.y - ${LB.toFixed(1)}, w, aa) * step(m.x, 4.44 + w); l = max(l, trait(p.y, w, aa) * step(1.75, dC) * step(m.x, 4.44)); l = max(l, trait(m.x - 4.44, w, aa) * dans); l = max(l, trait(dB - 2.75, w, aa) * step(m.y, ${LB.toFixed(1)})); l = max(l, trait(dC - 1.75, w, aa));
      vec2 uS = vec2(p.x, -p.y) / 2.5 + .5; if (max(abs(uS.x - .5), abs(uS.y - .5)) < .5) l = max(l, texture2D(tSymbole, uS).a);
      // la peinture vit : usée où l'on joue, salie au pied des murs, le grain, des traces de semelles
      float use = smoothstep(.56, .82, g2.g * .55 + g3.g * .45), bord = min(${X.toFixed(1)} - m.x, ${Z.toFixed(1)} - m.y), trace = smoothstep(.60, .74, g2.r) * smoothstep(.45, .8, texture2D(tBruit, p * vec2(.21, .9)).g);
      c = mix(c, vec3(.118, .116, .112), use * .34 + .06 * g1.g); c = mix(c, vec3(.70, .70, .66), l * (1. - use * .42) * (1. - .42 * smoothstep(.58, .8, g1.g * .6 + g2.g * .4))); c *= (.86 + .26 * g3.g) * (1. + (g1.r - .5) * .34 * net) * (.70 + .30 * smoothstep(0., .45, bord)) * (1. - .28 * trace * net);
      c *= (1. - dePres(vMo.xz).a * .3) * (1. - .28 * uMouille); diffuseColor.rgb = c;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 v2 = normalize(vMo - cameraPosition), r2 = reflect(v2, vec3(0., 1., 0.)); float F = pow(1. - clamp(-v2.y, 0., 1.), 5.);
        if (uMouille > .01) { vec3 ce = cielVers(r2); if (aReflet > .01 && dist < 80.) { vec4 q = mReflet * vec4(vMo, 1.); vec2 e = q.xy / q.w + (g1.rg - .5) * .018; vec3 a = vec3(0.); for (int k = 0; k < 5; k++) a += texture2D(tReflet, e + vec2(0., (float(k) - 2. + g1.b) * .011)).rgb; ce = mix(ce, a * .2, aReflet); } totalEmissiveRadiance += ce * (.025 + .55 * F) * uMouille; }
        // le fil de lumière des murs luit dans la résine : on le cherche au bout du rayon réfléchi
        if (uAllume > .02) { vec2 d = vec2(-uAxe.y * r2.x + uAxe.x * r2.z, -uAxe.x * r2.x - uAxe.y * r2.z), t = (vec2(${X.toFixed(1)}, ${Z.toFixed(1)}) * sign(d) - p) / (d + sign(d) * 1e-3), y = r2.y * t, o = abs(vec2(p.y + d.y * t.x, p.x + d.x * t.y)), g = .05 + .07 * t * (.6 + g1.r * .8);
          vec2 k2 = (y - ${(DUR + 0.08).toFixed(2)}) / g, h = exp(-k2 * k2) * step(o, vec2(${Z.toFixed(1)}, ${X.toFixed(1)})) / (1. + t * .55); totalEmissiveRadiance += vec3(.84, .92, 1.) * (h.x + h.y) * uAllume * mix(.22, .9, uMouille) * (.25 + 1.6 * F); } }`);
  };
  mat.customProgramCacheKey = () => 'bola-cage-sol-v1'; return mat;
}
/** Le bandeau : ses lettres s'allument avec la rue. */
function matiereBandeau(map) { const mat = new THREE.MeshLambertMaterial({ map }); mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += max(diffuseColor.rgb - .02, 0.) * uAllume * .8;'); }; mat.customProgramCacheKey = () => 'bola-cage-bandeau-v1'; return mat; }

/** place : { x, z, ux, uz } dans le repère de la ville. */
export function creerCage({ place, lieu, monde, U }) {
  const R = reperes(place), groupe = new THREE.Group(), neuf = () => ({ dur: [], barreaux: [], filet: [], bandeau: [] }); groupe.name = 'cage'; groupe.position.set(place.x, 0, place.z); groupe.rotation.y = R.a;
  const symbole = peindreSymbole(), bande = peindreBandeau(lieu), fer = eclairer(matiereObjets(), U), mailles = [eclairer(matMaille(0), U), eclairer(matMaille(2), U)], mBande = eclairer(matiereBandeau(bande), U), mSol = eclairer(matiereSol(monde, symbole, place), U);
  /** Un mur de (x0, z0) à (x1, z1), dehors du côté (nx, nz) ; l : ses poteaux, à tant de mètres du départ. */
  const mur = (q, x0, z0, x1, z1, nx, nz, l) => {
    const L = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / L, tz = (z1 - z0) / L, P = (t, y, e) => [x0 + tx * t + nx * e, y, z0 + tz * t + nz * e], ry = Math.atan2(-tz, tx), barre = (y, h, p, e, c) => q.dur.push(bte(L, h, p, ...P(L / 2, y, e), c, ry));
    barre(BAS / 2 + 0.02, BAS - 0.04, 0.05, 0.03, NOIR); barre(BAS + 0.012, 0.024, 0.056, 0.03, BLANC); barre(DUR + 0.03, 0.06, 0.06, 0.035, ACIER); barre(DUR + 0.076, 0.03, 0.03, 0.02, FIL); barre((DUR + HAUT) / 2 + 0.1, 0.035, 0.035, 0.04, ACIER); for (const t of l) q.dur.push(bte(0.07, HAUT, 0.07, ...P(t, HAUT / 2, 0.08), ACIER, ry));
    q.barreaux.push(maillage(P(0, BAS, 0.03), P(L, BAS, 0.03), P(L, DUR, 0.03), P(0, DUR, 0.03), 0.11, '#2a2d31')); q.filet.push(maillage(P(0, DUR, 0.04), P(L, DUR, 0.04), P(L, HAUT, 0.04), P(0, HAUT, 0.04), 0.14, '#0e0f11'));
    // le bandeau se lit des deux côtés, de gauche à droite pour celui qui le regarde
    for (const [e, k] of [[0.002, 1], [0.058, -1]]) { const droit = (tx * -nz + tz * nx) * k > 0, a = droit ? 0 : L, b = L - a, u = L / MOTIF, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([P(a, 0.05, e), P(b, 0.05, e), P(b, BAS - 0.02, e), P(a, 0.05, e), P(b, BAS - 0.02, e), P(a, BAS - 0.02, e)].flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, 1, 0, 0, u, 1, 0, 1], 2)); g.computeVertexNormals(); q.bandeau.push(g); }
  };
  const poser = (q, parent) => { const F = new THREE.Mesh(souder(q.dur), fer); F.castShadow = F.receiveShadow = true; parent.add(F); for (const [l, m, no] of [[q.bandeau, mBande, 0], [q.barreaux, mailles[0], 3], [q.filet, mailles[1], 4]]) if (l.length) { const o = new THREE.Mesh(coudre(l), m); o.renderOrder = no; o.receiveShadow = !no; parent.add(o); } };
  const fixe = neuf(), murs = [], fond = new THREE.Group();
  for (const s of [-1, 1]) {
    const x = s * X, L = Z - PORTE; mur(fixe, x, -Z, x, -PORTE, s, 0, [2.3, 4.6, 6.9]); mur(fixe, x, PORTE, x, Z, s, 0, [L - 6.9, L - 4.6, L - 2.3]);
    // la porte : son cadre blanc, le filet au-dessus ; les lisses passent d'un bout à l'autre
    const e = x + s * 0.035; for (const z of [-PORTE, PORTE]) fixe.dur.push(bte(0.09, LINTEAU, 0.09, e, LINTEAU / 2, z, BLANC), bte(0.07, HAUT - LINTEAU, 0.07, e + s * 0.04, (HAUT + LINTEAU) / 2, z, ACIER)); fixe.dur.push(bte(0.09, 0.09, 2 * PORTE + 0.09, e, LINTEAU, 0, BLANC), bte(0.06, 0.06, 2 * Z + 0.1, e, HAUT, 0, ACIER)); fixe.filet.push(maillage([e, LINTEAU, -PORTE], [e, LINTEAU, PORTE], [e, HAUT, PORTE], [e, HAUT, -PORTE], 0.14, '#0e0f11'));
    // aux quatre coins, un poteau plus fort, son trait de lumière, son projecteur ; un projecteur au-dessus de chaque porte
    for (const z of [-Z, Z]) { const k = Math.sign(z); fixe.dur.push(bte(0.13, HAUT + 0.1, 0.13, x + s * 0.06, (HAUT + 0.1) / 2, z + k * 0.06, ACIER), bte(0.03, HAUT - DUR - 0.2, 0.03, x - s * 0.02, (HAUT + DUR) / 2 + 0.04, z - k * 0.02, FIL)); }
    for (const [z, a] of [[-Z, s * 0.8], [0, 0], [Z, -s * 0.8]]) { const cx = -s * Math.cos(a), cz = s * Math.sin(a); fixe.dur.push(bte(0.14, 0.26, 0.56, x + s * 0.04, HAUT + 0.24, z, '#24272a', a), bte(0.02, 0.2, 0.48, x + s * 0.04 + cx * 0.08, HAUT + 0.24, z + cz * 0.08, [9, 9.6, 10.4], a)); }
    for (let z = -Z; z <= Z + 0.01; z += 0.45) if (Math.abs(z) > PORTE + 0.1) murs.push(R.versVille(x + s * 0.05, z)); for (let k = -X; k <= X + 0.01; k += 0.46) murs.push(R.versVille(k, s * (Z + 0.05)));
  }
  const loin = neuf(), pres = neuf(), poteaux = [2.3, 4.6, 6.9]; mur(loin, -X, -Z, X, -Z, 0, -1, poteaux); mur(pres, -X, Z, X, Z, 0, 1, poteaux); for (const [q, s] of [[loin, -1], [pres, 1]]) q.dur.push(bte(2 * X + 0.1, 0.06, 0.06, 0, HAUT, s * (Z + 0.035), ACIER));
  poser(fixe, groupe); poser(loin, groupe); poser(pres, fond); groupe.add(fond);
  // les battants : un bas plein, des barreaux, le fil de lumière ; ils s'ouvrent vers la rue
  const battants = [-1, 1].map((s) => { const b = new THREE.Group(), l = 2 * PORTE - 0.06, q = neuf(); q.dur.push(bte(0.045, BAS - 0.06, l, 0, BAS / 2 + 0.02, -l / 2, NOIR), bte(0.05, 0.024, l, 0, BAS + 0.012, -l / 2, BLANC), bte(0.03, 0.03, l, -s * 0.012, DUR + 0.076, -l / 2, FIL), bte(0.05, 0.05, l, 0, LINTEAU - 0.09, -l / 2, BLANC)); for (const z of [0, -l]) q.dur.push(bte(0.05, LINTEAU - 0.1, 0.05, 0, LINTEAU / 2, z, BLANC)); q.barreaux.push(maillage([0, BAS, 0], [0, BAS, -l], [0, LINTEAU - 0.1, -l], [0, LINTEAU - 0.1, 0], 0.11, '#2a2d31')); poser(q, b); b.position.set(s * (X + 0.035), 0, PORTE - 0.03); b.userData.s = s; groupe.add(b); return b; });
  const buts = [-1, 1].map((s) => { const b = creerPetitBut(); b.position.z = s * LB; b.rotation.y = s > 0 ? 0 : Math.PI; eclairerCorps(b, U); groupe.add(b); return b; }); for (const s of [-1, 1]) for (const c of [-1, 1]) for (const d of [0, 0.4]) murs.push(R.versVille(c * 1.2, s * (LB + d)));
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(2 * X + 0.12, 2 * Z + 0.12, 6, 12).rotateX(-Math.PI / 2), mSol); sol.position.y = 0.04; sol.receiveShadow = true; groupe.add(sol);
  groupe.traverse((o) => { if (o !== sol) o.layers.enable(1); });
  let ouvre = 1, voulu = 1; const ouvrir = () => { for (const b of battants) b.rotation.y = -b.userData.s * 1.78 * ouvre * ouvre * (3 - 2 * ouvre); }; ouvrir();
  return {
    groupe, buts, murs, lampes: [-6.6, 0, 6.6].map((z) => ({ ...R.versVille(0, z), r: 8.6, c: [2.4, 2.55, 2.8] })),
    /** À quelle distance de la cage est ce point (0 : dedans). */
    distance(x, z) { const q = R.versCage(x, z); return Math.hypot(Math.max(0, Math.abs(q.x) - X), Math.max(0, Math.abs(q.z) - Z)); },
    /** Devant une porte, dehors, face à la cage : celle du côté de ce point, si la rue y est libre. */
    sortie(x, z, solide) { const c = R.versCage(x, z).x < 0 ? -1 : 1; for (const s of [c, -c]) { const p = R.versVille(s * (X + 1.6), 0); if (!solide.hauteur(p.x, p.z)) return { ...p, cap: Math.atan2(place.x - p.x, place.z - p.z) }; } return null; },
    /** Le duel commence : les portes se ferment, le fond derrière le joueur s'efface. */
    jouer(v) { voulu = v ? 0 : 1; fond.visible = !v; },
    maj(dt, vue) { groupe.visible = vue; if (ouvre !== voulu) { ouvre = voulu > ouvre ? Math.min(1, ouvre + dt * 1.6) : Math.max(0, ouvre - dt * 2.2); ouvrir(); } },
    liberer() { groupe.traverse((o) => o.geometry?.dispose()); symbole.dispose(); bande.dispose(); for (const m of [fer, ...mailles, mBande, mSol]) m.dispose(); },
  };
}
