// Les doigts d'un joueur (23/12) : personnage.js leur donne une fois pour toutes la main détendue de celui qui court ; aucun clip ne les
// anime. Ici, une main se ferme en poing, s'ouvre, pointe l'index, ou pince du bout du pouce et de l'index, en un dixième de seconde. (30/12) En
// match, la main au repos est CALME, plus ronde et plus jointe.
//
// Chaque phalange tourne autour de son axe de flexion, celui que personnage.js a pris à la pose de liaison (les doigts vers la paume, le
// pouce en travers) ; ce qu'elle est déjà pliée au repos se mesure dessus : le poing et la main ouverte valent pour tous les corps.
import * as THREE from 'three';

const DEG = Math.PI / 180;
/**
 * De combien se plie chaque phalange (degrés) : le poing fermé, la main ouverte. (25/12) Les bouts des doigts se posent sur la paume, à 2 cm
 * de l'axe des os : 25° de plus à la dernière phalange, et ils ressortaient par le dos de la main.
 */
const POING = { index: [74, 94, 38], middle: [78, 92, 30], ring: [80, 90, 28], pinky: [82, 92, 36], thumb: [30, 44, 56] };
const OUVERTE = { index: [4, 7, 4], middle: [3, 6, 4], ring: [5, 8, 5], pinky: [8, 10, 6], thumb: [0, 2, 4] };
const POINTE = [2, 5, 3]; // l'index tendu
/** Le pouce contre l'index, sur ce qu'ils tiennent (l'arbitre et son sifflet), et de combien le pouce passe devant la paume (degrés). */
const PINCE = { index: [50, 35, 8], middle: [58, 52, 26], ring: [64, 62, 32], pinky: [66, 64, 34], thumb: [5, 1, 2] }, OPPOSE = 34;

/**
 * (24/12) D'autres formes, pour les fêtes (rendu/gestuelle.js, forme) : la moitié d'un cœur ; la main à plat, les doigts joints. oppose : de
 * combien le pouce passe devant la paume, ecarte : de combien il s'écarte des doigts (degrés) ; serre : la part de l'écart entre les doigts qui se referme (1 : ils se touchent).
 */
const FORMES = {
  coeur: { index: [5, 50, 50], middle: [5, 52, 50], ring: [8, 54, 50], pinky: [14, 56, 50], thumb: [0, 0, 0], oppose: 84, ecarte: 62, serre: 1 },
  // (25/12) le pouce levé, les autres doigts fermés
  pouce: { index: [73, 93, 38], middle: [77, 91, 30], ring: [79, 89, 28], pinky: [81, 91, 36], thumb: [-4, -4, -2], oppose: 0, ecarte: 46, serre: 1 },
  // (26/12) la main qui tient un bras ou une hanche : les doigts joints, qui suivent la rondeur
  prise: { index: [3, 11, 8], middle: [4, 13, 9], ring: [6, 15, 10], pinky: [9, 17, 12], thumb: [6, 12, 8], oppose: 4, ecarte: 4, serre: 0.7 },
  bras: { index: [10, 15, 9], middle: [12, 17, 10], ring: [15, 19, 11], pinky: [18, 21, 12], thumb: [10, 14, 8], oppose: 8, ecarte: 1, serre: 0.9 }, // (bras croisés : les doigts épousent l'autre bras)
  plate: { index: [2, 4, 3], middle: [1, 4, 3], ring: [2, 4, 3], pinky: [3, 5, 4], thumb: [4, 5, 4], oppose: 0, ecarte: -14, serre: 1 },
};

/**
 * (30/12, Bola : « beaucoup plus humaines, beaucoup plus naturelles ») La main de celui qui ne pense pas à sa main, en match. Celle de personnage.js
 * partait trop droite des jointures, pliait au milieu et gardait ses doigts et son pouce écartés : de près, une griffe. Ici les jointures plient les
 * premières, chaque doigt un peu plus que son voisin en allant vers l'auriculaire, les doigts se touchent presque, le pouce vient le long de l'index
 * (degrés). serre : la part de l'écart entre les doigts qui se referme encore ; pouce : de combien le pouce se rapproche de l'index.
 * (le soir) Deux fois moins pliés aux jointures et plus joints : repliés de 22 à 35°, les doigts tenaient une balle qui n'était pas là.
 */
export const CALME = { index: [8, 17, 10], middle: [14, 22, 11], ring: [18, 26, 12], pinky: [22, 27, 13], thumb: [9, 13, 14], serre: 0.9, pouce: 28 };

/** calme : la main détendue du match (CALME) au lieu de celle de personnage.js (l'éditeur d'avatar et le gardien gardent la leur). */
export function creerDoigts(perso, { calme = null } = {}) {
  const B = perso.rig?.bones; if (!B) return null;
  const d = new THREE.Vector3(), q = new THREE.Quaternion(), r = new THREE.Quaternion(), paume = new THREE.Vector3(0, -1, 0), travers = new THREE.Vector3(0, 0, -1);
  const mains = ['left', 'right'].map((cote, i) => {
    const os = [], bras = d.copy(B.get(`${cote}hand`).wp).sub(B.get(`${cote}forearm`).wp).normalize().clone();
    for (const doigt of Object.keys(POING)) for (let k = 1; k <= 3; k++) {
      const b = B.get(`${cote}hand${doigt}${k}`), suite = B.get(`${cote}hand${doigt}${k + 1}`), avant = B.get(`${cote}hand${doigt}${k - 1}`);
      if (!b || (!suite && !avant)) continue;
      if (suite) d.copy(suite.wp).sub(b.wp); else d.copy(b.wp).sub(avant.wp);
      const axe = new THREE.Vector3().crossVectors(d.normalize(), doigt === 'thumb' ? travers : paume);
      if (axe.lengthSq() < 1e-12) continue;
      axe.normalize().applyQuaternion(q.copy(b.wq).invert());
      // (ce qu'elle est pliée au repos : sa rotation depuis la pose de liaison, autour de cet axe)
      const pere = [...B.values()].find((o) => o.obj === b.obj.parent), repos = b.obj.quaternion.clone();
      r.copy(b.wq); if (pere) r.premultiply(q.copy(pere.wq).invert()); r.invert().multiply(repos);
      // (25/12) une rotation et son opposée disent la même pose : sans ce signe, 22° se lisait -338°, et une main à moitié fermée passait ses
      // doigts par le dos de la main (jusqu'à 6 cm du mauvais côté)
      const w = r.w < 0 ? -1 : 1, plie = pere ? 2 * Math.atan2(w * (r.x * axe.x + r.y * axe.y + r.z * axe.z), w * r.w) : 0;
      os.push({ doigt, o: b.obj, repos, axe, plie, calme: calme ? calme[doigt][k - 1] * DEG : plie, poing: POING[doigt][k - 1] * DEG, ouverte: OUVERTE[doigt][k - 1] * DEG, pointe: doigt === 'index' ? POINTE[k - 1] * DEG : null, pince: PINCE[doigt][k - 1] * DEG, formes: Object.fromEntries(Object.entries(FORMES).map(([n, f]) => [n, f[doigt][k - 1] * DEG])),
        // (de combien ce doigt s'écarte de l'axe de la main, autour de la paume)
        ecart: k === 1 ? Math.atan2(d.z * bras.x - d.x * bras.z, d.x * bras.x + d.z * bras.z) : 0, paume: k === 1 ? paume.clone().applyQuaternion(q.copy(b.wq).invert()) : null,
        joint: 0, oppose: doigt === 'thumb' && k === 1 ? bras.clone().applyQuaternion(q.copy(b.wq).invert()) : null, sens: i ? -1 : 1 });
    }
    // (ce qui reste d'écart entre un doigt et le majeur se referme ; le pouce, vers les doigts)
    if (calme) for (const b of os) if (b.paume) b.joint = b.oppose ? -Math.sign(b.ecart) * calme.pouce * DEG : (os.find((x) => x.doigt === 'middle' && x.paume).ecart - b.ecart) * calme.serre * (1 - 0.62);
    return { os, ferme: 0, index: 0, forme: null, fk: 0 };
  });
  /** La main i va vers ferme (1 : le poing ; 0 : détendue ; -1 : ouverte) et index (1 : tendu quand le reste se ferme ; -1 : il pince avec le pouce) ; forme : une de FORMES, de combien (fk) ; dt : 0, tout de suite. */
  function vers(i, ferme, index, dt, forme = null, fk = 0) {
    const M = mains[i], k = dt > 0 ? 1 - Math.exp(-dt * 22) : 1;
    M.ferme += (ferme - M.ferme) * k; M.index += (index - M.index) * k;
    if (forme) M.forme = forme;
    M.fk += ((forme ? fk : 0) - M.fk) * k; if (M.fk < 0.004) M.fk = 0;
    if (Math.abs(M.ferme) < 0.004 && Math.abs(M.index) < 0.004 && !M.fk && dt > 0 && M.pose) return;
    M.pose = true;
    const pince = Math.max(0, -M.index), rien = calme ? Math.max(0, M.ferme > 0 ? 1 - M.ferme : 1 + 0.5 * M.ferme) * Math.max(0, 1 - Math.abs(M.index)) * (1 - M.fk) : 0;
    for (const b of M.os) {
      let a = M.ferme >= 0 ? b.calme + (b.poing - b.calme) * M.ferme : b.calme + (b.ouverte - b.calme) * -M.ferme;
      if (pince > 0) a += (b.pince - a) * pince; else if (b.pointe != null) a += (b.pointe - a) * M.index;
      let o = b.oppose ? OPPOSE * pince : 0; if (M.fk) { a += (b.formes[M.forme] - a) * M.fk; o += (FORMES[M.forme].oppose - o) * M.fk; }
      b.o.quaternion.copy(b.repos); if (b.oppose && o) b.o.quaternion.multiply(q.setFromAxisAngle(b.oppose, b.sens * o * DEG));
      if (rien && b.joint) b.o.quaternion.multiply(q.setFromAxisAngle(b.paume, b.joint * rien));
      if (M.fk && b.paume) { const f = FORMES[M.forme]; b.o.quaternion.multiply(q.setFromAxisAngle(b.paume, (b.oppose ? Math.sign(b.ecart) * f.ecarte * DEG : -b.ecart * f.serre) * M.fk)); }
      b.o.quaternion.multiply(q.setFromAxisAngle(b.axe, a - b.plie));
    }
  }
  if (calme) for (let i = 0; i < 2; i++) vers(i, 0, 0, 0);
  return { vers, etat: mains };
}
