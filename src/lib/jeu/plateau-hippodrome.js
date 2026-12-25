// Le city de l'hippodrome de Marcq-en-Barœul : un second décor pour Bola 27 (15/12/2026, Sabri, vocal : « garder le
// même terrain […] sauf que tu le fais à l'hippodrome de Marcq. À l'hippodrome, il y a deux terrains, et c'est le premier
// quand tu arrives. […] Tu laisses le terrain pareil. À la rigueur, tu mets les barricades, c'est tout. Et la balle, elle
// sort »). Là où la SFL joue le dimanche.
//
// Le terrain de jeu ne change pas (DIM : les lignes à 30 × 18 m, le gazon synthétique jusqu'à 32 × 20 m, les buts de
// foot à cinq, les mêmes fibres) ; à la place des panneaux et du filet de la salle, des barrières d'un mètre (la balle
// passe par-dessus : sim/ballon.js, barriere, BARRIERE). Autour, le lieu tel qu'il est, à l'échelle :
//   - la place du city : le premier des deux petits terrains synthétiques de l'intérieur de l'hippodrome, le plus près
//     du passage qui traverse la piste depuis le parking (OpenStreetMap, chemin 1391976630 ; orthophoto de l'IGN) ;
//   - la piste des courses (sable fibré sombre, puis l'anneau en herbe, lices blanches), les grands terrains voisins
//     (foot et rugby en herbe, rugby synthétique, leurs mâts d'éclairage et leurs poteaux), le second city au fond,
//     les allées, le parking, la tribune de l'hippodrome, les maisons de briques de Marcq et les arbres
//     (hippodrome-donnees.js, tiré d'OpenStreetMap par tools/bola27/hippodrome/donnees.py) ;
//   - un dimanche de décembre vers 14 h : soleil bas du sud-sud-ouest, derrière la caméra de la télé, stratocumulus.
// Deuxième passe (15/12, Sabri : « améliore drastiquement la map de Marcq ») : sols vivants (plaques sèches de
// décembre, solVivant), arbres en trois silhouettes (feuillus de fin d'automne, peupliers, conifères) et leurs ombres
// longues peintes au sol, maisons à deux pans et fenêtres dessinées par le shader, la tribune (gradins, auvent),
// l'horizon de la métropole (deux bandes peintes), bancs et poubelles derrière la barrière.
// Troisième passe (15/12, Sabri : « faut que ça soit beaucoup plus réaliste ») : le soleil projette de vraies ombres sur
// le city, un soleil plus franc et un ciel moins fort, les flaques de décembre sur le bitume.
// Quatrième passe (22/12, Bola : « un réalisme digne de Unreal Engine avec Fortnite […] il faut que tu rebosses les
// shaders », « des maps aussi ») : la pelouse de rendu/pelouse.js (la même matière qu'au Stade BOLA, à la couleur d'un
// synthétique usé), l'ombre des joueurs calculée os par os (rendu/capsules.js), celle du décor fixe cuite une fois au
// chargement (ombreFixe) ; un soleil d'hiver bas et doré (SOLEIL, CIEL, REBOND, lus aussi par les joueurs :
// rendu/lumiere.js), un vrai ciel à cumulus (ciel.webp, cuit par tools/bola27/hippodrome/ciel.mjs avec le même soleil),
// une brume qui bleuit les lointains ; les arbres du mode histoire (aventure/arbres.js), des haies et des grilles
// blanches. Moins d'appels de dessin et de triangles qu'avant : c'est aussi la passe d'optimisation des téléphones.
// Le repère est celui du plateau : x le long du terrain (buts à ±15 m), z en travers, la caméra de la télé du côté z < 0
// (le côté de la piste et du passage, d'où l'on arrive).
//
// L'API est celle de creerPlateau (plateau.js) pour ce que le jeu en lit : { scene, camera, renderer, image,
// emplacements, rendre, majTemps, temps, majOmbres, majReflets, logos, DIM, lyres, flashs } ; en plus, arrivee(u) : le plan de l'arrivée au terrain (u de 0 à 1), lu par match.js pendant l'intro. Tout ce qui est hors
// du city est dans le groupe « st_salle » : la réalité augmentée (rendu/ar.js) le cache comme la salle du plateau.
//
// Coût : le décor fixe est fusionné par matière (une douzaine d'appels de dessin, plus les arbres et les poteaux
// instanciés), sans texture lourde (des toiles peintes ici, 512 px au plus, sauf le gazon du terrain).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { DIM, svgImage } from "./plateau.js";
import { creerImage, poserTon } from "./rendu/image.js";
import { creerCapsules } from "./rendu/capsules.js";
import { creerPelouse, ombreFixe } from "./rendu/pelouse.js";
import { champ, coudre, creerChamp } from "./rendu/champ.js";
// (22/12 : les arbres du mode histoire, les mêmes ici et dans les rues de Marcq)
import { essences, matiereArbres } from "./aventure/arbres.js";
import { appliquer, creerLumiere, eclairer } from "./aventure/lumiere.js";
import { ambiance } from "./aventure/temps.js";
import { BATIMENTS, CHEMINS, ARBRES, TERRAINS, PISTES, PARKINGS, HAIES } from "./hippodrome-donnees.js";

// la barrière du city (la même hauteur que la simulation : sim/constantes.js, BARRIERE.h)
export const BARRIERE_H = 1.0;

const QUALITES = {
  jeu: { couches: 0, carte: 768, ombres: false, tailleOmbre: 1024, fxaa: true, arbres: 0.55, msaa: 0 },
  jeuTel: { couches: 5, carte: 1024, ombres: true, tailleOmbre: 1024, fxaa: true, arbres: 0.8, msaa: 0 },
  jeuPlein: { couches: 7, carte: 1536, ombres: true, tailleOmbre: 2048, fxaa: true, arbres: 1, msaa: 0 },
  jeuUltra: { couches: 9, carte: 2048, ombres: true, tailleOmbre: 4096, fxaa: false, arbres: 1, msaa: 4 },
};

const pause = () => new Promise((r) => setTimeout(r, 0));
function alea(graine) { let s = graine >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function toile(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function texDe(c, rep = 1) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; }
const paires = (a, de = 0) => { const p = []; for (let i = de; i + 1 < a.length; i += 2) p.push([a[i], a[i + 1]]); return p; };

// ---------------------------------------------------------------- les toiles
/** Une matière de sol (herbe, sable, bitume) : un bruit à deux échelles, qui se répète sans se voir. */
function peindreSol(base, ecart, graine, taches = 0) {
  const n = 256; const [c, g] = toile(n, n); const r = alea(graine);
  g.fillStyle = base; g.fillRect(0, 0, n, n);
  const d = g.getImageData(0, 0, n, n), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const v = (r() - 0.5) * ecart; p[i] += v; p[i + 1] += v * 1.05; p[i + 2] += v * 0.8; }
  g.putImageData(d, 0, 0);
  for (let k = 0; k < taches; k++) { const x = r() * n, y = r() * n, rr = 6 + r() * 24, gr = g.createRadialGradient(x, y, 0, x, y, rr);
    const a = r() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,250,220,0.06)"; gr.addColorStop(0, a); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr;
    for (const [ox, oy] of [[0, 0], [-n, 0], [n, 0], [0, -n], [0, n]]) { g.save(); g.translate(ox, oy); g.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); g.restore(); } }
  return c;
}
/**
 * (22/12, Bola : « les grilles de l'extérieur dans l'hippodrome de Marcq, elles sont blanches » ; d'après les photos des
 * journées) Le treillis soudé d'un panneau de 2,5 m : des fils verticaux tous les 5 cm et quatre doubles fils en travers.
 * Une carte d'opacité, lissée au loin : de près des fils, de loin un voile blanc à travers lequel on voit l'herbe.
 */
function peindreTreillis() {
  const [c, g] = toile(512, 128); g.fillStyle = "#000"; g.fillRect(0, 0, 512, 128); g.fillStyle = "#fff";
  for (let k = 0; k < 50; k++) g.fillRect(k * 10.24 + 4.3, 0, 1.7, 128);
  for (const y of [5, 44, 83, 122]) { g.fillRect(0, y - 3, 512, 1.6); g.fillRect(0, y + 2, 512, 1.6); }
  return c;
}
/** Une bâche sur la barrière : le logo en blanc sur noir. */
function peindreBache(im, w = 1024, h = 256) {
  const [c, g] = toile(w, h); g.fillStyle = "#070707"; g.fillRect(0, 0, w, h);
  const hh = h * 0.5, ww = hh * im.width / im.height; g.drawImage(im, (w - ww) / 2, (h - hh) / 2, ww, hh);
  g.fillStyle = "#d8d8d8"; for (const [x, y] of [[14, 14], [w - 26, 14], [14, h - 26], [w - 26, h - 26]]) g.fillRect(x, y, 12, 12); // les œillets
  return c;
}

/** Une tache douce (blanc, alpha en cloche) : les ombres portées peintes au sol. */
function peindreTache() {
  const n = 64; const [c, g] = toile(n, n); const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.55, "rgba(255,255,255,0.75)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, n, n); return c;
}
/** Une bande d'horizon (la métropole lilloise derrière les arbres de Marcq) : des houppiers, des toits, quelques
 *  immeubles, un clocher, un château d'eau ; une silhouette déjà voilée par la distance (ton), lue en alphaTest. */
function peindreHorizon(graine, ton, w = 2048, h = 256, densite = 1) {
  const [c, g] = toile(w, h); const r = alea(graine); g.clearRect(0, 0, w, h);
  const base = h - 2, col = (k) => { const t = new THREE.Color(ton).offsetHSL(0, 0, (k - 0.5) * 0.08); return `#${t.getHexString()}`; };
  // les bâtiments d'abord (derrière les arbres)
  for (let x = 0; x < w;) {
    const bw = 14 + r() * 40, bh = 10 + r() * 26 * densite; g.fillStyle = col(r());
    if (r() < 0.55) { g.fillRect(x, base - bh, bw, bh); g.beginPath(); g.moveTo(x - 2, base - bh); g.lineTo(x + bw / 2, base - bh - bw * 0.35); g.lineTo(x + bw + 2, base - bh); g.fill(); }
    if (r() < 0.06 * densite) { const tw = 18 + r() * 26, th = 50 + r() * 70; g.fillRect(x, base - th, tw, th); }
    if (r() < 0.012) { g.fillRect(x + 4, base - 120, 8, 120); g.beginPath(); g.moveTo(x + 2, base - 118); g.lineTo(x + 8, base - 160); g.lineTo(x + 14, base - 118); g.fill(); }
    if (r() < 0.01) { g.fillRect(x + 6, base - 80, 5, 80); g.beginPath(); g.ellipse(x + 8, base - 88, 16, 12, 0, 0, Math.PI * 2); g.fill(); }
    x += bw + r() * 10;
  }
  // les houppiers : des grappes de disques, plus hauts par endroits (les parcs)
  for (let x = -20; x < w + 20; x += 5 + r() * 7) {
    const parc = 0.5 + 0.5 * Math.sin(x / w * Math.PI * 2 * 5 + graine) * Math.sin(x / w * Math.PI * 2 * 3.3);
    const hh = (18 + parc * 40 + r() * 16) * densite, rr = 8 + r() * 14;
    g.fillStyle = col(0.2 + r() * 0.5);
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + (r() - 0.5) * rr, base - hh + r() * hh * 0.5, rr * (0.6 + r() * 0.5), 0, Math.PI * 2); g.fill(); }
    g.fillRect(x - rr, base - hh * 0.6, rr * 2, hh * 0.6 + 2);
  }
  return c;
}
/**
 * (25/12) Les bruits du sol, tirés d'avance par la carte graphique : un nombre par case, 512 × 512, qu'elle relit et lisse d'un coup. Le shader
 * les recalculait à chaque point (vingt-huit sinus pour l'herbe, quarante pour le bitume). Les mêmes nombres : les plaques sont à leur place.
 */
const HASARD = { value: null };
function hasards(renderer) {
  const cible = new THREE.WebGLRenderTarget(512, 512, { format: THREE.RedFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }); cible.texture.name = "hasards";
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "void main() { vec2 i = floor(gl_FragCoord.xy); i -= 512.0 * step(256.0, i); gl_FragColor = vec4(fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453)); }" });
  const plan = new FullScreenQuad(m), avant = renderer.getRenderTarget(); renderer.setRenderTarget(cible); plan.render(renderer); renderer.setRenderTarget(avant); plan.dispose(); m.dispose(); HASARD.value = cible.texture;
}
/** Le sol vivant : sur la toile qui se répète, deux bruits à l'échelle du monde (plaques sèches de décembre, herbe plus
 *  ou moins dense) ; plus de répétition visible, pas une texture de plus. */
function solVivant(m, { sec = 0xa89c5e, fort = 0.5, contraste = 0.4, flaques = 0, cle = "sol" } = {}) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uSec = { value: new THREE.Color(sec) }; s.uniforms.uFort = { value: fort }; s.uniforms.uContraste = { value: contraste }; s.uniforms.uFlaques = { value: flaques }; s.uniforms.tHasard = HASARD;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSolM;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSolM = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vSolM; uniform vec3 uSec; uniform float uFort; uniform float uContraste; uniform float uFlaques; uniform sampler2D tHasard;
      float nS(vec2 p) { vec2 i = floor(p), f = p - i; return textureLod(tHasard, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 512.0, 0.0).r; }
      float fS(vec2 p) { return nS(p) * 0.5 + nS(p * 2.03 + 7.1) * 0.3 + nS(p * 4.1 + 3.3) * 0.2; }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      { vec2 p = vSolM.xz; float a = fS(p / 46.0), b = fS(p / 8.0 + 17.0), c = nS(p / 1.4);
        float sec = smoothstep(0.46, 0.7, a * 0.65 + b * 0.35) * uFort;
        vec3 col = diffuseColor.rgb * (1.0 - uContraste * 0.5 + uContraste * b) * (0.95 + 0.1 * c);
        diffuseColor.rgb = mix(col, uSec * (0.82 + 0.3 * c), sec);
        // (les flaques de décembre : le sol mouillé plus sombre, l'eau qui renvoie le ciel pâle)
        if (uFlaques > 0.0) { float f = fS(p / 4.5 + 40.0) + 0.15 * a; float mouille = smoothstep(0.58, 0.66, f) * uFlaques, eau = smoothstep(0.66, 0.69, f) * uFlaques;
          diffuseColor.rgb *= 1.0 - 0.3 * mouille; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.4, 0.45), eau * 0.6); } }`);
  };
  m.customProgramCacheKey = () => `bola-hippodrome-${cle}-v4`;
  return m;
}
/** Un toit à deux pans sur un rectangle R (repère de rectangle()), à la hauteur y, faîtage le long du grand côté. */
function toitDeuxPans(R, y, hf, debord = 0.35) {
  const L = R.L / 2 + debord, l = R.l / 2 + debord; const P = (s, t, h) => { const q = auPoint(R, s, t); return [q[0], h, q[1]]; };
  const a = P(-L, -l, y), b = P(L, -l, y), c = P(L, l, y), d = P(-L, l, y), e = P(-L, 0, y + hf), f = P(L, 0, y + hf);
  const tri = [a, b, f, a, f, e, c, d, e, c, e, f, a, e, d, b, c, f];
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(tri.flat(), 3)); g.computeVertexNormals();
  // (les faces doivent regarder dehors : on retourne celles qui regardent vers le faîtage)
  const p = g.attributes.position, n = g.attributes.normal, cx = (a[0] + c[0]) / 2, cz = (a[2] + c[2]) / 2;
  for (let i = 0; i < p.count; i += 3) {
    const mx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 - cx, mz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 - cz, my = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 - y;
    if (n.getX(i) * mx + n.getY(i) * my * 0.2 + n.getZ(i) * mz < 0) { const t = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...t); }
  }
  g.computeVertexNormals(); return g;
}
/** La boîte orientée d'un polygone (x, z) : le repère de rectangle(), le long de son plus long côté. */
function boiteOrientee(pts) {
  let best = 0, u = [1, 0];
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; } }
  const v = [-u[1], u[0]]; let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
  for (const [x, z] of pts) { const s = x * u[0] + z * u[1], t = x * v[0] + z * v[1]; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
  const sc = (s0 + s1) / 2, tc = (t0 + t1) / 2; return { c: [u[0] * sc + v[0] * tc, u[1] * sc + v[1] * tc], u, v, L: s1 - s0, l: t1 - t0 };
}
const aireDe = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length]; a += x0 * z1 - x1 * z0; } return Math.abs(a) / 2; };

// ---------------------------------------------------------------- des géométries simples
const v2 = (x, z) => new THREE.Vector2(x, -z); // une forme dessinée en (x, -z), couchée par rotateX(-π/2)
/** Un polygone (x, z) couché à la hauteur y. */
function aplat(pts, y = 0, trous = []) {
  const s = new THREE.Shape(pts.map(([x, z]) => v2(x, z)));
  for (const t of trous) s.holes.push(new THREE.Path(t.map(([x, z]) => v2(x, z))));
  const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}
/** Un ruban de largeur w le long d'une polyligne (x, z), à la hauteur y ; uv : la longueur en u. */
function ruban(pts, w, y = 0) {
  const pos = [], uv = [], idx = []; let l = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const n = Math.hypot(tx, tz) || 1; tx /= n; tz /= n;
    if (i) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const nx = -tz * w / 2, nz = tx * w / 2;
    pos.push(pts[i][0] + nx, y, pts[i][1] + nz, pts[i][0] - nx, y, pts[i][1] - nz); uv.push(l / 4, 0, l / 4, 1);
    if (i) { const k = 2 * i; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); for (let i = 1; i < g.attributes.normal.count * 3; i += 3) g.attributes.normal.array[i] = Math.abs(g.attributes.normal.array[i]);
  return g;
}
/** Une boîte entre deux points (x, y, z), d'épaisseur e × h (une lisse, un tube carré, un mât). */
function poutre(a, b, e, h = e) {
  const d = new THREE.Vector3().subVectors(b, a), l = d.length(); const g = new THREE.BoxGeometry(l, h, e);
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), d, new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), Math.abs(d.y) > l * 0.99 ? Math.PI / 2 : 0));
  g.rotateY(-Math.PI / 2); g.applyMatrix4(m); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
/** Un tube rond entre deux points. */
function tube(a, b, r, seg = 8) {
  const d = new THREE.Vector3().subVectors(b, a), l = d.length(); const g = new THREE.CylinderGeometry(r, r, l, seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
/** Une grille blanche le long d'une ligne brisée (x, z), de hauteur h : la main courante et les poteaux (fer), le treillis, la bordure. */
function grille(pts, h, pas = 2.5) {
  const fer = [], treillis = [], beton = [], V = (p, y) => new THREE.Vector3(p[0], y, p[1]);
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k], b = pts[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / pas)), bas = 0.16, haut = h - 0.12;
    fer.push(tube(V(a, h - 0.03), V(b, h - 0.03), 0.05, 7));
    for (let i = 0; i < n; i++) fer.push(tube(V([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], 0.05), V([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], h - 0.02), 0.035, 6));
    beton.push(poutre(V(a, 0.07), V(b, 0.07), 0.12, 0.14));
    const g = new THREE.PlaneGeometry(l, haut - bas); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    g.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate((a[0] + b[0]) / 2, (bas + haut) / 2, (a[1] + b[1]) / 2); treillis.push(g);
  }
  return { fer, treillis, beton };
}
/** Les géométries d'une liste, fusionnées (sans attribut d'uv si l'une n'en a pas). */
function fondre(liste) {
  const l = liste.filter(Boolean); if (!l.length) return null;
  const noms = new Set(Object.keys(l[0].attributes)); for (const g of l) for (const n of [...noms]) if (!g.attributes[n]) noms.delete(n);
  for (const g of l) for (const n of Object.keys(g.attributes)) if (!noms.has(n)) g.deleteAttribute(n);
  const nl = l.map((g) => (g.index ? g.toNonIndexed() : g)); return mergeGeometries(nl, false);
}
/** Un repère (centre, axes, longueur, largeur) pour un rectangle donné par ses quatre coins (x, z). */
function rectangle(p) {
  const c = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
  const c01 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), c12 = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]);
  const [a, b] = c01 > c12 ? [p[0], p[1]] : [p[1], p[2]]; const L = Math.max(c01, c12), l = Math.min(c01, c12);
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { c, u, v: [-u[1], u[0]], L, l };
}
const auPoint = (R, s, t) => [R.c[0] + R.u[0] * s + R.v[0] * t, R.c[1] + R.u[1] * s + R.v[1] * t];

// le chemin de l'arrivée, au sol (x, z) : la caméra de l'intro le suit (arrivee, plus bas)
const ARRIVEE = [[-112, 8], [-104, 4], [-84, -4], [-66, -10], [-46, 6], [-30, -6], [-16, -20]];

// ---------------------------------------------------------------- la scène
export async function creerHippodrome(renderer, options = {}) {
  const { qualite = "jeuTel", base = "/jeu/plateau/", largeur = 1080, hauteur = 1920 } = options;
  const Q = QUALITES[qualite] || QUALITES.jeuTel;
  const r = alea(2026);
  const scene = new THREE.Scene();
  const HORIZON = new THREE.Color().setRGB(0.76, 0.86, 0.96); // (l'horizon peint par tools/bola27/hippodrome/ciel.mjs)
  scene.background = HORIZON.clone(); scene.fog = new THREE.Fog(HORIZON, 70, 1000);
  poserTon(renderer, 1.0); hasards(renderer);
  // (22/12 : la carte d'ombre du soleil n'est plus peinte qu'une fois, pour le décor ; les joueurs ont leurs capsules)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const temps = { value: 0 };
  const majTemps = [];
  const camera = new THREE.PerspectiveCamera(35, largeur / hauteur, 0.1, 1600);
  // tout ce qui n'est pas le city, 12 cm plus bas que son gazon (le sol de la simulation, y = 0) : les aplats du décor
  // ne passent jamais au-dessus du terrain
  const dehors = new THREE.Group(); dehors.name = "st_salle"; dehors.position.y = -0.12; scene.add(dehors);
  const city = new THREE.Group(); city.name = "city"; scene.add(city);
  // (25/12) ce qui est hors de l'image ne se dessine pas, quartier par quartier (rendu/champ.js) ; et ce qui est devant se peint d'abord, le sol
  // du dehors après la pelouse, le ciel en dernier : un point caché n'est pas calculé deux fois (DERRIERE, l'ordre des opaques)
  const vu = creerChamp(scene), DERRIERE = { aplats: 4, herbe: 5, horizon: 6, ciel: 8 };

  const [logoSymbole, logoBola, sigleSfl] = await Promise.all([svgImage(base + "symbole-blanc.svg"), svgImage(base + "logo-blanc.svg"), svgImage(base + "sfl.svg")]);
  await pause();

  // ---- la lumière : un dimanche de décembre en début d'après-midi. (22/12, Bola : « un réalisme digne de Unreal Engine avec
  // Fortnite ») le soleil vient de trois quarts, un peu plus haut qu'en vrai : il dessine les visages et les plis, les ombres
  // font deux fois la taille d'un joueur au lieu de trois ; le blanc est un blanc, et ce que le soleil ne touche pas est bleu
  const soleilDir = new THREE.Vector3(-0.74, 0.5, -0.5).normalize();
  const SOLEIL = [1.62, 1.45, 1.17], CIEL = [0.215, 0.27, 0.365], REBOND = [0.09, 0.13, 0.06]; // (linéaires ; ce que reçoit une surface qui leur fait face)
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, Math.PI); hemi.color.setRGB(...CIEL); hemi.groundColor.setRGB(...REBOND); scene.add(hemi);
  const soleil = new THREE.DirectionalLight(0xffffff, Math.PI); soleil.color.setRGB(...SOLEIL); soleil.position.copy(soleilDir).multiplyScalar(60); soleil.target.position.set(0, 0, 0);
  scene.add(soleil, soleil.target);
  {
    soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); const sc = soleil.shadow.camera;
    sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 10; sc.far = 140; sc.updateProjectionMatrix(); soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.04;
  }

  // ---- le ciel : un dôme et l'image des nuages (22/12 : de vrais volumes, peints une fois par tools/bola27/hippodrome/ciel.mjs)
  {
    const image = await new THREE.TextureLoader().loadAsync(base.replace("plateau/", "hippodrome/") + "ciel.webp").catch(() => null);
    if (image) Object.assign(image, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, generateMipmaps: false, minFilter: THREE.LinearFilter });
    const g = new THREE.SphereGeometry(1400, 32, 16);
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSoleil: { value: soleilDir }, uHorizon: { value: HORIZON }, tCiel: { value: image }, uImage: { value: image ? 1 : 0 }, uTemps: temps },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `uniform vec3 uSoleil; uniform vec3 uHorizon; uniform sampler2D tCiel; uniform float uImage; uniform float uTemps; varying vec3 vDir;
        void main() { vec3 d = normalize(vDir); float y = max(d.y, 0.0), s = max(dot(d, uSoleil), 0.0);
          vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + uTemps * 0.00002, pow(asin(y) * 0.63661977, 0.625));
          vec3 c = uImage > 0.5 ? texture2D(tCiel, uv).rgb * 1.8 : mix(uHorizon, vec3(0.1, 0.29, 0.72), 1.0 - exp(-y * 2.9));
          c += vec3(1.0, 0.86, 0.66) * (pow(s, 90.0) * 0.35 + pow(s, 1800.0) * 5.0); // (le soleil lui-même, derrière la caméra de la télé)
          gl_FragColor = vec4(mix(uHorizon, c, smoothstep(0.0, 0.05, y)), 1.0); }` });
    const ciel = new THREE.Mesh(g, m); ciel.name = "ciel"; ciel.renderOrder = DERRIERE.ciel; dehors.add(vu.lointain(ciel, 620));
  }
  await pause();

  // ---- l'horizon : deux bandes peintes (la métropole derrière les arbres), voilées comme le serait la brume à cette
  // distance ; elles ferment le décor sans un sommet de plus que deux cylindres
  for (const [rayon, ton, graine, haut, dens] of [[1000, 0xb4c6d8, 3, 80, 0.8], [620, 0x8c9fa2, 8, 62, 1]]) {
    const t = texDe(peindreHorizon(graine, ton, 2048, 256, dens)); t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(rayon > 800 ? 4 : 3, 1); t.anisotropy = 4;
    const g = new THREE.CylinderGeometry(rayon, rayon, haut, 96, 1, true); g.translate(0, haut / 2 - 5, 0);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.BackSide, fog: false }));
    o.name = "horizon"; o.renderOrder = DERRIERE.horizon + (rayon > 800 ? 1 : 0); dehors.add(vu.lointain(o, rayon));
  }
  await pause();

  // ---- les sols : l'herbe partout, puis les aplats (piste, terrains, allées, parking), chacun un peu au-dessus
  const herbeTex = texDe(peindreSol("#5a6f38", 34, 11, 60), 1); herbeTex.repeat.set(260, 260);
  const matHerbe = solVivant(new THREE.MeshLambertMaterial({ map: herbeTex }), { cle: "herbe" });
  // (25/12 : des anneaux de plus en plus larges ; d'un seul tenant, ses 48 quartiers se rejoignaient sous le rond central et pouvaient passer
  // devant tout le reste le temps d'une image, voir `carreaux`, rendu/pelouse.js)
  { const R = 1300, g = new THREE.RingGeometry(0, R, 48, 9), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), k = (Math.hypot(x, y) / R) ** 2; P.setXY(i, x * k, y * k); g.attributes.uv.setXY(i, ((x * k) / R + 1) / 2, ((y * k) / R + 1) / 2); } g.rotateX(-Math.PI / 2); const sol = new THREE.Mesh(g, matHerbe); sol.receiveShadow = !!Q.ombres; sol.name = "herbe"; sol.renderOrder = DERRIERE.herbe; dehors.add(sol); }
  const decal = (m, k) => { m.polygonOffset = true; m.polygonOffsetFactor = -k; m.polygonOffsetUnits = -k * 2; return m; };
  const posee = (g, mat, nom, parent = dehors, recoit = true) => { if (!g) return null; const o = new THREE.Mesh(g, mat); o.name = nom; o.receiveShadow = recoit && !!Q.ombres; o.matrixAutoUpdate = false; o.updateMatrix(); parent.add(o); return o; };
  /** Un aplat du sol, autour du terrain : découpé, et peint après ce qui est posé dessus. */
  const aplanir = (g, mat, nom, recoit = true) => { const o = vu.couper(posee(g, mat, nom, dehors, recoit)); if (o) o.renderOrder = DERRIERE.aplats; return o; };
  const ombres = []; // [x, z, hauteur du houppier (0 : un mât), rayon] : les ombres portées, peintes plus bas
  const anneau = (sol, role) => paires(PISTES.find((p) => p.sol === sol && p.role === role)?.p || []);
  // la piste : le sable fibré (sombre), puis l'anneau en herbe, tondu en bandes
  const sableExt = anneau("sand", "outer"), sableInt = anneau("sand", "inner"), herbeInt = anneau("grass", "inner");
  const texSable = texDe(peindreSol("#57494d", 30, 5, 30)); texSable.repeat.set(1, 1);
  const uvMonde = (g, k) => { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i) / k; uv[2 * i + 1] = p.getZ(i) / k; } g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g; };
  if (sableExt.length > 2 && sableInt.length > 2) aplanir(uvMonde(aplat(sableExt, 0.02, [sableInt]), 9), decal(solVivant(new THREE.MeshLambertMaterial({ map: texSable }), { sec: 0x5c5049, fort: 0.35, contraste: 0.2, cle: "sable" }), 1), "piste_sable");
  if (sableInt.length > 2 && herbeInt.length > 2) {
    const t = texDe(peindreSol("#68863f", 26, 9, 20)); aplanir(uvMonde(aplat(sableInt, 0.03, [herbeInt]), 7), decal(solVivant(new THREE.MeshLambertMaterial({ map: t }), { fort: 0.4, cle: "herbe" }), 2), "piste_herbe");
  }
  await pause();
  // les allées, les rues, le parking (bitume) ; les grandes rues plus sombres
  const texBitume = texDe(peindreSol("#77797b", 20, 3, 40));
  const matBitume = decal(solVivant(new THREE.MeshLambertMaterial({ map: texBitume, side: THREE.DoubleSide }), { sec: 0x6a6a66, fort: 0.3, contraste: 0.18, flaques: 1, cle: "bitume" }), 3);
  const matRue = decal(new THREE.MeshLambertMaterial({ map: texBitume, color: 0x8a8d92, side: THREE.DoubleSide }), 3);
  const allees = [], rues = [];
  for (const c of CHEMINS) { const w = c[0], pts = paires(c, 1); if (pts.length < 2) continue; (w >= 6 ? rues : allees).push(ruban(pts, w, w >= 6 ? 0.05 : 0.06)); }
  for (const p of PARKINGS) { const pts = paires(p); if (pts.length > 2) allees.push(uvMonde(aplat(pts, 0.05), 4)); }
  // la place du city : un tapis de bitume autour de la barrière
  allees.push(uvMonde(aplat([[-DIM.TL / 2 - 2.2, -DIM.Tl / 2 - 2.2], [DIM.TL / 2 + 2.2, -DIM.Tl / 2 - 2.2], [DIM.TL / 2 + 2.2, DIM.Tl / 2 + 2.2], [-DIM.TL / 2 - 2.2, DIM.Tl / 2 + 2.2]], 0.05,
    [[[-DIM.TL / 2, -DIM.Tl / 2], [DIM.TL / 2, -DIM.Tl / 2], [DIM.TL / 2, DIM.Tl / 2], [-DIM.TL / 2, DIM.Tl / 2]]]), 4)); // (trouée sous la pelouse)
  aplanir(fondre(allees), matBitume, "allees");
  aplanir(fondre(rues), matRue, "rues");
  await pause();

  // ---- les terrains voisins : gazon (synthétique plus sombre), lignes, buts, poteaux de rugby, mâts d'éclairage
  const blancs = [], tubesBlancs = [], mats = [], lampes = [], betons = [], treillis = [], verts = { herbe: [], synth: [] };
  // (25/12) tout ce qui est plein et mat (tubes, poteaux, mâts, murs, voitures, barrière, bancs) partage une matière, matPlein : la couleur est aux
  // points. Autour du terrain, deux objets au lieu de sept, près et loin (dresser), que rendu/champ.js découpe
  const teinte = (hex) => new THREE.Color(hex), BLANC = teinte(0xf2f3f1), BETON = teinte(0xa9a69e), ACIER = teinte(0x8c9196), NOIR = teinte(0x3b3e42), pleins = [[], []];
  const matPlein = new THREE.MeshLambertMaterial({ vertexColors: true });
  matPlein.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBatM; varying vec3 vBatN;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvBatM = (modelMatrix * vec4(transformed, 1.0)).xyz; vBatN = normalize(mat3(modelMatrix) * objectNormal);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vBatM; varying vec3 vBatN;")
      .replace("#include <color_fragment>", `#include <color_fragment>
      if (vColor.a > 0.25 && vColor.a < 0.75) {
        vec3 nn = normalize(vBatN); vec2 tg = normalize(vec2(-nn.z, nn.x) + 1e-5);
        float hz = dot(vBatM.xz, tg), y = vBatM.y + 0.12;
        vec2 q = vec2(hz / 3.1, (y - 0.5) / 2.9), e = fract(q), fw = fwidth(q);
        float flou = smoothstep(0.15, 0.45, max(fw.x, fw.y));
        float fen = step(0.3, e.x) * step(e.x, 0.7) * step(0.3, e.y) * step(e.y, 0.8) * step(1.0, y);
        float cadre = step(0.26, e.x) * step(e.x, 0.74) * step(0.26, e.y) * step(e.y, 0.84) * step(1.0, y) - fen;
        vec3 verre = mix(vec3(0.13, 0.16, 0.2), vec3(0.5, 0.56, 0.64), smoothstep(0.3, 0.8, e.y) * 0.5);
        vec3 net = mix(mix(diffuseColor.rgb, vec3(0.86, 0.85, 0.82), cadre * 0.75), verre, fen);
        net *= 1.0 - 0.1 * (1.0 - smoothstep(0.0, 0.05, e.y));
        diffuseColor.rgb = mix(net, diffuseColor.rgb * 0.8, flou);
      }`)
      .replace("#include <emissivemap_fragment>", "if (vColor.a < 0.25) totalEmissiveRadiance += vec3(0.0056);"); // (les projecteurs éteints, un peu clairs)
  };
  matPlein.customProgramCacheKey = () => "bola-hippodrome-plein-v1";
  const LAMPE = 0, FENETRE = 0.5; // (l'alpha de la couleur : ce que la matière en fait)
  const dresser = (g, c, k = 1) => { const p = g.attributes.position; pleins[Math.hypot(p.getX(0), p.getZ(0)) < 75 ? 0 : 1].push({ g, c, k }); };
  const matTreillis = (() => { const t = texDe(peindreTreillis()); t.colorSpace = THREE.NoColorSpace; t.wrapT = THREE.ClampToEdgeWrapping; return new THREE.MeshLambertMaterial({ color: 0xf6f7f5, alphaMap: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); })();
  const ligne = (R, s0, t0, s1, t1) => blancs.push(ruban([auPoint(R, s0, t0), auPoint(R, s1, t1)], 0.12, 0.07));
  const cercle = (R, s, t, ray, de = 0, a = Math.PI * 2) => { const pts = []; for (let k = 0; k <= 32; k++) { const q = de + a * k / 32; pts.push(auPoint(R, s + Math.cos(q) * ray, t + Math.sin(q) * ray)); } blancs.push(ruban(pts, 0.12, 0.07)); };
  const V = (p, y) => new THREE.Vector3(p[0], y, p[1]);
  const mat = (R, s, t, h, versS = 0, versT = 0) => {
    const p = auPoint(R, s, t); mats.push(poutre(V(p, 0), V(p, h), 0.32));
    ombres.push([p[0], p[1], h, 0]);
    const d = [R.u[0] * versS + R.v[0] * versT, R.u[1] * versS + R.v[1] * versT]; const n = Math.hypot(...d) || 1;
    for (const k of [-1, 1]) { const q = [p[0] + (-d[1] / n) * k * 0.6, p[1] + (d[0] / n) * k * 0.6]; lampes.push(poutre(V(q, h - 0.2), V([q[0] + d[0] / n * 0.5, q[1] + d[1] / n * 0.5], h - 0.5), 0.9, 0.55)); }
    mats.push(poutre(V(auPoint(R, s - 0.1, t), h - 0.25), V(auPoint(R, s + 0.1, t), h - 0.25), 1.6, 0.12));
  };
  const but = (R, s, larg, haut, sens) => {
    const a = auPoint(R, s, -larg / 2), b = auPoint(R, s, larg / 2);
    tubesBlancs.push(tube(V(a, 0), V(a, haut), 0.06), tube(V(b, 0), V(b, haut), 0.06), tube(V(a, haut), V(b, haut), 0.06));
    const a2 = auPoint(R, s + sens * 2, -larg / 2), b2 = auPoint(R, s + sens * 2, larg / 2);
    tubesBlancs.push(tube(V(a, haut), V(a2, 0), 0.03), tube(V(b, haut), V(b2, 0), 0.03), tube(V(a2, 0), V(b2, 0), 0.03));
  };
  const rugby = (R, s, sens) => { const a = auPoint(R, s, -2.8), b = auPoint(R, s, 2.8); tubesBlancs.push(tube(V(a, 0), V(a, 11), 0.09), tube(V(b, 0), V(b, 11), 0.09), tube(V(a, 3), V(b, 3), 0.07)); void sens; };
  for (const T of TERRAINS) {
    const p = paires(T.p); if (p.length < 4 || T.sport === "tennis") continue;
    const R = rectangle(p.slice(0, 4)), Lh = R.L / 2, lh = R.l / 2;
    (T.sol === "artificial_turf" || !T.sport ? verts.synth : verts.herbe).push(uvMonde(aplat(p, 0.04), 6));
    if (!T.sport) {
      // le second city, au fond : sa barrière et ses buts de foot à cinq
      const B = [[-16, -10], [16, -10], [16, 10], [-16, 10], [-16, -10]].map(([s, t]) => auPoint(R, s, t));
      const C = grille(B, BARRIERE_H); tubesBlancs.push(...C.fer); betons.push(...C.beton); treillis.push(...C.treillis);
      for (const s of [-1, 1]) but(R, s * 15, 3, 2, s * 0.45);
      ligne(R, -15, -9, 15, -9); ligne(R, -15, 9, 15, 9); ligne(R, -15, -9, -15, 9); ligne(R, 15, -9, 15, 9); ligne(R, 0, -9, 0, 9); cercle(R, 0, 0, 3);
      for (const [s, t] of [[-19, -12.5], [19, 12.5], [-19, 12.5], [19, -12.5]]) mat(R, s, t, 10, -s, -t);
      continue;
    }
    const m = 2;
    ligne(R, -Lh + m, -lh + m, Lh - m, -lh + m); ligne(R, -Lh + m, lh - m, Lh - m, lh - m); ligne(R, -Lh + m, -lh + m, -Lh + m, lh - m); ligne(R, Lh - m, -lh + m, Lh - m, lh - m);
    ligne(R, 0, -lh + m, 0, lh - m);
    if (T.sport === "soccer") {
      cercle(R, 0, 0, 9.15);
      for (const s of [-1, 1]) { const x0 = s * (Lh - m), x1 = s * (Lh - m - 16.5); ligne(R, x0, -20.16, x1, -20.16); ligne(R, x0, 20.16, x1, 20.16); ligne(R, x1, -20.16, x1, 20.16); but(R, x0, 7.32, 2.44, s); }
    } else {
      for (const s of [-1, 1]) { ligne(R, s * (Lh - m - 22), -lh + m, s * (Lh - m - 22), lh - m); if (T.sol === "artificial_turf") { ligne(R, s * 5, -lh + m, s * 5, lh - m); ligne(R, s * (Lh - m - 5), -lh + m, s * (Lh - m - 5), lh - m); } rugby(R, s * (Lh - m), s); }
    }
    // quatre mâts d'éclairage le long des grands côtés
    for (const s of [-0.3, 0.3]) for (const t of [-1, 1]) mat(R, s * R.L, t * (lh + 2.5), 18, 0, -t);
  }
  aplanir(fondre(verts.herbe), decal(solVivant(new THREE.MeshLambertMaterial({ map: texDe(peindreSol("#5d7d3a", 22, 4, 30)) }), { fort: 0.6, cle: "herbe" }), 4), "terrains_herbe");
  aplanir(fondre(verts.synth), decal(solVivant(new THREE.MeshLambertMaterial({ map: texDe(peindreSol("#2f5b33", 16, 6, 10)) }), { sec: 0x3f5a3a, fort: 0.3, contraste: 0.15, cle: "herbe" }), 4), "terrains_synth");
  await pause();

  // ---- les lices de la piste : poteaux blancs tous les 3 m et la lisse, sur les trois bords
  const poteauxLice = [];
  for (const ring of [sableExt, sableInt, herbeInt]) {
    if (ring.length < 2) continue; const pts = [...ring, ring[0]]; let reste = 0;
    const lisse = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.01) continue;
      lisse.push(poutre(V(a, 1.0), V(b, 1.0), 0.1, 0.16));
      for (let d = reste; d < l; d += 3) poteauxLice.push([a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]);
      reste = (reste - l) % 3; if (reste < 0) reste += 3;
    }
    tubesBlancs.push(...lisse);
  }
  aplanir(fondre(blancs), decal(new THREE.MeshBasicMaterial({ color: 0xdedfd8, side: THREE.DoubleSide }), 5), "lignes_terrains", false);
  vu.couper(posee(fondre(treillis), matTreillis, "treillis", dehors, false));
  for (const g of tubesBlancs) dresser(g, BLANC); for (const g of betons) dresser(g, BETON); for (const g of mats) dresser(g, ACIER); for (const g of lampes) dresser(g, NOIR, LAMPE);
  { // (les poteaux des lices : une boîte sans son dessous)
    const g = new THREE.BoxGeometry(0.09, 1.0, 0.09); g.translate(0, 0.5, 0); g.setIndex([...g.index.array].filter((_, i) => i < 18 || i >= 24));
    for (const loin of [0, 1]) pleins[loin].push({ g, c: BLANC, places: poteauxLice.filter(([x, z]) => Math.hypot(x, z) < 75 === !loin).map(([x, z]) => ({ x, z })) });
  }
  await pause();

  // ---- les bâtiments : briques rouges de Marcq (maisons à deux pans), enduit clair (immeubles), la tribune de
  // l'hippodrome (socle vitré, bloc arrière, gradins, auvent sur poteaux). Les fenêtres sont dessinées par le shader
  // (matPlein, FENETRE), à l'échelle du monde : aucune texture, aucun sommet de plus.
  {
    const kMur = new THREE.Color(), kToit = new THREE.Color();
    const BRIQUES = [0xa0644d, 0xad7058, 0x945c48, 0xb57e62, 0x9b6a57, 0xa56f55], ENDUITS = [0xd6d0c4, 0xc8c3b8, 0xe0dcd2, 0xbdb7ab];
    const TUILES = [0x3d3a3b, 0x463f3c, 0x5a3a30, 0x6b4234, 0x4f4a48];
    const peindre = (g, mur, toit, fen) => {
      const n = g.attributes.normal, c = new Float32Array(n.count * 4);
      for (let i = 0; i < n.count; i++) { const haut = n.getY(i) > 0.5, k = haut ? toit : mur; c[4 * i] = k.r; c[4 * i + 1] = k.g; c[4 * i + 2] = k.b; c[4 * i + 3] = haut || !fen ? 1 : FENETRE; }
      g.setAttribute("color", new THREE.BufferAttribute(c, 4)); return g;
    };
    const extruder = (pts, h, y0, mur, toit, fen) => {
      let g; try { g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => v2(x, z))), { depth: h, bevelEnabled: false }); } catch { return; }
      g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); dresser(peindre(g, mur, toit, fen));
    };
    const C = (hex) => new THREE.Color(hex);
    const bloc = (R, s0, s1, t0, t1, y0, y1, mur, toit = mur, fen = 0) => extruder([auPoint(R, s0, t0), auPoint(R, s1, t0), auPoint(R, s1, t1), auPoint(R, s0, t1)], y1 - y0, y0, C(mur), C(toit), fen);
    const centrePiste = sableExt.length ? sableExt.reduce((a, q) => [a[0] + q[0] / sableExt.length, a[1] + q[1] / sableExt.length], [0, 0]) : [0, 0];
    for (const b of BATIMENTS) {
      const h = b[0], pts = paires(b, 1); if (pts.length < 3) continue;
      if (h >= 16) {
        // la tribune : les gradins regardent la piste
        const R = boiteOrientee(pts); if ((centrePiste[0] - R.c[0]) * R.v[0] + (centrePiste[1] - R.c[1]) * R.v[1] < 0) R.v = [-R.v[0], -R.v[1]];
        const L = R.L / 2, l = R.l / 2, arriere = 9, n = 10;
        extruder(pts, 3.5, 0, C(0x5b636b), C(0x6c7074), 1);
        bloc(R, -L, L, -l, -l + arriere, 3.5, h, 0xdedbd2, 0x8a8d90, 1);
        const d = (R.l - arriere - 1) / n;
        for (let i = 0; i < n; i++) { const t0 = -l + arriere + i * d; bloc(R, -L + 1, L - 1, t0, t0 + d, 3.5, 13.5 - i * (9.5 / n), i % 2 ? 0x8b9096 : 0xa3a8ad); }
        bloc(R, -L - 1.5, L + 1.5, -l - 0.5, l + 3.5, h + 2.2, h + 2.8, 0xc9ccd0, 0xb7babd);
        bloc(R, -L - 1.5, L + 1.5, l + 3.2, l + 3.6, h + 1.2, h + 2.84, 0x1f3a2c); // (25/12 : dix centimètres devant le toit ; dans le même plan, le bandeau clignotait en pointillés)
        for (let s = -L + 2; s <= L - 2; s += (R.L - 4) / Math.max(1, Math.round((R.L - 4) / 14))) bloc(R, s - 0.2, s + 0.2, l - 0.6, l - 0.2, 3.5, h + 2.2, 0xe8e8e4);
        bloc(R, -L + 1, L - 1, l - 1, l, 3.5, 4.6, 0xf0f0ec);
        continue;
      }
      const immeuble = h >= 11;
      kMur.setHex(immeuble ? ENDUITS[Math.floor(r() * ENDUITS.length)] : BRIQUES[Math.floor(r() * BRIQUES.length)]);
      kToit.setHex(immeuble ? 0x6f6f6f : TUILES[Math.floor(r() * TUILES.length)]);
      const R = boiteOrientee(pts);
      if (!immeuble && pts.length <= 8 && aireDe(pts) > 0.78 * R.L * R.l && R.l > 4) {
        // une maison : les murs, puis le toit à deux pans (faîtage le long du grand côté)
        const hf = Math.min(3.4, R.l * 0.42); extruder(pts, h - hf * 0.6, 0, kMur, kToit, 1);
        const g = toitDeuxPans(R, h - hf * 0.6, hf); dresser(peindre(g, kToit, kToit, 0));
      } else extruder(pts, h, 0, kMur, kToit, 1);
    }
  }
  await pause();

  // ---- les haies, les voitures du parking
  {
    const geos = [];
    for (const h of HAIES) { const pts = paires(h); for (let i = 0; i + 1 < pts.length; i++) geos.push(poutre(V(pts[i], 0.8), V(pts[i + 1], 0.8), 1.2, 1.6)); }
    // (22/12 : des feuilles, trois tailles de bruit, plus sombres au pied et dans les creux)
    const matHaie = new THREE.MeshLambertMaterial({ color: 0x5c7d3a });
    matHaie.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vHaie; varying vec3 vHaieN;").replace("#include <project_vertex>", "#include <project_vertex>\nvHaie = (modelMatrix * vec4(transformed, 1.0)).xyz; vHaieN = objectNormal;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vHaie; varying vec3 vHaieN;
        float hH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float nH(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hH(i), hH(i + vec2(1, 0)), f.x), mix(hH(i + vec2(0, 1)), hH(i + vec2(1, 1)), f.x), f.y); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 p = abs(vHaieN.y) > 0.5 ? vHaie.xz : vec2(abs(vHaieN.x) > 0.6 ? vHaie.z : vHaie.x, vHaie.y); float pres = 1.0 - smoothstep(0.1, 0.5, max(fwidth(p.x), fwidth(p.y)) * 9.0);
          float f = nH(p * 1.7) * 0.4 + nH(p * 5.3 + 3.0) * 0.35 + mix(0.5, nH(p * 19.0 + 7.0), pres) * 0.45;
          diffuseColor.rgb *= (0.35 + 0.95 * f) * mix(0.55, 1.1, smoothstep(0.0, 1.4, vHaie.y + 0.12)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.5, 1.05, 0.6), smoothstep(0.62, 0.85, nH(p * 0.8 + 21.0)) * 0.6); }`);
    };
    matHaie.customProgramCacheKey = () => "bola-hippodrome-haie-v1";
    vu.couper(posee(fondre(geos), matHaie, "haies", dehors, false));
    // les voitures : une caisse et un habitacle, posées en rangées dans les parkings
    const voitures = [];
    for (const p of PARKINGS) {
      const pts = paires(p); if (pts.length < 3) continue; const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
      const dedans = (x, z) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
      for (let x = Math.min(...xs) + 2; x < Math.max(...xs) - 2; x += 2.6) for (let z = Math.min(...zs) + 3; z < Math.max(...zs) - 3; z += 6) if (dedans(x, z) && r() < 0.55) voitures.push([x, z]);
    }
    if (voitures.length) {
      const caisse = new THREE.BoxGeometry(1.8, 0.75, 4.2); caisse.translate(0, 0.55, 0); const hab = new THREE.BoxGeometry(1.6, 0.6, 2.2); hab.translate(0, 1.2, -0.2);
      const TEINTES = [0x1b1c1e, 0xe9e9e6, 0x8b8e92, 0x2b3b55, 0x5c1f1f, 0xb8b9b6, 0x404244];
      pleins[1].push({ g: mergeGeometries([caisse, hab]), places: voitures.map(([x, z]) => ({ x, z, a: (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.1, c: teinte(TEINTES[Math.floor(r() * TEINTES.length)]) })) });
    }
    pleins.forEach((l, loin) => { if (l.length) vu.couper(posee(coudre(l), matPlein, loin ? "pleins_loin" : "pleins_pres", dehors, false)); });
  }

  // ---- les arbres : ceux d'OSM, et deux rangs autour de la piste (les jardins de Marcq) ; leurs ombres, peintes au sol
  {
    const pos = paires(ARBRES).map(([x, z]) => [x, z, 1]);
    if (sableExt.length > 2) {
      const pts = [...sableExt, sableExt[0]]; let cum = 0;
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.01) continue; const nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l;
        for (let d = (7 - cum % 7) % 7; d < l; d += 7) {
          const x = a[0] + (b[0] - a[0]) * d / l, z = a[1] + (b[1] - a[1]) * d / l, s = Math.sign(x * nx + z * nz) || 1;
          const o = 7 + r() * 12; if (r() < 0.85) pos.push([x + nx * s * o, z + nz * s * o, 0.8 + r() * 0.5]);
          const o2 = o + 8 + r() * 10; if (r() < 0.6) pos.push([x + nx * s * o2 + (r() - 0.5) * 4, z + nz * s * o2 + (r() - 0.5) * 4, 0.9 + r() * 0.5]);
        }
        cum += l;
      }
    }
    // (pas d'arbre sur le chemin de l'arrivée : la caméra y passe à 3 m du sol)
    const prochesArrivee = (x, z) => ARRIVEE.some(([ax, az], i) => { if (i === 0) return false; const [bx, bz] = ARRIVEE[i - 1], dx = ax - bx, dz = az - bz, l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - bx) * dx + (z - bz) * dz) / l2)); return Math.hypot(x - bx - dx * t, z - bz - dz * t) < 9; });
    const garde = pos.filter((p) => !(Math.abs(p[0]) < DIM.TL / 2 + 4 && Math.abs(p[1]) < DIM.Tl / 2 + 4) && !prochesArrivee(p[0], p[1])).filter(() => r() < Q.arbres);
    // (22/12) les essences du Nord en décembre (aventure/arbres.js) : pleines autour du terrain, simplifiées au loin ; sous le
    // soleil du match, avec un peu de vent (sans les arbres nus : à cette distance, il n'en restait que des plumes pâles)
    const U = creerLumiere(), A = ambiance({ h: 14, couvert: 0.12 });
    A.soleil = A.disque = soleilDir.toArray(); A.couleur = SOLEIL; A.force = Math.PI; A.horizon = HORIZON.toArray(); appliquer(U, A); U.uBrume.value.set(70, 1000);
    majTemps.push((t) => { U.uT.value = t; });
    const mat = eclairer(matiereArbres(U, "nord", { decoupe: Q.msaa > 0, saut: 1 }), U), E = essences("nord", Q.arbres >= 1).filter((e) => e.teintes[0] !== "#ffffff"), hauts = E.find((q) => q.haut);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0), listes = E.map(() => [[], []]);
    const TERNE = new THREE.Color(0x7a6a48); // (en décembre, les couleurs ont passé)
    for (const [x, z, e0] of garde) {
      let u = r(), k = E.findIndex((e) => !e.haut && (u -= e.part * 1.13) < 0); if (k < 0) k = E.indexOf(hauts);
      const h = (E[k].haut ? 12.5 : 9.6) * e0 * E[k].e * (0.8 + r() * 0.45), l = h * (E[k].haut ? 1 : 1.12);
      listes[k][Math.hypot(x, z) < 95 ? 0 : 1].push([x, z, h, l, r() * 6.28, E[k].teintes[Math.floor(r() * E[k].teintes.length)]]);
      ombres.push([x, z, h * 0.64, l * (E[k].haut ? 0.13 : 0.3)]);
    }
    listes.forEach((deux, k) => deux.forEach((liste, loin) => {
      if (!liste.length) return; liste.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])); // (les plus près d'abord : ils cachent les autres)
      const im = new THREE.InstancedMesh(loin ? E[k].loin() : E[k].pres(), mat, liste.length);
      liste.forEach(([x, z, h, l, a, teinte], i) => { im.setMatrixAt(i, M.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(Y, a), s.set(l, h, l))); im.setColorAt(i, c.set(teinte).lerp(TERNE, 0.22).multiplyScalar(0.74)); });
      im.name = `arbres_${k}${loin ? "_loin" : ""}`; im.matrixAutoUpdate = false; dehors.add(vu.semer(im));
    }));
  }
  await pause();

  // ---- les ombres portées (arbres, mâts) : des taches allongées loin du soleil, dessinées au sol, un seul appel
  {
    const d = new THREE.Vector2(-soleilDir.x, -soleilDir.z).normalize(), tanE = soleilDir.y / Math.hypot(soleilDir.x, soleilDir.z), sinE = soleilDir.y;
    const liste = [];
    // (les mâts du city, posés plus bas, aux coins de la place ; pas celui dont l'ombre traverserait le terrain)
    if (!Q.ombres) for (const [x, z] of [[DIM.TL / 2 + 2.5, DIM.Tl / 2 + 1.8], [-DIM.TL / 2 - 2.5, DIM.Tl / 2 + 1.8], [DIM.TL / 2 + 2.5, -DIM.Tl / 2 - 1.8]]) ombres.push([x, z, 11, 0]);
    for (const [x, z, hc, rho] of ombres) {
      if (rho > 0) { const D = hc / tanE; liste.push([x + d.x * D, z + d.y * D, rho * 1.9, (2 * rho / sinE) * 0.85]); const Dt = Math.max(0, hc - rho) / tanE; liste.push([x + d.x * Dt / 2, z + d.y * Dt / 2, 0.5, Dt]); }
      else { const D = hc / tanE; liste.push([x + d.x * D / 2, z + d.y * D / 2, 0.8, D]); }
    }
    // (cousues d'un seul tenant et découpées : on ne mélange que celles de l'image)
    const Lm = Math.hypot(d.x, d.y), ux = d.y / Lm, uz = -d.x / Lm, pos = [], uv = [], index = [];
    liste.forEach(([x, z, w, l], i) => { for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) { pos.push(x + ux * w * a + d.x * l * b, 0.09, z + uz * w * a + d.y * l * b); uv.push(a + 0.5, 0.5 - b); } index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 2, i * 4 + 3, i * 4 + 1); });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
    const o = vu.couper(posee(g, decal(new THREE.MeshBasicMaterial({ color: 0x050a03, map: texDe(peindreTache()), transparent: true, opacity: 0.66, depthWrite: false }), 6), "ombres_portees", dehors, false)); o.renderOrder = 1;
  }

  // ================================================================ le city
  // la pelouse (22/12 : le plan et le shader de rendu/pelouse.js, comme au Stade BOLA) : un synthétique un peu usé, le soleil
  // pour seule lampe, l'ombre douce de chaque joueur (rendu/capsules.js) et celle du décor, prise une fois (plus bas)
  const VERS_SOLEIL = [soleilDir.x, soleilDir.y, soleilDir.z, 0], decorAuSoleil = { value: null };
  // (23/12, le jeu posé à côté d'une vidéo de FC Mobile) sur le terrain, les ombres tombent du côté du vrai soleil, mais plus
  // courtes que nature : sous un soleil de décembre, dix joueurs traînaient dix taches noires de trois mètres, qui se croisaient
  // sous leurs pieds et sous le ballon. À 50° de haut, l'ombre d'un joueur fait les cinq sixièmes de sa taille, et celle de la
  // barrière s'arrête à la ligne de touche. La lumière, elle, ne change pas : elle dessine toujours les visages de côté.
  const VERS_OMBRE = (() => { const e = 50 * Math.PI / 180, h = Math.cos(e) / Math.hypot(soleilDir.x, soleilDir.z); return [soleilDir.x * h, Math.sin(e), soleilDir.z * h, 0]; })();
  const capsules = creerCapsules(renderer, { lampes: [VERS_OMBRE], tan: 0.05, px: Q.carte });
  const pelouse = creerPelouse({ lampes: [VERS_SOLEIL], eclats: [SOLEIL], ciel: CIEL, ombres: capsules.uniforme, fixe: decorAuSoleil, logo: logoSymbole, teinte: "synthetique", usure: 0.55, couches: Q.couches, autour: -0.055 });
  city.add(pelouse.groupe);
  // les joueurs et le ballon : le même soleil, le ciel, l'herbe qui leur renvoie du vert, et un peu de ciel clair dans le dos
  scene.userData.lumiere = { lampes: [VERS_SOLEIL, [0.62, 0.42, 0.66, 0]], eclats: [SOLEIL, [0.2, 0.25, 0.34]], ciel: CIEL.map((c) => c * 1.12), rebond: [0.1, 0.17, 0.065] };

  // la barrière, comme la vraie : une main courante ronde, des poteaux tous les 2,5 m, un treillis soudé, tout en blanc, sur
  // une bordure de béton
  const BX = DIM.TL / 2, BZ = DIM.Tl / 2, H = BARRIERE_H;
  const efface = { value: new THREE.Vector2(0, 0) }; // (où, le long de la barrière de la caméra ; à quel point, de 0 à 1)
  let ouvrirCoin;
  {
    // (25/12) un côté après l'autre dans la même géométrie : montrer(a, b) ne dessine que les côtés a à b - 1
    const poser = (coins, plein, treillis, nom, ordre) => {
      // (la lisse et les poteaux juste derrière la ligne de la simulation : la balle rebondit sur leur face)
      const P = coins.map((q) => [q[0] + Math.sign(q[0]) * 0.06, q[1] + Math.sign(q[1]) * 0.06]), cotes = P.slice(1).map((q, k) => grille([P[k], q], H)), pieces = [];
      const borner = (o, L) => { const B = [0]; for (const l of L) B.push(B.at(-1) + l.reduce((s, g) => s + (g.index ?? g.attributes.position).count, 0)); pieces.push([o, B]); };
      // (les tubes et la bordure de béton, d'un seul tenant ; puis le treillis)
      const p = posee(coudre(cotes.flatMap((C) => [...C.fer.map((g) => ({ g, c: BLANC })), ...C.beton.map((g) => ({ g, c: BETON }))])), plein, nom, city), t = posee(fondre(cotes.flatMap((C) => C.treillis)), treillis, nom + "_treillis", city, false);
      p.castShadow = true; p.renderOrder = ordre; t.renderOrder = ordre + 2; borner(p, cotes.map((C) => [...C.fer, ...C.beton])); borner(t, cotes.map((C) => C.treillis));
      return (a, b) => { for (const [o, B] of pieces) { o.visible = b > a; o.geometry.setDrawRange(B[a], B[b] - B[a]); } };
    };
    const loin = poser([[BX, -BZ], [BX, BZ], [-BX, BZ], [-BX, -BZ]], matPlein, matTreillis, "barriere", 0);
    // (23/12) le côté de la caméra à part : il cachait le ballon et les pieds dès qu'on jouait le long de la touche ou au corner.
    // Autour du ballon, il devient presque transparent (effacer, appelé à chaque image par match.js) ; ailleurs, il reste blanc
    const effacable = (mat, cle) => {
      const m = mat.clone(); m.transparent = true;
      m.onBeforeCompile = (o) => {
        o.uniforms.uEfface = efface;
        o.vertexShader = "varying float vLong;\n" + o.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vLong = position.x;");
        o.fragmentShader = "uniform vec2 uEfface; varying float vLong;\n" + o.fragmentShader.replace("#include <opaque_fragment>", "diffuseColor.a *= 1.0 - uEfface.y * (1.0 - smoothstep(2.6, 5.6, abs(vLong - uEfface.x)));\n  #include <opaque_fragment>");
      };
      m.customProgramCacheKey = () => "barriere-pres-" + cle; return m;
    };
    const pres = poser([[-BX, -BZ], [BX, -BZ]], effacable(matPlein, "plein"), effacable(matTreillis, "treillis"), "barriere_pres", 3);
    // les bâches de la SFL et de BOLA, attachées sur la barrière d'en face (vues par la caméra de la télé) et aux bouts
    // (25/12 : les deux logos sur une seule toile, les six bâches d'un seul tenant : [logo, x, z, angle])
    const [tc, tg] = toile(1024, 512); tg.drawImage(peindreBache(logoBola), 0, 0); tg.drawImage(peindreBache(sigleSfl), 0, 256); const tB = texDe(tc); tB.wrapS = tB.wrapT = THREE.ClampToEdgeWrapping;
    // (côté terrain, devant le treillis : derrière, il hachait les logos)
    const BACHES = [[0, -8.75, BZ - 0.005, Math.PI], [1, -3.75, BZ - 0.005, Math.PI], [0, 3.75, BZ - 0.005, Math.PI], [1, 8.75, BZ - 0.005, Math.PI], [0, -BX + 0.005, 6.25, Math.PI / 2], [1, BX - 0.005, -6.25, -Math.PI / 2]];
    const gB = mergeGeometries(BACHES.map(([l, x, z, ry]) => { const g = new THREE.PlaneGeometry(3, 0.75), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, uv.getY(i) / 2 + (l ? 0 : 0.5)); return g.rotateY(ry).translate(x, 0.55, z); }));
    const baches = posee(gB, new THREE.MeshLambertMaterial({ map: tB, side: THREE.DoubleSide }), "baches", city), iB = gB.index.array.slice(); baches.castShadow = true;
    // (25/12) un corner, filmé de derrière le tireur (rendu/camera.js, CORNER_TELE) : les deux côtés de la barrière qui touchent ce corner, et leurs
    // bâches, seraient entre la caméra et le jeu. sx, sz : ce corner, vu du plateau (les signes de x et de z) ; 0 : tout revient
    ouvrirCoin = (sx, sz) => {
      pres(0, sx && sz < 0 ? 0 : 1);
      if (!sx) loin(0, 3); else if (sz < 0) loin(sx > 0 ? 1 : 0, sx > 0 ? 3 : 2); else loin(sx > 0 ? 2 : 0, sx > 0 ? 3 : 1);
      let n = 0; BACHES.forEach(([, x, z], i) => { const fond = Math.abs(x) > BX - 1; if (!sx || (fond ? x * sx < 0 : z * sz < 0)) { gB.index.array.set(iB.subarray(i * 6, i * 6 + 6), n); n += 6; } });
      if (n !== gB.drawRange.count) { gB.setDrawRange(0, n); gB.index.needsUpdate = true; }
    };
  }
  // les buts de foot à cinq : les tubes blancs du cadre du filet (le filet lui-même est celui du jeu, rendu/effets.js)
  {
    const geos = []; const [bl, bh, bp] = DIM.but; const coin = [bp * 0.6, bh * 0.8];
    for (const s of [-1, 1]) {
      const x = s * DIM.L / 2, P = (dx, y, z) => new THREE.Vector3(x + s * dx, y, z);
      for (const z of [-bl / 2, bl / 2]) { geos.push(tube(P(0, 0, z), P(0, bh, z), 0.05), tube(P(0, bh, z), P(coin[0], coin[1], z), 0.025), tube(P(coin[0], coin[1], z), P(bp, 0, z), 0.025)); }
      geos.push(tube(P(0, bh, -bl / 2), P(0, bh, bl / 2), 0.05), tube(P(coin[0], coin[1], -bl / 2), P(coin[0], coin[1], bl / 2), 0.025), tube(P(bp, 0.02, -bl / 2), P(bp, 0.02, bl / 2), 0.025));
    }
    const o = posee(fondre(geos), new THREE.MeshStandardMaterial({ color: 0xf4f4f1, roughness: 0.35, metalness: 0.1 }), "buts", city, false); if (o) o.castShadow = true;
  }
  // les quatre mâts du city, aux coins, tournés vers le terrain (éteints : il fait jour)
  const fixes = []; // (tout ce qui est posé autour de la barrière, d'un seul tenant : les mâts, leurs lampes, les bancs, les poubelles)
  {
    const R = { c: [0, 0], u: [1, 0], v: [0, 1] }; const avant = mats.length, lav = lampes.length;
    for (const [s, t] of [[-BX - 2.5, -BZ - 1.8], [BX + 2.5, BZ + 1.8], [-BX - 2.5, BZ + 1.8], [BX + 2.5, -BZ - 1.8]]) mat(R, s, t, 11, -s, -t);
    for (const g of mats.slice(avant)) fixes.push({ g, c: ACIER }); for (const g of lampes.slice(lav)) fixes.push({ g, c: NOIR });
    // (leur ombre : les mâts seuls, montrés le temps de la carte d'ombre, puis plus dessinés)
    const o = posee(coudre(fixes.slice(0, mats.length - avant)), matPlein, "mats_city", city, false); o.castShadow = true; o.visible = false;
    const suite = scene.onBeforeRender; scene.onBeforeRender = function (...a) { suite.apply(this, a); o.visible = renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate; };
  }
  await pause();

  // ---- la place du city : deux bancs et deux poubelles derrière la barrière d'en face
  {
    const bois = [], fer = [];
    for (const x of [-4.5, 4.5]) {
      const z = DIM.Tl / 2 + 1.3;
      bois.push(poutre(new THREE.Vector3(x - 0.9, 0.46, z), new THREE.Vector3(x + 0.9, 0.46, z), 0.42, 0.06), poutre(new THREE.Vector3(x - 0.9, 0.78, z + 0.22), new THREE.Vector3(x + 0.9, 0.78, z + 0.22), 0.05, 0.32));
      for (const dx of [-0.75, 0.75]) fer.push(poutre(new THREE.Vector3(x + dx, 0, z), new THREE.Vector3(x + dx, 0.45, z), 0.06, 0.06), poutre(new THREE.Vector3(x + dx, 0.45, z + 0.22), new THREE.Vector3(x + dx, 0.95, z + 0.22), 0.05, 0.05));
    }
    for (const x of [-8, 8]) { const g = new THREE.CylinderGeometry(0.26, 0.24, 0.85, 10); g.translate(x, 0.425, DIM.Tl / 2 + 1.4); fer.push(g); }
    for (const g of bois) fixes.push({ g, c: teinte(0x7a5a3c) }); for (const g of fer) fixes.push({ g, c: teinte(0x2f3a33) });
    posee(coudre(fixes), matPlein, "mobilier", city, false);
  }

  // ---- l'environnement (les reflets des matières brillantes : ballon, maillots) : le ciel et l'herbe, une fois
  {
    // (25/12 : 128 px par face, 7 Mo de moins. La matière la plus brillante d'ici a une rugosité de 0,2 : elle ne lit déjà que les faces de 16 px)
    const pm = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene(); env.background = null;
    const ciel = dehors.getObjectByName("ciel").clone(); env.add(ciel);
    const sol = new THREE.Mesh(new THREE.CircleGeometry(300, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4f6234 })); sol.position.y = -1; env.add(sol);
    scene.environment = pm.fromScene(env, 0.02, 0.5, 2000, { size: 128 }).texture; scene.environmentIntensity = 0.7; pm.dispose();
  }

  // ---- l'image finale (rendu/image.js) : l'anticrénelage, le halo, la courbe de ton et l'étalonnage, en un passage
  const image = creerImage(renderer, { largeur, hauteur, msaa: Q.msaa, lissage: Q.fxaa });
  image.regler({ halo: 0.35, seuil: 1.6 });

  // ---- l'arrivée (l'intro du match, lue par match.js) : du parking, on traverse la piste par le passage, on longe le
  // city par son bout, puis la caméra monte à sa place de télé, du côté de la piste
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  const chemin = new THREE.CatmullRomCurve3([P(-104, 3.4, 4), P(-84, 2.8, -4), P(-66, 2.4, -10), P(-46, 2.6, 6), P(-30, 3.4, -6), P(-16, 6.5, -20), P(-3, 9.5, -25)]);
  const visee = new THREE.CatmullRomCurve3([P(-60, 1.6, -4), P(-40, 1.4, 2), P(-22, 1.2, 0), P(-8, 1.0, 0), P(-2, 0.6, 0), P(0, 0.3, 0), P(0, 0.2, 0)]);
  const lisse = (u) => u * u * (3 - 2 * u);
  const arrivee = (u, pos, vise) => { const s = lisse(Math.min(1, Math.max(0, u))); chemin.getPoint(s, pos); visee.getPoint(s, vise); return { fov: 50 - 10 * s }; };

  // ---- la chauffe : les textures, l'ombre du décor (une fois, avant que les joueurs n'arrivent), puis les programmes
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.map) renderer.initTexture(m.map); });
  await pause();
  camera.position.set(0, 9, -26); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); scene.updateMatrixWorld();
  {
    // (23/12 : sous le soleil des ombres du terrain, et sans les mâts : celui du coin barrait la pelouse d'un bout à l'autre)
    const petit = new THREE.WebGLRenderTarget(4, 4), avant = renderer.getRenderTarget(), mats = city.getObjectByName("mats_city");
    if (mats) mats.castShadow = false;
    soleil.position.set(...VERS_OMBRE.slice(0, 3)).multiplyScalar(60); soleil.updateMatrixWorld();
    champ.tout = true; renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(petit); renderer.render(scene, camera); renderer.setRenderTarget(avant); petit.dispose(); champ.tout = false;
    decorAuSoleil.value = ombreFixe(renderer, scene, soleil, Q.carte * 2);
    if (mats) mats.castShadow = true;
    soleil.position.copy(soleilDir).multiplyScalar(60); soleil.updateMatrixWorld();
    // (après, la carte du soleil ne sert plus qu'aux alentours : plus petite ; sur les vieux téléphones, plus du tout)
    if (!Q.ombres) { soleil.castShadow = false; renderer.shadowMap.enabled = false; soleil.shadow.map?.dispose(); soleil.shadow.map = null; }
    else if (Q.tailleOmbre !== 2048) { soleil.shadow.map?.dispose(); soleil.shadow.map = null; soleil.shadow.mapSize.set(Q.tailleOmbre, Q.tailleOmbre); }
    renderer.shadowMap.needsUpdate = Q.ombres;
  }
  await pause();
  await image.essayer(scene, camera); // (25/12) dans une cible pareille à la vraie : ses programmes, ses tampons (rendu/image.js)
  image.chauffer();

  let neuves = 2; // (les deux premières images dessinent tout le lieu, même hors du champ : rien n'est à préparer en plein match)
  function rendre(t, vue = null) {
    temps.value = t; for (const f of majTemps) f(t);
    capsules.dessiner(); pelouse.regarder(vue ?? camera); const tout = champ.tout; if (neuves > 0) { neuves--; champ.tout = true; }
    if (vue) { renderer.setRenderTarget(null); renderer.render(scene, vue); } else image.rendre(scene, camera, t);
    champ.tout = tout;
  }
  return {
    scene, camera, renderer, image, emplacements: {}, envCube: { value: null }, points: { rond: new THREE.Vector3() }, plans: {},
    cadrer() {}, rendre, majTemps, temps, DIM, lyres: null, flashs: null, infos: { terrain: "hippodrome" }, arrivee,
    effacer(x, force) { efface.value.set(x, force); }, ouvrirCoin,
    pelouse, capsules, majOmbres() { renderer.shadowMap.needsUpdate = Q.ombres; }, majReflets() {}, logos: { bola: logoBola, sfl: sigleSfl, symbole: logoSymbole },
  };
}
