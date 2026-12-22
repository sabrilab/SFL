// Bola, le jeu : « Cinq contre cinq » sur le plateau BOLA (Sabri, 03/11/2026 : « le plateau Bola avec un gameplay de
// 5 contre 5, à fond »). Les Noirs contre les Blancs, quatre joueurs et un gardien de chaque côté, un match minuté.
// Vertical, au pouce, dans le bas de l'écran (pouce.js).
//
// Depuis bola-app#23 (« jeu plus réaliste », 14/11/2026), ce fichier n'est plus que la VUE : le match lui-même est une
// simulation pure à pas fixe (sim/monde.js : corps, contacts, ballon, gestes, gardiens, IA), sans three ni DOM, la même
// que joue le banc node (tools/jeu-banc.ts). Ici : la scène, les personnages, la boucle à accumulateur (sim/boucle.js,
// pas de 1/120 s, rendu interpolé : rien ne dépend des images par seconde), l'animation calée sur la simulation
// (rendu/animateur.js), la caméra, le tableau, les vibrations et le banc d'essai (_test).
//
// Les manettes (bola-app#23, entrees/manettes.js et entrees/commande.js) : lues une fois par image, avant les pas.
// Une manette rangée chez les Noirs ou les Blancs joue cette équipe ; une équipe sans manette est jouée par l'IA, sauf
// les Noirs que joue le pouce (toujours sans manette ; avec des manettes, seulement sur un vrai geste de jeu, et
// rendus à l'IA après 2 s sans geste). Le partage est relu
// à chaque image : une manette débranchée rend son équipe à l'IA au pas suivant, sans pause. Les gardiens restent à
// l'IA. Menu / Options (ou Échap, P au clavier) met le match en pause ; un toucher sur le voile la lève, et elle se lève
// d'elle-même si plus aucune manette d'équipe n'est branchée. Les vibrations suivent les événements de la simulation (frappe, tacle,
// chute, épaule, poteau, but). (bola-app#32, lot C : à la place de l'anneau au sol) au-dessus de la tête du joueur de
// chaque humain, un chevron : blanc bordé de noir pour les Noirs, noir bordé de blanc pour les Blancs, avec le numéro de
// la manette quand deux humains jouent ; la jauge de puissance, une barre fine au-dessus, se remplit pendant qu'on charge
// une passe ou une frappe ; un chevron creux, plus petit, montre le receveur d'une passe.
//
// (bola-app#32, lot C) La page affiche les touches utiles sur un côté (src/app/jouer/panneau-touches.tsx, lu dans
// entrees/touches.js) : etat.panneau dit, pour chaque équipe humaine, l'appareil (manette Xbox ou PlayStation, clavier,
// pouce), la phase (attaque balle au pied, balle libre, défense) et le modificateur tenu (L1, R1, R2, L2) ; Vue / Share
// (surPanneau) et H au clavier (la page) le masquent.
//
// Les règles de Bola (un five en salle) : la balle ne sort jamais, elle rebondit sur les panneaux et les filets ; pas
// de touche, pas de corner, pas de hors-jeu ; après un but, l'équipe qui l'a pris engage au rond central.
//
// La caméra est celle de la télé (Sabri 03/11 : « vision sur le côté, même vue caméra que dans FIFA ») : en hauteur
// dans la tribune, le long du terrain ; les Noirs attaquent vers la droite de l'écran. Elle suit la balle par un
// filtre doux, sans secousse ; une frappe fait reculer le cadre pour tenir la balle et le but visé (et 0,6 s après la
// ligne) ; au téléphone, le panneau proche reste au-dessus de la zone du pouce quand la balle s'en approche.
//
// Le clavier (bola-app#26, lot 3, entrees/clavier.js) est une manette faite de touches, lue par la même commande que
// les manettes, pour les Noirs : il les prend quand c'est lui qui a servi en dernier (avant le pouce), et, dans un
// match lancé avec des manettes, tant qu'une touche de jeu est tenue ou l'a été dans les 2 s. Le tableau des touches
// est dans entrees/touches.js.
//
// (bola-app#26, lot 4) La vue : la caméra de la télé anticipe la balle par des ressorts critiques (rendu/camera.js) ;
// le ralenti du but en trois plans relit un tampon des corps affichés sans jamais faire avancer la simulation
// (rendu/ralenti.js ; deux bandes noires dans la page, un toucher, A / ✕, Entrée, Espace, D ou Échap le passe) ; ombres de
// contact instanciées, herbe qui marque et filet qui bouge (rendu/effets.js) ; matières des joueurs (rendu/materiaux.js) ;
// son synthétisé (rendu/son.js, M coupe le son) ; qualité adaptative en quatre paliers ; police du tableau dans police.js.
//
// Ce que fait chaque geste du pouce (on joue toujours les Noirs) ; il produit la même intention qu'une manette :
//   glisser          courir dans cette direction ; loin du point de départ, sprinter (analogique de 85 à 100 % du rayon).
//                    Balle au pied, tu la conduis par touches : elle n'est plus collée au pied.
//   toucher          avec la balle : la passe (puissance moyenne), vers le partenaire dans la direction où tu cours ;
//                    sans la balle, près du porteur adverse : le tacle debout
//   coup sec vers la droite avec la balle : la frappe, vers le côté du but que montre le geste, aussi forte que le geste est vif
//   coup sec vers le haut ou le bas avec la balle : la roulette, de ce côté ; sans la balle, vers le porteur : le tacle glissé
//   second doigt     (lot 3) le stick droit des gestes techniques, comme à la manette (entrees/geste-stick.js) ;
//                    touché sans bouger : la semelle
// Comme à la manette, tu joues le porteur ; en défense, la main passe au Noir le plus près de la balle. Celui que tu
// joues porte un chevron blanc au-dessus de la tête.
//
// Le décor est le plateau BOLA (plateau.js, celui des vidéos) en qualité « jeu ». Le plateau a son grand axe en x ;
// le jeu, lui, compte en (x = largeur, z = longueur) : tout le match vit dans un groupe tourné d'un quart de tour
// (monde), si bien que le but attaqué par les Noirs (z = -15) est le but ouest du plateau, côté mur BOLA.
//
// (14/12) La réalité augmentée (rendu/ar.js, bouton « Sur la table » de la page) : le même match, les mêmes commandes,
// mais le terrain posé en maquette sur la table et vu par la caméra du téléphone. Seul le rendu change (dessiner) ;
// dans une session WebXR (Android), c'est la session qui cadence la boucle.
//
// Les joueurs : les dix sont le footballeur Mixamo choisi par Sabri (03/11), en tenue noire ou blanche, avec son
// propre visage. Les animations sont celles de la bibliothèque Mixamo de Sabri (.pak, personnage.js). Rien n'est
// enregistré.
import * as THREE from 'three';
import { creerPlateau, DIM } from './plateau.js';
import { creerPersonnage } from './personnage.js';
import { creerPouce } from './pouce.js';
import { creerAnimateur } from './rendu/animateur.js';
import { etatAnim } from './rendu/etat.js';
import { creerMonde, demarrer as demarrerMonde, empreinte } from './sim/monde.js';
import { creerBoucle, avancer, avancerPas, pasSuivant, joueurInterpole, balleInterpolee } from './sim/boucle.js';
import { creerSynchro, sansAction, PAS_PAR_TOUR } from './reseau/synchro.js';
import { PAS, BALLON, JEU, butDe } from './sim/constantes.js';
import { porteur, ciblePasse } from './sim/gestes.js';
import { SCENARIOS } from './sim/scenarios.js';
import { chargerMesuresUrl } from './sim/clips.js';
import { changerHumains } from './sim/monde.js';
import { creerManettes, EFFETS } from './entrees/manettes.js';
import { creerCommande, lireManette, intentionDe, oublier, enAttaque, modificateur, modificateursDe, phaseDe, libreSol } from './entrees/commande.js';
import { creerClavier, creerEtatClavier, etatDepuisTouches } from './entrees/clavier.js';
import { creerTactile, etatTactile, relacher } from './entrees/tactile.js';
import { creerLecteur, oublierLecteur, lireGesteStick } from './entrees/geste-stick.js';
import { creerCameraTele, majCameraTele, poserFoyer, duelPresDuBut } from './rendu/camera.js';
import { creerTampon, enregistrer, lireTampon, creerRalenti, armerRalenti, suivreRalenti, lancerRalenti, simGelee, passerRalenti, avancerRalenti, cameraPlan, viderTampon } from './rendu/ralenti.js';
import { creerOmbres, creerMarques, creerFilet, creerImpacts } from './rendu/effets.js';
import { creerSon, planSons, niveauFoule } from './rendu/son.js';
import { hasard, normaliserApparence, tirerApparence } from './tete-pate.js';
import * as TetePate from './tete-pate.js';
import * as TeteKit from './tete-kit.js';
import { POLICE_SCORE, POLICES } from './police.js';
import { creerAR } from './rendu/ar.js';
import { PLANS, STYLES } from './sim/tactique.js';
import { toileBallonBola } from './rendu/ballon-bola.js';
import { creerFigurants } from './rendu/figurants.js';

const R = BALLON.R;
const PX = DIM.Tl / 2 - R;
const clamp = THREE.MathUtils.clamp;
const vibrer = (m) => { try { if (document.visibilityState === 'visible') navigator.vibrate?.(m); } catch {} };

/**
 * (15/12) Le ballon BOLA, celui du site : douze panneaux en pétale, le logo sur une face, le symbole au dos
 * (rendu/ballon-bola.js). Le ballon est un groupe (position et rotation de la simulation) ; dedans, deux étages servent
 * à l'étirer le long de sa course sur les frappes (etirerBalle) sans toucher à sa rotation.
 */
function creerBallon(fin = true, logos = null) {
  const c = toileBallonBola(fin ? 1024 : 512, logos);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const peau = new THREE.Mesh(new THREE.SphereGeometry(R, fin ? 40 : 28, fin ? 28 : 18), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0 }));
  const etire = new THREE.Group(), balle = new THREE.Group();
  etire.add(peau); balle.add(etire);
  balle.userData.etire = etire; balle.userData.peau = peau; balle.userData.k = 0;
  return balle;
}
/**
 * (22/12, Sabri : « sur téléphone, le ballon est trop petit ») La taille affichée du ballon, en fois sa vraie taille : mesuré
 * sur sa vidéo de FC Mobile, le ballon y fait 17 % de la hauteur d'un joueur ; le nôtre, 12 %, soit 6 pixels sur un
 * téléphone. L'affichage seul change : la physique, les contacts et le jeu en ligne gardent le vrai ballon (11 cm), et les
 * pieds visent la surface du ballon affiché (rendu/etat.js, rayon et dy).
 */
export const tailleBallon = (cw, ch) => (Math.min(cw, ch) <= 500 ? 1.38 : 1.2);
const qAxe = new THREE.Quaternion(), qInv = new THREE.Quaternion(), axeZ = new THREE.Vector3(0, 0, 1), dirB = new THREE.Vector3();
/**
 * L'étirement du ballon le long de sa course, sur les frappes seulement (au-delà de 13 m/s, 20 % au plus, le volume
 * gardé) : l'œil suit mieux une balle rapide. (vx, vy, vz) dans le repère du ballon (celui du jeu) ; 0 le remet rond.
 */
function etirerBalle(balle, vx, vy, vz) {
  const s = Math.hypot(vx, vy, vz), k = s > 13 ? Math.min(0.2, (s - 13) * 0.016) : 0;
  const E = balle.userData.etire, P = balle.userData.peau;
  if (k < 0.004) {
    if (balle.userData.k) { E.quaternion.identity(); E.scale.set(1, 1, 1); P.quaternion.identity(); balle.userData.k = 0; }
    return;
  }
  // monde = R_axe · S · R_axe⁻¹ · R_rotation : l'étage « etire » défait la rotation, s'aligne et s'étire ; la peau la refait
  dirB.set(vx / s, vy / s, vz / s); qAxe.setFromUnitVectors(axeZ, dirB);
  qInv.copy(balle.quaternion).invert();
  E.quaternion.copy(qInv).multiply(qAxe);
  E.scale.set(1 - k * 0.42, 1 - k * 0.42, 1 + k);
  P.quaternion.copy(qAxe).invert().multiply(balle.quaternion);
  balle.userData.k = k;
}


const specsApparences = (donnees, sans, r) => Array.from({ length: 10 }, (_, k) => (sans ? null : donnees?.[k] ? normaliserApparence(donnees[k]) : tirerApparence(r)));
// (15/12) des profils de remplacement, tant que l'app ne donne pas ceux des joueurs : un nom d'utilisateur, un niveau,
// un grade (les mêmes pour une même graine)
const NOMS_TIRES = ['nox_10', 'lefennec', 'petitpont', 'lucarne90', 'el_cinq', 'samba59', 'ryu7', 'zinou', 'la_foudre', 'maestro5', 'tikitaka', 'le_mur', 'coup2tete', 'rabona', 'vista_', 'sombrero8'];
const GRADES_TIRES = ['Bronze', 'Argent', 'Or', 'Platine', 'Élite'];
export function profilTire(n) {
  let x = (Math.imul(n | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  const u = () => { x = (Math.imul(x ^ (x >>> 15), 2246822519) + 0x6d2b79f5) >>> 0; return x / 4294967296; };
  const nom = NOMS_TIRES[Math.floor(u() * NOMS_TIRES.length)], niveau = 3 + Math.floor(u() * 45);
  return { nom, niveau, grade: GRADES_TIRES[Math.min(4, Math.floor(niveau / 10))], note: 49 + niveau };
}

// (17/12) les postes de l'app (les cartes BolaCard) pour les rôles du jeu : gardien, défenseur central, latéral, relayeur,
// attaquant ; et l'accent des six stats (VIT TIR PAS DRI DEF PHY ; pour un gardien, les six cases de gardien)
const POSTES_CARTE = { G: 'G', D: 'DC', L: 'DG', R: 'MC', A: 'AT' };
const ACCENTS = { G: [0, -4, 2, -6, 6, 4], D: [-2, -8, 0, -4, 9, 6], L: [6, -4, 2, 2, 3, 0], R: [0, 2, 8, 4, 0, -2], A: [4, 9, -1, 5, -9, 0] };
/**
 * (17/12) Les dix fiches des cartes du match (Noirs G D L R A, puis Blancs) : { nom (le nom d'utilisateur), niveau, grade,
 * note, poste (celui de l'app), numero, stats { VIT … PHY } }. L'attaquant de chaque camp porte le profil de son camp ;
 * les autres sont tirés de la graine (des noms tous différents). La note est la moyenne des six stats, comme dans l'app.
 */
export function profilsJoueurs(graine, profils, roles, numeros) {
  const pris = new Set(profils.map((p) => p.nom)), out = [];
  for (let k = 0; k < 10; k++) {
    const e = k < 5 ? 0 : 1, role = roles[k % 5];
    let P = role === 'A' ? profils[e] : null;
    for (let n = 0; !P; n++) { const q = profilTire(graine * 37 + k * 11 + n * 101 + 5); if (!pris.has(q.nom) || n > 40) { P = q; pris.add(q.nom); } }
    let x = (Math.imul((graine | 0) + k * 977, 2654435761) ^ 0x85ebca6b) >>> 0;
    const u = () => { x = (Math.imul(x ^ (x >>> 13), 3266489909) + 0x27d4eb2f) >>> 0; return x / 4294967296; };
    const note = Math.max(50, Math.min(97, Math.round(P.note)));
    const brut = ACCENTS[role].map((a) => note + a + Math.round((u() - 0.5) * 8));
    // (la moyenne des six, arrondie au-dessus, retombe sur la note : comme overall() de l'app)
    const ecart = note * 6 - brut.reduce((s, v) => s + v, 0);
    brut[5] += ecart;
    const [VIT, TIR, PAS, DRI, DEF, PHY] = brut.map((v) => Math.max(30, Math.min(99, v)));
    out.push({ ...P, note, e, role, poste: POSTES_CARTE[role], numero: numeros[role], stats: { VIT, TIR, PAS, DRI, DEF, PHY } });
  }
  return out;
}

/**
 * Lance le jeu dans conteneur. Renvoie { demarrer(), detruire(), _test }.
 * @param {HTMLElement} conteneur
 * @param {{ terrain?: 'salle' | 'hippodrome', apparences?: any[] | null, photo?: string | null, surEtat?: (etat: any) => void, reduit?: boolean, duree?: number, surProgres?: (p: number) => void, surSalon?: () => void, surDemarrer?: () => void, surTouches?: (marque: string) => void, surPanneau?: () => void }} [options]
 *   photo : ta photo du studio ; surEtat : le tableau (HUD) ; reduit : « Réduire les animations » ; duree : en secondes ;
 *   surSalon : une manette demande l'écran Manettes (A / ✕ ou Menu avant le match) ; surDemarrer : Menu / Options
 *   dans l'écran Manettes ; surPanneau : Vue / Share en match (bola-app#32, lot C : masquer ou montrer le panneau des touches).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function creerMatch(conteneur, { profils: profilsDonnes = null, apparences = null, photo = null, surEtat = () => {}, reduit = false, duree = 150, surProgres = () => {}, surSalon = () => {}, surDemarrer = () => {}, surTouches = () => {}, surPanneau = () => {}, terrain = 'salle', mission = null } = {}) {
  // (15/12, Sabri : « tu le fais à l'hippodrome de Marcq […] le terrain city ») deux décors : le plateau BOLA (salle) et le
  // city de l'hippodrome de Marcq (plateau-hippodrome.js : le même terrain, des barrières basses, la balle sort par-dessus)
  const hippodrome = terrain === 'hippodrome';
  // (22/12, le mode histoire) mission : { ville, lat, lon (le décor : la vraie ville autour du terrain), tenues, force
  // (l'équipe d'en face), feminine, camps (les noms des deux équipes) } ; sans mission, le match de toujours
  const { tenues = ['noirs', 'blancs'], force = 1, feminine = false, camps = ['NOIRS', 'BLANCS'] } = mission ?? {};
  if (mission) await import('./aventure/tenues.js');
  // l'arrivée au city (l'intro) : du parking au terrain, puis le coup d'envoi
  const DUREE_ARRIVEE = 7.5;
  // (17/12, Sabri : « au début, un truc un peu comme ils font à la télé ») au plateau, l'habillage de la diffusion
  // (compositions en cartes de l'app, le duel, le coup d'envoi : page.tsx, ./diffusion.tsx) : l'intro dure 6,6 s
  const DUREE_HABILLAGE = 6.6;
  const dureeIntro = () => (hippodrome ? DUREE_ARRIVEE : DUREE_HABILLAGE);
  // (14/12, Sabri : « un très beau réalisme quand la machine le permet, sans rogner sur l'optimisation ») trois réglages :
  // le téléphone (jeuTel), l'ordinateur (jeuPlein), et l'ordinateur puissant (jeuUltra : souris, 8 cœurs au moins, grand
  // écran), en définition pleine (× 2 au plus). La définition adaptative reste là si les images ralentissent.
  // ?qualite=tel | plein | ultra force un réglage (pour comparer).
  // (14/12 nuit, Sabri : « une optimisation drastique […] tu t'optimises par rapport à sa config […] et on peut aussi
  // régler ») quatre modes, gardés sur l'appareil (localStorage bola27.qualite) : auto (le réglage suit la machine et la
  // fluidité mesurée, et se souvient d'un match à l'autre de ce que la machine a tenu), leger (le plateau du téléphone
  // sans sièges ni gazon épais, définition réduite), normal, eleve (tout, sans adaptation).
  const voulue = new URLSearchParams(location.search).get('qualite');
  const lireMem = (c) => { try { return localStorage.getItem(c); } catch { return null; } };
  const ecrireMem = (c, v) => { try { localStorage.setItem(c, v); } catch { /* navigation privée */ } };
  const MODES = ['auto', 'leger', 'normal', 'eleve'];
  let mode = voulue === 'leger' ? 'leger' : voulue ? 'eleve' : MODES.includes(lireMem('bola27.qualite')) ? lireMem('bola27.qualite') : 'auto';
  // ce que la machine a tenu au dernier match en mode auto : { niveau, echelle }
  let tenu = null; try { tenu = JSON.parse(lireMem('bola27.qualite.tenu') || 'null'); } catch { tenu = null; }
  const [cw0, ch0] = [conteneur.clientWidth || 1, conteneur.clientHeight || 1];
  const souris = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches && !matchMedia('(pointer: coarse)').matches;
  const petit = Math.min(cw0, ch0) < 600, coeurs = navigator.hardwareConcurrency || 4, memoire = navigator.deviceMemory || 4;
  const faible = coeurs <= 2 || memoire <= 2 || (tenu && tenu.niveau >= 4);
  const puissant = souris && Math.min(cw0, ch0) >= 700 && coeurs >= 8 && !(tenu && (tenu.niveau > 0 || tenu.echelle < 1));
  const qualite = voulue === 'tel' ? 'jeuTel' : voulue === 'plein' ? 'jeuPlein' : voulue === 'ultra' ? 'jeuUltra'
    : mode === 'leger' ? 'jeu'
    : mode === 'eleve' ? (petit ? 'jeuTel' : coeurs >= 8 ? 'jeuUltra' : 'jeuPlein')
    : mode === 'normal' ? (petit ? 'jeuTel' : 'jeuPlein')
    : faible ? 'jeu' : petit ? 'jeuTel' : puissant ? 'jeuUltra' : 'jeuPlein';
  const pr = Math.min(window.devicePixelRatio || 1, qualite === 'jeuUltra' || (mode === 'eleve' && petit) ? 2 : qualite === 'jeu' ? 1 : 1.5);
  let echelle = 1; // la définition adaptative
  let sauter = false; // (cran 5 de la qualité adaptative) cette image n'est pas dessinée
  const dims = () => {
    const w = conteneur.clientWidth || 1, h = conteneur.clientHeight || 1;
    return [w, h, Math.max(1, Math.round(w * pr * echelle)), Math.max(1, Math.round(h * pr * echelle))];
  };
  let [cw, ch, W, H] = dims();
  // (14/12) en réalité augmentée (8th Wall dans Safari, l'app iPhone ARKit), la caméra est derrière la page : un rendu
  // qui sait être transparent (hors réalité augmentée, le fond de la scène le couvre)
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  Object.assign(renderer.domElement.style, { display: 'block', position: 'absolute', inset: '0', width: '100%', height: '100%', touchAction: 'none' });
  conteneur.appendChild(renderer.domElement);

  // les mesures des clips (sim/clips.js, mesures.pak) : avant le monde et les animateurs, en même temps que le plateau
  const mesures = chargerMesuresUrl();
  const pl = hippodrome
    ? await (await import('./plateau-hippodrome.js')).creerHippodrome(renderer, { qualite, base: '/jeu/plateau/', largeur: W, hauteur: H })
    : await creerPlateau(renderer, { qualite, base: '/jeu/plateau/', largeur: W, hauteur: H });
  await mesures;
  const decor = mission?.ville && hippodrome ? await (await import('./aventure/decor-match.js')).poserVille(pl, mission, { fin: qualite === 'jeuPlein' || qualite === 'jeuUltra' }) : null;
  if (decor) pl.arrivee = decor.arrivee;
  surProgres(0.4);
  if (pl.lyres && reduit) pl.lyres.visible = false;
  // le halo seulement sur les vraies sources (projecteurs, LED) : pas sur un col blanc ou le ballon sous les projecteurs
  // (lot 4) un halo discret, serré, sur les projecteurs et les LED seulement
  if (pl.bloom) { pl.bloom.threshold = 2.4; pl.bloom.strength = 0.32; pl.bloom.radius = 0.32; }
  // (14/12, Sabri : « une meilleure colorimétrie avec de meilleurs contrastes, plus réaliste ») l'étalonnage du jeu, dans
  // le passage qui existait déjà (aucun coût de plus) : des noirs plus profonds, une courbe en S douce, un vert plus
  // franc, un peu plus de vignette ; l'exposition un rien plus basse garde les maillots blancs sous le blanc pur
  if (pl.etalon?.uniforms?.uContraste) {
    const u = pl.etalon.uniforms;
    u.uContraste.value = 1.04; u.uPied.value = 0.01; u.uSat.value = 1.05; u.uCourbe.value = 0.45; u.uVignette.value = 0.16; u.uChaud.value = 0.3;
  }
  renderer.toneMappingExposure *= 0.97;
  const expoBase = renderer.toneMappingExposure;
  const camera = pl.camera;
  // le grillage du côté de la caméra (le côté nord du plateau) masquerait le bas du terrain : on n'en garde que les
  // panneaux LED, comme la caméra de la télé qui filme par-dessus
  const coteCamera = pl.emplacements.panneauxN?.ancre?.parent;
  if (coteCamera) for (const o of coteCamera.children) if (o.position.y > DIM.panneau) o.visible = false;
  const monde = new THREE.Group();
  monde.rotation.y = Math.PI / 2; // jeu (x, z) → plateau (z, -x)
  // (15/12, à deux en ligne) l'invité joue les Blancs et les voit attaquer vers la droite de SON écran, comme l'hôte ses
  // Noirs : le match est tourné d'un demi-tour de plus dans le décor (miroir), et la caméra de la télé, elle, reste dans
  // la même tribune (elle est calculée dans le repère « vu », celui du jeu retourné, puis posée par versMonde)
  pl.scene.add(monde);
  const versMonde = (v, out) => out.set(v.z, v.y, -v.x);
  let miroir = false;
  /** un point du jeu (pas du repère « vu ») vers le plateau : avec le miroir, le demi-tour de plus */
  const versMondeJeu = (v, out) => (miroir ? out.set(-v.z, v.y, v.x) : out.set(v.z, v.y, -v.x));
  const poserMiroir = (v) => { miroir = !!v; monde.rotation.y = Math.PI / 2 + (miroir ? Math.PI : 0); };

  // le tableau d'affichage sur les quatre faces du cube suspendu
  const ecran = document.createElement('canvas'); ecran.width = 1024; ecran.height = 576;
  // la police du tableau du cube : celle du score de la page (police.js, POLICE_SCORE ; décision 1 de bola-app#25)
  let policeEcran = 'system-ui, sans-serif', graisseEcran = '';
  const PE = POLICES[POLICE_SCORE];
  try {
    if (PE.fichier) { const f = new FontFace(PE.famille, `url(${PE.fichier})`); await f.load(); document.fonts.add(f); policeEcran = `${PE.famille}, system-ui, sans-serif`; }
    else { const v = getComputedStyle(document.body).getPropertyValue(PE.variable).trim(); if (v) policeEcran = `${v}, system-ui, sans-serif`; graisseEcran = `${PE.graisse} `; await document.fonts.load(`${graisseEcran}64px ${policeEcran}`).catch(() => {}); }
  } catch {}
  // (correctifs #32, D11 du contrôle du code) le numéro de manette au-dessus du chevron, en Inter, la police de l'app
  // (--font-inter : next/font ne la nomme pas « Inter », le numéro tombait sur la police du système) ; chargée avant d'être
  // peinte ; la graisse reste celle du lot C (800)
  let policeNumero = 'system-ui, sans-serif';
  try {
    const v = getComputedStyle(document.body).getPropertyValue(POLICES.inter.variable).trim();
    if (v) { policeNumero = `${v}, system-ui, sans-serif`; await document.fonts.load(`800 46px ${policeNumero}`).catch(() => {}); }
  } catch {}
  const facesCube = ['ecranN', 'ecranS', 'ecranE', 'ecranO'].map((k) => pl.emplacements[k]).filter(Boolean);
  for (const e of facesCube) e.poser(ecran);
  let ecranTexte = '';
  function peindreEcran(texte, noirs, blancs, horloge) {
    if (texte === ecranTexte) return;
    ecranTexte = texte;
    const g = ecran.getContext('2d');
    g.fillStyle = '#050505'; g.fillRect(0, 0, 1024, 576);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#f2f2f2';
    g.font = `${graisseEcran}260px ${policeEcran}`;
    g.fillText(`${noirs}`, 300, 290); g.fillText(`${blancs}`, 724, 290);
    g.fillRect(482, 282, 60, 16);
    g.font = `${graisseEcran}64px ${policeEcran}`;
    g.fillStyle = '#9a9a9a';
    g.fillText(camps[0], 300, 96, 400); g.fillText(camps[1], 724, 96, 400);
    g.fillStyle = '#f2f2f2';
    g.fillText(horloge, 512, 492);
    for (const e of facesCube) if (e.texture) e.texture.needsUpdate = true;
  }


  // ── les joueurs (l'état de jeu est dans la simulation ; ici, leur corps à l'écran) ──
  const ROLES = ['G', 'D', 'L', 'R', 'A'];
  // (17/12) les numéros au dos du maillot de la ligue (maillot.js) : gardien 1, défenseur 4, côtés 7 et 10, attaquant 9
  const NUMEROS = { G: 1, D: 4, L: 7, R: 10, A: 9 };
  // (14/12, Sabri : « des joueurs différents […] générés aléatoirement », puis une API choisira selon la photo du joueur)
  // l'apparence de chaque joueur (tete-pate.js) : celles données à creerMatch (dix, dans l'ordre Noirs G D L R A puis
  // Blancs), sinon tirées au hasard à chaque match ; ?tetes=0 garde le footballeur d'origine
  const sansTetes = new URLSearchParams(location.search).get('tetes') === '0';
  const tirage = hasard((Math.random() * 2 ** 32) >>> 0);
  const apparencesMatch = specsApparences(apparences, sansTetes, tirage);
  if (feminine) { const { auFeminin } = await import('./aventure/tenues.js'); apparencesMatch.forEach((a, k) => { if (a && !apparences?.[k]) auFeminin(a, k); }); }
  const specs = [];
  for (const e of [0, 1]) for (const role of ROLES) specs.push({ e, role });
  let charges = 0;
  const vus = await Promise.all(specs.map(async ({ e, role }) => {
    // tous les joueurs sont le footballeur de Sabri, en tenue de leur camp ; sa propre tête, pas la grosse tête photo
    // (les têtes 3D des joueurs viendront après, avec leur accord)
    const perso = await creerPersonnage({
      modele: 'footballeur', tenue: tenues[e], tete: null, peau: null, numero: NUMEROS[role],
      apparence: apparencesMatch[e * ROLES.length + ROLES.indexOf(role)], teteFine: qualite !== 'jeuTel' && qualite !== 'jeu',
      // (bola-app#26 : player2, keeper2, celeb2, les clips de tools/jeu-anims.mjs)
      // (bola-app#32, lot A2 : le gardien prend aussi les cycles de course du joueur, pour marcher et courir quand il sort
      // ou revient sur sa ligne ; le paquet est déjà chargé pour les joueurs de champ ; player3 : le saut par-dessus un tacle ;
      // player4 : la marche, le trot, les attentes)
      packs: role === 'G' ? ['keeper', 'keeper2', 'player', 'celeb', 'celeb2'] : ['player', 'player2', 'player3', 'player4', 'celeb', 'celeb2'],
    });
    // (le city de l'hippodrome : les joueurs projettent leur ombre au soleil, plateau.ombresJoueurs)
    perso.racine.traverse((o) => { o.castShadow = !!pl.ombresJoueurs && !!o.isMesh; });
    surProgres(0.4 + (++charges / specs.length) * 0.55);
    monde.add(perso.racine);
    const anim = creerAnimateur(perso, { gardien: role === 'G', reduit, versMonde3: (v, out) => versMondeDir(v, out) });
    return { e, role, perso, anim, interp: { x: 0, z: 0, cap: 0 }, prec: { x: 0, z: 0 }, cache: {} };
  }));
  // (15/12) au city de l'hippodrome : des groupes de spectateurs autour et l'arbitre en jaune (rendu/figurants.js)
  const figurants = hippodrome ? await creerFigurants({ scene: pl.scene, qualite, reduit }).catch(() => null) : null;
  if (figurants) figurants.groupe.traverse((o) => { if (o.isMesh) o.castShadow = !!pl.ombresJoueurs; });
  const vFigurants = new THREE.Vector3();
  // les ombres du décor, une fois pour toutes, avant que les joueurs ne bougent
  pl.majOmbres();

  const balle = creerBallon(qualite !== 'jeu', pl.logos);
  // (15/12, Sabri : « au-dessus de la pelouse, pas croppé ») le ballon repose sur la pointe des fibres du gazon, pas
  // sur le sol qu'elles recouvrent : sans cela, ses trois centimètres du bas disparaissent dans l'herbe
  const LEVE = pl.scene.getObjectByName('gazon_fibres') ? 0.03 : 0;
  monde.add(balle);
  let kBalle = 1; // la taille affichée du ballon (taille(), tailleBallon)
  const bVue = { x: 0, y: R, z: 0 }; // le centre du ballon affiché (repère du jeu)
  // (lot 4) les ombres de contact (un seul maillage instancié), l'herbe qui marque, le filet qui bouge, le son
  const ombres = creerOmbres(monde, vus.length);
  const marques = creerMarques(monde);
  // (bola-app#32, lot C) le vrai filet des buts (rendu/effets.js) : construit sur le cadre, une toile que la balle pousse
  const filet = creerFilet(monde, pl.scene);
  const impacts = creerImpacts(monde);
  const son = creerSon({ reduit });
  const sons = [];
  // (leurs programmes liés au chargement, pas à la première image du match)
  try { await renderer.compileAsync(pl.scene, camera); } catch { /* le premier rendu compilera */ }

  // (14/12) la réalité augmentée (rendu/ar.js) : le même match en maquette sur la table, vu par la caméra du téléphone.
  // Dans une session WebXR, c'est la session qui donne les images : la boucle passe par renderer.setAnimationLoop.
  let enXR = false, detruit = false;
  const ar = creerAR({
    renderer, plateau: pl, conteneur,
    surXR(on) {
      enXR = on;
      if (on) { cancelAnimationFrame(raf); renderer.setAnimationLoop((t, frame) => { ar.image(frame); boucle(t); }); }
      else { renderer.setAnimationLoop(null); if (!detruit) { cancelAnimationFrame(raf); raf = requestAnimationFrame(boucle); taille(); } }
    },
  });
  const dessiner = (t) => (ar.actif ? ar.rendre(t) : pl.rendre(t));

  // ── (17/12) les portraits des cartes : chaque joueur pris en photo dans le match, de face, à hauteur de visage ──
  // (Sabri : « quand les cartes arrivent, il faut que ce soit exactement celles de l'application ») la carte de l'app
  // veut un portrait carré, les yeux à 0,382 de sa hauteur : on le prend dans la scène même (le stade derrière, les
  // autres joueurs cachés le temps de la photo), une seule fois par match, dans l'écran puis recopié dans une toile.
  // Rien n'est alloué ensuite ; le direct repeint l'écran à l'image suivante.
  const portraits = (() => {
    const cache = new Array(10).fill(null);
    const pt = new THREE.Vector3(), av = new THREE.Vector3();
    let toile = null, faits = false;
    function capturer() {
      if (faits || ar.actif || !vus.length) return;
      faits = true;
      // (la photo passe par le rendu du match lui-même, post-production comprise : la caméra du jeu est posée devant le
      // joueur le temps d'une image, puis rendue ; le carré du milieu de l'écran est recopié)
      const dom = renderer.domElement, D = Math.min(dom.width, dom.height);
      toile ??= document.createElement('canvas');
      toile.width = 300; toile.height = 300;
      const ctx = toile.getContext('2d');
      const vis = vus.map((v) => v.perso.racine.visible), balleVue = balle.visible;
      const reps = [...objetsReperes, ...fleches].map((o) => o.visible);
      const pos0 = camera.position.clone(), q0 = camera.quaternion.clone(), fov0 = camera.fov;
      let trainees0 = null;
      try {
        for (const o of [...objetsReperes, ...fleches]) o.visible = false;
        balle.visible = false;
        // (les traînées de mouvement mêleraient deux portraits)
        if (pl.trainees) { trainees0 = pl.trainees.enabled; pl.trainees.enabled = false; }
        // le champ vertical tel que le carré du milieu ait 26° de côté, quel que soit le sens de l'écran
        const carre = Math.min(1, camera.aspect);
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(13)) / carre));
        camera.updateProjectionMatrix();
        for (let k = 0; k < vus.length; k++) {
          if (!vis[k]) continue;
          for (let i = 0; i < vus.length; i++) vus[i].perso.racine.visible = i === k;
          const R = vus[k].perso.racine, os = vus[k].perso.os, tete = os?.head ?? os?.neck;
          R.updateMatrixWorld(true);
          if (tete) tete.getWorldPosition(pt); else { R.getWorldPosition(pt); pt.y += 1.65; }
          R.getWorldDirection(av); av.y = 0; av.normalize();
          // (le cadre : la tête et le haut des épaules ; les yeux un peu au-dessus du milieu, comme la photo de l'app)
          camera.position.set(pt.x + av.x * 1.25 + av.z * 0.16, pt.y + 0.05, pt.z + av.z * 1.25 - av.x * 0.16);
          camera.lookAt(pt.x, pt.y - 0.02, pt.z);
          camera.updateMatrixWorld();
          pl.rendre(performance.now() / 1000);
          ctx.drawImage(dom, (dom.width - D) / 2, (dom.height - D) / 2, D, D, 0, 0, 300, 300);
          cache[k] = toile.toDataURL('image/jpeg', 0.86);
        }
      } catch {
        /* une photo ratée : la carte garde son initiale en filigrane */
      } finally {
        vus.forEach((v, i) => { v.perso.racine.visible = vis[i]; });
        [...objetsReperes, ...fleches].forEach((o, i) => { o.visible = reps[i]; });
        balle.visible = balleVue;
        camera.position.copy(pos0); camera.quaternion.copy(q0); camera.fov = fov0; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        if (pl.trainees && trainees0 != null) pl.trainees.enabled = trainees0;
      }
    }
    return {
      /** le portrait du joueur j (une data URL), pris au premier appel quand le match est sur le terrain */
      prendre(j) { if (!faits && m().phase !== 'attente') capturer(); return cache[j] ?? null; },
      oublier() { faits = false; cache.fill(null); },
    };
  })();

  // ── (bola-app#32, lot C) les repères, une seule famille, noir et blanc (Sabri, 18/11 21:09 : « un curseur au-dessus
  // de la tête […] plus joli » à la place du rond au sol) : un chevron au-dessus de la tête du joueur tenu ; un plus
  // petit, creux, au-dessus du receveur d'une passe ; la jauge de la charge, une barre fine au-dessus du chevron ; le
  // numéro de la manette à côté quand deux humains jouent ; et, au sol, la flèche de la charge dessinée de même (pointe
  // en chevron, bord contrasté). Noirs : blanc bordé de noir ; Blancs : noir bordé de blanc. Les repères au-dessus des
  // têtes sont des sprites sans perspective (taille constante à l'écran, en px, quel que soit le cadre) et sans test de
  // profondeur (un joueur devant ne les cache pas).
  const TEINTES = [{ plein: '#ffffff', bord: '#000000', fond: 0x000000 }, { plein: '#0b0b0b', bord: '#ffffff', fond: 0xffffff }];
  const toileRepere = (w, h, dessin) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; dessin(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  // le chevron : une pointe de flèche vers le bas (encoche en haut), 64 × 64 ; creux : le bord seul
  const dessinChevron = (T, creux) => (g) => {
    g.lineJoin = 'round'; g.lineCap = 'round';
    // (un bord épais, plein : le chevron blanc se lit aussi sur les panneaux LED blancs, le noir sur le gazon sombre)
    g.beginPath(); g.moveTo(10, 12); g.lineTo(32, 22); g.lineTo(54, 12); g.lineTo(32, 53); g.closePath();
    g.lineWidth = creux ? 13 : 12; g.strokeStyle = T.bord; g.stroke();
    if (creux) { g.lineWidth = 5; g.strokeStyle = T.plein; g.stroke(); } else { g.fillStyle = T.plein; g.fill(); }
  };
  const blanc = toileRepere(8, 8, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8); });
  const matSprite = (map, opts = {}) => new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, sizeAttenuation: false, ...opts });
  const sprite = (mat) => { const o = new THREE.Sprite(mat); o.renderOrder = 20; o.visible = false; o.frustumCulled = false; monde.add(o); return o; };
  const numeros = new Map();
  const texNumero = (e, n) => {
    const k = `${e}:${n}`;
    if (!numeros.has(k)) numeros.set(k, toileRepere(48, 64, (g) => {
      g.font = `800 46px ${policeNumero}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = TEINTES[e].bord; g.strokeText(String(n), 24, 34); g.fillStyle = TEINTES[e].plein; g.fillText(String(n), 24, 34);
    }));
    return numeros.get(k);
  };
  const reperes = [0, 1].map((e) => {
    const T = TEINTES[e];
    const chevron = sprite(matSprite(toileRepere(64, 64, dessinChevron(T, false))));
    chevron.center.set(0.5, 0);
    const receveur = sprite(matSprite(toileRepere(64, 64, dessinChevron(T, true))));
    receveur.center.set(0.5, 0);
    const numero = sprite(matSprite(null));
    const piste = sprite(matSprite(blanc, { color: T.fond, opacity: 0.75 }));
    const rempli = sprite(matSprite(blanc, { color: e === 0 ? 0xffffff : 0x0b0b0b }));
    // (17/12, « un deuxième curseur, jaune : on voit le renfort arriver ») le coéquipier qui vient presser sur le bouton Renfort
    const renfort = sprite(matSprite(toileRepere(64, 64, dessinChevron({ plein: '#ffd21f', bord: '#000000' }, false))));
    renfort.center.set(0.5, 0);
    return { chevron, receveur, renfort, numero, piste, rempli, n: 0, hauteur: 1.75 };
  });
  const objetsReperes = reperes.flatMap((r) => [r.chevron, r.receveur, r.renfort, r.numero, r.piste, r.rempli]);
  // les tailles à l'écran (px CSS) : chevron, receveur, jauge (le plein ; sa piste le borde d'1 px), numéro
  const TAILLES = { chevron: 26, receveur: 17, jaugeL: 30, jaugeH: 5, numero: 16 };
  const teteY = (k) => { const os = vus[k].perso.os; const o = os.head ?? os.neck; return o ? w.setFromMatrixPosition(o.matrixWorld).y : 1.75; };

  // (bola-app#32, lot A ; lot C : dessinée comme les repères) la flèche discrète au sol pendant une charge : depuis le
  // pied, vers où part la balle (la simulation publie le point visé, j.vise), plus longue avec la puissance ; une pointe
  // en chevron, le plein et son bord contrasté (blanc bordé de noir pour les Noirs, noir bordé de blanc pour les Blancs)
  const formeFleche = (b) => {
    const w0 = 0.032 + b, hw = 0.13 + b * 1.4, hl = 0.2 + b * 1.2, f = new THREE.Shape();
    f.moveTo(-w0, -b); f.lineTo(w0, -b); f.lineTo(w0, 1 - hl * 0.62); f.lineTo(hw, 1 - hl); f.lineTo(0, 1 + b * 1.3); f.lineTo(-hw, 1 - hl); f.lineTo(-w0, 1 - hl * 0.62); f.closePath();
    return new THREE.ShapeGeometry(f).rotateX(Math.PI / 2);
  };
  const fleches = [0, 1].map((e) => {
    const g = new THREE.Group();
    const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const bord = new THREE.Mesh(formeFleche(0.022), mat(e === 0 ? 0x000000 : 0xffffff, e === 0 ? 0.55 : 0.85));
    const plein = new THREE.Mesh(formeFleche(0), mat(e === 0 ? 0xffffff : 0x0b0b0b, 0.92));
    bord.renderOrder = 3; plein.renderOrder = 4; plein.position.y = 0.002;
    g.add(bord, plein); g.visible = false; monde.add(g);
    return g;
  });
  // (17/12, Sabri : « quand la balle est en l'air, c'est un peu hasardeux ») le point de chute d'une balle en l'air : un
  // anneau blanc au sol, seulement en jeu et pour un humain (jamais dans les cinématiques)
  const chute = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.38, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide }));
  chute.name = "repere_chute"; chute.rotation.x = -Math.PI / 2; chute.renderOrder = 3; chute.visible = false; monde.add(chute);
  const pouce = creerPouce(renderer.domElement);
  // l'écran vu de la tribune : la droite de l'écran = vers le but attaqué par les Noirs (-z), le haut = vers -x
  const ecranVersJeu = (sx, sy) => (miroir ? { x: sy, z: sx } : { x: -sy, z: -sx });
  const jeuVersEcran = (gx, gz) => (miroir ? { sx: gz, sy: gx } : { sx: -gz, sy: -gx });
  const manettes = creerManettes({ versJeu: ecranVersJeu });
  // le clavier : une manette de touches, pour les Noirs ; le second doigt du pouce : le stick droit
  const clavier = creerClavier();
  const cmdClavier = creerCommande(), etatClavier = creerEtatClavier();
  const lecteurPouce = creerLecteur();
  // (14/12) les commandes tactiles en paysage (entrees/tactile.js) : une manette de boutons à l'écran, pour les Noirs ;
  // la page les monte (tactile.actif) et elles remplacent alors le pouce
  const tactile = creerTactile(), cmdTactile = creerCommande();
  manettes.surSalon = () => surSalon();
  manettes.surDemarrer = () => surDemarrer();
  manettes.surTouches = (marque) => surTouches(marque);
  manettes.surPanneau = () => surPanneau();
  let pause = false, pauseManette = false;
  const poserPause = (v, parManette = false, distant = false) => { if (v === pause) return; if (v && !(m().phase === 'jeu' || m().phase === 'engagement')) return; pause = v; pauseManette = v && parManette; etat.pause = pause; signaler(); if (ligne && !distant) ligne.envoyer({ t: 'pause', v }); };
  manettes.surPause = () => poserPause(!pause, true);
  // au clavier : Échap ou P met en pause et reprend (sans manette, rien d'autre ne le pourrait)
  const clavierPause = (e) => { if (e.repeat) return; if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') poserPause(!pause); };
  addEventListener('keydown', clavierPause);
  let avecManettes = false; // le match a commencé avec au moins une manette dans une équipe

  // ── la simulation ──
  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  let graine = Number(params?.get('graine')) || ((Date.now() >>> 0) % 100000) + 1;
  // (bola-app#32, lot B) chaque équipe de l'IA a son plan et son style, tirés de la graine (sim/tactique.js) ; le banc
  // d'essai (?banc) garde le plan par défaut, pour que la même graine donne la même empreinte qu'au banc node
  const tactiquesTirees = params?.has('banc') ? null : 'graine';
  // (15/12) les profils des deux camps, pour les cinématiques : ceux de l'app s'ils sont donnés, sinon tirés de la graine
  const profils = [0, 1].map((e) => ({ ...profilTire(graine * 2 + e), ...(profilsDonnes?.[e] ?? {}) }));
  // (17/12, Sabri : « quand les cartes arrivent, il faut que ce soit exactement celles de l'application ») les dix
  // fiches des cartes de l'app (BolaCard) : nom d'utilisateur, poste de l'app, numéro du maillot, note et six stats ;
  // l'attaquant de chaque camp est le profil de son camp (le tien, chez les Noirs)
  const joueursProfils = profilsJoueurs(graine, profils, ROLES, NUMEROS);
  let monde0 = creerMonde({ graine, duree, humains: [true, false], aides: [1, 0], tactiques: tactiquesTirees, terrain, force });
  let boucleSim = creerBoucle(monde0);
  const m = () => boucleSim.m;
  // banc d'essai : l'IA joue aussi les Noirs (auto), le rendu peut être coupé ; pas = secondes de simulation par image
  // (ralenti : le ralenti du but aussi quand l'IA joue seule, pour le banc ; il ne l'est pas d'ordinaire)
  const banc = { auto: false, rendu: true, pas: 0, stats: monde0.stats, ralenti: false };
  // (bola-app#32, lot B) demo : « IA contre IA », l'IA joue les deux équipes (son, ralentis et caméra de la télé gardés) ;
  // une manette, une touche du clavier ou un toucher reprend la main ; tactique : le court libellé du plan d'une équipe
  // quand il change (la croix d'un humain, ou l'IA qui s'adapte au score et au temps), et ceux de l'IA au coup d'envoi
  // (lot C) panneau : ce que montre le panneau des touches, une entrée par équipe humaine : { e, appareil ('xbox' |
  // 'playstation' | 'clavier' | 'pouce'), phase ('attaque' | 'libre' | 'defense'), mod ('L1' | 'R1' | 'R2' | 'L2' | null),
  // numero (la manette, quand deux humains jouent) }
  const etat = { terrain: hippodrome ? 'hippodrome' : 'salle', phase: 'attente', noirs: 0, blancs: 0, reste: duree, message: null, buteur: null, pause: false, manettes: false, ralenti: false, demo: false, qualite: mode, tactique: null, panneau: [], elan: [0, 0], fiche: null, enLigne: null, plus: null, annonce: null, buts: [] };
  let demo = false, demoDepuis = 0, demoDepuisS = null, demoClavier = 0, demoFin = 0, numTactique = 0, tBoucle = 0;
  // la fiche de fin : ce que chaque équipe a fait, compté par la vue sur les événements (la simulation n'en sait rien)
  const fait = { balle: [0, 0], frappes: [0, 0], reprises: [0, 0], arrets: [0, 0] };
  let faitPas = null;
  const viderCompte = () => { for (const k in fait) { fait[k][0] = 0; fait[k][1] = 0; } etat.fiche = null; etat.buts = []; etat.annonce = null; dernierePasse[0] = dernierePasse[1] = null; dernierTir = null; };
  // (17/12) la diffusion : ce qui se passe, pour l'habillage de la télé (page.tsx) ; n grandit à chaque annonce. Une
  // annonce de jeu (arrêt, poteau, dernière minute) attend `ecart` secondes après la précédente : l'écran reste propre.
  const dernierePasse = [null, null];
  // (17/12) d'où est partie la dernière frappe : le plan de la frappe du ralenti se pose derrière elle
  let dernierTir = null;
  let numAnnonce = 0, tAnnonce = -1e9;
  const annoncer = (a, ecart) => {
    if (banc.auto && !demo) return;
    const t = performance.now() / 1000;
    if (ecart && t - tAnnonce < ecart) return;
    tAnnonce = t; etat.annonce = { ...a, n: ++numAnnonce }; signaler();
  };
  let MOI = 4; // l'attaquant des Noirs (des Blancs, 9, pour l'invité d'un match en ligne)
  // (15/12) l'équipe que jouent les commandes de cet appareil : les Noirs, sauf pour l'invité d'un match en ligne
  let moi = 0;
  // le match en ligne en cours (reseau/synchro.js), ou null
  let ligne = null;
  const signaler = () => surEtat({ ...etat });
  let ralenti = 1, ralentiFin = 0;
  const cam = { pos: new THREE.Vector3(0, 8.5, 12), regard: new THREE.Vector3(0, 0, 0), buteur: null, recul: 0 };
  const tele = creerCameraTele();
  const entreeCam = { balle: { x: 0, y: 0, z: 0, vx: 0, vz: 0 }, celebre: null, zBut: null, large: false, fov: 60, aspect: 1, intro: true, duel: false };
  const w = new THREE.Vector3();
  const qBalle = new THREE.Quaternion(), axeB = new THREE.Vector3();
  const bInterp = { x: 0, y: R, z: 0 };
  let derniereSeconde = -1;
  let phaseVue = 'attente'; // (15/12) la phase vue à l'image d'avant (le sifflet du coup d'envoi au city)
  let scene = null; // un scénario de capture en cours (sim/scenarios.js)

  // ── le pouce → l'intention des Noirs ──
  const entree = { dx: 0, dz: 0, allure: 0, sprint: 0, action: null, regard: null, contenir: false, protege: false, charge: false };
  let actionPouce = null;
  function lireEntree() {
    const st = pouce.stick, amp = Math.min(1, Math.hypot(st.x, st.y));
    if (amp > 0.3) pouce.vu = performance.now();
    const g = ecranVersJeu(st.x / (amp || 1), st.y / (amp || 1));
    entree.dx = amp > 0.05 ? g.x : 0; entree.dz = amp > 0.05 ? g.z : 0;
    entree.allure = amp > 0.05 ? Math.min(1, amp / 0.85) : 0;
    entree.sprint = amp > 0.85 ? (amp - 0.85) / 0.15 : 0;
    entree.regard = m().balle.p;
    // le second doigt : le stick droit des gestes (le même lecteur que la manette)
    const M = m(), jc = M.joueurs[M.controle[moi] ?? MOI];
    if (pouce.geste.actif || lecteurPouce.actif) {
      const a = lireGesteStick(lecteurPouce, pouce.geste.x, pouce.geste.y, performance.now() / 1000, M, jc, ecranVersJeu);
      if (a && porteur(M) === jc && !actionPouce) actionPouce = a;
    }
    entree.action = actionPouce; actionPouce = null;
    entree.changer = changerPouce; changerPouce = null;
    return entree;
  }
  let changerPouce = null;
  const entrees = [null, null];
  /**
   * Qui joue quoi : une manette par équipe, sinon le pouce pour les Noirs, sinon l'IA. Dans un match lancé avec des
   * manettes, le pouce ne prend les Noirs que sur un vrai geste de jeu (pas un clic pour rendre le focus), et les
   * rend à l'IA après 2 s sans geste : jamais un Noir planté jusqu'à la fin.
   */
  const pouceJoue = () => !avecManettes || (pouce.utilise && performance.now() - pouce.vu < 2000);
  const clavierTenu = () => { for (const k of clavier.tenues) if (k !== 'shift') return true; return false; };
  const clavierJoue = () => clavier.utilise && clavier.vu >= pouce.vu && (!avecManettes || clavierTenu() || performance.now() - clavier.vu < 2000);
  /** Le clavier : une lecture par image, comme une manette (seulement pendant le jeu, sans manette chez les Noirs). */
  function lireClavier(t) {
    if (m().phase !== 'jeu' || manettes.equipes()[moi] || !clavier.utilise || pause) { if (cmdClavier.vu) oublier(cmdClavier); return; }
    const jc = m().controle[moi] != null ? m().joueurs[m().controle[moi]] : null;
    // (correctifs #26 : I J K L relatives au joueur pour les gestes, en attaque ; en défense, relatives à l'écran comme
    // le stick droit d'une manette : I prend le coéquipier du haut de l'écran)
    etatDepuisTouches(clavier.tenues, t, etatClavier, enAttaque(m(), moi) ? (jc?.cap ?? null) : null, jeuVersEcran);
    lireManette(cmdClavier, etatClavier, t, m(), moi, ecranVersJeu);
  }
  /** Les commandes tactiles : une lecture par image, comme une manette. */
  const tactileJoue = () => tactile.actif && !manettes.equipes()[moi] && !clavierJoue();
  function lireTactile(t) {
    if (m().phase !== 'jeu' || !tactileJoue() || pause) { if (cmdTactile.vu) oublier(cmdTactile); if (!tactile.actif || pause) relacher(tactile); return; }
    const jc = m().controle[moi] != null ? m().joueurs[m().controle[moi]] : null;
    etatTactile(tactile, t, jc?.cap ?? null, jeuVersEcran);
    lireManette(cmdTactile, tactile, t, m(), moi, ecranVersJeu);
  }
  /** (15/12, en ligne) l'intention de l'équipe de cet appareil seulement, lue une fois par tour (reseau/synchro.js) */
  function lireMienne() {
    if (m().phase !== 'jeu' || pause) return null;
    const eq = manettes.equipes();
    return eq[moi] ? manettes.intention(moi) : clavierJoue() ? intentionDe(cmdClavier) : tactileJoue() ? intentionDe(cmdTactile) : pouceJoue() ? lireEntree() : null;
  }
  function lireEntrees() {
    if (scene) return scene.entrees(m());
    if (banc.auto || demo || m().phase !== 'jeu') { entrees[0] = null; entrees[1] = null; return entrees; }
    const eq = manettes.equipes();
    entrees[0] = eq[0] ? manettes.intention(0) : clavierJoue() ? intentionDe(cmdClavier) : tactileJoue() ? intentionDe(cmdTactile) : pouceJoue() ? lireEntree() : null;
    entrees[1] = eq[1] ? manettes.intention(1) : null;
    return entrees;
  }
  const humainsVoulus = [true, false], aidesVoulues = [1, 0];
  /** Relu à chaque image : une manette branchée, débranchée, rejointe, et le monde suit au pas suivant. */
  function majHumains() {
    const M = m();
    if (banc.auto || scene) return;
    // (15/12, en ligne) les deux équipes sont humaines, avec les mêmes aides, des deux côtés (le monde ne doit pas
    // dépendre de l'appareil qui joue)
    if (ligne) { if (!M.humains[0] || !M.humains[1] || M.aides[0] !== 1 || M.aides[1] !== 1) changerHumains(M, [true, true], [1, 1]); return; }
    if (demo) { if (M.humains[0] || M.humains[1]) changerHumains(M, [false, false], [0, 0]); return; }
    const eq = manettes.equipes();
    humainsVoulus[0] = !!eq[0] || clavierJoue() || tactileJoue() || pouceJoue(); humainsVoulus[1] = !!eq[1];
    aidesVoulues[0] = eq[0] ? 0.5 : 1; aidesVoulues[1] = eq[1] ? 0.5 : 0;
    if (M.humains[0] !== humainsVoulus[0] || M.humains[1] !== humainsVoulus[1] || M.aides[0] !== aidesVoulues[0] || M.aides[1] !== aidesVoulues[1]) changerHumains(M, humainsVoulus, aidesVoulues);
  }
  pouce.surTouche = () => {
    if (m().phase !== 'jeu') return;
    const j = m().joueurs[m().controle[moi] ?? MOI];
    const p = porteur(m());
    if (p === j) {
      // (bola-app#32 : la passe dosée sur le receveur, comme l'appui bref de la manette)
      const st = pouce.stick, a = Math.hypot(st.x, st.y) > 0.3, g = ecranVersJeu(st.x, st.y);
      actionPouce = { type: 'passe', p: null, commande: 'passe', dx: a ? g.x : Math.sin(j.cap), dz: a ? g.z : Math.cos(j.cap) };
      return;
    }
    // (bola-app#32) une balle libre au sol, près de lui : il la prend (elle vient au pied)
    // (correctifs #32, D10 du contrôle du code : la règle de commande.js, libreSol, et non des valeurs recopiées)
    if (libreSol(m(), j, 0)) { actionPouce = { type: 'prendre', commande: 'prendre' }; return; }
    if (p && p.e !== j.e && Math.hypot(p.p.x - j.p.x, p.p.z - j.p.z) < 2.2) actionPouce = { type: 'tacle', glisse: false, commande: 'recuperer' };
  };
  // le second doigt touché sans bouger : la semelle (R3)
  pouce.surSemelle = () => {
    if (m().phase !== 'jeu') return;
    const j = m().joueurs[m().controle[moi] ?? MOI];
    if (porteur(m()) === j) actionPouce = { type: 'semelle' };
  };
  pouce.surLancer = (dx, dy, force) => {
    if (m().phase !== 'jeu') return;
    const j = m().joueurs[m().controle[moi] ?? MOI];
    const len = Math.hypot(dx, dy) || 1;
    const g = ecranVersJeu(dx / len, dy / len);
    // uz > 0 = vers le but attaqué (la droite de l'écran : z = -15 pour les Noirs, +15 pour les Blancs de l'invité)
    const ux = g.x, uz = moi === 0 ? -g.z : g.z;
    const p = porteur(m());
    if (p !== j) {
      if (p && p.e !== j.e && Math.hypot(p.p.x - j.p.x, p.p.z - j.p.z) < 3) actionPouce = { type: 'tacle', glisse: true, commande: 'tacle' };
      return;
    }
    if (uz > 0.45) {
      // la frappe : la pente du geste choisit le côté du but ; l'erreur et la hauteur viennent de la puissance
      const f = clamp(force, 0, 1);
      const x = clamp((ux / uz) * 2.1 + j.p.x * 0.06, -PX, PX);
      actionPouce = { type: 'frappe', p: 0.35 + f * 0.6, x, commande: 'frappe' };
    } else {
      actionPouce = { type: 'roulette', dx: Math.sign(ux) || 1, dz: 0 };
    }
  };

  // ── les événements de la simulation → vibrations, tableau, ralenti ──
  function evenements() {
    const M = m();
    const eq = banc.auto || scene || demo ? [null, null] : manettes.equipes();
    // une vibration pour l'équipe e : sa manette, ou le téléphone si c'est le pouce qui joue les Noirs
    const secouer = (e, ef, ms) => { if (banc.auto || e == null) return; if (eq[e]) manettes.vibrer(e, ef); else if (e === moi && M.humains[moi]) vibrer(ms); };
    const eqDe = (i) => (i != null ? M.joueurs[i]?.e : null);
    const joue = (i) => i != null && M.controle[M.joueurs[i]?.e] === i;
    for (const e of M.evts) {
      switch (e.type) {
        case 'frappe': if (eqDe(e.j) != null) { fait.frappes[eqDe(e.j)]++; const J = M.joueurs[e.j]; dernierTir = { j: e.j, x: J.p.x, z: J.p.z, t: M.t }; } secouer(eqDe(e.j), EFFETS.frappe(e.p ?? 0.5), 18); break;
        case 'passe': if (eqDe(e.j) != null) dernierePasse[eqDe(e.j)] = { j: e.j, t: M.t }; if (!eq[eqDe(e.j)]) secouer(eqDe(e.j), null, 8); break;
        case 'arret': case 'parade': case 'capte': if (eqDe(e.j) != null) { fait.arrets[eqDe(e.j)]++; if (e.type !== 'capte' || e.tir) annoncer({ type: 'arret', j: e.j, e: eqDe(e.j) }, 9); } break;
        case 'tacleBalle': case 'tacleJambes': if (e.type === 'tacleBalle' && eqDe(e.j) != null) fait.reprises[eqDe(e.j)]++; secouer(eqDe(e.j), EFFETS.tacle(), 14); break;
        case 'chute': if (joue(e.j)) secouer(eqDe(e.j), EFFETS.chute(), 22); break;
        case 'epaule': for (const i of [e.a, e.b]) if (joue(i) && eq[eqDe(i)]) manettes.vibrer(eqDe(i), EFFETS.epaule()); break;
        case 'poteau': annoncer({ type: 'poteau', j: e.j ?? null, e: eqDe(e.j) }, 6); if (!banc.auto) { for (const k of [0, 1]) if (eq[k]) manettes.vibrer(k, EFFETS.poteau()); if (!eq[moi] && M.humains[moi]) vibrer(12); } grosseAction(e.force > 7); break;
        // (bola-app#32, lot C) une parade du gardien : un ralenti bref pour le spectateur (IA contre IA)
        case 'parade': grosseAction(true); break;
        case 'but':
          banc.stats.buts = M.stats.buts;
          etat.message = 'BUT';
          etat.buteur = e.j === MOI ? 'moi' : e.e === 0 ? 'noirs' : 'blancs';
          cam.buteur = e.j;
          {
            // (17/12) la diffusion : le buteur, sa passe décisive (la dernière passe de son camp, moins de 6 s avant), la minute
            const P = dernierePasse[e.e], passeur = P && P.j !== e.j && M.t - P.t < 6 ? P.j : null;
            const b = { j: e.j, e: e.e, passeur, joue: Math.max(0, duree - Math.max(0, M.reste)), score: [M.score[0], M.score[1]] };
            etat.buts = [...etat.buts, b];
            annoncer({ type: 'but', ...b }, 0);
          }
          if (!reduit) { ralenti = 0.3; ralentiFin = 1.1; }
          // (lot 4) le ralenti du but en plusieurs angles, joué quand la célébration a été vue (rendu/ralenti.js)
          if (!banc.auto || banc.ralenti) { const B = M.joueurs[e.j]; armerRalenti(RL, M.t, { zBut: butDe(1 - e.e), xBut: M.balle.p.x, buteur: { x: B.p.x, z: B.p.z }, j: e.j, cible: { x: B.p.x, z: B.p.z, fx: 0, fz: 0 }, tir: dernierTir && dernierTir.j === e.j && M.t - dernierTir.t < 3 ? { x: dernierTir.x, z: dernierTir.z } : null }); }
          secouer(e.e, EFFETS.but(), [30, 40, 60]);
          break;
        case 'engagement': etat.message = null; etat.buteur = null; break;
        // l'élan (sim/constantes.js, ELAN) : l'impact se lit au sol, sur la balle, dans la manette et dans un temps
        // très court de jeu ralenti ; la caméra, elle, ne bouge pas
        case 'surpuissance': { const J = M.joueurs[e.j]; impacts.onde(M.t, J.p.x, J.p.z, 1); /* (17/12, Sabri : le tracé derrière la balle « fait très bas de gamme ») plus de sillage */ if (!reduit && !banc.auto) { ralenti = 0.22; ralentiFin = 0.16; } secouer(e.e, EFFETS.surpuissance(), [40, 30, 40]); break; }
        case 'percee': { const J = M.joueurs[e.j]; impacts.onde(M.t, J.p.x, J.p.z, 0.3); secouer(e.e, EFFETS.percee(), 16); break; }
        case 'charge': { if (eqDe(e.j) != null) fait.reprises[eqDe(e.j)]++; impacts.onde(M.t, e.x, e.z, 0.75); if (!reduit && !banc.auto) { ralenti = 0.3; ralentiFin = 0.12; } secouer(eqDe(e.j), EFFETS.charge(), 30); if (joue(e.o)) secouer(eqDe(e.o), EFFETS.chute(), 22); break; }
        // (bola-app#32, lot B) le plan d'une équipe change : son court libellé (la page l'affiche un instant)
        case 'tactique': if (!e.meme || !e.auto) { etat.tactique = libelleTactique([e.e], ++numTactique); signaler(); } break;
        default: break;
      }
    }
    // le son (rendu/son.js) : ce que la simulation vient de faire ; coupé au banc qui fait jouer l'IA seule
    if (!banc.auto && M.evts.length) son.jouer(planSons(M.evts, M, sons));
    // (15/12) au city, le coup d'envoi après l'arrivée : un coup de sifflet (au plateau, les volets suffisent)
    if (hippodrome && !banc.auto && phaseVue === 'intro' && M.phase === 'jeu') son.jouer([{ s: 'sifflet', g: 0.6, n: 1, pan: 0 }]);
    phaseVue = M.phase;
    M.evts.length = 0;
  }

  /**
   * (bola-app#32, lot C, lisibilité pour un spectateur) Une grosse action (un poteau frappé fort, une parade du gardien) :
   * un ralenti bref dans le jeu (0,45×, 0,6 s), seulement quand l'IA joue seule (« IA contre IA », le mode d'un stream :
   * personne n'a la main, rien ne ralentit sous les doigts d'un joueur) et jamais en mouvement réduit. Le ralenti du but
   * en trois plans (rendu/ralenti.js) reste celui de #27.
   */
  function grosseAction(oui) {
    if (!oui || !demo || reduit || ralentiFin > 0) return;
    ralenti = 0.45; ralentiFin = 0.6;
  }

  function majEtat() {
    const M = m();
    const changePhase = etat.phase !== M.phase;
    // la possession : les pas de jeu où une équipe porte la balle
    if (M.phase === 'jeu' && M.pas !== faitPas) { const q = porteur(M); if (q) fait.balle[q.e] += Math.max(0, M.pas - (faitPas ?? M.pas - 1)); }
    faitPas = M.pas;
    if (changePhase && (etat.phase === 'attente' || etat.phase === 'fin')) viderCompte();
    if (changePhase && M.phase === 'fin') {
      const tot = fait.balle[0] + fait.balle[1], pn = tot ? Math.round((100 * fait.balle[0]) / tot) : 50;
      etat.fiche = { possession: [pn, 100 - pn], frappes: [...fait.frappes], reprises: [...fait.reprises], arrets: [...fait.arrets] };
    }
    if (changePhase && M.phase === 'fin') { manettes.mode('repos'); pause = false; etat.pause = false; if (demo) demoFin = performance.now(); }
    // (lot B) en « IA contre IA », un nouveau match part 8 s après la fin (le mode démonstration d'un stream)
    if (demo && M.phase === 'fin' && demoFin && performance.now() - demoFin > 8000) { demoFin = 0; lancerDemo(); return; }
    etat.phase = M.phase; etat.noirs = M.score[0]; etat.blancs = M.score[1]; etat.reste = Math.max(0, M.reste);
    if (M.phase !== 'but') { etat.message = null; if (M.phase !== 'fin') etat.buteur = null; }
    // l'élan : au vingt-quatrième près (un cran = 8), pour ne signaler que ce qui se voit
    const e0 = Math.round((M.elan?.[0] ?? 0) * 24) / 24, e1 = Math.round((M.elan?.[1] ?? 0) * 24) / 24;
    const changeElan = e0 !== etat.elan[0] || e1 !== etat.elan[1];
    if (changeElan) etat.elan = [e0, e1];
    const s = Math.ceil(etat.reste);
    // (17/12) la dernière minute, annoncée une fois (sauf si le match est plus court qu'elle)
    if (M.phase === 'jeu' && duree > 90 && derniereSeconde > 60 && s === 60) annoncer({ type: 'minute' }, 0);
    if (changePhase || changeElan || s !== derniereSeconde) { derniereSeconde = s; signaler(); }
    majPanneau();
  }

  // ── (bola-app#32, lot C) ce que montre le panneau des touches ──
  // L'appareil de chaque équipe humaine : sa manette (Xbox ou PlayStation ; une manette générique a la disposition
  // standard, celle de la Xbox), sinon, pour les Noirs, le clavier s'il sert, le pouce s'il a servi après lui, et avant
  // tout geste, le pouce sur un écran tactile, le clavier ailleurs. La phase et le modificateur tenu sont ceux de la
  // commande (entrees/commande.js phaseDe, modificateur : la même règle que le jeu, correctifs #32) : attaque si
  // l'équipe a la balle (ou si sa passe ou sa frappe est en route), balle libre si elle est à moins de 3,5 m du joueur
  // tenu (○ la prend), défense sinon ; une phase nouvelle doit tenir 0,18 s (une passe qui part ne fait pas clignoter le
  // panneau). Le modificateur (L1, puis R1, puis L2 ; R2 seul ; au clavier par la table du clavier) s'affiche tout de
  // suite ; en balle libre au sol, R2 n'est que le sprint (○ prend la balle) : pas de variante. La page n'est prévenue
  // que d'un changement (comparé champ par champ, sans rien allouer à chaque image).
  const ecranTactile = typeof matchMedia !== 'undefined' && (matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: coarse)').matches || (navigator.maxTouchPoints ?? 0) > 0);
  const phasesPanneau = [{ ph: null, cand: null, depuis: 0 }, { ph: null, cand: null, depuis: 0 }];
  const etatPanneau = creerEtatClavier();
  const vuPanneau = [{ on: false, appareil: null, phase: null, mod: null, numero: null }, { on: false, appareil: null, phase: null, mod: null, numero: null }];
  function majPanneau() {
    const M = m();
    let change = false;
    const actif = !banc.auto && !demo && !scene && (M.phase === 'jeu' || M.phase === 'engagement');
    const eq = actif ? manettes.equipes() : null, deux = !!(M.humains[0] && M.humains[1]);
    const now = performance.now();
    for (const e of [0, 1]) {
      const V = vuPanneau[e];
      let on = false, appareil = null, phase = null, mod = null, numero = null;
      if (actif && M.humains[e]) {
        const pad = eq[e];
        appareil = pad ? (pad.marque === 'playstation' ? 'playstation' : 'xbox')
          : e !== moi ? null
          : clavierJoue() ? 'clavier' : tactileJoue() ? 'tactile' : pouce.utilise && pouce.vu >= clavier.vu ? 'pouce' : ecranTactile ? 'pouce' : 'clavier';
        if (appareil) {
          on = true;
          let b = null;
          if (pad) b = pad.etat.b;
          else if (appareil === 'clavier') { etatDepuisTouches(clavier.tenues, 0, etatPanneau); b = etatPanneau.b; }
          const ph = phaseDe(M, e);
          const j = M.controle[e] != null ? M.joueurs[M.controle[e]] : null;
          mod = b ? modificateur(modificateursDe(b)) : null;
          if (mod === 'R2' && ph === 'libre' && libreSol(M, j, 0)) mod = null;
          const H = phasesPanneau[e];
          if (ph !== H.cand) { H.cand = ph; H.depuis = now; }
          if (H.ph == null || (H.ph !== ph && now - H.depuis > 180)) H.ph = ph;
          phase = H.ph; numero = deux && pad ? pad.index + 1 : null;
        }
      }
      if (!on) phasesPanneau[e].ph = null;
      if (V.on !== on || V.appareil !== appareil || V.phase !== phase || V.mod !== mod || V.numero !== numero) {
        V.on = on; V.appareil = appareil; V.phase = phase; V.mod = mod; V.numero = numero; change = true;
      }
    }
    if (change) {
      etat.panneau = vuPanneau.flatMap((V, e) => (V.on ? [{ e, appareil: V.appareil, phase: V.phase, mod: V.mod, numero: V.numero }] : []));
      signaler();
    }
  }

  /** (lot B) Le libellé des plans des équipes données : [{ e, plan, nom, style }], numéroté pour que la page le relance. */
  function libelleTactique(equipes, n) {
    const M = m();
    return { n, lignes: equipes.map((e) => { const T = M.tactique[e]; return { e, plan: T.plan, nom: PLANS[T.plan]?.nom ?? T.plan, style: STYLES[T.style]?.nom ?? T.style }; }) };
  }

  // ── (bola-app#32, lot B) « IA contre IA » ──
  function entrerDemo() {
    demo = true; etat.demo = true; demoDepuis = performance.now(); demoDepuisS = tBoucle; demoClavier = clavier.vu; demoFin = 0;
    oublier(cmdClavier); oublierLecteur(lecteurPouce);
    changerHumains(m(), [false, false], [0, 0]);
  }
  function quitterDemo() {
    if (!demo) return;
    demo = false; etat.demo = false; demoFin = 0;
    majHumains(); signaler();
  }
  /** Une manette, une touche ou un toucher reprend la main (0,4 s après l'entrée : le geste qui l'a lancée ne compte pas). */
  function surveillerDemo(tS) {
    tBoucle = tS;
    if (!demo) return;
    if (demoDepuisS == null) demoDepuisS = tS;
    if (performance.now() - demoDepuis < 400) return;
    if (manettes.activite() > demoDepuisS + 0.4) { quitterDemo(); return; }
    if (clavier.vu > demoClavier && clavier.vu > demoDepuis + 400) quitterDemo();
  }
  const toucherDemo = () => { if (demo && performance.now() - demoDepuis > 400) quitterDemo(); };
  renderer.domElement.addEventListener('pointerdown', toucherDemo);

  // ── le rendu d'un état (interpolé) ──
  const sautes = new Uint8Array(10);
  const appuis = [];
  function poserTout(dt) {
    const M = m(), bc = boucleSim;
    const p = porteur(M);
    // (22/12) le ballon d'abord : les pieds visent celui de cette image, pas celui de la précédente (à 10 m/s, 17 cm d'écart)
    balleInterpolee(bc, bInterp);
    const dyB = LEVE + R * (kBalle - 1);
    bVue.x = bInterp.x; bVue.y = bInterp.y + dyB; bVue.z = bInterp.z;
    for (let i = 0; i < vus.length; i++) {
      const v = vus[i], j = M.joueurs[i], I = v.interp;
      joueurInterpole(bc, i, I);
      const saut = Math.hypot(I.x - v.prec.x, I.z - v.prec.z) > 0.8;
      v.prec.x = I.x; v.prec.z = I.z;
      sautes[i] = saut ? 1 : 0;
      v.perso.racine.position.set(I.x, 0, I.z);
      v.perso.racine.rotation.y = I.cap;
      v.perso.racine.visible = !j.absent;
      v.cache.saut = saut;
      v.anim.maj(etatAnim(M, j, I, p, bVue, v.cache, R * kBalle, dyB), dt);
    }
    balle.position.set(bVue.x, bVue.y, bVue.z);
    // la rotation affichée est celle de la simulation (ω), dans le repère du jeu (le parent du ballon) ; un ballon plus gros
    // tourne d'autant moins vite pour rouler sur l'herbe sans patiner
    const wv = M.balle.w, wn = Math.hypot(wv.x, wv.y, wv.z);
    if (wn > 1e-4 && dt > 0) { axeB.set(wv.x / wn, wv.y / wn, wv.z / wn); qBalle.setFromAxisAngle(axeB, (wn * dt * ralenti) / kBalle); balle.quaternion.premultiply(qBalle); }
    { const bv = M.balle.v; void bv; etirerBalle(balle, 0, 0, 0); /* (17/12) le ballon reste rond, même sur une frappe : plus d'étirement de dessin animé */ }
    balle.visible = true;
    if (vitrineActive()) poserVitrine();
    ombres.maj(vus, bInterp, false, kBalle);
    // l'herbe qui marque : les corps qui glissent, et les crampons d'un appui fort (un nouvel appui de la sim)
    appuis.length = 0;
    for (let i = 0; i < vus.length; i++) {
      const j = M.joueurs[i], c = vus[i].cache;
      if (j.appuiT != null && j.appuiT !== c.appuiVu) { c.appuiVu = j.appuiT; if ((j.appuiF ?? 0) > 0.6) { const P = ombres.pieds[i]; if (P) appuis.push({ x: P.x, z: P.z, ang: P.ang }); } }
    }
    if (dt > 0) marques.maj(M.t, ombres.bassins, appuis);
    // (lot C) le filet suit la balle affichée (sa toile ne travaille que la balle près d'un but, ou tant qu'il bouge)
    filet?.suivre(bInterp, M.t);
    impacts.maj(M.t, bInterp);
    if (dt > 0) enregistrerImage(M);
    majReperes(M);
  }

  // ── (15/12, Sabri : « à l'accueil, il y a le joueur qui est au milieu […] comme sur Fortnite […] ajouter un ami »)
  // L'accueil en salon : avant le match (et après), ton joueur seul au milieu du terrain, de face, la caméra à hauteur
  // d'homme ; à sa droite, la place de ton pote (la page y pose le « + ») ; ton pote arrivé, son joueur s'y tient. Les
  // huit autres et le ballon sont cachés. Rien ne touche la simulation : seul l'affichage est déplacé.
  let vitrine = null; // { equipe: 0 | 1, pote: boolean }
  const vitrineActive = () => !!vitrine && (m().phase === 'attente' || m().phase === 'fin') && !demo && !scene && !banc.auto && !simGelee(RL) && !cam.fixe && !renderer.xr.isPresenting && !ar.actif;
  const ECART_V = 0.62, PLACE_V = 0.95; // l'écart des deux joueurs ; seul, la place du « + » à ta droite
  function poserVitrine() {
    const a = vitrine.equipe === 1 ? 9 : 4, b = vitrine.equipe === 1 ? 4 : 9;
    for (let i = 0; i < vus.length; i++) {
      const r = vus[i].perso.racine;
      if (i === a) { r.visible = true; r.position.set(vitrine.pote ? -ECART_V : 0, 0, 0); r.rotation.y = vitrine.pote ? 0.18 : 0; }
      else if (i === b && vitrine.pote) { r.visible = true; r.position.set(ECART_V, 0, 0); r.rotation.y = -0.18; }
      else r.visible = false;
    }
    balle.visible = false;
  }
  /** La caméra du salon (repère du jeu, posée par versMondeJeu) ; la place du « + » à l'écran, pour la page. */
  function cameraVitrine() {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), asp = camera.aspect;
    // la moitié de ce qu'on veut voir : 1,5 m de large (les deux joueurs, ou toi et la place du « + »), 1,2 m de haut
    const d = Math.max(1.2 / t, 1.55 / (t * asp)) + 0.2;
    // en largeur, les joueurs un peu à gauche (les boutons sont à droite) ; en hauteur, la caméra regarde plus bas pour
    // que les joueurs montent dans l'image (les boutons sont en bas)
    const ox = asp > 1.3 ? 0.22 * d * t * asp : 0, oy = asp < 0.9 ? -0.55 * d * t : 0;
    camera.position.copy(versMondeJeu({ x: ox, y: 1.15, z: d }, w));
    camera.lookAt(versMondeJeu({ x: ox, y: 0.98 + oy, z: 0 }, w));
    const px = vitrine.pote ? ECART_V : PLACE_V;
    const v = versMondeJeu({ x: px, y: 0.95, z: 0 }, new THREE.Vector3()).project(camera);
    const s = versMondeJeu({ x: px, y: 0, z: 0 }, new THREE.Vector3()).project(camera);
    const x = Math.round(((v.x + 1) / 2) * cw), y = Math.round(((1 - v.y) / 2) * ch), sol = Math.round(((1 - s.y) / 2) * ch);
    if (!etat.plus || Math.abs(etat.plus.x - x) > 2 || Math.abs(etat.plus.y - y) > 2 || Math.abs(etat.plus.sol - sol) > 2) { etat.plus = { x, y, sol }; signaler(); }
  }

  /** (lot C) Les repères : le chevron du joueur tenu de chaque équipe humaine, le receveur d'une passe, la jauge, le
   *  numéro de manette (deux humains), la flèche au sol de la charge. */
  function majReperes(M) {
    const visibleJeu = !banc.auto && !demo && (M.phase === 'jeu' || M.phase === 'engagement');
    // une taille constante à l'écran : sprites sans perspective, l'échelle est en « mètres à 1 m » (px × 2 tan(fov/2) / h)
    const u = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / Math.max(1, ch);
    const eq = manettes.equipes(), deux = !!(M.humains[0] && M.humains[1]);
    const bl = M.balle, rc = bl.recepteur != null && bl.possesseur == null ? bl.recepteur : null;
    for (const e of [0, 1]) {
      const R = reperes[e], q = M.controle[e];
      const voit = visibleJeu && M.humains[e] && q != null;
      R.chevron.visible = voit;
      const f = e === moi && !eq[moi] && clavierJoue() ? cmdClavier.p : e === moi && !eq[moi] && tactileJoue() ? cmdTactile.p : manettes.jauge(e);
      const jauge = voit && f > 0.02;
      R.piste.visible = jauge; R.rempli.visible = jauge;
      const nm = voit && deux && eq[e] ? eq[e].index + 1 : 0;
      R.numero.visible = nm > 0;
      if (voit) {
        const I = vus[q].interp;
        // au-dessus de la tête (au sol, un tacle, une chute : plus bas, jamais sous 0,95 m), sans suivre le balancement
        const cible = clamp(teteY(q) + 0.24, 0.95, 2.35);
        R.hauteur += (cible - R.hauteur) * (Math.abs(cible - R.hauteur) > 0.5 ? 1 : 0.25);
        const hC = TAILLES.chevron * u;
        R.chevron.position.set(I.x, R.hauteur, I.z); R.chevron.scale.set(hC, hC, 1);
        if (jauge) {
          // au-dessus du chevron (son sommet est à 0,81 de sa hauteur), 3 px plus haut ; la piste déborde d'1 px
          const bas = TAILLES.chevron * 0.81 + 3, L = TAILLES.jaugeL, H = TAILLES.jaugeH;
          R.piste.position.copy(R.chevron.position); R.piste.scale.set((L + 2) * u, (H + 2) * u, 1); R.piste.center.set(0.5, -bas / (H + 2));
          R.rempli.position.copy(R.chevron.position); R.rempli.scale.set(L * f * u, H * u, 1); R.rempli.center.set(1 / (2 * f), -(bas + 1) / H);
        }
        if (nm) {
          if (R.n !== nm) { R.n = nm; R.numero.material.map = texNumero(e, nm); R.numero.material.needsUpdate = true; }
          const hN = TAILLES.numero * u;
          R.numero.position.copy(R.chevron.position); R.numero.scale.set(hN * 0.75, hN, 1);
          R.numero.center.set(-(TAILLES.chevron * 0.36) / (TAILLES.numero * 0.75), -(TAILLES.chevron * 0.18) / TAILLES.numero);
        }
      }
      // le receveur d'une passe de cette équipe (qu'un humain ne tient pas encore)
      let rv = visibleJeu && M.humains[e] && rc != null && M.joueurs[rc]?.e === e && rc !== q, rq = rc;
      // (17/12, la grosse passe) avant la passe aussi : le même chevron creux au-dessus du coéquipier que la passe
      // trouverait (le stick le choisit), tant que le joueur tenu a la balle et ne charge pas une frappe
      if (!rv && voit && bl.possesseur === q && !M.joueurs[q].vise && !M.joueurs[q].g) { const c = ciblePasse(M, M.joueurs[q]); if (c) { rv = true; rq = c.i; } }
      const ch = voit && M.renfort?.[e] ? M._roles?.[e]?.chasseur : null, rf = ch != null && ch !== q && bl.possesseur !== q && M.joueurs[ch]?.e === e && !(bl.possesseur != null && M.joueurs[bl.possesseur].e === e);
      R.renfort.visible = rf;
      if (rf) { const I = vus[ch].interp, hR = 21 * u; R.renfort.position.set(I.x, clamp(teteY(ch) + 0.22, 0.95, 2.3), I.z); R.renfort.scale.set(hR, hR, 1); }
      R.receveur.visible = rv;
      if (rv) {
        const rc = rq;
        const I = vus[rc].interp, hR = TAILLES.receveur * u;
        R.receveur.position.set(I.x, clamp(teteY(rc) + 0.22, 0.95, 2.3), I.z); R.receveur.scale.set(hR, hR, 1);
      }
      // (lot A) la flèche de la charge
      const fl = fleches[e], V = q != null ? M.joueurs[q].vise : null;
      fl.visible = visibleJeu && !!V;
      if (fl.visible) {
        const I = vus[q].interp, dx = V.x - I.x, dz = V.z - I.z, a = Math.atan2(dx, dz);
        fl.position.set(I.x + Math.sin(a) * 0.45, 0.06, I.z + Math.cos(a) * 0.45);
        fl.rotation.set(0, a, 0);
        fl.scale.setScalar(1.1 + 2.6 * Math.max(V.p, f));
      }
    }
    // le point de chute : balle libre, à plus de 1,2 m du sol ou qui monte ; la chute sans l'air, raccourcie de 8 %
    const g = 9.81, hb = bl.p.y - 0.11, vy = bl.v.y;
    const enLair = visibleJeu && (M.humains[0] || M.humains[1]) && bl.possesseur == null && bl.garde == null && (hb > 1.2 || (hb > 0.4 && vy > 2.5));
    chute.visible = enLair;
    if (enLair) {
      const t = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, hb))) / g * 0.92;
      chute.position.set(bl.p.x + bl.v.x * t, 0.16, bl.p.z + bl.v.z * t);
      const k = 1 + 0.6 * clamp(t / 1.2, 0, 1); chute.scale.set(k, k, 1); chute.material.opacity = 0.45 + 0.4 * (1 - clamp(t / 1.2, 0, 1));
    }
  }

  function versMondeDir(v, out) { return miroir ? out.set(-v.z, v.y, v.x) : out.set(v.z, v.y, -v.x); }
  const celebreVu = { x: 0, z: 0, cap: 0 };

  const horlogeTexte = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

  function majCamera(dt) {
    const M = m();
    if (vitrineActive()) { cameraVitrine(); return; }
    // le banc peut poser la caméra (plan serré, immobile pendant la pose : aucun tremblement)
    if (cam.fixe) {
      cam.pos.set(...cam.fixe.pos); cam.regard.set(...cam.fixe.regard);
      versMonde(cam.pos, camera.position);
      camera.lookAt(versMonde(cam.regard, w));
      return;
    }
    const ph = M.phase;
    // (après la ligne, la caméra de la télé reste 0,6 s sur le but avant le plan de la célébration)
    const face = ph === 'intro' || ph === 'fin' || ph === 'attente' || (ph === 'but' && M.phaseT > 0.6 && M.phaseT < JEU.butPause - 0.6);
    // la caméra de la télé (rendu/camera.js : elle anticipe la balle, par un ressort critique ; aucun tremblement)
    const b = M.balle;
    const E = entreeCam;
    E.large = cw > ch; E.petit = cw > ch && ch <= 500; E.fov = camera.fov; E.aspect = camera.aspect; E.intro = ph === 'intro' || ph === 'attente';
    E.celebre = face ? vus[ph === 'but' && cam.buteur != null ? cam.buteur : MOI].interp : null;
    E.balle.x = bInterp.x; E.balle.y = bInterp.y; E.balle.z = bInterp.z; E.balle.vx = b.v.x; E.balle.vz = b.v.z;
    E.zBut = b.tir ? butDe(1 - b.tir.e) : ph === 'but' && M.butEquipe != null ? butDe(1 - M.butEquipe) : null;
    // (15/12, en ligne) l'invité : la caméra est calculée dans le repère « vu » (le jeu retourné), voir poserMiroir
    if (miroir) {
      if (E.celebre) { const I = E.celebre; celebreVu.x = -I.x; celebreVu.z = -I.z; celebreVu.cap = I.cap + Math.PI; E.celebre = celebreVu; }
      E.balle.x = -E.balle.x; E.balle.z = -E.balle.z; E.balle.vx = -E.balle.vx; E.balle.vz = -E.balle.vz;
      if (E.zBut != null) E.zBut = -E.zBut;
    }
    E.duel = ph === 'jeu' && duelPresDuBut(M, porteur(M));
    majCameraTele(tele, E, dt);
    cam.pos.set(tele.pos.x, tele.pos.y, tele.pos.z); cam.regard.set(tele.regard.x, tele.regard.y, tele.regard.z);
    cam.recul = tele.recul;
    versMonde(cam.pos, camera.position);
    camera.lookAt(versMonde(cam.regard, w));
    // (15/12) l'arrivée au city de l'hippodrome (pl.arrivee, dans le repère du plateau) : du parking, par le passage de la
    // piste, jusqu'au terrain ; le dernier quart se fond dans la caméra de la télé, sans à-coup
    if (pl.arrivee && ph === 'intro' && !reduit) {
      const u = 1 - M.phaseT / DUREE_ARRIVEE, f = pl.arrivee(Math.min(1, u / 0.8), arrPos, arrVise);
      const k = THREE.MathUtils.smoothstep(u, 0.72, 0.97);
      camera.position.lerpVectors(arrPos, camera.position, k);
      arrVise.lerp(w, k);
      camera.lookAt(arrVise);
      const fov = THREE.MathUtils.lerp(cw > ch ? f.fov * 0.72 : f.fov * 1.2, cw > ch ? 34 : 60, k);
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
      arrFov = true;
    } else if (arrFov) { arrFov = false; camera.fov = cw > ch ? 34 : 60; camera.updateProjectionMatrix(); }
  }
  const arrPos = new THREE.Vector3(), arrVise = new THREE.Vector3();
  let arrFov = false;

  // ── le ralenti du but (rendu/ralenti.js) : le tampon de ce que l'écran a montré, relu sans faire avancer la sim ──
  // une image = pour chaque joueur : visible, x, z, cap, le corps (position, quaternion), chaque os (position,
  // quaternion) ; puis le ballon (position, quaternion). 30 images par seconde de jeu, 4,6 s.
  const osDe = vus.map((v) => { const l = []; v.perso.corps.traverse((o) => { if (o.isBone) l.push(o); }); return l; });
  const genres = [];
  const pousser = (g, n = 1) => { for (let i = 0; i < n; i++) genres.push(i === 0 ? g : 0); };
  for (const l of osDe) { pousser(3); pousser(0, 2); pousser(2); pousser(0, 3); pousser(1, 4); for (let i = 0; i < l.length; i++) { pousser(0, 3); pousser(1, 4); } }
  pousser(0, 3); pousser(1, 4);
  const tampon = creerTampon(genres.length, Uint8Array.from(genres));
  const RL = creerRalenti({ reduit });
  const imageR = new Float32Array(genres.length), sauveR = new Float32Array(genres.length);
  const sortieR = {}, camR = {};
  let planR = null;
  const ecrireQ = (D, o, q) => { D[o] = q.x; D[o + 1] = q.y; D[o + 2] = q.z; D[o + 3] = q.w; return o + 4; };
  const ecrireV = (D, o, v) => { D[o] = v.x; D[o + 1] = v.y; D[o + 2] = v.z; return o + 3; };
  function ecrireImage(D, o) {
    for (let k = 0; k < vus.length; k++) {
      const r = vus[k].perso.racine, c = vus[k].perso.corps;
      D[o++] = r.visible ? 1 : 0; D[o++] = r.position.x; D[o++] = r.position.z; D[o++] = r.rotation.y;
      o = ecrireV(D, o, c.position); o = ecrireQ(D, o, c.quaternion);
      for (const b of osDe[k]) { o = ecrireV(D, o, b.position); o = ecrireQ(D, o, b.quaternion); }
    }
    o = ecrireV(D, o, balle.position); ecrireQ(D, o, balle.quaternion);
  }
  function poserImage(D) {
    let o = 0;
    for (let k = 0; k < vus.length; k++) {
      const r = vus[k].perso.racine, c = vus[k].perso.corps;
      r.visible = D[o++] > 0.5; r.position.set(D[o++], 0, D[o++]); r.rotation.y = D[o++];
      c.position.set(D[o], D[o + 1], D[o + 2]); c.quaternion.set(D[o + 3], D[o + 4], D[o + 5], D[o + 6]); o += 7;
      for (const b of osDe[k]) { b.position.set(D[o], D[o + 1], D[o + 2]); b.quaternion.set(D[o + 3], D[o + 4], D[o + 5], D[o + 6]); o += 7; }
      vus[k].perso.majTete?.();
    }
    balle.position.set(D[o], D[o + 1], D[o + 2]); balle.quaternion.set(D[o + 3], D[o + 4], D[o + 5], D[o + 6]);
    etirerBalle(balle, 0, 0, 0); // (le ralenti montre le ballon rond)
  }
  /** après la pose d'une image du direct : dans le tampon (pas pendant la lecture, ni hors du jeu) */
  function enregistrerImage(M) {
    if (simGelee(RL)) return;
    if (M.phase !== 'jeu' && M.phase !== 'but' && M.phase !== 'engagement') return;
    enregistrer(tampon, M.t, ecrireImage);
    suivreRalenti(RL, tampon, M.t);
  }
  function commencerRalenti() {
    if (!lancerRalenti(RL, tampon)) return;
    ecrireImage(sauveR, 0);
    planR = null;
    etat.ralenti = true; etat.message = null; signaler();
    for (const o of [...objetsReperes, ...fleches]) o.visible = false;
  }
  function finirRalenti() {
    poserImage(sauveR);
    renderer.toneMappingExposure = expoBase;
    camera.fov = cw > ch ? 34 : 60; camera.updateProjectionMatrix();
    etat.ralenti = false; signaler();
  }
  function lireRalenti(dtReel) {
    const o = avancerRalenti(RL, tampon, dtReel, sortieR);
    if (o.fini) { finirRalenti(); return; }
    lireTampon(tampon, o.t, imageR);
    poserImage(imageR);
    const premier = o.plan !== planR; planR = o.plan;
    // (15/12) le gros plan de la célébration : où est le buteur à cette image, et vers où il regarde (repère du jeu)
    const RB = RL.info.j != null ? vus[RL.info.j]?.perso.racine : null;
    if (RB && RL.info.cible) {
      // (la racine d'un joueur est posée dans le repère du jeu, comme le ballon : rotation.y est son cap)
      const C = RL.info.cible, ry = RB.rotation.y;
      C.x = RB.position.x; C.z = RB.position.z; C.fx = Math.sin(ry); C.fz = Math.cos(ry);
    }
    cameraPlan(camR, o.plan, RL.info, balle.position, dtReel, premier);
    // (15/12, reste : « un joueur passe parfois devant la caméra du gros plan ») au gros plan et au plan de la frappe, un
    // joueur entre la caméra et le buteur est caché le temps de l'image (la suivante le repose depuis le tampon)
    if ((o.plan.nom === 'celebration' || o.plan.nom === 'frappe') && RB) {
      const ax = camR.pos.x, az = camR.pos.z, bx = RB.position.x - ax, bz = RB.position.z - az, L2 = bx * bx + bz * bz || 1;
      for (let k = 0; k < vus.length; k++) {
        const r = vus[k].perso.racine;
        if (k === RL.info.j || !r.visible) continue;
        const px = r.position.x - ax, pz = r.position.z - az, u = (px * bx + pz * bz) / L2;
        if (u < 0.92 && Math.hypot(px - bx * Math.max(0, u), pz - bz * Math.max(0, u)) < 0.7) r.visible = false;
      }
    }
    const f = cw > ch ? camR.fov * 0.62 : camR.fov;
    if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
    versMondeJeu(camR.pos, camera.position);
    camera.lookAt(versMondeJeu(camR.regard, w));
    renderer.toneMappingExposure = expoBase * (1 - o.noir);
    ombres.maj(vus, balle.position, true, kBalle);
    filet?.suivre(balle.position, o.t);
    peindreEcran(`${etat.noirs}-${etat.blancs}-${horlogeTexte(etat.reste)}`, etat.noirs, etat.blancs, horlogeTexte(etat.reste));
    if (banc.rendu) dessiner(performance.now() / 1000);
  }
  // passer le ralenti : un toucher (la page), A / ✕ (manettes.js), Entrée, Espace, D ou Échap
  const clavierRalenti = (e) => { if (simGelee(RL) && !e.repeat && ['Enter', ' ', 'd', 'D', 'Escape'].includes(e.key)) passer(); };
  // (15/12, en ligne) passer le ralenti le passe aussi chez l'autre : personne n'attend l'autre devant une image figée
  function passer(distant = false) { if (!simGelee(RL)) return; passerRalenti(RL); if (ligne && !distant) ligne.envoyer({ t: 'passer' }); }
  addEventListener('keydown', clavierRalenti);
  manettes.surPasser = () => passer();

  // ── la qualité adaptative : d'abord la définition (0,7 au plus bas), puis, si les images restent lentes, le halo,
  // puis les fibres du gazon et les flashs, puis les sièges vides ; tout revient quand les images redeviennent rapides ──
  const fibres = pl.scene.getObjectByName('gazon_fibres'), sieges = pl.scene.getObjectByName('sieges');
  const couches0 = fibres?.count ?? 0;
  // (14/12 nuit) deux crans de plus pour les machines lentes : 4 = plus d'anticrénelage et la définition peut descendre à
  // la moitié ; 5 = une image dessinée sur deux (la simulation, elle, ne ralentit jamais). Le mode borne les crans :
  // leger part du cran 4 et n'en remonte pas, eleve reste au cran 0 en pleine définition.
  const NIVEAU_MAX = 5;
  let niveau = 0;
  const plancher = () => (mode === 'leger' ? 4 : 0);
  const echelleMin = () => (niveau >= 4 ? 0.5 : 0.7);
  function poserNiveau(n) {
    niveau = clamp(n, 0, NIVEAU_MAX);
    if (pl.bloom) pl.bloom.enabled = niveau < 1;
    if (fibres) fibres.count = niveau >= 2 ? Math.min(3, couches0) : couches0;
    if (pl.flashs) pl.flashs.visible = niveau < 2;
    if (sieges) sieges.visible = niveau < 3;
    if (pl.fxaa) pl.fxaa.enabled = niveau < 4;
  }
  /** Le mode d'affichage : auto, leger, normal, eleve. Appliqué tout de suite pour ce qui peut l'être ; le plateau lui-même (gazon, ombres) change au prochain chargement. */
  function poserMode(v) {
    if (!MODES.includes(v)) return;
    mode = v; ecrireMem('bola27.qualite', v); etat.qualite = v;
    if (v === 'eleve') { poserNiveau(0); if (echelle !== 1) { echelle = 1; taille(); } }
    else if (v === 'leger') { poserNiveau(Math.max(niveau, 4)); if (echelle > 0.75) { echelle = 0.75; taille(); } }
    else if (niveau > 3) poserNiveau(0);
    compte = 0; signaler();
  }

  // le départ : léger d'emblée en mode leger ; en auto, là où la machine en était restée au dernier match
  if (mode === 'leger') { poserNiveau(4); echelle = 0.75; taille(); }
  else if (mode === 'auto' && tenu && qualite !== 'jeu' && Number.isFinite(tenu.niveau) && Number.isFinite(tenu.echelle)) { poserNiveau(tenu.niveau); echelle = clamp(tenu.echelle, 0.5, 1); taille(); }

  // ── la boucle ──
  const horloge = new THREE.Timer();
  let raf = 0, moyenne = 16.7, compte = 0, avantMs = 0, imageN = 0, duree0 = 0;
  function adapter(ms) {
    const d = ms - avantMs; avantMs = ms;
    // (une image de plus d'une seconde : l'onglet revenait de l'arrière-plan ; avant le 14/12, toute image de plus de
    // 200 ms était écartée, et une machine à 4 images par seconde ne s'adaptait jamais)
    if (d <= 0 || d > 1000) return;
    moyenne = moyenne * 0.92 + d * 0.08; duree0 += d;
    if (mode === 'eleve' || renderer.xr.isPresenting) return;
    // (une décision toutes les 45 images, ou toutes les 1,2 s quand les images sont lentes)
    if (++compte < 45 && duree0 < 1200) return;
    if (compte < 6) return;
    duree0 = 0;
    const avant = niveau * 10 + echelle;
    let e = echelle;
    // (très lent : sous 22 images par seconde, la définition descend deux fois plus vite)
    if (moyenne > 24 && e > echelleMin()) e = Math.max(echelleMin(), e - (moyenne > 45 ? 0.2 : 0.1));
    else if (moyenne > 24 && niveau < NIVEAU_MAX) { poserNiveau(niveau + 1); compte = 0; }
    else if (moyenne < 15 && niveau > plancher() && compte >= 90) { poserNiveau(niveau - 1); compte = 0; }
    else if (compte >= 90) compte = 45;
    else if (moyenne < 15 && niveau === plancher() && e < (mode === 'leger' ? 0.75 : 1)) e = Math.min(1, e + 0.05);
    if (e !== echelle) { echelle = e; compte = 0; taille(); }
    // (ce que la machine tient, pour le prochain match : en mode auto seulement)
    if (mode === 'auto' && avant !== niveau * 10 + echelle) { ecrireMem('bola27.qualite.tenu', JSON.stringify({ niveau, echelle: +echelle.toFixed(2) })); }
  }

  let gele = false; // le banc fait avancer la simulation lui-même (avancer(n)) : la boucle ne fait que rendre
  function boucle(ms) {
    if (!enXR) raf = requestAnimationFrame(boucle);
    // (gelée par le banc : c'est avancer(n) qui fait les pas et le rendu)
    if (gele) return;
    adapter(ms);
    sauter = niveau >= 5 && (imageN++ & 1) === 1;
    horloge.update(ms);
    const dtReel = Math.min(0.25, horloge.getDelta());
    // les manettes : une lecture par image, avant les pas ; puis qui joue quelle équipe
    manettes.lire(ms / 1000, m());
    surveillerDemo(ms / 1000);
    lireClavier(ms / 1000);
    lireTactile(ms / 1000);
    majHumains();
    // plus aucune manette d'équipe branchée (batterie, câble) : la pause qu'elle avait mise se lève d'elle-même
    if (pause && pauseManette && manettes.rangees() === 0) poserPause(false);
    if (pause) { evenements(); majEtat(); rendre(0); return; }
    // le ralenti du but : quand la célébration a été vue, la simulation s'arrête et le tampon est relu
    if (RL.etat === 'pret' && m().phase === 'but' && m().phaseT < 0.62 && (!scene || banc.ralenti) && !gele) commencerRalenti();
    // (le banc qui fixe le pas des images, banc.pas, fixe aussi celui du ralenti : des captures au plan près)
    if (simGelee(RL)) { son.foule(0.3); lireRalenti(banc.pas > 0 ? banc.pas : dtReel); return; }
    if (ralentiFin > 0) { ralentiFin -= dtReel; if (ralentiFin <= 0) ralenti = 1; }
    let dtJeu = dtReel * ralenti;
    if (!gele) {
      if (banc.pas > 0) { avancerPas(boucleSim, Math.max(1, Math.round(banc.pas / PAS)), lireEntrees); dtJeu = banc.pas; }
      else if (ligne) avancerEnLigne(dtReel * ralenti);
      else avancer(boucleSim, dtReel, lireEntrees, ralenti);
    }
    evenements();
    majEtat();
    rendre(dtJeu);
    // (15/12) au city, pas de tribune : la rumeur de la foule devient celle d'un parc, presque rien
    son.foule(niveauFoule(m()) * (hippodrome ? 0.15 : 1));
  }
  /**
   * (15/12) Un match à deux en ligne (reseau/synchro.js) : des tours de deux pas ; un tour n'est joué que quand les
   * intentions des deux appareils sont là, sinon l'image attend (la caméra et l'affichage continuent). Un appareil en
   * retard sur l'autre rattrape un tour de plus par image.
   */
  function avancerEnLigne(dt) {
    const L = ligne, S = L.S, T = PAS_PAR_TOUR * PAS;
    L.acc += Math.min(0.25, dt);
    if (S.avance() > S.retard + 3) L.acc += T;
    let n = 0;
    while (L.acc >= T && n < 8) {
      if (!S.pret()) { L.attente += 1; L.acc = Math.min(L.acc, 2 * T); break; }
      S.annoncer(lireMienne(), m());
      const [a, b] = S.intentions(m());
      avancerPas(boucleSim, 1, [a, b]);
      for (let k = 1; k < PAS_PAR_TOUR; k++) pasSuivant(boucleSim, [sansAction(a), sansAction(b)]);
      S.fini(() => empreinte(m()));
      L.acc -= T; n++;
    }
    S.vider();
    boucleSim.alpha = clamp(L.acc / T, 0, 1);
  }
  function rendre(dtJeu) {
    poserTout(dtJeu);
    if (figurants) { balle.getWorldPosition(vFigurants); figurants.maj(dtJeu, m(), vFigurants.x, vFigurants.z); }
    peindreEcran(`${etat.noirs}-${etat.blancs}-${horlogeTexte(etat.reste)}`, etat.noirs, etat.blancs, horlogeTexte(etat.reste));
    majCamera(Math.max(dtJeu, 1 / 120));
    if (banc.rendu && !sauter) dessiner(performance.now() / 1000);
  }

  function taille() {
    // (une session WebXR fixe elle-même la taille de ses images)
    if (renderer.xr.isPresenting) return;
    [cw, ch, W, H] = dims();
    renderer.setSize(W, H, false);
    pl.composer.setSize(W, H);
    camera.aspect = cw / ch;
    camera.fov = cw > ch ? 34 : 60;
    camera.updateProjectionMatrix();
    kBalle = tailleBallon(cw, ch); balle.scale.setScalar(kBalle);
  }
  const ro = new ResizeObserver(taille);
  ro.observe(conteneur);
  taille();
  poserTout(0);
  poserFoyer(tele, 0, 0);
  {
    const I = vus[MOI].interp;
    const ang = I.cap + 0.35;
    cam.pos.set(I.x + Math.sin(ang) * 3.4, 1.75, I.z + Math.cos(ang) * 3.4);
    cam.regard.set(I.x, 1.45, I.z);
    Object.assign(tele.pos, { x: cam.pos.x, y: cam.pos.y, z: cam.pos.z }); Object.assign(tele.regard, { x: cam.regard.x, y: cam.regard.y, z: cam.regard.z });
  }
  surProgres(1);
  raf = requestAnimationFrame(boucle);
  signaler();

  /** Un nouveau monde (graine), avec ou sans humain (banc.auto). */
  function nouveauMonde(g = graine, { auto = banc.auto, presents = null } = {}) {
    graine = g;
    monde0 = creerMonde({ graine: g, duree, humains: auto ? [false, false] : [true, false], aides: auto ? [0, 0] : [1, 0], presents, tactiques: banc.auto || presents ? null : tactiquesTirees, terrain, force });
    boucleSim = creerBoucle(monde0);
    banc.stats = monde0.stats;
    ralenti = 1; ralentiFin = 0; cam.buteur = null; scene = null;
    if (simGelee(RL)) finirRalenti();
    RL.etat = 'direct'; viderTampon(tampon); marques.vider(); filet?.vider(); impacts.vider();
    return monde0;
  }

  /** (lot B) « IA contre IA » depuis l'écran d'attente ou la fin : un nouveau match où l'IA joue les deux équipes. */
  function lancerDemo() {
    sortirLigne();
    nouveauMonde(graine + 1, { auto: true });
    manettes.mode('match');
    avecManettes = !!(manettes.equipes()[0] || manettes.equipes()[1]);
    etat.manettes = avecManettes;
    pouce.utilise = false; pause = false; etat.pause = false;
    clavier.utilise = false;
    entrerDemo();
    demarrerMonde(m(), { intro: true, reduit, dureeIntro: dureeIntro() });
    etat.message = null; etat.buteur = null; derniereSeconde = -1;
    etat.tactique = libelleTactique([0, 1], ++numTactique);
    majEtat(); signaler();
  }

  // ── (15/12) à deux en ligne ──
  /** Quitte le mode en ligne : cet appareil rejoue les Noirs, sans miroir. */
  function sortirLigne() {
    if (!ligne && moi === 0 && !miroir) return;
    ligne = null; moi = 0; MOI = 4; poserMiroir(false); etat.enLigne = null;
  }
  /**
   * Lance un match en ligne : la même graine et le même terrain des deux côtés ; equipe 0 (l'hôte, les Noirs) ou 1
   * (l'invité, les Blancs) ; retard en tours de 1/60 s ; envoyer(o) vers l'autre appareil.
   */
  function lancerEnLigne({ graine: g, equipe, retard, envoyer }) {
    sortirLigne();
    // (15/12, Sabri après l'essai sur iPhone et iPad : « ça inverse les côtés pour les deux joueurs […] faut qu'on ait
    // limite le même écran ») plus de miroir : les deux appareils voient le même terrain, de la même tribune
    moi = equipe === 1 ? 1 : 0; MOI = moi === 0 ? 4 : 9; poserMiroir(false);
    demo = false; etat.demo = false; demoFin = 0;
    nouveauMonde(g);
    changerHumains(m(), [true, true], [1, 1]);
    ligne = { S: creerSynchro({ moi, retard, envoyer: (o) => envoyer(o) }), acc: 0, attente: 0, envoyer };
    manettes.mode('match');
    avecManettes = !!manettes.equipes()[moi];
    etat.manettes = avecManettes;
    pouce.utilise = false; pause = false; etat.pause = false;
    clavier.utilise = false; oublier(cmdClavier); oublier(cmdTactile); oublierLecteur(lecteurPouce);
    // (la durée de l'intro est la même des deux côtés : « Réduire les animations » ne l'abrège pas en ligne)
    demarrerMonde(m(), { intro: true, reduit: false, dureeIntro: dureeIntro() });
    etat.message = null; etat.buteur = null; derniereSeconde = -1; etat.tactique = null;
    etat.enLigne = { equipe: moi };
    // la caméra se pose tout de suite de ce côté du terrain
    poserFoyer(tele, 0, 0);
    majEtat(); signaler();
  }

  return {
    /** (15/12) à deux en ligne : lancer, recevoir ce que l'autre appareil envoie, quitter, l'état de la synchro */
    enLigne: {
      lancer: (o) => lancerEnLigne(o),
      recevoir(o) {
        if (!o) return;
        if (o.t === 'pause') poserPause(!!o.v, false, true);
        else if (o.t === 'passer') passer(true);
        else ligne?.S.recevoir(o);
      },
      quitter() { const avait = !!ligne; sortirLigne(); if (avait) { nouveauMonde(graine + 1); pause = false; etat.pause = false; ralenti = 1; majEtat(); signaler(); } },
      get etat() { return ligne ? { tour: ligne.S.tour, retard: ligne.S.retard, attente: ligne.attente, desaccords: ligne.S.desaccords } : null; },
    },
    /** (15/12) l'accueil en salon : { equipe, pote } (ton camp, ton pote est-il là), ou null pour l'ancien accueil */
    vitrine(o) { vitrine = o ? { equipe: o.equipe === 1 ? 1 : 0, pote: !!o.pote } : null; if (!vitrine && etat.plus) { etat.plus = null; signaler(); } },
    /** (bola-app#32, lot B) « IA contre IA » : depuis l'attente ou la fin, un nouveau match ; en pause, l'IA prend les deux
     *  équipes du match en cours (et la pause se lève). Une manette, une touche ou un toucher reprend la main. */
    demo() {
      if (m().phase === 'attente' || m().phase === 'fin') { lancerDemo(); return; }
      entrerDemo(); poserPause(false);
      etat.tactique = libelleTactique([0, 1], ++numTactique); signaler();
    },
    /** (lot B) reprendre la main pendant « IA contre IA » (le bouton de la pause) */
    reprendreMain() { quitterDemo(); poserPause(false); },
    /** (14/12 nuit) le mode d'affichage : 'auto' | 'leger' | 'normal' | 'eleve' */
    qualite(v) { poserMode(v); },
    /** Le match : avec les manettes rangées dans l'écran Manettes (s'il y en a), sinon au pouce. */
    demarrer() {
      sortirLigne();
      if (m().phase !== 'attente') nouveauMonde(graine + 1);
      demo = false; etat.demo = false; demoFin = 0;
      manettes.mode('match');
      avecManettes = !!(manettes.equipes()[0] || manettes.equipes()[1]);
      etat.manettes = avecManettes;
      pouce.utilise = false; pause = false; etat.pause = false;
      clavier.utilise = false; oublier(cmdClavier); oublierLecteur(lecteurPouce);
      majHumains();
      demarrerMonde(m(), { intro: true, reduit, dureeIntro: dureeIntro() });
      etat.message = null; etat.buteur = null; derniereSeconde = -1;
      // (lot B) au coup d'envoi, le plan de chaque équipe de l'IA (celui de l'humain se choisit à la croix)
      const ia = [0, 1].filter((e) => !m().humains[e]);
      etat.tactique = ia.length ? libelleTactique(ia, ++numTactique) : null;
      majEtat(); signaler();
    },
    /** L'écran Manettes ouvert (salon) ou fermé (repos) ; abonner / instantane pour l'écran (manettes.tsx). */
    salon(ouvert) { manettes.mode(ouvert ? 'salon' : 'repos'); },
    /** Lever la pause (le voile de pause est touchable : au doigt, à la souris) */
    reprendre() { poserPause(false); },
    /** (14/12) Mettre en pause (le bouton des commandes tactiles) */
    pause() { poserPause(true); },
    /** Passer le ralenti du but (un toucher sur l'écran pendant le ralenti) */
    passer() { passer(); },
    manettes: { abonner: manettes.abonner, instantane: manettes.instantane, reconnues: manettes.reconnues },
    /** (14/12) les commandes tactiles : l'état qu'écrit la page (entrees/tactile.js) */
    tactile,
    /** (14/12) la réalité augmentée : possible(), entrer(racine, mode), sortir(), poser(), replacer(), zoom(f), abonner(f) */
    ar: ar.api,
    /**
     * (15/12, Sabri : « quand on filme le mec, mettre son nom au-dessus […] avec leur niveau », dans les cinématiques
     * seulement) Les profils des deux camps (nom d'utilisateur, niveau, grade : tirés de la graine tant que l'app ne
     * les donne pas) et, à chaque image, l'étiquette du buteur : remplit o { on, x, y (fractions de l'écran, au-dessus
     * de sa tête), e (son équipe) } pendant la célébration et le ralenti du but ; on = false le reste du temps.
     */
    profils,
    /** (17/12) les dix fiches des cartes (Noirs G D L R A, puis Blancs), et leurs portraits pris dans le match */
    joueursProfils,
    portraits: (j) => portraits.prendre(j),
    /** (17/12) le joueur que tient cet appareil (son index), pour la carte « toi » */
    get moi() { return MOI; },
    etiquette(o) {
      const M = m(), j = etat.ralenti ? RL.info?.j : M.phase === 'but' ? cam.buteur : null;
      const R0 = j != null ? vus[j]?.perso.racine : null;
      o.on = false;
      if (!R0 || !R0.visible || ar.actif) return o;
      const tete = vus[j].perso.os?.head;
      if (tete) { tete.getWorldPosition(w); w.y += 0.36; } else { R0.getWorldPosition(w); w.y += 2.05; }
      w.project(camera);
      if (w.z > 1 || Math.abs(w.x) > 1.05 || Math.abs(w.y) > 1.05) return o;
      o.on = true; o.x = (w.x + 1) / 2; o.y = (1 - w.y) / 2; o.e = M.joueurs[j].e; o.j = j;
      return o;
    },
    /** (14/12) la mini-carte : remplit o (x, z de chaque joueur dans le repère du jeu, son équipe, le joueur tenu, la balle) */
    carte(o) {
      const M = m(); o.n = 0;
      for (const j of M.joueurs) { if (j.absent) continue; const k = o.n++; o.x[k] = j.p.x; o.z[k] = j.p.z; o.e[k] = j.e; o.g[k] = j.gardien ? 1 : 0; o.moi[k] = M.humains[j.e] && M.controle[j.e] === j.i ? 1 : 0; }
      o.bx = M.balle.p.x; o.bz = M.balle.p.z;
      // (15/12, en ligne) l'invité voit le terrain retourné : la mini-carte aussi
      if (miroir) { for (let k = 0; k < o.n; k++) { o.x[k] = -o.x[k]; o.z[k] = -o.z[k]; } o.bx = -o.bx; o.bz = -o.bz; }
      return o;
    },
    /** (14/12) la jauge de la touche chargée au tactile, de 0 à 1 */
    jaugeTactile: () => (tactileJoue() ? cmdTactile.p : 0),
    // banc d'essai (?banc) : l'état, la graine, des pas exacts, l'empreinte, les scénarios de capture
    _test: {
      etat, banc, reperes, fleches, pouce, manettes, clavier, cmdClavier, tactile, cmdTactile,
      get pause() { return pause; },
      get demo() { return demo; },
      get monde() { return m(); },
      get joueurs() { return m().joueurs; },
      get b() { return m().balle; },
      get humain() { return m().controle[0]; },
      get graine() { return graine; },
      get vus() { return vus; },
      /** (14/12) une lecture des commandes tactiles à l'heure t (s), comme le fait la boucle à chaque image */
      lireTactile: (t) => lireTactile(t),
      frapper: (dx, dy, f) => pouce.surLancer(dx, dy, f),
      toucher: () => pouce.surTouche(),
      /** le coup d'envoi tout de suite, sans l'intro ; avec une graine (et l'IA des deux côtés si banc.auto) */
      lancer: (g = graine) => { nouveauMonde(g); demarrerMonde(m(), { intro: false }); etat.message = null; derniereSeconde = -1; majEtat(); signaler(); },
      /** n pas exacts de simulation, puis un rendu ; la boucle n'avance plus seule tant que geler(true) */
      avancer: (n = 1) => { sauter = false; avancerPas(boucleSim, n, lireEntrees); evenements(); majEtat(); rendre(n * PAS); return m().pas; },
      geler: (v = true) => { gele = v; },
      empreinte: () => empreinte(m()),
      /** (lot 4) le ralenti du but, la qualité adaptative, les effets */
      get ralenti() { const P = RL.liste?.[RL.plan]; return { etat: RL.etat, plan: RL.plan, nom: P?.nom ?? null, u: P ? RL.tPlan / P.ecran : 0, images: tampon.n, de: tampon.n ? tampon.t[tampon.debut] : null }; },
      passer: () => passerRalenti(RL),
      qualite: (n) => { if (n != null) poserNiveau(n); return { niveau, echelle, mode, reglage: qualite, moyenne }; },
      ombres, marques, filet, son, plateau: pl, camera,
      /** (14/12 nuit) le créateur de têtes, pour les planches de contrôle */
      tetePate: TetePate, teteKit: TeteKit,
      /** un scénario de sim/scenarios.js : placements et intentions scriptées, rejouables au pas près */
      scenario: (nom, g) => {
        const S = SCENARIOS[nom];
        if (!S) throw new Error(`scénario inconnu : ${nom}`);
        const M = nouveauMonde(g ?? S.graine ?? 1, { auto: false, presents: S.presents ?? null });
        demarrerMonde(M, { intro: false });
        scene = S.creer(M);
        majEtat(); signaler();
        // la caméra se pose tout de suite sur l'action (pas de travelling depuis l'ancienne place)
        const b = M.balle; poserFoyer(tele, b.p.x, b.p.z);
        return { pas: S.pas ?? 0 };
      },
      /** un plan fixe (repère du jeu) pour les captures ; camera(null) rend la caméra de la télé */
      camera: (pos, regard) => { cam.fixe = pos ? { pos, regard } : null; },
      /** (bola-app#32, lot B) un point du jeu (x, y, z) à l'écran (px CSS du conteneur), pour annoter les captures */
      projeter: (x, y, z) => { const v = versMondeJeu({ x, y, z }, new THREE.Vector3()).project(camera); return { x: ((v.x + 1) / 2) * cw, y: ((1 - v.y) / 2) * ch, devant: v.z < 1 }; },
    },
    detruire() {
      detruit = true;
      decor?.liberer();
      ar.detruire();
      renderer.setAnimationLoop(null);
      cancelAnimationFrame(raf);
      removeEventListener('keydown', clavierPause);
      removeEventListener('keydown', clavierRalenti);
      renderer.domElement.removeEventListener('pointerdown', toucherDemo);
      son.detruire(); ombres.liberer(); marques.liberer(); filet?.liberer(); impacts.liberer();
      ro.disconnect();
      pouce.detruire();
      clavier.detruire();
      manettes.detruire();
      for (const v of vus) v.perso.liberer();
      pl.composer.dispose?.();
      renderer.dispose();
      // (correctifs #26 : le contexte WebGL rend sa mémoire tout de suite, sans attendre le ramasse-miettes)
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
