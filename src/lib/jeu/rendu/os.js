// Les os d'un corps, calculés d'un trait (23/12/2026)
// Poser un joueur redemande les matrices de ses soixante-cinq os cinq ou six fois par image (les clips, le buste, les jambes, les mains, le
// tissu), et le dessin une fois encore. three passe d'os en os par un appel chacun, multiplie des matrices entières, tient à jour des angles
// d'Euler que personne ne lit, puis cherche dans chaque os s'il y a quelque chose à dessiner. Ici :
//
//   · un os recalcule tous ceux qui le suivent en une boucle, sur des tableaux rangés du bassin aux doigts : les mêmes nombres, trois fois
//     plus vite. Ce qui est accroché à un os (un sifflet) suit comme avant ;
//   · ses angles d'Euler (`rotation`) ne se calculent que si on les lit ;
//   · le dessin ne descend plus dans les os, sauf si on y accroche quelque chose.
//   · (25/12) pendant qu'on pose un corps (rendu/animateur.js, `pose.ouvrir`), ses maillages ne sont pas recalculés avec lui (chacun inversait sa
//     matrice à chaque fois, huit fois par image), ni les phalanges, que personne ne lit avant la fin (sauf une) ; ce qui est au-dessus du corps ne bouge pas.
import * as THREE from 'three';

const rien = () => {};

/** racine : le premier os ; pose : voir accelererOs. À appeler une fois, le squelette fait ; un os ne change plus de parent ensuite. */
function aplatir(racine, pose) {
  const os = [], pere = [], fin = [], nos = [], ligne = [], court = [];
  (function descendre(b, p) {
    const i = os.length; os.push(b); pere.push(p); ligne.push(p < 0 ? [i] : [...ligne[p], i]); let n = 0;
    for (const c of b.children) if (c.isBone) { descendre(c, i); n++; }
    fin[i] = os.length; nos[i] = n;
  })(racine, -1);
  // (sans les phalanges : ce qui suit une main, sauf la main et la base du majeur, d'où demarche.js lit où elle pointe)
  const main = os.map((b) => /hand$/i.test(b.name)), phalange = os.map((b, i) => !/handmiddle1$/i.test(b.name) && ligne[i].some((k) => k !== i && main[k]));
  for (let i = 0; i < os.length; i++) { const l = []; for (let k = i; k < fin[i]; k++) if (!phalange[k] || phalange[i]) l.push(k); court.push(Int16Array.from(l)); }
  const M = os.map((b) => b.matrix.elements), W = os.map((b) => b.matrixWorld.elements);
  /** Un os, d'après celui d'avant. */
  const un = (i) => {
    const b = os[i], q = b.quaternion, p = b.position, s = b.scale, L = M[i], R = W[i], A = pere[i] < 0 ? b.parent.matrixWorld.elements : W[pere[i]];
    // sa place par rapport à l'os d'avant (Matrix4.compose)
    const x = q._x, y = q._y, z = q._z, w = q._w, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2, sx = s.x, sy = s.y, sz = s.z;
    const l0 = L[0] = (1 - (yy + zz)) * sx, l1 = L[1] = (xy + wz) * sx, l2 = L[2] = (xz - wy) * sx;
    const l4 = L[4] = (xy - wz) * sy, l5 = L[5] = (1 - (xx + zz)) * sy, l6 = L[6] = (yz + wx) * sy;
    const l8 = L[8] = (xz + wy) * sz, l9 = L[9] = (yz - wx) * sz, l10 = L[10] = (1 - (xx + yy)) * sz;
    const l12 = L[12] = p.x, l13 = L[13] = p.y, l14 = L[14] = p.z;
    // sa place dans le monde (la dernière ligne vaut toujours 0 0 0 1)
    const a0 = A[0], a1 = A[1], a2 = A[2], a4 = A[4], a5 = A[5], a6 = A[6], a8 = A[8], a9 = A[9], a10 = A[10];
    R[0] = a0 * l0 + a4 * l1 + a8 * l2; R[1] = a1 * l0 + a5 * l1 + a9 * l2; R[2] = a2 * l0 + a6 * l1 + a10 * l2;
    R[4] = a0 * l4 + a4 * l5 + a8 * l6; R[5] = a1 * l4 + a5 * l5 + a9 * l6; R[6] = a2 * l4 + a6 * l5 + a10 * l6;
    R[8] = a0 * l8 + a4 * l9 + a8 * l10; R[9] = a1 * l8 + a5 * l9 + a9 * l10; R[10] = a2 * l8 + a6 * l9 + a10 * l10;
    R[12] = a0 * l12 + a4 * l13 + a8 * l14 + A[12]; R[13] = a1 * l12 + a5 * l13 + a9 * l14 + A[13]; R[14] = a2 * l12 + a6 * l13 + a10 * l14 + A[14];
    b.matrixWorldNeedsUpdate = false;
  };
  /** Les os de `de` à la fin de sa branche. */
  const calculer = (de) => {
    if (pose.ouverte) { const l = court[de]; for (let i = 0; i < l.length; i++) un(l[i]); return; }
    for (let i = de, a = fin[de]; i < a; i++) { un(i); if (os[i].children.length !== nos[i]) for (const c of os[i].children) if (!c.isBone) c.updateMatrixWorld(true); }
  };
  /** Du haut du corps jusqu'à cet os (getWorldPosition et les autres). */
  const remonter = (i) => { if (pose.ouverte) pose.haut(); else racine.parent?.updateWorldMatrix(true, false); const l = ligne[i]; for (let k = 0; k < l.length; k++) un(l[k]); };
  let nu = true; racine.traverse((o) => { if (!o.isBone) nu = false; });
  if (nu) racine.visible = false; // (rien à dessiner dans les os)
  os.forEach((b, i) => {
    b.updateMatrixWorld = () => calculer(i);
    b.updateWorldMatrix = (parents, enfants) => { if (parents) remonter(i); else un(i); if (enfants) calculer(i); };
    b.getWorldPosition = (v) => { remonter(i); const R = W[i]; return v.set(R[12], R[13], R[14]); };
    b.getWorldQuaternion = (v) => { remonter(i); return tourne(W[i], v); };
    b.add = function (...o) { racine.visible = true; return THREE.Object3D.prototype.add.apply(this, o); };
    const lu = new THREE.Euler(), q = b.quaternion; lu.copy(b.rotation); q._onChange(rien);
    lu._onChange(() => { q.setFromEuler(lu, false); });
    Object.defineProperty(b, 'rotation', { configurable: true, enumerable: true, get() { const garde = lu._onChangeCallback; lu._onChange(rien); lu.setFromQuaternion(q, lu.order); lu._onChange(garde); return lu; } });
  });
}

/** La rotation que porte une matrice (Matrix4.decompose, sans le reste). */
const mR = new THREE.Matrix4(), T = mR.elements;
function tourne(e, out) {
  const a = 1 / Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]), b = 1 / Math.sqrt(e[4] * e[4] + e[5] * e[5] + e[6] * e[6]), c = 1 / Math.sqrt(e[8] * e[8] + e[9] * e[9] + e[10] * e[10]);
  T[0] = e[0] * a; T[1] = e[1] * a; T[2] = e[2] * a; T[4] = e[4] * b; T[5] = e[5] * b; T[6] = e[6] * b; T[8] = e[8] * c; T[9] = e[9] * c; T[10] = e[10] * c;
  return out.setFromRotationMatrix(mR);
}

/**
 * Les os de ce corps se calculent d'un trait ; rend sa pose : ouvrir() quand on commence à le poser, fermer() une fois fini (les maillages et les
 * phalanges se recalculent avec le prochain updateMatrixWorld). Le même objet la seconde fois.
 */
export function accelererOs(corps, racine = corps.parent) {
  if (corps.userData.osRapides) return corps.userData.osRapides;
  const premiers = []; corps.traverse((o) => { if (o.isBone && !o.parent?.isBone) premiers.push(o); });
  // de la racine du joueur au premier os : ce qui les porte
  const chaine = [], depuis = (o) => { const l = []; for (let q = o; q && q !== racine.parent; q = q.parent) l.unshift(q); return l; };
  for (const b of premiers) for (const o of depuis(b.parent)) if (!chaine.includes(o)) chaine.push(o);
  const vu = new Float64Array(14);
  const porter = (de) => { for (let i = de; i < chaine.length; i++) { const o = chaine[i]; if (o.matrixAutoUpdate) o.updateMatrix(); if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); } };
  const pose = {
    ouverte: false,
    ouvrir() { if (!premiers.length || !racine) return; racine.parent?.updateWorldMatrix(true, false); vu[0] = NaN; pose.ouverte = true; },
    fermer() { pose.ouverte = false; },
    /** Ce qui porte les os, à jour (le corps et la racine n'ont peut-être pas bougé depuis la dernière fois). */
    haut() {
      const p = racine.position, q = racine.quaternion, P = corps.position, Q = corps.quaternion;
      if (vu[0] === p.x && vu[1] === p.y && vu[2] === p.z && vu[3] === q._x && vu[4] === q._y && vu[5] === q._z && vu[6] === q._w && vu[7] === P.x && vu[8] === P.y && vu[9] === P.z && vu[10] === Q._x && vu[11] === Q._y && vu[12] === Q._z && vu[13] === Q._w) return;
      vu[0] = p.x; vu[1] = p.y; vu[2] = p.z; vu[3] = q._x; vu[4] = q._y; vu[5] = q._z; vu[6] = q._w; vu[7] = P.x; vu[8] = P.y; vu[9] = P.z; vu[10] = Q._x; vu[11] = Q._y; vu[12] = Q._z; vu[13] = Q._w;
      porter(0);
    },
  };
  corps.userData.osRapides = pose;
  premiers.forEach((b) => aplatir(b, pose));
  if (racine) for (const o of racine === corps ? [corps] : [racine, corps]) {
    const tout = o.updateMatrixWorld;
    o.updateMatrixWorld = function (f) { if (!pose.ouverte) return tout.call(this, f); pose.haut(); for (let i = 0; i < premiers.length; i++) premiers[i].updateMatrixWorld(true); };
  }
  return pose;
}
