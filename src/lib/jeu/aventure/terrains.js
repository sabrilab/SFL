// Les terrains de sport de la ville (22/12/2026, Ilyes : « fais une grosse passe […] sur les textures ») : ceux de la carte,
// à leur vraie place, à leur vraie taille.
//
//   le sol        dessiné au pixel : synthétique et son sable, gazon usé devant les buts, résine peinte des city stades,
//                 lignes d'un vrai terrain, un peu mangées. Jamais de rayures de tonte.
//   ce qui tient  les barreaux et les frontons d'un city du Nord, le grillage de Rio, le filet vert de Tokyo, la main
//                 courante d'un grand terrain ; des buts et leurs filets ; des mâts, qui éclairent le jeu la nuit.
//   l'eau         le canal, les étangs : le ciel s'y reflète, des rides la parcourent.
import * as THREE from 'three';
import { rectangle, SURFACE } from './geo.js';
import { toile, souder } from './matieres.js';
import { eclairer } from './lumiere.js';
import { matiereObjets, bte, tuyau } from './mobilier.js';

/** La résine des petits terrains : [le jeu, le tour] ; null : du synthétique vert. */
const RESINES = {
  nord: [null, null, [[0.055, 0.135, 0.075], [0.25, 0.066, 0.045]], [[0.24, 0.07, 0.048], [0.062, 0.125, 0.075]], [[0.04, 0.1, 0.21], [0.12, 0.125, 0.13]]],
  rio: [[[0.035, 0.165, 0.075], [0.50, 0.33, 0.04]], [[0.045, 0.12, 0.27], [0.045, 0.18, 0.085]]],
  tokyo: [[[0.045, 0.115, 0.16], [0.085, 0.17, 0.095]], null],
};
const GRAND = 40000; // m² : au-delà, c'est la piste d'un hippodrome ; la photo et l'herbe du sol la montrent déjà

function matiereTerrain() {
  const mat = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aR, aK; attribute vec3 aC, aT; varying vec4 vR, vK; varying vec3 vC, vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = aR; vK = aK; vC = aC; vT = aT;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vR, vK; varying vec3 vC, vT;
      float trait(float d, float w, float aa) { return smoothstep(w + aa, w - aa, abs(d)) * min(1., w / aa); }
      float cadre(vec2 p, vec2 d, float w, float aa) { vec2 q = abs(p) - d; return trait(max(q.x, q.y), w, aa); }
      // les lignes d'un grand terrain (k : sa taille par rapport à un vrai), puis celles d'un cinq contre cinq
      float lignes(vec2 p, vec2 D, float k, float aa) {
        const float w = .06; vec2 q = abs(p); float dans = step(q.x, D.x + w) * step(q.y, D.y + w), l = cadre(p, D, w, aa); l = max(l, trait(p.x, w, aa)); l = max(l, trait(length(p) - 9.15 * k, w, aa)); l = max(l, smoothstep(.16 + aa, .16 - aa, length(p)));
        l = max(l, cadre(vec2(q.x - D.x + 8.25 * k, p.y), vec2(8.25, 20.16) * k, w, aa)); l = max(l, cadre(vec2(q.x - D.x + 2.75 * k, p.y), vec2(2.75, 9.16) * k, w, aa)); vec2 c = vec2(q.x - D.x + 11. * k, p.y);
        l = max(l, smoothstep(.13 + aa, .13 - aa, length(c))); return max(l, trait(length(c) - 9.15 * k, w, aa) * step(q.x, D.x - 16.5 * k)) * dans; }
      float lignes5(vec2 p, vec2 D, float aa) {
        const float w = .04; vec2 q = abs(p); float R = min(6., D.x * .34), dans = step(q.x, D.x + w) * step(q.y, D.y + w), l = cadre(p, D, w, aa); l = max(l, trait(p.x, w, aa)); l = max(l, trait(length(p) - min(3., D.y * .32), w, aa));
        l = max(l, trait(length(vec2(q.x - D.x, max(q.y - 1.5, 0.))) - R, w, aa)); return max(l, smoothstep(.09 + aa, .09 - aa, length(vec2(q.x - D.x + R, p.y)))) * dans; }`)
      .replace('#include <color_fragment>', `
      vec2 p = vR.xy, D = vR.zw; float dist = length(vMo - cameraPosition), aa = clamp(max(fwidth(p.x), fwidth(p.y)) * .8, .004, 1.5), net = 1. - smoothstep(5., 30., dist), moy = 1. - smoothstep(60., 260., dist); vec3 c = vC;
      vec4 g1 = texture2D(tBruit, p / 2.3 + vK.z), g2 = texture2D(tBruit, p / 9.7 + vK.z * 3.), g3 = texture2D(tBruit, p / 47. + vK.z * 5.); float jeu = smoothstep(.02, -.02, max(abs(p.x) - D.x - .3, abs(p.y) - D.y - .3)), use = 0., usure;
      if (vK.x > .5 && vK.y < .5) { // de l'herbe, vraie (grand terrain) ou synthétique
        float vrai = step(vK.x, 1.5), brin = texture2D(tBruit, p * vec2(.95, .33)).r * .5 + texture2D(tBruit, p.yx * vec2(.88, .37) + .3).r * .5;
        c = mix(vec3(.049, .080, .027), vec3(.096, .134, .047), clamp(g3.g * .55 + g2.g * .45 + (brin - .5) * 1.1 * net, 0., 1.)); c = mix(c, vec3(.155, .138, .066), smoothstep(.56, .82, g2.g * .6 + g3.g * .4) * .5 * vrai);
        // là où l'on joue le plus : devant les buts, au milieu, le long de la touche
        use = max(exp(-dot(vec2(abs(p.x) - D.x + 2., p.y) * vec2(.30, .22), vec2(abs(p.x) - D.x + 2., p.y) * vec2(.30, .22))), .75 * exp(-dot(p, p) * .022)) * (.55 + g2.g * .9); use = smoothstep(.42, .95, use + (g1.g - .5) * .5);
        c = mix(c, mix(vec3(.135, .128, .085), vec3(.150, .108, .062), vrai), use * mix(.50, .85, vrai)); c *= 1. + (g1.r - .5) * .34 * net; }
      else if (vK.x > .5) { // de la résine sur de l'enrobé : le grain, les traces de semelles, les reprises
        c = mix(vC, vT, 1. - jeu); usure = smoothstep(.55, .80, g2.g * .55 + g3.g * .45); c = mix(c, vec3(.125, .123, .120), usure * .55 + .12 * g1.g); c *= (.82 + .30 * g3.g) * (1. + (g1.r - .5) * .40 * net); c *= 1. - .45 * g2.b * smoothstep(.58, .70, g3.g) * net; }
      if (vK.x > .5 && vK.w > .5) { float l = vK.x < 1.5 ? lignes(p, D, clamp(D.y / 34., .5, 1.), aa) : lignes5(p, D, aa); c = mix(c, vec3(.74, .74, .70), l * (vK.y < .5 ? .92 : .84) * (1. - use * .55) * (1. - .55 * smoothstep(.55, .78, g1.g * .6 + g2.g * .4)) * mix(.75, 1., moy)); }
      vec4 prT = dePres(vMo.xz); c *= (1. - prT.a * .35) * (1. - .30 * uMouille); if (vK.x < .5) c = mix(vec3(.010, .018, .017), vec3(.020, .032, .024), g3.g); diffuseColor.rgb = c;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 vT2 = normalize(vMo - cameraPosition); bool eauT = vK.x < .5;
        if (eauT) { vec2 h = texture2D(tBruit, vMo.xz / 7.3 + uT * vec2(.013, .021)).ga * .6 + texture2D(tBruit, vMo.xz / 2.9 - uT * vec2(.017, .009)).ag * .4; vec3 nE = normalize(vec3((h - .5) * .16 * exp(-dist * .006), 1.).xzy), rE = reflect(vT2, nE); rE.y = abs(rE.y); totalEmissiveRadiance += cielVers(rE) * (.04 + .96 * pow(1. - clamp(-dot(vT2, nE), 0., 1.), 4.)) + uCSoleil * pow(max(dot(rE, uSoleil), 0.), 260.) * 1.4 * (1. - uCouvert) + dePres(vMo.xz + rE.xz * 6.).rgb * uAllume * .25; }
        else if (uMouille > .01) { vec3 rE = reflect(vT2, vec3(0., 1., 0.)); totalEmissiveRadiance += cielVers(rE) * (.02 + .5 * pow(1. - clamp(-vT2.y, 0., 1.), 5.)) * uMouille * (vK.y < .5 ? .35 : 1.); } }`);
  };
  mat.customProgramCacheKey = () => 'bola-terrains-v2'; return mat;
}

/** Les trois mailles à jour, côte à côte dans la même image : les barreaux (8 cm), le grillage, le filet. */
let MAILLES = null;
function mailles() {
  if (MAILLES) return MAILLES; MAILLES = ['barreaux', 'grillage', 'filet'].map((quoi) => {
    const n = 64, [c, x] = toile(n, n); x.clearRect(0, 0, n, n); x.strokeStyle = x.fillStyle = '#fff';
    if (quoi === 'barreaux') x.fillRect(22, 0, 20, n); else if (quoi === 'grillage') { x.lineWidth = 6; for (const [a, b, d, e] of [[0, 0, n, n], [n, 0, 0, n]]) { x.beginPath(); x.moveTo(a - (d - a) * 0.2, b - (e - b) * 0.2); x.lineTo(d + (d - a) * 0.2, e + (e - b) * 0.2); x.stroke(); } } else { x.lineWidth = 7; x.strokeRect(0, 0, n, n); }
    // (la couleur reste blanche partout : au loin, la maille s'éclaircit au lieu de noircir)
    const d = x.getImageData(0, 0, n, n); for (let k = 0; k < d.data.length; k += 4) d.data[k] = d.data[k + 1] = d.data[k + 2] = 255; x.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.premultiplyAlpha = false; return t;
  }); return MAILLES;
}
export const matMaille = (k) => new THREE.MeshLambertMaterial({ map: mailles()[k], transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true });
/** Un pan de maille entre quatre points (a, b, c, d), une maille tous les « pas » mètres. */
export function maillage(a, b, c, d, pas, teinte) {
  const g = new THREE.BufferGeometry(), V = (i, j) => new THREE.Vector3(...i).distanceTo(new THREE.Vector3(...j)) / pas, L = V(a, b), H = V(b, c), k = new THREE.Color(teinte);
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, L, 0, L, H, 0, 0, L, H, 0, H], 2)); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(Array(6).fill([k.r, k.g, k.b]).flat(), 3)); return g;
}

/** Les terrains d'une ville : { groupe, lampes, taches, murs: [[points, rayon, hauteur]], maj(x, z, bas) }. libre(x, z) : rien n'est bâti là. */
export function creerTerrains(surfaces, { monde, mer, U, fin = false, libre = () => true }) {
  const groupe = new THREE.Group(), sols = [], lampes = [], murs = [], lots = [], resines = RESINES[monde], fer = matiereObjets(), voiles = [0, 1, 2].map(matMaille); groupe.name = 'terrains';
  surfaces.forEach((s, no) => {
    if (s.genre > SURFACE.PISTE || (mer && s.genre === SURFACE.EAU)) return; const n = s.p.length / 2, brut = Array.from({ length: n }, (_, k) => new THREE.Vector2(s.p[k * 2], s.p[k * 2 + 1])), aire = Math.abs(THREE.ShapeUtils.area(brut)); let poly = brut; if (s.genre === SURFACE.PISTE && aire > GRAND) return;
    const petit = s.genre === SURFACE.PETIT_TERRAIN, eau = s.genre === SURFACE.EAU, r = rectangle(s.p), droit = r && n <= 6 && r.b >= 4 && (petit || s.genre === SURFACE.GRAND_TERRAIN), h = Math.sin(no * 12.9898 + (r?.x ?? 0)) * 43758.5453, hz = h - Math.floor(h), resine = petit ? resines[Math.floor(hz * resines.length)] : null; if (droit) poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => new THREE.Vector2(r.x + r.ux * r.a * i - r.uz * r.b * j, r.z + r.uz * r.a * i + r.ux * r.b * j));
    if (THREE.ShapeUtils.isClockWise(poly)) poly.reverse(); const m = petit ? 0.9 : 3, A = r ? r.a - m : 0, B = r ? r.b - m : 0, y = eau ? 0.02 : 0.04, P = [], R = [], K = [], C = [], T = []; const [c0, c1] = s.genre === SURFACE.PISTE ? [[0.2, 0.06, 0.042], [0.2, 0.06, 0.042]] : resine ?? [[0, 0, 0], [0, 0, 0]];
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(poly, [])) for (const q of [i, k, j]) { const { x, y: z } = poly[q], dx = x - (r?.x ?? 0), dz = z - (r?.z ?? 0); P.push(x, y, z); R.push(r ? dx * r.ux + dz * r.uz : dx, r ? dz * r.ux - dx * r.uz : dz, A, B); K.push(eau ? 0 : s.genre, resine || s.genre === SURFACE.PISTE ? 1 : 0, hz, droit ? 1 : 0); C.push(...c0); T.push(...c1); }
    if (!s.sable) { const g = new THREE.BufferGeometry(); for (const [nom, a, t] of [['position', P, 3], ['normal', P.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3], ['aR', R, 4], ['aK', K, 4], ['aC', C, 3], ['aT', T, 3]]) g.setAttribute(nom, new THREE.Float32BufferAttribute(a, t)); sols.push(g); }
    if (!droit || !libre(r.x, r.z)) return;
    // ce qui tient debout : dans le repère du terrain, puis tourné d'un bloc
    const l = [], v = [[], [], []], M = new THREE.Matrix4().makeRotationY(-Math.atan2(r.uz, r.ux)).setPosition(r.x, 0, r.z), monde2 = (a, b) => ({ x: r.x + r.ux * a - r.uz * b, z: r.z + r.uz * a + r.ux * b });
    const pan = (k, c, a, b, d, e, pas, teinte) => { v[k].push(maillage(a, b, d, e, pas, teinte)); return c; }; // une maille tous les « pas » mètres
    const but = (s2, dl, dh, pr, c = '#f4f4f1') => { const X = s2 * A, f = s2 * pr, e = 0.05; l.push(tuyau([X, 0, -dl], [X, dh, -dl], e, e, c, 8), tuyau([X, 0, dl], [X, dh, dl], e, e, c, 8), tuyau([X, dh, -dl - e], [X, dh, dl + e], e, e, c, 8), tuyau([X + f, 0.03, -dl], [X + f, 0.03, dl], 0.025, 0.025, c, 5)); for (const z of [-dl, dl]) { l.push(tuyau([X, dh, z], [X + f * 0.55, dh * 0.86, z], 0.02, 0.02, c, 5), tuyau([X + f * 0.55, dh * 0.86, z], [X + f, 0.03, z], 0.02, 0.02, c, 5)); pan(2, 0, [X, 0, z], [X + f, 0, z], [X + f * 0.55, dh * 0.86, z], [X, dh, z], 0.12, '#f2f2ee'); }
      pan(2, 0, [X, dh, -dl], [X, dh, dl], [X + f * 0.55, dh * 0.86, dl], [X + f * 0.55, dh * 0.86, -dl], 0.12, '#f2f2ee'); pan(2, 0, [X + f * 0.55, dh * 0.86, -dl], [X + f * 0.55, dh * 0.86, dl], [X + f, 0, dl], [X + f, 0, -dl], 0.12, '#f2f2ee'); };
    const mat = (a, b, H, vers) => { const c = monde === 'tokyo' ? '#8d9294' : '#6d7376', cap = Math.atan2(-vers[1], vers[0]); l.push(tuyau([a, 0, b], [a, H, b], 0.11 + H * 0.004, 0.06, c, 8), bte(0.5, 0.5, 0.5, a, 0.2, b, '#8d8b85'), bte(0.09, 0.09, 1.5, a, H, b, c, cap)); for (const e of [-0.5, 0.5]) { const dx = Math.sin(cap) * e, dz = Math.cos(cap) * e, u = 0.16; l.push(bte(0.3, 0.34, 0.6, a + dx + Math.cos(cap) * u, H + 0.12, b + dz - Math.sin(cap) * u, '#2a2d30', cap, -0.5), bte(0.02, 0.27, 0.5, a + dx + Math.cos(cap) * (u + 0.145), H + 0.05, b + dz - Math.sin(cap) * (u + 0.145), [9, 9.6, 10.4], cap, -0.5)); }
      const p = monde2(a + vers[0] * 5.5, b + vers[1] * 5.5); lampes.push({ ...p, r: petit ? 15 : 30, c: petit ? [2.5, 2.65, 2.85] : [2.1, 2.25, 2.45] }); murs.push([[monde2(a, b)], 0.14, H]); };
    const mur = (a0, b0, a1, b1, H) => { const L = Math.hypot(a1 - a0, b1 - b0), k = Math.max(1, Math.round(L / 0.45)); murs.push([Array.from({ length: k + 1 }, (_, i) => monde2(a0 + ((a1 - a0) * i) / k, b0 + ((b1 - b0) * i) / k)), 0.24, H]); };
    if (s.sable) { // sur la plage : des cordes bleues posées sur le sable, deux buts, les mâts de la promenade
      for (const [x0, z0, x1, z1] of [[-A, -B, A, -B], [-A, B, A, B], [-A, -B, -A, B], [A, -B, A, B]]) l.push(tuyau([x0, 0.045, z0], [x1, 0.045, z1], 0.035, 0.035, '#1f4fb0', 5)); for (const s2 of [-1, 1]) but(s2, 1.5, 2, 1); for (const [i, j] of [[-0.5, 1], [0.5, 1], [0, -1]]) mat(A * i, (B + 2.5) * j, 7.2, [0, -j]);
    } else if (petit) {
      const a = r.a, b = r.b, nord = monde === 'nord', acier = nord ? (hz < 0.5 ? '#8f979b' : '#24402f') : monde === 'rio' ? '#9aa3a2' : '#2f5a46', dl = Math.min(1.5, B * 0.36), dh = 2;
      for (const [x0, z0, x1, z1] of [[-a, -b, a, -b], [-a, b, a, b], [-a, -b, -a, b], [a, -b, a, b]]) l.push(bte(Math.abs(x1 - x0) + 0.14, 0.1, Math.abs(z1 - z0) + 0.14, (x0 + x1) / 2, 0.05, (z0 + z1) / 2, '#9a978e')); // la bordure de béton
      if (nord) { // le city stade : des barreaux bas sur les côtés, un fronton haut derrière chaque but, le panier au-dessus
        const cote = (z, trou) => { for (const [x0, x1] of trou ? [[-a, -1.1], [1.1, a]] : [[-a, a]]) { l.push(tuyau([x0, 1.12, z], [x1, 1.12, z], 0.035, 0.035, acier), tuyau([x0, 0.2, z], [x1, 0.2, z], 0.025, 0.025, acier, 5)); const k = Math.max(1, Math.round((x1 - x0) / 2)); for (let i = 0; i <= k; i++) l.push(tuyau([x0 + ((x1 - x0) * i) / k, 0, z], [x0 + ((x1 - x0) * i) / k, 1.16, z], 0.04, 0.04, acier, 6)); pan(0, 0, [x0, 0.2, z], [x1, 0.2, z], [x1, 1.12, z], [x0, 1.12, z], 0.1, acier); mur(x0, z, x1, z, 1.15); } };
        cote(b, true); cote(-b, false);
        for (const s2 of [-1, 1]) { const X = s2 * a, H = 3; for (const [z0, z1] of [[-b, -dl], [dl, b]]) { const k = Math.max(1, Math.round((z1 - z0) / 1.8)); for (let i = 0; i <= k; i++) l.push(tuyau([X, 0, z0 + ((z1 - z0) * i) / k], [X, H, z0 + ((z1 - z0) * i) / k], 0.045, 0.045, acier, 6)); for (const y2 of [0.2, 1.6, H]) l.push(tuyau([X, y2, z0], [X, y2, z1], 0.03, 0.03, acier, 5)); pan(0, 0, [X, 0.2, z0], [X, 0.2, z1], [X, H, z1], [X, H, z0], 0.1, acier); mur(X, z0, X, z1, H); }
          l.push(tuyau([X, dh, -dl], [X, dh, dl], 0.05, 0.05, '#f4f4f1', 8), tuyau([X, H, -dl], [X, H, dl], 0.03, 0.03, acier, 5)); pan(0, 0, [X, dh, -dl], [X, dh, dl], [X, H, dl], [X, H, -dl], 0.1, acier);
          for (const z of [-dl, dl]) { l.push(tuyau([X, 0, z], [X, dh, z], 0.055, 0.055, '#f4f4f1', 8)); pan(0, 0, [X, 0, z], [X + s2 * 0.9, 0, z], [X + s2 * 0.9, dh, z], [X, dh, z], 0.1, acier); } pan(0, 0, [X + s2 * 0.9, 0, -dl], [X + s2 * 0.9, 0, dl], [X + s2 * 0.9, dh, dl], [X + s2 * 0.9, dh, -dl], 0.1, acier); l.push(tuyau([X + s2 * 0.9, dh, -dl], [X + s2 * 0.9, dh, dl], 0.03, 0.03, acier, 5)); mur(X + s2 * 0.9, -dl, X + s2 * 0.9, dl, dh);
          l.push(bte(0.04, 0.74, 1.12, X - s2 * 0.07, 3.1, 0, '#cfcfc9'), bte(0.045, 0.04, 0.46, X - s2 * 0.072, 2.9, 0, '#a5281f'), bte(0.045, 0.04, 0.46, X - s2 * 0.072, 3.24, 0, '#a5281f'), bte(0.045, 0.38, 0.04, X - s2 * 0.072, 3.07, -0.21, '#a5281f'), bte(0.045, 0.38, 0.04, X - s2 * 0.072, 3.07, 0.21, '#a5281f')); for (const z of [-0.3, 0.3]) l.push(tuyau([X, dh, z], [X, 3.42, z], 0.03, 0.03, acier, 5)); { const c = new THREE.TorusGeometry(0.225, 0.014, 5, 16).rotateX(Math.PI / 2).translate(X - s2 * 0.33, 2.84, 0), k = new THREE.Color('#d2561c'), nb = c.attributes.position.count, col = new Float32Array(nb * 3); for (let i = 0; i < nb; i++) col.set([k.r, k.g, k.b], i * 3); c.setAttribute('color', new THREE.BufferAttribute(col, 3)); l.push(c.toNonIndexed()); } }
      } else { // un grillage (Rio), un filet (Tokyo), sur quatre côtés ; une porte au milieu d'un long
        const H = monde === 'rio' ? 3.4 : 4.6, k = monde === 'rio' ? 1 : 2, pas = monde === 'rio' ? 0.07 : 0.1, toile2 = monde === 'rio' ? '#a9b1b0' : '#3f7d5f';
        for (const [x0, z0, x1, z1] of [[-a, -b, a, -b], [-a, b, -1.1, b], [1.1, b, a, b], [-a, -b, -a, b], [a, -b, a, b]]) { const L = Math.hypot(x1 - x0, z1 - z0), n2 = Math.max(1, Math.round(L / 3)); for (let i = 0; i <= n2; i++) l.push(tuyau([x0 + ((x1 - x0) * i) / n2, 0, z0 + ((z1 - z0) * i) / n2], [x0 + ((x1 - x0) * i) / n2, H, z0 + ((z1 - z0) * i) / n2], 0.045, 0.045, acier, 6)); for (const y2 of [0.12, H]) l.push(tuyau([x0, y2, z0], [x1, y2, z1], 0.028, 0.028, acier, 5)); pan(k, 0, [x0, 0.1, z0], [x1, 0.1, z1], [x1, H, z1], [x0, H, z0], pas, toile2); mur(x0, z0, x1, z1, H); }
        for (const s2 of [-1, 1]) but(s2, dl, dh, 0.8);
      }
      for (const [i, j] of a > 17 ? [[-0.55, 1], [0.55, 1], [-0.55, -1], [0.55, -1]] : [[0, -1], [0.5, 1]]) mat(a * i, (b + 0.55) * j, 7.2, [0, -j]);
    } else {
      const c = '#e9e9e4', a = r.a + 1.2, b = r.b + 1.2, k7 = Math.min(1, B / 34); for (const s2 of [-1, 1]) { but(s2, 3.66 * Math.max(0.6, k7), 2.44, 1.9); l.push(tuyau([s2 * a, 1.08, -b], [s2 * a, 1.08, b], 0.032, 0.032, c, 6), tuyau([-a, 1.08, s2 * b], [a, 1.08, s2 * b], 0.032, 0.032, c, 6)); for (const s3 of [-1, 1]) { l.push(tuyau([s2 * A, 0, s3 * B], [s2 * A, 1.5, s3 * B], 0.016, 0.016, '#e8c51d', 5), bte(0.34, 0.26, 0.012, s2 * A + 0.17, 1.36, s3 * B, '#c8321f')); mat(s2 * A * 0.62, s3 * (b + 1), 15, [0, -s3]); } }
      for (let i = -a; i <= a + 0.1; i += (2 * a) / Math.round((2 * a) / 3)) for (const s2 of [-1, 1]) l.push(tuyau([i, 0, s2 * b], [i, 1.08, s2 * b], 0.028, 0.028, c, 5)); for (let i = -b; i <= b + 0.1; i += (2 * b) / Math.round((2 * b) / 3)) for (const s2 of [-1, 1]) l.push(tuyau([s2 * a, 0, i], [s2 * a, 1.08, i], 0.028, 0.028, c, 5));
      // les deux bancs de touche, sous leur abri
      for (const s2 of [-1, 1]) { const X = s2 * Math.min(12, A * 0.3), Z = -B - 1.9; l.push(bte(5, 0.06, 0.42, X, 0.46, Z - 0.2, '#2a5a9a'), bte(5.2, 1.9, 0.05, X, 0.98, Z - 0.62, [0.03, 0.036, 0.04]), bte(5.2, 0.05, 1.2, X, 1.95, Z - 0.05, [0.05, 0.056, 0.062]), bte(0.05, 1.9, 1.1, X - 2.6, 0.98, Z - 0.1, [0.03, 0.036, 0.04]), bte(0.05, 1.9, 1.1, X + 2.6, 0.98, Z - 0.1, [0.03, 0.036, 0.04])); }
    }
    const G = new THREE.Group(), F = new THREE.Mesh(souder(l.map((q) => (q.index ? q.toNonIndexed() : q))).applyMatrix4(M), fer); F.castShadow = F.receiveShadow = true; G.add(F);
    v.forEach((q, k) => { if (!q.length) return; const e = new THREE.Mesh(coudre(q).applyMatrix4(M), voiles[k]); e.renderOrder = 3; G.add(e); }); for (const o of G.children) o.layers.enable(1); G.visible = false; groupe.add(G); lots.push({ G, x: r.x, z: r.z, r: r.a });
  });
  if (sols.length) { const m = new THREE.Mesh(coudre(sols), eclairer(matiereTerrain(), U)); m.receiveShadow = true; m.name = 'terrains-sols'; groupe.add(m); }
  const portee = fin ? 420 : 240;
  return { groupe, lampes, murs, maj(x, z, bas) { for (const q of lots) q.G.visible = bas && Math.hypot(q.x - x, q.z - z) - q.r < portee; } };
}
/** Coud des maillages qui portent les mêmes attributs. */
export function coudre(l) { const r = new THREE.BufferGeometry(); for (const [nom, a] of Object.entries(l[0].attributes)) { const t = a.itemSize, n = l.reduce((s, g) => s + g.attributes[nom].count, 0), d = new Float32Array(n * t); let o = 0; for (const g of l) { d.set(g.attributes[nom].array, o); o += g.attributes[nom].array.length; } r.setAttribute(nom, new THREE.BufferAttribute(d, t)); } return r; }
