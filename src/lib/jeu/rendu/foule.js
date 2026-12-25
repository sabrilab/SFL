// La foule (23/12/2026) : beaucoup de monde, d'un seul coup de pinceau.
// Un joueur, c'est un corps entier dessiné à lui, avec son squelette. Autour du city, on en voit vingt, de loin : ils partagent un seul corps
// léger (public/jeu/chars/foule.bin, taillé dans le nôtre par tools/bola27/foule/), dessiné une fois pour tous. Ce que chacun a de propre
// tient dans une ligne de texture : ses vingt-deux os à cet instant, puis ses couleurs (la peau, le haut, le pantalon, les chaussures, les
// cheveux), sa place et sa taille. Les coupes et les barbes de tous sont cousues ensemble : un dessin pour toutes.
//
// (25/12, Bola : « les téléphones qui sont pas pro […] du lag ») Chacun a la finesse de sa taille à l'écran (NIVEAUX : 5 700 triangles à deux
// pas, 600 derrière la barrière d'en face, l'écart sous le pixel), et ceux qui sont hors de l'image ne sont ni posés ni dessinés. C'est la
// caméra qui dessine qui le dit : voir(renderer, camera), au début de chaque rendu de la scène (figurants.js).
//
// Ce qu'ils font (foule.pak) : des poses toutes faites, douze à vingt-cinq par seconde, qu'on fond l'une dans l'autre. Une personne est une
// pile : son attente en dessous (tout le corps), puis ses bras croisés, puis ce qui lui arrive ; un geste du buste laisse les jambes à
// l'attente, et les pieds ne glissent pas. Par-dessus, la tête se tourne vers ce qu'elle regarde.
// Un geste se demande : p.fait(nom, { fondu, duree }) ; il s'en va tout seul (sauf une boucle sans durée : p.cesse()).
import * as THREE from 'three';
import { unpak } from '../pakcodec.js';
import { eclairer } from './lumiere.js';
import { loin, preparerLoin } from './loin.js';
import { frugal } from './frugal.js';

/** Les zones du corps, dans l'ordre des couleurs d'une ligne (sculpter.mjs, ZONE) ; leur rugosité. */
const ZONES = ['peau', 'haut', 'bas', 'chaussure', 'semelle', 'poil', 'propre'], RUGUEUX = [0.55, 0.86, 0.9, 0.5, 0.6, 0.62, 0.22];
const NECK = 4, HEAD = 5, HAUT = 13, DIX = 1e-4, UN = 1 / 32767;
/** m : ce dont chaque corps réduit s'écarte au plus du vrai ; pixel : ce qu'on en accepte à l'image, un peu plus pour revenir (rien ne bat). */
const NIVEAUX = [0, 0.003, 0.006, 0.012, 0.022], PERMIS = 0.5, BATTEMENT = 1.12;
/** ms entre deux poses de ceux qui ne font rien de vif, au loin, selon ce que la machine peut (rendu/frugal.js) ; puis des autres. */
const CADENCE = [31, 48, 80], VIFS = [0, 31, 48];

let charge = null;
/** Les deux fichiers, une fois pour toutes. */
function charger() {
  charge ??= Promise.all([fetch('/jeu/chars/foule.bin'), fetch('/jeu/anims/foule.pak')].map((p) => p.then((r) => { if (!r.ok) throw new Error('foule : ' + r.status); return r.arrayBuffer(); }))).then(([a, b]) => {
    const enTete = (buf) => { const l = new Uint32Array(buf, 0, 1)[0]; return [JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, l))), 4 + l]; };
    const [E, debut] = enTete(a), pieces = {}; let o = debut;
    const bloc = (T, k) => { const x = new T(a, o, k); o += Math.ceil((k * T.BYTES_PER_ELEMENT) / 4) * 4; return x; };
    for (const [nom, { n, t, a: min, b: e }] of Object.entries(E)) {
      const g = new THREE.BufferGeometry(), P = bloc(Uint16Array, n * 3), p = new Float32Array(n * 3), N = bloc(Int8Array, n * 3), T = bloc(Uint8Array, n * 4), occ = new Uint8Array(n);
      for (let i = 0; i < n * 3; i++) p[i] = min[i % 3] + (P[i] / 65535) * e[i % 3]; for (let i = 0; i < n; i++) occ[i] = 255 - T[i * 4 + 3];
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('aTeinte', new THREE.BufferAttribute(T, 4, true)); g.setAttribute('aOcc', new THREE.BufferAttribute(occ, 1, true));
      g.setAttribute('aZone', new THREE.BufferAttribute(bloc(Uint8Array, n), 1)); g.setAttribute('aOs', new THREE.BufferAttribute(bloc(Uint8Array, n * 4), 4)); g.setAttribute('aPoids', new THREE.BufferAttribute(bloc(Uint8Array, n * 4), 4, true));
      g.setIndex(new THREE.BufferAttribute(bloc(Uint16Array, t * 3), 1)); pieces[nom] = g;
    }
    const nu = unpak(new Uint8Array(b), 'foule'), gestes = nu.buffer.slice(nu.byteOffset, nu.byteOffset + nu.byteLength), [{ os, clips }, suite] = enTete(gestes), D = new Int16Array(gestes, suite);
    for (const c of Object.values(clips)) c.duree = (c.boucle ? c.n : c.n - 1) / c.ips;
    return { pieces, os, clips, D };
  });
  return charge;
}

/**
 * Les triangles d'une pièce à `ecart` mètres près, sur ses propres points, comme rendu/loin.js ; un os de travers y pèse cinq fois plus : si
 * peu de triangles, bras croisés ou mains sur les hanches, coupaient le coude de dix centimètres (mesuré sur neuf gestes : cinq au pire, et
 * dix-neuf points sur vingt à l'écart voulu). De près (moins d'un centimètre), l'arrondi des formes pèse trois fois plus, et les points des
 * yeux et des sourcils ne bougent pas : sinon l'œil perdait sa pupille à quatre mètres.
 */
function reduire(S, g, ecart, visage = false) {
  const I = g.index.array; if (!S || !ecart) return I;
  const { position: p, normal: N, aZone: z, aOs: o, aPoids: w, aTeinte: t, aOcc: a } = g.attributes, n = p.count, pres = ecart < 0.01, f = pres ? 0.1 : 0.03, C = 11, V = new Float32Array(n * C), k = 1 / (S.getScale(p.array, 3) || 1);
  for (let i = 0; i < n; i++) {
    const d = i * C; for (let j = 0; j < 4; j++) { const q = w.getComponent(i, j), b = o.getComponent(i, j) + 1; V[d] += q * ((b * 0.8191725) % 1); V[d + 1] += q * ((b * 0.6710436) % 1); V[d + 2] += q * ((b * 0.5497004) % 1); V[d + 7 + j] = t.getComponent(i, j); }
    for (let j = 0; j < 3; j++) V[d + 3 + j] = N.getComponent(i, j); V[d + 6] = a.getX(i);
  }
  return Uint16Array.from(S.simplifyWithAttributes(new Uint32Array(I), p.array, 3, V, C, [0.5, 0.5, 0.5, f, f, f, 0.03, 0.008, 0.008, 0.008, 0.008].map((q) => q * k), pres && visage ? Uint8Array.from(z.array, (q) => +(q > 4)) : null, 0, ecart, ['ErrorAbsolute', 'Prune'])[0]);
}

/** La matière : celle du tissu des joueurs (rendu/lumiere.js), les os et les couleurs lus dans la ligne de chacun. */
function matiereFoule(lignes, nos) {
  const m = eclairer(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }), 'tissu'), avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    avant(s, r); s.uniforms.uFoule = { value: lignes };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform highp sampler2D uFoule; attribute float aLigne, aZone; attribute vec4 aTeinte, aOs, aPoids; varying vec4 vFoule; varying float vChair; vec4 rang0, rang1, rang2, ici, taille;
vec2 tourne( vec2 p ) { return vec2( taille.x * p.x + taille.y * p.y, taille.x * p.y - taille.y * p.x ); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
{
  ivec4 o = ivec4( aOs + 0.5 ) * 3; int l = int( aLigne + 0.5 );
  #define RANG( k ) ( aPoids.x * texelFetch( uFoule, ivec2( o.x + k, l ), 0 ) + aPoids.y * texelFetch( uFoule, ivec2( o.y + k, l ), 0 ) + aPoids.z * texelFetch( uFoule, ivec2( o.z + k, l ), 0 ) + aPoids.w * texelFetch( uFoule, ivec2( o.w + k, l ), 0 ) )
  rang0 = RANG( 0 ); rang1 = RANG( 1 ); rang2 = RANG( 2 );
  objectNormal = vec3( dot( rang0.xyz, objectNormal ), dot( rang1.xyz, objectNormal ), dot( rang2.xyz, objectNormal ) );
  ici = texelFetch( uFoule, ivec2( ${nos * 3 + ZONES.length}, l ), 0 ); taille = texelFetch( uFoule, ivec2( ${nos * 3 + ZONES.length + 1}, l ), 0 ); // (sa place ; son cap, sa taille)
  objectNormal /= taille.zwz; objectNormal.xz = tourne( objectNormal.xz );
  vec4 c = texelFetch( uFoule, ivec2( ${nos * 3} + int( aZone + 0.5 ), l ), 0 ); vFoule = vec4( c.rgb * aTeinte.rgb * 1.6, c.a ); vChair = aZone < 0.5 ? 1.0 : 0.0;
}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec4 p = vec4( transformed, 1.0 ); transformed = vec3( dot( rang0, p ), dot( rang1, p ), dot( rang2, p ) ) * taille.zwz; transformed.xz = tourne( transformed.xz ); transformed += ici.xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFoule; varying float vChair;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vFoule.rgb; partPeau = vChair;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFoule.a;');
  };
  m.customProgramCacheKey = () => `${cle}:foule-v2`;
  return m;
}

const c0 = new THREE.Color(), M = new THREE.Matrix4(), F = new THREE.Frustum(), boule = new THREE.Sphere(), oeil = new THREE.Vector3(), cadre = new THREE.Vector4(), lisse = (x) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); };

/**
 * gens : [{ x, y, z, cap, taille (1 : 1,80 m), carrure, cheveux, barbe, couleurs: { peau, haut, bas, chaussure, semelle, poil } }].
 * Rend { groupe, gens, clips, maj(dt), voir(renderer, camera), liberer } ; chacun a cap, x, z (à changer librement), regard { lacet, tangage } (où va sa tête, en
 * radians, vu de son corps), attend(nom) (son attente), fait(nom, opts), cesse(fondu) et occupe (il fait quelque chose).
 */
export async function creerFoule(gens) {
  const { pieces, os, clips, D } = await charger(), nos = os.length, large = nos * 3 + ZONES.length + 2, T = new Float32Array(large * gens.length * 4);
  const lignes = new THREE.DataTexture(T, large, gens.length, THREE.RGBAFormat, THREE.FloatType); lignes.needsUpdate = true;
  const matiere = matiereFoule(lignes, nos), groupe = new THREE.Group(), S = await preparerLoin().catch(() => null), n = gens.length; groupe.name = 'foule';
  const dessin = (g, nom) => { const m = new THREE.Mesh(g, matiere); m.name = 'foule_' + nom; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; groupe.add(m); return m; };

  // ── le corps, une fois par niveau : les mêmes points, de moins en moins de triangles ; aLigne : ceux qu'il dessine ──
  const corps = (S ? NIVEAUX : [0]).map((ecart, k) => {
    const g = new THREE.InstancedBufferGeometry(); for (const [nom, a] of Object.entries(pieces.corps.attributes)) g.setAttribute(nom, a); // (la copie partage les points)
    const qui = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aLigne', qui); g.setIndex(new THREE.BufferAttribute(reduire(S, pieces.corps, ecart, true), 1)); g.instanceCount = 0;
    return { g, qui, m: dessin(g, 'corps_' + k) };
  });

  // ── les coupes et les barbes, cousues dans l'ordre où l'on fait le tour du terrain : ceux qu'on voit s'y suivent ──
  const tour = gens.map((_, i) => i).sort((a, b) => Math.atan2(gens[a].x, gens[a].z) - Math.atan2(gens[b].x, gens[b].z)), rang = []; tour.forEach((i, k) => { rang[i] = k; });
  const portees = tour.flatMap((i) => [gens[i].cheveux, gens[i].barbe].filter((nom) => nom && nom !== 'corps' && pieces[nom]).map((nom) => ({ i, g: pieces[nom], nom }))), poils = new THREE.BufferGeometry(), bornes = corps.map(() => new Uint32Array(n + 1));
  if (portees.length) {
    const A = pieces.corps.attributes, N = portees.reduce((t, { g }) => t + g.attributes.position.count, 0), index = [], reduits = new Map();
    for (const nom of Object.keys(A)) { const { itemSize: e, array, normalized } = A[nom], x = new array.constructor(N * e); let o = 0; for (const { g } of portees) { x.set(g.attributes[nom].array, o); o += g.attributes[nom].array.length; } poils.setAttribute(nom, new THREE.BufferAttribute(x, e, normalized)); }
    const L = new Uint8Array(N); { let o = 0; for (const { i, g } of portees) { L.fill(i, o, o + g.attributes.position.count); o += g.attributes.position.count; } } poils.setAttribute('aLigne', new THREE.BufferAttribute(L, 1));
    corps.forEach((_, k) => { let o = 0; for (const { i, g, nom } of portees) { const cle = nom + k; if (!reduits.has(cle)) reduits.set(cle, reduire(S, g, NIVEAUX[k])); if (!bornes[k][rang[i]]) bornes[k][rang[i]] = index.length; for (const v of reduits.get(cle)) index.push(v + o); bornes[k][rang[i] + 1] = index.length; o += g.attributes.position.count; } for (let q = 1; q <= n; q++) if (!bornes[k][q]) bornes[k][q] = bornes[k][q - 1]; });
    poils.setIndex(index);
  }
  const mPoils = dessin(poils, 'poils');

  // ── la pose d'une personne : une pile de clips, fondus dans l'ordre ──
  const R = new Float32Array(nos * 4), L = new Float32Array(nos * 4), p = new Float32Array(nos * 3), h = new Float32Array(3); // (R : dans le repère du corps ; L : par rapport à l'os d'avant)
  /** Fond le clip c, à l'instant t, dans la pose en cours (k : sa part ; 1 : il la remplace). */
  function couche(c, t, k) {
    let f = t * c.ips, i0, i1; if (c.boucle) { f %= c.n; i0 = Math.floor(f); i1 = (i0 + 1) % c.n; } else { f = Math.min(f, c.n - 1.001); i0 = Math.max(0, Math.floor(f)); i1 = i0 + 1; }
    const u = f - i0, pas = c.haut ? HAUT * 3 : 3 + nos * 3; let a = c.de + i0 * pas, b = c.de + i1 * pas;
    if (!c.haut) { for (let j = 0; j < 3; j++) { const v = (D[a + j] + (D[b + j] - D[a + j]) * u) * DIX; h[j] += (v - h[j]) * k; } a += 3; b += 3; }
    for (let o = c.haut ? 1 : 0, fin = c.haut ? HAUT + 1 : nos; o < fin; o++, a += 3, b += 3) {
      const ax = D[a] * UN, ay = D[a + 1] * UN, az = D[a + 2] * UN, aw = Math.sqrt(Math.max(0, 1 - ax * ax - ay * ay - az * az)), bx = D[b] * UN, by = D[b + 1] * UN, bz = D[b + 2] * UN, bw = Math.sqrt(Math.max(0, 1 - bx * bx - by * by - bz * bz));
      const s = ax * bx + ay * by + az * bz + aw * bw < 0 ? -u : u, v = 1 - u; let x = ax * v + bx * s, y = ay * v + by * s, z = az * v + bz * s, w = aw * v + bw * s;
      const j = o * 4; if (k < 1) { const g = L[j] * x + L[j + 1] * y + L[j + 2] * z + L[j + 3] * w < 0 ? -k : k, r = 1 - k; x = L[j] * r + x * g; y = L[j + 1] * r + y * g; z = L[j + 2] * r + z * g; w = L[j + 3] * r + w * g; }
      const n = 1 / Math.sqrt(x * x + y * y + z * z + w * w); L[j] = x * n; L[j + 1] = y * n; L[j + 2] = z * n; L[j + 3] = w * n;
    }
  }
  const mul = (o, ax, ay, az, aw, bx, by, bz, bw) => { R[o] = aw * bx + ax * bw + ay * bz - az * by; R[o + 1] = aw * by - ax * bz + ay * bw + az * bx; R[o + 2] = aw * bz + ax * by - ay * bx + az * bw; R[o + 3] = aw * bw - ax * bx - ay * by - az * bz; };
  /** La pose dans le repère du corps, la tête tournée ; puis la ligne de texture. */
  function ecrire(i, lacet, tangage) {
    for (let o = 0; o < nos; o++) {
      const B = os[o], j = o * 4, k = o * 3, a = B.pere * 4;
      if (o < 2) for (let c = 0; c < 4; c++) R[j + c] = L[j + c]; else mul(j, R[a], R[a + 1], R[a + 2], R[a + 3], L[j], L[j + 1], L[j + 2], L[j + 3]);
      if (o === NECK || o === HEAD) { const v = (o === NECK ? 0.45 : 0.55) * lacet, g = (o === NECK ? 0.4 : 0.6) * tangage, sv = Math.sin(v / 2), cv = Math.cos(v / 2), sg = Math.sin(g / 2), cg = Math.cos(g / 2), hx = R[j], hy = R[j + 1], hz = R[j + 2], hw = R[j + 3]; mul(j, cv * sg, sv * cg, -sv * sg, cv * cg, hx, hy, hz, hw); }
      if (o === 0) p.set(h); else { // (le bout de l'os d'avant)
        const q = B.pere * 3, [x, y, z] = B.t, qx = R[a], qy = R[a + 1], qz = R[a + 2], qw = R[a + 3], ux = 2 * (qy * z - qz * y), uy = 2 * (qz * x - qx * z), uz = 2 * (qx * y - qy * x);
        p[k] = p[q] + x + qw * ux + qy * uz - qz * uy; p[k + 1] = p[q + 1] + y + qw * uy + qz * ux - qx * uz; p[k + 2] = p[q + 2] + z + qw * uz + qx * uy - qy * ux;
      }
      // l'os, de la pose de liaison à celle-ci : trois rangs d'une matrice
      const [ix, iy, iz, iw] = B.iq, qx = R[j], qy = R[j + 1], qz = R[j + 2], qw = R[j + 3], x = qw * ix + qx * iw + qy * iz - qz * iy, y = qw * iy - qx * iz + qy * iw + qz * ix, z = qw * iz + qx * iy - qy * ix + qz * iw, w = qw * iw - qx * ix - qy * iy - qz * iz;
      const [tx, ty, tz] = B.it, ux = 2 * (qy * tz - qz * ty), uy = 2 * (qz * tx - qx * tz), uz = 2 * (qx * ty - qy * tx), d = (i * large + k) * 4;
      T[d] = 1 - 2 * (y * y + z * z); T[d + 1] = 2 * (x * y - z * w); T[d + 2] = 2 * (x * z + y * w); T[d + 3] = p[k] + tx + qw * ux + qy * uz - qz * uy;
      T[d + 4] = 2 * (x * y + z * w); T[d + 5] = 1 - 2 * (x * x + z * z); T[d + 6] = 2 * (y * z - x * w); T[d + 7] = p[k + 1] + ty + qw * uy + qz * ux - qx * uz;
      T[d + 8] = 2 * (x * z - y * w); T[d + 9] = 2 * (y * z + x * w); T[d + 10] = 1 - 2 * (x * x + y * y); T[d + 11] = p[k + 2] + tz + qw * uz + qx * uy - qy * ux;
    }
  }

  // ── chacun ──
  const tous = gens.map((g, i) => {
    const la = (i * large + nos * 3 + ZONES.length) * 4;
    ZONES.forEach((z, k) => { const d = (i * large + nos * 3 + k) * 4; c0.set(z === 'propre' ? 0xffffff : g.couleurs[z]); T[d] = c0.r; T[d + 1] = c0.g; T[d + 2] = c0.b; T[d + 3] = RUGUEUX[k]; });
    const base = { c: clips.attend, t: 0, v: 1 }, pile = [], S = { l: 0, lv: 0, g: 0, gv: 0 };
    return {
      x: g.x, y: g.y ?? 0, z: g.z, cap: g.cap ?? 0, taille: g.taille ?? 1, carrure: g.carrure ?? 1, regard: { lacet: 0, tangage: 0 }, niveau: corps.length - 1, vu: false,
      /** Il fait un geste, une fois (il saute, il lève les bras) : lui se pose à chaque image. */
      get vif() { const q = pile[pile.length - 1]; return !!q && !q.c.boucle; },
      /** Son attente : elle tourne sans fin, à son allure à lui (depuis : où elle commence, 0 à 1). */
      attend(nom, depuis = 0, vite = 1) { base.c = clips[nom] ?? base.c; base.t = depuis * base.c.duree; base.v = vite; },
      /** Un geste par-dessus. fondu : l'entrée et la sortie (s) ; duree : au-delà d'une boucle ; depuis : où il commence (s). */
      fait(nom, { fondu = 0.3, duree = null, depuis = 0, vite = 1 } = {}) { const c = clips[nom]; if (!c) return false; if (pile.length > 2) pile.shift(); if (fondu < 0.01) derniere = -Infinity; pile.push({ c, nom, t: depuis, v: vite, w: 0, fondu, reste: duree ?? (c.boucle ? Infinity : c.duree / vite), part: 1 }); return true; },
      cesse(fondu = 0.4) { for (const q of pile) { q.reste = Math.min(q.reste, 0); q.fondu = fondu; } },
      get occupe() { return pile.length ? pile[pile.length - 1].nom : null; },
      pas(dt) {
        base.t += dt * base.v;
        for (let k = pile.length - 1; k >= 0; k--) {
          const q = pile[k]; q.t += dt * q.v; q.reste -= dt; const va = q.reste > q.fondu * 0.7 ? 1 : 0; q.w = Math.min(1, Math.max(0, q.w + (va ? dt : -dt) / Math.max(1e-3, q.fondu)));
          if (!va && q.w <= 0) pile.splice(k, 1); else if (q.w >= 1 && !q.c.haut) pile.splice(0, k); // (dessous, plus rien ne se voit)
        }
        // la tête : un ressort, elle part vite et se pose sans dépasser
        for (const [x, v, but] of [['l', 'lv', this.regard.lacet], ['g', 'gv', this.regard.tangage]]) { const n = Math.max(1, Math.ceil(dt * 60)), h1 = dt / n; for (let k = 0; k < n; k++) { S[v] += (49 * (but - S[x]) - 14 * S[v]) * h1; S[x] += S[v] * h1; } }
      },
      poser() { couche(base.c, base.t, 1); let libre = 1; for (const q of pile) { const w = lisse(q.w); couche(q.c, q.t, w); if (!q.c.haut || REGARD0.has(q.nom)) libre = Math.min(libre, 1 - 0.85 * w); } ecrire(i, S.l * libre, S.g * libre); T[la] = this.x; T[la + 1] = this.y; T[la + 2] = this.z; T[la + 4] = Math.cos(this.cap); T[la + 5] = Math.sin(this.cap); T[la + 6] = this.taille * this.carrure; T[la + 7] = this.taille; },
    };
  });
  const REGARD0 = new Set(['ciel', 'tete', 'depit']); // (ce qu'il fait de sa tête est dans le geste)

  let bouge = true, derniere = -Infinity;
  function maj(dt) { for (const g of tous) g.pas(dt); bouge = true; }
  /** Qui est dans l'image de cette caméra, à quelle finesse ; ceux-là seulement prennent leur pose. */
  function voir(renderer, camera) {
    F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), THREE.WebGLCoordinateSystem, camera.reversedDepth); oeil.setFromMatrixPosition(camera.matrixWorld);
    const px = (renderer.getCurrentViewport(cadre).w * camera.projectionMatrix.elements[5]) / 2, permis = PERMIS * (1 + 0.5 * frugal.niveau), t = performance.now(), tard = bouge && t - derniere >= CADENCE[frugal.niveau], vifs = bouge && t - derniere >= VIFS[frugal.niveau];
    let a = n, b = -1, fin = corps.length - 1, ecrit = false; for (const c of corps) c.k = 0;
    for (let i = 0; i < n; i++) {
      const g = tous[i], avant = g.vu; boule.center.set(g.x, g.y + g.taille, g.z); boule.radius = 1.35 * g.taille; g.vu = loin.tout || F.intersectsSphere(boule); if (!g.vu) continue;
      const d = camera.isPerspectiveCamera ? Math.max(0.05, boule.center.distanceTo(oeil) - 0.4) : 1; let k = corps.length - 1; while (k > 0 && (px / d) * NIVEAUX[k] >= permis * (k > g.niveau ? 1 : BATTEMENT)) k--;
      if (loin.force) k = loin.force === 'plein' ? 0 : Math.min(2, corps.length - 1);
      g.niveau = k; const c = corps[k]; if (c.qui.array[c.k] !== i) { c.qui.array[c.k] = i; c.qui.needsUpdate = true; } c.k++; fin = Math.min(fin, k); a = Math.min(a, rang[i]); b = Math.max(b, rang[i]);
      if (!avant || tard || (vifs && (k < 2 || g.vif))) { g.poser(); ecrit = true; }
    }
    if (ecrit) lignes.needsUpdate = true; if (tard) { derniere = t; bouge = false; }
    for (const c of corps) { c.g.instanceCount = c.k; c.m.visible = c.k > 0; }
    const de = b < 0 ? 0 : bornes[fin][a], la = b < 0 ? 0 : bornes[fin][b + 1]; mPoils.visible = la > de; poils.setDrawRange(de, la - de);
  }
  return { groupe, gens: tous, clips, maj, voir, liberer() { groupe.removeFromParent(); for (const c of corps) c.g.dispose(); poils.dispose(); matiere.dispose(); lignes.dispose(); } };
}
/** Les coupes et les barbes que la foule sait porter. */
export const COUPES = ['court', 'degrade', 'boucle', 'frange', 'plaque', 'afro', 'long', 'rase'], BARBES = ['courte', 'bouc'];
