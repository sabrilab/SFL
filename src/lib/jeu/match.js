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
//   coup sec vers le haut ou le bas avec la balle : un dribble, de ce côté ; sans la balle, vers le porteur : le tacle glissé
//   second doigt     (lot 3) le stick droit des gestes techniques, comme à la manette (entrees/geste-stick.js) ;
//                    touché sans bouger : un dribble tiré au hasard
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
import { SALON } from './joueur-sculpte.js';
import { creerPoseAccueil } from './rendu/pose-accueil.js';
import { creerPersonnage, corpsEntier } from './personnage.js';
import { matiere } from './rendu/materiaux.js';
import { reglerCapsules } from './rendu/lumiere.js';
import { creerRegime } from './rendu/regime.js';
import { frugal } from './rendu/frugal.js';
import { creerPouce } from './pouce.js';
import { creerAnimateur } from './rendu/animateur.js';
import { CADENCE, creerCadence, demande, nouvelleImage, parMetre } from './rendu/cadence.js';
import { demarcheDe } from './rendu/demarche.js';
import { etatAnim } from './rendu/etat.js';
import { creerMonde, demarrer as demarrerMonde, empreinte } from './sim/monde.js';
import { creerBoucle, avancer, avancerPas, pasSuivant, couper, joueurInterpole, balleInterpolee, instantAffiche } from './sim/boucle.js';
import { creerSynchro, sansAction, PAS_PAR_TOUR } from './reseau/synchro.js';
import { BALLON, PAS, butDe } from './sim/constantes.js';
import { FETE, FINS } from './sim/fete.js';
import { FINAL } from './sim/final.js';
import { PAUSE, milieuPause } from './sim/pause.js';
import { porteur, ciblePasse } from './sim/gestes.js';
import { ordonner, souffleDe } from './sim/effectif.js';
import { intentionVide } from './sim/ia.js';
import { temperament } from './sim/caractere.js';
import { SCENARIOS } from './sim/scenarios.js';
import { creerEcole } from './rendu/ecole-vue.js';
import { regarder } from './rendu/regard.js';
import { poserVisage } from './rendu/visage.js';
import { VISAGE } from './visage-bola.js';
import { chargerMesuresUrl } from './sim/clips.js';
import { changerHumains } from './sim/monde.js';
import { creerManettes, EFFETS } from './entrees/manettes.js';
import { gardienPossible } from './sim/main-gardien.js';
import { creerCommande, lireManette, intentionDe, oublier, enAttaque, modificateur, modificateursDe, phaseDe, libreSol } from './entrees/commande.js';
import { creerClavier, creerEtatClavier, etatDepuisTouches } from './entrees/clavier.js';
import { creerTactile, etatTactile, relacher } from './entrees/tactile.js';
import { creerLecteur, oublierLecteur, lireGesteStick } from './entrees/geste-stick.js';
import { garderSens, versEcran, versTerrain } from './entrees/cadre.js';
import { ARBITRE_TELE, CADRES_FETE, CHECK_TELE, CORNER_TELE, COUPE_TELE, MAIN_TELE, PAUSE_TELE, PLAN2, creerCameraTele, duelPresDuBut, majCameraTele, peutSePoser, poserFoyer, quiSuivre, secondPlan, tailleBallon } from './rendu/camera.js';
import { creerTampon, enregistrer, lireTampon, lireQuelques, creerRalenti, armerRalenti, choisirPlans, suivreRalenti, lancerRalenti, simGelee, passerRalenti, avancerRalenti, dureeRalenti, viderTampon } from './rendu/ralenti.js';
import { cameraPlan, fovPlan, retenirTir, decrireBut } from './rendu/ralenti-plans.js';
import { creerOmbres, creerMarques, creerFilet } from './rendu/effets.js';
import { creerMiettes } from './rendu/miettes.js';
import { creerCorpsACorps } from './rendu/corps-a-corps.js';
import { creerEnjamber } from './rendu/enjamber.js';
import { creerChoc, creerPeau, creerTrace } from './rendu/ballon-choc.js';
import { creerChute } from './rendu/chute.js';
import { creerVisee } from './rendu/visee.js';
import { creerSon, planSons, niveauFoule } from './rendu/son.js';
import { hasard, normaliserApparence, tirerApparence } from './tete-pate.js';
import * as TetePate from './tete-pate.js';
import * as TeteKit from './tete-kit.js';
import { POLICE_SCORE, POLICES } from './police.js';
import { creerAR } from './rendu/ar.js';
import { PLANS, STYLES } from './sim/tactique.js';
import { LIEUX, lieuDe } from './sim/lieux.js';
import { toileBallonBola } from './rendu/ballon-bola.js';
import { creerFigurants } from './rendu/figurants.js';
import { creerArbitre, SIFFLE } from './rendu/arbitre.js';
import { loin, vuDeLoin } from './rendu/loin.js';

const R = BALLON.R;
const PX = DIM.Tl / 2 - R;
const clamp = THREE.MathUtils.clamp;
const vibrer = (m) => { try { if (document.visibilityState === 'visible') navigator.vibrate?.(m); } catch {} };

/**
 * (15/12) Le ballon BOLA, celui du site : douze panneaux en pétale, le logo sur une face, le symbole au dos
 * (rendu/ballon-bola.js). Le ballon est un groupe (position et rotation de la simulation) ; dedans, sa peau, qui s'écrase aux chocs
 * (rendu/ballon-choc.js).
 */
function creerBallon(fin = true, logos = null) {
  const c = toileBallonBola(fin ? 1024 : 512, logos);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const peau = new THREE.Mesh(new THREE.SphereGeometry(R, fin ? 40 : 28, fin ? 28 : 18), matiere(new THREE.MeshStandardMaterial({ map: t, metalness: 0 }), 'ballon'));
  const balle = new THREE.Group();
  balle.add(peau); balle.userData.peau = creerPeau(peau.geometry);
  return balle;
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
/**
 * (24/12) Le coup franc filmé de derrière le tireur (rendu/camera.js, COUP_FRANC_TELE), dès que chacun est à sa place (sim/monde.js, installer) et que
 * l'arbitre n'est plus à l'écran ; la balle partie, la caméra revient en tribune tant après qu'on sait (arrêtée, déviée, dehors), plus tôt pour une
 * passe, au plus tard à max ; après un corner, tant après la frappe (s).
 */
const TIR_VU = { apres: 0.5, passe: 0.2, max: 2.6, corner: 0.12 };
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
 * @param {{ terrain?: 'salle' | 'hippodrome' | 'futsal' | 'plage', apparences?: any[] | null, photo?: string | null, surEtat?: (etat: any) => void, reduit?: boolean, duree?: number, surProgres?: (p: number) => void, surSalon?: () => void, surDemarrer?: () => void, surTouches?: (marque: string) => void, surPanneau?: () => void, arreter?: () => boolean }} [options]
 *   photo : ta photo du studio ; surEtat : le tableau (HUD) ; reduit : « Réduire les animations » ; duree : en secondes ;
 *   surSalon : une manette demande l'écran Manettes (A / ✕ ou Menu avant le match) ; surDemarrer : Menu / Options
 *   dans l'écran Manettes ; surPanneau : Vue / Share en match (bola-app#32, lot C : masquer ou montrer le panneau des touches) ;
 *   (22/12) equipes : qui joue, sept par équipe (equipes.js), avec leurs stats ; allure(fiche) : l'apparence d'un joueur, une
 *   promesse (null : un joueur inventé la tire de son nom, un vrai garde un visage neutre) ; miTemps : deux mi-temps. Sans
 *   equipes (le banc d'essai), dix joueurs pareils, sans banc. Au salon, equipes(…) en change sans recharger le stade.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function creerMatch(conteneur, { profils: profilsDonnes = null, equipes = null, allure = null, miTemps = false, apparences = null, photo = null, surEtat = () => {}, reduit = false, duree = 150, surProgres = () => {}, surSalon = () => {}, surDemarrer = () => {}, surTouches = () => {}, surPanneau = () => {}, arreter = () => false, terrain = 'salle', mission = null } = {}) {
  // (15/12, Sabri : « tu le fais à l'hippodrome de Marcq […] le terrain city ») deux décors : le plateau BOLA (salle) et le
  // city de l'hippodrome de Marcq (plateau-hippodrome.js : le même terrain, des barrières basses, la balle sort par-dessus)
  // (29/12, Bola : « une map en salle de futsal, une map de beach soccer […] ça fera 4 ») quatre lieux, et ce qu'ils ont de différent
  // (sim/lieux.js) ; chaque décor est un fichier à part, chargé seulement quand on y joue
  const lieu = lieuDe(terrain), LIEU = LIEUX[lieu], hippodrome = lieu === 'hippodrome';
  // (22/12, le mode histoire) mission : { ville, lat, lon (le décor : la vraie ville autour du terrain), tenues, force
  // (l'équipe d'en face), feminine, camps (les noms des deux équipes) } ; sans mission, le match de toujours
  const { tenues = ['noirs', 'blancs'], force = 1, feminine = false, camps = ['NOIRS', 'BLANCS'] } = mission ?? {};
  if (mission) await import('./aventure/tenues.js');
  // l'arrivée au city (l'intro) : du parking au terrain, puis le coup d'envoi
  const DUREE_ARRIVEE = 7.5;
  // (17/12, Sabri : « au début, un truc un peu comme ils font à la télé ») au plateau, l'habillage de la diffusion
  // (compositions en cartes de l'app, le duel, le coup d'envoi : page.tsx, ./diffusion.tsx) : l'intro dure 6,6 s
  const DUREE_HABILLAGE = 6.6;
  const dureeIntro = () => (LIEU.arrivee ? DUREE_ARRIVEE : DUREE_HABILLAGE);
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
  // ce que la machine a tenu au dernier match en mode auto : { cran, frugal, moitie } (rendu/regime.js). (25/12) Ce que l'ancienne règle avait
  // gardé (bola27.qualite.tenu) ne se relit pas : un iPhone en économie d'énergie y était noté comme une machine à bout, pour de bon
  let tenu = null; try { tenu = JSON.parse(lireMem('bola27.regime') || 'null'); } catch { tenu = null; }
  const [cw0, ch0] = [conteneur.clientWidth || 1, conteneur.clientHeight || 1];
  const souris = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches && !matchMedia('(pointer: coarse)').matches;
  const petit = Math.min(cw0, ch0) < 600, coeurs = navigator.hardwareConcurrency || 4, memoire = navigator.deviceMemory || 4;
  const faible = coeurs <= 2 || memoire <= 2 || (tenu && (tenu.cran >= 5 || tenu.moitie));
  const puissant = souris && Math.min(cw0, ch0) >= 700 && coeurs >= 8 && !(tenu && (tenu.cran > 0 || tenu.frugal > 0));
  const qualite = voulue === 'tel' ? 'jeuTel' : voulue === 'plein' ? 'jeuPlein' : voulue === 'ultra' ? 'jeuUltra'
    : mode === 'leger' ? 'jeu'
    : mode === 'eleve' ? (petit ? 'jeuTel' : coeurs >= 8 ? 'jeuUltra' : 'jeuPlein')
    : mode === 'normal' ? (petit ? 'jeuTel' : 'jeuPlein')
    : faible ? 'jeu' : petit ? 'jeuTel' : puissant ? 'jeuUltra' : 'jeuPlein';
  const pr = Math.min(window.devicePixelRatio || 1, qualite === 'jeuUltra' || (mode === 'eleve' && petit) ? 2 : qualite === 'jeu' ? (petit ? 1.25 : 1) : 1.5);
  let echelle = 1; // la définition adaptative
  // (30/12, l'accueil posé à côté de l'image de Bola : son joueur y était dessiné à la moitié de la définition d'un iPhone, le col crénelé, « SFL » et
  // « BOLA » illisibles) à l'accueil, un joueur ou deux et rien qui court : jusqu'à 2,5 points par point d'écran, 2,2 millions de pixels au plus. Si les
  // images traînent (une sur trois au-delà de 40 ms), un palier de moins, et la page s'en souvient ; le match, lui, garde son régime.
  const NET = { paliers: qualite === 'jeu' ? [1] : [2.5, 2, 1], palier: 0, actif: false, n: 0, lentes: 0, avant: 0 };
  const gainNet = (w, h) => Math.max(1, Math.min(NET.paliers[NET.palier], window.devicePixelRatio || 1, Math.sqrt(2.2e6 / (w * h))) / pr);
  const dims = () => {
    const w = conteneur.clientWidth || 1, h = conteneur.clientHeight || 1, k = pr * (NET.actif ? gainNet(w, h) : echelle);
    return [w, h, Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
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
  const creerDecor = lieu === 'hippodrome' ? (await import('./plateau-hippodrome.js')).creerHippodrome : lieu === 'futsal' ? (await import('./plateau-futsal.js')).creerFutsal
    : lieu === 'plage' ? (await import('./plateau-plage.js')).creerPlage : creerPlateau;
  const pl = await creerDecor(renderer, { qualite, base: '/jeu/plateau/', largeur: W, hauteur: H });
  await mesures;
  // (29/12) on a choisi une autre map pendant que celle-ci se chargeait : on s'arrête là, et la carte graphique reprend sa mémoire. Avant, les
  // deux se chargeaient jusqu'au bout, l'une pour rien, et un téléphone tenait deux stades à la fois
  const renoncer = (corps = []) => {
    if (!arreter()) return;
    for (const c of corps) c?.perso?.liberer();
    pl.image.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    throw new DOMException('une autre map', 'AbortError');
  };
  renoncer();
  const decor = mission?.ville && hippodrome ? await (await import('./aventure/decor-match.js')).poserVille(pl, mission, { fin: qualite === 'jeuPlein' || qualite === 'jeuUltra' }) : null;
  if (decor) pl.arrivee = decor.arrivee;
  surProgres(0.4);
  if (pl.lyres && reduit) pl.lyres.visible = false;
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

  // le tableau d'affichage sur les quatre faces du cube suspendu. (25/12) Une toile et une texture pour les quatre, et seulement où il y a un cube (à
  // Marcq, il n'y en a pas) ; sur un téléphone, 640 de large : le cube n'y dépasse jamais 500 pixels
  const facesCube = ['ecranN', 'ecranS', 'ecranE', 'ecranO'].map((k) => pl.emplacements[k]).filter(Boolean);
  const ecran = facesCube.length ? document.createElement('canvas') : null, kEcran = qualite === 'jeuTel' || qualite === 'jeu' ? 0.625 : 1;
  if (ecran) { ecran.width = 1024 * kEcran; ecran.height = 576 * kEcran; }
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
  const logoCube = facesCube[0]?.texture; // (le logo que le décor y avait mis, 1920 × 1080 : il ne servira plus)
  facesCube.forEach((e, i) => e.poser(i ? facesCube[0].texture : ecran)); logoCube?.dispose();
  let ecranTexte = '', ecranPeint = '', ecranDit = null;
  /**
   * Ce que dit le tableau. (25/12) Il n'est repeint, et envoyé à la carte graphique, que si une de ses faces va être dessinée : la caméra du match est sous
   * le cube, qui n'est pas dans l'image, et il coûtait chaque seconde quatre toiles de 1024 × 576. Quand il y revient, il est à l'heure dès cette image-là.
   */
  function peindreEcran(texte, noirs, blancs, horloge) {
    if (texte === ecranTexte || !ecran) return;
    ecranTexte = texte; ecranDit = { noirs, blancs, horloge };
  }
  function repeindreEcran() {
    if (ecranPeint === ecranTexte) return;
    ecranPeint = ecranTexte;
    const { noirs, blancs, horloge } = ecranDit, g = ecran.getContext('2d');
    g.setTransform(kEcran, 0, 0, kEcran, 0, 0);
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
    facesCube[0].texture.needsUpdate = true;
  }
  // (three prévient la matière juste avant de la dessiner, une fois sûr que l'objet est dans l'image)
  for (const e of facesCube) for (const M of e.materiaux) M.onBeforeRender = repeindreEcran;


  // ── les joueurs (l'état de jeu est dans la simulation ; ici, leur corps à l'écran) ──
  const ROLES = ['G', 'D', 'L', 'R', 'A'];
  // (17/12) les numéros au dos du maillot de la ligue (maillot.js) : gardien 1, défenseur 4, côtés 7 et 10, attaquant 9
  const NUMEROS = { G: 1, D: 4, L: 7, R: 10, A: 9 };
  // (14/12, Sabri : « des joueurs différents […] générés aléatoirement », puis une API choisira selon la photo du joueur)
  // l'apparence de chaque joueur (tete-pate.js) : celles données à creerMatch (dix, dans l'ordre Noirs G D L R A puis
  // Blancs), sinon tirées au hasard à chaque match ; ?tetes=0 garde le footballeur d'origine
  const sansTetes = new URLSearchParams(location.search).get('tetes') === '0';
  const tirage = hasard((Math.random() * 2 ** 32) >>> 0);
  const { auFeminin } = feminine ? await import('./aventure/tenues.js') : {};
  // (22/12, Bola : « mettre des vrais noms de joueurs […] avec leur caractère », « voir la composition ») les fiches de
  // l'effectif : [équipe][joueur], dans l'ordre des places du coup d'envoi puis le banc ; null sans équipes données
  const enFiches = (eq) => eq?.map((E, e) => E.map((p, i) => ({ ...p, e, i, temperament: temperament(p.stats, p.poste) }))) ?? null;
  let fiches = enFiches(equipes);
  const apparencesMatch = fiches ? [] : specsApparences(apparences, sansTetes, tirage);
  if (auFeminin) apparencesMatch.forEach((a, k) => { if (a && !apparences?.[k]) auFeminin(a, k); });
  const graineDuNom = (n) => { let h = 2166136261; for (const c of n) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
  const specs = [];
  for (const e of [0, 1]) for (const role of ROLES) specs.push({ e, role });
  let charges = 0;
  /**
   * Le corps d'un joueur : tous sont le footballeur de Sabri, en tenue de leur camp ; son visage, son nom et son numéro au
   * dos. Le gardien a ses gestes à lui : un joueur de champ mis au but, ou l'inverse, a un second corps.
   */
  async function faireCorps(e, i, gardien, F = fiches) {
    const P = F?.[e][i], k = e * ROLES.length + i;
    let apparence = apparencesMatch[k] ?? null;
    if (P && !sansTetes) {
      const donnee = await allure?.(P).catch(() => null);
      // un joueur inventé tire son visage de son nom, donc le même à chaque match ; à un vrai, on n'en invente pas
      apparence = donnee ? normaliserApparence(donnee) : P.qui === 'invente' ? tirerApparence(hasard(graineDuNom(P.nom))) : normaliserApparence({});
      if (auFeminin && !donnee) auFeminin(apparence, k);
    }
    const perso = await creerPersonnage({
      modele: 'footballeur', tenue: tenues[e], tete: null, peau: null, numero: P ? P.numero : NUMEROS[ROLES[i]], nom: P && P.nom !== 'Toi' && P.nom !== 'Ton pote' ? P.nom : null,
      nouveau: true, apparence, teteFine: qualite !== 'jeuTel' && qualite !== 'jeu',
      // (bola-app#26 : player2, keeper2, celeb2, les clips de tools/jeu-anims.mjs)
      // (bola-app#32, lot A2 : le gardien prend aussi les cycles de course du joueur, pour marcher et courir quand il sort
      // ou revient sur sa ligne ; le paquet est déjà chargé pour les joueurs de champ ; player3 : le saut par-dessus un tacle ;
      // player4 : la marche, le trot, les attentes ; player5 : le demi-tour en pleine course, l'arrêt de l'autre pied)
      packs: gardien ? ['keeper', 'keeper2', 'player', 'player2', 'player3', 'player4', 'player5', 'celeb', 'celeb2'] : ['player', 'player2', 'player3', 'player4', 'player5', 'celeb', 'celeb2'],
    });
    // (22/12 : leur ombre vient des capsules, rendu/capsules.js, dans les deux stades ; la carte d'ombre est au décor seul)
    perso.racine.traverse((o) => { o.castShadow = false; });
    await vuDeLoin(perso.racine);
    const os = [];
    perso.corps.traverse((o) => { if (o.isBone) os.push(o); });
    perso.racine.visible = false;
    monde.add(perso.racine);
    const animer = () => creerAnimateur(perso, { gardien, reduit, versMonde3: (v, out) => versMondeDir(v, out), demarche: P ? demarcheDe({ nom: `${P.nom} ${P.numero}`, stats: P.jeu ?? P.stats, taille: perso.taille ?? 1 }) : null });
    const debout = [perso.corps, ...os].map((o) => ({ o, p: o.position.clone(), q: o.quaternion.clone() })), c = { i, perso, os, anim: animer() };
    c.refaire = () => { for (const { o, p, q } of debout) { o.position.copy(p); o.quaternion.copy(q); } return (c.anim = animer()); };
    return c;
  }
  /**
   * (25/12) Un os qui n'est plus un nombre ne se répare pas seul : les ressorts du corps, ses pieds et son maillot le gardent, et il ne se dessine
   * plus jusqu'à la fin du match (c'est arrivé au gardien, une nuit). Ce corps-là repart debout, d'un animateur neuf : il manque une image, pas un match.
   */
  const BOUTS = ['hips', 'head', 'leftfoot', 'rightfoot', 'lefthand', 'righthand'];
  function perdu(v, t) {
    const o = v.perso.os; let s = 0; for (let n = 0; n < BOUTS.length; n++) s += o[BOUTS[n]]?.matrixWorld.elements[13] ?? 0;
    if (Number.isFinite(s) || Math.abs(t - (v.refait ?? -9)) < 0.5) return false;
    v.refait = t; v.anim = v.refaire(); v.cache = { saut: true }; return true;
  }
  // les corps faits : « équipe:joueur:métier » → le corps, ou null pendant qu'il se fait
  let corpsFaits = new Map();
  const cleCorps = (e, i, gardien) => `${e}:${i}:${gardien ? 'g' : 'c'}`;
  // les dix places du terrain ; chacune montre le corps du joueur qui l'occupe (poserCorps)
  const vus = await Promise.all(specs.map(async ({ e, role }, k) => {
    const c = await faireCorps(e, k % 5, role === 'G');
    corpsFaits.set(cleCorps(e, k % 5, role === 'G'), c);
    surProgres(0.4 + (++charges / specs.length) * 0.55);
    return { e, role, interp: { x: 0, z: 0, cap: 0 }, prec: { x: 0, z: 0 }, cache: {}, ...c };
  }));
  renoncer(vus);
  /** Un corps qui ne servira plus : hors de la scène, sa mémoire rendue (la géométrie est commune à tous). */
  const jeter = ({ perso }) => { perso.racine.removeFromParent(); perso.racine.traverse((o) => o.skeleton?.dispose()); perso.liberer(); };
  /** Le corps d'un joueur s'il est fait ; sinon il se fait (sans bloquer le jeu) et prendra sa place ensuite. */
  function corpsDe(e, i, gardien) {
    const cle = cleCorps(e, i, gardien), ici = corpsFaits;
    if (!ici.has(cle)) {
      ici.set(cle, null);
      faireCorps(e, i, gardien).then((c) => { if (detruit || ici !== corpsFaits) { jeter(c); return; } ici.set(cle, c); poserCorps(); }, () => ici.delete(cle));
    }
    return corpsFaits.get(cle) ?? null;
  }
  /** Chaque place montre son joueur (sim/effectif.js) : après un changement, un nouveau match, un corps qui vient d'être fait. */
  function poserCorps() {
    if (!fiches) return;
    for (const e of [0, 1]) {
      const place = m().effectif?.[e].place, veut = ROLES.map((_, k) => corpsDe(e, place ? place[k] : k, k === 0));
      if (veut.some((c) => !c)) continue; // (un corps se fait encore : les anciens restent, tous ensemble)
      const V = vus.slice(e * 5, e * 5 + 5);
      V.forEach((v, k) => { if (v.perso !== veut[k].perso) v.perso.racine.visible = false; });
      V.forEach((v, k) => { if (v.perso !== veut[k].perso) { Object.assign(v, veut[k], { cache: {} }); v.prec.x = v.prec.z = 1e4; } });
    }
  }
  /**
   * Les remplaçants : leur corps se fait une fois le match affiché, un par un, pour ne rien faire attendre. (25/12) Jamais balle en jeu : un corps, c'est
   * une image longue. Parti tout de suite, le match leur laisse sa présentation, puis ses arrêts ; celui qui entre se fait de toute façon à temps.
   */
  async function faireBanc() {
    const ici = corpsFaits;
    for (const i of [5, 6]) for (const e of [0, 1]) {
      do await new Promise((r) => setTimeout(r, 150)); while (!detruit && ici === corpsFaits && m().phase === 'jeu' && !m().arret && !pause);
      if (detruit || ici !== corpsFaits) return;
      if (![true, false].some((g) => ici.has(cleCorps(e, i, g)))) corpsDe(e, i, false);
      while (!detruit && ici.get(cleCorps(e, i, false)) === null) await new Promise((r) => setTimeout(r, 60));
    }
  }
  /**
   * D'autres équipes, au salon : leurs dix corps se font pendant que les anciens restent, puis tout change d'un coup, sur un
   * match neuf. Faux si le match est parti entre-temps, si d'autres équipes encore ont été demandées, ou si un corps n'a pas
   * pu se faire : les anciennes équipes restent alors.
   */
  let demandeEquipes = 0;
  async function changerEquipes(eq, allureDe) {
    const n = ++demandeEquipes, F = enFiches(eq), corps = new Map();
    allure = allureDe;
    const faits = await Promise.allSettled(specs.map(async ({ e, role }, k) => { corps.set(cleCorps(e, k % 5, role === 'G'), await faireCorps(e, k % 5, role === 'G', F)); if (!detruit) surProgres(corps.size / specs.length); }));
    const salon = m().phase === 'attente' || m().phase === 'fin';
    const jetes = detruit || n !== demandeEquipes || !salon || faits.some((r) => r.status === 'rejected') ? corps : corpsFaits;
    if (jetes !== corps) {
      fiches = F; corpsFaits = corps; choisie[0] = choisie[1] = null; portraits.oublier();
      nouveauMonde(graine + 1); majEtat(); signaler(); faireBanc();
    }
    for (const c of jetes.values()) if (c) jeter(c);
    return jetes !== corps;
  }
  // les fiches des dix joueurs du terrain, place par place (G D L R A, Noirs puis Blancs) : elles suivent les changements
  let auJeu = [];
  function majFiches() {
    if (!fiches) return;
    auJeu = vus.map(({ e, role }, k) => ({ ...fiches[e][m().effectif[e].place[k % 5]], role }));
  }
  /** La place (0 à 9) où joue l'humain de l'équipe e : la pointe, ou celle où il s'est mis. */
  const placeDe = (e) => { const k = m().effectif?.[e].place.indexOf(4) ?? 4; return e * 5 + (k >= 0 && k < 5 ? k : 4); };
  // (15/12) au city de l'hippodrome : des groupes de spectateurs autour (rendu/figurants.js) et l'arbitre en jaune (rendu/arbitre.js)
  const [figurants, arbitre] = LIEU.gens ? await Promise.all([creerFigurants({ scene: pl.scene, qualite, reduit, ...pl.gens }), creerArbitre({ scene: pl.scene, reduit, sol: pl.gens?.sol })].map((p) => p.catch(() => null))) : [null, null];
  if (figurants) figurants.groupe.traverse((o) => { o.castShadow = false; });
  const vFigurants = new THREE.Vector3();
  // les ombres du décor, une fois pour toutes, avant que les joueurs ne bougent
  pl.majOmbres();

  const balle = creerBallon(qualite !== 'jeu', pl.logos);
  // (15/12, Sabri : « au-dessus de la pelouse, pas croppé ») le ballon repose sur la pointe des fibres du gazon, pas
  // sur le sol qu'elles recouvrent : sans cela, ses trois centimètres du bas disparaissent dans l'herbe
  const LEVE = pl.pelouse?.leve ?? (pl.pelouse || pl.scene.getObjectByName('gazon_fibres') ? 0.03 : 0); // (29/12 : leve, celui du parquet et du sable)
  monde.add(balle);
  let kBalle = 1; // la taille affichée du ballon (taille(), rendu/camera.js tailleBallon)
  const bVue = { x: 0, y: R, z: 0 }; // le centre du ballon affiché (repère du jeu)
  // (lot 4) les ombres de contact (un seul maillage instancié), l'herbe qui marque, le filet qui bouge, le son
  const ombres = creerOmbres(monde, vus.length);
  const mainsSurCorps = creerCorpsACorps(), sautent = (i) => tousSautent || !!sautes[i];
  const couches = creerEnjamber();
  const marques = creerMarques(monde);
  // (29/12) sur le sable, pas d'herbe couchée : le sable garde les pas, le ballon, les glissades (rendu/sable-traces.js, lu par le sol)
  const sable = pl.pelouse?.traces ?? null, gerbe = sable ? (x, z, dx, dz, f, k, large) => miettes.gerbe(m().t, x, z, dx, dz, f, k, pl.pelouse.hauteur, large) : null;
  // (bola-app#32, lot C) le vrai filet des buts (rendu/effets.js) : construit sur le cadre, une toile que la balle pousse
  const filet = creerFilet(monde, pl.scene);
  const miettes = creerMiettes(monde, LIEU.surface, { reduit }); // (24/12) ce qu'un appui fort arrache au synthétique
  if (sable) { marques.objet.visible = false; ombres.ton(0.05, 0.038, 0.04, 0.7, 0.4, 1, 1); }
  else if (LIEU.soleil) ombres.ton(0, 0, 0, 1, 0.62, 1, 1); // (31/12) en plein air, son ombre portée le tient déjà au sol : la tache noire sous le bassin, moins forte
  const son = creerSon({ reduit });
  const sons = [];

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
  // autres joueurs cachés le temps de la photo), une seule fois par joueur, dans l'écran puis recopié dans une toile.
  // (22/12) un par image, dès le salon, remplaçants compris : l'écran des compositions les montre tous. Un remplaçant
  // prend, le temps de la photo, la place et la pose du relayeur de son équipe. Chacun regarde l'objectif, devant un fond de
  // studio clair, comme les photos de l'app : le numéro, à l'encre noire, s'y lit.
  const portraits = (() => {
    const faits = new Map(), cle = (e, i) => `${e}:${i}`;
    const pt = new THREE.Vector3(), av = new THREE.Vector3();
    let toile = null, essais = 0, fond = null, repos = 0;
    /** Le fond du studio : un dégradé clair, derrière la tête, face à l'objectif. */
    function creerFond() {
      const c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = c.height = 64;
      const g = x.createRadialGradient(32, 26, 4, 32, 32, 40);
      g.addColorStop(0, '#f4f5f6'); g.addColorStop(1, '#b9bdc2');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: t, fog: false }));
      f.visible = false; pl.scene.add(f);
      return f;
    }
    /** Le prochain joueur sans portrait : { e, i, k (sa place), corps (s'il est au banc) } */
    function suivant() {
      const k = vus.findIndex((v, n) => !m().joueurs[n].absent && !faits.has(cle(v.e, v.i)));
      if (k >= 0) return { e: vus[k].e, i: vus[k].i, k };
      for (const [c, corps] of corpsFaits) { const e = +c[0]; if (corps && !faits.has(cle(e, corps.i)) && !vus.some((v) => v.perso === corps.perso)) return { e, i: corps.i, k: e * 5 + 3, corps }; }
      return null;
    }
    /** Une photo, si quelqu'un l'attend et que tout le monde est debout ; vrai s'il en reste peut-être d'autres. */
    function prendre() {
      const M = m();
      if (essais > 30 || ar.actif || !banc.rendu || !(M.phase === 'attente' || M.phase === 'intro' || M.phase === 'engagement' || M.phase === 'mitemps')) return false;
      if (repos-- > 0) return true;
      const q = suivant();
      if (!q) { repos = 30; return false; }
      // (25/12) une photo, c'est une image de plus à dessiner, puis à relire : à la suite, elles faisaient quatorze images longues. Elles se laissent
      // le temps d'en faire oublier une, plus encore entre deux moments de jeu
      repos = M.phase === 'attente' || M.phase === 'intro' ? 3 : 20;
      const dom = renderer.domElement, D = Math.min(dom.width, dom.height), perso = (q.corps ?? vus[q.k]).perso;
      toile ??= document.createElement('canvas');
      toile.width = 300; toile.height = 300;
      const caches = [...vus.map((v) => v.perso.racine), balle, ...objetsReperes, ...fleches].map((o) => [o, o.visible]);
      const pos0 = camera.position.clone(), q0 = camera.quaternion.clone(), fov0 = camera.fov, far0 = camera.far;
      try {
        for (const [o] of caches) o.visible = false;
        fond ??= creerFond();
        const R = perso.racine, I = vus[q.k].interp;
        if (q.corps) { R.position.set(I.x, 0, I.z); R.rotation.y = I.cap; q.corps.anim.maj(etatAnim(M, M.joueurs[q.k], I, null, bVue, { saut: true }, R * kBalle, 0), 1 / 60); }
        R.visible = true; R.updateMatrixWorld(true);
        const tete = perso.os?.head ?? perso.os?.neck;
        if (tete) tete.getWorldPosition(pt); else { R.getWorldPosition(pt); pt.y += 1.65; }
        R.getWorldDirection(av); av.y = 0; av.normalize();
        // (la photo passe par le rendu du match lui-même, post-production comprise ; le champ vertical est tel que le carré du
        // milieu ait 26° de côté, quel que soit le sens de l'écran ; le cadre : la tête et le haut des épaules, les yeux un peu
        // au-dessus du milieu, comme la photo de l'app)
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(13)) / Math.min(1, camera.aspect)));
        camera.far = 4; // (derrière le fond, rien n'est dessiné)
        camera.updateProjectionMatrix();
        camera.position.set(pt.x + av.x * 1.25 + av.z * 0.16, pt.y + 0.10, pt.z + av.z * 1.25 - av.x * 0.16);
        camera.lookAt(pt.x, pt.y + 0.04, pt.z); // (24/12) la tête est à sa vraie taille : le haut des coiffures reste dans la photo
        camera.updateMatrixWorld();
        poserVisage(perso); regarder(perso, camera.position, 0.92); // (23/12) la photo de sa carte : un sourire à peine, les yeux ouverts, sur l'objectif
        fond.position.copy(pt).addScaledVector(av, -0.6); fond.quaternion.copy(camera.quaternion); fond.visible = true;
        pl.rendre(performance.now() / 1000);
        toile.getContext('2d').drawImage(dom, (dom.width - D) / 2, (dom.height - D) / 2, D, D, 0, 0, 300, 300);
        faits.set(cle(q.e, q.i), toile.toDataURL('image/jpeg', 0.86));
      } catch {
        essais++; /* une photo ratée : la carte garde son initiale en filigrane */
      } finally {
        perso.racine.visible = false;
        if (fond) fond.visible = false;
        for (const [o, v] of caches) o.visible = v;
        camera.position.copy(pos0); camera.quaternion.copy(q0); camera.fov = fov0; camera.far = far0; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      }
      // (la page n'est prévenue que toutes les cinq photos, et à la dernière)
      if (faits.size % 5 === 0 || !suivant()) { etat.photos = faits.size; signaler(); }
      return true;
    }
    return { prendre, oublier() { faits.clear(); essais = repos = 0; }, de: (P) => (P ? faits.get(cle(P.e, P.i)) ?? null : null) };
  })();

  // ── (bola-app#32, lot C) les repères, une seule famille, noir et blanc (Sabri, 18/11 21:09 : « un curseur au-dessus
  // de la tête […] plus joli » à la place du rond au sol) : un chevron au-dessus de la tête du joueur tenu ; un plus
  // petit, creux, au-dessus du receveur d'une passe ; la jauge de la charge, une barre fine au-dessus du chevron ; le
  // numéro de la manette à côté quand deux humains jouent ; et, au sol, la flèche de la charge dessinée de même (pointe
  // en chevron, bord contrasté). Noirs : blanc bordé de noir ; Blancs : noir bordé de blanc. Les repères au-dessus des
  // têtes sont des sprites sans perspective (taille constante à l'écran, en px, quel que soit le cadre) et sans test de
  // profondeur (un joueur devant ne les cache pas). (23/12) Le chevron se vide quand on garde la balle trop longtemps.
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
    if (creux) { g.lineWidth = 5; g.strokeStyle = T.plein; g.stroke(); if (creux === 'vide') { g.fillStyle = T.bord; g.globalAlpha = 0.45; g.fill(); } } else { g.fillStyle = T.plein; g.fill(); }
  };
  // (23/12) la part du dessin qui reste au chevron de celui qui garde la balle trop longtemps (sim/usure.js) : il se vide par le haut
  const niveauChevron = (u) => (u > 0.004 ? 1 - (12 + 41 * u) / 64 : 1);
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
    const vide = sprite(matSprite(toileRepere(64, 64, dessinChevron(T, 'vide'))));
    vide.center.set(0.5, 0); vide.renderOrder = 19;
    const receveur = sprite(matSprite(toileRepere(64, 64, dessinChevron(T, true))));
    receveur.center.set(0.5, 0);
    const numero = sprite(matSprite(blanc));
    const piste = sprite(matSprite(blanc, { color: T.fond, opacity: 0.75 }));
    const rempli = sprite(matSprite(blanc, { color: e === 0 ? 0xffffff : 0x0b0b0b }));
    // (17/12, « un deuxième curseur, jaune : on voit le renfort arriver ») le coéquipier qui vient presser sur le bouton Renfort
    const renfort = sprite(matSprite(toileRepere(64, 64, dessinChevron({ plein: '#ffd21f', bord: '#000000' }, false))));
    renfort.center.set(0.5, 0);
    return { chevron, vide, receveur, renfort, numero, piste, rempli, n: 0, hauteur: 1.75 };
  });
  const objetsReperes = reperes.flatMap((r) => [r.chevron, r.vide, r.receveur, r.renfort, r.numero, r.piste, r.rempli]);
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
    const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true }); // (25/12 : sans lui, three redemande son programme deux fois par image)
    const bord = new THREE.Mesh(formeFleche(0.022), mat(e === 0 ? 0x000000 : 0xffffff, e === 0 ? 0.55 : 0.85));
    const plein = new THREE.Mesh(formeFleche(0), mat(e === 0 ? 0xffffff : 0x0b0b0b, 0.92));
    bord.renderOrder = 3; plein.renderOrder = 4; plein.position.y = 0.002;
    g.add(bord, plein); g.visible = false; monde.add(g);
    return g;
  });
  // (17/12, Sabri : « quand la balle est en l'air, c'est un peu hasardeux » ; 22/12 : « on voit pas où elle va arriver ») le
  // point de chute d'une balle en l'air, au sol (rendu/chute.js) ; en jeu et pour un humain, jamais dans les cinématiques
  const chute = creerChute(monde);
  // (24/12) la course de la frappe d'un coup franc, pendant qu'on la charge (rendu/visee.js)
  const visee = creerVisee(monde), vueVisee = { hauteur: 1, tan: 1, dpr: 1 };
  const pouce = creerPouce(renderer.domElement);
  // l'écran vu de la tribune : la droite de l'écran = vers le but attaqué par les Noirs (-z), le haut = vers -x
  // (24/12) sauf pendant un coup franc devant un mur : la caméra est derrière le tireur, le haut de l'écran est le but (tirVu, plus bas ;
  // entrees/cadre.js). tient : la commande dont c'est le stick de course ; tenu quand la caméra revient en tribune, il garde son sens
  const TRIBUNE = [{ x: -1, z: 0 }, { x: 1, z: 0 }];
  const versOu = () => (tirVu ? tirVu.vers : TRIBUNE[miroir ? 1 : 0]);
  const ecranVersJeu = (sx, sy, tient = null) => versTerrain(tient ? garderSens(tient, versOu(), !tirVu, sx, sy, performance.now() / 1000) : versOu(), sx, sy);
  const jeuVersEcran = (gx, gz) => versEcran(versOu(), gx, gz);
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
  const poserPause = (v, parManette = false, distant = false) => { if (v === pause || ecole.ouverte) return; if (v && !(m().phase === 'jeu' || m().phase === 'engagement')) return; pause = v; pauseManette = v && parManette; etat.pause = pause; signaler(); if (ligne && !distant) ligne.envoyer({ t: 'pause', v }); };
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
  // (22/12) avec de vraies équipes, ces fiches sont les leurs (majFiches)
  auJeu = fiches ? [] : profilsJoueurs(graine, profils, ROLES, NUMEROS).map((P, k) => ({ ...P, i: k % 5 }));
  // (22/12) qui joue et comment il joue (sim/caractere.js, sim/effectif.js), et la mi-temps ; sans équipes, le monde du banc
  const reglesMatch = () => ({ terrain, force, equipes: fiches?.map((E) => E.map((P) => P.jeu ?? P.stats)) ?? null, miTemps: !!miTemps });
  let monde0 = creerMonde({ graine, duree, humains: [true, false], aides: [1, 0], tactiques: tactiquesTirees, ...reglesMatch() });
  let boucleSim = creerBoucle(monde0); boucleSim.note = (M) => trace.noter(M);
  const m = () => boucleSim.m;
  majFiches();
  // banc d'essai : l'IA joue aussi les Noirs (auto), le rendu peut être coupé ; pas = secondes de simulation par image
  // (ralenti : le ralenti du but aussi quand l'IA joue seule, pour le banc ; il ne l'est pas d'ordinaire)
  const banc = { auto: false, rendu: true, pas: 0, stats: monde0.stats, ralenti: false };
  // (bola-app#32, lot B) demo : « IA contre IA », l'IA joue les deux équipes (son, ralentis et caméra de la télé gardés) ;
  // une manette, une touche du clavier ou un toucher reprend la main ; tactique : le court libellé du plan d'une équipe
  // quand il change (la croix d'un humain, ou l'IA qui s'adapte au score et au temps), et ceux de l'IA au coup d'envoi
  // (lot C) panneau : ce que montre le panneau des touches, une entrée par équipe humaine : { e, appareil ('xbox' |
  // 'playstation' | 'clavier' | 'pouce'), phase ('attaque' | 'libre' | 'defense'), mod ('L1' | 'R1' | 'R2' | 'L2' | null),
  // numero (la manette, quand deux humains jouent) }
  const etat = { terrain: lieu, phase: 'attente', noirs: 0, blancs: 0, reste: duree, message: null, buteur: null, pause: false, manettes: false, ralenti: false, angle: 0, coupe: false, volet: 0, fete: 0, demo: false, qualite: mode, tactique: null, panneau: [], elan: [0, 0], fiche: null, enLigne: null, plus: null, annonce: null, buts: [], photos: 0, prets: [false, false] };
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
  let numAnnonce = 0, tAnnonce = -1e9, dribbleFait = null; // { j, nom, t } : un défenseur vient de se faire prendre par celui qu'on tient
  const annoncer = (a, ecart) => {
    if ((banc.auto && !demo) || ecole.ouverte) return;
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
  // (25/12) le temps du but : lent quand la balle entre, puis il reprend sa vitesse en un quart de seconde. Avant : un tiers de la vitesse pendant une
  // seconde, puis d'un coup, sur dix joueurs à l'arrêt. v : la part de la vitesse ; tient, rend : combien de temps, et en combien il la retrouve (s)
  const TEMPS_BUT = { v: 0.36, tient: 0.38, rend: 0.24 };
  let ralentiRend = 0;
  const cam = { pos: new THREE.Vector3(0, 8.5, 12), regard: new THREE.Vector3(0, 0, 0), buteur: null, recul: 0 };
  const tele = creerCameraTele();
  const entreeCam = { balle: { x: 0, y: 0, z: 0, vx: 0, vz: 0 }, celebre: null, zBut: null, large: false, fov: 60, aspect: 1, intro: true, duel: false, raccord: false };
  const w = new THREE.Vector3(), wNom = new THREE.Vector3();
  let nomTu = -9; // (25/12) quand (s) quelqu'un est passé devant le joueur dont on affiche le nom
  const SOMMET = 0.29; // (de l'os de la tête au haut des cheveux, m)
  const nomVu = { t: -9, vue: -1, leve: 0 }; // (25/12) sa dernière image, son plan, et de combien il est monté au-dessus des têtes de ceux qui le tiennent
  const qBalle = new THREE.Quaternion(), axeB = new THREE.Vector3();
  const bInterp = { x: 0, y: R, z: 0 }, choc = creerChoc();
  const trace = creerTrace(6); // (la course du ballon, pour les ralentis)
  let derniereSeconde = -1;
  let phaseVue = 'attente'; // (15/12) la phase vue à l'image d'avant (le sifflet du coup d'envoi au city)
  let scene = null; // un scénario de capture en cours (sim/scenarios.js), ou la leçon de l'écran « Dribbles »
  // (23/12) l'écran « Dribbles » : ton joueur montre un dribble sur le terrain de l'accueil (rendu/ecole-vue.js) ; pour la page, le match est
  // toujours en attente
  const ecole = creerEcole({
    neuf: (g, presents) => { const M = mondeNeuf(g, false, presents); demarrerMonde(M, { intro: false }); M.evts.length = 0; return M; },
    montrer: (M, L) => { afficherMonde(M); scene = L; tousSautent = true; },
    dire: (v) => { etat.ecole = v; signaler(); },
  });

  // ── le pouce → l'intention des Noirs ──
  const entree = { dx: 0, dz: 0, allure: 0, sprint: 0, action: null, regard: null, contenir: false, protege: false, charge: false };
  let actionPouce = null;
  function lireEntree() {
    const st = pouce.stick, amp = Math.min(1, Math.hypot(st.x, st.y));
    if (amp > 0.3) pouce.vu = performance.now();
    const g = ecranVersJeu(st.x / (amp || 1), st.y / (amp || 1), pouce);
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
    etatTactile(tactile, t);
    lireManette(cmdTactile, tactile, t, m(), moi, ecranVersJeu);
  }
  /** (25/12) L'arbitre est à l'écran : un appui passe le plan, et ne joue rien. Le coup franc partait tout seul dès que la caméra arrivait derrière le tireur. */
  function passeArbitre(it) {
    if (it?.action && arbitreVu && m().arret) { it.action = null; passer(); }
    return it;
  }
  /** (15/12, en ligne) l'intention de l'équipe de cet appareil seulement, lue une fois par tour (reseau/synchro.js) */
  function lireMienne() {
    const eq = manettes.equipes();
    const it = passeArbitre(m().phase !== 'jeu' || pause ? null : eq[moi] ? manettes.intention(moi) : clavierJoue() ? intentionDe(cmdClavier) : tactileJoue() ? intentionDe(cmdTactile) : pouceJoue() ? lireEntree() : null);
    if (!ordresALire.length) return it;
    // (22/12) les ordres de l'écran des compositions partent avec l'intention de ce tour, quelle que soit la phase
    const ordres = ordresALire.splice(0), k = ligne.S.tour + ligne.S.retard;
    for (const o of ordres) ordresPartis.push({ o, k });
    return { ...(it ?? intentionVide()), ordres };
  }
  function lireEntrees() {
    if (scene) return scene.entrees(m());
    if (banc.auto || demo || m().phase !== 'jeu') { entrees[0] = null; entrees[1] = null; return entrees; }
    const eq = manettes.equipes();
    entrees[0] = passeArbitre(eq[0] ? manettes.intention(0) : clavierJoue() ? intentionDe(cmdClavier) : tactileJoue() ? intentionDe(cmdTactile) : pouceJoue() ? lireEntree() : null);
    entrees[1] = passeArbitre(eq[1] ? manettes.intention(1) : null);
    return entrees;
  }
  // ── (22/12) les ordres de l'écran des compositions (compo.tsx → sim/effectif.js) ──
  // Seul, un ordre s'applique tout de suite, même en pause. À deux, il part avec l'intention du tour et tombe au même pas sur
  // les deux appareils : d'ici là, l'écran montre déjà ce qu'il fera (compo). Ce qui est choisi hors du match reste choisi
  // au match suivant ; un changement en cours de match, non. e : l'équipe de cet appareil (au salon, la page la connaît
  // avant le match : les Blancs pour l'invité).
  const ordresALire = [], ordresPartis = [], choisie = [null, null];
  function ordre(o, e = moi) {
    if (!m().effectif && !o.pret && !o.passer) return;
    const M = m(), hors = M.phase === 'attente' || M.phase === 'fin';
    if (ligne && (!hors || o.passer)) ordresALire.push(o);
    else { ordonner(M, e, o); if (hors) choisie[e] = compo(e); }
    signaler();
  }
  /** Une équipe à cet instant : ses sept fiches dans l'ordre des places (les deux dernières au banc), leur souffle, son dispositif, son plan. */
  function compo(e) {
    const M = m(), E = M.effectif?.[e], T = M.tactique[e];
    if (!E) return null;
    const c = { place: [...E.place], dispositif: T.dispositif, plan: T.choisi ?? T.plan, choisi: T.choisi };
    if (ligne && e === moi) {
      while (ordresPartis.length && ordresPartis[0].k < ligne.S.tour) ordresPartis.shift();
      for (const o of [...ordresPartis.map((q) => q.o), ...ordresALire]) {
        if (o.changement) { const [a, b] = o.changement; [c.place[a], c.place[b]] = [c.place[b], c.place[a]]; }
        if (o.dispositif) c.dispositif = o.dispositif;
        if (o.plan) c.plan = c.choisi = o.plan;
      }
    }
    return { ...c, joueurs: c.place.map((i) => ({ ...fiches[e][i], souffle: souffleDe(M, e, i) })) };
  }
  /** Les ordres qui mènent de l'équipe de départ à la composition c. */
  function ordresVers(c) {
    const out = [{ dispositif: c.dispositif, plan: c.choisi }], p = c.place.map((_, i) => i);
    c.place.forEach((i, k) => { const b = p.indexOf(i); if (b !== k) { out.push({ changement: [k, b] }); [p[k], p[b]] = [p[b], p[k]]; } });
    return out;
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
  // (23/12) son gardien en main au pouce : un coup sec le fait plonger de ce côté (touché : du côté du stick), deux doigts le
  // prennent ou le rendent ; la balle dans ses mains, toucher la lance au partenaire visé, un coup sec la dégage au pied
  const gardienTenu = () => m().mainG[moi].on && m().balle.garde == null;
  pouce.surTouche = () => {
    if (m().phase !== 'jeu') return;
    const j = m().joueurs[m().controle[moi] ?? MOI];
    const p = porteur(m());
    const st = pouce.stick, a = Math.hypot(st.x, st.y) > 0.3, g = ecranVersJeu(st.x, st.y);
    if (gardienTenu()) { actionPouce = { type: 'plonger', commande: 'plonger', dx: a ? g.x : 0, dz: a ? g.z : 0 }; return; }
    if (p === j || m().balle.garde === j.i) {
      // (bola-app#32 : la passe dosée sur le receveur, comme l'appui bref de la manette)
      actionPouce = { type: 'passe', p: null, commande: 'passe', dx: a ? g.x : Math.sin(j.cap), dz: a ? g.z : Math.cos(j.cap) };
      return;
    }
    // (bola-app#32) une balle libre au sol, près de lui : il la prend (elle vient au pied)
    // (correctifs #32, D10 du contrôle du code : la règle de commande.js, libreSol, et non des valeurs recopiées)
    if (libreSol(m(), j, 0)) { actionPouce = { type: 'prendre', commande: 'prendre' }; return; }
    if (p && p.e !== j.e && Math.hypot(p.p.x - j.p.x, p.p.z - j.p.z) < 2.2) actionPouce = { type: 'tacle', glisse: false, commande: 'recuperer' };
  };
  // le second doigt touché sans bouger : un dribble au hasard, du côté où il court (R3)
  pouce.surDribble = () => {
    if (m().phase !== 'jeu') return;
    const j = m().joueurs[m().controle[moi] ?? MOI], st = pouce.stick, a = Math.hypot(st.x, st.y) > 0.3, g = ecranVersJeu(st.x, st.y);
    if (m().mainG[moi].on || (porteur(m()) !== j && gardienPossible(m(), moi, vuPanneau[moi].gardien))) { actionPouce = { type: 'gardien', commande: 'gardien' }; return; }
    if (porteur(m()) === j) actionPouce = { type: 'dribble', commande: 'dribble', dx: a ? g.x : 0, dz: a ? g.z : 0 };
  };
  pouce.surLancer = (dx, dy, force) => {
    if (m().phase !== 'jeu') return;
    const j = m().joueurs[m().controle[moi] ?? MOI];
    const len = Math.hypot(dx, dy) || 1;
    const g = ecranVersJeu(dx / len, dy / len);
    // uz > 0 = vers le but attaqué (la droite de l'écran : z = -15 pour les Noirs, +15 pour les Blancs de l'invité)
    const ux = g.x, uz = moi === 0 ? -g.z : g.z;
    const p = porteur(m());
    if (gardienTenu()) { actionPouce = { type: 'plonger', commande: 'plonger', dx: g.x, dz: g.z }; return; }
    if (m().balle.garde === j.i) { actionPouce = { type: 'centre', commande: 'centre', p: clamp(force, 0, 1), dx: g.x, dz: g.z }; return; }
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
      actionPouce = { type: 'dribble', commande: 'dribble', dx: Math.sign(ux) || 1, dz: 0 };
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
      figurants?.evenement(e, M); // (23/12) le public réagit : un but, une parade, un poteau, un petit pont, une faute
      arbitre?.evenement(e, M); // et l'arbitre siffle, montre de quel côté
      switch (e.type) {
        case 'frappe': if (eqDe(e.j) != null) { fait.frappes[eqDe(e.j)]++; dernierTir = retenirTir(M, e.j); } miettes.frappe(M.t, M.balle.p, M.balle.v.x, M.balle.v.z, pl.pelouse?.hauteur ?? 0.036); if (sable && M.balle.p.y < 0.2 && !ecole.ouverte && !vitrineActive()) sable.choc(M.balle.p.x, M.balle.p.z, 2, null); /* (le pied qui passe sous la balle laisse sa marque) */ secouer(eqDe(e.j), EFFETS.frappe(e.p ?? 0.5), 18); break;
        case 'balleChoc': if (sable && e.genre === 'rebond' && !ecole.ouverte && !vitrineActive()) sable.choc(e.x, e.z, e.f, gerbe); break; // (29/12) le creux du ballon qui retombe dans le sable
        case 'passe': if (eqDe(e.j) != null) dernierePasse[eqDe(e.j)] = { j: e.j, t: M.t }; if (!eq[eqDe(e.j)]) secouer(eqDe(e.j), null, 8); break;
        case 'arret': case 'parade': case 'capte':
          // (bola-app#32, lot C) une parade du gardien : un ralenti bref pour le spectateur (IA contre IA)
          if (e.type === 'parade') grosseAction(true);
          if (eqDe(e.j) != null) { fait.arrets[eqDe(e.j)]++; if (e.type !== 'capte' || e.tir) annoncer({ type: 'arret', j: e.j, e: eqDe(e.j) }, 9); } break;
        case 'tacleBalle': case 'tacleJambes': if (e.type === 'tacleBalle' && eqDe(e.j) != null) fait.reprises[eqDe(e.j)]++; secouer(eqDe(e.j), EFFETS.tacle(), 14); break;
        case 'chute': if (joue(e.j)) secouer(eqDe(e.j), EFFETS.chute(), 22); break;
        // (24/12, Bola : « on doit voir vraiment que le dribble a fonctionné quand il est bien fait ») le tien : il est pris
        case 'trompe': case 'petitPont': if (joue(e.j) && (e.type === 'trompe' || e.passe)) { dribbleFait = { j: e.j, nom: e.nom ?? 'petitPont', t: M.t }; secouer(eqDe(e.j), EFFETS.percee(), 14); } break;
        case 'epauleTouche': for (const i of [e.a, e.b]) if (joue(i) && eq[eqDe(i)]) manettes.vibrer(eqDe(i), EFFETS.touche()); break;
        case 'epaule': for (const i of [e.a, e.b]) if (joue(i) && eq[eqDe(i)]) manettes.vibrer(eqDe(i), EFFETS.epaule()); break;
        case 'poteau': annoncer({ type: 'poteau', j: e.j ?? null, e: eqDe(e.j) }, 6); if (!banc.auto) { for (const k of [0, 1]) if (eq[k]) manettes.vibrer(k, EFFETS.poteau()); if (!eq[moi] && M.humains[moi]) vibrer(12); } grosseAction(e.force > 7); break;
        case 'but':
          banc.stats.buts = M.stats.buts;
          etat.message = 'BUT';
          etat.buteur = e.j === placeDe(moi) ? 'moi' : e.e === 0 ? 'noirs' : 'blancs';
          cam.buteur = e.j;
          {
            // (17/12) la diffusion : le buteur, sa passe décisive (la dernière passe de son camp, moins de 6 s avant), la minute
            const P = dernierePasse[e.e], passeur = P && P.j !== e.j && M.t - P.t < 6 ? P.j : null;
            // (22/12) avec les fiches du buteur, du passeur et du gardien battu : un changement ne les fait pas changer de nom
            const b = { j: e.j, e: e.e, passeur, joue: Math.max(0, duree - Math.max(0, M.reste)), score: [M.score[0], M.score[1]], P: auJeu[e.j], passeurP: passeur != null ? auJeu[passeur] : null, gardienP: auJeu[(1 - e.e) * 5] };
            etat.buts = [...etat.buts, b];
            annoncer({ type: 'but', ...b }, 0);
          }
          if (!reduit) { ralenti = TEMPS_BUT.v; ralentiRend = TEMPS_BUT.rend; ralentiFin = TEMPS_BUT.tient + TEMPS_BUT.rend; }
          // (lot 4) le ralenti du but en plusieurs angles, joué quand la célébration a été vue (rendu/ralenti.js)
          if (!banc.auto || banc.ralenti) armerRalenti(RL, M.t, decrireBut(M, e.e, e.j, dernierTir, LIEU.ouvert ? 0 : 7.8));
          secouer(e.e, EFFETS.but(), [30, 40, 60]);
          break;
        // (23/12) tous reposés à leur place : même à un demi-mètre de là, ils y sont d'un coup, les pieds sous eux (le gardien, lui, y glissait)
        case 'engagement': etat.message = null; etat.buteur = null; tousSautent = true; break;
        // (23/12) la balle est reposée au corner, ou dans les gants du gardien : une coupe, comme à la télé (avant, la caméra traversait
        // l'herbe vide jusqu'à elle), et ses mains sont dessus à la première image. (25/12) Les dix sont reposés, comme au coup d'envoi ; et à la touche
        // aussi, où elle sautait sous nos yeux. Un ralenti ne commence pas avant
        case 'sortieBut': aRelancer = true; // (fallthrough)
        case 'corner': case 'touche': if (!coupeVue) raccord = true; tousSautent = true; if (RL.etat === 'direct') viderTampon(tampon); break;
        case 'coupFranc': if (arbitre) siffle = { t0: M.t, e: e.e }; break;
        // (25/12) on a vu la faute, ou l'arbitre est à l'écran : une coupe là aussi, et un ralenti ne commence pas avant
        case 'installe': raccord = tousSautent = true; if (RL.etat === 'direct') viderTampon(tampon); break;
        // (22/12) un changement : le nouveau prend le corps de sa place, et la télé le dit quand le jeu reprend
        case 'changement': changes[e.e] ??= auJeu.slice(e.e * 5, e.e * 5 + 5); majFiches(); poserCorps(); break;
        // l'élan (sim/constantes.js, ELAN) : l'impact se lit au sol, sur la balle, dans la manette et dans un temps
        // très court de jeu ralenti ; la caméra, elle, ne bouge pas
        case 'surpuissance': { /* (17/12, Sabri : le tracé derrière la balle « fait très bas de gamme ») plus de sillage */ if (!reduit && !banc.auto) { ralenti = 0.22; ralentiFin = 0.16; ralentiRend = 0; } secouer(e.e, EFFETS.surpuissance(), [40, 30, 40]); break; }
        case 'percee': secouer(e.e, EFFETS.percee(), 16); break;
        case 'charge': { if (eqDe(e.j) != null) fait.reprises[eqDe(e.j)]++; if (!reduit && !banc.auto) { ralenti = 0.3; ralentiFin = 0.12; ralentiRend = 0; } secouer(eqDe(e.j), EFFETS.charge(), 30); if (joue(e.o)) secouer(eqDe(e.o), EFFETS.chute(), 22); break; }
        // (bola-app#32, lot B) le plan d'une équipe change : son court libellé (la page l'affiche un instant)
        case 'tactique': if (!e.meme || !e.auto) { etat.tactique = libelleTactique([e.e], ++numTactique); signaler(); } break;
        default: break;
      }
    }
    // (24/12) une demi-seconde plus tard il a toujours la balle : la languette du score dit lequel c'était
    if (dribbleFait && (M.t < dribbleFait.t || M.t - dribbleFait.t > 0.55)) {
      const { j, nom, t } = dribbleFait, b = M.balle;
      if (M.t >= t && M.phase === 'jeu' && (b.possesseur === j || (b.possesseur == null && b.recepteur === j)) && M.humains[eqDe(j)]) annoncer({ type: 'dribble', nom, j, e: eqDe(j) }, 2.5);
      dribbleFait = null;
    }
    // le son (rendu/son.js) : ce que la simulation vient de faire ; coupé au banc qui fait jouer l'IA seule
    if (!banc.auto && M.evts.length) {
      planSons(M.evts, M, sons); if (arbitre) for (const x of sons) if (x.s === 'sifflet') x.retard = SIFFLE; // (23/12 : le temps qu'il porte le sifflet à la bouche)
      son.jouer(sons);
    }
    // (15/12) au city, le coup d'envoi après l'arrivée : un coup de sifflet (au plateau, les volets suffisent)
    if (LIEU.gens && !banc.auto && phaseVue === 'intro' && M.phase === 'jeu') son.jouer([{ s: 'sifflet', g: 0.6, n: 1, pan: 0 }]);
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
    ralenti = 0.45; ralentiFin = 0.6; ralentiRend = 0;
  }

  // (22/12) les cinq qui jouaient avant le ou les changements de chaque équipe, tant que la télé ne les a pas annoncés
  const changes = [null, null];
  function direChangements() {
    for (const e of [moi, 1 - moi]) {
      const avant = changes[e];
      if (!avant) continue;
      if (performance.now() / 1000 - tAnnonce < 3) return; // (la languette d'avant se lit encore)
      changes[e] = null;
      const apres = auJeu.slice(e * 5, e * 5 + 5), sans = (A, B) => A.filter((P) => !B.some((q) => q.i === P.i)).map((P) => P.nom);
      const entrent = sans(apres, avant), sortent = sans(avant, apres);
      if (entrent.length) annoncer({ type: 'changement', e, entrent, sortent }, 0);
    }
  }

  function majEtat() {
    if (ecole.ouverte) return;
    const M = m();
    // (23/12) au coup de sifflet final, les derniers plans d'abord (sim/final.js) : pour la page, c'est « sifflet » ; « fin » vient avec le score
    const phase = finaleDe(M) ? 'sifflet' : M.phase, changePhase = etat.phase !== phase;
    if ((changes[0] || changes[1]) && !pause) { if (M.phase === 'jeu' || M.phase === 'engagement') direChangements(); else if (M.phase === 'attente' || M.phase === 'fin') changes[0] = changes[1] = null; }
    // la possession : les pas de jeu où une équipe porte la balle
    if (M.phase === 'jeu' && M.pas !== faitPas) { const q = porteur(M); if (q) fait.balle[q.e] += Math.max(0, M.pas - (faitPas ?? M.pas - 1)); }
    faitPas = M.pas;
    if (changePhase && (etat.phase === 'attente' || etat.phase === 'fin')) viderCompte();
    // (22/12) la fiche des chiffres : à la mi-temps, puis à la fin
    if (changePhase && etat.phase === 'mitemps') etat.fiche = null;
    if (changePhase && (phase === 'sifflet' || (phase === 'fin' && etat.phase !== 'sifflet') || phase === 'mitemps')) {
      const tot = fait.balle[0] + fait.balle[1], pn = tot ? Math.round((100 * fait.balle[0]) / tot) : 50;
      etat.fiche = { possession: [pn, 100 - pn], frappes: [...fait.frappes], reprises: [...fait.reprises], arrets: [...fait.arrets] };
    }
    if (changePhase && phase === 'sifflet') { pause = false; etat.pause = false; }
    if (changePhase && phase === 'fin') { manettes.mode('repos'); pause = false; etat.pause = false; if (demo) demoFin = performance.now(); }
    // (lot B) en « IA contre IA », un nouveau match part 8 s après la fin (le mode démonstration d'un stream)
    if (demo && M.phase === 'fin' && demoFin && performance.now() - demoFin > 8000) { demoFin = 0; lancerDemo(); return; }
    etat.phase = phase; etat.noirs = M.score[0]; etat.blancs = M.score[1]; etat.reste = Math.max(0, M.reste);
    if (M.phase !== 'but') { etat.message = null; if (M.phase !== 'fin') etat.buteur = null; }
    // l'élan : au vingt-quatrième près (un cran = 8), pour ne signaler que ce qui se voit
    const e0 = Math.round((M.elan?.[0] ?? 0) * 24) / 24, e1 = Math.round((M.elan?.[1] ?? 0) * 24) / 24;
    const changeElan = e0 !== etat.elan[0] || e1 !== etat.elan[1];
    if (changeElan) etat.elan = [e0, e1];
    const changePret = M.phase === 'mitemps' && (M.pret[0] !== etat.prets[0] || M.pret[1] !== etat.prets[1]);
    if (changePret || (changePhase && M.phase !== 'mitemps')) etat.prets = M.phase === 'mitemps' ? [M.pret[0], M.pret[1]] : [false, false];
    const s = Math.ceil(etat.reste);
    // (17/12) la dernière minute, annoncée une fois (sauf si le match est plus court qu'elle)
    if (M.phase === 'jeu' && duree > 90 && derniereSeconde > 60 && s === 60) annoncer({ type: 'minute' }, 0);
    if (changePhase || changeElan || changePret || s !== derniereSeconde) { derniereSeconde = s; signaler(); }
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
  // (23/12) gardien : l'autre équipe approche, le sien peut se prendre ; la touche ne clignote pas (gardienPossible garde une marge)
  const vuPanneau = [0, 1].map(() => ({ on: false, appareil: null, phase: null, mod: null, numero: null, gardien: false }));
  function majPanneau() {
    const M = m();
    let change = false;
    const actif = !banc.auto && !demo && !scene && (M.phase === 'jeu' || M.phase === 'engagement');
    const eq = actif ? manettes.equipes() : null, deux = !!(M.humains[0] && M.humains[1]);
    const now = performance.now();
    for (const e of [0, 1]) {
      const V = vuPanneau[e];
      let on = false, appareil = null, phase = null, mod = null, numero = null, gardien = false;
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
          // (23/12) le gardien se prend et se rend d'une touche : là, rien à attendre
          if (H.ph == null || (H.ph !== ph && (now - H.depuis > 180 || ph === 'gardien' || H.ph === 'gardien'))) H.ph = ph;
          phase = H.ph; numero = deux && pad ? pad.index + 1 : null;
          gardien = !M.mainG[e].on && gardienPossible(M, e, V.gardien);
        }
      }
      if (!on) phasesPanneau[e].ph = null;
      if (V.on !== on || V.appareil !== appareil || V.phase !== phase || V.mod !== mod || V.numero !== numero || V.gardien !== gardien) {
        V.on = on; V.appareil = appareil; V.phase = phase; V.mod = mod; V.numero = numero; V.gardien = gardien; change = true;
      }
    }
    if (change) {
      etat.panneau = vuPanneau.flatMap((V, e) => (V.on ? [{ e, appareil: V.appareil, phase: V.phase, mod: V.mod, numero: V.numero, gardien: V.gardien }] : []));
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
  // (23/12) le plan de coupe à l'écran (sim/coupe.js : une occasion manquée, un bel arrêt), ou null ; raccord : la télé revient à la balle
  // par une coupe
  let coupeVue = null, raccord = false, autrePlan = false, aRelancer = false; // (aRelancer : la sortie de but, tant que le gardien a la balle dans les mains)
  // (23/12) l'arbitre à l'écran quand il siffle un coup franc, de près, le temps que la balle soit reposée (JEU.arrets.coupFranc) : { t0, e }, et s'il y est
  let siffle = null, arbitreVu = false;
  // (24/12) le coup franc devant un mur, vu de derrière le tireur (rendu/camera.js, COUP_FRANC_TELE) : { A (la balle arrêtée), vers (où regarde la
  // caméra, repère du jeu), x, z, zb, cote, t0, part (l'heure où la balle est partie), sait (celle où l'on sait : arrêtée, déviée, dehors) }, ou null
  // (25/12) et le corner (coin ; CORNER_TELE), dès que l'image coupe et que chacun est à sa place, jusqu'à ce que la balle soit frappée
  let tirVu = null;
  const tirDe = (M) => {
    const W = M.mur, A = M.arret, V = tirVu;
    if (cam.fixe || ar.actif || renderer.xr.isPresenting) return null;
    if (A?.vue && A.genre === 'corner' && V?.A !== A) return M.phase === 'jeu' ? { A, coin: true, vers: { x: Math.sin(A.vue.axe), z: Math.cos(A.vue.axe) }, x: A.x, z: A.z, zb: butDe(1 - A.e), cote: 1, t0: M.t, part: null, sait: null } : null;
    if (!V) {
      // (chacun à sa place, et après l'arbitre)
      if (!W || !A || A.genre !== 'coupFranc' || M.phase !== 'jeu' || arbitreVu || siffle || A.installe == null) return null;
      const zb = butDe(1 - A.e), L = Math.hypot(A.x, zb - A.z) || 1;
      return { A, vers: { x: -A.x / L, z: (zb - A.z) / L }, x: A.x, z: A.z, zb, cote: -A.c, t0: M.t, part: null, sait: null };
    }
    if (M.arret === V.A) return M.phase === 'jeu' ? V : null;
    if (M.phase !== 'jeu' && M.phase !== 'but') return null;
    V.part ??= M.t;
    if (V.coin) return M.phase === 'jeu' && !M.arret && M.t - V.part < TIR_VU.corner ? V : null;
    if (M.hors?.genre === 'corner') return V; // (sortie en corner : une seule coupe, vers lui)
    // (la balle vole : on reste ; arrêtée, déviée ou dehors : le temps de le voir ; un but : jusqu'à la fête)
    if (M.phase === 'but') return V;
    if (V.sait == null && !M.balle.tir) V.sait = M.t;
    return M.t - V.part > TIR_VU.max || (V.sait != null && M.t - V.sait > (V.sait - V.part < 0.1 ? TIR_VU.passe : TIR_VU.apres)) || M.arret ? null : V;
  };
  // (23/12) les plans de la fin du match (sim/final.js) : finVue, celle dont on a vu le score ; tousSautent, sous le volet, chacun a repris sa place
  let finVue = null, finVolet = null, finApres = null, planFin = null, tousSautent = false, coupeSable = false;
  const finaleDe = (M) => (M.phase === 'fin' && M.final && M.final !== finVue && !scene && !cam.fixe && !ar.actif && !renderer.xr.isPresenting ? M.final : null);
  // (23/12) la mi-temps filmée de près (sim/pause.js), tant qu'elle dure ; ensuite, son tableau (page.tsx)
  let pauseVue = null;
  const pauseDe = (M) => (M.phase === 'mitemps' && M.mitemps && !M.mitemps.fini && !reduit && !scene && !cam.fixe && !ar.actif && !renderer.xr.isPresenting ? M.mitemps : null);
  function suivreFin(M) {
    const T = M.phase === 'fin' ? M.final : null;
    if (T?.fini && finVolet !== T && finaleDe(M)) { finVolet = T; if (!gele) sousLeVolet(() => { finVue = T; majEtat(); }); }
    if (gele && T?.fini && T.tF >= FINAL.cache) finVue = T; // (le banc fait avancer le jeu lui-même : pas de volet)
    if (T?.apres && finApres !== T) { finApres = T; tousSautent = true; }
  }
  function suivreCoupe(M) {
    const C = M.coupe && M.phase === 'jeu' && M.t >= M.coupe.de && !reduit && !cam.fixe && !ar.actif ? M.coupe : null;
    const tS = siffle ? M.t - siffle.t0 : -1, A = !C && tS >= ARBITRE_TELE.de && tS < ARBITRE_TELE.a && M.phase === 'jeu' && !!M.arret && !reduit && !cam.fixe && !ar.actif;
    const P = pauseDe(M);
    if ((coupeVue && !C) || (arbitreVu && !A) || (pauseVue && !P)) raccord = true;
    if (siffle && (arbitreVu ? !A : tS < 0 || tS > ARBITRE_TELE.a || reduit || cam.fixe || ar.actif)) siffle = null;
    if (C && C !== coupeVue && (coupeVue || arbitreVu)) autrePlan = true; // (31/12) d'un plan à l'autre (l'arbitre, puis la main tendue) : une coupe, pas un travelling
    coupeVue = C; arbitreVu = A; pauseVue = P;
    tirVu = C || P ? null : tirDe(M);
    const de = !!C || A || !!P; if (etat.coupe !== de) { etat.coupe = de; signaler(); }
  }
  /**
   * (25/12) Un corps posé ailleurs d'un coup (coup d'envoi, corner, coup franc) s'y tient déjà : quatre dixièmes de seconde en une image.
   * Sans ça, il y arrivait encore plié de sa course, le bassin dix-huit centimètres trop bas, et tous se redressaient ensemble sous nos yeux.
   * (25/12) En trois pas de 0,13 s, non plus douze de 0,03 : à dix corps, c'était l'image la plus longue du match, trois fois les autres à chaque
   * touche. Le corps y tient aussi bien : mesuré sur 25 coupes, il ne bouge pas plus ensuite (le bassin, 0,6 cm ; tous les os, pareil à 1 cm près).
   */
  function seTenir(anim, e) { e.saut = false; for (let k = 0; k < 3; k++) anim.maj(e, 2 / 15); }
  // (25/12) qui est posé à cette image, et qui un soixantième de seconde plus tard, une image sur deux (rendu/cadence.js)
  const vuDe = { v: 0, geste: false, ppm: 0, dehors: false }, vD = new THREE.Vector3(), heures = new Float64Array(10), pasDe = (i) => heures[i];
  function cadenceDe(M, i, j, I, dt, salon) {
    const f = frugal.niveau, B = M.balle, b = B.p, u = B.v, pres = CADENCE.balle[f];
    if ((M.humains[j.e] && M.controle[j.e] === j.i) || B.possesseur === j.i || B.recepteur === j.i || B.garde === j.i || (j.ct && M.t - j.ct.t < 0.3) || j.ep || j.bq) return 1;
    if (!j.absent && (Math.hypot(b.x - I.x, b.z - I.z) < pres || Math.hypot(b.x + 0.12 * u.x - I.x, b.z + 0.12 * u.z - I.z) < pres)) return 1;
    if (j.tient != null || (M.fete && M.butEquipe === j.e)) return 1; // (ils fêtent : chacun se cale sur les os des autres, rendu/fetes-duo.js)
    for (const o of M.joueurs) if (o !== j && !o.absent && Math.abs(o.p.x - I.x) < 0.9 && Math.abs(o.p.z - I.z) < 0.9) return 1; // (deux corps qui se touchent restent à la même heure)
    vuDe.v = Math.hypot(j.v.x, j.v.z); vuDe.geste = !!j.g || j.mode !== 'loco'; vuDe.dehors = !!j.absent; vuDe.ppm = 400;
    if (salon) { if (i === placeDe(vitrine.equipe) || (vitrine.pote && i === placeDe(1 - vitrine.equipe))) return 1; vuDe.dehors = true; } // (à l'accueil : celui qu'on regarde, à chaque image)
    else if (!vuDe.dehors && !ar.actif && !renderer.xr.isPresenting) {
      vD.set(I.x, 0.9, I.z); versMondeJeu(vD, vD).applyMatrix4(camera.matrixWorldInverse); const P = camera.projectionMatrix.elements, z = -vD.z;
      vuDe.ppm = parMetre(camera, z); vuDe.dehors = z < -1.5 || Math.abs(vD.x) * P[0] > z + 1.6 * P[0] || Math.abs(vD.y) * P[5] > z + 1.6 * P[5];
    }
    return demande(vuDe, dt);
  }
  function poserTout(dt) {
    const M = m(), bc = boucleSim;
    const p = porteur(M);
    suivreCoupe(M); suivreFin(M); if (tousSautent) couper(bc);
    // (22/12) le ballon d'abord : les pieds visent celui de cette image, pas celui de la précédente (à 10 m/s, 17 cm d'écart)
    balleInterpolee(bc, bInterp);
    const dyB = LEVE + R * (kBalle - 1), E = M.balle.ecrase, tB = instantAffiche(bc);
    bVue.x = bInterp.x; bVue.y = bInterp.y + dyB; bVue.z = bInterp.z;
    // (23/12) frappé, il s'écrase sur le pied et y reste un centième de seconde (rendu/ballon-choc.js)
    choc.retenir(E, tB, R * kBalle, bVue); bVue.y = Math.max(R + dyB, bVue.y);
    const salon = vitrineActive();
    nouvelleImage(H);
    couches.maj(vus, M.joueurs); // (23/12) ceux qui sont au sol : les autres les enjambent (rendu/enjamber.js)
    for (let i = 0; i < vus.length; i++) {
      const v = vus[i], j = M.joueurs[i], I = v.interp;
      joueurInterpole(bc, i, I);
      const saut = Math.hypot(I.x - v.prec.x, I.z - v.prec.z) > 0.8;
      v.prec.x = I.x; v.prec.z = I.z;
      sautes[i] = saut ? 1 : 0;
      v.perso.racine.visible = !j.absent;
      if (v.cadence?.perso !== v.perso) v.cadence = creerCadence(v.perso, v.os, i);
      const h = heures[i] = v.cadence.prevoir(dt, saut || tousSautent ? 1 : cadenceDe(M, i, j, I, dt, salon), saut || tousSautent);
      if (h < 0) continue; // (25/12) il garde sa pose, ou la moitié du chemin vers elle : v.cadence.montrer
      v.perso.racine.position.set(I.x, 0, I.z);
      v.perso.racine.rotation.y = I.cap;
      v.cache.saut = saut || tousSautent;
      const e = etatAnim(M, j, I, p, bVue, v.cache, R * kBalle, dyB);
      if (e.humeur) e.humeur.autre = e.humeur.i != null ? vus[e.humeur.i]?.perso ?? null : null; // (23/12) celui qu'il prend par l'épaule
      if (e.humeur?.cotes) for (let q = 0; q < 2; q++) e.humeur.cotes.qui[q] = vus[e.humeur.cotes.i[q]]?.perso ?? null; // (26/12) … et ceux qui le tiennent déjà
      if (e.glisse?.i != null) e.glisse.autre = vus[e.glisse.i]?.perso ?? null; // (25/12, à deux) … celui dans les bras de qui il saute
      if (e.prend) for (let q = 0; q < 2; q++) e.prend.qui[q] = vus[e.prend.i[q]]?.perso ?? null;
      if (e.bouclier) e.bouclier.autre = vus[e.bouclier.i]?.perso ?? null; // (23/12) … celui qu'il tient à distance, et celui dont il touche le dos
      if (e.contreDos) e.contreDos.autre = vus[e.contreDos.i]?.perso ?? null;
      e.salon = salon; // (23/12) à l'accueil, il te sourit (rendu/visage.js)
      { const h = v.perso.os.hips.matrixWorld.elements; e.enjambe = couches.pour(i, h[12], h[14]); }
      poseSalon.retirer(v.perso); // (30/12) la pose de l'accueil, ôtée avant l'animateur : rien n'en reste au coup d'envoi
      v.anim.maj(e, h); if (v.cache.saut) seTenir(v.anim, e);
      if (perdu(v, M.t)) { sautes[i] = 1; v.cadence.oublier(); v.anim.maj(etatAnim(M, j, I, p, bVue, v.cache, R * kBalle, dyB), 0); }
      if (salon && i === placeDe(vitrine.equipe)) poseSalon.poser(v.perso, dt, R * BALLE_V);
      else if (salon && vitrine.pote && i === placeDe(1 - vitrine.equipe)) poseSalon.accompagner(v.perso);
    }
    mainsSurCorps.maj(vus, dt, sautent, pasDe); // (23/12) la main de l'un se pose sur l'autre, elle n'y entre plus (rendu/corps-a-corps.js)
    for (let i = 0; i < vus.length; i++) vus[i].cadence.montrer(dt, sautent(i)); // (23/12) le maillot et le short suivent le corps, une fois ses os posés (personnage.js)
    coupeSable = tousSautent; tousSautent = false;
    choc.caler(E, tB, R * kBalle, bVue, E ? vus[E.j]?.perso : null);
    bInterp.x = bVue.x; bInterp.y = Math.max(R, bVue.y - dyB); bInterp.z = bVue.z; bVue.y = bInterp.y + dyB;
    balle.position.set(bVue.x, bVue.y, bVue.z);
    // la rotation affichée est celle de la simulation (ω), dans le repère du jeu (le parent du ballon) ; un ballon plus gros
    // tourne d'autant moins vite pour rouler sur l'herbe sans patiner
    const wv = M.balle.w, wn = Math.hypot(wv.x, wv.y, wv.z);
    if (wn > 1e-4 && dt > 0) { axeB.set(wv.x / wn, wv.y / wn, wv.z / wn); qBalle.setFromAxisAngle(axeB, (wn * dt) / kBalle); balle.quaternion.premultiply(qBalle); }
    balle.userData.peau.maj(choc.forme, balle.quaternion);
    balle.visible = true;
    if (salon) poserVitrine(); else if (balle.scale.x !== kBalle) balle.scale.setScalar(kBalle);
    ombres.contact = salon ? 1.7 : 1; ombres.maj(vus, bInterp, false, balle.scale.x * (salon ? 1.35 : 1), pl.pelouse?.hauteur);
    pl.capsules?.maj(vus, balle.visible ? versMondeJeu(bVue, w) : null, R * balle.scale.x);
    // l'herbe qui marque : les corps qui glissent
    // (29/12) le sable : ce que chacun y laisse. Rien à l'accueil ni à l'école des dribbles (la toile repart à plat à chaque leçon : elle
    // repartirait entière au GPU) ; reposés d'un coup (coupeSable, sautes), ils ne laissent ni traînée ni creux
    if (sable) { sable.maj(M.t, salon || ecole.ouverte ? 0 : dt, M.joueurs, ombres.deux, ombres.bassins, bInterp, R, gerbe, coupeSable, sautes); sable.envoyer(renderer); } else if (dt > 0) marques.maj(M.t, ombres.bassins);
    // (lot C) le filet suit la balle affichée (sa toile ne travaille que la balle près d'un but, ou tant qu'il bouge)
    filet?.suivre(bInterp, M.t);
    miettes.maj(M.t, dt, M.joueurs, ombres.pieds, ombres.bassins, pl.pelouse?.hauteur ?? 0.036); // (24/12) ce qu'un appui fort en arrache
    if (dt > 0) enregistrerImage(M);
    majReperes(M, dt);
  }

  // ── (15/12, Sabri : « à l'accueil, il y a le joueur qui est au milieu […] comme sur Fortnite […] ajouter un ami »)
  // L'accueil en salon : avant le match (et après), ton joueur seul au milieu du terrain, de face, la caméra à hauteur
  // d'homme ; à sa droite, la place de ton pote (la page y pose le « + ») ; ton pote arrivé, son joueur s'y tient. Les
  // huit autres et le ballon sont cachés. Rien ne touche la simulation : seul l'affichage est déplacé.
  const poseSalon = creerPoseAccueil(), dessous = new THREE.Vector3(), oeilV = { x: 0, d: 5 }; // (30/12) ton joueur, dans la pose de l'image de Bola
  let vitrine = null; // { equipe: 0 | 1, pote: boolean }
  const vitrineActive = () => !!vitrine && (m().phase === 'attente' || (m().phase === 'fin' && !finaleDe(m()))) && !demo && !scene && !banc.auto && !simGelee(RL) && !cam.fixe && !renderer.xr.isPresenting && !ar.actif;
  const BALLE_V = 1.12; // (31/12, mesuré sur l'image de Bola : le ballon y fait 14,7 % de la hauteur du joueur, 13,2 % chez nous) le genou monte avec lui
  const LOGO_V = -0.58; // (31/12, l'image de Bola) le nom du ballon juste sous la semelle, face à nous (rad)
  const ECART_V = 0.62, PLACE_V = 0.95; // l'écart des deux joueurs ; seul, la place du « + » à ta droite
  function poserVitrine() {
    const a = placeDe(vitrine.equipe), b = placeDe(1 - vitrine.equipe);
    for (let i = 0; i < vus.length; i++) {
      const r = vus[i].perso.racine;
      if (i === a) { r.visible = true; r.position.set(vitrine.pote ? -ECART_V : 0, 0, 0); r.rotation.y = Math.atan2(oeilV.x - r.position.x, oeilV.d) - 0.14; } // (vu comme sur l'image : 8° de côté, où que soit la caméra)
      else if (i === b && vitrine.pote) { r.visible = true; r.position.set(ECART_V, 0, 0); r.rotation.y = -0.18; }
      else r.visible = false;
      if (r.visible) r.updateMatrixWorld(true); // (23/12 : les ombres lisent les os ; elles restaient à sa place du coup d'envoi, et il flottait)
    }
    // le ballon, sous son pied, à la taille de l'image (en match, il est grossi sur un petit écran : taille())
    const r = vus[a].perso.racine, roule = poseSalon.balle(dessous, R * BALLE_V); dessous.applyQuaternion(r.quaternion).add(r.position);
    balle.visible = true; balle.scale.setScalar(BALLE_V); balle.position.copy(dessous); bVue.x = bInterp.x = dessous.x; bVue.y = bInterp.y = dessous.y; bVue.z = bInterp.z = dessous.z; balle.quaternion.setFromAxisAngle(axeB.set(1, 0, 0), roule).multiply(qBalle.setFromAxisAngle(axeB.set(0, 1, 0), r.rotation.y)).multiply(qBalle.setFromAxisAngle(axeB.set(1, 0, 0), LOGO_V));
    balle.updateMatrixWorld(true); poseSalon.ombrer(balle, R);
  }
  // (22/12, Bola : « un réalisme digne de Unreal Engine avec Fortnite ») la lumière du salon : le soleil ou les projecteurs du
  // fond passent derrière toi et dessinent ton contour ; une grande lampe chaude, à gauche de la caméra, éclaire ton visage, une
  // petite, froide, son ombre. Seulement sur les joueurs (rendu/lumiere.js) : le décor garde la sienne.
  const lumiereDecor = pl.scene.userData.lumiere ?? null, lumiereSalon = lumiereDecor && (() => {
    const dos = lumiereDecor.lampes.map((l, i) => [l, lumiereDecor.eclats[i], l[3] ? 2.4 : 1.4]).filter(([l]) => l[0] < 0).slice(0, 2);
    // (30/12, mesuré sur l'image de Bola : front 177-129-103, maillot 23-22-21 ; les nôtres, 215-154-125 et 40-40-41) la grande lampe vient plus de côté, la petite et le ciel moitié moins : un côté reste dans l'ombre
    return { ...lumiereDecor, ciel: lumiereDecor.ciel.map((c) => c * 0.5), rebond: lumiereDecor.rebond.map((c) => c * 0.5), lampes: [[2.0, 2.7, 3.0, 1], [2.6, 1, -2.4, 1], ...dos.map(([l]) => l)], eclats: [[6.5, 6.2, 5.7], [0.7, 0.85, 1.1], ...dos.map(([, e, k]) => e.map((c) => c * k))] };
  })();
  /** La caméra du salon (repère du jeu, posée par versMondeJeu) ; la place du « + » à l'écran, pour la page. */
  function cameraVitrine() {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), asp = camera.aspect;
    // la moitié de ce qu'on veut voir : 1,5 m de large (les deux joueurs, ou toi et la place du « + »), 1,2 m de haut
    const d = Math.max(1.2 / t, 1.55 / (t * asp)) + 0.2;
    // en largeur, les boutons sont à droite (menu.tsx, --panneau : 42 % de l'écran, 360 px au plus, 440 sur un ordinateur) : les deux places au milieu de ce
    // qui reste ; en hauteur, la caméra regarde plus bas pour que les joueurs montent dans l'image (les boutons sont en bas)
    const milieu = vitrine.pote ? 0 : PLACE_V / 2, demi = d * t * asp;
    const ox = asp <= 1.3 ? 0 : milieu + Math.min(0.42, (cw < 1280 ? 360 : 440) / cw) * demi, oy = asp < 0.9 ? -0.55 * d * t : 0; oeilV.x = ox; oeilV.d = d;
    camera.position.copy(versMondeJeu({ x: ox, y: 1.15, z: d }, w));
    camera.lookAt(versMondeJeu({ x: ox, y: 0.98 + oy, z: 0 }, w));
    flou.force = 1; flou.net = d + 0.55; flou.rayon = 0.0105; // (les enseignes du fond se lisent encore)
    for (const v of vus) if (v.perso.racine.visible) regarder(v.perso, camera.position, 0.85);
    const px = vitrine.pote ? ECART_V : PLACE_V;
    const v = versMondeJeu({ x: px, y: 0.95, z: 0 }, new THREE.Vector3()).project(camera);
    const s = versMondeJeu({ x: px, y: 0, z: 0 }, new THREE.Vector3()).project(camera);
    const x = Math.round(((v.x + 1) / 2) * cw), y = Math.round(((1 - v.y) / 2) * ch), sol = Math.round(((1 - s.y) / 2) * ch);
    if (!etat.plus || Math.abs(etat.plus.x - x) > 2 || Math.abs(etat.plus.y - y) > 2 || Math.abs(etat.plus.sol - sol) > 2) { etat.plus = { x, y, sol }; signaler(); }
  }

  /** (lot C) Les repères : le chevron du joueur tenu de chaque équipe humaine, le receveur d'une passe, la jauge, le
   *  numéro de manette (deux humains), la flèche au sol de la charge. */
  function majReperes(M, dt) {
    const visibleJeu = !banc.auto && !demo && !ecole.prete && !coupeVue && !arbitreVu && (M.phase === 'jeu' || M.phase === 'engagement');
    // une taille constante à l'écran : sprites sans perspective, l'échelle est en « mètres à 1 m » (px × 2 tan(fov/2) / h)
    const u = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / Math.max(1, ch);
    const eq = manettes.equipes(), deux = !!(M.humains[0] && M.humains[1]);
    const dIci = (e) => !ligne || e === moi; // (25/12) en ligne, on ne voit ni à qui l'autre va la donner, ni où il vise
    const bl = M.balle, rc = bl.recepteur != null && bl.possesseur == null ? bl.recepteur : null;
    for (const e of [0, 1]) {
      const R = reperes[e], q = M.controle[e];
      const voit = visibleJeu && M.humains[e] && q != null;
      // (24/12) derrière le tireur d'un coup franc, on sait qui c'est : son repère cachait le mur et le but
      const vise = !!tirVu && q === tirVu.A.tireur;
      R.chevron.visible = voit && !vise;
      const f = e === moi && !eq[moi] && clavierJoue() ? cmdClavier.p : e === moi && !eq[moi] && tactileJoue() ? cmdTactile.p : manettes.jauge(e);
      const jauge = voit && f > 0.02;
      R.piste.visible = jauge; R.rempli.visible = jauge;
      const nm = voit && deux && eq[e] ? eq[e].index + 1 : 0;
      R.numero.visible = nm > 0;
      const us = voit ? M.joueurs[q].usure : 0;
      R.vide.visible = us > 0.004 && !vise;
      if (voit) {
        const I = vus[q].interp;
        // au-dessus de la tête (au sol, un tacle, une chute : plus bas, jamais sous 0,95 m), sans suivre le balancement
        const cible = clamp(teteY(q) + 0.24, 0.95, 2.35);
        R.hauteur += (cible - R.hauteur) * (Math.abs(cible - R.hauteur) > 0.5 ? 1 : 0.25);
        const hC = TAILLES.chevron * u;
        const part = niveauChevron(us);
        R.chevron.position.set(I.x, R.hauteur, I.z); R.chevron.scale.set(hC, hC * part, 1); R.chevron.material.map.repeat.y = part;
        if (us > 0.004) { R.vide.position.copy(R.chevron.position); R.vide.scale.set(hC, hC, 1); }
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
      viseVu[e] = null; // (la caméra le garde à l'image, s'il est au bord : majCamera)
      // (25/12) au corner, de derrière le tireur, il y reste jusqu'à la frappe, plus grand : ils sont loin
      const coin = !!tirVu?.coin && M.arret === tirVu.A && M.arret.e === e;
      if (!rv && voit && dIci(e) && bl.possesseur === q && (coin || (!M.joueurs[q].vise && !M.joueurs[q].g))) { const c = ciblePasse(M, M.joueurs[q]); if (c) { rv = true; rq = viseVu[e] = c.i; } }
      const ch = voit && dIci(e) && M.renfort?.[e] ? M._roles?.[e]?.chasseur : null, rf = ch != null && ch !== q && bl.possesseur !== q && M.joueurs[ch]?.e === e && !(bl.possesseur != null && M.joueurs[bl.possesseur].e === e);
      R.renfort.visible = rf;
      if (rf) { const I = vus[ch].interp, hR = 21 * u; R.renfort.position.set(I.x, clamp(teteY(ch) + 0.22, 0.95, 2.3), I.z); R.renfort.scale.set(hR, hR, 1); }
      R.receveur.visible = rv;
      if (rv) {
        const rc = rq;
        // (au corner, au ras de ses cheveux : celui du fond est juste sous le tableau du score, qui coupait la flèche)
        const I = vus[rc].interp, vuCoin = !!tirVu?.coin, hR = TAILLES.receveur * u * (vuCoin ? 1.35 : 1);
        R.receveur.position.set(I.x, clamp(teteY(rc) + (vuCoin ? 0.14 : 0.22), 0.95, 2.3), I.z); R.receveur.scale.set(hR, hR, 1);
      }
      // (lot A) la flèche de la charge
      const fl = fleches[e], V = q != null && dIci(e) ? M.joueurs[q].vise : null;
      fl.visible = visibleJeu && !!V && !(tirVu && (tirVu.coin || visee.montre || !M.arret || M.arret.part != null)); // (24/12 : devant un mur, la frappe a la sienne, en l'air ; 25/12, le corner aussi)
      if (fl.visible) {
        const I = vus[q].interp, dx = V.x - I.x, dz = V.z - I.z, a = Math.atan2(dx, dz);
        fl.position.set(I.x + Math.sin(a) * 0.45, 0.06, I.z + Math.cos(a) * 0.45);
        fl.rotation.set(0, a, 0);
        fl.scale.setScalar(1.1 + 2.6 * Math.max(V.p, f));
      }
    }
    // le point de chute d'une balle en l'air, et celui de la passe en l'air qu'on est en train de charger
    const V = [0, 1].map((e) => (dIci(e) && M.humains[e] && M.controle[e] != null ? M.joueurs[M.controle[e]].vise : null)).find((q) => q?.haut) ?? null;
    chute.maj(M, visibleJeu && !!(M.humains[0] || M.humains[1]), V, dt, Math.min(cw, ch) <= 500 ? 1.2 : 1);
    // (24/12) le tireur d'un coup franc que tient un humain d'ici
    const At = tirVu && visibleJeu ? M.arret : null, tireur = At && M.humains[At.e] && dIci(At.e) ? M.joueurs[At.tireur] : null;
    vueVisee.hauteur = renderer.domElement.height; vueVisee.dpr = renderer.domElement.height / Math.max(1, ch); vueVisee.tan = Math.tan((camera.fov * Math.PI) / 360);
    visee.maj(M, tireur, dt, vueVisee, reduit);
  }

  function versMondeDir(v, out) { return miroir ? out.set(-v.z, v.y, v.x) : out.set(v.z, v.y, -v.x); }
  const celebreVu = { x: 0, z: 0, cap: 0, vx: 0, vz: 0 }, moiVu = { x: 0, z: 0, part: 1 }, cibleVue = { x: 0, z: 0, part: 1 }, fondVu = { x: 0, z: 0 };
  const viseVu = [null, null], placeVue = (i) => vus[i].interp; // (celui à qui irait la passe de chaque équipe humaine)
  // (24/12) la fête : son second plan, choisi une fois ; le terrain où la caméra peut se poser, loin des filets
  const plan2 = { F: null, P: undefined, on: false };
  const placeLibre = (x, z, h) => peutSePoser(m(), plan2.F, x, z, h, miroir ? -1 : 1);
  const feteVue = { x: 0, z: 0, h: 1, haut: 1.8, fx: 0, fz: 0, t: 0, cote: 1, cadre: null };

  const horlogeTexte = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

  const autresVus = vus.map(() => ({ x: 0, z: 0 }));
  /**
   * Un joueur entre la caméra et celui qu'elle filme (la place j), ou collé à elle, est caché le temps de l'image (pos et cible : repère du
   * jeu, ou vu : sens −1 ; loin : à plus de tant de mètres d'elle, il reste). (26/12) avec(k) : celui-là est dans ses bras, il reste aussi ;
   * dans une fête sur douze, un copain disparaissait et le buteur gardait le bras levé autour de personne.
   */
  function degagerVue(pos, cible, j, sens = 1, loin = Infinity, avec = null) {
    const bx = cible.x - pos.x, bz = cible.z - pos.z, L2 = bx * bx + bz * bz || 1;
    for (let k = 0; k < vus.length; k++) {
      const r = vus[k].perso.racine;
      if (k === j || !r.visible) continue;
      const px = r.position.x * sens - pos.x, pz = r.position.z * sens - pos.z, u = (px * bx + pz * bz) / L2;
      if (u < 0.92 && Math.hypot(px - bx * Math.max(0, u), pz - bz * Math.max(0, u)) < 0.7 && Math.hypot(px, pz) < (avec?.(k) ? Math.min(loin, 0.65) : loin)) r.visible = false;
    }
  }
  /** Dans les bras de celui qu'on filme : un copain qui l'a rejoint (sim/fete.js), l'autre du check ou de la mi-temps. */
  function dansSesBras(k) {
    const M = m(), T = finaleDe(M);
    if (T?.plan === 'check' ? T.paires[0].b === k : (pauseVue?.plan === 'marche' && pauseVue.b === k) || coupeVue?.avec === k) return true;
    for (const C of M.fete?.copains ?? []) if (C.i === k) return C.la;
    return false;
  }

  /** Le milieu des deux du check (sim/final.js), ou de ceux de la mi-temps (sim/pause.js), et sa vitesse. */
  const deuxVus = { x: 0, z: 0, cap: 0, vx: 0, vz: 0 }, milieuVu = { x: 0, z: 0 }, tirCam = { x: 0, z: 0, zb: 0, cote: 1, t: 0, partie: false };
  function entreEux(P) {
    const i = P.avec != null ? P.j : P.a, k = P.avec ?? P.b, A = vus[i].interp, B = vus[k].interp, a = m().joueurs[i].v, b = m().joueurs[k].v; // (31/12 : ou celui qui se relève, et celui qui l'aide)
    deuxVus.x = (A.x + B.x) / 2; deuxVus.z = (A.z + B.z) / 2; deuxVus.cap = A.cap; deuxVus.vx = (a.x + b.x) / 2; deuxVus.vz = (a.z + b.z) / 2;
    return deuxVus;
  }
  /**
   * (25/12) Un corner, de derrière le tireur : ce qui est entre la caméra et lui n'est pas dessiné (un mât, un passant : CORNER_TELE.devant), et les deux
   * côtés du terrain qui touchent ce corner s'ouvrent (plateau.js et plateau-hippodrome.js, ouvrirCoin). A : la balle arrêtée, ou null.
   */
  let coinVu = null;
  const presDe = camera.near;
  function viderDevant(A) {
    if (A === coinVu) return;
    const s = miroir ? -1 : 1; coinVu = A;
    pl.ouvrirCoin?.(A ? Math.sign(A.z) * s : 0, A ? -Math.sign(A.x) * s : 0);
    if (A) figurants?.ecarter(A.vue.z * s, -A.vue.x * s, CORNER_TELE.gens); else figurants?.ecarter(0, 0);
    camera.near = A ? tele.coin.pres : presDe; camera.updateProjectionMatrix();
    // (chacun vient d'être posé à sa place, d'un coup : un ralenti ne commence pas avant)
    if (A && RL.etat === 'direct') viderTampon(tampon);
  }
  const SEUIL = pl.image.reglages.seuil;
  function majCamera(dt) {
    const M = m(); if (!tirVu?.coin) viderDevant(null);
    const salon = vitrineActive(); if (lumiereDecor) pl.scene.userData.lumiere = salon ? lumiereSalon : lumiereDecor;
    SALON.value = salon ? 1 : 0; // (le noir du tissu et du cuir, joueur-sculpte.js)
    const seuil = salon ? Math.max(1.5, SEUIL) : SEUIL; if (seuil !== pl.image.reglages.seuil) pl.image.regler({ seuil }); // (30/12, le jury : « un liseré orangé autour des bras ») à l'accueil, la peau éclairée ne fait plus de halo sur le fond noir
    if (salon) { cameraVitrine(); return; }
    if (ecole.prete) {
      ecole.cadrer(vus, Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), camera.aspect, dt, cam.pos, cam.regard);
      versMonde(cam.pos, camera.position); camera.lookAt(versMonde(cam.regard, w)); flou.force = 0;
      return;
    }
    flou.force = 0; flou.rayon = 0.0045;
    // le banc peut poser la caméra (plan serré, immobile pendant la pose : aucun tremblement)
    if (cam.fixe) {
      cam.pos.set(...cam.fixe.pos); cam.regard.set(...cam.fixe.regard);
      versMonde(cam.pos, camera.position);
      camera.lookAt(versMonde(cam.regard, w));
      if (cam.fixe.net) { flou.force = 1; flou.net = cam.fixe.net; }
      return;
    }
    const ph = M.phase;
    // (après la ligne, la caméra de la télé reste 0,6 s sur le but ; puis celle de la fête attend le buteur au bout de sa course :
    // sim/fete.js, rendu/camera.js)
    // (23/12) un buteur encore au sol (ciseau, retourné, tête plongeante) : la télé glisse vers lui et se resserre pendant qu'il se relève,
    // puis la coupe le prend de face, lancé vers la caméra. Avant, un gros plan d'une demi-seconde, dans son dos, derrière deux défenseurs
    // (23/12) la fin du match, plan par plan (sim/final.js) : la télé quitte la balle pour les gagnants, la fête de la vedette, puis le check
    // (23/12) la mi-temps (sim/pause.js) : la télé va vers ton joueur et celui qui le rejoint, puis recule devant eux
    const T = finaleDe(M), check = T?.plan === 'check' ? T.paires[0] : null, Pa = pauseVue, marche = Pa?.plan === 'marche' ? Pa : null;
    const F = ph === 'but' ? M.fete : null, fete = T ? (T.plan === 'fete' ? M.fete : null) : F && F.t > FETE.coupe && (F.etape > 1 || (F.etape === 1 && F.tE > 0.28)) ? F : null; // (tE : il a fini de se tourner)
    // (23/12) un plan de coupe (sim/coupe.js) : la caméra de la fête, plus près, sur celui qui vient de manquer, ou sur le gardien
    const C = coupeVue, sujet = C ? C.j : marche ? marche.a : T ? M.fete?.j ?? T.paires?.[0]?.a ?? placeDe(moi) : ph === 'but' && cam.buteur != null ? cam.buteur : placeDe(moi);
    const face = ph === 'intro' || (ph === 'fin' && T?.plan !== 'tele') || ph === 'attente' || !!C || !!marche || !!fete || (!!F && F.t > FETE.auSol) || arbitreVu, releve = F && !face && F.etape < 1 && F.t > FETE.coupe - 0.2 ? vus[F.j].interp : null;
    const Ar = arbitreVu ? arbitre.vu : null; // (23/12) l'arbitre, qui siffle et montre
    // la caméra de la télé (rendu/camera.js : elle anticipe la balle, par un ressort critique ; aucun tremblement)
    const b = M.balle;
    const E = entreeCam;
    E.fov0 = cw > ch ? 34 : 60;
    E.large = cw > ch; E.petit = cw > ch && ch <= 500; E.px = cw; E.tactile = tactile.actif; E.fov = tele.fov ? E.fov0 : camera.fov; E.aspect = camera.aspect; E.intro = ph === 'intro' || ph === 'attente';
    E.celebre = check || marche ? entreEux(check ?? marche) : C?.avec != null ? entreEux(C) : Ar ?? (face ? vus[sujet].interp : null);
    E.raccord = (raccord && (ph === 'jeu' || ph === 'mitemps') && !face) || autrePlan || (!!T && T.plan !== planFin); raccord = autrePlan = false; planFin = T?.plan ?? null;
    E.aJouer = M.arret != null || b.garde != null;
    E.bassin = ph === 'but' && face && cam.buteur != null ? w.setFromMatrixPosition(vus[cam.buteur].perso.os.hips.matrixWorld).y : null;
    E.balle.x = bInterp.x; E.balle.y = bInterp.y; E.balle.z = bInterp.z; E.balle.vx = b.v.x; E.balle.vz = b.v.z;
    E.zBut = b.tir ? butDe(1 - b.tir.e) : ph === 'but' && M.butEquipe != null ? butDe(1 - M.butEquipe) : null;
    if (releve) { E.balle.x = releve.x; E.balle.y = 0; E.balle.z = releve.z; E.balle.vx = E.balle.vz = 0; E.zBut = null; }
    E.pres = releve ? 0.6 : null;
    if (T?.plan === 'tele') { const V = vus[sujet].interp; E.balle.x = V.x; E.balle.y = 0; E.balle.z = V.z; E.balle.vx = E.balle.vz = 0; E.zBut = null; }
    if (Pa && !marche) { const V = entreEux(Pa); E.balle.x = V.x; E.balle.y = 0; E.balle.z = V.z; E.balle.vx = E.balle.vz = 0; E.zBut = null; }
    // (26/12) derrière le tableau de la mi-temps, le rond central et les joueurs qui regagnent leur place ; avant, la balle restée seule à la touche
    if (ph === 'mitemps' && !Pa) { E.balle.x = E.balle.y = E.balle.z = 0; E.balle.vx = E.balle.vz = 0; E.zBut = null; }
    E.fete = null; feteVue.cadre = null; feteVue.assis = 0;
    if (C) {
      const v = M.joueurs[C.j].v, s = miroir ? -1 : 1;
      feteVue.x = C.cx * s; feteVue.z = C.cz * s; feteVue.fx = C.fx * s; feteVue.fz = C.fz * s; feteVue.h = C.h; feteVue.cote = C.cote;
      feteVue.haut = teteY(C.j) + 0.27; feteVue.t = M.t - C.de; feteVue.cadre = COUPE_TELE; E.fete = feteVue;
      if (C.avec != null) { // (31/12) la main tendue : les deux ; tant que l'un est assis, il tient toute sa longueur derrière ses pieds : l'image va vers lui, et s'ouvre
        const u = clamp((M.t - C.de - 0.4) / 0.9, 0, 1), k = 1 - u * u * (3 - 2 * u);
        feteVue.haut = Math.max(feteVue.haut, teteY(C.avec) + 0.27); feteVue.cadre = MAIN_TELE; feteVue.assis = k;
        E.celebre.x -= Math.sin(C.hv) * MAIN_TELE.vers * k * s; E.celebre.z -= Math.cos(C.hv) * MAIN_TELE.vers * k * s;
      }
      E.celebre.vx = v.x; E.celebre.vz = v.z;
    }
    if (Ar) { // (d'en face, un peu du côté de son bras ; lui, du côté d'où le bras part)
      const s = miroir ? -1 : 1, v = siffle.e === 0 ? -1 : 1;
      feteVue.x = (Ar.x + 4.5) * s; feteVue.z = (Ar.z + 0.8 * v) * s; feteVue.fx = Ar.x * s; feteVue.fz = Ar.z * s; feteVue.h = 1.42; feteVue.cote = v;
      feteVue.haut = Ar.tete + 0.27; feteVue.t = M.t - siffle.t0 - ARBITRE_TELE.de; feteVue.cadre = ARBITRE_TELE; E.fete = feteVue;
    }
    if (fete) {
      const N = FINS[fete.nom], v = M.joueurs[fete.j].v, I = E.celebre, s = miroir ? -1 : 1;
      feteVue.x = fete.cx * s; feteVue.z = fete.cz * s; feteVue.fx = (fete.ax ?? fete.fx) * s; feteVue.fz = (fete.az ?? fete.fz) * s; feteVue.h = N.h; feteVue.cote = fete.u < 0.5 ? 1 : -1;
      // (le haut de sa tête, ou de celle d'un partenaire qui l'a rejoint)
      feteVue.haut = teteY(fete.j); for (const C of fete.copains ?? []) if (C.la) feteVue.haut = Math.max(feteVue.haut, teteY(C.i)); feteVue.haut += 0.27;
      feteVue.t = reduit ? -1 : fete.t - fete.tFin; feteVue.cadre = N.cadre ? CADRES_FETE[N.cadre] : null; E.fete = feteVue;
      I.vx = v.x; I.vz = v.z;
      // (24/12) il a fini, les siens sont là : on change de plan, une fois (rendu/camera.js, PLAN2) ; au coup de sifflet final, le plan d'après est celui du check
      if (plan2.F !== fete) { plan2.F = fete; plan2.P = undefined; plan2.on = false; }
      if (!reduit && !fete.finale && fete.etape === 3 && fete.tE > PLAN2.de && !fete.passe) {
        if (plan2.P === undefined) plan2.P = secondPlan(fete, placeLibre);
        const P2 = plan2.P;
        if (P2) {
          if (!plan2.on) { plan2.on = true; E.raccord = true; }
          feteVue.x = P2.x * s; feteVue.z = P2.z * s; feteVue.fx = fete.fx * s; feteVue.fz = fete.fz * s; feteVue.h = P2.h; feteVue.cote = P2.cote; feteVue.t = fete.tE - PLAN2.de; feteVue.cadre = PLAN2[P2.nom];
        }
      }
    }
    // (25/12) où en est la télé, pour la page : 0, le plan large ; 1, le buteur ; 2, le second plan. Le mot BUT part quand elle va le chercher, sa
    // carte quand elle change de plan : la mêlée se fête dans une image nue
    const vueFete = ph === 'but' && fete ? (plan2.on ? 2 : 1) : 0;
    if (etat.fete !== vueFete) { etat.fete = vueFete; signaler(); }
    if (check) {
      const s = miroir ? -1 : 1;
      feteVue.x = check.cx * s; feteVue.z = check.cz * s; feteVue.fx = check.x * s; feteVue.fz = check.z * s; feteVue.h = FINAL.h; feteVue.cote = check.cote;
      feteVue.haut = Math.max(teteY(check.a), teteY(check.b)) + 0.27; feteVue.t = reduit ? -1 : T.tP - 0.4; feteVue.cadre = CHECK_TELE; E.fete = feteVue;
    }
    if (marche) { // (elle recule d'un trait, à l'instant affiché : leurs pas ne la secouent pas)
      const s = miroir ? -1 : 1, Q = milieuPause(marche, instantAffiche(boucleSim), milieuVu);
      feteVue.fx = Q.x * s; feteVue.fz = Q.z * s; feteVue.x = (Q.x + Math.sin(marche.cam) * PAUSE.d) * s; feteVue.z = (Q.z + Math.cos(marche.cam) * PAUSE.d) * s; feteVue.h = PAUSE.h; feteVue.cote = -marche.g;
      feteVue.haut = Math.max(teteY(marche.a), teteY(marche.b)) + 0.27; feteVue.t = marche.tP - 0.6; feteVue.cadre = PAUSE_TELE; E.fete = feteVue;
    }
    // (15/12, en ligne) l'invité : la caméra est calculée dans le repère « vu » (le jeu retourné), voir poserMiroir
    if (miroir) {
      if (E.celebre) { const I = E.celebre; celebreVu.x = -I.x; celebreVu.z = -I.z; celebreVu.cap = I.cap + Math.PI; celebreVu.vx = -(I.vx ?? 0); celebreVu.vz = -(I.vz ?? 0); E.celebre = celebreVu; }
      E.balle.x = -E.balle.x; E.balle.z = -E.balle.z; E.balle.vx = -E.balle.vx; E.balle.vz = -E.balle.vz;
      if (E.zBut != null) E.zBut = -E.zBut;
    }
    // (22/12) le joueur qu'on tient, tant qu'il est dans le coup, et le point de chute ; (25/12) dès que sa jambe s'arme, celui qui va
    // recevoir la passe, et avant, celui à qui elle irait (le chevron creux). À deux devant le même écran ou en ligne, seulement celui à
    // qui la passe est destinée : la même image pour les deux
    const seul = ph === 'jeu' && !miroir && (M.humains[0] ? 1 : 0) + (M.humains[1] ? 1 : 0) === 1, eh = M.humains[0] ? 0 : 1;
    E.moi = ph === 'jeu' ? quiSuivre(M, seul ? eh : null, bInterp, placeVue, moiVu) : null;
    if (E.moi && miroir) { moiVu.x = -moiVu.x; moiVu.z = -moiVu.z; }
    E.chute = seul && chute.point ? chute.point : null;
    const ic = seul && !M.arret ? viseVu[eh] : null;
    E.cible = null;
    if (ic != null) { const I = vus[ic].interp; cibleVue.x = I.x; cibleVue.z = I.z; cibleVue.part = clamp((18 - Math.hypot(I.x - bInterp.x, I.z - bInterp.z)) / 3, 0, 1); E.cible = cibleVue; }
    E.duel = ph === 'jeu' && duelPresDuBut(M, porteur(M));
    // (23/12) une balle arrêtée, jusqu'à la frappe : au corner, le ballon et le second poteau dans le même cadre ; à la touche et
    // au coup franc, le ballon et le milieu du terrain un peu plus haut (du côté de la caméra, ses partenaires sortaient par le haut)
    // (25/12) et pendant que le centre vole : la télé revient à la frappe
    const arret = ph === 'jeu' ? M.arret ?? M.coin ?? null : null;
    E.fond = arret ? fondVu : null;
    if (arret) {
      const s = miroir ? -1 : 1, zb = butDe(1 - arret.e), v = Math.sign(zb);
      fondVu.x = arret.places ? -2.3 * Math.sign(arret.x) * s : -2; fondVu.z = (arret.places ? zb - 2.6 * v : clamp(arret.z + 3 * v, -13, 13)) * s;
    }
    // (25/12) à la sortie de but, celui des siens qui est de notre côté : il attendait sous le bas de l'image, derrière les boutons
    if (b.garde == null || ph !== 'jeu') aRelancer = false;
    if (aRelancer) {
      const k = M.joueurs[b.garde], s = miroir ? -1 : 1; let q = null;
      for (const j of M.joueurs) if (j.e === k.e && !j.gardien && !j.absent && Math.hypot(j.p.x - k.p.x, j.p.z - k.p.z) < 13 && (!q || j.p.x * s > q.p.x * s)) q = j;
      if (q) { fondVu.x = q.p.x * s; fondVu.z = q.p.z * s; E.fond = fondVu; }
    }
    // (24/12) un coup franc devant un mur : derrière le tireur
    const V = !face ? tirVu : null;
    E.coupFranc = V && !V.coin ? tirCam : null; E.corner = V?.coin ? tirCam : null; E.reduit = reduit;
    if (V) { const s = miroir ? -1 : 1; tirCam.x = V.x * s; tirCam.z = V.z * s; tirCam.zb = V.zb * s; tirCam.cote = V.cote; tirCam.t = M.t - V.t0; tirCam.partie = V.part != null; }
    const filme = face && !Ar ? sujet : -1, sens = miroir ? -1 : 1;
    if (face) for (let i = 0; i < vus.length; i++) { const v = vus[i].interp, a = autresVus[i]; a.x = i === filme || M.joueurs[i].absent ? 1e3 : v.x * sens; a.z = v.z * sens; }
    E.autres = face ? autresVus : null;
    majCameraTele(tele, E, dt);
    { const f = tele.fov ?? E.fov0; if ((tele.fov || zoomee) && Math.abs(camera.fov - f) > 0.005) { camera.fov = f; camera.updateProjectionMatrix(); } zoomee = !!tele.fov; }
    // (pendant la fête, ses partenaires sont autour de lui : seul celui qui passe sous le nez de la caméra s'efface)
    if (face && ph !== 'intro' && !reduit) degagerVue(tele.pos, E.celebre, filme, sens, (fete || C || check || marche) && !Ar ? 1.7 : Infinity, fete || check || marche || C ? dansSesBras : null);
    if (V) degagerVue(tele.pos, E.balle, V.A.tireur, sens, V.part == null ? 4.6 : 2.2);
    if (V?.coin) viderDevant(V.A);
    cam.pos.set(tele.pos.x, tele.pos.y, tele.pos.z); cam.regard.set(tele.regard.x, tele.regard.y, tele.regard.z);
    cam.recul = tele.recul;
    // (23/12) la barrière du côté de la caméra s'efface autour d'un ballon bas joué contre elle (plateau-hippodrome.js, effacer) ; (25/12) au Stade
    // BOLA, les panneaux (plateau.js), et tout de suite quand l'image coupe : à la touche, on voit les jambes de celui qui la joue
    if (pl.effacer) {
      const bas = face || V ? 0 : THREE.MathUtils.smoothstep(E.balle.x, 6.2, 7.8) * (1 - THREE.MathUtils.smoothstep(E.balle.y, 1.1, 2));
      barriereVue += (bas - barriereVue) * (tele.coupe ? 1 : 1 - Math.exp(-dt / 0.14)); pl.effacer(E.balle.z, 0.8 * barriereVue);
    }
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
    // (22/12) un joueur filmé en pied (la présentation, le but, la fin) : le décor se floute derrière lui à mesure que la caméra
    // arrive, et redevient net quand elle repart
    flouT = tele.coupe ? (face ? 1 : 0) : flouT + ((face ? 1 : 0) - flouT) * (1 - Math.exp(-dt * 6));
    if (face) flouQui = check || marche ? entreEux(check ?? marche) : C?.avec != null ? entreEux(C) : Ar ?? vus[sujet].interp;
    if (flouQui && flouT > 0.02) { const d = camera.position.distanceTo(versMondeJeu({ x: flouQui.x, y: 1.2, z: flouQui.z }, w)); flou.force = flouT * clamp((9 - d) / 3.5, 0, 1); flou.net = d + 0.7; }
  }
  // (22/12) le flou d'arrière-plan (rendu/image.js) : l'accueil, un joueur filmé en pied et les ralentis ; jamais en jeu
  const flou = pl.image.flou;
  let flouT = 0, flouQui = null, barriereVue = 0;
  const arrPos = new THREE.Vector3(), arrVise = new THREE.Vector3();
  let arrFov = false, zoomee = false;

  // ── le ralenti du but (rendu/ralenti.js) : le tampon de ce que l'écran a montré, relu sans faire avancer la sim ──
  // une image = pour chaque joueur : visible, x, z, cap, son bassin (x, z, y : où est vraiment son corps, pour choisir les plans), le corps (position, quaternion), son visage (23/12, visage-bola.js), chaque os
  // (position, quaternion) ; puis le ballon (position, quaternion). RALENTI.frequence images par seconde de jeu (rendu/ralenti.js).
  const genres = [];
  const pousser = (g, n = 1) => { for (let i = 0; i < n; i++) genres.push(i === 0 ? g : 0); };
  for (const { os: l } of vus) { pousser(3); pousser(0, 2); pousser(2); pousser(0, 3); pousser(0, 3); pousser(1, 4); pousser(0, VISAGE.length); for (let i = 0; i < l.length; i++) { pousser(0, 3); pousser(1, 4); } }
  pousser(0, 3); pousser(1, 4);
  const tampon = creerTampon(genres.length, Uint8Array.from(genres));
  const RL = creerRalenti({ reduit });
  const imageR = new Float32Array(genres.length), sauveR = new Float32Array(genres.length);
  const sortieR = {}, camR = {};
  let planR = null;
  const ecrireQ = (D, o, q) => { D[o] = q.x; D[o + 1] = q.y; D[o + 2] = q.z; D[o + 3] = q.w; return o + 4; };
  const ecrireV = (D, o, v) => { D[o] = v.x; D[o + 1] = v.y; D[o + 2] = v.z; return o + 3; };
  const versJeu = new THREE.Matrix4(), bassin = new THREE.Vector3();
  function ecrireImage(D, o) {
    versJeu.copy(monde.matrixWorld).invert();
    for (let k = 0; k < vus.length; k++) {
      const r = vus[k].perso.racine, c = vus[k].perso.corps, h = vus[k].perso.os.hips; h.updateWorldMatrix(true, false); bassin.setFromMatrixPosition(h.matrixWorld).applyMatrix4(versJeu);
      D[o++] = r.visible ? 1 : 0; D[o++] = r.position.x; D[o++] = r.position.z; D[o++] = r.rotation.y; D[o++] = bassin.x; D[o++] = bassin.z; D[o++] = bassin.y;
      o = ecrireV(D, o, c.position); o = ecrireQ(D, o, c.quaternion);
      const f = c.userData.visage?.v; for (let i = 0; i < VISAGE.length; i++) D[o++] = f ? f[i] : 0;
      for (const b of vus[k].os) { o = ecrireV(D, o, b.position); o = ecrireQ(D, o, b.quaternion); }
    }
    o = ecrireV(D, o, balle.position); ecrireQ(D, o, balle.quaternion);
  }
  function poserImage(D, t = null) {
    let o = 0;
    for (let k = 0; k < vus.length; k++) {
      const r = vus[k].perso.racine, c = vus[k].perso.corps;
      r.visible = D[o++] > 0.5; r.position.set(D[o++], 0, D[o++]); r.rotation.y = D[o++]; o += 3;
      c.position.set(D[o], D[o + 1], D[o + 2]); c.quaternion.set(D[o + 3], D[o + 4], D[o + 5], D[o + 6]); o += 7;
      const F = c.userData.visage; if (F) { for (let i = 0; i < VISAGE.length; i++) F.v[i] = D[o + i]; F.maj(); } o += VISAGE.length;
      for (const b of vus[k].os) { b.position.set(D[o], D[o + 1], D[o + 2]); b.quaternion.set(D[o + 3], D[o + 4], D[o + 5], D[o + 6]); o += 7; }
      vus[k].perso.majTete?.();
    }
    balle.position.set(D[o], D[o + 1], D[o + 2]); balle.quaternion.set(D[o + 3], D[o + 4], D[o + 5], D[o + 6]);
    // (23/12) au ralenti, sa vraie course et sa forme : le tampon n'en a qu'une image de temps en temps
    const E = t == null ? undefined : trace.lire(t, bInterp), dyB = LEVE + R * (kBalle - 1), b = balle.position;
    if (E !== undefined) b.set(bInterp.x, bInterp.y + dyB, bInterp.z);
    choc.retenir(E, t, R * kBalle, b); choc.caler(E, t, R * kBalle, b, E ? vus[E.j]?.perso : null); b.y = Math.max(R + dyB, b.y);
    balle.userData.peau.maj(choc.forme, balle.quaternion);
  }
  /** après la pose d'une image du direct : dans le tampon (pas pendant la lecture, ni hors du jeu) */
  function enregistrerImage(M) {
    if (simGelee(RL)) return;
    if (M.phase !== 'jeu' && M.phase !== 'but' && M.phase !== 'engagement') return;
    const t = instantAffiche(boucleSim); // (23/12 : l'instant montré, pas celui du dernier pas, jusqu'à 8 ms plus tard)
    enregistrer(tampon, t, ecrireImage);
    suivreRalenti(RL, tampon, t);
  }
  // (23/12) la transition de la télé : un volet (diffusion.tsx, Volet) entre dans l'image, la couvre au bout de VOLET s, et la coupe
  // se fait dessous : de la fête au ralenti, du ralenti (ou de la fête) au coup d'envoi, où chacun est déjà à sa place
  const VOLET = 0.34;
  let voletT = 0, voletFait = null, voletPour = null, voletFin = false; // (voletFin : celui de la fin de ce ralenti est passé)
  function sousLeVolet(fait = null) {
    if (voletT > 0) { voletFait ??= fait; return; }
    voletT = VOLET; voletFait = fait; etat.volet++; signaler();
  }
  function pasVolet(dt) {
    if (voletT <= 0) return;
    voletT -= dt;
    if (voletT <= 0) { const f = voletFait; voletFait = null; f?.(); }
  }
  // (24/12) où est chacun à un instant du tampon : le ralenti essaie ses caméras à blanc, et garde celles où l'on voit la balle et le buteur
  // (25/12, rendu/ralenti-plans.js). On ne relit que ça, pas les os.
  const departs = [0]; for (const { os: l } of vus) departs.push(departs.at(-1) + 14 + VISAGE.length + 7 * l.length);
  const lus = [...vus.flatMap((_, k) => [0, 4, 5, 6].map((q) => departs[k] + q)), ...[0, 1, 2].map((q) => departs.at(-1) + q)], lu = new Float32Array(lus.length), lui = [0, 0, 0], ouLui = { x: 0, z: 0 }, ouBalle = { x: 0, y: 0, z: 0 };
  function placesA(t) {
    const D = lireQuelques(tampon, t, lus, lu), o = lus.length - 3;
    return { balle: { x: D[o], y: D[o + 1], z: D[o + 2] }, corps: vus.map((_, k) => (D[4 * k] > 0.5 ? { x: D[4 * k + 1], z: D[4 * k + 2], y: D[4 * k + 3], gardien: !!m().joueurs[k].gardien } : null)) };
  }
  const fovRalenti = (c) => fovPlan(c, cw > ch);
  function commencerRalenti(impose = null) {
    const I = RL.info, ici = [departs[I.j] + 4, departs[I.j] + 5], la = [0, 1, 2].map((q) => departs.at(-1) + q);
    I.lui = (t) => { lireQuelques(tampon, RL.tBut + t, ici, lui); ouLui.x = lui[0]; ouLui.z = lui[1]; return ouLui; };
    I.balle = (t) => { lireQuelques(tampon, RL.tBut + t, la, lui); ouBalle.x = lui[0]; ouBalle.y = lui[1]; ouBalle.z = lui[2]; return ouBalle; };
    choisirPlans(RL, tampon, placesA, (c) => { const y = Math.tan(THREE.MathUtils.degToRad(fovRalenti(c)) / 2); return { x: y * (cw / ch), y }; }, impose);
    if (!lancerRalenti(RL, tampon)) return;
    ecrireImage(sauveR, 0);
    planR = null; voletFin = false; barriereVue = 0; pl.effacer?.(0, 0);
    etat.ralenti = true; etat.angle = 0; etat.message = null; signaler();
    for (const o of [...objetsReperes, ...fleches]) o.visible = false;
  }
  function finirRalenti() {
    poserImage(sauveR);
    for (const v of vus) v.perso.majTissu?.(0);
    renderer.toneMappingExposure = expoBase;
    camera.fov = cw > ch ? 34 : 60; camera.updateProjectionMatrix();
    etat.ralenti = false; signaler();
    // (sous le volet) les derniers instants de la fête ne se revoient pas : le jeu file jusqu'au coup d'envoi, pas à pas
    if (ligne) ligne.acc += Math.max(0, m().phaseT);
    else if (!gele) for (let k = 0; k < 120 && m().phase === 'but'; k++) avancerPas(boucleSim, 1, lireEntrees);
  }
  function lireRalenti(dtReel) {
    const o = avancerRalenti(RL, tampon, dtReel, sortieR);
    if (o.fini) { finirRalenti(); return; }
    // (25/12) un seul : un but sur douze, il repassait aussitôt une seconde fois, le direct entrevu entre les deux
    if (!voletFin && dureeRalenti(RL) - RL.lu < VOLET) { voletFin = true; sousLeVolet(); }
    lireTampon(tampon, o.t, imageR);
    poserImage(imageR, o.t);
    const premier = o.plan !== planR; planR = o.plan;
    if (etat.angle !== RL.plan) { etat.angle = RL.plan; signaler(); } // (les cartes du duel s'en vont avec le premier angle : diffusion.tsx, Ralenti)
    for (const v of vus) v.perso.majTissu?.(premier ? 0 : dtReel * o.vitesse);
    // (15/12) le gros plan de la célébration : où est le buteur à cette image, et vers où il regarde (repère du jeu)
    const RB = RL.info.j != null ? vus[RL.info.j]?.perso.racine : null;
    if (RB && RL.info.cible) {
      // (la racine d'un joueur est posée dans le repère du jeu, comme le ballon : rotation.y est son cap)
      const C = RL.info.cible, ry = RB.rotation.y;
      C.x = RB.position.x; C.z = RB.position.z; C.fx = Math.sin(ry); C.fz = Math.cos(ry);
      if (o.plan.nom === 'geste') C.y = vus[RL.info.j].perso.os.hips.getWorldPosition(w).y;
    }
    cameraPlan(camR, o.plan, RL.info, balle.position, dtReel, premier, o.t - RL.tBut);
    // (15/12, reste : « un joueur passe parfois devant la caméra du gros plan ») au gros plan d'un geste, un joueur entre la caméra et le buteur
    // est caché le temps de l'image (la suivante le repose depuis le tampon) ; ailleurs, le plan est choisi pour que personne n'y passe
    if (o.plan.nom === 'geste' && RB) degagerVue(camR.pos, RB.position, RL.info.j);
    const f = fovRalenti(camR);
    if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
    versMondeJeu(camR.pos, camera.position);
    camera.lookAt(versMondeJeu(camR.regard, w));
    renderer.toneMappingExposure = expoBase * (1 - o.noir);
    flou.force = camR.net ? 1 : 0; flou.net = camR.net || 4; flou.rayon = camR.flou;
    ombres.maj(vus, balle.position, true, kBalle, pl.pelouse?.hauteur);
    pl.capsules?.maj(vus, versMondeJeu(balle.position, w), R * kBalle);
    filet?.suivre(balle.position, o.t);
    // (23/12) le tampon ne garde pas le public : il revit le but, au ralenti lui aussi (avant, il restait figé derrière le filet)
    figurants?.revoir(o.t - RL.tBut, dtReel * o.vitesse, premier, RL.info.e, balle.getWorldPosition(vFigurants));
    arbitre?.revoir(o.t - RL.tBut, dtReel * o.vitesse, premier, balle.position, camera);
    peindreEcran(`${etat.noirs}-${etat.blancs}-${horlogeTexte(etat.reste)}`, etat.noirs, etat.blancs, horlogeTexte(etat.reste));
    if (banc.rendu) dessiner(performance.now() / 1000);
  }
  // passer le ralenti : un toucher (la page), A / ✕ (manettes.js), Entrée, Espace, D ou Échap
  const clavierRalenti = (e) => {
    if (e.repeat) return;
    if ((simGelee(RL) || m().phase === 'but' || coupeVue || arbitreVu || pauseVue || finaleDe(m())) && ['Enter', ' ', 'd', 'D', 'Escape'].includes(e.key)) passer();
    // (la mi-temps se termine de même ; pas quand un bouton de la page a le focus, il a déjà sa réponse)
    else if (m().phase === 'mitemps' && (e.key === 'Enter' || e.key === ' ') && !e.target?.closest?.('button')) ordre({ pret: true });
  };
  // (15/12, en ligne) passer le ralenti le passe aussi chez l'autre : personne n'attend l'autre devant une image figée
  // (23/12) la fête du but se passe de même (sim/fete.js, passerFete) : le ralenti suit ; un second toucher le passe aussi. Et le plan
  // de coupe (sim/coupe.js), qu'une touche de jeu passe déjà, la mi-temps (sim/pause.js) et les plans de la fin (sim/final.js) : le score tout de suite
  function passer(distant = false) {
    if (simGelee(RL)) { sousLeVolet(() => passerRalenti(RL)); if (ligne && !distant) ligne.envoyer({ t: 'passer' }); return; }
    if (arbitreVu && !distant) siffle.t0 = -99; // (la télé revient à la balle)
    if (!distant && !demo && (m().phase === 'but' || coupeVue || pauseVue || finaleDe(m())) && m().humains[moi]) ordre({ passer: true });
  }
  addEventListener('keydown', clavierRalenti);
  manettes.surPasser = () => { if (m().phase === 'mitemps' && !pauseVue) ordre({ pret: true }); else passer(); };

  // ── la qualité adaptative : d'abord la définition (0,7 au plus bas), puis, si les images restent lentes, le halo,
  // puis les flashs et le format de l'image ; tout revient quand les images redeviennent rapides ──
  const lissage0 = pl.image.lissage.enabled;
  // (14/12 nuit) deux crans de plus pour les machines lentes : 4 = plus d'anticrénelage et la définition peut descendre à
  // la moitié ; 5 = une image dessinée sur deux (la simulation, elle, ne ralentit jamais). Le mode borne les crans :
  // leger part du cran 4 et n'en remonte pas, eleve reste au cran 0 en pleine définition.
  // (25/12, Bola : « les téléphones qui sont pas pro […] du coup, il y a du lag ») qui décide de ces crans, et quand : rendu/regime.js. Ici, ce
  // que chaque niveau coupe. La cadence de 30 images par seconde n'en est plus un : le régime laisse passer un appel de l'écran sur deux.
  const NIVEAU_MAX = 4;
  let niveau = 0;
  function poserNiveau(n) {
    niveau = clamp(n, 0, NIVEAU_MAX);
    pl.image.halo.enabled = niveau < 3; pl.image.flou.permis = niveau < 3;
    if (pl.flashs) pl.flashs.visible = niveau < 2;
    pl.image.lissage.enabled = lissage0 && niveau < 4;
    reglerCapsules(niveau < 2 ? 10 : niveau < 4 ? 6 : 0); // (l'ombre du corps sur lui-même, rendu/lumiere.js)
  }
  /** Le mode d'affichage : auto, leger, normal, eleve. Appliqué tout de suite pour ce qui peut l'être ; le plateau lui-même (gazon, ombres) change au prochain chargement. */
  function poserMode(v) {
    if (!MODES.includes(v)) return;
    mode = v; ecrireMem('bola27.qualite', v); etat.qualite = v;
    regime = null; // (il repart de ce que ce mode permet ; élevé : tout, sans adaptation)
    if (v === 'eleve') poserReglage({ echelle: 1, niveau: 0, frugal: 0 }); else nouveauRegime(null);
    signaler();
  }

  let regime = null, js = 0; // (js : ce que le processeur a passé sur la dernière image, ms)
  function poserReglage(q) {
    if (q.niveau !== niveau) poserNiveau(q.niveau);
    frugal.niveau = q.frugal;
    if (q.echelle !== echelle) { echelle = q.echelle; taille(); }
  }
  /** Le mode léger de la pause part de plus bas et n'en remonte pas ; en auto, on repart de ce que la machine tenait au dernier match. */
  function nouveauRegime(depart) {
    regime = creerRegime({ depart, bornes: mode === 'leger' ? { cran: 3, frugal: 1 } : {}, poser: (q) => {
      poserReglage(q);
      if (mode === 'auto' && regime && !regime.etat().essai) { const { cran, frugal: f, moitie } = regime.etat(); ecrireMem('bola27.regime', JSON.stringify({ cran, frugal: f, moitie })); }
    } });
    regime.appliquer();
  }
  if (mode !== 'eleve') nouveauRegime(mode === 'auto' ? tenu : null); else frugal.niveau = 0;

  // ── la boucle ──
  const horloge = new THREE.Timer();
  let raf = 0;
  const mesure = new URLSearchParams(location.search).has('mesure') ? (await import('./rendu/mesure.js')).creerMesure(conteneur, () => ({ toile: `${W}×${H}`, regime: regime?.etat(), ligne: ligne ? { retard: ligne.S.retard, attente: ligne.S.attente, desaccords: ligne.S.desaccords } : null })) : null;
  let gele = false; // le banc fait avancer la simulation lui-même (avancer(n)) : la boucle ne fait que rendre
  let couvert = false;
  function boucle(ms) {
    if (!enXR) raf = requestAnimationFrame(boucle);
    // (gelée par le banc : c'est avancer(n) qui fait les pas et le rendu)
    if (gele) return;
    // (29/12) le choix de la map ou le chargement couvre l'écran (page.tsx) : rien à dessiner dessous, l'image du menu garde tout le téléphone
    if (couvert && (m().phase === 'attente' || m().phase === 'fin')) {
      if (NET.actif && ms - NET.avant > 700) { NET.actif = false; taille(); } // (la taille du match se reprend ici, sous l'affiche, pas à l'engagement)
      horloge.update(ms); horloge.getDelta(); manettes.lire(ms / 1000, m()); return;
    }
    const seRegle = regime && !renderer.xr.isPresenting;
    if (seRegle && regime.saute(ms)) return;
    // (avant de dessiner : changer la définition efface la toile)
    const accueil = niveau < 2 && gainNet(cw, ch) > 1 && vitrineActive();
    if (accueil !== NET.actif) { NET.actif = accueil; NET.n = NET.lentes = 0; NET.avant = 0; taille(); }
    if (accueil) {
      if (NET.avant && ++NET.n > 12 && ms - NET.avant > 40) NET.lentes++;
      NET.avant = ms; if (NET.n >= 60) { if (NET.lentes > 16 && NET.palier < NET.paliers.length - 1) { NET.palier++; taille(); } NET.n = NET.lentes = 0; }
    } else if (seRegle) regime.image(ms, js);
    mesure?.image(ms, js);
    const debut = performance.now();
    faireImage(ms);
    js = performance.now() - debut;
  }
  function faireImage(ms) {
    horloge.update(ms);
    // (une horloge qui recule — l'onglet qui revient, la réalité augmentée qui prend la main — ne compte pas : les corps s'enfonçaient dans le sol)
    const dtReel = Math.min(0.25, Math.max(0, horloge.getDelta()));
    // les manettes : une lecture par image, avant les pas ; puis qui joue quelle équipe
    manettes.lire(ms / 1000, m());
    surveillerDemo(ms / 1000);
    lireClavier(ms / 1000);
    lireTactile(ms / 1000);
    majHumains();
    // plus aucune manette d'équipe branchée (batterie, câble) : la pause qu'elle avait mise se lève d'elle-même
    if (pause && pauseManette && manettes.rangees() === 0) poserPause(false);
    if (pause) { evenements(); majEtat(); rendre(0); return; }
    // le ralenti du but : quand la fête a été vue, un volet passe devant l'image, la simulation s'arrête et le tampon est relu
    if (!gele && m().phase === 'but' && !simGelee(RL)) {
      const suit = RL.etat === 'pret' && (!scene || banc.ralenti), reste = m().phaseT;
      if (reste < VOLET + (suit ? 0.12 : 0.02) && voletPour !== m().fete) { voletPour = m().fete; sousLeVolet(); }
      if (suit && reste < 0.12) commencerRalenti();
    }
    pasVolet(banc.pas > 0 ? banc.pas : dtReel);
    // (le banc qui fixe le pas des images, banc.pas, fixe aussi celui du ralenti : des captures au plan près)
    if (simGelee(RL)) { son.foule(0.3); lireRalenti(banc.pas > 0 ? banc.pas : dtReel); return; }
    if (ralentiFin > 0) {
      ralentiFin -= dtReel;
      if (ralentiFin <= 0) { ralenti = 1; ralentiRend = 0; }
      else if (ralentiFin < ralentiRend) { const u = 1 - ralentiFin / ralentiRend; ralenti = TEMPS_BUT.v + (1 - TEMPS_BUT.v) * u * u * (3 - 2 * u); }
    }
    if (ecole.ouverte) ralenti = ecole.image(dtReel);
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
    son.foule(niveauFoule(m()) * LIEU.foule);
  }
  /**
   * (15/12) Un match à deux en ligne (reseau/synchro.js) : des tours de deux pas ; un tour n'est joué que quand les
   * intentions des deux appareils sont là, sinon l'image attend (la caméra et l'affichage continuent). (25/12) La synchro
   * mène l'image : combien de tours, à quelle allure, quand lire la commande ; ici, ce que c'est que jouer un tour.
   */
  const tourLigne = {
    lire: lireMienne,
    jouer(a, b) {
      avancerPas(boucleSim, 1, [a, b]);
      for (let k = 1; k < PAS_PAR_TOUR; k++) pasSuivant(boucleSim, [sansAction(a), sansAction(b)]);
    },
    empreinte: () => empreinte(m()),
  };
  function avancerEnLigne(dt) {
    ligne.S.image(Math.min(0.25, dt), m(), tourLigne);
    boucleSim.alpha = ligne.S.alpha;
  }
  function rendre(dtJeu) {
    poserTout(dtJeu);
    portraits.prendre();
    if (figurants) figurants.maj(dtJeu, balle.getWorldPosition(vFigurants));
    arbitre?.montrer(!ecole.prete); if (!ecole.prete) arbitre?.maj(dtJeu, m(), balle.position, arbitreVu ? null : camera);
    peindreEcran(`${etat.noirs}-${etat.blancs}-${horlogeTexte(etat.reste)}`, etat.noirs, etat.blancs, horlogeTexte(etat.reste));
    majCamera(Math.max(dtJeu, 1 / 120));
    if (banc.rendu) dessiner(performance.now() / 1000);
  }

  function taille() {
    // (une session WebXR fixe elle-même la taille de ses images)
    if (renderer.xr.isPresenting) return;
    [cw, ch, W, H] = dims();
    renderer.setSize(W, H, false);
    pl.image.setSize(W, H);
    pl.image.affiner?.(NET.actif && !NET.palier); // (à l'accueil : les bords du joueur lissés)
    camera.aspect = cw / ch;
    camera.fov = cw > ch ? 34 : 60;
    camera.updateProjectionMatrix();
    kBalle = tailleBallon(cw, ch); balle.scale.setScalar(kBalle);
  }
  /**
   * (25/12) La chauffe : tout ce que le match montrera un jour est dessiné une fois, au chargement, dans une cible minuscule (rendu/image.js, essayer). Les
   * miettes au premier appui fort, le viseur au premier coup franc, le chevron au premier ballon, le corps qui entre dans l'image : chacun liait son
   * programme et envoyait ses tampons et ses textures au milieu du jeu.
   */
  async function chauffer() {
    const caches = [], coupes = [], montrer = (o) => { if (!o.visible) { o.visible = true; caches.push(o); } };
    monde.children.forEach(montrer); arbitre?.montrer(true);
    pl.scene.traverseVisible((o) => { if (o.frustumCulled) { o.frustumCulled = false; coupes.push(o); } });
    loin.tout = true; // (la foule et les corps hors de l'image aussi)
    try { await pl.image.essayer(pl.scene, camera); } finally { loin.tout = false; for (const o of caches) o.visible = false; for (const o of coupes) o.frustumCulled = true; }
    sable?.chauffer(renderer); // (29/12 : le premier envoi d'un morceau de la toile des traces, ici et pas au coup d'envoi)
    // la simulation aussi : une demi-seconde d'un match qui ne compte pas. Son code, lent la première fois, l'était au coup d'envoi
    const M = mondeNeuf(1, true, null); demarrerMonde(M, { intro: false }); avancerPas(creerBoucle(M), 60);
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
  // (une machine qui n'a pas tenu au dernier match : quatre octets par pixel au lieu de huit, un rien plus sombre ; ici ou jamais, en plein match la
  // carte graphique préparerait tout à nouveau)
  pl.image.compacter?.(niveau > 2);
  await chauffer();
  surProgres(1);
  raf = requestAnimationFrame(boucle);
  if (fiches) faireBanc();
  signaler();

  let ligneVoulue = false; // le monde qui vient est celui d'une partie en ligne
  function mondeNeuf(g, auto, presents) {
    return creerMonde({ graine: g, duree, humains: auto ? [false, false] : [true, false], aides: auto ? [0, 0] : [1, 0], presents, tactiques: banc.auto || presents ? null : tactiquesTirees, ...reglesMatch() });
  }
  /** Ce monde-là à l'écran : chacun reprend son corps, et ce que l'affichage gardait de l'ancien est oublié. */
  function afficherMonde(M) {
    monde0 = M; boucleSim = creerBoucle(monde0); boucleSim.note = (q) => trace.noter(q);
    monde0.evts.length = 0; changes[0] = changes[1] = null;
    majFiches(); poserCorps();
    banc.stats = monde0.stats;
    ralenti = 1; ralentiFin = ralentiRend = 0; cam.buteur = null; scene = null;
    if (simGelee(RL)) finirRalenti();
    RL.etat = 'direct'; viderTampon(tampon); trace.vider(); marques.vider(); sable?.vider(); filet?.vider(); miettes.vider();
  }
  /** Un nouveau monde (graine), avec ou sans humain (banc.auto). */
  function nouveauMonde(g = graine, { auto = banc.auto, presents = null } = {}) {
    graine = g; ecole.oublier();
    const M = mondeNeuf(g, auto, presents);
    // (22/12) la composition choisie au salon revient à chaque match ; en ligne, elle part vers l'autre appareil (lancerEnLigne)
    ordresALire.length = ordresPartis.length = 0;
    if (!ligneVoulue) for (const e of [0, 1]) if (choisie[e]) for (const o of ordresVers(choisie[e])) ordonner(M, e, o);
    afficherMonde(M);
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
   * (l'invité, les Blancs) ; retard en tours de 1/60 s, au départ ; envoyer(o, vite) vers l'autre appareil ; liaison() : 'relais' ou 'direct'.
   */
  function lancerEnLigne({ graine: g, equipe, retard, envoyer, liaison }) {
    sortirLigne();
    // (15/12, Sabri après l'essai sur iPhone et iPad : « ça inverse les côtés pour les deux joueurs […] faut qu'on ait
    // limite le même écran ») plus de miroir : les deux appareils voient le même terrain, de la même tribune
    moi = equipe === 1 ? 1 : 0; MOI = moi === 0 ? 4 : 9; poserMiroir(false);
    demo = false; etat.demo = false; demoFin = 0;
    ligneVoulue = true; nouveauMonde(g); ligneVoulue = false;
    changerHumains(m(), [true, true], [1, 1]);
    const S = creerSynchro({ moi, retard, envoyer, liaison, partie: g });
    // (acc : le temps à jouer, que la fin d'un ralenti rallonge)
    ligne = { S, envoyer, get acc() { return S.acc; }, set acc(v) { S.acc = v; } };
    if (choisie[moi]) ordresALire.push(...ordresVers(choisie[moi]));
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

  /**
   * (25/12) L'étiquette posée en p (au-dessus de la tête de j) se lit-elle comme le nom d'un autre ? Oui, si quelqu'un passe devant lui, à un pas au
   * moins : au bord du but, « Sidali » flottait sur la tête du défenseur qui le cachait.
   */
  function nomAUnAutre(j, p) {
    const V = camera.matrixWorldInverse, large = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * 0.09;
    wNom.copy(p).applyMatrix4(V); const d = -wNom.z, x = wNom.x / d; if (!(d > 0.3)) return false;
    for (let k = 0; k < vus.length; k++) {
      const o = vus[k]; if (k === j || !o?.perso.racine.visible || !o.perso.os?.head) continue;
      o.perso.os.head.getWorldPosition(wNom).applyMatrix4(V); const e = -wNom.z;
      if (e > 0.3 && e < d - 0.9 && Math.abs(wNom.x / e - x) < large + 0.14 / e) return true;
    }
    return false;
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
      get etat() { return ligne ? { tour: ligne.S.tour, retard: ligne.S.retard, attente: ligne.S.attente, desaccords: ligne.S.desaccords, ecart: ligne.S.ecart, allure: ligne.S.allure } : null; },
    },
    /** (15/12) l'accueil en salon : { equipe, pote } (ton camp, ton pote est-il là), ou null pour l'ancien accueil */
    vitrine(o) { vitrine = o ? { equipe: o.equipe === 1 ? 1 : 0, pote: !!o.pote } : null; if (!vitrine && etat.plus) { etat.plus = null; signaler(); } },
    /** (23/12) l'écran « Dribbles » : ton joueur montre celui-là, en boucle ; zone { x, y, l, h } : la part libre de l'écran. null : l'accueil
     *  revient. Faux si un match est en cours ou vient de finir : il reste à l'écran, sans démonstration. */
    ecole(nom, zone) {
      if (!nom) { if (ecole.ouverte) { nouveauMonde(graine); tousSautent = true; majEtat(); signaler(); } return false; }
      if (!ecole.ouverte && (m().phase !== 'attente' || ar.actif)) return false;
      ecole.montrer(nom, vitrine?.equipe ?? moi, zone);
      return true;
    },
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
    /** (29/12) Un écran opaque est posé sur le jeu : on ne dessine plus tant qu'il y est. */
    couvrir(v) { couvert = !!v; },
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
     * les donne pas) et, à chaque image, l'étiquette du buteur : remplit o { on, sec (elle part avec l'image, sans fondu), x, y (fractions de
     * l'écran, le haut de sa tête), e (son équipe) } ; o.l, donné par la page : la moitié de sa largeur ; pendant la célébration, le ralenti du but, un plan de coupe et ceux de la fin, en plan rapproché ; on = false sinon.
     */
    profils,
    /** (17/12) les dix fiches des cartes (Noirs G D L R A, puis Blancs), place par place, et le portrait d'une fiche */
    get joueursProfils() { return auJeu; },
    portrait: (P) => portraits.de(P),
    /** (17/12) la place où joue l'humain de cet appareil, pour la carte « toi » */
    get moi() { return placeDe(moi); },
    /** (22/12) l'écran des compositions : une équipe à cet instant (null sans effectif), un ordre pour la tienne ; d'autres équipes */
    compo, ordre, equipes: changerEquipes,
    etiquette(o) {
      const M = m(), T = finaleDe(M), P = T?.plan === 'check' ? T.paires[0] : null;
      const j = etat.ralenti ? RL.info?.j : M.phase === 'but' ? cam.buteur : coupeVue ? coupeVue.j : pauseVue?.plan === 'marche' ? pauseVue.a : P ? (P.b === placeDe(moi) ? P.b : P.a) : T?.plan === 'fete' ? M.fete?.j : null;
      const R0 = j != null ? vus[j]?.perso.racine : null;
      o.on = o.sec = false;
      if (!R0 || !R0.visible || ar.actif) return o;
      // (25/12) le second angle d'un ralenti suit la balle : son nom est passé avec la frappe. (sec : il part avec l'image, sans fondu)
      if (etat.ralenti && RL.plan > 0) { o.sec = true; return o; }
      const tete = vus[j].perso.os?.head;
      if (tete) {
        // (25/12) la roue, le salto, le retourné : la tête en bas, le nom se retrouvait sur son ventre ; il revient avec elle
        const bas = vus[j].perso.os.hips.getWorldPosition(w).y - 0.1;
        if (tete.getWorldPosition(w).y < bas) return o;
        w.y += SOMMET;
      } else { R0.getWorldPosition(w); w.y += 2; }
      const quand = performance.now() / 1000;
      if (nomAUnAutre(j, w)) nomTu = quand;
      // (22/12) seulement en plan rapproché : sur la caméra du match, juste après le but, le nom flottait au milieu de l'écran, sur
      // le mot BUT. Un corps de 1,8 m doit y tenir plus d'un quart de la hauteur
      const loin = w.distanceTo(camera.position) * Math.tan((camera.fov * Math.PI) / 360) * 2;
      if (loin > 1.8 / 0.26) return o;
      const x0 = w.x, z0 = w.z;
      w.project(camera);
      if (w.z > 1 || Math.abs(w.x) > 1.05 || Math.abs(w.y) > 1.05 || quand - nomTu < 0.4) return o;
      o.on = true; o.x = (w.x + 1) / 2; o.y = (1 - w.y) / 2; o.e = M.joueurs[j].e; o.j = j;
      // (25/12) ceux qui le tiennent, celui qui lui grimpe sur le dos : le nom passe au-dessus de leurs têtes, il couvrait un visage
      const large = (o.l ?? 0.05) + 0.1 / (loin * camera.aspect);
      let leve = 0;
      for (let k = 0; k < vus.length; k++) {
        const t = k !== j && vus[k].perso.racine.visible ? vus[k].perso.os?.head : null; if (!t) continue;
        t.getWorldPosition(wNom); if (Math.hypot(wNom.x - x0, wNom.z - z0) > 1.1) continue;
        wNom.y += SOMMET; wNom.project(camera);
        if (Math.abs((wNom.x + 1) / 2 - o.x) < large) leve = Math.max(leve, o.y - (1 - wNom.y) / 2);
      }
      nomVu.leve = quand - nomVu.t > 0.3 || nomVu.vue !== etat.fete ? leve : nomVu.leve + (leve - nomVu.leve) * (1 - Math.exp((nomVu.t - quand) / 0.12));
      nomVu.t = quand; nomVu.vue = etat.fete; o.y -= nomVu.leve;
      return o;
    },
    /** (14/12) la mini-carte : remplit o (x, z de chaque joueur dans le repère du jeu, son équipe, le joueur tenu, la balle) */
    carte(o) {
      const M = m(); o.n = 0; o.cache = !!tirVu;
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
      etat, banc, reperes, fleches, pouce, manettes, clavier, cmdClavier, tactile, cmdTactile, arbitre, loin, ecole,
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
      /** n pas exacts de simulation, puis un rendu (d'un quart de seconde au plus, comme la boucle) ; la boucle n'avance plus seule tant que geler(true) */
      avancer: (n = 1) => { avancerPas(boucleSim, n, lireEntrees); evenements(); majEtat(); rendre(Math.min(0.25, n * PAS)); return m().pas; },
      geler: (v = true) => { gele = v; },
      empreinte: () => empreinte(m()),
      /** (lot 4) le ralenti du but, la qualité adaptative, les effets */
      /** (25/12) le ralenti du dernier but tout de suite, sous ces caméras-là : [la frappe, le but] ; à appeler tampon figé (etat « pret » ou « lecture ») */
      revoir: (noms = null) => { if (RL.etat === 'lecture') RL.etat = 'pret'; if (RL.etat === 'pret') commencerRalenti(noms); return (RL.liste ?? []).map((p) => `${p.nom}${p.cote ?? ''} ${p.cout?.toFixed(2)}`); },
      get ralenti() { const P = RL.liste?.[RL.plan]; return { etat: RL.etat, plan: RL.plan, nom: P ? P.nom + (P.cote ?? '') : null, t: P ? sortieR.t - RL.tBut : null, reste: dureeRalenti(RL) - RL.lu, u: P ? RL.tPlan / P.ecran : 0, images: tampon.n, de: tampon.n ? tampon.t[tampon.debut] : null }; },
      passer: () => passerRalenti(RL),
      qualite: (n) => { if (n != null) poserNiveau(n); return { niveau, echelle, mode, reglage: qualite, frugal: frugal.niveau, js: +js.toFixed(2), regime: regime?.etat() ?? null }; },
      frugal: (n) => { frugal.niveau = n; },
      ombres, marques, filet, son, plateau: pl,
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
      camera: (pos, regard, net = 0) => { cam.fixe = pos ? { pos, regard, net } : null; }, // (net : la distance où le flou commence, en m)
      /** (bola-app#32, lot B) un point du jeu (x, y, z) à l'écran (px CSS du conteneur), pour annoter les captures */
      corpsEntier,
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
      son.detruire(); ombres.liberer(); marques.liberer(); filet?.liberer(); miettes.liberer(); chute.liberer(); visee.liberer();
      ro.disconnect();
      pouce.detruire();
      clavier.detruire();
      manettes.detruire();
      for (const v of vus) v.perso.liberer();
      arbitre?.liberer();
      for (const c of corpsFaits.values()) if (c && !vus.some((v) => v.perso === c.perso)) c.perso.liberer();
      pl.image.dispose();
      renderer.dispose();
      // (correctifs #26 : le contexte WebGL rend sa mémoire tout de suite, sans attendre le ramasse-miettes)
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
