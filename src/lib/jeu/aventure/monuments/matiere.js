// La matière des monuments (22/12/2026) : la pierre et ses assises, la brique, l'ardoise, le zinc, la vitre et la pièce
// derrière, le vitrail, le fer, les bas-reliefs. Une seule matière pour tout un monument : chaque sommet dit laquelle il
// porte (macon.js, T). La lumière est celle de la ville (lumiere.js, eclairer) ; la brique, l'enduit et la vitre sont ceux
// des maisons (facades.js, outils). La nuit, un monument est éclairé d'en bas, et ses vitraux de l'intérieur.
import * as THREE from 'three';
import { outils } from '../facades.js';
import { alea, toile } from '../matieres.js';
import { TEXTES } from './macon.js';

let RELIEF = null, MOTS = null;
/** Un bas-relief qui se répète : des figures drapées au travail, en hauteurs (0 le fond, 1 le nez des figures). */
function texRelief() {
  if (RELIEF) return RELIEF; const L = 1024, H = 256, [, x] = toile(L, H), r = alea(41); x.fillStyle = '#000'; x.fillRect(0, 0, L, H); x.lineCap = x.lineJoin = 'round'; x.globalCompositeOperation = 'lighten';
  // un boudin : des traits de plus en plus fins et clairs, donc un relief rond
  const boudin = (P, e, haut = 1) => { for (let k = 0; k < 7; k++) { const t = 1 - k / 7, v = Math.round(255 * haut * Math.sqrt(1 - t * t * 0.96)); x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = e * t; for (const d of [-L, 0, L]) { x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(a + d, b) : x.moveTo(a + d, b))); x.stroke(); } } };
  for (let i = 0; i < 13; i++) {
    const X = (i + 0.5) * (L / 13) + (r() - 0.5) * 26, p = (r() - 0.5) * 40, h = 196 + r() * 16, s = r() < 0.5 ? -1 : 1, assis = r() < 0.28, base = H - 14, bassin = base - h * (assis ? 0.32 : 0.48), ep = bassin - h * 0.27, tx = X + p * 0.5;
    boudin([[X - 10, base], [X - 6 + p * 0.1, bassin]], 25, 0.75); boudin([[X + 14 * s + (assis ? 26 * s : 0), base], [X + (assis ? 26 * s : 6 * s), bassin + (assis ? 4 : 0)], [X, bassin]], 25, 0.85); boudin([[X, bassin], [tx, ep]], 40, 0.95); boudin([[tx - 15, ep], [tx + 15, ep]], 21, 0.95); boudin([[tx + p * 0.12, ep - 20], [tx + p * 0.14 + 0.1, ep - 25]], 30, 1);
    for (const b of [-1, 1]) { const m = [tx + b * 22 + s * r() * 20, ep + 22 + r() * 18], f = [m[0] + s * (14 + r() * 18), m[1] - 26 + r() * 46]; boudin([[tx + b * 15, ep + 2], m, f], 13, 0.9); } for (let k = 0; k < 5; k++) boudin([[X - 16 + k * 8, bassin - 6], [X - 22 + k * 11 + r() * 5, base - 6]], 5, 0.98);
    const o = r(), ox = X + s * 40; if (o < 0.4) for (let k = 0; k < 3; k++) boudin([[ox - 9 + k * 5, base - 14 - k * 17], [ox + 9 + k * 5, base - 14 - k * 17]], 18, 0.6); else if (o < 0.7) { for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283, b = a + 0.53; boudin([[ox + Math.cos(a) * 27, base - 36 + Math.sin(a) * 27], [ox + Math.cos(b) * 27, base - 36 + Math.sin(b) * 27]], 8, 0.55); if (k % 2) boudin([[ox, base - 36], [ox + Math.cos(a) * 27, base - 36 + Math.sin(a) * 27]], 5, 0.5); } } else boudin([[ox, base], [ox + s * 6, base - h * 0.86]], 7, 0.6);
  }
  for (let k = 0; k < 46; k++) { const a = r() * L, b = 20 + r() * 90; boudin([[a, b], [a + (r() - 0.5) * 22, b + 14 + r() * 12]], 10 + r() * 8, 0.3); } // le feuillage du fond
  const src = x.getImageData(0, 0, L, H).data, d = new Uint8Array(L * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const g = (a, b) => src[(Math.min(H - 1, Math.max(0, b)) * L + ((a + L) % L)) * 4], o = ((H - 1 - j) * L + i) * 4; d[o] = g(i, j); d[o + 1] = 128 + Math.max(-127, Math.min(127, (g(i - 2, j) - g(i + 2, j)) * 1.1)); d[o + 2] = 128 + Math.max(-127, Math.min(127, (g(i, j + 2) - g(i, j - 2)) * 1.1)); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, L, H); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return (RELIEF = t);
}
/** Les inscriptions, une ligne chacune. */
function texMots() {
  if (MOTS) return MOTS; const n = TEXTES.length, h = 48, [c, x] = toile(1024, h * n); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'center';
  TEXTES.forEach((m, i) => { x.font = '700 30px Inter, Arial, sans-serif'; const l = x.measureText(m).width; x.save(); x.translate(512, h * (i + 0.53)); x.scale(1000 / l, 1.18); x.fillText(m, 0, 0); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return (MOTS = t);
}

/** La matière d'un monument. voile : la même, transparente, pour les grilles, les balustres et les inscriptions. */
export function matiereMonuments(monde, voile = false) {
  const mat = new THREE.MeshLambertMaterial(voile ? { transparent: true, depthWrite: false, side: THREE.DoubleSide } : {}), u = { tRelief: { value: texRelief() }, tMotsM: { value: texMots() } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aU, aC, aM; uniform float uT, uVent; varying vec4 vU; varying vec3 vC; flat varying vec4 vMt; varying vec3 vNo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = aU * .01; vC = aC.rgb * aC.rgb * aC.a * 1.5; vMt = vec4(aM.xy, aM.zw / 255.); vNo = mat3(modelMatrix) * normal;\nif (aM.x > 23.5) { float u = aU.x * .01, w = uT * (3.2 + uVent) + aM.z * .1 - u * 6.5 + position.y * .5; transformed += normal * sin(w) * .16 * u * (.5 + .5 * uVent); transformed.y -= u * u * .22 + .05 * u * sin(w * .7); vC *= .86 + .20 * cos(w) * u; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vU; varying vec3 vC; flat varying vec4 vMt; varying vec3 vNo; uniform sampler2D tRelief, tMotsM;
      ${outils(monde)}
      float trait(float e, float w, float f) { return min(clamp((w + .5 * f - e) / f, 0., 1.), 2. * w / f); }
      vec3 cielPres(vec3 V, vec3 N) { vec3 r = reflect(V, N); return cielVers(normalize(vec3(r.x, abs(r.y) + .02, r.z))); }`)
      .replace('#include <color_fragment>', `
      gBo = vec2(0.); gEm = vec3(0.); gJour = dot(uHorizon + uZenith, vec3(.17)) * 1.35 + .02;
      vec3 V = vMo - cameraPosition; float dist = length(V); V /= dist; vec3 N0 = normalize(vNo); ${voile ? 'if (!gl_FrontFacing) N0 = -N0;' : ''}
      vec3 T0 = abs(N0.y) > .96 ? vec3(1., 0., 0.) : normalize(vec3(N0.z, 0., -N0.x)), B0 = abs(N0.y) > .96 ? vec3(0., 0., 1.) : cross(N0, T0);
      float ty = vMt.x, pa = vMt.y, a = vMt.z, noirV = 1., alpha = 1., sale = 1.; vec2 p = vU.xy; vec3 c = vC; float fw = fwidth(p.x) + fwidth(p.y), fin = 1. - smoothstep(24., 80., dist), fr = pow(1. - clamp(-dot(V, N0), 0., 1.), 4.);
      vec2 su = texture2D(tBruit, vec2(vMo.x * .73 + vMo.z * .61, vMo.y) / 5.3).rg;
      ${voile ? `
      if (ty < 20.5) { // une grille : 0 des barreaux, 1 un balcon à volutes, 2 un portail ouvragé, 3 des croisillons, 4 des quatre-feuilles de pierre
        float h = max(vU.w, .4), y = p.y - (vU.z > 0. ? vU.z : p.y - fract(p.y / h) * h), t; vec2 q;
        if (pa < .5) { q = vec2((fract(p.x / .13) - .5) * .13, y); t = max(1. - smoothstep(.009, .009 + fw, abs(q.x)), max(step(y, .05), step(h - .06, y))); }
        else if (pa < 1.5) { float w = h * .92; q = vec2((fract(p.x / w) - .5) * w, y - h * .48); vec2 m = vec2(abs(q.x), q.y) - vec2(w * .24, h * .12), n = vec2(abs(q.x), q.y) - vec2(w * .22, -h * .20); float r1 = abs(length(m) - h * .17), r2 = abs(length(n) - h * .13), sp = abs(length(m) - h * (.045 + .10 * fract(atan(m.y, m.x) / 6.283 + .5)));
          float d = min(min(r1, r2), min(sp, min(abs(q.x), abs(abs(q.x) - w * .5)))); t = max(1. - smoothstep(.012, .012 + fw, d), max(step(y, .07), step(h - .07, y))); }
        else if (pa < 2.5) { q = vec2((fract(p.x / .55) - .5) * .55, (fract(p.y / .72) - .5) * .72); vec2 m = vec2(abs(q.x), abs(q.y)) - vec2(.13, .17); float d = min(min(abs(length(m) - .10), abs(length(m) - .035)), min(abs(q.x), min(abs(abs(q.x) - .275), abs(abs(q.y) - .36)))); t = 1. - smoothstep(.014, .014 + fw, d); }
        else if (pa > 3.5) { y = clamp(p.y - vU.z, 0., h); q = vec2((fract(p.x / h) - .5) * h, y - h * .5); vec2 m = abs(q); float d = min(length(m - vec2(h * .19, 0.)), length(m - vec2(0., h * .19))) - h * .175; t = max(smoothstep(-fw * .5, fw * .5, d), max(step(y, .07), step(h - .07, y))); }
        else { float w = max(vU.z, .3); q = (fract(vec2(p.x + p.y, p.x - p.y) / w) - .5) * w; t = 1. - smoothstep(.022, .022 + fw, min(abs(q.x), abs(q.y))); }
        float moyen = pa < .5 ? .26 : pa < 1.5 ? .52 : pa < 2.5 ? .36 : pa < 3.5 ? .28 : .62; alpha = mix(t, moyen, smoothstep(.05, .22, fw)); c *= .8 + .3 * t; if (pa < 3.5) gEm += cielPres(V, N0) * fr * .10 * alpha; else c *= .8 + .3 * su.g;
      } else if (ty < 21.5) { // des balustres, entre le socle et la tablette
        float h = max(vU.w, .3), e = .30, x = (fract(p.x / e) - .5) * e, y = clamp(p.y - vU.z, 0., h) / h, yy = fract((p.y - vU.z) / h); y = yy; float r = .055 + .055 * exp(-pow((y - .34) * 5.2, 2.)) + .035 * smoothstep(.90, .96, y) + .035 * smoothstep(.10, .04, y) + .02 * bande(y, .60, .68, .02);
        float t = 1. - smoothstep(r - fw * .5, r + fw * .5, abs(x)); alpha = mix(t, .62, smoothstep(.10, .40, fw)); float s = clamp(x / r, -1., 1.); gBo.x = s * 1.2 * (1. - smoothstep(.05, .2, fw)); c *= mix(.62, 1., sqrt(max(0., 1. - s * s))); alpha *= 1.;
      } else if (ty < 22.5) alpha = texture2D(tMotsM, vec2(p.x, 1. - (pa + .9 - p.y * .8) / ${TEXTES.length}.)).a;
      else if (ty < 23.5) { alpha = vU.z * vU.z * vU.w; c = vec3(0.); } // l'ombre d'une saillie
      else if (pa < .5) c *= p.x < .333 ? vec3(.012, .035, .28) : p.x < .667 ? vec3(.80) : vec3(.62, .015, .03); // les drapeaux
      else if (pa < 1.5) { vec2 q = (p - .5) * vec2(1.5, 1.); float an = atan(q.y, q.x), k = floor(an / .5236 + .5) * .5236; vec2 e = q - vec2(cos(k), sin(k)) * .30; c *= mix(vec3(.004, .035, .33), vec3(.85, .62, .02), step(length(e), .048)); }
      else if (pa < 2.5) { float g = p.y - p.x * .45; c *= g > .34 ? vec3(.80) : g > .22 ? vec3(.62, .02, .04) : g > .16 ? vec3(.80) : g > .02 ? vec3(.02, .12, .42) : vec3(.80); }` : `
      if (ty < .5) { // la pierre : 0 sculptée, 1 en assises, 2 à refends
        vec4 n = texture2D(tBruit, p / 1.9 + a); float net = 1. - smoothstep(.03, .16, fw); c *= 1. + (n.r - .5) * .15 * fin; gBo += (n.ra - .5) * vec2(.09, .07) * fin;
        if (pa > .5) { bool R = pa > 1.5; float ha = R ? .56 : .36; vec2 t = vec2(ha * 2.4, ha), g = p / t, fp = max(fwidth(p), vec2(1e-4)); g.x += mod(floor(g.y), 2.) * .5; vec2 e = (.5 - abs(fract(g) - .5)) * t; float h = h2(floor(g) + a * 31.); c *= mix(1., .90 + .19 * h, 1. - smoothstep(.10, .40, fw)); c = mix(c, c * vec3(1.02, .96, .89), step(.80, fract(h * 9.)) * .6);
          float jy = trait(e.y, R ? .045 : .006, fp.y), jx = trait(e.x, R ? .012 : .005, fp.x); c *= 1. - (R ? .62 : .34) * jy; c *= 1. - .30 * jx; if (R) gBo.y += sign(fract(g.y) - .5) * -.9 * trait(e.y, .09, fp.y) * (1. - jy) * net; }
        c *= mix(.86, 1.04, smoothstep(.25, .75, su.g)); // la patine
      } else if (ty < 1.5) { float net = 1. - smoothstep(.014, .040, fw); c = brique(c, p, net, a); c *= .84 + .34 * su.g; }
      else if (ty < 2.5) { c = enduit(c, p, fin, a) * (.86 + .28 * su.g); }
      else if (ty < 4.5) { // l'ardoise, la tuile
        bool tu = ty > 3.5; vec2 t = tu ? vec2(.21, .30) : vec2(.24, .20), g = p / t; if (!tu) g.x += mod(floor(g.y), 2.) * .5; vec2 f = fract(g); float net = 1. - smoothstep(.03, .14, fw), h = h2(floor(g) + a * 17.); c *= mix(1., .74 + .50 * h, net); if (tu) { gBo.x = cos(f.x * 6.283) * .62 * net; c *= 1. - .35 * net * smoothstep(.72, 1., sin(f.x * 6.283) * -.5 + .5); } else c *= 1. - .5 * net * (1. - smoothstep(.02, .07, min(f.x, 1. - f.x)));
        c *= 1. - .52 * net * smoothstep(.80, 1., 1. - f.y); gBo.y = .22 * net; c *= .90 + .20 * su.g; c = mix(c, vec3(.11, .125, .05), smoothstep(.70, .88, texture2D(tBruit, p / 6.1).g) * .22); gEm += cielPres(V, N0) * (tu ? .02 : .05 + .5 * uMouille) * fr; }
      else if (ty < 5.5) { float t = (fract(p.x / .62) - .5) * .62, net = 1. - smoothstep(.05, .25, fw); c *= .80 + .42 * su.g; gBo.x = -sign(t) * smoothstep(.285, .305, abs(t)) * 1.3 * net; c *= 1. - .25 * net * smoothstep(.27, .30, abs(t)); gEm += cielPres(V, N0) * (.06 + .5 * fr) * .5; }
      else if (ty < 6.5) { // une vitre : 0 une pièce, 1 un bureau, 2 un grand volume sombre
        vec3 v = vec3(dot(V, T0), dot(V, B0), max(-dot(V, N0), .02)); if (pa > 1.5) gEm += mix(vec3(.018, .020, .022) * gJour + vec3(1., .62, .30) * .55 * uAllume * (.6 + .4 * h1(a * 9.)), cielPres(V, N0), .09 + .8 * fr); else gEm += vitre(vU.xy, max(vU.zw, vec2(.1)), v, V, N0, a + .003, dist, pa > .5 ? uFenetres * .8 : uFenetres * 1.15, pa); c = vec3(0.); noirV = 0.; }
      else if (ty < 7.5) { // un vitrail : sombre le jour, en couleurs la nuit ; pa : 0 toutes, 1 celle de la face
        vec2 g = p / vec2(.21, .26); g.x += mod(floor(g.y), 2.) * .5; vec2 f = .5 - abs(fract(g) - .5); float h = h2(floor(g) + a * 91.), plomb = 1. - smoothstep(.05, .05 + fw * 3., min(f.x, f.y)), ba = 1. - smoothstep(.02, .02 + fw, abs(fract(p.y / .92) - .5) * .92); plomb = max(plomb * (1. - smoothstep(.05, .22, fw)), ba);
        vec3 ve = h < .32 ? vec3(.08, .16, .62) : h < .52 ? vec3(.62, .06, .05) : h < .70 ? vec3(.75, .44, .06) : h < .84 ? vec3(.06, .40, .16) : vec3(.60, .60, .55); if (pa > .5) ve = c * (.75 + .5 * h); vec3 lo = pow(texture2D(tBruit, p / 9. + a).ggg, vec3(1.)); ve = mix(ve, ve * (.5 + lo), .7);
        gEm += (ve * (.05 * gJour + uAllume * 1.25) + vec3(.030, .032, .038) * gJour) * (1. - plomb) + cielPres(V, N0) * (.05 + .7 * fr); c = vec3(.02); noirV = plomb; }
      else if (ty < 8.5) { c *= .9 + .2 * su.g; gEm += cielPres(V, N0) * (.03 + .6 * fr) * .35; }
      else if (ty < 9.5) { // une porte : 0 des panneaux de bois, 1 du fer forgé sur du verre, 2 lisse
        vec2 d = max(vU.zw, vec2(.2)); float x = abs(p.x), lat = 1. - smoothstep(.008, .008 + fw, x);
        if (pa < .5) { float n = max(1., floor(d.y * 2. / .8 + .5)), hy = d.y * 2. / n; vec2 b = vec2(x - d.x * .5, (fract((p.y + d.y) / hy) - .5) * hy), t = vec2(d.x * .5 - .12, hy * .5 - .10); float pn = bt(b, t, .012 + fw * .5); c *= .78 + .42 * pn; gBo = (step(t.x - .03, abs(b.x)) * sign(b.x) * vec2(sign(p.x), 0.) + step(t.y - .03, abs(b.y)) * sign(b.y) * vec2(0., 1.)) * pn * .8 * fin; c = mix(c, vec3(.55, .42, .16), step(length(vec2(x - .09, p.y + d.y - 1.05)), .045)); c *= 1. - .6 * lat; }
        else if (pa < 1.5) { vec2 q = vec2((fract(x / .46) - .5) * .46, (fract(p.y / .62) - .5) * .62), m = abs(q) - vec2(.11, .15); float f = min(min(abs(length(m) - .085), abs(length(m) - .03)), min(abs(q.x), min(abs(abs(q.x) - .23), abs(abs(q.y) - .31)))), t = max(max(1. - smoothstep(.013, .013 + fw, f), lat), max(step(d.x - .09, x), step(d.y - .09, abs(p.y)))); t = mix(t, .42, smoothstep(.06, .25, fw)); gEm += (1. - t) * (vec3(.02, .022, .026) * gJour + vec3(1., .60, .28) * .75 * uAllume + cielPres(V, N0) * (.10 + .7 * fr)); c *= t; }
        else gEm += cielPres(V, N0) * fr * .12; }
      else if (ty < 10.5) { // un cadran
        float R = max(vU.z, .3), r = length(p) / R; float an = atan(p.x, p.y), ch = step(.70, r) * step(r, .88) * step(abs(fract(an / .5236 + .5) - .5), .11); vec2 k = p / R; float ai = max(step(abs(k.x * .5 - k.y * .866), .045) * step(0., k.x * .866 + k.y * .5) * step(r, .5), step(abs(k.x * .966 + k.y * .259), .032) * step(0., -k.x * .259 + k.y * .966) * step(r, .76)); c = mix(vec3(.70, .68, .62), vec3(.025), max(max(ch, ai), step(.95, r))); gEm += c * uAllume * vec3(1.5, 1.2, .78); }
      else if (ty < 11.5) { vec3 n = texture2D(tRelief, vec2(p.x / (vU.w > 0. ? vU.w * 4. : 8.) + a, vU.w > 0. ? (p.y - vU.z) / vU.w : p.y / 2.)).rgb; gBo = (n.gb - .5) * 2.6; c *= .46 + .66 * n.r; c *= .9 + .2 * su.g; }
      else if (ty < 12.5) { // un motif de briques : 0 losanges, 1 damier, 2 dents, 3 croisettes
        float h = max(vU.w, .3), y = (p.y - vU.z) / h, x = p.x / h, t; if (pa < .5) { vec2 f = abs(fract(vec2(x, y)) - .5); float d = f.x + f.y; t = step(d, .42) - step(d, .20); } else if (pa < 1.5) t = mod(floor(p.x / .115) + floor(p.y / .075), 2.); else if (pa < 2.5) t = step(abs(fract(x * 1.4) - .5) * 2., y); else { vec2 f = abs(fract(vec2(x, y)) - .5); t = max(step(f.x, .10) * step(f.y, .34), step(f.y, .10) * step(f.x, .34)); }
        t = mix(t, .42, smoothstep(.06, .30, fw)); float net = 1. - smoothstep(.014, .040, fw); c = brique(mix(c, vec3(.46, .38, .27), t), p, net, a); }
      else if (ty < 13.5) { // une verrière : des carreaux de zw de demi-côtés, dans des petits bois
        vec2 d = max(vU.zw, vec2(.08)), g = p / (2. * d), i = floor(g), e = (.5 - abs(fract(g) - .5)) * 2. * d; float bo = 1. - smoothstep(.016, .016 + fw * .8, min(e.x, e.y)), h = h2(i + a * 13.); bo = mix(bo, .16, smoothstep(.12, .4, fw)); vec3 n = normalize(N0 + (vec3(h, fract(h * 7.), fract(h * 13.)) - .5) * .05); vec3 r = cielPres(V, n), dd = mix(vec3(.045, .055, .058) * gJour, vec3(1.15, .74, .38) * (.50 + .5 * h), uAllume * .8 * (pa > 1.5 ? step(fract(a * 17.3), .24 + .3 * uFenetres) : 1.)); // (pa 1 : sur un toit ; 2 : un atelier, allumé ou pas)
        if (pa < 1.5) dd = mix(dd, r * .55, .30 * pa); gEm += (1. - bo) * mix(dd, r, .16 + .75 * fr); c *= bo; noirV = bo; }
      else if (ty < 14.5) { c *= .8 + .4 * su.g; gEm += cielPres(V, N0) * c * .8 + c * uAllume * .35; }
      else { vec4 n = texture2D(tBruit, p / 2.7), m = texture2D(tBruit, p / 19.); c *= (.7 + m.g * .6) * (1. + (n.r - .5) * .3 * fin); gBo = (n.ra - .5) * .3 * fin; }
      // l'eau qui a coulé sous les saillies, la rue qui a sali le pied
      if (ty < 2.5 || (ty > 10.5 && ty < 12.5)) { float co = texture2D(tBruit, vec2(p.x / 2.1 + a * 7., vMo.y / 19.)).g; c *= 1. - .20 * smoothstep(.54, .80, co); c *= mix(1., .62 + .38 * smoothstep(.0, .7, vMo.y), step(abs(N0.y), .5)); c *= 1. - .22 * uMouille * smoothstep(.2, .7, co); }
      // les projecteurs, la nuit : d'en bas, donc plus forts sous les corniches
      if (vMt.w > 0.) gEm += c * vMt.w * uAllume * vec3(1., .70, .40) * (1.35 * exp(-vMo.y / 6.5) + .50 * exp(-vMo.y / 30.)) * (.62 - .5 * N0.y) * (.72 + .28 * cos(p.x * 1.05));`}
      diffuseColor.rgb = max(c, 0.) * noirV; ${voile ? 'diffuseColor.a = alpha; if (alpha < .02) discard;' : ''}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * (T0 * gBo.x + B0 * gBo.y));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEm;');
  };
  mat.customProgramCacheKey = () => `bola-monuments-v8-${monde}-${voile}`; return mat;
}
