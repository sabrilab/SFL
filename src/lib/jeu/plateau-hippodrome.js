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
// Troisième passe (15/12, Sabri : « faut que ça soit beaucoup plus réaliste ») : le soleil projette de vraies ombres
// (joueurs, barrière, buts, mâts) sur le city, aussi sur le téléphone (carte de 1024 px, ombresJoueurs, lu par
// match.js), un soleil plus franc et un ciel moins fort ; les arbres en touffes de feuillage découpé (atlas
// peindreFeuillage : branches nues, feuilles rousses, feuillage vert, aiguilles), les flaques de décembre sur le bitume.
// Le repère est celui du plateau : x le long du terrain (buts à ±15 m), z en travers, la caméra de la télé du côté z < 0
// (le côté de la piste et du passage, d'où l'on arrive).
//
// L'API est celle de creerPlateau (plateau.js) pour ce que le jeu en lit : { scene, camera, renderer, composer,
// emplacements, rendre, majTemps, temps, bloom, etalon, fxaa, majOmbres, majReflets, logos, DIM, lyres, flashs } ; en
// plus, arrivee(u) : le plan de l'arrivée au terrain (u de 0 à 1), lu par match.js pendant l'intro. Tout ce qui est hors
// du city est dans le groupe « st_salle » : la réalité augmentée (rendu/ar.js) le cache comme la salle du plateau.
//
// Coût : le décor fixe est fusionné par matière (une douzaine d'appels de dessin, plus les arbres et les poteaux
// instanciés), sans texture lourde (des toiles peintes ici, 512 px au plus, sauf le gazon du terrain).
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { FXAAPass } from "three/examples/jsm/postprocessing/FXAAPass.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DIM, ETALON, svgImage } from "./plateau.js";
import { BATIMENTS, CHEMINS, ARBRES, TERRAINS, PISTES, PARKINGS, HAIES } from "./hippodrome-donnees.js";

// la barrière du city (la même hauteur que la simulation : sim/constantes.js, BARRIERE.h)
export const BARRIERE_H = 1.0;

const QUALITES = {
  jeu: { couches: 3, gazon: 1024, ombres: false, fxaa: true, bloom: 0.5, arbres: 0.55, msaa: 0 },
  jeuTel: { couches: 5, gazon: 2048, ombres: true, tailleOmbre: 1024, ombreDouce: false, fxaa: true, bloom: 0.5, arbres: 0.8, msaa: 0 },
  jeuPlein: { couches: 9, gazon: 2048, ombres: true, tailleOmbre: 2048, ombreDouce: true, fxaa: true, bloom: 0.8, arbres: 1, msaa: 0 },
  jeuUltra: { couches: 12, gazon: 4096, ombres: true, tailleOmbre: 4096, ombreDouce: true, fxaa: false, bloom: 1, arbres: 1, msaa: 4 },
};

const pause = () => new Promise((r) => setTimeout(r, 0));
function alea(graine) { let s = graine >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function toile(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function texDe(c, rep = 1) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; }
const paires = (a, de = 0) => { const p = []; for (let i = de; i + 1 < a.length; i += 2) p.push([a[i], a[i + 1]]); return p; };

// ---------------------------------------------------------------- les toiles
/** Le gazon du city : celui du plateau (lignes 30 × 18, rond central, arcs de 6 m), un synthétique un peu plus usé. */
function peindreGazon(px, logo) {
  const W = px, H = Math.round(px * DIM.Tl / DIM.TL), m = W / DIM.TL; const [c, g] = toile(W, H); const r = alea(7);
  g.fillStyle = "#2c5a2c"; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? "rgba(255,255,230,0.04)" : "rgba(0,20,0,0.07)"; g.fillRect(k * W / 14, 0, W / 14 + 1, H); }
  const d = g.getImageData(0, 0, W, H), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const n = (r() - 0.5) * 26, j = (r() - 0.5) * 10; p[i] += n * 0.6 + j; p[i + 1] += n; p[i + 2] += n * 0.4; }
  g.putImageData(d, 0, 0);
  const usure = (x, y, rx, ry, a) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(122,118,72,${a})`); gr.addColorStop(1, "rgba(122,118,72,0)");
    g.save(); g.translate(x, y); g.scale(rx, ry); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); };
  // l'usure du dimanche : le rond, les deux points de penalty, devant les buts
  usure(W / 2, H / 2, 3.5 * m, 2.6 * m, 0.2); usure(1.6 * m, H / 2, 2.4 * m, 2 * m, 0.28); usure(W - 1.6 * m, H / 2, 2.4 * m, 2 * m, 0.28);
  for (let k = 0; k < 50; k++) usure(r() * W, r() * H, (0.4 + r()) * m, (0.3 + r() * 0.6) * m, 0.06);
  const X = (x) => (x + DIM.TL / 2) * m, Y = (z) => (z + DIM.Tl / 2) * m;
  g.strokeStyle = "rgba(245,245,238,0.92)"; g.lineWidth = 0.09 * m;
  const L = DIM.L / 2, l = DIM.l / 2;
  g.strokeRect(X(-L), Y(-l), DIM.L * m, DIM.l * m);
  g.beginPath(); g.moveTo(X(0), Y(-l)); g.lineTo(X(0), Y(l)); g.stroke();
  g.beginPath(); g.arc(X(0), Y(0), 3 * m, 0, Math.PI * 2); g.stroke();
  g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(X(0), Y(0), 0.14 * m, 0, Math.PI * 2); g.fill();
  for (const s of [-1, 1]) { g.beginPath(); g.arc(X(s * L), Y(0), 6 * m, s < 0 ? -Math.PI / 2 : Math.PI / 2, s < 0 ? Math.PI / 2 : Math.PI * 1.5); g.stroke();
    g.beginPath(); g.arc(X(s * (L - 6)), Y(0), 0.12 * m, 0, Math.PI * 2); g.fill(); }
  if (logo) { const w = 4.2 * m, h = w * logo.height / logo.width; g.globalAlpha = 0.35; g.drawImage(logo, X(0) - w / 2, Y(0) - h / 2, w, h); g.globalAlpha = 1; }
  g.globalCompositeOperation = "destination-out"; for (let k = 0; k < 12000; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.14})`; g.fillRect(r() * W, r() * H, 2, 2); }
  return c;
}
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
/** Les barreaux de la barrière (le remplissage entre les deux lisses), pour un alphaTest. */
function peindreBarreaux() {
  const [c, g] = toile(64, 64); g.clearRect(0, 0, 64, 64); g.fillStyle = "#fff";
  for (let k = 0; k < 4; k++) g.fillRect(k * 16 + 6, 0, 4, 64);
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
/** Le sol vivant : sur la toile qui se répète, deux bruits à l'échelle du monde (plaques sèches de décembre, herbe plus
 *  ou moins dense) ; plus de répétition visible, pas une texture de plus. */
function solVivant(m, { sec = 0xa89c5e, fort = 0.5, contraste = 0.4, flaques = 0, cle = "sol" } = {}) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uSec = { value: new THREE.Color(sec) }; s.uniforms.uFort = { value: fort }; s.uniforms.uContraste = { value: contraste }; s.uniforms.uFlaques = { value: flaques };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSolM;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSolM = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vSolM; uniform vec3 uSec; uniform float uFort; uniform float uContraste; uniform float uFlaques;
      float hS(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float nS(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hS(i), hS(i + vec2(1, 0)), f.x), mix(hS(i + vec2(0, 1)), hS(i + vec2(1, 1)), f.x), f.y); }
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
  m.customProgramCacheKey = () => `bola-hippodrome-${cle}-v3`;
  return m;
}
/** L'atlas du feuillage de décembre, quatre tuiles de 256 px : 0 des branches nues, 1 des feuilles rousses sur leurs
 *  branches, 2 un feuillage vert (chênes verts, lierre), 3 des aiguilles sombres (pleines, pour les conifères). Chaque
 *  tuile est une gerbe qui part du bas, au centre : une carte posée dans le houppier rayonne depuis son cœur. */
function peindreFeuillage() {
  const T = 256; const [c, g] = toile(T * 4, T); const r = alea(31); g.clearRect(0, 0, T * 4, T);
  const branche = (ox, x, y, a, l, w, n) => {
    const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
    g.lineWidth = Math.max(1, w * 0.8); g.beginPath(); g.moveTo(ox + x, y); g.quadraticCurveTo(ox + (x + x2) / 2 + (r() - 0.5) * l * 0.25, (y + y2) / 2, ox + x2, y2); g.stroke();
    if (n > 0) for (let k = 0, m = 2 + (r() < 0.4 ? 1 : 0); k < m; k++) branche(ox, x2, y2, a + (r() - 0.5) * 1.3, l * (0.62 + r() * 0.15), w * 0.62, n - 1);
    return [x2, y2];
  };
  const gerbe = (ox, coul, n = 7, prof = 4) => { g.strokeStyle = coul; g.lineCap = "round"; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + r() * 0.5; branche(ox, T / 2 + Math.cos(a) * 6, T / 2 + Math.sin(a) * 6, a, 26 + r() * 16, 3.5 + r() * 1.5, prof); } };
  const feuilles = (ox, teintes, nb, taille) => {
    for (let k = 0; k < nb; k++) {
      const a = r() * Math.PI * 2, d = Math.pow(r(), 0.75) * T * (0.36 + 0.1 * Math.sin(a * 5 + ox)), x = T / 2 + Math.cos(a) * d, y = T / 2 + Math.sin(a) * d;
      if (x < 4 || x > T - 4 || y < 4 || y > T - 4) continue;
      g.fillStyle = teintes[Math.floor(r() * teintes.length)]; g.beginPath(); g.ellipse(ox + x, y, taille * (0.6 + r() * 0.6), taille * (0.35 + r() * 0.3), r() * 3.14, 0, Math.PI * 2); g.fill();
    }
  };
  gerbe(0, "rgb(112,102,94)", 14, 5);
  gerbe(T, "rgb(74,62,52)", 6); feuilles(T, ["#8a6a3a", "#9a7840", "#76603a", "#a88a4a", "#6a5a36", "#7e6e44", "#5f6236"], 1500, 5);
  gerbe(2 * T, "rgb(60,52,44)", 6); feuilles(2 * T, ["#3c5427", "#47602c", "#2f4720", "#566b33", "#41592a"], 2600, 5.5);
  { const ox = 3 * T; g.fillStyle = "#24381f"; g.fillRect(ox, 0, T, T); for (let k = 0; k < 5000; k++) { g.fillStyle = r() < 0.5 ? "rgba(60,90,50,0.5)" : "rgba(10,20,8,0.5)"; g.fillRect(ox + r() * T, r() * T, 1 + r() * 2, 3 + r() * 5); } }
  return c;
}
/** Un houppier en cartes : n cartes de la tuile k (atlas peindreFeuillage), posées du cœur vers le dehors, deux faces,
 *  la normale de chaque coin tirée du centre (le houppier est éclairé comme un volume, pas comme des plaques). */
function houppierCartes({ n = 16, R = 3, cy = 6, etire = 1, tuile = 0, graine = 1 }) {
  const r = alea(graine); const pos = [], nor = [], uv = [], col = [];
  const C = new THREE.Vector3(0, cy, 0), d = new THREE.Vector3(), dr = new THREE.Vector3(), up = new THREE.Vector3(), t = new THREE.Vector3();
  const coin = (p, u, v) => { pos.push(p.x, p.y, p.z); const q = p.clone().sub(C); q.y /= etire; q.normalize(); q.y = q.y * 0.7 + 0.3; q.normalize(); nor.push(q.x, q.y, q.z);
    uv.push((tuile + 0.02 + u * 0.96) / 4, v); const h = Math.min(1, Math.max(0, (p.y - (cy - R * etire)) / (2 * R * etire))); const k = 0.48 + 0.55 * h; col.push(k, k, k); };
  for (let i = 0; i < n; i++) {
    // une touffe : centrée dans le volume du houppier (plus vers le dehors), tournée au hasard
    d.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); const loin = 0.35 + 0.5 * Math.sqrt(r());
    const M0 = C.clone().addScaledVector(d, R * loin); M0.y = cy + (M0.y - cy) * etire;
    t.set(r() - 0.5, (r() - 0.5) * 0.6, r() - 0.5).normalize(); dr.crossVectors(t, new THREE.Vector3(0, 1, 0)); if (dr.lengthSq() < 1e-4) dr.set(1, 0, 0); dr.normalize(); up.crossVectors(dr, t).normalize();
    const S = R * (0.62 + r() * 0.3);
    const p0 = M0.clone().addScaledVector(dr, -S).addScaledVector(up, -S), p1 = M0.clone().addScaledVector(dr, S).addScaledVector(up, -S);
    const p2 = M0.clone().addScaledVector(dr, S).addScaledVector(up, S), p3 = M0.clone().addScaledVector(dr, -S).addScaledVector(up, S);
    coin(p0, 0, 0); coin(p1, 1, 0); coin(p2, 1, 1); coin(p0, 0, 0); coin(p2, 1, 1); coin(p3, 0, 1);
    coin(p1, 1, 0); coin(p0, 0, 0); coin(p3, 0, 1); coin(p1, 1, 0); coin(p3, 0, 1); coin(p2, 1, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); return g;
}
/** Le tronc et les maîtresses branches (pour les arbres nus, c'est ce qu'on voit), fusionnés. */
function troncBranches(h, nb, graine) {
  const r = alea(graine); const geos = [];
  const tr = new THREE.CylinderGeometry(0.13, 0.3, h, 6); tr.translate(0, h / 2, 0); geos.push(tr);
  for (let i = 0; i < nb; i++) {
    const a = r() * 6.28, y0 = h * (0.55 + r() * 0.4), l = 1.6 + r() * 1.6, el = 0.5 + r() * 0.5;
    const A = new THREE.Vector3(0, y0, 0), B = new THREE.Vector3(Math.cos(a) * l, y0 + l * el, Math.sin(a) * l);
    const g = new THREE.CylinderGeometry(0.04, 0.1, A.distanceTo(B), 5, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); geos.push(g);
  }
  for (const g of geos) g.deleteAttribute("uv");
  return mergeGeometries(geos.map((g) => g.toNonIndexed()));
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
  const HORIZON = new THREE.Color(0xd3dbe2);
  scene.background = HORIZON.clone(); scene.fog = new THREE.Fog(HORIZON, 170, 1100);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.88; renderer.outputColorSpace = THREE.SRGBColorSpace;
  // (3e passe : les joueurs projettent leur ombre au soleil de décembre, longue ; la carte d'ombre suit donc chaque image,
  // sur le seul city : 52 m de côté, 1024 px sur le téléphone)
  renderer.shadowMap.enabled = !!Q.ombres; renderer.shadowMap.type = Q.ombreDouce ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = !!Q.ombres;
  const temps = { value: 0 };
  const majTemps = [];
  const camera = new THREE.PerspectiveCamera(35, largeur / hauteur, 0.1, 1600);
  // tout ce qui n'est pas le city, 12 cm plus bas que son gazon (le sol de la simulation, y = 0) : les aplats du décor
  // ne passent jamais au-dessus du terrain
  const dehors = new THREE.Group(); dehors.name = "st_salle"; dehors.position.y = -0.12; scene.add(dehors);
  const city = new THREE.Group(); city.name = "city"; scene.add(city);

  const [logoSymbole, logoBola, sigleSfl] = await Promise.all([svgImage(base + "symbole-blanc.svg"), svgImage(base + "logo-blanc.svg"), svgImage(base + "sfl.svg")]);
  await pause();

  // ---- la lumière : un dimanche de décembre vers 14 h (soleil à 15° du sud-sud-ouest, derrière la caméra de la télé)
  const soleilDir = new THREE.Vector3(-0.52, 0.29, -0.8).normalize();
  scene.add(new THREE.HemisphereLight(0xcfdcec, 0x434a2e, 0.9));
  const soleil = new THREE.DirectionalLight(0xffe4c4, 4.6); soleil.position.copy(soleilDir).multiplyScalar(60); soleil.target.position.set(0, 0, 0);
  scene.add(soleil, soleil.target);
  if (Q.ombres) {
    soleil.castShadow = true; soleil.shadow.mapSize.set(Q.tailleOmbre, Q.tailleOmbre); const sc = soleil.shadow.camera;
    sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 10; sc.far = 140; sc.updateProjectionMatrix(); soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.04;
  }

  // ---- le ciel : un dôme en dégradé, le halo du soleil, quelques voiles de nuages
  {
    const g = new THREE.SphereGeometry(1400, 32, 16);
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSoleil: { value: soleilDir }, uHorizon: { value: HORIZON }, uZenith: { value: new THREE.Color(0x7c9cc4) }, uTemps: temps },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `uniform vec3 uSoleil; uniform vec3 uHorizon; uniform vec3 uZenith; uniform float uTemps; varying vec3 vDir;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { vec3 d = normalize(vDir); float y = max(d.y, 0.0);
          vec3 c = mix(uHorizon, uZenith, pow(y, 0.55));
          float s = max(dot(d, uSoleil), 0.0); c += vec3(1.0, 0.86, 0.66) * (pow(s, 8.0) * 0.35 + pow(s, 600.0) * 3.0);
          // des nuages de décembre : une couche de stratocumulus, bord éclairé côté soleil, ventre gris bleuté
          vec2 q = d.xz / (d.y + 0.1) * 1.3 + vec2(uTemps * 0.003, 0.0);
          float nu = n(q) * 0.5 + n(q * 2.1 + 3.0) * 0.27 + n(q * 4.7 + 9.0) * 0.15 + n(q * 11.0) * 0.08;
          float nu2 = n(q + vec2(0.06, 0.04)) * 0.5 + n(q * 2.1 + 3.06) * 0.27 + n(q * 4.7 + 9.1) * 0.15;
          float couv = smoothstep(0.44, 0.72, nu) * smoothstep(0.015, 0.2, y);
          vec3 ventre = vec3(0.64, 0.68, 0.74), bord = vec3(1.0, 0.95, 0.88);
          vec3 nc = mix(ventre, bord, clamp(0.35 + (nu - nu2) * 6.0 + s * 0.5, 0.0, 1.0));
          c = mix(c, nc, couv * 0.85);
          c = mix(c, uHorizon, 1.0 - smoothstep(0.0, 0.06, y));
          gl_FragColor = vec4(c, 1.0); }` });
    const ciel = new THREE.Mesh(g, m); ciel.name = "ciel"; ciel.frustumCulled = false; ciel.renderOrder = -10; dehors.add(ciel);
  }

  // ---- l'horizon : deux bandes peintes (la métropole derrière les arbres), voilées comme le serait la brume à cette
  // distance ; elles ferment le décor sans un sommet de plus que deux cylindres
  for (const [rayon, ton, graine, haut, dens] of [[1000, 0xb7c1c7, 3, 80, 0.8], [620, 0x8b978c, 8, 62, 1]]) {
    const t = texDe(peindreHorizon(graine, ton, 2048, 256, dens)); t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(rayon > 800 ? 4 : 3, 1); t.anisotropy = 4;
    const g = new THREE.CylinderGeometry(rayon, rayon, haut, 96, 1, true); g.translate(0, haut / 2 - 5, 0);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.BackSide, fog: false }));
    o.name = "horizon"; o.renderOrder = -5; o.frustumCulled = false; dehors.add(o);
  }
  await pause();

  // ---- les sols : l'herbe partout, puis les aplats (piste, terrains, allées, parking), chacun un peu au-dessus
  const herbeTex = texDe(peindreSol("#5a6f38", 34, 11, 60), 1); herbeTex.repeat.set(260, 260);
  const matHerbe = solVivant(new THREE.MeshLambertMaterial({ map: herbeTex }), { cle: "herbe" });
  { const g = new THREE.CircleGeometry(1300, 48); g.rotateX(-Math.PI / 2); const sol = new THREE.Mesh(g, matHerbe); sol.receiveShadow = !!Q.ombres; sol.name = "herbe"; dehors.add(sol); }
  const decal = (m, k) => { m.polygonOffset = true; m.polygonOffsetFactor = -k; m.polygonOffsetUnits = -k * 2; return m; };
  const posee = (g, mat, nom, parent = dehors, recoit = true) => { if (!g) return null; const o = new THREE.Mesh(g, mat); o.name = nom; o.receiveShadow = recoit && !!Q.ombres; o.matrixAutoUpdate = false; o.updateMatrix(); parent.add(o); return o; };
  const ombres = []; // [x, z, hauteur du houppier (0 : un mât), rayon] : les ombres portées, peintes plus bas
  const anneau = (sol, role) => paires(PISTES.find((p) => p.sol === sol && p.role === role)?.p || []);
  // la piste : le sable fibré (sombre), puis l'anneau en herbe, tondu en bandes
  const sableExt = anneau("sand", "outer"), sableInt = anneau("sand", "inner"), herbeInt = anneau("grass", "inner");
  const texSable = texDe(peindreSol("#57494d", 30, 5, 30)); texSable.repeat.set(1, 1);
  const uvMonde = (g, k) => { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i) / k; uv[2 * i + 1] = p.getZ(i) / k; } g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g; };
  if (sableExt.length > 2 && sableInt.length > 2) posee(uvMonde(aplat(sableExt, 0.02, [sableInt]), 9), decal(solVivant(new THREE.MeshLambertMaterial({ map: texSable }), { sec: 0x5c5049, fort: 0.35, contraste: 0.2, cle: "sable" }), 1), "piste_sable");
  if (sableInt.length > 2 && herbeInt.length > 2) {
    const t = texDe(peindreSol("#68863f", 26, 9, 20)); posee(uvMonde(aplat(sableInt, 0.03, [herbeInt]), 7), decal(solVivant(new THREE.MeshLambertMaterial({ map: t }), { fort: 0.4, cle: "herbe" }), 2), "piste_herbe");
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
  allees.push(uvMonde(aplat([[-DIM.TL / 2 - 2.2, -DIM.Tl / 2 - 2.2], [DIM.TL / 2 + 2.2, -DIM.Tl / 2 - 2.2], [DIM.TL / 2 + 2.2, DIM.Tl / 2 + 2.2], [-DIM.TL / 2 - 2.2, DIM.Tl / 2 + 2.2]], 0.05), 4));
  posee(fondre(allees), matBitume, "allees");
  posee(fondre(rues), matRue, "rues");
  await pause();

  // ---- les terrains voisins : gazon (synthétique plus sombre), lignes, buts, poteaux de rugby, mâts d'éclairage
  const blancs = [], tubesBlancs = [], mats = [], lampes = [], verts = { herbe: [], synth: [] };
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
      for (let k = 0; k < 4; k++) { mats.push(poutre(V(B[k], BARRIERE_H), V(B[k + 1], BARRIERE_H), 0.06, 0.06)); mats.push(poutre(V(B[k], BARRIERE_H / 2), V(B[k + 1], BARRIERE_H / 2), 0.03, BARRIERE_H)); }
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
  posee(fondre(verts.herbe), decal(solVivant(new THREE.MeshLambertMaterial({ map: texDe(peindreSol("#5d7d3a", 22, 4, 30)) }), { fort: 0.6, cle: "herbe" }), 4), "terrains_herbe");
  posee(fondre(verts.synth), decal(solVivant(new THREE.MeshLambertMaterial({ map: texDe(peindreSol("#2f5b33", 16, 6, 10)) }), { sec: 0x3f5a3a, fort: 0.3, contraste: 0.15, cle: "herbe" }), 4), "terrains_synth");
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
  const matBlanc = new THREE.MeshLambertMaterial({ color: 0xf2f2ee });
  posee(fondre(blancs), decal(new THREE.MeshBasicMaterial({ color: 0xdedfd8, side: THREE.DoubleSide }), 5), "lignes_terrains", dehors, false);
  posee(fondre(tubesBlancs), matBlanc, "tubes_blancs", dehors, false);
  { const g = new THREE.BoxGeometry(0.09, 1.0, 0.09); g.translate(0, 0.5, 0); const im = new THREE.InstancedMesh(g, matBlanc, poteauxLice.length); const M = new THREE.Matrix4();
    poteauxLice.forEach(([x, z], i) => im.setMatrixAt(i, M.makeTranslation(x, 0, z))); im.name = "lices"; dehors.add(im); }
  const matAcier = new THREE.MeshLambertMaterial({ color: 0x8c9196 });
  posee(fondre(mats), matAcier, "mats", dehors, false);
  posee(fondre(lampes), new THREE.MeshLambertMaterial({ color: 0x3b3e42, emissive: 0x111111 }), "projecteurs", dehors, false);
  await pause();

  // ---- les bâtiments : briques rouges de Marcq (maisons à deux pans), enduit clair (immeubles), la tribune de
  // l'hippodrome (socle vitré, bloc arrière, gradins, auvent sur poteaux). Les fenêtres sont dessinées par le shader
  // (aFen), à l'échelle du monde : aucune texture, aucun sommet de plus.
  {
    const geos = []; const kMur = new THREE.Color(), kToit = new THREE.Color();
    const BRIQUES = [0x8d4f3a, 0x9a5a40, 0x7e4634, 0xa76a4e, 0x86503f, 0x93583f], ENDUITS = [0xd6d0c4, 0xc8c3b8, 0xe0dcd2, 0xbdb7ab];
    const TUILES = [0x3d3a3b, 0x463f3c, 0x5a3a30, 0x6b4234, 0x4f4a48];
    const peindre = (g, mur, toit, fen) => {
      const n = g.attributes.normal, c = new Float32Array(n.count * 3), f = new Float32Array(n.count);
      for (let i = 0; i < n.count; i++) { const haut = n.getY(i) > 0.5, k = haut ? toit : mur; c[3 * i] = k.r; c[3 * i + 1] = k.g; c[3 * i + 2] = k.b; f[i] = haut ? 0 : fen; }
      g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.setAttribute("aFen", new THREE.BufferAttribute(f, 1)); if (g.attributes.uv) g.deleteAttribute("uv"); return g;
    };
    const extruder = (pts, h, y0, mur, toit, fen) => {
      let g; try { g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => v2(x, z))), { depth: h, bevelEnabled: false }); } catch { return; }
      g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); geos.push(peindre(g.toNonIndexed(), mur, toit, fen));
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
        bloc(R, -L - 1.5, L + 1.5, l + 3.2, l + 3.5, h + 1.2, h + 2.8, 0x1f3a2c);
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
        const g = toitDeuxPans(R, h - hf * 0.6, hf); geos.push(peindre(g, kToit, kToit, 0));
      } else extruder(pts, h, 0, kMur, kToit, 1);
    }
    const matBati = new THREE.MeshLambertMaterial({ vertexColors: true });
    matBati.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aFen; varying float vFen; varying vec3 vBatM; varying vec3 vBatN;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvFen = aFen; vBatM = (modelMatrix * vec4(transformed, 1.0)).xyz; vBatN = normalize(mat3(modelMatrix) * objectNormal);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vFen; varying vec3 vBatM; varying vec3 vBatN;")
        .replace("#include <color_fragment>", `#include <color_fragment>
        if (vFen > 0.5) {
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
        }`);
    };
    matBati.customProgramCacheKey = () => "bola-hippodrome-bati-v1";
    posee(fondre(geos), matBati, "batiments", dehors, false);
  }
  await pause();

  // ---- les haies, les voitures du parking
  {
    const geos = [];
    for (const h of HAIES) { const pts = paires(h); for (let i = 0; i + 1 < pts.length; i++) geos.push(poutre(V(pts[i], 0.8), V(pts[i + 1], 0.8), 1.2, 1.6)); }
    posee(fondre(geos), new THREE.MeshLambertMaterial({ color: 0x435c2e }), "haies", dehors, false);
    // les voitures : une caisse et un habitacle, posées en rangées dans les parkings
    const voitures = [];
    for (const p of PARKINGS) {
      const pts = paires(p); if (pts.length < 3) continue; const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
      const dedans = (x, z) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
      for (let x = Math.min(...xs) + 2; x < Math.max(...xs) - 2; x += 2.6) for (let z = Math.min(...zs) + 3; z < Math.max(...zs) - 3; z += 6) if (dedans(x, z) && r() < 0.55) voitures.push([x, z]);
    }
    if (voitures.length) {
      const caisse = new THREE.BoxGeometry(1.8, 0.75, 4.2); caisse.translate(0, 0.55, 0); const hab = new THREE.BoxGeometry(1.6, 0.6, 2.2); hab.translate(0, 1.2, -0.2);
      const g = mergeGeometries([caisse, hab]); const im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff }), voitures.length);
      const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), c = new THREE.Color(); const TEINTES = [0x1b1c1e, 0xe9e9e6, 0x8b8e92, 0x2b3b55, 0x5c1f1f, 0xb8b9b6, 0x404244];
      voitures.forEach(([x, z], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.1); im.setMatrixAt(i, M.compose(new THREE.Vector3(x, 0, z), q, s)); im.setColorAt(i, c.setHex(TEINTES[Math.floor(r() * TEINTES.length)])); });
      im.name = "voitures"; dehors.add(im);
    }
  }

  // ---- les arbres : ceux d'OSM, et deux rangs autour de la piste (les jardins de Marcq). Trois silhouettes : des
  // feuillus en fin d'automne, des peupliers, des conifères ; leurs ombres, longues (le soleil de décembre est bas).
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
    // (c : hauteur du cœur du houppier, rho : son rayon, pour l'ombre ; part : la part cumulée de chaque forme)
    const formes = [
      { geo: houppierCartes({ n: 22, R: 3.1, cy: 6.4, tuile: 0, graine: 3 }), tronc: troncBranches(6.2, 6, 3), teintes: [0xd8ccd0, 0xcfc4bf, 0xe0d6d2], c: 6.4, rho: 2.2, part: 0.16 },
      { geo: houppierCartes({ n: 16, R: 2.9, cy: 5.8, tuile: 1, graine: 5 }), tronc: troncBranches(5.4, 5, 5), teintes: [0xffffff, 0xf0e6d6, 0xffefd8], c: 5.8, rho: 2.7, part: 0.48 },
      { geo: houppierCartes({ n: 18, R: 2.8, cy: 5.2, tuile: 2, graine: 7 }), tronc: troncBranches(4.6, 4, 7), teintes: [0xffffff, 0xe8f0e0, 0xf4f4e6], c: 5.2, rho: 2.8, part: 0.64 },
      { geo: houppierCartes({ n: 18, R: 1.5, cy: 8.4, etire: 3.0, tuile: 1, graine: 9 }), tronc: troncBranches(10.5, 3, 9), teintes: [0xffffff, 0xf2ead8], c: 8.4, rho: 1.6, part: 0.82 },
      { geo: null, tronc: null, teintes: [0xffffff, 0xe4ecdf, 0xd4dccd], c: 5.5, rho: 2.3, part: 1 },
    ];
    { const cs = []; for (const [rr, hh, y] of [[2.7, 4.2, 3.9], [2.1, 3.6, 5.9], [1.4, 3.0, 7.9], [0.7, 2.0, 9.4]]) { const g = new THREE.ConeGeometry(rr, hh, 9); g.translate(0, y, 0); cs.push(g.toNonIndexed()); }
      const g = mergeGeometries(cs); const p = g.attributes.position, col = new Float32Array(p.count * 3), uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const k = 0.55 + 0.5 * Math.min(1, Math.max(0, (p.getY(i) - 2) / 8)) + (Math.hypot(p.getX(i), p.getZ(i)) > 0.5 ? 0.08 : -0.1); col[3 * i] = col[3 * i + 1] = col[3 * i + 2] = k;
        uv.setXY(i, (3 + 0.1 + 0.8 * ((p.getX(i) * 0.37 + p.getZ(i) * 0.21 + p.getY(i) * 0.13) % 1 + 1) % 1) / 4, 0.1 + 0.8 * ((p.getY(i) * 0.29) % 1)); }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3)); formes[4].geo = g; formes[4].tronc = troncBranches(3, 0, 11); }
    const parForme = formes.map(() => []);
    for (const p of garde) { const u = r(); parForme[formes.findIndex((f) => u < f.part)].push(p); }
    const atlas = texDe(peindreFeuillage()); atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
    const matFeuilles = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: 0.42 });
    const matBois = new THREE.MeshLambertMaterial({ color: 0x4a4038 });
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0);
    formes.forEach((f, k) => {
      const liste = parForme[k]; if (!liste.length) return;
      const im = new THREE.InstancedMesh(f.geo, matFeuilles, liste.length), imT = new THREE.InstancedMesh(f.tronc, matBois, liste.length);
      liste.forEach(([x, z, e0], i) => {
        const e = e0 * (0.8 + r() * 0.5), eh = e * (0.88 + r() * 0.3); q.setFromAxisAngle(Y, r() * 6.28); s.set(e, eh, e);
        M.compose(new THREE.Vector3(x, 0, z), q, s); im.setMatrixAt(i, M); im.setColorAt(i, c.setHex(f.teintes[Math.floor(r() * f.teintes.length)]).multiplyScalar(0.95 + r() * 0.15));
        imT.setMatrixAt(i, M);
        ombres.push([x, z, f.c * eh, f.rho * e * (k === 0 || k === 3 ? 0.6 : 1)]);
      });
      im.name = "arbres_" + k; imT.name = "arbres_bois_" + k; dehors.add(im, imT);
    });
  }
  await pause();

  // ---- les ombres portées (arbres, mâts) : des taches allongées loin du soleil, dessinées au sol, un seul appel
  {
    const d = new THREE.Vector2(-soleilDir.x, -soleilDir.z).normalize(), tanE = soleilDir.y / Math.hypot(soleilDir.x, soleilDir.z), sinE = soleilDir.y;
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const liste = [];
    // (les mâts du city, posés plus bas, aux coins de la place ; pas celui dont l'ombre traverserait le terrain)
    if (!Q.ombres) for (const [x, z] of [[DIM.TL / 2 + 2.5, DIM.Tl / 2 + 1.8], [-DIM.TL / 2 - 2.5, DIM.Tl / 2 + 1.8], [DIM.TL / 2 + 2.5, -DIM.Tl / 2 - 1.8]]) ombres.push([x, z, 11, 0]);
    for (const [x, z, hc, rho] of ombres) {
      if (rho > 0) { const D = hc / tanE; liste.push([x + d.x * D, z + d.y * D, rho * 1.9, (2 * rho / sinE) * 0.85]); const Dt = Math.max(0, hc - rho) / tanE; liste.push([x + d.x * Dt / 2, z + d.y * Dt / 2, 0.5, Dt]); }
      else { const D = hc / tanE; liste.push([x + d.x * D / 2, z + d.y * D / 2, 0.8, D]); }
    }
    const im = new THREE.InstancedMesh(g, decal(new THREE.MeshBasicMaterial({ color: 0x050a03, map: texDe(peindreTache()), transparent: true, opacity: 0.66, depthWrite: false }), 6), liste.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(d.x, d.y)), s = new THREE.Vector3();
    liste.forEach(([x, z, w, l], i) => { s.set(w, 1, l); im.setMatrixAt(i, M.compose(new THREE.Vector3(x, 0.09, z), q, s)); });
    im.name = "ombres_portees"; im.renderOrder = 1; dehors.add(im);
  }

  // ================================================================ le city
  // le gazon (celui du plateau, peint ici) et ses fibres en couches, comme au plateau
  const texGazon = texDe(peindreGazon(Q.gazon, logoSymbole)); texGazon.repeat.set(1, 1); texGazon.wrapS = texGazon.wrapT = THREE.ClampToEdgeWrapping;
  const gGazon = new THREE.PlaneGeometry(DIM.TL, DIM.Tl); gGazon.rotateX(-Math.PI / 2); gGazon.translate(0, 0.002, 0);
  const matGazon = decal(new THREE.MeshLambertMaterial({ map: texGazon }), 6);
  const solCity = new THREE.Mesh(gGazon, matGazon); solCity.name = "plan_sol"; solCity.receiveShadow = !!Q.ombres; city.add(solCity);
  const hauteurFibre = 0.032;
  {
    const fibres = new THREE.MeshLambertMaterial({ map: texGazon });
    fibres.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aCouche; varying float vCouche; varying vec2 vMonde;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvCouche = aCouche; vMonde = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying float vCouche; varying vec2 vMonde;
        float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
        .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        { vec2 p = vMonde * 260.0; vec2 ip = floor(p), fp = fract(p) - 0.5; float hb = 0.55 + 0.45 * hh(ip); vec2 o = vec2(hh(ip + 3.1), hh(ip + 7.7)) - 0.5;
          float rr = length(fp - o * 0.5) / (0.5 * (1.0 - vCouche * 0.85));
          vec2 dp = fwidth(p); float loin = smoothstep(0.3, 0.75, max(dp.x, dp.y));
          if (vCouche > mix(hb, 0.66, loin) || rr * (1.0 - loin) > 1.0) discard; }`);
    };
    fibres.customProgramCacheKey = () => "bola-hippodrome-fibres-v1";
    const g = gGazon.clone(); const im = new THREE.InstancedMesh(g, fibres, Q.couches); const M = new THREE.Matrix4(), rangs = new Float32Array(Q.couches), col = new THREE.Color();
    for (let i = 1; i <= Q.couches; i++) { const u = i / Q.couches; im.setMatrixAt(i - 1, M.makeTranslation(0, u * hauteurFibre, 0)); rangs[i - 1] = u; im.setColorAt(i - 1, col.setScalar(0.5 + 0.5 * u)); }
    g.setAttribute("aCouche", new THREE.InstancedBufferAttribute(rangs, 1)); im.name = "gazon_fibres"; im.receiveShadow = !!Q.ombres; im.frustumCulled = false; im.renderOrder = -1; city.add(im);
  }

  // la barrière : des poteaux carrés tous les 2 m, deux lisses, des barreaux entre les deux (un alphaTest) ; anthracite
  const BX = DIM.TL / 2, BZ = DIM.Tl / 2, H = BARRIERE_H;
  {
    const acier = new THREE.MeshLambertMaterial({ color: 0x2c3034 });
    const geos = []; const coins = [[-BX, -BZ], [BX, -BZ], [BX, BZ], [-BX, BZ], [-BX, -BZ]];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [coins[k], coins[k + 1]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // (les lisses et les poteaux juste derrière la ligne de la simulation : la balle rebondit sur leur face)
      const o = (p) => [p[0] + Math.sign(p[0]) * 0.05, p[1] + Math.sign(p[1]) * 0.05];
      geos.push(poutre(V(o(a), H - 0.03), V(o(b), H - 0.03), 0.07, 0.06), poutre(V(o(a), 0.1), V(o(b), 0.1), 0.06, 0.2));
      const n = Math.round(l / 2);
      for (let i = 0; i <= n; i++) { const p = o([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); geos.push(poutre(V(p, 0), V(p, H + 0.04), 0.08)); }
    }
    const o = posee(fondre(geos), acier, "barriere", city, false); if (o) o.castShadow = !!Q.ombres;
    const tb = texDe(peindreBarreaux()); tb.wrapT = THREE.ClampToEdgeWrapping;
    const remplir = new THREE.MeshLambertMaterial({ color: 0x2c3034, map: tb, alphaTest: 0.5, side: THREE.DoubleSide });
    const panneaux = [];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [coins[k], coins[k + 1]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const g = new THREE.PlaneGeometry(l, H - 0.26); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * l / 0.64);
      g.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate((a[0] + b[0]) / 2 + Math.sign(a[0] + b[0]) * 0.05, 0.2 + (H - 0.26) / 2, (a[1] + b[1]) / 2 + Math.sign(a[1] + b[1]) * 0.05); panneaux.push(g);
    }
    const p = posee(fondre(panneaux), remplir, "barriere_barreaux", city, false); if (p) p.castShadow = !!Q.ombres;
    // les bâches de la SFL et de BOLA, attachées sur la barrière d'en face (vues par la caméra de la télé) et aux bouts
    const tBola = texDe(peindreBache(logoBola)), tSfl = texDe(peindreBache(sigleSfl));
    for (const t of [tBola, tSfl]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
    const bache = (t, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.75), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
      m.position.set(x, 0.52, z); m.rotation.y = ry; m.name = "bache"; city.add(m); };
    bache(tBola, -9, BZ + 0.09, Math.PI); bache(tSfl, -3.5, BZ + 0.09, Math.PI); bache(tBola, 3.5, BZ + 0.09, Math.PI); bache(tSfl, 9, BZ + 0.09, Math.PI);
    bache(tBola, -BX - 0.09, 5.5, Math.PI / 2); bache(tSfl, BX + 0.09, -5.5, -Math.PI / 2);
  }
  // les buts de foot à cinq : les tubes blancs du cadre du filet (le filet lui-même est celui du jeu, rendu/effets.js)
  {
    const geos = []; const [bl, bh, bp] = DIM.but; const coin = [bp * 0.6, bh * 0.8];
    for (const s of [-1, 1]) {
      const x = s * DIM.L / 2, P = (dx, y, z) => new THREE.Vector3(x + s * dx, y, z);
      for (const z of [-bl / 2, bl / 2]) { geos.push(tube(P(0, 0, z), P(0, bh, z), 0.05), tube(P(0, bh, z), P(coin[0], coin[1], z), 0.025), tube(P(coin[0], coin[1], z), P(bp, 0, z), 0.025)); }
      geos.push(tube(P(0, bh, -bl / 2), P(0, bh, bl / 2), 0.05), tube(P(coin[0], coin[1], -bl / 2), P(coin[0], coin[1], bl / 2), 0.025), tube(P(bp, 0.02, -bl / 2), P(bp, 0.02, bl / 2), 0.025));
    }
    const o = posee(fondre(geos), new THREE.MeshStandardMaterial({ color: 0xf4f4f1, roughness: 0.35, metalness: 0.1 }), "buts", city, false); if (o) o.castShadow = !!Q.ombres;
  }
  // les quatre mâts du city, aux coins, tournés vers le terrain (éteints : il fait jour)
  {
    const R = { c: [0, 0], u: [1, 0], v: [0, 1] }; const avant = mats.length, lav = lampes.length;
    for (const [s, t] of [[-BX - 2.5, -BZ - 1.8], [BX + 2.5, BZ + 1.8], [-BX - 2.5, BZ + 1.8], [BX + 2.5, -BZ - 1.8]]) mat(R, s, t, 11, -s, -t);
    const o = posee(fondre(mats.slice(avant)), matAcier, "mats_city", city, false); if (o) o.castShadow = !!Q.ombres;
    posee(fondre(lampes.slice(lav)), new THREE.MeshLambertMaterial({ color: 0x3b3e42 }), "projecteurs_city", city, false);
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
    posee(fondre(bois), new THREE.MeshLambertMaterial({ color: 0x7a5a3c }), "bancs", city, false);
    posee(fondre(fer), new THREE.MeshLambertMaterial({ color: 0x2f3a33 }), "mobilier", city, false);
  }

  // ---- l'environnement (les reflets des matières brillantes : ballon, maillots) : le ciel et l'herbe, une fois
  {
    const pm = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene(); env.background = null;
    const ciel = dehors.getObjectByName("ciel").clone(); env.add(ciel);
    const sol = new THREE.Mesh(new THREE.CircleGeometry(300, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4f6234 })); sol.position.y = -1; env.add(sol);
    scene.environment = pm.fromScene(env, 0.02, 0.5, 2000).texture; scene.environmentIntensity = 0.7; pm.dispose();
  }

  // ---- la post-production (celle du plateau, plus légère : pas de traînées, un halo presque éteint)
  const rt = new THREE.WebGLRenderTarget(largeur, hauteur, { type: THREE.HalfFloatType, samples: Q.msaa });
  const composer = new EffectComposer(renderer, rt); composer.setSize(largeur, hauteur);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(largeur * Q.bloom, hauteur * Q.bloom), 0.2, 0.4, 2.6); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let fxaa = null; if (Q.fxaa) { fxaa = new FXAAPass(); composer.addPass(fxaa); }
  const etalon = new ShaderPass(ETALON); composer.addPass(etalon);
  etalon.uniforms.uChaud.value = 0.2; etalon.uniforms.uGrain.value = 0.012;

  // ---- l'arrivée (l'intro du match, lue par match.js) : du parking, on traverse la piste par le passage, on longe le
  // city par son bout, puis la caméra monte à sa place de télé, du côté de la piste
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  const chemin = new THREE.CatmullRomCurve3([P(-104, 3.4, 4), P(-84, 2.8, -4), P(-66, 2.4, -10), P(-46, 2.6, 6), P(-30, 3.4, -6), P(-16, 6.5, -20), P(-3, 9.5, -25)]);
  const visee = new THREE.CatmullRomCurve3([P(-60, 1.6, -4), P(-40, 1.4, 2), P(-22, 1.2, 0), P(-8, 1.0, 0), P(-2, 0.6, 0), P(0, 0.3, 0), P(0, 0.2, 0)]);
  const lisse = (u) => u * u * (3 - 2 * u);
  const arrivee = (u, pos, vise) => { const s = lisse(Math.min(1, Math.max(0, u))); chemin.getPoint(s, pos); visee.getPoint(s, vise); return { fov: 50 - 10 * s }; };

  // ---- la chauffe : les textures, puis un rendu (les programmes liés hors du premier match)
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.map) renderer.initTexture(m.map); });
  await pause();
  camera.position.set(0, 9, -26); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  try { await renderer.compileAsync(scene, camera); } catch { /* le premier rendu compilera */ }
  renderer.shadowMap.needsUpdate = !!Q.ombres;

  function rendre(t, vue = null) {
    temps.value = t; etalon.uniforms.uTemps.value = t; for (const f of majTemps) f(t);
    if (vue) { renderer.setRenderTarget(null); renderer.render(scene, vue); return; }
    composer.render();
  }
  return {
    scene, camera, renderer, composer, emplacements: {}, envCube: { value: null }, ao: null, trainees: null, points: { rond: new THREE.Vector3() }, plans: {},
    cadrer() {}, rendre, majTemps, temps, bloom, etalon, DIM, fxaa, lyres: null, flashs: null, infos: { terrain: "hippodrome" }, arrivee,
    ombresJoueurs: !!Q.ombres, majOmbres() { renderer.shadowMap.needsUpdate = !!Q.ombres; }, majReflets() {}, logos: { bola: logoBola, sfl: sigleSfl, symbole: logoSymbole },
  };
}
