// Les devantures (22/12/2026, Sabri : « il marche, comme dans GTA. Il marche et hop, il rentre dans la boutique »). Un
// portique de métal noir en avant de la façade, l'enseigne allumée, une baie de 4 m sur l'intérieur, et des portes de verre
// qui coulissent quand on approche. Celui de Bola est cannelé ; celui de Crampons porte des crampons, comme une semelle ; la
// salle Dubly garde ses portes fermées sur son hall : on y joue, on ne s'y promène pas.
//
// Le repère est celui du seuil (seuils.js) : x vers la droite de celui qui entre, z vers la rue ; tout est dehors, z ≥ 0. Une
// couleur par sommet, comme les portes (portes.js) : au-delà de 1, c'est de la lumière. Une devanture : le métal, le verre,
// l'enseigne, et la vitrine vue de loin (une image de l'intérieur, public/jeu/aventure/vitrine-<plan>.webp, qui s'efface quand
// la vraie pièce est là, maisons-vue.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { alea, image, souder, toile } from './matieres.js';
import { bte, teindre, tuyau } from './mobilier.js';
import { touffe } from './portes.js';
import { eclairer } from './lumiere.js';
import { LOGO, peindreLogo } from './logo.js';
import { BAIE, PASSAGE } from './pieces/magasins.js';

const { PI, max } = Math, METAL = '#15151a', CLAIR = '#24242a', L = 3.1, H = 3.9, B = BAIE.l / 2, P = PASSAGE.l / 2, HP = PASSAGE.h, HB = BAIE.h;
const INTER = 'Inter, Arial, sans-serif', GENRES = { boutique: { plante: '#2f4a26' }, crampons: { plante: '#3c6b2c' }, salle: { fermee: true } };
/** À quelle distance les portes s'ouvrent (m). */
const APPROCHE = 6.5;

/** Le portique d'un genre : ce qui ne bouge pas, puis chacun des deux battants. */
function metal(genre) {
  const l = [], R = alea(21), G = GENRES[genre];
  // les deux piliers, le bandeau, sa corniche
  for (const s of [-1, 1]) {
    l.push(bte(L - B, 2.92, 0.14, s * (L + B) / 2, 1.46, 0.07, METAL), bte(L - B + 0.02, 0.16, 0.2, s * (L + B) / 2, 0.08, 0.1, '#5d5c5a'));
    if (genre === 'crampons') for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) l.push(teindre(new THREE.CylinderGeometry(0.034, 0.058, 0.07, 14).rotateX(PI / 2).translate(s * (B + 0.17 + i * 0.254), 0.4 + j * 0.29, 0.175), CLAIR));
    else for (let i = 0; i < (genre === 'salle' ? 6 : 13); i++) { const e = (L - B - 0.1) / (genre === 'salle' ? 6 : 13); l.push(bte(genre === 'salle' ? e - 0.03 : 0.038, 2.72, genre === 'salle' ? 0.03 : 0.06, s * (B + 0.05 + e * (i + 0.5)), 1.54, genre === 'salle' ? 0.155 : 0.165, CLAIR)); }
  }
  l.push(bte(2 * L, H - 2.92, 0.28, 0, (H + 2.92) / 2, 0.14, METAL), bte(2 * L + 0.1, 0.05, 0.36, 0, H + 0.02, 0.18, CLAIR), bte(2 * L + 0.02, 0.028, 0.3, 0, 2.922, 0.15, CLAIR));
  // le cadre de la baie : jambages, traverses, meneaux ; le seuil de pierre
  for (const s of [-1, 1]) l.push(bte(0.07, HB + 0.1, 0.12, s * (B + 0.02), (HB + 0.1) / 2, 0.06, METAL), bte(0.045, HB, 0.09, s * (P + 0.032), HB / 2, 0.05, METAL), bte(B - P, 0.1, 0.09, s * (B + P) / 2, 0.05, 0.05, METAL));
  l.push(bte(2 * B, 0.12, 0.12, 0, HB + 0.06, 0.06, METAL), bte(2 * P + 0.06, 0.05, 0.1, 0, HP + 0.03, 0.055, METAL), bte(2 * L, 0.05, 0.42, 0, 0, 0.21, '#6f6e6c'), bte(1.5, 0.012, 0.36, 0, 0.03, 0.22, '#1b1b1d'));
  // l'enseigne en drapeau : un disque noir au bout de son bras
  if (genre !== 'salle') l.push(tuyau([L + 0.12, 3.42, 0.1], [L + 0.12, 3.42, 0.42], 0.022, 0.022, METAL, 8), teindre(new THREE.CylinderGeometry(0.37, 0.37, 0.09, 36).rotateZ(PI / 2).translate(L + 0.12, 3.42, 0.76), METAL), bte(0.05, 0.3, 0.1, L + 0.12, 3.42, 0.06, METAL));
  // deux bacs carrés, du buis chez Bola, un carré de pelouse chez Crampons
  if (G.plante) for (const s of [-1, 1]) {
    const x = s * (L - 0.5), z = 0.62; l.push(bte(0.5, 0.5, 0.5, x, 0.25, z, '#101012'));
    if (genre === 'crampons') { l.push(bte(0.46, 0.05, 0.46, x, 0.515, z, G.plante), bte(0.46, 0.006, 0.05, x, 0.545, z, '#eceae2')); for (let k = 0; k < 90; k++) { const a = x + (R() - 0.5) * 0.44, b = z + (R() - 0.5) * 0.44; if (Math.abs(b - z) > 0.03) l.push(teindre(new THREE.ConeGeometry(0.009, 0.05 + R() * 0.04, 3).rotateZ((R() - 0.5) * 0.7).translate(a, 0.56, b), ['#467a34', '#548c3e', '#3a682a'][k % 3])); } }
    else l.push(bte(0.44, 0.02, 0.44, x, 0.5, z, '#241a12'), touffe(0.3, x, 0.76, z, G.plante, R), touffe(0.2, x + 0.06, 1.05, z - 0.03, G.plante, R));
  }
  const battant = (s) => { const x = s * P / 2, m = [bte(P - 0.01, 0.09, 0.035, x, 0.05, 0.028, METAL), bte(P - 0.01, 0.05, 0.035, x, HP - 0.025, 0.028, METAL)]; for (const k of [-1, 1]) m.push(bte(0.04, HP, 0.035, x + k * (P / 2 - 0.025), HP / 2, 0.028, METAL)); m.push(bte(0.022, 0.55, 0.03, s * 0.075, 1.1, 0.065, '#8f9094')); return m; };
  return coudre([souder(l), souder(battant(-1)), souder(battant(1))]);
}
/** Trois morceaux en un : le premier ne bouge pas, les deux autres glissent chacun de son côté (aCote). */
function coudre(l) { [0, -1, 1].forEach((c, k) => l[k]?.setAttribute('aCote', new THREE.BufferAttribute(new Float32Array(l[k].attributes.position.count).fill(c), 1))); return mergeGeometries(l.filter(Boolean)); }
/** Les verres : les deux panneaux fixes et l'imposte, puis les deux battants. */
function verres() { const q = (l, h, x, y, z) => { const g = new THREE.PlaneGeometry(l, h).translate(x, y, z); g.deleteAttribute('uv'); return g; }; return coudre([mergeGeometries([-1, 1].map((s) => q(B - P - 0.07, HB - 0.1, s * (B + P + 0.05) / 2, HB / 2 + 0.05, 0.055)).concat(q(2 * P, HB - HP - 0.05, 0, (HB + HP) / 2 + 0.03, 0.055))), q(P - 0.07, HP - 0.14, -P / 2, HP / 2 + 0.02, 0.028), q(P - 0.07, HP - 0.14, P / 2, HP / 2 + 0.02, 0.028)]); }

const TW = 1024, TH = 512;
/** L'image des enseignes : le bandeau, le disque, ce qui est collé sur la vitre. */
function peindre(genre, titre) {
  const [c, g] = toile(TW, TH), W = TW, h = 160; g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, W, h + 9); /* (un peu plus bas que le bandeau : son bord ne prend pas le vide d'en dessous) */ g.textAlign = 'center'; g.textBaseline = 'middle';
  const poser = () => { if (genre === 'boutique') { const l = 470; peindreLogo(g, W / 2 - l / 2, h / 2 - (l * LOGO) / 2, l, '#ffffff'); } else { g.fillStyle = '#ffffff'; g.font = `800 92px ${INTER}`; g.letterSpacing = genre === 'salle' ? '10px' : '2px'; g.fillText(titre.toUpperCase(), W / 2, h / 2 + 5, W - 80); g.letterSpacing = '0px'; } };
  // la lueur des lettres sur le métal, puis les lettres
  g.save(); g.shadowColor = 'rgba(255,240,214,.55)'; g.shadowBlur = 46; poser(); g.shadowBlur = 20; poser(); g.restore(); poser();
  // le disque : la lune de Bola, ou la semelle
  const semelle = (x, y, e, clair, noir) => { g.save(); g.translate(x, y); g.scale(e, e); g.rotate(0.24); g.fillStyle = clair; g.beginPath(); g.moveTo(0, -84); g.bezierCurveTo(44, -84, 50, -30, 34, 8); g.bezierCurveTo(28, 26, 36, 44, 32, 64); g.bezierCurveTo(28, 90, -26, 90, -30, 62); g.bezierCurveTo(-34, 38, -22, 22, -32, 0); g.bezierCurveTo(-52, -44, -34, -84, 0, -84); g.fill(); g.fillStyle = noir; for (const [a, b] of [[-16, -54], [14, -58], [-22, -18], [20, -22], [-14, 44], [16, 46], [-10, 70], [14, 70]]) { g.beginPath(); g.arc(a, b, 7.5, 0, 7); g.fill(); } g.restore(); };
  g.fillStyle = '#0b0b0d'; g.fillRect(0, 172, 256, 256); g.save(); g.beginPath(); g.arc(128, 300, 122, 0, 7); g.lineWidth = 7; g.strokeStyle = '#ffffff'; g.stroke(); g.restore();
  if (genre === 'crampons') semelle(128, 300, 0.98, '#ffffff', '#0b0b0d'); else { const l = 1150; g.save(); g.beginPath(); g.rect(40, 212, 176, 176); g.clip(); peindreLogo(g, 128 - l * 0.0732, 300 - l * 0.1597, l, '#ffffff', { symbole: true }); g.restore(); }
  // sur la vitre : le symbole, et la collection
  g.fillStyle = '#ffffff'; if (genre === 'boutique') { g.font = `800 74px ${INTER}`; g.fillText('AFRIQUE 27', 776, 238, 480); } else if (genre === 'crampons') { semelle(392, 300, 1.2, '#ffffff', 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.save(); g.translate(392, 300); g.scale(1.2, 1.2); g.rotate(0.24); for (const [a, b] of [[-16, -54], [14, -58], [-22, -18], [20, -22], [-14, 44], [16, 46], [-10, 70], [14, 70]]) { g.beginPath(); g.arc(a, b, 7.5, 0, 7); g.fill(); } g.restore(); g.globalCompositeOperation = 'source-over'; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Les plans des enseignes. aFeu : 1, allumé ; 0, du vinyle blanc sur la vitre. */
function enseignes(genre) {
  const l = [], q = (g, [x, y, w, h], f) => { const V = g.attributes.uv; for (let k = 0; k < V.count; k++) V.setXY(k, (x + V.getX(k) * w) / TW, 1 - (y + (1 - V.getY(k)) * h) / TH); g.setAttribute('aFeu', new THREE.BufferAttribute(new Float32Array(V.count).fill(f), 1)); l.push(g); };
  q(new THREE.PlaneGeometry(2 * L - 0.02, (2 * L - 0.02) * (160 / 1024)).translate(0, (H + 2.94) / 2, 0.2825), [0, 0, 1024, 160], 1);
  if (genre !== 'salle') for (const s of [-1, 1]) q(new THREE.CircleGeometry(0.355, 40).rotateY(s * PI / 2).translate(L + 0.12 + s * 0.0465, 3.42, 0.76), [0, 172, 256, 256], 1);
  if (genre === 'boutique') q(new THREE.PlaneGeometry(1.0, 1.0 * (90 / 480)).translate((B + P) / 2 + 0.02, 0.42, 0.06), [536, 193, 480, 90], 0);
  if (genre === 'crampons') q(new THREE.PlaneGeometry(0.42, 0.42).translate((B + P) / 2 + 0.02, 0.5, 0.06), [264, 172, 256, 256], 0);
  return mergeGeometries(l);
}

/** Le hall de la salle Dubly, peint : le fond (la porte ouverte sur le terrain), le sol, le côté, le plafond. */
function hall() {
  const [c, g] = toile(1024, 1024), deg = (x0, y0, x1, y1, ...k) => { const q = g.createLinearGradient(x0, y0, x1, y1); k.forEach((v, i) => q.addColorStop(i / (k.length - 1), v)); return q; };
  // le fond, 4 × 2,8 m
  g.fillStyle = deg(0, 0, 0, 358, '#23272d', '#343a42'); g.fillRect(0, 0, 512, 358); g.fillStyle = '#15181c'; g.fillRect(0, 338, 512, 20); g.save(); g.beginPath(); g.rect(136, 66, 240, 292); g.clip();
  g.fillStyle = deg(0, 66, 0, 250, '#e9eef2', '#b9c6d1'); g.fillRect(136, 66, 240, 184); for (let k = 0; k < 5; k++) { g.fillStyle = ['#b4392c', '#c9c4b6'][k % 2]; g.fillRect(136, 196 + k * 9, 240, 8); } g.fillStyle = '#ffffff'; for (const x of [180, 256, 332]) g.fillRect(x - 16, 82, 32, 7);
  g.fillStyle = deg(0, 240, 0, 358, '#c99a5e', '#a87840'); g.fillRect(136, 240, 240, 118); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(136, 252); g.lineTo(376, 252); g.stroke(); g.beginPath(); g.ellipse(256, 252, 92, 38, 0, 0, PI); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); for (let k = 0; k <= 10; k++) { g.moveTo(208 + k * 9.6, 186); g.lineTo(208 + k * 9.6, 250); } for (let k = 0; k <= 7; k++) { g.moveTo(208, 186 + k * 9); g.lineTo(304, 186 + k * 9); } g.stroke(); g.strokeStyle = '#d23a2e'; g.lineWidth = 6; g.strokeRect(208, 184, 96, 70); g.restore();
  g.strokeStyle = '#0d0f11'; g.lineWidth = 8; g.strokeRect(136, 62, 240, 300); g.fillStyle = '#1b8f4d'; g.fillRect(236, 30, 40, 18); g.fillStyle = '#e8fff0'; g.fillRect(240, 34, 14, 10); g.fillStyle = '#fff'; g.font = `800 30px ${INTER}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(68, 150); g.fillStyle = '#b4392c'; g.fillRect(-44, -60, 88, 120); g.fillStyle = '#ffffff'; g.font = `800 25px ${INTER}`; g.fillText('LES', 0, -16); g.fillText('ROIS', 0, 14); g.restore();
  g.save(); g.translate(444, 150); g.fillStyle = '#d8d4ca'; g.fillRect(-46, -58, 92, 116); g.fillStyle = '#23272d'; for (let k = 0; k < 6; k++) g.fillRect(-36, -44 + k * 16, 46 + ((k * 13) % 26), 6); g.restore();
  // le sol, 4 × 5 m (le fond en haut) : la lumière du terrain s'y couche
  g.fillStyle = '#3a3d42'; g.fillRect(0, 512, 512, 512); g.fillStyle = 'rgba(0,0,0,.35)'; for (let k = 1; k < 8; k++) { g.fillRect(k * 64, 512, 2, 512); g.fillRect(0, 512 + k * 64, 512, 2); } { const q = g.createRadialGradient(256, 512, 10, 256, 512, 380); q.addColorStop(0, 'rgba(255,214,160,.75)'); q.addColorStop(1, 'rgba(255,214,160,0)'); g.fillStyle = q; g.fillRect(0, 512, 512, 512); }
  // le côté, 5 × 2,8 m (le fond à gauche) : des casiers, un banc, la vitrine des coupes
  g.fillStyle = deg(0, 0, 0, 358, '#2b3037', '#3b424b'); g.fillRect(512, 0, 512, 358); for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? '#7a2c25' : '#8a352c'; g.fillRect(540 + k * 26, 96, 24, 214); g.fillStyle = 'rgba(0,0,0,.5)'; for (let j = 0; j < 4; j++) g.fillRect(545 + k * 26, 112 + j * 6, 14, 2); g.fillRect(558 + k * 26, 200, 3, 12); }
  g.fillStyle = '#0f1113'; g.fillRect(796, 84, 200, 150); g.fillStyle = deg(0, 88, 0, 230, '#ffe9bf', '#8a6a3a'); g.fillRect(802, 90, 188, 138); g.fillStyle = '#2a1e12'; g.fillRect(802, 160, 188, 4); g.fillStyle = '#c9962e'; for (const [x, y, e] of [[830, 160, 1], [874, 160, 1.3], [918, 160, 1], [958, 160, 0.8], [846, 228, 1.2], [902, 228, 1], [950, 228, 1.2]]) { g.beginPath(); g.moveTo(x - 14 * e, y - 40 * e); g.lineTo(x + 14 * e, y - 40 * e); g.quadraticCurveTo(x + 12 * e, y - 16 * e, x + 3 * e, y - 12 * e); g.lineTo(x + 3 * e, y - 5 * e); g.lineTo(x + 10 * e, y); g.lineTo(x - 10 * e, y); g.lineTo(x - 3 * e, y - 5 * e); g.lineTo(x - 3 * e, y - 12 * e); g.quadraticCurveTo(x - 12 * e, y - 16 * e, x - 14 * e, y - 40 * e); g.fill(); }
  g.fillStyle = '#9a7548'; g.fillRect(540, 306, 236, 10); g.fillStyle = '#15181c'; g.fillRect(512, 340, 512, 18);
  // le plafond, 4 × 5 m : deux dalles de lumière
  g.fillStyle = '#202327'; g.fillRect(512, 512, 512, 512); g.fillStyle = '#ffffff'; for (const y of [612, 822]) g.fillRect(640, y, 256, 74);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; return t;
}
/** La vitrine peinte : une image à plat (vue de loin, elle s'efface), ou un vrai volume derrière la vitre (salle : fond, sol, côtés et plafond lus dans hall()). */
function matiereVitrine(U, tex, volume, uFondu, uGain) {
  const m = new THREE.MeshLambertMaterial({ color: '#000000' });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tVue: { value: tex }, uFondu, uGain }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLo, vOe;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLo = position; vOe = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLo, vOe; uniform sampler2D tVue; uniform float uFondu, uGain;').replace('#include <emissivemap_fragment>', volume ? `
      { vec3 d = vLo - vOe; d.z = min(d.z, -1e-3); vec3 b = vec3(d.x > 0. ? ${B.toFixed(2)} : -${B.toFixed(2)}, d.y > 0. ? ${HB.toFixed(2)} : 0., -5.), t = (b - vec3(vLo.xy, 0.)) / d; float k = min(t.x, min(t.y, t.z)); vec3 p = vec3(vLo.xy, 0.) + d * k; vec2 u = vec2(p.x / ${(2 * B).toFixed(2)} + .5, p.y / ${HB.toFixed(2)}); float f = clamp(-p.z / 5., 0., 1.), o = .55 + .45 * f;
        vec4 g = k == t.z ? vec4(u.x * .5, u.y * .3496, 0., .6504) : k == t.y ? (d.y < 0. ? vec4(u.x * .5, f * .5, 0., 0.) : vec4(u.x * .5, f * .5, .5, 0.)) : vec4((1. - f) * .5, u.y * .3496, .5, .6504); totalEmissiveRadiance += textureLod(tVue, g.xy + g.zw, 0.).rgb * o * uGain; }`
      : `if (uFondu < .999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= uFondu) discard; totalEmissiveRadiance += texture2D(tVue, vec2(vLo.x / ${(2 * B).toFixed(2)} + .5, vLo.y / ${HB.toFixed(2)})).rgb * uGain;`);
  };
  m.customProgramCacheKey = () => `bola-vitrine-v1:${volume}`; return eclairer(m, U);
}

const formes = new Map(), garder = (cle, f) => { if (!formes.has(cle)) formes.set(cle, f()); return formes.get(cle); };
/** Ce qui coulisse suit uOuvre ; le noir a un reflet de métal, la lumière s'allume avec la nuit. */
function matiereMetal(U, uOuvre) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uOuvre = uOuvre; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCote; uniform float uOuvre; varying vec3 vCo;').replace('#include <color_vertex>', '#include <color_vertex>\nvCo = color;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += aCote * uOuvre;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCo;').replace('#include <color_fragment>', 'bool feuP = vCo.r > 1.001; vec3 brille = feuP ? vCo - 1. : vec3(0.); diffuseColor.rgb *= feuP ? vec3(.8) : vCo;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += brille * (.35 + .65 * uAllume);');
  };
  m.customProgramCacheKey = () => 'bola-devanture-v1'; return eclairer(m, U, { ombrage: 0.35, vernis: '(max(vCo.r, vCo.b) < .03 ? .55 : 0.)' });
}
function matiereVerre(U, uOuvre) {
  const m = new THREE.MeshLambertMaterial({ color: '#000000', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.uOuvre = uOuvre; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCote; uniform float uOuvre;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += aCote * uOuvre;'); };
  m.customProgramCacheKey = () => 'bola-vitre-v1'; return eclairer(m, U, { vernis: 1 });
}
function matiereEnseigne(U, tex) {
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFeu; varying float vFeu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFeu = aFeu;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFeu;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFeu * (.8 + 1.7 * uAllume);'); };
  m.customProgramCacheKey = () => 'bola-enseigne-v1'; return eclairer(m, U);
}

/**
 * Une devanture, posée au nu de la façade f ({ x, z, nx, nz }, repère de la ville). genre : 'boutique', 'crampons' (le plan de la
 * pièce, pieces/plans.js) ou 'salle'. Rend { groupe, bacs (à contourner), maj, fondre, liberer }.
 */
export function creerDevanture(genre, f, U, { titre = '' } = {}) {
  const groupe = new THREE.Group(), uOuvre = { value: 0 }, uFondu = { value: 1 }, uGain = { value: genre === 'salle' ? 0.9 : 1 }, salle = genre === 'salle', tex = peindre(genre, titre), vue = salle ? hall() : image(`vitrine-${genre}.webp`), jetable = [tex]; let fini = false, ouvert = 0;
  const M = [new THREE.Mesh(garder(genre, () => metal(genre)), matiereMetal(U, uOuvre)), new THREE.Mesh(garder(`${genre}-enseignes`, () => enseignes(genre)), matiereEnseigne(U, tex)), new THREE.Mesh(garder('verres', verres), matiereVerre(U, uOuvre))]; M[0].castShadow = M[0].receiveShadow = M[1].receiveShadow = true; M[2].renderOrder = 3;
  const g = garder('baie', () => { const q = new THREE.PlaneGeometry(BAIE.l, BAIE.h).translate(0, BAIE.h / 2, 0.006); q.deleteAttribute('uv'); return q; }); let vitrine = null;
  Promise.resolve(vue).then((t) => { if (fini) { t.dispose(); return; } jetable.push(t); vitrine = new THREE.Mesh(g, matiereVitrine(U, t, salle, uFondu, uGain)); vitrine.visible = uFondu.value > 0.001; vitrine.layers.enable(1); vitrine.name = 'vitrine'; groupe.add(vitrine); M.push(vitrine); }).catch(() => {});
  for (const m of M) { m.layers.enable(1); groupe.add(m); } groupe.name = `devanture-${genre}`; groupe.position.set(f.x, 0, f.z); groupe.rotation.y = Math.atan2(f.nx, f.nz);
  return {
    groupe, bacs: GENRES[genre].plante ? [-1, 1].map((s) => ({ x: f.x + s * (L - 0.5) * f.nz + 0.62 * f.nx, z: f.z - s * (L - 0.5) * f.nx + 0.62 * f.nz })) : [],
    /** L'image de la vitrine s'efface (1 : elle est là ; 0 : on voit la vraie pièce). gain : ce que l'exposition de la rue lui prend. */
    fondre(v, gain = 1) { uFondu.value = v; uGain.value = gain; if (vitrine) vitrine.visible = v > 0.001; },
    /** Les portes : (x, z) le joueur, dans la ville ; libre : la pièce est là, on peut entrer. */
    maj(dt, x, z, libre) { const d = Math.hypot(x - f.x, z - f.z), o = !salle && libre && d < APPROCHE + ouvert; ouvert = max(0, Math.min(1, ouvert + (o ? dt : -dt) / 0.55)); uOuvre.value = (P + 0.02) * (0.5 - 0.5 * Math.cos(PI * ouvert)); M[2].visible = d < 90; },
    get ouvert() { return ouvert; },
    liberer() { fini = true; groupe.removeFromParent(); for (const m of M) m.material.dispose(); for (const t of jetable) t.dispose(); },
  };
}
