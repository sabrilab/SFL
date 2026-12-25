// Le décor du Stade BOLA, remonté pour ce que la télé en voit (25/12/2026, Bola : « une optimisation concrète des triangles, etc. Tout en
// gardant la qualité la plus haute »)
//
// Le GLB range le décor par matière, chaque maillage d'un bout à l'autre de la salle : aucun n'est jamais hors champ, et la carte graphique
// recevait à chaque image la charpente du toit, les trois tribunes et leurs 6 820 sièges, pour un écran qui montre surtout de la pelouse.
// En jeu, la télé voit 201 sièges en moyenne (mesuré sur deux matchs entiers).
//
//   fondre  : des maillages d'une même matière deviennent un seul, dans le repère du plateau, ses triangles rangés par endroit : par étage, puis en
//             tournant autour du terrain depuis la caméra (nord, ouest, sud, est). À chaque image, on ne dessine que de la première à la dernière
//             case que la caméra touche (setDrawRange) : un seul appel, rien à renvoyer. Un morceau nommé se retire de l'index (montrer).
//   rangees : des places rangées du bas vers le haut ; à chaque image, on s'arrête au dernier rang que la caméra touche (count).
//   trieur  : le tri de tout ça à chaque image, et des surfaces qui ont leur propre boîte (les écrans). Ce qui est dehors sort de la couche
//             (layers) : « visible » reste à ceux qui cachent une pièce pour de bon (le corner, la réalité augmentée, l'accueil).
//
// Aucun triangle qui se voit n'est retiré : les mêmes sommets, les mêmes couleurs, les mêmes matières.
import * as THREE from "three";

const SECTEURS = 24, LONG = 8;

/** Les triangles d'un maillage, ses sommets trois par trois. */
export function trianglesDe(o) { const ix = o.geometry.index, n = ix ? ix.count : o.geometry.attributes.position.count, r = new Uint32Array(n); for (let t = 0; t < n; t++) r[t] = ix ? ix.getX(t) : t; return r; }

/**
 * Un seul maillage pour des morceaux d'une même matière, dans le repère du plateau. parts : [{ o, tris (trianglesDe, ou tout), nom (pour montrer),
 * facteur (ce qui multiplie sa couleur de sommet), sansDessus (sans ses faces tournées vers le ciel) }] ; etages : les hauteurs qui séparent les
 * étages (m). userData.trier(tronc) règle ce qui se dessine ; userData.montrer(nom, oui) retire ou remet un morceau.
 */
export function fondre(parts, matiere, nom, etages = [2.5, 6, 12]) {
  const noms = [...new Set(parts.map((p) => p.nom ?? ""))], v = new THREE.Vector3(), n3 = new THREE.Vector3(), mn = new THREE.Matrix3(), lo = [0, 0, 0], hi = [0, 0, 0], mi = [0, 0, 0];
  // les sommets dans le plateau
  for (const p of parts) { p.o.updateWorldMatrix(true, false); p.tris ??= trianglesDe(p.o); const P = p.o.geometry.attributes.position, w = (p.w = new Float32Array(P.count * 3)); for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(p.o.matrixWorld).toArray(w, i * 3); }
  // chaque triangle à sa case, puis les cases dans l'ordre
  const total = parts.reduce((k, p) => k + p.tris.length / 3, 0), cle = new Uint16Array(total), piece = new Uint8Array(total), ou = new Uint32Array(total); let nt = 0;
  parts.forEach((p, q) => { const { tris: T, w } = p;
    for (let t = 0; t < T.length; t += 3) {
      const i = T[t] * 3, j = T[t + 1] * 3, l = T[t + 2] * 3;
      if (p.sansDessus) { const ax = w[j] - w[i], ay = w[j + 1] - w[i + 1], az = w[j + 2] - w[i + 2], bx = w[l] - w[i], by = w[l + 1] - w[i + 1], bz = w[l + 2] - w[i + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; if (y > 0.7 * Math.hypot(x, y, z)) continue; }
      for (let k = 0; k < 3; k++) { lo[k] = Math.min(w[i + k], w[j + k], w[l + k]); hi[k] = Math.max(w[i + k], w[j + k], w[l + k]); mi[k] = (w[i + k] + w[j + k] + w[l + k]) / 3; }
      // sa sorte : autour du terrain, au-dessus de lui (le cube et son gril), ou long (un nez de marche, une nervure, un tube du toit : selon son sens).
      // Mêlés, ils étireraient la boîte de leurs voisins à toute la salle, et la caméra y serait toujours dedans
      const dx = hi[0] - lo[0], dy = hi[1] - lo[1], dz = hi[2] - lo[2], grand = Math.max(dx, dy, dz), sorte = grand > LONG ? (grand === dx ? 2 : grand === dy ? 3 : 4) : Math.abs(mi[0]) < 14 && Math.abs(mi[2]) < 11 ? 1 : 0, y = sorte > 1 ? lo[1] : mi[1]; let e = 0; while (e < etages.length && y >= etages[e]) e++;
      const tour = (Math.atan2(-mi[0] / 1.6, -mi[2]) / (2 * Math.PI) + 1) % 1;
      cle[nt] = (e * 5 + sorte) * SECTEURS + Math.min(SECTEURS - 1, Math.floor(tour * SECTEURS)); piece[nt] = q; ou[nt++] = t;
    } });
  const ordre = Uint32Array.from({ length: nt }, (_, i) => i).sort((a, b) => cle[a] - cle[b] || a - b), attrs = parts[0].o.geometry.attributes, plein = new Uint32Array(nt * 3), segment = new Uint8Array(nt), cellules = [];
  // les sommets qui servent, dans l'ordre où ils servent
  const neufs = parts.map((p) => new Int32Array(p.w.length / 3).fill(-1)), dePiece = new Uint8Array(nt * 3), deSommet = new Uint32Array(nt * 3), segments = parts.map((p) => noms.indexOf(p.nom ?? "")); let n = 0, c = null;
  ordre.forEach((i, t) => {
    if (!c || cle[i] !== c.cle) cellules.push((c = { cle: cle[i], boite: new THREE.Box3(), de: 0, a: 0, t0: t, t1: t }));
    const q = piece[i], { w, tris } = parts[q]; c.t1 = t + 1; segment[t] = segments[q];
    for (let k = 0; k < 3; k++) { const o = tris[ou[i] + k]; if (neufs[q][o] < 0) { dePiece[n] = q; deSommet[n] = o; neufs[q][o] = n++; } plein[t * 3 + k] = neufs[q][o]; c.boite.expandByPoint(v.fromArray(w, o * 3)); }
  });
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const { w } = parts[dePiece[i]], o = deSommet[i] * 3; pos[i * 3] = w[o]; pos[i * 3 + 1] = w[o + 1]; pos[i * 3 + 2] = w[o + 2]; }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  if (attrs.normal) { const N = new Int8Array(n * 4); // (quatre octets : un sommet reste aligné)
    parts.forEach((p, q) => { mn.getNormalMatrix(p.o.matrixWorld); const A = p.o.geometry.attributes.normal; for (let i = 0; i < n; i++) if (dePiece[i] === q) { n3.fromBufferAttribute(A, deSommet[i]).applyMatrix3(mn).normalize(); for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(n3.getComponent(k) * 127); } });
    geo.setAttribute("normal", new THREE.BufferAttribute(N, 4, true)); }
  for (const k of ["uv", "uv1"]) if (attrs[k]) { const U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const A = parts[dePiece[i]].o.geometry.attributes[k], o = deSommet[i]; U[i * 2] = A.getX(o); U[i * 2 + 1] = A.getY(o); } geo.setAttribute(k, new THREE.BufferAttribute(U, 2)); }
  if (attrs.color) { const C = new Uint16Array(n * 4); for (let i = 0; i < n; i++) { const p = parts[dePiece[i]], A = p.o.geometry.attributes.color, o = deSommet[i], f = p.facteur ?? 1; for (let k = 0; k < 4; k++) C[i * 4 + k] = Math.round(Math.min(1, k < 3 ? A.getComponent(o, k) * f : A.itemSize > 3 ? A.getW(o) : 1) * 65535); } geo.setAttribute("color", new THREE.BufferAttribute(C, 4, true)); }
  const index = new THREE.BufferAttribute(n > 65535 ? new Uint32Array(nt * 3) : new Uint16Array(nt * 3), 1); geo.setIndex(index); geo.computeBoundingSphere(); // (elle ne sert qu'à l'ordre des transparents)
  const caches = new Set(); let utile = 0; // (combien d'index servent : ce qui suit est resté d'avant)
  const refaire = () => { let k = 0; for (const c of cellules) { c.de = k; for (let t = c.t0; t < c.t1; t++) if (!caches.has(segment[t])) { index.array[k++] = plein[t * 3]; index.array[k++] = plein[t * 3 + 1]; index.array[k++] = plein[t * 3 + 2]; } c.a = k; } utile = k; geo.setDrawRange(0, k); index.needsUpdate = true; };
  refaire(); for (const p of parts) p.w = null;
  const m = new THREE.Mesh(geo, matiere); m.name = nom;
  m.userData.trier = (tronc) => {
    let i = 0, j = cellules.length - 1; const vue = (c) => c.a > c.de && tronc.intersectsBox(c.boite);
    while (i <= j && !vue(cellules[i])) i++;
    if (i > j) return false;
    while (j > i && !vue(cellules[j])) j--;
    geo.setDrawRange(cellules[i].de, cellules[j].a - cellules[i].de); return true;
  };
  m.userData.tout = () => geo.setDrawRange(0, utile);
  m.userData.montrer = (morceau, oui = true) => { const s = noms.indexOf(morceau); if (s < 0 || oui === !caches.has(s)) return; if (oui) caches.delete(s); else caches.add(s); refaire(); };
  return m;
}

/**
 * Des places rangées du bas vers le haut : places [{ x, y, z (dans le plateau), poser(im, i) }], une boîte par rang. Le maillage instancié s'arrête, à
 * chaque image, au dernier rang que la caméra touche.
 */
export function rangees(places, geo, matiere, nom) {
  const l = [...places].sort((a, b) => a.y - b.y || a.x - b.x || a.z - b.z), im = new THREE.InstancedMesh(geo, matiere, l.length), rangs = [], r = 0.36;
  geo.computeBoundingBox(); const h = geo.boundingBox.max.y;
  l.forEach((p, i) => { p.poser(im, i); let q = rangs[rangs.length - 1]; if (!q || p.y - q.y > 0.05) rangs.push((q = { y: p.y, boite: new THREE.Box3(), n: 0 })); q.n = i + 1;
    q.boite.expandByPoint({ x: p.x - r, y: p.y, z: p.z - r }); q.boite.expandByPoint({ x: p.x + r, y: p.y + h, z: p.z + r }); });
  im.name = nom; im.computeBoundingSphere(); // (pour l'ordre des dessins ; prise une fois : sinon three relirait chaque place)
  im.userData.trier = (tronc) => { for (let k = rangs.length - 1; k >= 0; k--) if (tronc.intersectsBox(rangs[k].boite)) { im.count = rangs[k].n; return true; } return false; };
  im.userData.tout = () => { im.count = l.length; };
  return im;
}

/** Ce que la caméra voit, à chaque image. Rend { ajouter(o), regarder(camera), tout() } ; tout : sans tri, pour une autre caméra (les reflets, la maquette). */
export function trieur() {
  const objets = [], tronc = new THREE.Frustum(), M = new THREE.Matrix4(); let libre = true;
  return {
    /** o : un maillage de fondre ou de rangees, ou une surface qui ne bouge pas (sa boîte est prise ici). */
    ajouter(o) {
      let { trier } = o.userData;
      if (!trier) { const boite = new THREE.Box3().setFromObject(o); trier = (t) => t.intersectsBox(boite); }
      o.frustumCulled = false; objets.push({ o, trier }); return o;
    },
    regarder(camera) {
      libre = false; camera.updateMatrixWorld(); tronc.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const q of objets) q.o.layers.mask = q.o.visible && q.trier(tronc) ? 1 : 0;
      return tronc;
    },
    tout() { if (libre) return; libre = true; for (const { o } of objets) { o.layers.mask = 1; o.userData.tout?.(); } },
  };
}
