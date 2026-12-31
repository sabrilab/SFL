// La pose de l'accueil (30/12/2026) : celle du joueur en noir de l'image que Bola nous donne comme cible, « corps + visage ». Debout sur la jambe droite, le pied gauche posé sur
// le ballon, le poing gauche sur la cuisse levée, l'autre bras le long du corps. Relevée os par os sur le joueur témoin (tools/bola27/LISEZMOI.md, « Le joueur témoin »), elle remplace
// l'attente du match, faite pour repartir : les bras écartés, les genoux pliés, on y lisait un gardien de but. Par-dessus, il respire, son poids va d'un côté à l'autre et le pied fait
// à peine rouler le ballon. Seulement à l'accueil, seulement pour ton joueur ; rien ne touche la simulation.
import * as THREE from 'three';
import { CONTACT, lireBras, lireChaussures, lireCol, lireMains } from '../joueur-sculpte.js';
import { auGabarit } from '../personnage-bola.js';
import { poidsTissu } from '../tissu.js';

/** Les os de la pose, dans leur parent (x, y, z, w). */
const POSE = {
  hips: [.0342, -.0856, -.0401, .9949], spine: [-.0566, -.124, .0104, .9906], spine1: [.0091, .0043, .0285, .9995], spine2: [.0062, .0398, -.0006, .9992],
  neck: [-.0591, -.0097, -.0006, .9982], head: [.1324, .1807, -.0015, .9746], leftshoulder: [.654, .3486, -.552, .3821], leftarm: [-.3471, -.0559, -.1324, -.9268],
  leftforearm: [.2093, .0887, .2394, .944], lefthand: [.0306, .393, .1707, .903], lefthandthumb1: [-.1613, .0832, .0388, .9826], lefthandthumb2: [.2214, .0317, -.3441, .9119],
  lefthandthumb3: [.0945, -.0501, -.4454, .8889], lefthandindex1: [.6993, .002, .0585, .7124], lefthandindex2: [.769, -.0037, .0733, .635], lefthandindex3: [.3675, .0007, .0329, .9294],
  lefthandmiddle1: [.67, -.0162, .0507, .7405], lefthandmiddle2: [.774, -.0047, .0796, .6281], lefthandmiddle3: [.2474, .0009, .0286, .9685], lefthandring1: [.6953, -.0268, .0537, .7162],
  lefthandring2: [.7154, -.0001, .0811, .694], lefthandring3: [.1851, .0009, .0273, .9823], lefthandpinky1: [.6775, -.1503, .1776, .6978], lefthandpinky2: [.761, -.0043, .0847, .6432],
  lefthandpinky3: [.316, .0006, .0366, .948], rightshoulder: [.6775, -.331, .5359, .3796], rightarm: [-.4719, .0313, -.0593, -.8791], rightforearm: [-.0257, .0443, -.3237, .9448],
  righthand: [.0836, -.2053, .2085, .9526], righthandthumb1: [.1772, .0013, .0845, .9805], righthandthumb2: [.1311, -.008, .149, .9801], righthandthumb3: [.0549, .0071, .1714, .9836],
  righthandindex1: [.0965, -.0013, -.0124, .9953], righthandindex2: [.2563, .0005, -.017, .9665], righthandindex3: [.085, -.0002, -.0085, .9963],
  righthandmiddle1: [.1453, -.0003, -.0172, .9892], righthandmiddle2: [.3319, .0008, -.0228, .943], righthandmiddle3: [.0237, -.0005, -.0095, .9997],
  righthandring1: [.2366, .0048, -.028, .9712], righthandring2: [.3076, .0004, -.0273, .9511], righthandring3: [.06, -.0004, -.0107, .9981], righthandpinky1: [.2386, .0078, -.0311, .9706],
  righthandpinky2: [.3613, .0018, -.029, .932], righthandpinky3: [.1753, 0, -.0133, .9844], leftupleg: [.2241, .5917, .7615, -.1405], leftleg: [-.4219, -.079, .0305, .9027],
  leftfoot: [.3669, -.1341, .1051, .9145], lefttoebase: [.2826, -.0253, .0056, .9589], rightupleg: [.1076, -.0616, -.9909, .0528], rightleg: [-.1074, -.1418, -.0325, .9835],
  rightfoot: [.548, .0699, -.0266, .8331], righttoebase: [.2801, .0291, -.0083, .9595],
};
const HANCHES = [-.0016, .9244, .0262];
// (31/12, notre photo superposée à l'image de Bola, même échelle, calée sur la chaussure d'appui) tout ce qui n'y tombait pas à sa place : les cuisses 4 cm plus longues et le buste d'autant plus court (la distance
// de chaque os au sien, au repos ; l'ourlet, le short et l'entrejambe montent avec), le cou un peu plus long, le bassin vers sa gauche, entre ses deux pieds, et le pied sur le ballon un peu moins en avant (m)
const PROPORTIONS = { leftleg: 1.10, rightleg: 1.10, spine: 0.895, spine1: 0.895, spine2: 0.895, head: 1.2 }, BASSIN = 0.05, SOUS_LE_PIED = { x: 0.01, z: -0.16 };
// (31/12, le jury : « la chaussure d'appui paraît plus petite que celle posée sur le ballon ») mesurées sur l'image, à la taille du joueur : l'appui, plus loin de la caméra, un dixième plus grand, l'autre un rien plus petit ; et le poing, plus gros, « des doigts courts »
// (31/12, tous les juges : « le poing flotte devant l'ourlet au lieu de s'appuyer sur la cuisse ») comme sur l'image : le dos de la main vers nous, les quatre doigts serrés, le pouce caché, le petit doigt contre la cuisse
const TAILLES = { rightfoot: 1.16, leftfoot: 1.03, lefthand: 1.26, righthand: 1.22, neck: 1.05 };
// (31/12, mesuré sur l'image de Bola : la tête y fait 15 % de la hauteur du joueur, 12 % chez nous, « un géant à petite tête ») la tête et le cou, un septième plus grands ; ton pote aussi, à côté de toi
// (la tête a ici une taille à elle, quelle que soit celle du match, TAILLE_TETE ; repliée à 0,0001, une autre tête la remplace : personnage.js)
const DE_LA_TETE = ['head', 'neck'], TETE = 0.966;
const agrandir = (o, n) => { const s = o.scale.x; o.scale.setScalar(n !== 'head' ? s * TAILLES[n] : s > 0.5 ? TETE : s); return s; };
const AGRANDIS = [...new Set([...Object.keys(TAILLES), ...DE_LA_TETE])];
// le pied d'appui : à quelle hauteur la cheville se tient pour que les crampons touchent l'herbe (m, à la taille du pied), et sa petite correction (rad)
const SOL = { herbe: 0.026, haut: 0.1215, lacet: 0.052, pointe: -0.052 };
// (31/12, l'image de Bola) le genou levé s'ouvre vers le dehors, à l'aplomb du pied posé sur le ballon : les deux jambes du short se séparent en V (rad)
const GENOU = -0.12;
// (31/12, pied contre pied avec l'image) le pied sur le ballon : tourné un peu plus vers nous, la pointe relevée, le talon qui descend derrière le ballon (rad)
const SUR_L_HERBE = 0.005; // (31/12, un juge : « le dessous du ballon aplati ») l'herbe est un peu au-dessus de zéro : le ballon s'y enfonçait (m)
const PIED = { lacet: -0.25, pointe: 0.21, x: 0.035, z: 0.090 }; // x, z : le centre du ballon, derrière la jointure des orteils (m)
// (31/12, les juges : « des épaules étroites » ; mesuré sur l'image : 1,08 fois plus larges pour la même taille) l'attache des bras plus loin du cou (`poserEpaules`, joueur-sculpte.js, la replace à chaque image) ; les épaules plus hautes, elles, paraissaient haussées
const CARRURE = 1.15, BRAS = ['leftarm', 'rightarm'];
// (31/12, tous les juges : « le poing flotte devant la cuisse » ; bras contre bras avec l'image) le poing repose sur la cuisse levée, où qu'elle soit : le dos de la main vers le haut et vers nous, les doigts
// repliés devant, le petit doigt sur le short. Sa place : le long de la cuisse, au-dessus d'elle et vers le dehors (parts de sa longueur) ; la main tournée autour de chaque axe du joueur, et le coude (rad)
// (31/12, face à l'image, le même morceau à la même échelle) le poignet se casse : la main part vers le dedans et vers nous, l'index à gauche, le petit doigt à droite, les quatre doigts repliés vers le bas sur le short, le coude ouvert
const POING = { long: 0.40, haut: 0.24, dehors: -0.20, main: [['z', -0.3], ['x', 0.3], ['y', 0.5], ['z', -0.4], ['y', 0.5], ['z', 0.55]], coude: -1.68 };
// (31/12, tous les juges : « l'index fait un bec ») l'index se referme avec les autres, autour de l'axe des jointures (x)
const DOIGTS = [['lefthandindex1', 'x', 0.55], ['lefthandindex2', 'x', 0.35]];
// (31/12, les trois juges : « une main en pince ») la main droite pend comme sur l'image : le pouce le long de la paume, les doigts ensemble
const MAIN = [['rightarm', 'z', -0.02], ['righthand', 'y', 0.3], ['righthand', 'z', -0.25]];
const NOMS = Object.keys(POSE), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), but = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), g = new THREE.Vector3();
const q = new THREE.Quaternion(), w = new THREE.Quaternion(), pied = new THREE.Quaternion(), qr = new THREE.Quaternion();
/** Le bout de l'os A vers un point : tourne A pour que son enfant B regarde `cible`. */
function viser(A, B, cible) {
  A.getWorldPosition(u); B.getWorldPosition(v).sub(u).normalize(); g.copy(cible).sub(u).normalize();
  q.setFromUnitVectors(v, g); A.parent.getWorldQuaternion(w); A.quaternion.premultiply(q.premultiply(w.clone().invert()).multiply(w)); A.updateWorldMatrix(false, true);
}

/** Le bassin glisse vers sa gauche et le corps avec lui : le pied d'appui ne bouge pas, la jambe part en biais, presque tendue. */
function deplacer(perso, O) {
  const H = O.hips, R = O.rightupleg, G = O.rightleg, F = O.rightfoot; if (!R || !G || !F) return;
  const but = F.getWorldPosition(new THREE.Vector3()), tourne = F.getWorldQuaternion(new THREE.Quaternion());
  const pas = new THREE.Vector3(BASSIN, 0, 0).applyQuaternion(qr), o = H.getWorldPosition(new THREE.Vector3()), fin = o.clone().add(pas);
  H.parent.worldToLocal(o); H.parent.worldToLocal(fin); H.position.add(fin.sub(o)); H.updateWorldMatrix(false, true);
  const h = R.getWorldPosition(new THREE.Vector3()), k = G.getWorldPosition(new THREE.Vector3()), p = F.getWorldPosition(new THREE.Vector3()), l1 = h.distanceTo(k), l2 = k.distanceTo(p), dir = but.clone().sub(h), d = Math.min(dir.length(), (l1 + l2) * 0.9995);
  dir.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), pli = k.clone().sub(h); pli.addScaledVector(dir, -pli.dot(dir)).normalize();
  viser(R, G, h.clone().addScaledVector(dir, x).addScaledVector(pli, Math.sqrt(Math.max(l1 * l1 - x * x, 0)))); viser(G, F, h.clone().addScaledVector(dir, d));
  F.quaternion.copy(G.getWorldQuaternion(w).invert().multiply(tourne)); F.updateWorldMatrix(false, true);
}

/** (31/12, tous les juges : « il effleure le ballon plus qu'il ne pèse dessus ») l'ombre de la semelle sur le ballon : une calotte noire, juste au-dessus du cuir. Plus on est près du dessous du pied, et plus la semelle est proche, plus elle est dense. */
function calotte(rayon, talon, bout) {
  const G = new THREE.SphereGeometry(rayon * 1.006, 64, 36, 0, 2 * Math.PI, 0, 1.5), P = G.attributes.position, C = new Float32Array(P.count * 4), l = new THREE.Vector2().subVectors(bout, talon), k = new THREE.Vector2();
  for (let i = 0; i < P.count; i++) {
    k.set(P.getX(i), P.getZ(i)).sub(talon); const d = k.addScaledVector(l, -THREE.MathUtils.clamp(k.dot(l) / l.lengthSq(), 0, 1)).length(), jour = Math.max(rayon - P.getY(i), 0);
    C[4 * i + 3] = 1 - (1 - (1 - (0.02 + 0.98 * THREE.MathUtils.smoothstep(d, 0.044, 0.108)) ** 1.4) * Math.exp(-((jour / 0.066) ** 2.4)) * THREE.MathUtils.smoothstep(P.getY(i) / rayon, 0.10, 0.40)) ** 1.25; // (le cuir blanc est bien au-dessus du blanc de l'écran : à 60 %, l'ombre ne s'y voyait pas)
  }
  G.setAttribute('color', new THREE.BufferAttribute(C, 4)); const o = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ color: '#000000', vertexColors: true, transparent: true, depthWrite: false })); o.name = 'ombre_semelle'; o.renderOrder = 1; return o;
}

/**
 * (31/12, tous les juges : « le pied d'appui semble à peine posé ») l'ombre de sa semelle sur l'herbe : la forme d'une chaussure, pleine dessous, fondue en quatre centimètres autour. Celles du match
 * (effets.js) sont de grandes taches rondes, faites pour être vues de la télé. Repère : la cheville à l'origine, le bout du pied vers +z ; m, à la taille du pied.
 */
const SEMELLE = { talon: [0, -0.008, 0.028], plante: [0, 0.160, 0.044], bord: 0.045, force: 0.94 };
function creerSemelle() {
  const G = new THREE.PlaneGeometry(0.22, 0.38, 28, 46).rotateX(-Math.PI / 2).translate(0, 0, 0.078), P = G.attributes.position, C = new Float32Array(P.count * 4), { talon: A, plante: B, bord, force } = SEMELLE;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), dx = B[0] - A[0], dz = B[1] - A[1], k = THREE.MathUtils.clamp(((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - A[0] - k * dx, z - A[1] - k * dz) - A[2] - k * (B[2] - A[2]);
    C[4 * i + 3] = force * (1 - THREE.MathUtils.smoothstep(d, -0.006, bord)) ** 1.6;
  }
  G.setAttribute('color', new THREE.BufferAttribute(C, 4)); const o = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ color: '#000000', vertexColors: true, transparent: true, depthWrite: false })); o.name = 'ombre_appui'; o.renderOrder = 3; return o;
}

/** (31/12, tous les juges : « des doigts anguleux, soudés ») les mains du corps sont faites pour le match : à l'accueil, une main sculptée à part les remplace, montée sur le même poignet. Elle partage la peau, l'os et la lumière du bras. */
const POIGNET = 0.676;
/** Là où le poing se pose sur la cuisse, sous l'index et sous le petit doigt (au repos, poingplie.py les affiche). */
const APPUI = [[0.7728, 1.3516, -0.0151], [0.7733, 1.4007, -0.0530]];
/** Une pièce sculptée à part, montée comme celle du corps qu'elle remplace : même matière, mêmes os, même lumière. */
const monter = (de, g, n, avant = 'Bola_') => { const o = new THREE.SkinnedMesh(g, de.material); o.name = avant + n; o.castShadow = de.castShadow; o.receiveShadow = de.receiveShadow; o.frustumCulled = false; o.position.copy(de.position); o.quaternion.copy(de.quaternion); o.scale.copy(de.scale); de.parent.add(o); o.bind(de.skeleton, de.bindMatrix); return o; };
function creerMains(perso, G, carrure = 0) {
  const bras = perso.racine.getObjectByName('Bola_chair'); if (!bras) return null;
  const poser = (g, n) => monter(bras, g, n);
  const cotes = [G.poing && 1, G.detendue && -1].filter(Boolean), P = bras.geometry.attributes.position, I = bras.geometry.index.array, n = bras.geometry.userData.plein ?? I.length, garde = [];
  // (31/12, tous les juges : « un coude anguleux, un avant-bras en quille ») et le bras plié aussi est sculpté à part, dans cette pose même : de la manche au poignet, il remplace celui du match
  const main = (i) => cotes.some((s) => s * P.getX(i) > POIGNET) || (G.plie && P.getX(i) > 0.20 && P.getY(i) > 1.2);
  for (let i = 0; i < n; i += 3) if (!(main(I[i]) && main(I[i + 1]) && main(I[i + 2]))) garde.push(I[i], I[i + 1], I[i + 2]);
  const sans = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(bras.geometry.attributes)) sans.setAttribute(k, v); sans.setIndex(garde);
  return { bras, avec: bras.geometry, sans, mains: Object.entries(G).map(([k, g]) => poser(k === 'plie' ? auGabarit(k, g, carrure) : g, k)) };
}

/**
 * (31/12, tous les juges : « un col au bord dentelé ») la bande du col est faite pour le match, 52 tranches cousues au tissu : à l'accueil, un col sculpté à part la recouvre (tools/bola27/modele/reel/colaccueil.py),
 * une bande égale aux bords nets, l'encoche droite de l'image de Bola. L'ancienne bande n'est plus dessinée, et le bord du tissu se range sous le milieu de la nouvelle : rien n'en dépasse.
 */
const TRANCHE = 12, HAUTS = [1, 8, 5]; // les points d'une tranche : son bord du dedans, celui du dehors, le milieu du dessus
function creerCol(perso, forme) {
  const m = perso.racine.getObjectByName('Bola_maillot'), avec = m?.geometry; if (avec?.userData.carrure == null) return null;
  const g = auGabarit('col', forme, avec.userData.carrure); if (!g.attributes.aTissu) poidsTissu(g, g, 'maillot');
  const C = g.attributes.position, N = C.count / TRANCHE, S = Array.from({ length: N }, (_, i) => HAUTS.map((k) => new THREE.Vector3().fromBufferAttribute(C, i * TRANCHE + k)));
  for (const s of S) { s[3] = s[1].clone().sub(s[0]); s[4] = s[2].clone().sub(s[0]).addScaledVector(s[3], -0.5).normalize(); }
  const P = avec.attributes.position.clone(), O = avec.attributes.aOmbre, p = new THREE.Vector3(), k = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i); if (p.y < 1.42 || Math.abs(p.x) > 0.10 || O.getX(i) < 0.04) continue;
    let mieux = null, loin = 0.022, part = 0; for (const s of S) { const t = k.subVectors(p, s[0]).dot(s[3]) / s[3].lengthSq(), d = k.addScaledVector(s[3], -THREE.MathUtils.clamp(t, 0, 1)).length(); if (d < loin) { loin = d; mieux = s; part = t; } }
    if (!mieux) continue; const t = Math.max(part, 0.6), haut = k.subVectors(p, mieux[0]).dot(mieux[4]), bas = -0.0009, reste = 1 - THREE.MathUtils.smoothstep(t, 1.05, 1.9);
    if (part < 0.6) p.copy(mieux[0]).addScaledVector(mieux[3], 0.6).addScaledVector(mieux[4], -0.0004); else if (haut > bas && part < 1.9) p.addScaledVector(mieux[4], (bas - haut) * reste); // (pas plus bas : la peau du cou est juste dessous)
    P.setXYZ(i, p.x, p.y, p.z);
  }
  const sans = new THREE.BufferGeometry(); for (const [n, v] of Object.entries(avec.attributes)) sans.setAttribute(n, n === 'position' ? P : v); const I = avec.index.array, garde = []; for (let i = 0; i < avec.userData.plein; i += 3) if (O.getX(I[i]) >= 0.04 || O.getX(I[i + 1]) >= 0.04 || O.getX(I[i + 2]) >= 0.04) garde.push(I[i], I[i + 1], I[i + 2]); sans.setIndex(garde);
  return { m, avec, sans, col: monter(m, g, 'col', 'Accueil_') };
}

export function creerPoseAccueil() {
  const avant = NOMS.map(() => new THREE.Quaternion()), hanches = new THREE.Vector3(), tailles = {};
  const droit = new THREE.Group(); let qui = null, ami = null, t = 0, roule = 0, ombre = null, appui = null, formes = null; const places = {}; const mains = new WeakMap(); Promise.all([lireMains(), lireBras().catch(() => null)]).then(([G, bras]) => { formes = { ...G, ...bras }; }).catch(() => {}); let paire = null; const pieds = new WeakMap(); lireChaussures().then((g) => { paire = g; }).catch(() => {});
  /** (31/12, tous les juges : « le bout fait un bec, la cheville se fond dans la chaussure, le talon est un bloc ») les chaussures du match laissent la place à une paire sculptée, à l'accueil seulement. */
  const chausser = (perso, oui) => {
    if (oui && paire && !pieds.has(perso)) { const o = perso.racine.getObjectByName('Bola_crampons'); pieds.set(perso, o && { o, neuve: monter(o, paire, 'chaussures', 'Accueil_') }); }
    const M = pieds.get(perso); if (M) { M.o.visible = !oui; M.neuve.visible = oui; }
  };
  let forme = null; const cols = new WeakMap(); lireCol().then((g) => { forme = g; }).catch(() => {});
  const border = (perso, oui) => { if (oui && forme && !cols.has(perso)) cols.set(perso, creerCol(perso, forme)); const M = cols.get(perso); if (M) { M.m.geometry = oui ? M.sans : M.avec; M.col.visible = oui; } };
  const montrer = (perso, oui) => { chausser(perso, oui); border(perso, oui); if (oui && formes && !mains.has(perso)) mains.set(perso, creerMains(perso, formes, perso.racine.getObjectByName('Bola_maillot')?.geometry.userData.carrure ?? cols.get(perso)?.avec.userData.carrure)); const M = mains.get(perso); if (!M) return; M.bras.geometry = oui ? M.sans : M.avec; for (const o of M.mains) o.visible = oui; };
  /** Un os tourne, de peu, autour d'un axe du joueur. */
  const plier = (o, axe, angle) => { if (!o) return; o.parent.getWorldQuaternion(w).invert(); o.quaternion.premultiply(q.setFromAxisAngle(a.copy(axe).applyQuaternion(qr).applyQuaternion(w), angle)); o.updateWorldMatrix(false, true); };
  return {
    /** Avant l'animateur : il retrouve les os de ce joueur comme il les a laissés. */
    retirer(perso = qui) {
      if (ami && perso === ami) { for (const n of DE_LA_TETE) ami.os[n]?.scale.setScalar(tailles[`ami ${n}`]); ami = null; }
      if (!qui || perso !== qui) return; NOMS.forEach((n, i) => qui.os[n]?.quaternion.copy(avant[i])); qui.os.hips.position.copy(hanches); for (const n in places) { qui.os[n]?.position.copy(places[n]); delete places[n]; } for (const n of BRAS) if (qui.os[n]) qui.os[n].userData.ecart = 1; for (const n of AGRANDIS) qui.os[n]?.scale.setScalar(tailles[n]); CONTACT[0].de.value.w = 0; if (ombre) ombre.visible = false; if (appui) appui.visible = false; montrer(qui, false); qui = null;
    },
    /** Ton pote, à côté de toi : il garde sa pose, la tête aux mêmes proportions que la tienne. */
    accompagner(perso) { this.retirer(ami); ami = perso; for (const n of DE_LA_TETE) { const o = perso.os[n]; if (o) tailles[`ami ${n}`] = agrandir(o, n); } perso.racine.updateMatrixWorld(true); },
    /** Après l'animateur, avant le tissu. rayon : celui du ballon affiché (m). */
    poser(perso, dt, rayon) {
      this.retirer(); qui = perso; montrer(perso, true); t += Math.min(dt, 0.1); const O = perso.os;
      hanches.copy(O.hips.position); NOMS.forEach((n, i) => { const o = O[n]; if (!o) return; avant[i].copy(o.quaternion); o.quaternion.fromArray(POSE[n]).normalize(); });
      for (const n in PROPORTIONS) if (O[n]) { places[n] = O[n].position.clone(); O[n].position.multiplyScalar(PROPORTIONS[n]); }
      O.hips.position.fromArray(HANCHES); for (const n of BRAS) if (O[n]) O[n].userData.ecart = CARRURE; for (const n of AGRANDIS) if (O[n]) tailles[n] = agrandir(O[n], n);
      perso.racine.updateMatrixWorld(true); perso.racine.getWorldQuaternion(qr);
      // (31/12, tous les juges : « un pied d'appui sans semelle ni crampons lisibles ») il était enfoncé de 15 mm sous la pelouse, et montait et descendait avec l'attente du match, qui
      // remonte le joueur entier : à plat, ses crampons sur l'herbe, il ne bouge plus. Le bassin suit
      const F = O.rightfoot, H = O.hips;
      if (F) {
        plier(F, Y, SOL.lacet); plier(F, X, SOL.pointe); perso.racine.getWorldPosition(u); F.getWorldPosition(v); F.getWorldScale(b); a.copy(v); v.y = u.y + SOL.haut * b.y;
        H.parent.worldToLocal(a); H.parent.worldToLocal(v); H.position.add(v.sub(a)); H.updateWorldMatrix(false, true);
        // son ombre sur l'herbe : sous lui, dans son sens, juste au-dessus des taches du match
        appui ??= creerSemelle(); if (appui.parent !== perso.racine) perso.racine.add(appui); appui.visible = true;
        F.getWorldPosition(u); (O.righttoebase ?? F).getWorldPosition(v); perso.racine.worldToLocal(u); perso.racine.worldToLocal(v); appui.position.set(u.x, SOL.herbe, u.z); appui.rotation.y = Math.atan2(v.x - u.x, v.z - u.z); appui.scale.setScalar(TAILLES.rightfoot);
      }
      const s = Math.sin((2 * Math.PI * t) / 4.3), l = Math.sin((2 * Math.PI * t) / 9.1), d = Math.sin((2 * Math.PI * t) / 6.7 + 1);
      // il respire : le buste s'ouvre, les épaules montent, la nuque compense ; le poids va et vient
      plier(O.spine, Z, 0.010 * l); plier(O.spine1, X, -0.014 * s); plier(O.spine2, X, -0.012 * s); plier(O.neck, X, 0.018 * s); plier(O.neck, Z, -0.008 * l);
      plier(O.leftshoulder, Z, 0.014 * s); plier(O.rightshoulder, Z, -0.014 * s); plier(O.rightarm, X, 0.022 * d); plier(O.rightforearm, X, -0.020 * d);
      for (const [n, axe, angle] of MAIN) plier(O[n], { x: X, y: Y, z: Z }[axe], angle);
      // le pied sur le ballon : à la hauteur du ballon, quelle que soit la taille du joueur, et il le fait rouler de deux centimètres
      const A = O.leftupleg, B = O.leftleg, C = O.leftfoot, T = O.lefttoebase; if (!A || !B || !C || !T) return;
      roule = 0.011 * Math.sin((2 * Math.PI * t) / 5.3); plier(C, Y, PIED.lacet); T.getWorldPosition(g).sub(C.getWorldPosition(c)).applyQuaternion(w.copy(qr).invert()).setY(0).normalize(); const [tx, tz] = [g.x, g.z]; plier(C, g.set(-tz, 0, tx), PIED.pointe);
      C.getWorldQuaternion(pied); C.getWorldPosition(c); T.getWorldPosition(g);
      // la semelle, plan incliné, touche le ballon : son centre (`balle`) est à un rayon de ce plan
      const si = Math.sin(PIED.pointe), monte = SUR_L_HERBE + rayon + (rayon + 0.011 + si * (PIED.x * tx + PIED.z * tz)) / Math.cos(PIED.pointe) - perso.racine.worldToLocal(but.copy(g)).y;
      but.set(SOUS_LE_PIED.x, monte, 2 * roule + SOUS_LE_PIED.z).applyQuaternion(qr).add(c);
      deplacer(perso, O); A.getWorldPosition(a); B.getWorldPosition(b); C.getWorldPosition(c);
      const L1 = a.distanceTo(b), L2 = b.distanceTo(c), dir = but.clone().sub(a), D = Math.min(dir.length(), L1 + L2 - 1e-4); dir.normalize();
      const x = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(L1 * L1 - x * x, 0)), p = b.clone().sub(a); p.addScaledVector(dir, -p.dot(dir)).normalize();
      p.applyAxisAngle(dir, GENOU);
      const genou = a.clone().addScaledVector(dir, x).addScaledVector(p, h), fin = a.clone().addScaledVector(dir, D);
      viser(A, B, genou); viser(B, C, fin); C.quaternion.copy(B.getWorldQuaternion(w).invert().multiply(pied)); C.updateWorldMatrix(false, true);
      // le poing sur la cuisse : l'épaule et le coude suivent, la main garde sa direction
      const E = O.leftarm, V = O.leftforearm, M = O.lefthand, J = O.lefthandmiddle2;
      if (E && V && M && J) {
        for (const [axe, angle] of POING.main) plier(M, { x: X, y: Y, z: Z }[axe], angle);
        for (const [n, axe, angle] of DOIGTS) O[n]?.quaternion.premultiply(q.setFromAxisAngle({ x: X, y: Y, z: Z }[axe], angle)); M.updateWorldMatrix(false, true);
        const main = M.getWorldQuaternion(new THREE.Quaternion()), e = E.getWorldPosition(new THREE.Vector3()), f = V.getWorldPosition(new THREE.Vector3()), m = M.getWorldPosition(new THREE.Vector3()), cuisse = genou.clone().sub(A.getWorldPosition(a));
        const haut = Y.clone().applyQuaternion(qr); haut.addScaledVector(cuisse, -haut.dot(cuisse) / cuisse.lengthSq()).normalize();
        const vers = a.clone().addScaledVector(cuisse, POING.long).addScaledVector(haut, L1 * POING.haut).addScaledVector(X.clone().applyQuaternion(qr), L1 * POING.dehors).sub(J.getWorldPosition(b).sub(m)).sub(e);
        const M1 = e.distanceTo(f), M2 = f.distanceTo(m), loin = Math.min(vers.length(), (M1 + M2) * 0.985), pli = f.sub(e); vers.normalize();
        const y = (M1 * M1 - M2 * M2 + loin * loin) / (2 * loin); pli.addScaledVector(vers, -pli.dot(vers)).normalize().applyAxisAngle(vers, POING.coude);
        viser(E, V, e.clone().addScaledVector(vers, y).addScaledVector(pli, Math.sqrt(Math.max(M1 * M1 - y * y, 0)))); viser(V, M, e.clone().addScaledVector(vers, loin));
        M.quaternion.copy(V.getWorldQuaternion(w).invert().multiply(main)); M.updateWorldMatrix(false, true);
      }
    },
    /** La place du ballon sous le pied, dans le repère du joueur, et de combien il a roulé (rad). */
    balle(sortie, rayon) { if (!qui) return 0; qui.os.lefttoebase.getWorldPosition(sortie); qui.racine.worldToLocal(sortie); sortie.set(sortie.x - PIED.x, rayon + SUR_L_HERBE, sortie.z - PIED.z - roule); return roule / rayon; },
    /** L'ombre du pied sur le ballon affiché (son repère : celui du joueur, roulé de très peu). */
    ombrer(balle, rayon) {
      const C = qui?.os.leftfoot, T = qui?.os.lefttoebase; if (!C || !T) return;
      droit.quaternion.copy(balle.quaternion).invert(); if (droit.parent !== balle) balle.add(droit); droit.updateWorldMatrix(true, false); // (31/12) le ballon tourné pour montrer son nom, son ombre reste dessus
      if (!ombre) { const k = [C, T].map((o) => { const p = droit.worldToLocal(o.getWorldPosition(new THREE.Vector3())); return new THREE.Vector2(p.x, p.z); }), l = k[1].clone().sub(k[0]).normalize(); ombre = calotte(rayon, k[0].addScaledVector(l, -0.03), k[1].addScaledVector(l, 0.07)); }
      if (ombre.parent !== droit) droit.add(ombre); ombre.visible = true;
      // (31/12, les juges : « le poing ne pèse pas sur la cuisse ») son ombre sur le tissu, sous les jointures, de l'index au petit doigt. Posée ici, une fois le joueur à sa place : calculée dans `poser`, elle tombait sur l'autre hanche
      const M = qui.os.lefthand, K = mains.get(qui)?.bras.skeleton, i = K ? K.bones.indexOf(M) : -1;
      if (i >= 0) { const [d, f] = APPUI.map((p, k) => (k ? v : u).set(...p).applyMatrix4(K.boneInverses[i]).applyMatrix4(M.matrixWorld)); CONTACT[0].de.value.set(d.x, d.y, d.z, 0.9); CONTACT[0].a.value.set(f.x, f.y, f.z, 0); }
    },
  };
}
