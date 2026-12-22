// Le bas du cou (22/12/2026). Les têtes (kit, maison, Tripo) s'arrêtent trois centimètres sous la base du crâne, au ras du col
// quand le joueur se tient droit. Dès qu'il baissait la tête pour regarder la balle, la nuque quittait le col, et on voyait le
// terrain à travers. Ici, le bord du bas est prolongé jusque dans le maillot : trois rangs de peau, qui gardent la couleur du
// bord (mêmes UV), s'étirent quand la nuque se plie et restent attachés au buste (rendu/materiaux.js plierCou).
//
// Repère de la tête : l'origine à la base du crâne, 1 = la demi-hauteur de la tête (13 cm), y vers le haut, z vers l'avant.
import * as THREE from 'three';

const BAS = -0.95, RANGS = 3; // jusqu'où descend la peau (6 cm sous la base du cou)
/** De combien elle rentre vers l'axe du cou, à la part t de sa descente : surtout derrière, où le col la serre. */
const serre = (z, t) => 1 - (z < 0 ? 0.42 * Math.min(1, t * 1.6) : 0.06 * t);
const faits = new WeakMap();

/** La même tête, le cou prolongé dans le col ; rend la géométrie reçue si elle n'a pas de bord en bas. */
export function prolongerCou(g) {
  if (faits.has(g)) return faits.get(g);
  const P = g.attributes.position, n = P.count, x = g.index, m = x ? x.count : n, I = (k) => (x ? x.getX(k) : k);
  // les sommets confondus (coutures des UV) n'en font qu'un
  const uns = new Map(), un = new Int32Array(n);
  for (let i = 0; i < n; i++) { const c = `${Math.round(P.getX(i) * 4e3)},${Math.round(P.getY(i) * 4e3)},${Math.round(P.getZ(i) * 4e3)}`; if (!uns.has(c)) uns.set(c, i); un[i] = uns.get(c); }
  // un bord : une arête qui n'a qu'un triangle ; celui du cou est la boucle qui passe par le point le plus bas (les autres
  // sont les yeux et la bouche)
  const aretes = new Map();
  for (let t = 0; t < m; t += 3) for (let k = 0; k < 3; k++) {
    const a = I(t + k), b = I(t + ((k + 1) % 3)), u = un[a], v = un[b]; if (u === v) continue;
    const c = u < v ? u * n + v : v * n + u, e = aretes.get(c); if (e) e[2]++; else aretes.set(c, [a, b, 1]);
  }
  const bords = [...aretes.values()].filter((e) => e[2] === 1), voisins = new Map(); let bas = -1;
  for (const [a, b] of bords) for (const [i, j] of [[un[a], un[b]], [un[b], un[a]]]) { (voisins.get(i) ?? voisins.set(i, []).get(i)).push(j); if (bas < 0 || P.getY(i) < P.getY(bas)) bas = i; }
  if (bas < 0 || P.getY(bas) > -0.05) { faits.set(g, g); return g; }
  const boucle = new Set([bas]), file = [bas]; while (file.length) for (const j of voisins.get(file.pop())) if (!boucle.has(j)) { boucle.add(j); file.push(j); }
  const bord = bords.filter(([a]) => boucle.has(un[a]));
  const rang = new Map(), base = []; for (const [a, b] of bord) for (const i of [a, b]) if (!rang.has(i)) { rang.set(i, base.length); base.push(i); }
  const q = new THREE.BufferGeometry(), total = n + base.length * RANGS;
  for (const [nom, a] of Object.entries(g.attributes)) {
    const T = a.isInterleavedBufferAttribute ? a.data.array.constructor : a.array.constructor, s = a.itemSize, neuf = new THREE.BufferAttribute(new T(total * s), s, a.normalized);
    for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) neuf.setComponent(i, k, a.getComponent(i, k));
    base.forEach((i, j) => { for (let r = 0; r < RANGS; r++) for (let k = 0; k < s; k++) neuf.setComponent(n + j * RANGS + r, k, a.getComponent(i, k)); });
    q.setAttribute(nom, neuf);
  }
  const p = q.attributes.position, nm = q.attributes.normal, v = new THREE.Vector3();
  base.forEach((i, j) => {
    for (let r = 0; r < RANGS; r++) {
      const t = (r + 1) / RANGS, o = n + j * RANGS + r, e = serre(P.getZ(i), t); p.setXYZ(o, P.getX(i) * (1 - 0.12 * t), P.getY(i) + (BAS - P.getY(i)) * t, P.getZ(i) * e);
      if (nm) { v.set(P.getX(i), 0, P.getZ(i) + 0.12).normalize(); nm.setXYZ(o, v.x, v.y, v.z); }
    }
    if (nm) { v.set(nm.getX(i), nm.getY(i) * 0.4, nm.getZ(i)).normalize(); nm.setXYZ(i, v.x, v.y, v.z); }
  });
  const L = []; for (let k = 0; k < m; k++) L.push(I(k));
  for (const [a, b] of bord) {
    const ja = rang.get(a), jb = rang.get(b); let a0 = a, b0 = b;
    for (let r = 0; r < RANGS; r++) { const a1 = n + ja * RANGS + r, b1 = n + jb * RANGS + r; L.push(b0, a0, a1, b0, a1, b1); a0 = a1; b0 = b1; }
  }
  q.setIndex(L); q.userData = { ...g.userData, cou: true }; faits.set(g, q); return q;
}
