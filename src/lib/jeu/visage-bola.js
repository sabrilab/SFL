// Le visage du personnage Bola bouge (23/12/2026, Bola : « une grosse passe globale de naturalité, d'humain »). Jusqu'ici, un buteur
// hurlait sa joie la bouche fermée et l'œil fixe. La tête est d'une seule pièce (personnage-bola.js) : ici, chaque point apprend
// ce qui le porte, une fois pour toutes, et la carte graphique fait le reste.
//
//   · Ce qu'un point suit (aVis), calculé au chargement sur la tête de base, avant les traits du joueur : la mâchoire, le coin de la
//     bouche, la lèvre ou le sourcil, la paupière. La barbe, les cils et les sourcils suivent la même règle que la peau dessous.
//   · Les yeux tournent dans l'orbite ; l'ombre des paupières, elle, reste à sa place.
//   · Les dents et la langue attendent derrière les lèvres : la bouche fermée les cache entièrement.
//   · Un visage, ce sont neuf nombres (VISAGE). À zéro, c'est la tête d'avant, au point près : l'éditeur « Ton joueur » reste ainsi.
//     En match, rendu/visage.js les fait vivre ; les ralentis les gardent avec les os (match.js).
//
// Tout part des repères ci-dessous (LES REPÈRES) : une tête retouchée demande de les relire, et eux seuls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AVANT, ECHELLE, HAUT, OEIL } from './personnage-bola.js';

/** Les neuf nombres d'un visage. mâchoire : rad ; sourire : −1 triste, 1 grand ; lèvres : 1 découvre les dents ; dedans, dehors : les deux
 * bouts des sourcils, −1 froncés, 1 levés ; haut, bas : les paupières, 1 fermées ; lacet, tangage : les yeux (rad, + sa gauche, + vers le haut). */
export const VISAGE = ['machoire', 'sourire', 'levres', 'dedans', 'dehors', 'haut', 'bas', 'lacet', 'tangage'];

// ── LES REPÈRES de la tête de base ── (m ; l'origine à l'os de la tête, X du milieu vers le côté, y vers le haut, z vers l'avant)
// Avec OEIL, le centre de l'œil (personnage-bola.js). Les dents, la langue, les joues, les paupières et les arcades en découlent.
/** Là où les deux lèvres se touchent : au milieu, puis à la commissure. */
const LEVRES = { y: 0.0258, z: 0.1072 }, COIN = { X: 0.0284, y: 0.0264, z: 0.0945 };
/** L'œil ouvert : ses deux coins, puis le plus haut de la paupière du haut et le plus bas de celle du bas ; le rayon du globe. */
const FENTE = { dedans: 0.0160, dehors: 0.0512, haut: [0.0365, 0.1038], bas: [0.0350, 0.0905] }, GLOBE = 0.0152;
/** Le bas du menton ; les condyles, autour desquels la mâchoire tourne : hauteur, profondeur. */
const MENTON = -0.024, CHARNIERE = [0.045, 0.005];

const lisse = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const bosse = (d) => Math.exp(-d * d), arc = (d) => Math.sqrt(Math.max(0, 1 - d * d));

/** La ligne des lèvres, du milieu au coin ; les bords de l'œil ouvert, en haut et en bas. */
const levres = (X) => LEVRES.y + (COIN.y - LEVRES.y) * Math.min(1, X / COIN.X) ** 2;
const bordHaut = (X) => { const d = X - FENTE.haut[0]; return FENTE.haut[1] - (d < 0 ? 0.0056 * (d / 0.0165) ** 2 : 0.0032 * (d / 0.009) ** 2); };
const bordBas = (X) => { const d = X - FENTE.bas[0]; return FENTE.bas[1] + (d < 0 ? 0.0010 * (d / 0.0160) ** 2 : 0.0028 * (d / 0.0095) ** 2.4); };
/** La largeur de l'œil : ce que la paupière descend, du coin (0) au milieu (1). */
const fente = (X) => { const c = 0.479 * FENTE.dedans + 0.521 * FENTE.dehors; return X < c ? arc((X - c) / (c - FENTE.dedans)) : arc((X - c) / (FENTE.dehors + 0.0028 - c)) ** 0.70; }; // (24/12 : vers la tempe, elle descend presque autant qu'au milieu : l'œil fermé ne garde plus d'encoche au coin)

/**
 * Ce qu'un point suit : [mâchoire 0 à 1, coin de la bouche 0 à 1, lèvre (+ du haut, − du bas) ou sourcil, paupière (+ du haut, − du bas)].
 * ny : sa normale, vers le haut (+) ou vers le bas : dans la bouche fermée, c'est elle qui dit à quelle lèvre il est.
 */
function suivre(genre, X, y, z, ny) {
  if (genre === 'cils') return [0, 0, 0, fente(X)];
  if (genre === 'sourcils') return [0, 0, 1, 0];
  const a = y - LEVRES.y, o = y - OEIL[1], loin = z - LEVRES.z; let m = 0, c = 0, l = 0, p = 0; // (sous ou sur les lèvres, sous ou sur l'œil, derrière les lèvres)
  if (o < 0.0015) { // la joue monte avec le coin de la bouche
    const x = X - COIN.X, h = y - COIN.y;
    c = Math.min(1, bosse(Math.hypot((x - 0.0010) / 0.015, (h + 0.0015) / 0.016)) + 0.30 * bosse(Math.hypot((x - 0.0205) / 0.027, (h - 0.0250) / 0.029)) /* (26/12) large : de trois quarts, la joue du fond faisait une marche */) * lisse(loin, -0.0612, -0.0312);
  }
  if (a < 0.0365) {
    // la bouche s'ouvre en amande : franche au milieu, elle se perd dans la joue passé le coin
    const net = lisse((levres(X) - y) / 0.0012 + 1.2 * ny, -0.5, 0.5), joue = lisse(-a, -0.0245, 0.0235);
    m = (joue + (net - joue) * arc(X / (COIN.X + 0.0013))) * lisse(z, -0.012, 0.030) * lisse(y - MENTON, -0.038, -0.006);
    l = ((1 - net) * (1 - lisse(a, 0.0065, 0.0195)) - net * lisse(a, -0.0195, -0.0045)) * bosse(X / (COIN.X - 0.0055)) * lisse(loin, -0.0262, -0.0162);
  } else if (genre !== 'barbe' && o > -0.0165) {
    l = lisse(o, 0.0055, 0.0105) * (1 - lisse(o, 0.0255, 0.0535)) * (1 - lisse(X - OEIL[0], 0.0202, 0.0362)) * lisse(z, 0.030, 0.060);
    const h = bordHaut(X), b = bordBas(X), dehors = lisse(Math.hypot(X - OEIL[0], o, z - OEIL[2]), GLOBE, GLOBE + 0.0018); // (sur l'œil, pas derrière)
    if (o < 0.0110) p = fente(X) * dehors * (y > (h + b) / 2 ? 1 - lisse(y, h + 0.0012, h + 0.0065) : -lisse(y, FENTE.bas[1] - 0.0075, b - 0.0005));
  }
  return [m, c, l, p];
}

/** Le dedans de la bouche fermée, entre les deux lèvres : à combien il est de leur bord (m), ou −1. */
function dedans(X, y, z) {
  const d = LEVRES.z - (LEVRES.z - COIN.z) * (X / COIN.X) ** 2 - z;
  if (X < 0.0355 && y > 0.001 && y < (z > 0.070 ? 0.042 : 0.050) && z > -0.012 && d > 0.0080) return d; // (29/12) la bouche a un vrai dedans, joues et palais compris
  return X < COIN.X + 0.0003 && Math.abs(y - levres(X)) < 0.0032 && z > LEVRES.z - 0.0222 && d > 0.0026 ? d : -1;
}
/** Là, la peau de la base est noire, avec des restes de lumière : une chair sombre, qui se perd au fond. */
function peindreBouche(g) {
  const p = g.attributes.position, C = g.attributes.aPart, f = (a, b, k) => a + (b - a) * k;
  for (let i = 0; i < p.count; i++) {
    const d = dedans(Math.abs(p.getX(i)) / ECHELLE, (p.getY(i) - HAUT) / ECHELLE, (p.getZ(i) - AVANT) / ECHELLE); if (d < 0) continue;
    const k = lisse(d, 0.001, 0.007); C.setXYZW(i, f(0.75, 0.30, k), f(0.61, 0.09, k), f(0.59, 0.09, k), 0.55 * (1 - lisse(d, 0.001, 0.011)));
  }
}

/** Les dents et la langue, dans la bouche fermée ; os : le numéro de celui de la tête. Une pièce de plus de celle des yeux, qui brille comme elles. */
function bouche(os) {
  const P = [], C = [], V = [], I = [], k0 = COIN.X / 0.0265, Y = LEVRES.y, Z = LEVRES.z; // (k0 : une bouche plus large a des dents plus larges)
  const point = (x, y, z, r, g, b, a, m, langue = 0) => { P.push(x * ECHELLE, y * ECHELLE + HAUT, z * ECHELLE + AVANT); C.push(r * 255, g * 255, b * 255, a * 255); V.push(m * 127, langue * 127, 0, 0); return P.length / 3 - 1; };
  // une rangée, dent par dent (bords : où chacune finit, du milieu vers la joue), de la gencive (y0) à la pointe (y1) ; un creux entre deux
  const rangee = (L, y0, y1, avant, m) => {
    const bords = L.map((x) => x * k0), n = bords.length - 1, large = bords[n]; let prec = null;
    for (let t = -n; t < n; t++) for (const [u, bord] of [[0.03, 1], [0.16, 0.3], [0.5, 0], [0.84, 0.3], [0.97, 1]]) {
      const q = t < 0 ? -1 : 1, k = t < 0 ? -t - 1 : t, x = q * (bords[k] + (bords[k + 1] - bords[k]) * (t < 0 ? 1 - u : u)), loin = Math.abs(x / large);
      const z = avant - 0.0150 * loin ** 2.2 - 0.00045 * bord, o = (0.96 - 0.82 * loin ** 1.7) * (1 - 0.26 * bord), bout = y1 + (y0 - y1) * (0.085 * bord + 0.05 * (k === 1) + 0.16 * loin * loin);
      const d = [point(x, y0, z, 0.74, 0.74, 0.79, 0.55 * o, m), point(x, bout, z, 0.79, 0.79, 0.79, o, m)];
      if (prec) { if (y0 > y1) I.push(prec[0], prec[1], d[0], d[0], prec[1], d[1]); else I.push(prec[0], d[0], prec[1], d[0], d[1], prec[1]); }
      prec = d;
    }
  };
  rangee([0, 0.0078, 0.0138, 0.0196, 0.0244, 0.0282, 0.0310], Y + 0.0055, Y - 0.0024, Z - 0.0068, 0);
  rangee([0, 0.0051, 0.0102, 0.0157, 0.0206, 0.0250, 0.0286], Y - 0.0055, Y + 0.0008, Z - 0.0094, 1);
  const L = 11, K = 6, debut = P.length / 3; // la langue, un dos rond posé sur le bas, un sillon au milieu
  for (let k = 0; k < K; k++) for (let i = 0; i < L; i++) {
    const u = (i / (L - 1)) * 2 - 1, v = k / (K - 1), x = 0.0175 * k0 * u * (1 - 0.30 * v * v);
    point(x, Y - 0.0030 + (0.0098 - 0.0056 * v * v) * Math.sqrt(Math.max(0, 1 - u * u)) - 0.0010 * bosse(u / 0.14) * (1 - v), Z - 0.0184 + 0.0074 * v, 0.70, 0, 0, 0.10 + 0.62 * v, 1, 1);
    if (k && i) { const a = debut + k * L + i; I.push(a - L - 1, a - 1, a - L, a - L, a - 1, a); }
  }
  { const f = Z - 0.0400, noir = (x, y, m) => point(x, y, f, 0, 0, 0, 0, m), q = [noir(-0.030, 0.044, 0), noir(0.030, 0.044, 0), noir(-0.030, -0.006, 1), noir(0.030, -0.006, 1)]; I.push(q[0], q[2], q[1], q[1], q[2], q[3]); } // (29/12) le fond de la gorge : un voile noir derrière la langue
  const n = P.length / 3, g = new THREE.BufferGeometry(), S = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { S[i * 4] = os; W[i * 4] = 255; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(g.attributes.normal.array, (v) => Math.round(v * 127)), 3, true));
  g.setAttribute('aPart', new THREE.BufferAttribute(Uint8Array.from(C, Math.round), 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(S, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
  g.setAttribute('aVis', new THREE.BufferAttribute(Int8Array.from(V), 4, true)); return g;
}

const GENRES = { tete: 'peau', ombre: 'peau', sourcils: 'sourcils', cils: 'cils', courte: 'barbe', pleine: 'barbe', bouc: 'barbe' };
/** Chaque pièce de la tête de base apprend ce qu'elle suit (aVis) ; la bouche s'ajoute aux yeux. Une fois, au chargement ; les lunettes ne bougent pas. */
export function animerTete(base) {
  for (const [nom, g] of Object.entries(base)) {
    if (/^lunettes/.test(nom) || g.attributes.aVis) continue;
    const p = g.attributes.position, N = g.attributes.normal, V = new Int8Array(p.count * 4), genre = GENRES[nom];
    if (nom === 'yeux') for (let i = 0; i < p.count; i++) V[i * 4 + 3] = 127;
    else if (genre) for (let i = 0; i < p.count; i++) V.set(suivre(genre, Math.abs(p.getX(i)) / ECHELLE, (p.getY(i) - HAUT) / ECHELLE, (p.getZ(i) - AVANT) / ECHELLE, genre === 'peau' ? N.getY(i) : 0).map((v) => Math.round(v * 127)), i * 4);
    g.setAttribute('aVis', new THREE.BufferAttribute(V, 4, true));
    if (nom === 'tete') { peindreBouche(g); ouvert0 = ouverture(g); }
    if (nom === 'yeux') base.yeux = mergeGeometries([g, bouche(g.attributes.skinIndex.getX(0))]);
  }
  return base;
}

/** L'œil ouvert, de la paupière du haut à celle du bas, relu sur une tête (m) : les traits d'un joueur l'agrandissent ou le ferment. */
function ouverture(tete) {
  const p = tete.attributes.position, V = tete.attributes.aVis; let haut = 9, bas = -9;
  for (let i = 0; i < p.count; i++) { const w = V.getW(i); if (w > 0.96) haut = Math.min(haut, p.getY(i)); else if (w < -0.96) bas = Math.max(bas, p.getY(i)); }
  return haut - bas;
}
let ouvert0 = 0; // (celle de la tête de base)

/**
 * Le visage d'un joueur. v : ses neuf nombres (VISAGE) ; travers : de combien son sourire, puis ses sourcils, vont plus d'un côté que de
 * l'autre (+ sa gauche) : personne ne sourit droit ; maj() : les donne à la carte graphique ; u : les uniformes, communs aux pièces de sa
 * tête. oeil : le centre du sien ; tete : la sienne, pour que ses paupières ferment l'œil qu'il a.
 */
export function creerVisage(oeil, tete = null) {
  const A = new THREE.Vector4(), B = new THREE.Vector4(), C = new THREE.Vector3(), v = new Float32Array(VISAGE.length), travers = [0, 0], k = tete && ouvert0 > 0 ? ouverture(tete) / ouvert0 : 1;
  return {
    v, travers, u: { uVisA: { value: A }, uVisB: { value: B }, uVisC: { value: C }, uOeil: { value: new THREE.Vector4(...oeil, Math.max(0.5, Math.min(1.6, k))) } },
    maj() { A.set(v[0], v[1], v[2], travers[0]); B.set(v[3], v[4], v[5], v[6]); C.set(v[7], v[8], travers[1]); },
  };
}

// ── la carte graphique ── (à la pose de liaison, avant les os : le visage regarde +z, l'échelle est celle du corps)
const m = (x) => (x * ECHELLE).toFixed(5), F = (x) => x.toFixed(4);
const ENTETE = `
attribute vec4 aVis; uniform vec4 uVisA, uVisB, uOeil; uniform vec3 uVisC;`;
const DEFORMER = `
vec3 pVis = position, nVis = normal; float ombreOeil = 1.0;
{
  float cote = sign( position.x ), X = abs( position.x );
  #ifdef YEUX_VIVANTS
    // l'œil tourne dans l'orbite ; l'ombre que lui font les paupières ne tourne pas avec lui
    vec3 c = vec3( cote * uOeil.x, uOeil.yz ), d = pVis - c; vec2 sl = vec2( sin( uVisC.x ), cos( uVisC.x ) ), st = vec2( sin( uVisC.y ), cos( uVisC.y ) );
    #define TOURNER( e ) vec3( sl.y * e.x + sl.x * ( st.y * e.z - st.x * e.y ), st.y * e.y + st.x * e.z, sl.y * ( st.y * e.z - st.x * e.y ) - sl.x * e.x )
    vec3 q = TOURNER( d ); if ( aVis.w > 0.5 ) { pVis = c + q; pVis.z -= ${m(0.003)} * smoothstep( 0.6, 1.0, uVisB.z ); objectNormal = TOURNER( objectNormal ); }
    else { // (la bouche fermée : les dents reculent dans le crâne ; les dents serrées : la langue se couche derrière elles)
      pVis.z -= ${m(0.016)} * ( 1.0 - smoothstep( 0.0, 0.03, uVisA.x + 0.05 * uVisA.z ) ); pVis.yz -= aVis.y * ( 1.0 - smoothstep( 0.05, 0.17, uVisA.x ) ) * vec2( ${m(0.0085)}, ${m(0.008)} );
    }
    vec2 k = vec2( cote * q.x, q.y + ${m(0.0115)} * uOeil.w * uVisB.z ) / ${m(0.001)}; float fixe = 0.92 * smoothstep( 5.2, - 1.0, k.y ) * smoothstep( - 11.5, 5.0, k.x ) * smoothstep( 13.5, 9.0, k.x ) * smoothstep( - 10.0, - 5.5, q.y / ${m(0.001)} );
    ombreOeil = aVis.w > 0.5 ? mix( aPart.a, fixe, clamp( 9.0 * length( uVisC.xy ) + 3.0 * uVisB.z, 0.0, 1.0 ) ) : aPart.a;
  #else
    float front = step( ${F((OEIL[1] - 0.0225) * ECHELLE + HAUT)}, position.y ), sourcil = aVis.z * front, levre = aVis.z - sourcil, travers = cote * smoothstep( 0.0, ${m(0.018)}, X );
    float bout = smoothstep( ${m(OEIL[0] - 0.0198)}, ${m(OEIL[0] + 0.0122)}, X ), s = mix( uVisB.x, uVisB.y, bout ) * ( 1.0 + travers * uVisC.z ), f = min( uVisB.x, 0.0 ) * ( 1.0 - bout );
    pVis += sourcil * vec3( cote * ${m(0.0026)} * f * min( 1.0, X / ${m(0.012)} ), ( s > 0.0 ? ${m(0.0062)} : ${m(0.0040)} ) * s, - ${m(0.0010)} * f );
    pVis.yz -= max( aVis.w, 0.0 ) * uVisB.z * vec2( ${m(0.0131)} * uOeil.w, ${m(0.0037)} ); pVis.y += max( - aVis.w, 0.0 ) * uVisB.w * ${m(0.0034)} * uOeil.w;
    pVis.y += levre * uVisA.z * ( levre > 0.0 ? ${m(0.0034)} : ${m(0.0044)} );
    pVis += aVis.y * uVisA.y * ( 1.0 + travers * uVisA.w ) * ( uVisA.y > 0.0 ? vec3( cote * ${m(0.0070)}, ${m(0.0058)} + ${m(0.0034)} * smoothstep( 0.55, 1.0, uVisA.y ), - ${m(0.0034)} ) : vec3( cote * ${m(0.0012)}, ${m(0.0058)}, 0.0 ) );
    // (26/12) la pommette du sourire (son relief : joueur-sculpte.js, jo) : ici la normale qui va avec, sans quoi elle ne prend pas la lumière ; large, le maillage de la joue est lâche
    vec2 pj = ( vec2( X, position.y - ${F(HAUT)} ) - vec2( ${m(0.043)}, ${m(0.058)} ) ) / vec2( ${m(0.0215)}, ${m(0.0195)} );
    objectNormal = normalize( objectNormal + 0.62 * max( uVisA.y, 0.0 ) * exp( - dot( pj, pj ) ) * smoothstep( ${m(0.030)}, ${m(0.060)}, position.z - ${F(AVANT)} ) * vec3( cote * pj.x, pj.y, 0.0 ) );
  #endif
  // la mâchoire : une rotation autour des condyles, qui avancent en s'ouvrant
  float a = aVis.x * uVisA.x; vec2 o = vec2( ${F(CHARNIERE[0] * ECHELLE + HAUT)}, ${F(CHARNIERE[1] * ECHELLE + AVANT)} ), r = pVis.yz - o, t = vec2( cos( a ), sin( a ) );
  pVis.yz = o + vec2( t.x * r.x - t.y * r.y, t.x * r.y + t.y * r.x + ${m(0.030)} * a ); objectNormal.yz = vec2( t.x * objectNormal.y - t.y * objectNormal.z, t.x * objectNormal.z + t.y * objectNormal.y ); nVis = objectNormal;
}`;
/** À la fin de l'onBeforeCompile d'une pièce de la tête (joueur-sculpte.js) : elle se déforme avant que les os ne la portent. yeux : la pièce des yeux et des dents. */
export function brancherVisage(s, visage, yeux) {
  Object.assign(s.uniforms, visage.u);
  s.vertexShader = (yeux ? '#define YEUX_VIVANTS\n' : '') + s.vertexShader.replace('#include <common>', `#include <common>${ENTETE}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${DEFORMER}`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed = pVis;');
  if (yeux) for (const n of ['vertexShader', 'fragmentShader']) s[n] = s[n].replace('#include <common>', '#include <common>\nvarying float vOeil;');
}
/** Après « vNPose = normal » et « vPart = aPart » : la normale tournée (l'éclat de l'œil ne tourne pas avec lui), et l'ombre des paupières. */
export const SUITE_YEUX = ' vNPose = nVis; vPart.a = ombreOeil; vOeil = aVis.w;';
/** Sur la peau : la paupière qui descend se déplisse, son creux s'éclaire. */
export const SUITE_PEAU = ' vPart.a = mix( vPart.a, 0.97, 0.85 * max( aVis.w, 0.0 ) * uVisB.z ); vRire = clamp( uVisA.y, 0.0, 1.0 );';
