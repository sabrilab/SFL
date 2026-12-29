// Les pièces de tissu de la version en ligne, telles qu'elles arrivent à l'écran (carrure 0) → JSON
import fs from 'node:fs'; import * as THREE from 'three';
const [,, racine, sortie] = process.argv; const { auGabarit } = await import(racine + '/src/lib/jeu/personnage-bola.js');
const d = fs.readFileSync(racine + '/public/jeu/chars/sculpte/joueur.bin'), h = d.readUInt32LE(0), E = JSON.parse(d.subarray(4, 4 + h)); let o = 4 + h; const G = {};
const T = [[Uint16Array, 3, 'n'], [Int8Array, 3, 'n'], [Uint8Array, 1, 'n'], [Uint8Array, 4, 'n'], [Uint8Array, 4, 'n'], [Uint16Array, 3, 't']];
for (const [k, e] of Object.entries(E)) G[k] = { e, b: T.map(([A, m, q]) => { const n = m * e[q], l = n * A.BYTES_PER_ELEMENT, a = new A(d.buffer.slice(d.byteOffset + o, d.byteOffset + o + l)); o += l + ((4 - (l % 4)) % 4); return a; }) };
const R = {};
for (const k of ['maillot', 'short']) { const { e, b } = G[k], g = new THREE.BufferGeometry(), p = new Float32Array(e.n * 3); for (let i = 0; i < p.length; i++) p[i] = b[0][i] / 65535 * e.b[i % 3] + e.a[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b[1], 3, true)); g.setAttribute('aOmbre', new THREE.BufferAttribute(b[2], 1, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(b[3], 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(b[4], 4, true)); g.setIndex(new THREE.BufferAttribute(b[5], 1));
  const q = auGabarit(k, g, 0), P = q.attributes.position, N = q.attributes.normal, O = q.attributes.aOmbre; const r = { v: [], n: [], o: [], t: Array.from(q.index.array), j: Array.from(q.attributes.skinIndex.array), w: Array.from(q.attributes.skinWeight.array) };
  for (let i = 0; i < P.count; i++) { r.v.push(P.getX(i), P.getY(i), P.getZ(i)); r.n.push(N.getX(i), N.getY(i), N.getZ(i)); r.o.push(O.getX(i)); } R[k] = r; console.log(k, P.count, r.t.length / 3, Object.keys(q.attributes).join(' ')); }
fs.writeFileSync(sortie, JSON.stringify(R));
