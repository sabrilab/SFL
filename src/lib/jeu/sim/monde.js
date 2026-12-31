// Le match Bola en simulation pure (bola-app#23) : l'état complet et le pas fixe, sans three ni DOM.
//
// creerMonde({ graine, duree, humains }) → monde ; pas(monde, entrees) avance de PAS (1/120 s). Les entrées sont les
// intentions des humains, une par équipe (null = l'IA joue cette équipe). La page (match.js) enchaîne les pas avec un
// accumulateur et interpole l'affichage ; le banc (tools/jeu-banc.ts) appelle les mêmes pas sans navigateur. Même
// graine + mêmes entrées = même match, au bit près (empreinte).
//
// Les règles de Bola (un five en salle) : la balle ne sort jamais, elle rebondit sur les panneaux et les filets ; pas
// de touche, pas de corner, pas de hors-jeu ; après un but, l'équipe qui l'a pris engage au rond central. Les phases :
// attente, intro, engagement, jeu, but, fin.
//
// (bola-app#26, lot 2) Les fautes légères, avec l'avantage (JEU.fautes : RÈGLE À FAIRE VALIDER PAR SABRI) : une faute
// notée (contacts.js) laisse jouer ; si l'équipe fautée garde ou reprend la balle dans les 2,5 s, l'avantage joue
// (événement « avantage ») ; si l'équipe fautive la prend, ou si rien n'est venu, coup franc au point de la faute
// (pasArret : la balle posée, hors des surfaces, les adversaires reculent à 3 m, le joueur fauté, ou le plus proche
// debout, vient la jouer ; puis les adversaires restent à 3 m jusqu'à ce qu'elle soit jouée, 2,5 s au plus). La phase
// reste « jeu » (l'horloge tourne, comme en salle).
//
// Ce que les humains (pouce ou manettes, entrees/) ajoutent à l'intention d'un joueur : presse (aller au porteur),
// renfort (un coéquipier de l'IA presse aussi), sortie (le gardien sort), changer (prendre un autre joueur, au plus
// proche de la balle ou dans une direction), et les actions crochet et semelle en plus des passes, frappes, tacles et
// roulette. Pour l'IA, rien ne change : l'IA contre l'IA garde la même empreinte.
// (bola-app#26, lot 3) Les gestes du stick droit (entrees/geste-stick.js) : crochet (court aux gestes fins),
// feinte de corps, passement (double aux gestes fins), roulette, talonnade (de côté aux gestes fins), tirer en arrière
// (drag back), sombrero, petit pont, pousser (balle poussée devant), jonglage, feinte de frappe. (22/12) L'action « dribble »
// tire au hasard un des dribbles dessinés à la main, celui qui va avec le moment ; « figure » en demande un par son nom
// (sim/dribbles.js, sim/figures.js) ; feinte, passement et roulette en sont, et depuis le 23/12 crochet, tirer en arrière et
// sombrero, qui ont chacun plusieurs dessins (demanderGeste). Et le une-deux d'un
// humain (passe « appel » : le passeur repart, l'IA le fait courir ; passe « remise » : vers lui, lancée devant). Le
// joueur que tient un humain garde une action en file (j.file), et la passe ou la frappe qui suit un geste (j.apres) :
// demandée pendant un geste, elle part au premier
// instant libre (ou dès 60 % d'un geste coupable : roulette, feinte, semelle, contrôle), au plus tard 0,9 s après ;
// c'est ce qui enchaîne crochet → roulette → frappe. L'IA n'a pas de file (son empreinte ne change pas). (22/12) Un geste
// demandé pendant que la balle est encore devant lui (plus d'un mètre) attend 0,45 s au plus que son pied l'atteigne ; l'arrêt
// sur la semelle, lui, va la chercher (pasSemelle) : en pleine course, un pied la ralentit d'abord.
//
// (bola-app#32, lot A) Les actions d'un humain portent leur `commande` (id de entrees/touches.js) et partent à
// l'appui, chargées (gestes.js) ; ○ sur une balle libre la prend (prendre : elle vient au pied à 1,2 m) ; un second appui
// de la frappe juste avant l'impact la rend parfaite (timing) ; un geste technique raté (à pleine vitesse collé à un
// défenseur, ou deux touches à moins de 0,25 s) coûte la balle ; le receveur d'une passe de son équipe vient au-devant, même tenu
// par un humain tant que son stick est au repos ; une balle libre lente vient au pied de l'IA la plus proche (1,2 m), et
// une passe au pied de son receveur. L'engagement est au joueur qui engage (balle aimantée tout de suite).
// Ordre d'un pas de jeu : main au bon joueur → intentions (humains, IA, gardiens) → gestes demandés → corps
// (locomotion, gestes à root motion) → frappes et tacles en cours →
// contacts entre corps → balle (conduite, contrôle, intégration, corps qui la bloquent, gardiens, but) → horloge.
// Pendant le but et la fin, les corps se démêlent aussi. Une intention NaN ou infinie est remise à zéro à l'entrée. Le monde publie la liste des événements du pas (ev) pour le rendu, le son et
// les vibrations ; la simulation n'en dépend pas.
import { PAS, JEU, ROLES, BX, BZ, CORPS, LB, BUT_DL, butDe, sens, BALLON, TERRAIN, ELAN, BARRIERE, poserTerrain } from './constantes.js';
import { creerHasard, creerFlux } from './hasard.js';
import { creerTactique, tactiqueTiree, majTactiques, choisirPlan, DISPOSITIFS } from './tactique.js';
import { creerEffectifs, poserJoueur, pasSouffle, souffler, entraineur, ordonner } from './effectif.js';
import { majPhases } from './phases.js';
import { creerCorps, pasCorps, libre, lancerGeste, finirGeste, clamp, impactDe, duree, enrouler, racineA, versMonde, vitesseVoulue } from './corps.js';
import { creerBalle, copierBalle, pasBalle, antiBlocage, poserBalle, imaginerBalle, avantChoc, apresChoc } from './ballon.js';
import { adversaireProche, attendreControle, choisirPartenaire, dureeVol, enPrise, lacherPrise, laisserTomber, laisserVenir, oublierControles, retombe, pasPourLui, pasPrise, preparerPrises, pasConduite, pasControle, peutControler, demanderFrappe, pasDemande, chargerArret, conduitEncore, feindreTir, pasFrappe, porteur, vaJouer, pasAnticipation, estFrappe, gestePrise, prendreBalle, rouler, programmer, pasProgramme, marquerTouche, vitesseTouche, amortir, poserPied, noterVeut, annulerTouche, chasser, rencontre, donnerVif } from './gestes.js';
import { pasCorpsACorps, desequilibrer, demeler, balleCorps, preparerContres } from './contacts.js';
import { demanderTacle, pasTacle } from './tacles.js';
import { pasContre, pasContres } from './contre.js';
import { pasGardien, pasCorpsGardien, contactGardien, tenirBalle, donnerAuGardien, placeGardien } from './gardien.js';
import { arreterJeu, surSaLancee } from './lancee.js';
import { pasIA, intentionVide, conduire, aller, contourner, eviter, auDevant, jouerArret, placeSortie, presseurDe } from './ia.js';
import { ouvrirArret, placeArret, placerCorner, placerGardienCorner, placerTireur, placesCorner, viserArret } from './arrets.js';
import { fermerMur, murEnPlace, murEnRoute, pasMur, placerAttaque, placerDefense, placerGardienMur } from './mur.js';
import { PLAN, fermerCoupe, laisserVoir, ouvrirCoupe, pasCoupe, pasFilme } from './coupe.js';
import { dansLePlan, ouvrirMain, pasMain } from './main-tendue.js';
import { pasIADuel } from './duel.js';
import { AUTO, cadrer, suivreSeul } from './defense.js';
import { USURE, majUsure, oublierUsure, usureVide } from './usure.js';
import { allerLaPrendre, rencontrer, rouleAuSol } from './vision.js';
import { regarder } from './appels.js';
import { basculerGardien, gardienDe, mainsVides, tientGardien } from './main-gardien.js';
import { FETE, fermerFete, ouvrirFete, pasFete } from './fete.js';
import { fermerFinal, ouvrirFinal, pasFinal } from './final.js';
import { PAUSE, dansPause, fermerPause, laisserPasser, ouvrirPause, pasMarcheur, pasPause } from './pause.js';
import { pasBouclier, protegeAuto } from './bouclier.js';
import { demanderFigure, demanderGeste, pasDribble, pasFigure, finFigure, figurePerdue } from './dribbles.js';
import { credule, leurrer, longerBattu, pasElimine, tournerAutour } from './elimine.js';
import { FIGURES } from './figures.js';
import { pasPont, pasPonte, jouerGrandPont, jouerPont, jouerPoussee, POUSSEE } from './pont.js';
import { atan2, cos, hypot, sin } from './maths.js';
import { exigerMesures, CLIPS } from './clips.js';
import { LIEUX, lieuDe } from './lieux.js';

/**
 * Crée un match. humains : [bool, bool] (une équipe jouée par un humain) ; aides : [aide0, aide1] (1 = pouce,
 * 0,5 = manette, 0 = IA) ; journal : une fonction (type, ...valeurs) pour le banc.
 * (22/12) terrain : un lieu (lieux.js : 'salle', 'hippodrome', 'futsal', 'plage'), ou 'rue' (18 × 9,2 m, deux petits buts sans gardien, ni sortie ni faute ; un contre
 * un par défaut, presents: [4, 9]) ; premier : le match s'arrête au premier qui a ce nombre de buts (0 : au temps).
 * equipes : les stats des sept joueurs de chaque équipe (sim/effectif.js ; sans elles, tous jouent pareil) ; miTemps : une
 * pause au milieu du match (phase « mitemps »), jusqu'à ce que chaque humain soit prêt.
 */
export function creerMonde({ graine = 1, duree = JEU.duree, humains = [true, false], aides = [1, 0], journal = null, presents = null, tactiques = null, terrain = null, force = 1, premier = 0, equipes = null, miTemps = false } = {}) {
  const lieu = terrain === 'rue' ? 'rue' : lieuDe(terrain), L = LIEUX[lieu] ?? {}; // (29/12 : quatre lieux, lieux.js)
  poserTerrain(lieu);
  // (les mesures des clips, public/jeu/anims/mesures.pak, doivent être chargées : sim/clips.js)
  exigerMesures();
  const joueurs = [];
  for (const e of [0, 1]) for (const role of ROLES) {
    const j = creerCorps(joueurs.length, e, role);
    j.int = intentionVide();
    j.aide = 0;
    joueurs.push(j);
  }
  const m = {
    graine, t: 0, pas: 0, duree,
    phase: 'attente', phaseT: 0, score: [0, 0], reste: duree, buteur: null, butEquipe: null, fetee: false, attente: 0,
    fete: null,               // (23/12) la fête du but en cours (sim/fete.js)
    final: null,              // (23/12) le coup de sifflet final (sim/final.js) ; marque : le dernier buteur de chaque équipe
    marque: [null, null],
    aTouche: [null, null],    // (25/12) le dernier de chaque équipe à avoir touché la balle
    joueurs, balle: creerBalle(),
    humains: [...humains], aides: [...aides],
    controle: [null, null],   // le joueur que joue chaque humain (index), null pour l'IA
    changeT: [-9, -9],
    usure: usureVide(), mainG: mainsVides(), mainLibre: [false, false], lacheT: [-9, -9], // (23/12) la défense automatique : le stick est lâché ; depuis quand
    choixT: [-9, -9],         // le dernier changement de joueur demandé (LB / L1, stick droit) : la main ne bouge plus seule 1,5 s
    renfort: [false, false],  // l'humain demande le pressing d'un coéquipier (RB / R1 en défense)
    sortie: [false, false],   // l'humain demande la sortie de son gardien (Y / △ maintenu en défense)
    rng: creerHasard(graine),
    evts: [], journal,
    stats: { passes: 0, tirs: 0, tacles: 0, vols: 0, arrets: 0, buts: 0, epaules: 0, plongeons: 0, chutes: 0, antiBlocages: 0, demandes: 0, impacts: [],
      // (bola-app#26, lot 2)
      fautes: 0, avantages: 0, coupsFrancs: 0, touches: 0, corners: 0, sortiesBut: 0, tirages: 0, contresTacle: 0, uneDeux: 0, aeriens: 0, appels: 0 },
    avantage: null,           // une faute notée : l'arbitre regarde l'avantage (pasAvantage)
    hors: null,               // (14/12) la balle sortie de l'aire de jeu : un court temps mort, puis touche, corner ou sortie de but
    mitemps: null,            // (23/12) la mi-temps filmée de près (sim/pause.js)
    tirVu: null, coupe: null, coupeT: -99, // (23/12) la dernière frappe ; le plan de coupe en cours, et quand le dernier a fini (sim/coupe.js)
    arret: null,              // la balle arrêtée : corner, touche, coup franc (pasArret, sim/arrets.js)
    coin: null,               // le corner qu'on vient de jouer, le temps du vol de son centre (ia.js)
    derniere: -9,             // jusqu'à quand une action née d'un corner ou d'un coup franc se joue, le temps écoulé
    passes: [],               // les deux dernières passes { de, a, t } (une-deux)
    elan: [0, 0],             // la jauge d'élan de chaque équipe, de 0 à 1 (constantes.js, ELAN)
    elanGesteT: [-9, -9],     // le dernier geste technique qui a rapporté de l'élan (un geste toutes les 1,5 s au plus)
    // (bola-app#32, lot B) la tactique de chaque équipe (sim/tactique.js) : « équilibre » et « jeu court » par défaut ;
    // tactiques: 'graine' tire celle de chaque équipe de l'IA (flux « tactique ») ; ou [{ plan, style }, …]
    tactique: [0, 1].map((e) => {
      const t = Array.isArray(tactiques) ? tactiques[e] : null;
      if (t) return creerTactique(t.plan, t.style);
      return tactiques === 'graine' && !humains[e] ? tactiqueTiree(creerFlux(graine, `tactique${e}`)) : creerTactique();
    }),
    possession: null,         // (lot B) qui a la balle, depuis quand ; la perte et la récupération de chaque équipe
    _p0: { x: 0, y: 0, z: 0 },
  };
  // (banc et scènes : les joueurs absents ne jouent pas, ne touchent rien et ne gênent personne)
  // (22/12) dans la rue : un contre un si on ne dit rien, et jamais de gardien
  const la = presents ?? (lieu === 'rue' ? [4, 9] : null);
  if (la) for (const j of joueurs) j.absent = !la.includes(j.i) || (lieu === 'rue' && j.gardien);
  // (15/12) le city de l'hippodrome de Marcq : des barrières basses, sans filet au-dessus (ballon.js, barriere)
  m.terrain = lieu; m.premier = premier;
  m.duel = lieu === 'rue' && [0, 1].every((e) => joueurs.filter((j) => j.e === e && !j.absent).length === 1);
  // (22/12, le mode histoire) la force de l'équipe d'en face, 1 : l'adversaire normal. Plus fort, il tacle plus souvent, son
  // gardien lit plus vite et il court un peu plus vite (1,45 : + 7 %)
  m.force = [1, force]; for (const j of joueurs) j.vite = j.e === 1 ? 1 + (force - 1) * 0.16 : 1;
  if (L.ouvert) { m.balle.ouvert = BARRIERE.h; m.balle.loin = L.loin ?? BARRIERE.loin; }
  m.miTemps = miTemps; m.periode = 1; m.pret = [false, false];
  m.effectif = creerEffectifs(equipes);
  if (equipes) for (const e of [0, 1]) for (let k = 0; k < 5; k++) poserJoueur(m, e, k);
  m.ev = (type, donnees) => { m.evts.push({ type, t: m.t, ...donnees }); if (type === 'chute') m.stats.chutes++; if (ELAN.actif) gainElan(m, type, donnees); journal?.(type, donnees); };
  engagement(m, 0);
  return m;
}

// ─────────────────────────────────────────────── l'élan ───────────────────────────────────────────────
// (22/12 : « trompe », un défenseur qui a cru au dribble, quel qu'il soit ; la roulette seule, dans le vide, ne rapporte plus)
const GESTES_ELAN = new Set(['trompe', 'semelle', 'talonnade', 'sombrero', 'petitPont']);
/** Ce qu'un événement de la simulation rapporte à la jauge d'élan d'une équipe (constantes.js, ELAN.gains). */
function gainElan(m, type, d) {
  const G = ELAN.gains, eq = (i) => m.joueurs[i].e;
  const plus = (e, x) => { m.elan[e] = Math.min(1, m.elan[e] + x); };
  if (type === 'controle') { if (d.possede && !d.rate) plus(eq(d.j), G.controle * (0.5 + (d.q ?? 0.5))); }
  else if (type === 'tacleBalle') plus(eq(d.j), G.vol);
  else if (type === 'epaule') plus(eq(d.gagnant), G.epaule);
  else if (type === 'arret' || type === 'parade' || type === 'capte') plus(eq(d.j), G.arret);
  else if (type === 'contre') plus(eq(d.j), G.contre);
  else if (type === 'uneDeux') plus(eq(d.j), G.uneDeux);
  else if (type === 'charge') plus(eq(d.j), G.charge);
  else if (type === 'but') plus(1 - d.e, G.butEncaisse);
  else if (GESTES_ELAN.has(type)) { const e = eq(d.j); if (m.t - m.elanGesteT[e] > 1.5) { m.elanGesteT[e] = m.t; plus(e, G.geste); } }
}

/**
 * La percée (un cran d'élan) : une poussée franche dans l'axe de la course (ou du cap, à l'arrêt), 0,32 s. Sans la
 * balle, elle emporte celle du porteur qu'elle percute (pasCharges) ; balle au pied, elle sert à se dégager.
 */
function percee(m, j) {
  const P = ELAN.percee;
  if (!ELAN.actif || m.elan[j.e] < P.cout || !libre(j) || j.gardien || j.percee > 0 || m.t < (j.perceeT ?? -9)) return false;
  const balle = porteur(m) === j;
  const it = j.int, s = hypot(j.v.x, j.v.z), L = hypot(it.dx, it.dz);
  let ux, uz;
  if (L > 0.3) { ux = it.dx / L; uz = it.dz / L; } else if (s > 0.8) { ux = j.v.x / s; uz = j.v.z / s; } else { ux = sin(j.cap); uz = cos(j.cap); }
  // (un demi-tour ne se fait pas d'une poussée : la percée part dans l'axe de la course si l'écart dépasse 100°)
  if (s > 2 && (ux * j.v.x + uz * j.v.z) / s < -0.17) { ux = j.v.x / s; uz = j.v.z / s; }
  const v = Math.max(s, (balle ? P.vBalle : P.v) * 0.8);
  // (22/12 : la poussée prend cinq images, corps.js ; avant, de 4,7 à 8,2 m/s et de 100° en une seule)
  j.perceeX = ux; j.perceeZ = uz; j.perceeV = v;
  j.percee = P.duree; j.perceeT = m.t + P.duree + P.repos; j.perceeTouche = false;
  m.elan[j.e] -= P.cout;
  m.ev('percee', { j: j.i, e: j.e, balle });
  return true;
}

/** Un joueur lancé dans sa percée percute le porteur adverse : la balle part devant lui, le porteur est bousculé. */
function pasCharges(m) {
  const b = m.balle, P = ELAN.percee;
  if (b.garde != null) return;
  for (const j of m.joueurs) {
    if (!(j.percee > 0) || j.perceeTouche || j.absent) continue;
    const p = porteur(m);
    if (!p || p.e === j.e || p.gardien || p.percee > 0 || p.intouchable > 0) continue;
    // (22/12) comme au tacle : l'IA ne bouscule pas l'humain qui joue sa passe ou sa frappe
    if (m.humains[p.e] && m.controle[p.e] === p.i && !m.humains[j.e] && vaJouer(p)) continue;
    if (hypot(p.p.x - j.p.x, p.p.z - j.p.z) > P.portee || b.p.y > 0.6) continue;
    const s = hypot(j.v.x, j.v.z) || 1, ux = j.v.x / s, uz = j.v.z / s;
    j.perceeTouche = true;
    b.v.x = ux * P.balle; b.v.z = uz * P.balle; b.v.y = 0.3;
    b.dernier = j.i; b.dernierT = m.t; b.possesseur = null; b.recepteur = null; b.tir = null;
    desequilibrer(m, p, P.desequilibre, { x: ux, z: uz });
    m.stats.vols++;
    m.ev('charge', { j: j.i, o: p.i, x: p.p.x, z: p.p.z });
  }
}

/** L'IA et la percée : pour fondre sur le porteur qu'elle chasse, ou pour se dégager d'un défenseur collé. */
function perceeIA(m, j) {
  if (!ELAN.actif || m.elan[j.e] < 0.5 || j.gardien || !libre(j)) return;
  const s = hypot(j.v.x, j.v.z);
  if (s < 3.5) return;
  const p = porteur(m);
  let veut = false;
  if (p && p.e !== j.e && !p.gardien) {
    const dx = p.p.x - j.p.x, dz = p.p.z - j.p.z, d = hypot(dx, dz);
    veut = d > 1.6 && d < 3.6 && (j.v.x * dx + j.v.z * dz) / (d * s) > 0.9;
  } else if (p === j) {
    let pres = Infinity;
    for (const o of m.joueurs) if (o.e !== j.e && !o.gardien && !o.absent) pres = Math.min(pres, hypot(o.p.x - j.p.x, o.p.z - j.p.z));
    veut = pres < 2 && j.v.z * sens(j.e) > 2.5 && Math.abs(butDe(1 - j.e) - j.p.z) > 6;
  }
  if (veut && m.rng.elan.u() < 1.2 * PAS) percee(m, j);
}

/** Le joueur j en (x, z), d'un coup, debout, arrêté, tourné vers cap : au coup d'envoi, au corner et au coup franc, pendant que l'image coupe. */
function replacer(j, x, z, cap) {
  j.v.x = 0; j.v.z = 0; j.mode = 'loco'; j.g = null; j.d = 0; j.recup = 0; j.plante = 0; j.decision = 0.3; j.essai = 0.6; j.percee = 0; j.elance = 0; j.lit = j.prisT = -9; j.reaction = null;
  // (25/12) et rien de sa course d'avant : penché de son freinage, il se balançait une demi-seconde sous nos yeux
  j.aLong = j.aLat = j.ax = j.az = j.courbe = j.capV = j.gFrein = j.gPas = j.cad = 0; j.coupeP = -1; j.tp = j.tape = j.bousc = j.toucheT = j.chocT = j.appuiT = null; if (j.ct) j.ct.t = -9;
  j.p.x = x; j.p.z = z; j.cap = cap;
}

/** Place les deux équipes pour un engagement ; l'équipe e engage. */
export function engagement(m, e) {
  poserTerrain(m.terrain);
  for (const j of m.joueurs) {
    const cap = sens(j.e) < 0 ? Math.PI : 0; j.perceeT = -9;
    if (j.gardien) replacer(j, 0, butDe(j.e) - Math.sign(butDe(j.e)) * 0.7, cap);
    else { const [x, f] = placeEngagement(m, j); replacer(j, (x * TERRAIN.l) / 18, sens(j.e) * f * LB, cap); }
  }
  const porteurE = m.joueurs.find((j) => j.e === e && j.role === 'A');
  porteurE.p.x = 0; porteurE.p.z = -sens(e) * 0.4;
  const b = m.balle;
  b.p.x = 0; b.p.y = BALLON.R; b.p.z = 0; b.v.x = b.v.y = b.v.z = 0; b.w.x = b.w.y = b.w.z = 0; b.filet = null;
  // (bola-app#32 : l'engagement est à lui tout de suite, balle aimantée au pied ; avant, dernierT = −9 la laissait libre)
  b.garde = null; b.dernier = porteurE.i; b.dernierT = m.t; b.possesseur = porteurE.i; b.recepteur = null; b.tir = null;
  for (const eq of [0, 1]) {
    if (!m.humains[eq]) { m.controle[eq] = null; continue; }
    m.controle[eq] = eq === e ? porteurE.i : m.joueurs.find((j) => j.e === eq && j.role === 'A').i;
  }
  for (const G of m.mainG) { G.on = false; G.loin = 0; }
  fermerFete(m); fermerFinal(m); fermerPause(m);
  oublierUsure(m); m.lacheT[0] = m.lacheT[1] = -9;
  m.buteur = null;
  m.avantage = null; m.arret = null; m.coin = null; m.ecart = null; m.hors = null; m.passes.length = 0;
  fermerCoupe(m); m.tirVu = null; m.coupEnvoi = null;
  // (bola-app#32, lot B) l'engagement : l'équipe qui engage a la balle, sans transition en cours
  m.possession = { e, t: m.t, perte: [-9, -9], recup: [-9, -9], pertePos: [null, null] };
}

/**
 * (23/12) L'ordinateur engage comme en vrai : de l'autre côté de la balle, tourné vers le partenaire à qui il va la donner (ia.js, engager).
 * Un humain, lui, garde son joueur face au but d'en face, et part comme il veut.
 */
function preparerEnvoi(m, e) {
  m.coupEnvoi = null;
  if (m.humains[e] || m.terrain === 'rue') return;
  const j = m.joueurs.find((o) => o.e === e && o.role === 'A'), P = m.joueurs.filter((o) => o.e === e && o !== j && !o.gardien && !o.absent && hypot(o.p.x, o.p.z) < 12);
  if (!P.length || j.absent) return;
  const o = m.rng.collectif.choix(P), h = atan2(o.p.x, o.p.z);
  j.p.x = -sin(h) * 0.4; j.p.z = -cos(h) * 0.4; j.cap = h;
  m.coupEnvoi = { j: j.i, a: o.i, t: null };
}

/** Démarre le match (après l'écran d'attente) ; sans intro : le coup d'envoi tout de suite. */
export function demarrer(m, { intro = true, reduit = false, dureeIntro = JEU.intro } = {}) {
  m.score[0] = 0; m.score[1] = 0; m.reste = m.duree; m.buteur = null; m.periode = 1; m.marque[0] = m.marque[1] = null;
  m.elan[0] = 0; m.elan[1] = 0;
  engagement(m, 0); preparerEnvoi(m, 0);
  m.phase = intro ? 'intro' : 'jeu';
  // (15/12) dureeIntro : l'arrivée au city de l'hippodrome dure plus longtemps que les volets du plateau
  m.phaseT = intro ? (reduit ? 0.3 : dureeIntro) : 0;
}

/** Change le nombre d'humains en cours de partie (manette branchée, débranchée). */
export function changerHumains(m, humains, aides) {
  for (const e of [0, 1]) {
    m.humains[e] = !!humains[e];
    if (aides) m.aides[e] = aides[e];
    if (!m.humains[e]) m.controle[e] = null;
    else if (m.controle[e] == null) m.controle[e] = m.joueurs.find((j) => j.e === e && j.role === 'A').i;
  }
}

/** La main passe au porteur, au receveur d'une passe, puis au joueur le plus près de la balle quand on défend. */
function majControle(m) {
  const b = m.balle, p = porteur(m);
  for (const e of [0, 1]) {
    if (!m.humains[e]) { m.controle[e] = null; continue; }
    // (une scène de capture tient la main sur un joueur choisi)
    if (m.controleFixe?.[e] != null) { m.controle[e] = m.controleFixe[e]; continue; }
    const c = m.controle[e], G = m.mainG[e];
    // (23/12) son gardien a la balle dans les mains : c'est lui qu'il tient, pour choisir à qui il la donne (main-gardien.js)
    if (b.garde != null && m.joueurs[b.garde].e === e) { if (c !== b.garde) { m.controle[e] = b.garde; m.changeT[e] = m.t; } G.on = false; continue; }
    if (p && p.e === e && !p.gardien) { if (c !== p.i) { m.controle[e] = p.i; m.changeT[e] = m.t; } G.on = false; continue; }
    if (b.recepteur != null && m.joueurs[b.recepteur].e === e && !m.joueurs[b.recepteur].gardien) { m.controle[e] = b.recepteur; G.on = false; continue; }
    if (tientGardien(m, e)) { const k = gardienDe(m, e); if (c !== k.i) { m.controle[e] = k.i; m.changeT[e] = m.t; } continue; }
    const cur = m.joueurs[c ?? 0];
    // (14/12, parties jouées au doigt : le joueur tenu restait jusqu'à 3 s au sol, la balle libre à 40 cm de lui) un
    // joueur tombé rend la main tout de suite au coéquipier debout le plus près de la balle (23/12 : le gardien aussi)
    const aTerre = cur.mode === 'sol' || cur.gardien;
    if (!aTerre && (m.t - m.changeT[e] < 0.6 || m.t - m.choixT[e] < 1.5)) continue;
    let best = cur, bd = aTerre ? Infinity : hypot(cur.p.x - b.p.x, cur.p.z - b.p.z);
    for (const j of m.joueurs) {
      if (j.e !== e || j.gardien || j.absent || (aTerre && (j === cur || j.mode === 'sol'))) continue;
      const d = hypot(j.p.x - b.p.x, j.p.z - b.p.z);
      if (d < bd - 2) { bd = d; best = j; }
    }
    if (best !== cur || c == null) { m.controle[e] = best.i; m.changeT[e] = m.t; }
  }
}

/**
 * Changer de joueur (LB / L1, ou le stick droit poussé dans une direction) : sans direction, le coéquipier le plus
 * près de la balle prédite à 0,4 s ; avec une direction (repère du jeu), celui qui est le plus dans cette direction
 * depuis le joueur actuel. La main ne revient pas seule au plus proche pendant 1,5 s.
 */
export function changerJoueur(m, e, dir = null) {
  const b = m.balle, cur = m.controle[e] != null ? m.joueurs[m.controle[e]] : null;
  const px = b.p.x + b.v.x * 0.4, pz = b.p.z + b.v.z * 0.4;
  let best = null, bs = -Infinity;
  const L = dir ? hypot(dir.dx ?? 0, dir.dz ?? 0) : 0;
  for (const o of m.joueurs) {
    if (o.e !== e || o.gardien || o.absent || o === cur) continue;
    let sc;
    if (L > 1e-6 && cur) {
      const rx = o.p.x - cur.p.x, rz = o.p.z - cur.p.z, d = hypot(rx, rz) || 1;
      const c = (rx * dir.dx + rz * dir.dz) / (d * L);
      if (c < 0.4) continue;
      sc = c - d / 40;
    } else sc = -hypot(o.p.x - px, o.p.z - pz);
    if (sc > bs) { bs = sc; best = o; }
  }
  if (!best) return false;
  m.mainG[e].on = false;
  m.controle[e] = best.i; m.changeT[e] = m.t; m.choixT[e] = m.t;
  m.ev('changer', { e, j: best.i });
  return true;
}

/**
 * (23/12) En défense, le stick lâché depuis un instant, aucune touche : le joueur qu'on tient suit le porteur, ou tient sa place, tout
 * seul (la défense automatique, sim/defense.js). Avec les aides seulement ; dès que le stick bouge, il obéit.
 */
function laisseFaire(m, e, src) {
  if (!src || m.aides[e] < 1 || m.controle[e] == null || m.joueurs[m.controle[e]].gardien) return false;
  if ((src.allure ?? 0) > AUTO.repos || src.sprint > 0.2 || src.action || src.presse || src.contenir || src.charge || src.tire || src.protege) { m.lacheT[e] = m.t; return false; }
  // (sans gardien, ce n'est pas un match : deux qui se font des passes dans la rue n'ont rien à défendre)
  if (!m.duel && !m.joueurs.some((j) => j.gardien && !j.absent)) return false;
  const b = m.balle, p = porteur(m), q = p ?? (b.garde != null ? m.joueurs[b.garde] : b.recepteur != null ? m.joueurs[b.recepteur] : null);
  return (q ? q.e !== e : m.possession?.e !== e) && m.t - m.lacheT[e] >= AUTO.attend;
}

/** Le pressing (A / ✕ maintenu en défense) : le joueur va au porteur, ou à la balle, au trot plein et plus. */
function presser(m, j) {
  const b = m.balle, it = j.int;
  const cx = b.p.x + b.v.x * 0.25 - j.p.x, cz = b.p.z + b.v.z * 0.25 - j.p.z, d = hypot(cx, cz);
  if (d < 0.5) return;
  it.dx = cx / d; it.dz = cz / d;
  it.allure = 1; it.sprint = Math.max(it.sprint, d > 3 ? 0.6 : 0.25);
}

/** Copie l'intention d'un humain sur le joueur qu'il joue (les actions sont consommées une fois). */
const fini = (x) => (Number.isFinite(x) ? x : 0);
function copierIntention(j, src) {
  const it = j.int;
  // (une entrée folle, NaN ou infinie, ne doit jamais entrer dans la simulation : elle contaminerait les dix joueurs)
  it.dx = fini(src.dx); it.dz = fini(src.dz);
  const L = hypot(it.dx, it.dz);
  if (L > 1e-6 && Number.isFinite(L)) { it.dx /= L; it.dz /= L; } else { it.dx = 0; it.dz = 0; }
  it.allure = clamp(fini(src.allure), 0, 1); it.sprint = clamp(fini(src.sprint), 0, 1);
  // (correctifs #32 : l'allure que donne le stick lui-même, avant les courses automatiques ; corps.js, le premier appui)
  it.stickHumain = it.allure; it.souple = false;
  it.recupere = false;
  // (31/12) tout ce que l'ordinateur lui demandait un pas plus tôt s'efface. La marche arrière restait (it.recule, écrite par ia.js, effacée par
  // intentionVide seulement) : pris en main pendant qu'il reculait, il plafonnait à 2,6 m/s, stick et sprint à fond, jusqu'à ce que l'ordinateur le
  // reprenne ; une prise en main sur quinze, 8 % du temps balle au pied. (it.tourne : pasDemande l'efface à chaque pas)
  it.recule = it.calme = it.doux = it.arrondi = it.presse = false; it.hate = it.v = 0; it.colle = it.enFace = null;
  it.regard = src.regard ?? null; it.contenir = !!src.contenir; it.protege = !!src.protege; it.charge = !!src.charge; it.vaBalle = true; it.cherche = false;
  it.tire = !!src.tire;
  // (bola-app#32, lot A) la charge en cours : touche tenue, puissance de la jauge, appui bref, côté du but visé
  it.tenir = !!src.tenir; it.bref = !!src.bref;
  it.puissance = Number.isFinite(src.puissance) ? clamp(src.puissance, 0, 1) : null;
  it.viseX = Number.isFinite(src.viseX) ? clamp(src.viseX, -2, 2) : null;
  it.viseAuto = !!src.viseAuto;
  it.action = src.action ?? null;
}

// (lot 3) les gestes du stick droit, et ce qui peut attendre en file pendant un geste
const GESTES = new Set(['dribble', 'roulette', 'crochet', 'semelle', 'feinte', 'passement', 'talonnade', 'sombrero', 'petitPont', 'pousser', 'tirerArriere', 'jongle', 'feinteFrappe']);
const COUPABLES = new Set(['semelle', 'controle', 'feinteFrappe']);
// (22/12 : les gestes qui ne se jouent qu'avec la balle à portée de jambe ; un dribble dessiné va la chercher lui-même, dribbles.js)
const ATTEND_BALLE = new Set(['talonnade', 'petitPont', 'pousser']);
// (22/12 : un dribble dessiné se coupe quand sa dernière touche a eu lieu ou presque, sim/figures.js, coupe)
// (un contrôle dessiné, sim/controles.js : tant qu'il reste le temps de la jouer en une touche, ou dès que son pied se repose)
const coupable = (g) => (g.type === 'figure' ? g.t >= g.donnees.F.coupe : g.donnees?.ctl ? g.t < g.donnees.F.T - 0.15 || g.t > g.donnees.F.T + g.donnees.F.touches[0].tient + 0.05 : COUPABLES.has(g.type) && g.t >= COUPE * g.fin);
// (bola-app#32, lot A : une touche coupe un geste coupable dès 30 % au lieu de 60 % ; la réactivité avant la beauté du clip)
const COUPE = 0.3;
// (22/12) une touche programmée occupe le pied ; pas la balle qui retombe (gestes.js amortir) : elle se passe ou se frappe avant
const prisPied = (j) => !!j.tp && j.tp.type !== 'amorti';
const enPrepa = (j) => !!j.prepa && !!FIGURES[j.prepa.nom]; // (un dribble dessiné qui attend son ballon et sa foulée : dribbles.js)
const enFile = (a) => GESTES.has(a.type) || a.type === 'passe' || a.type === 'lob' || a.type === 'profondeur' || a.type === 'centre' || estFrappe(a.type);

/** Exécute l'action demandée par l'intention (passe, frappe, tacle, gestes) ; celle d'un humain attend en file pendant un geste. */
function agir(m, j) {
  let a = j.int.action;
  const humain = m.humains[j.e] && m.controle[j.e] === j.i;
  if (!humain && !j.file?.ia) j.file = j.apres = null; // (25/12, ia : ce que l'ordinateur a décidé pendant son contrôle, ia.js enchainer)
  // (23/12) crochet, roulette, frappe : la frappe demandée pendant que la roulette attend encore son tour, ou son ballon, passe après elle
  if (j.apres && !j.file && !enPrepa(j)) { j.file = { a: j.apres, t: m.t }; j.apres = null; }
  if (!a && j.file) {
    const F = j.file;
    // (correctifs #32, D8 du contrôle du jeu) un appui reçu pendant un pivot, un amorti ou la reprise d'appuis attend
    // (0,9 s ; une reprise sur une balle en route vers lui, jusqu'à son arrivée : 1,4 s) au lieu d'être perdu ; un pivot
    // se coupe à 30 % comme un geste coupable (la réactivité avant la beauté du clip)
    // (22/12 : un tacle debout qui vient de gagner la balle aussi : sa passe part tout de suite)
    const coupe = j.g && (j.mode === 'geste' ? coupable(j.g) || ((j.g.type === 'tacleDebout' || j.g.type === 'contre') && j.g.fait && j.g.age - j.g.impactAge > 0.05 && porteur(m) === j) : j.mode === 'pivot' && j.g.t >= COUPE * j.g.fin);
    // (31/12 : tant qu'un geste dessiné se joue, ce qui le suit attend, même derrière un pivot d'une seconde ; deux appuis de suite, le second se perdait une fois sur deux)
    if (j.g?.type === 'figure') F.fin = m.t + 0.15;
    if (m.t - F.t > (F.attend ? 1.4 : 0.9) && m.t > (F.fin ?? -1)) j.file = null;
    else if ((libre(j) && !prisPied(j) && !enPrepa(j)) || coupe) {
      if (!libre(j)) { const piv = j.mode === 'pivot'; if (enPrise(j) && !j.g.donnees.fait) lacherPrise(m, j); else finirGeste(j); if (piv) j.mode = 'loco'; j.recup = 0; }
      a = F.a; j.file = null;
      // (une frappe enchaînée sur un geste : frappée sur appuis, la balle est contre le pied, pas de course d'élan)
      // (22/12 : les passes en l'air aussi ; elles prenaient leur course d'élan, et la balle était repartie avant)
      if (!F.attend && !GESTES.has(a.type)) a = { ...a, enchaine: true };
      if (!F.muet) m.ev('enchaine', { j: j.i, action: a.type });
    }
  }
  if (!a) return;
  j.int.action = null;
  if (a.type === 'gardien' || a.type === 'plonger') return; // (celles du gardien en main : main-gardien.js, gardien.js)
  const p = porteur(m);
  // (bola-app#32, lot A) une action d'humain porte sa commande (id de touches.js) et se charge : la simulation le sait
  if (humain && a.type !== 'tacle' && !a.humain) a = { ...a, humain: true };
  // (lot A) ○ / B sur une balle libre au sol : il va la chercher, elle vient au pied (aimantée) ; (correctifs #32) pendant
  // 1 s (avant 0,6 s : trop court pour faire 1,5 m depuis l'arrêt)
  if (a.type === 'prendre') { j.prendreT = m.t + JEU.aimant.prendreT; m.ev('prendre', { j: j.i }); return; }
  // (lot A, profondeur technique) le second appui de la frappe : parfait à 0,07 s de l'impact, sinon raté
  if (a.type === 'timing') { timing(m, j); return; }
  if (a.type === 'tacle') { if ((!p || p.e !== j.e) && m.ecart?.e !== j.e) demanderTacle(m, j, !!a.glisse); return; }
  if (a.type === 'percee') { percee(m, j); return; }
  // (la feinte de frappe annule l'élan d'une frappe déjà lancée : elle ne va pas en file derrière cette frappe)
  if (a.type === 'feinteFrappe' && (j.demande || (j.g && j.g.type === 'frappe' && !j.g.fait))) { feinteFrappe(m, j); return; }
  // (un humain balle au pied, dans un geste, un pivot ou la reprise d'appuis après une touche : l'action attend son tour ;
  // correctifs #32, D8 : avant, seulement dans un geste, l'appui pendant un demi-tour ou juste après une passe était perdu)
  // (22/12 : pendant une touche programmée aussi, le pied est déjà parti vers la balle)
  // (23/12 : ce qu'il demande pendant qu'un dribble attend encore son ballon, un dixième de seconde ou deux, passe après ce dribble)
  if (humain && (!libre(j) || prisPied(j) || enPrepa(j)) && j.mode !== 'sol' && j.mode !== 'releve' && enFile(a) && (p === j || p == null)) {
    if (!GESTES.has(a.type) && (enPrepa(j) || (j.file && GESTES.has(j.file.a.type)))) j.apres = a; else { j.file = { a, t: m.t }; j.apres = null; }
    return;
  }
  if (prisPied(j)) return;
  if (GESTES.has(a.type)) j.file = null; // (il part maintenant : ce qui attendait avant lui est oublié)
  // (22/12) la balle vient de quitter son pied, à plus d'une jambe devant lui : le geste attend qu'il l'ait rejointe (0,45 s
  // au plus) ; avant, le même appui passait ou ne faisait rien, selon l'instant de la foulée
  if (humain && p === j && ATTEND_BALLE.has(a.type) && m.balle.p.y < 0.4 && hypot(m.balle.p.x - j.p.x, m.balle.p.z - j.p.z) > 1.0 && m.t - (a.t0Balle ?? m.t) < 0.45) {
    j.file = { a: { ...a, t0Balle: a.t0Balle ?? m.t }, t: m.t, attend: true, muet: true };
    return;
  }
  // (lot A, profondeur technique) un geste technique raté coûte la balle : deux touches à moins de 0,25 s (23/12 : deux dribbles
  // dessinés, eux, s'enchaînent), ou un geste lancé à pleine vitesse (plus de 6,8 m/s) avec un défenseur à moins de 1,5 m
  // (22/12 : pas le bouton dribble, il choisit un geste qui va avec le moment)
  if (humain && GESTES.has(a.type) && a.type !== 'dribble' && a.type !== 'jongle' && a.type !== 'feinteFrappe' && p === j) {
    if (gesteRate(m, j, a.type)) return;
    j.gesteT = m.t;
  }
  if (a.type === 'dribble' || a.type === 'figure') { demanderFigure(m, j, a.nom ?? 'dribble', a.dx ?? 0, a.dz ?? 0, a.type === 'dribble'); return; }
  if (a.type === 'roulette') { demanderFigure(m, j, 'roulette', a.dx ?? 0, a.dz ?? 0); return; }
  if (a.type === 'crochet') { demanderGeste(m, j, a.court ? 'crochetCourt' : 'crochet', a.dx ?? 1, a.dz ?? 0); return; }
  if (a.type === 'semelle') { semelle(m, j); return; }
  if (a.type === 'feinte' || a.type === 'passement') { demanderFigure(m, j, a.type === 'feinte' ? 'feinteCorps' : a.double ? 'passement2' : 'passement', a.dx ?? 0, a.dz ?? 0); return; }
  if (a.type === 'talonnade') { talonnade(m, j, a.cote ?? 0); return; }
  if (a.type === 'sombrero') { demanderGeste(m, j, 'sombrero'); return; }
  if (a.type === 'petitPont') { demanderFigure(m, j, 'pont', a.dx ?? j.int.dx, a.dz ?? j.int.dz); return; } // (31/12 : un autre derrière lui la prendrait : autre chose, pas rien ; sim/pont.js)
  if (a.type === 'pousser') { pousser(m, j, a.dx ?? sin(j.cap), a.dz ?? cos(j.cap)); return; }
  if (a.type === 'tirerArriere') { demanderGeste(m, j, 'tirerArriere', a.dx ?? -sin(j.cap), a.dz ?? -cos(j.cap)); return; }
  if (a.type === 'jongle') { jongler(m, j); return; }
  if (a.type === 'feinteFrappe') {
    // (23/12) sa jambe ne peut pas armer d'ici, au milieu d'une foulée : elle part dès qu'elle le peut (0,45 s au plus) ; avant, rien ne se passait
    if (!feinteFrappe(m, j) && humain && p === j && m.t - (a.t0Balle ?? m.t) < 0.45) j.file = { a: { ...a, t0Balle: a.t0Balle ?? m.t }, t: m.t, attend: true, muet: true };
    return;
  }
  // une passe ou une frappe : il faut la balle à portée
  if (p && p.e !== j.e) return;
  // (le une-deux d'un humain : la remise vise le passeur, lancée devant lui)
  if (a.uneDeux === 'remise') {
    const der = m.passes[m.passes.length - 1];
    const X = der && der.a === j.i ? m.joueurs[der.de] : null;
    if (X && !X.absent) {
      const xx = X.p.x + X.v.x * 0.5, xz = X.p.z + X.v.z * 0.5, d = hypot(xx - m.balle.p.x, xz - m.balle.p.z);
      const v0 = Math.sqrt(5.5 * 5.5 + 2 * 1.35 * d);
      a = { ...a, cible: X.i, dx: xx - j.p.x, dz: xz - j.p.z, v0, p: clamp((v0 - 6) / 12, 0.2, 1) };
    }
  }
  const demande = demanderFrappe(m, j, a);
  // (correctifs #32, D4 du contrôle du jeu) ○ ou R2 + ○ appuyé tôt sur une passe ou un centre qui vient à lui (encore trop
  // loin pour régler la reprise) : l'action attend la balle, elle n'est pas perdue
  if (!demande && humain && estFrappe(a.type) && p == null && m.balle.garde == null && (m.balle.recepteur === j.i || (m.balle.dernier != null && m.joueurs[m.balle.dernier].e === j.e && m.balle.dernier !== j.i))) {
    j.file = { a, t: a.t0File ?? m.t, attend: true };
    if (a.t0File == null) a.t0File = m.t;
    return;
  }
  if (demande) {
    m.stats.demandes++;
    if (a.uneDeux === 'appel') {
      // le passeur repart dans l'espace, devant, du côté opposé au défenseur le plus proche (l'IA le fait courir)
      let o = null, od = 9;
      for (const q of m.joueurs) if (q.e !== j.e && !q.gardien && !q.absent) { const d = hypot(q.p.x - j.p.x, q.p.z - j.p.z); if (d < od) { od = d; o = q; } }
      const s = sens(j.e), lat = o ? Math.sign(j.p.x - o.p.x || 1) : 1;
      j.uneDeux = { t: m.t, cible: null, x: clamp(j.p.x + lat * 1.6, -BX + 1.2, BX - 1.2), z: clamp(j.p.z + s * 5.5, -LB + 2, LB - 2) };
      m.ev('appelUneDeux', { j: j.i });
    }
  }
}

/**
 * (bola-app#32, lot A) Le second appui de la frappe (○ / B de nouveau, juste après le relâché) : à 0,07 s de l'impact
 * ou moins, la frappe est parfaite (gestes.js lancer : erreur divisée par 2,5) ; plus tôt, ou une fois la balle partie,
 * rien ; trop tôt pendant l'élan (plus de 0,15 s avant), elle est ratée (erreur × 1,6). Rien ne change sans second appui.
 */
function timing(m, j) {
  const g = j.g;
  if (!g || g.type !== 'frappe' || g.fait || !estFrappe(g.donnees?.spec?.type)) return;
  const spec = g.donnees.spec, avant = (g.impact - g.t) / g.taux;
  if (spec.timing) return;
  if (avant <= JEU.parfait) { spec.timing = 'parfait'; m.ev('frappeParfaite', { j: j.i }); }
  else if (avant > 0.15) spec.timing = 'rate';
}

/** (lot A) Le geste technique raté : la balle part trop long, à 2 à 3 m, à ±40° de la course ; il ne l'a plus. */
function gesteRate(m, j, type) {
  const s = hypot(j.v.x, j.v.z);
  let colle = false;
  for (const o of m.joueurs) if (o.e !== j.e && !o.absent && !o.gardien && o.mode !== 'sol' && hypot(o.p.x - j.p.x, o.p.z - j.p.z) < 1.5) colle = true;
  const spam = ATTEND_BALLE.has(type) && m.t - (j.gesteT ?? -9) < 0.25;
  if (!spam && !(s > 6.8 && colle)) return false;
  const r = m.rng.touches;
  const h = (s > 0.5 ? atan2(j.v.x, j.v.z) : j.cap) + (r.u() * 2 - 1) * 0.7, v = s + 3 + r.u() * 1.5;
  programmer(m, j, 'rate', sin(h), cos(h), { h, v, spam }, { max: 0.12 });
  j.gesteT = m.t;
  return true;
}

/**
 * L'arrêt sur la semelle (L2 + R3) : la balle meurt sous le pied, le porteur s'arrête sur ses appuis.
 * (22/12) Il rejoint d'abord sa balle sans la pousser (j.prepa, comme un dribble), et ne s'arrête que quand sa semelle peut s'y
 * poser. Avant, l'arrêt partait tout de suite, la balle à 80 cm devant lui : sept fois sur dix, la semelle ne trouvait que
 * l'herbe et la balle roulait plus loin.
 */
function semelle(m, j) {
  const b = m.balle;
  if (!libre(j) || porteur(m) !== j || b.p.y > 0.35 || hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 2) return;
  annulerTouche(m, j);
  j.prepa = { nom: 'semelle', t0: m.t };
  pasSemelle(m, j);
}
const SEMELLE = { dans: 0.11, loin: 0.6, cote: 0.32, patience: 0.9, vite: 4.6 }, rS = { x: 0, y: 0, z: 0, d: 0 };
/** À chaque pas, tant qu'il la rejoint : la semelle se pose-t-elle sur la balle dans un dixième de seconde ? */
function pasSemelle(m, j) {
  const b = m.balle, s = hypot(j.v.x, j.v.z), fx = sin(j.cap), fz = cos(j.cap), T = SEMELLE;
  if (!libre(j) || porteur(m) !== j || j.demande || b.p.y > 0.35 || m.t - j.prepa.t0 > T.patience) { j.prepa = null; return; }
  // (en plein sprint, personne ne s'arrête d'une semelle : il freine d'abord, une touche retient la balle, comme au stick lâché)
  j.prepa.freine = s > T.vite;
  if (j.prepa.freine) { j.int.dx = j.int.dz = 0; j.int.allure = j.int.sprint = 0; return; }
  annulerTouche(m, j);
  rencontre(b, j, T.dans, rS);
  const rx = rS.x - j.p.x - j.v.x * T.dans, rz = rS.z - j.p.z - j.v.z * T.dans;
  if (rS.d > T.loin || rx * fx + rz * fz < 0.05 || Math.abs(rx * fz - rz * fx) > T.cote) { chasser(m, j, fx, fz, s, hypot(b.p.x - j.p.x, b.p.z - j.p.z), false); return; }
  j.prepa = null;
  lancerGeste(j, 'stop', { rm: true, echelle: clamp(s / 4, 0.3, 1.2), type: 'semelle', fin: 0.7 });
  // la semelle gauche passe sur la balle au bout de 0,11 s : elle meurt là, et finit devant son pied droit
  programmer(m, j, 'semelle', -fx, -fz, {}, { dans: T.dans, pied: 0, surface: 'semelle' });
}

// ── les gestes techniques balle au pied (bola-app#26) : le lot 3 les branche sur le stick droit ──
/** Les adversaires près du porteur et face à lui : ceux qu'un geste peut tromper. */
function trompes(m, j, rayon) {
  const fx = sin(j.cap), fz = cos(j.cap), out = [];
  for (const o of m.joueurs) {
    if (o.e === j.e || o.gardien || o.absent || o.mode !== 'loco') continue;
    const rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, d = hypot(rx, rz);
    if (d < rayon && rx * fx + rz * fz > 0.2 * d) out.push(o);
  }
  return out;
}
const balleAuPied = (m, j, d = 1.0) => libre(j) && porteur(m) === j && m.balle.p.y < 0.4 && hypot(m.balle.p.x - j.p.x, m.balle.p.z - j.p.z) < d;

/**
 * La talonnade : la balle part vers l'arrière, de 3 à 6 m, du talon (le rendu y mène le pied, rendu/jambes.js) ; de
 * côté (cote = 1 à gauche, -1 à droite, aux gestes fins), à 35° de l'arrière. (23/12) Un partenaire arrive derrière lui, de ce
 * côté-là : c'est une passe, dans sa course ; avant, elle partait dans le vide et personne ne la savait pour lui.
 */
const TALON = { cone: 0.75, cote: 0.55, loin: 9, pres: 1.2, ouvre: 0.95 };
function talonnade(m, j, cote = 0) {
  if (!balleAuPied(m, j)) return;
  // (22/12) le pied passe devant la balle, puis le talon la renvoie ; tout droit, elle part un peu du côté du pied qui la
  // joue (14°) : elle longe la jambe d'appui au lieu de passer au travers
  const b = m.balle, pied = (b.p.x - j.p.x) * cos(j.cap) - (b.p.z - j.p.z) * sin(j.cap) > 0.03 ? 0 : 1;
  const h = j.cap + Math.PI - cote * (35 * Math.PI) / 180 + (cote ? 0 : (pied ? 14 : -14) * Math.PI / 180);
  const a = { h, cote }, q = choisirPartenaire(m, j, sin(h), cos(h), cote ? TALON.cote : TALON.cone), d = q ? hypot(q.p.x - b.p.x, q.p.z - b.p.z) : 0;
  if (d > TALON.pres && d < TALON.loin) {
    const v = clamp(Math.sqrt(9 + 2.7 * d), 4, 7); // (elle lui arrive à 3 m/s environ, l'herbe la freine de 1,35 m/s²)
    // (où elle le trouve : ils vont l'un vers l'autre, lui un peu moins vite en la recevant)
    let x = q.p.x - b.p.x, z = q.p.z - b.p.z;
    for (let T = 0.1; T < 1.8; T += 0.1) { x = q.p.x + 0.7 * q.v.x * (T + 0.14) - b.p.x; z = q.p.z + 0.7 * q.v.z * (T + 0.14) - b.p.z; if (0.85 * v * T >= hypot(x, z)) break; }
    const vers = atan2(x, z);
    if (Math.abs(enrouler(vers - j.cap - Math.PI)) < TALON.ouvre) { a.h = vers; a.v = v; a.cible = q.i; }
  }
  programmer(m, j, 'talonnade', sin(a.h), cos(a.h), a, { min: 0.12, max: 0.2, surface: 'talon', pied });
}

/**
 * (lot 3) Pousser la balle (coup sec avant, sans défenseur collé) : une touche longue devant, 4,5 à 9,5 m/s selon la
 * course, pour la reprendre lancé ; la main reste au porteur (receveur de sa propre touche).
 */
function pousser(m, j, dx, dz) {
  if (!balleAuPied(m, j)) return;
  const L = hypot(dx, dz) || 1;
  programmer(m, j, 'pousser', dx / L, dz / L, { h: atan2(dx, dz) }, { max: 0.16 });
}

/**
 * (lot 3) Le jonglage sur place (LB + RB tenus, à l'arrêt) : le pied glisse sous la balle et la relève (kick_up),
 * à 0,6 m ; elle retombe sur le pied (le contrôle la reprend, pied levé), et le geste recommence tant que c'est tenu.
 */
function jongler(m, j) {
  if (!balleAuPied(m, j, 0.9) || hypot(j.v.x, j.v.z) > 1.5 || !CLIPS.kickup || m.balle.v.y > 0.5 || m.balle.p.y > 0.3) return;
  const b = m.balle, fx = sin(j.cap), fz = cos(j.cap);
  const gauche = (b.p.x - j.p.x) * fz - (b.p.z - j.p.z) * fx > 0;
  const nom = (CLIPS.kickup.piedImpact?.pied === 'g') === gauche ? 'kickup' : 'kickup_l';
  lancerGeste(j, nom, { taux: 1.7, type: 'jongle', depuis: Math.max(0, impactDe(nom) - 0.3) / duree(nom), fin: impactDe(nom) + 0.25, donnees: {} });
  programmer(m, j, 'jongle', fx, fz, {}, { dans: Math.min(0.3, impactDe(nom)) / 1.7, pied: gauche ? 0 : 1, surface: 'sous' });
}
/**
 * (lot 3) La feinte de frappe (X puis A avant l'impact) : la frappe demandée est annulée ; l'élan part, la jambe se retient juste
 * avant la balle et se pose à côté (gestes.js feindreTir), et le défenseur devant, ou le gardien proche, part pour la frappe. Faux :
 * pas encore, son pied n'y est pas.
 */
function feinteFrappe(m, j) {
  const g = j.g, elan = g && g.type === 'frappe' && !g.fait;
  if (elan && !g.donnees.tir) {
    // une reprise en l'air : l'élan finit avant l'impact, la balle n'est pas frappée
    if (g.t >= g.impact - 0.02) return true;
    g.fait = true; g.type = 'feinteFrappe'; g.fin = Math.min(g.fin, g.impact - 0.02); j.vise = null; j.demande = null;
  } else if (elan ? g.t >= g.impact - 0.02 : !balleAuPied(m, j, 1.2)) { if (!elan) j.demande = null; return elan; }
  else if (!feindreTir(m, j)) return false;
  // (23/12) le défenseur la lit comme un dribble (elimine.js), d'un peu plus loin : il se jette pour contrer, ou il ne bouge pas ; il part
  // de l'autre côté que le stick, sinon du côté où il est déjà
  const V = j.veut, vus = trompes(m, j, 4), o = vus[0], h = hypot(j.v.x, j.v.z) > 0.8 ? atan2(j.v.x, j.v.z) : j.cap;
  if (o) {
    const a = V?.t === m.t && V.a > 0.3 ? enrouler(atan2(V.dx, V.dz) - h) : 0, l = (o.p.x - j.p.x) * cos(h) - (o.p.z - j.p.z) * sin(h);
    leurrer(m, j, vus, 'feinteFrappe', 1, (Math.abs(a) > 0.2 ? a : -l) >= 0 ? 1 : -1, h, 0.5);
  }
  m.ev('feinteFrappe', { j: j.i });
  return true;
}

// (bola-app#32, lot A) l'ancien demi-tour balle au pied (aller chercher la balle qui file, puis un crochet de 170°) est
// retiré : la balle aimantée (gestes.js pasConduite) tourne autour du joueur et repart dans le nouveau sens avant lui.

const rA = { x: 0, z: 0 }, rB = { x: 0, z: 0 };
/** Où le corps aura avancé (monde) quand son geste à root motion en sera à t1 (s de clip). */
function avanceeGeste(j, t1, out) {
  const g = j.g;
  racineA(g.nom, g.t, rA); racineA(g.nom, t1, rB);
  return versMonde(g.cap0, (rB.x - rA.x) * g.echelle, (rB.z - rA.z) * g.echelle, out);
}
/** La balle partira pour être, dans T s, devant le joueur : à devant m, gauche m à sa gauche, dans l'axe h. */
function balleVers(b, x, z, h, devant, gauche, T, vMax) {
  const dx = x + sin(h) * devant + cos(h) * gauche - b.p.x, dz = z + cos(h) * devant - sin(h) * gauche - b.p.z, D = hypot(dx, dz), v = Math.min(vitesseTouche(D, T, 0), vMax);
  b.v.x = D > 0.03 ? (dx / D) * v : 0; b.v.z = D > 0.03 ? (dz / D) * v : 0; b.v.y = 0;
}
/**
 * (22/12) L'instant du contact d'un geste programmé (gestes.js) : le pied est à la balle, elle part. Tout ce que le geste
 * fait aux autres (défenseurs trompés, jambes ouvertes) se joue ici aussi.
 */
function jouerTouche(m, j) {
  const T = j.tp, a = T.a, b = m.balle, s = hypot(j.v.x, j.v.z);
  j.tp = null;
  b.dernier = j.i; b.dernierT = m.t; b.possesseur = j.i; b.tir = null;
  if (T.type === 'semelle') {
    if (j.g?.type === 'semelle') { avanceeGeste(j, j.g.fin, rB); balleVers(b, j.p.x + rB.x, j.p.z + rB.z, j.cap, 0.32, -0.16, 0.45, 2.5); } else { b.v.x = j.v.x * 0.5; b.v.z = j.v.z * 0.5; }
    b.w.x *= 0.2; b.w.y *= 0.2; b.w.z *= 0.2;
    m.ev('semelle', { j: j.i });
  } else if (T.type === 'talonnade') {
    const v = a.v ?? 4 + 0.25 * s, k = a.v ? 0 : 0.2;
    b.v.x = sin(a.h) * v + j.v.x * k; b.v.z = cos(a.h) * v + j.v.z * k; b.v.y = 0;
    b.possesseur = null; b.recepteur = a.cible ?? null; j.recup = 0.35;
    if (a.cible != null) { m.passes.push({ de: j.i, a: a.cible, t: m.t }); if (m.passes.length > 2) m.passes.shift(); }
    j.ouvertT = m.t + 0.45; // (elle passe à côté de sa jambe d'appui, elle n'y rebondit pas)
    rouler(b); m.ev('talonnade', { j: j.i, cote: a.cote });
  } else if (T.type === 'passeVive') donnerVif(m, j, T);
  else if (T.type === 'amorti') poserPied(m, j, T);
  else if (T.type === 'jongle') {
    // (la balle remonte au-dessus du pied, un peu devant : elle retombe dans sa portée)
    const fx = sin(j.cap), fz = cos(j.cap);
    b.v.x = j.v.x * 0.3 + fx * 0.25 + (j.p.x + fx * 0.3 - b.p.x) * 0.8; b.v.z = j.v.z * 0.3 + fz * 0.25 + (j.p.z + fz * 0.3 - b.p.z) * 0.8;
    b.v.y = 3.4; b.w.x = b.w.y = b.w.z = 0;
    j.horsAimant = m.t + 0.3; m.ev('jongle', { j: j.i });
  } else if (T.type === 'petitPont') {
    jouerPont(m, j, a, credule(m, j, m.joueurs[a.o])); rouler(b);
  } else if (T.type === 'grandPont') {
    jouerGrandPont(m, j, a); rouler(b);
  } else if (T.type === 'pousser') {
    jouerPoussee(m, j, a); // (31/12 : dosée, là où il la reprend le premier ; sim/pont.js)
    rouler(b); m.ev('pousser', { j: j.i });
  } else if (T.type === 'rate') {
    b.v.x = sin(a.h) * a.v; b.v.z = cos(a.h) * a.v; b.v.y = 0;
    b.possesseur = null; b.recepteur = null; j.recup = Math.max(j.recup, 0.35);
    rouler(b); m.ev('gesteRate', { j: j.i, spam: a.spam });
  }
  marquerTouche(m, j, T.pied, b.v.x, b.v.z);
}

/**
 * La mêlée : un porteur coincé (contre un panneau ou un adversaire, presque à l'arrêt) avec un adversaire collé plus de
 * 2,5 s : la balle gicle entre les jambes, vers le large. C'est ce qui finit une balle bloquée contre un panneau.
 */
function melee(m) {
  const b = m.balle, p = porteur(m);
  let serre = false;
  if (p && hypot(p.v.x, p.v.z) < 0.5) for (const o of m.joueurs) if (!o.absent && o.e !== p.e && hypot(o.p.x - p.p.x, o.p.z - p.p.z) < 0.85) serre = true;
  m.meleeT = serre ? (m.meleeT ?? 0) + PAS : 0;
  if (m.meleeT > 2.5) {
    m.meleeT = 0;
    const r = m.rng.contacts;
    const L = hypot(b.p.x, b.p.z) || 1, a = (r.u() - 0.5) * 1.2;
    const dx = -b.p.x / L, dz = -b.p.z / L;
    const s = 2.5 + r.u() * 1.5;
    b.v.x = (dx * cos(a) + dz * sin(a)) * s; b.v.z = (-dx * sin(a) + dz * cos(a)) * s; b.v.y = 0.8;
    b.possesseur = null; b.dernier = null; b.dernierT = m.t;
    m.stats.antiBlocages++;
    m.ev('melee', {});
  }
}

// ── les fautes, l'avantage, le coup franc (bola-app#26, lot 2) ──
/**
 * L'arbitre regarde l'avantage d'une faute notée (m.avantage) : l'équipe fautive prend la balle (passé 0,25 s) →
 * coup franc ; au bout de 2,5 s (JEU.avantage), l'équipe fautée a la balle (ou l'a touchée en dernier, ou a frappé) →
 * l'avantage a joué ; sinon coup franc.
 */
function pasAvantage(m) {
  const A = m.avantage;
  if (!A) return;
  const b = m.balle, p = porteur(m), age = m.t - A.t0;
  const eqDe = (i) => (i != null ? m.joueurs[i].e : -1);
  const fautive = 1 - A.e;
  const aEux = (p && p.e === fautive) || eqDe(b.garde) === fautive;
  const aNous = (p && p.e === A.e) || eqDe(b.garde) === A.e || b.tir?.e === A.e;
  if (aEux && age > 0.25) { coupFranc(m, A); return; }
  if (b.tir?.e === A.e || age >= JEU.avantage) {
    if (aNous || (b.possesseur == null && eqDe(b.dernier) === A.e)) { m.avantage = null; m.stats.avantages++; m.ev('avantage', { e: A.e, x: A.x, z: A.z }); }
    else coupFranc(m, A);
  }
}

/** Le point d'un coup franc : sur le terrain, à 1,5 m des panneaux de côté et des lignes de but (de la place pour reculer), hors des deux surfaces (pas de penalty en Bola). */
function pointCoupFranc(x, z) {
  x = clamp(x, -BX + 1.5, BX - 1.5); z = clamp(z, -LB + 1.5, LB - 1.5);
  for (const s of [-1, 1]) {
    const zb = s * LB, rx = x, rz = z - zb, d = hypot(rx, rz), lim = TERRAIN.surface + 0.6;
    if (d < lim) { const L = d || 1; x = (rx / L) * lim; z = zb + (rz / L) * lim; if (Math.abs(z) > LB - 1.5) z = Math.sign(z) * (LB - 1.5); }
  }
  return { x, z };
}

/** Siffle un coup franc pour l'équipe A.e au point de la faute. */
function coupFranc(m, A) {
  m.avantage = null;
  const b = m.balle;
  let pt = pointCoupFranc(A.x, A.z);
  // (correctifs #26) pas sous un corps au sol : la balle était posée sur le bassin du joueur fauté, encore couché ;
  // elle va à côté de lui (à 0,7 m de son corps, couché le long de son cap sur 0,8 m de part et d'autre des hanches)
  // (la distance au corps couché le plus proche, et ce corps)
  const sousCorps = (x, z) => {
    let pire = Infinity, q = null;
    for (const j of m.joueurs) {
      if (j.absent || (j.mode !== 'sol' && j.mode !== 'releve')) continue;
      const ux = sin(j.cap), uz = cos(j.cap);
      const u = clamp((x - j.p.x) * ux + (z - j.p.z) * uz, -0.8, 0.8);
      const qx = j.p.x + ux * u, qz = j.p.z + uz * u, d = hypot(x - qx, z - qz);
      if (d < pire) { pire = d; q = { qx, qz, ux, uz, d }; }
    }
    return q;
  };
  for (let passe = 0; passe < 3; passe++) {
    const q = sousCorps(pt.x, pt.z);
    if (!q || q.d >= 0.7) break;
    const dx = pt.x - q.qx, dz = pt.z - q.qz;
    const nx = q.d > 1e-3 ? dx / q.d : q.uz, nz = q.d > 1e-3 ? dz / q.d : -q.ux;
    pt = pointCoupFranc(q.qx + nx * 0.75, q.qz + nz * 0.75);
  }
  // (correctifs #32 : deux corps couchés l'un près de l'autre renvoyaient la balle de l'un à l'autre ; s'il en reste un à
  // moins de 0,7 m, le point libre le plus proche sur des cercles de 1 à 2,5 m autour de la faute)
  const q0 = sousCorps(pt.x, pt.z);
  if (q0 && q0.d < 0.7) {
    let best = null, bd = Infinity;
    for (let r = 1; r <= 2.5 && !best; r += 0.5) for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6, c = pointCoupFranc(A.x + sin(a) * r, A.z + cos(a) * r), qc = sousCorps(c.x, c.z);
      if (qc && qc.d < 0.7) continue;
      const dd = hypot(c.x - A.x, c.z - A.z);
      if (dd < bd) { bd = dd; best = c; }
    }
    if (best) pt = best;
  }
  // le joueur fauté s'il est debout, sinon le coéquipier debout le plus proche du point
  const debout = (j) => !j.absent && !j.gardien && j.mode !== 'sol' && j.mode !== 'releve';
  let tireur = debout(m.joueurs[A.victime]) ? m.joueurs[A.victime] : null;
  if (!tireur) { let bd = Infinity; for (const j of m.joueurs) if (j.e === A.e && debout(j)) { const d = hypot(j.p.x - pt.x, j.p.z - pt.z); if (d < bd) { bd = d; tireur = j; } } }
  if (!tireur) tireur = m.joueurs[A.victime];
  for (const j of m.joueurs) { j.demande = null; j.file = j.apres = null; if (j.tireCible != null) { j.tireCible = null; j.tireT = 0; } }
  // (25/12) elle finit sa course jusqu'à ce que l'image coupe (pasArret) : posée au coup de sifflet, elle sautait sous nos yeux, jusqu'à trois mètres plus
  // loin. Dans les gants d'un gardien, elle y reste, et il ne la lance plus
  b.tir = null; b.recepteur = null; b.possesseur = null;
  if (b.garde != null && m.joueurs[b.garde].g?.type === 'relance') finirGeste(m.joueurs[b.garde]);
  arreter(m, { genre: 'coupFranc', x: pt.x, z: pt.z, e: A.e, tireur: tireur.i, auteur: A.auteur, victime: A.victime });
  m.stats.coupsFrancs++;
  m.ev('coupFranc', { e: A.e, j: tireur.i, x: pt.x, z: pt.z });
}

/**
 * (14/12, Sabri : « prends en compte les sorties de terrain ») La balle a franchi tout entière une ligne de l'aire de
 * jeu (les lignes de touche à ±9 m, les lignes de but à ±15 m ; les panneaux sont 1 m plus loin) : le jeu s'arrête.
 * Ligne de touche : touche au pied pour l'équipe qui ne l'a pas touchée en dernier. Ligne de but : corner si c'est un
 * défenseur (ou son gardien) qui l'a touchée en dernier, sinon sortie de but, la balle dans les mains du gardien.
 * La balle finit d'abord sa course (m.hors, pasHors) : une frappe à côté va jusqu'au panneau avant la remise en jeu.
 */
function horsJeu(m) {
  const b = m.balle, p = b.p;
  if (m.phase !== 'jeu' || b.garde != null || b.filet != null || m.terrain === 'rue') return;
  const R = BALLON.R, lx = TERRAIN.l / 2, coteX = Math.abs(p.x) > lx + R, coteZ = Math.abs(p.z) > LB + R;
  if (!coteX && !coteZ) return;
  // balle conduite : elle roule 40 cm devant le pied ; elle n'est sortie que si son porteur a lui-même franchi la ligne
  // (longer la touche balle au pied ne doit pas être un piège pour la main)
  const por = b.possesseur != null ? m.joueurs[b.possesseur] : null;
  if (por && Math.abs(por.p.x) <= lx && Math.abs(por.p.z) <= LB) return;
  const d = b.dernier != null ? m.joueurs[b.dernier] : null, eD = d ? d.e : 0;
  let H;
  if (coteZ) {
    const s = Math.sign(p.z), def = butDe(0) * s > 0 ? 0 : 1;
    if (eD === def) H = { genre: 'corner', e: 1 - def, x: (Math.sign(p.x) || 1) * (lx - JEU.arrets.rentre), z: s * (LB - JEU.arrets.rentre), t: JEU.arrets.corner.sort };
    else H = { genre: 'sortieBut', e: def, x: 0, z: s * (LB - 1), t: b.tir ? JEU.arrets.sortieBut.tir : JEU.arrets.sortieBut.sort };
  } else {
    H = { genre: 'touche', e: 1 - eD, x: Math.sign(p.x) * (lx - 0.1), z: clamp(p.z, -LB + 1, LB - 1), t: JEU.arrets.touche.sort };
  }
  // une faute en attente d'avantage : le coup franc d'abord
  if (m.avantage) { coupFranc(m, m.avantage); return; }
  H.age = 0;
  if (H.genre === 'corner') { H.tireur = quiJoue(m, H); placesCorner(m, H); } // (chacun va déjà vers sa place)
  m.hors = H; m.ecart = null;
  // (b.tir reste jusqu'à la remise en jeu : la frappe qui sort garde son vol)
  b.possesseur = null; b.recepteur = null;
  for (const j of m.joueurs) {
    j.demande = null; j.file = j.apres = null; if (j.tireCible != null) { j.tireCible = null; j.tireT = 0; }
    // (26/12) il allait la reprendre en l'air, ses deux pieds encore au sol : il la laisse, au lieu de faire un ciseau sur une balle sortie
    if (j.mode === 'geste' && j.g?.type === 'frappe' && !j.g.fait && j.g.donnees?.saut != null && j.g.impact - j.g.t > j.g.donnees.saut + 0.1) { j.vise = null; finirGeste(j); }
  }
  m.ev('hors', { genre: H.genre, e: H.e, x: p.x, z: p.z });
  if (ouvrirCoupe(m, H)) m.ev('coupe', { j: m.coupe.j, genre: m.coupe.genre }); // (23/12) une vraie occasion : la télé montre celui qui l'a manquée, ou le gardien
}

/**
 * (15/12, « trop de sorties de terrain ») Balle au pied, le porteur longe la ligne au lieu de la franchir (le porteur humain qui a les
 * aides, et l'IA). Devant le but d'en face, rien : on y entre balle au pied. Devant le sien, c'est une ligne comme les autres (25/12 : lancé
 * vers lui, il finissait dans son propre filet, la balle avec lui ou laissée sur la ligne).
 * (24/12 : la part de son intention qui sort du terrain ne s'effaçait qu'à 90 cm de la ligne ; lancé, il l'avait déjà franchie, et la balle,
 * un mètre devant lui, avant lui : 38 courses sur 48) Il la voit venir : vers elle, il ne va jamais plus vite que ce qu'il sait freiner
 * (JEU.regul.ligne : à quelle distance il s'arrête, sa balle devant lui, et ce qu'il y met, m/s²) ; sa course se couche le long, et il y
 * garde l'essentiel de son allure.
 */
function longerLigne(j) {
  const it = j.int, vt = vitesseVoulue(j, it, true);
  if (!((it.allure ?? 0) > 0.05) || vt < 0.1 || !(it.dx || it.dz)) return;
  const [garde, a] = JEU.regul.ligne, sx = Math.sign(j.p.x), sz = Math.sign(j.p.z), n0 = hypot(it.dx, it.dz), ux = it.dx / n0, uz = it.dz / n0;
  const auPlus = (reste) => Math.min(1, Math.sqrt(2 * a * Math.max(0, reste - garde)) / vt);
  const mx = auPlus(TERRAIN.l / 2 - Math.abs(j.p.x)), mz = Math.abs(j.p.x) > BUT_DL || sz === Math.sign(butDe(j.e)) ? auPlus(LB - Math.abs(j.p.z)) : 1;
  let ix = ux, iz = uz;
  const dx = ux * sx > mx, dz = uz * sz > mz;
  if (!dx && !dz) return;
  // (ce qu'il perd vers la ligne, il le reprend en partie le long d'elle)
  if (dx) { ix = sx * mx; if (!dz) iz = Math.sign(uz) * Math.sqrt(Math.abs(uz)); }
  if (dz) { iz = sz * mz; if (!dx) ix = Math.sign(ux) * Math.sqrt(Math.abs(ux)); }
  if (ix * sx > mx) ix = sx * mx;
  if (iz * sz > mz) iz = sz * mz;
  const n = hypot(ix, iz);
  if (n < 0.98) { j.suit = Math.min(j.suit, n * vt); if (j.percee > 0) j.percee = j.perceeV = 0; } // (sa percée s'arrête là)
  if (n < 0.05) { it.allure = 0; it.sprint = 0; return; }
  it.dx = ix / n; it.dz = iz / n;
  if (n < 1) { const v = Math.min(1, (n * vt) / Math.max(0.1, vitesseVoulue(j, it, true, true))) * (it.allure * CORPS.vTrot + (it.sprint ?? 0) * (CORPS.vSprint - CORPS.vTrot)); it.allure = Math.min(1, v / CORPS.vTrot); it.sprint = clamp((v - CORPS.vTrot) / (CORPS.vSprint - CORPS.vTrot), 0, 1); }
}

/**
 * (15/12, Sabri : « trop de sorties de terrain […] un système qui contrôle bien le gameplay ») La lisière : une balle
 * libre qui roule doucement vers une ligne (un contre, un contrôle manqué, une passe trop longue) y meurt au lieu de
 * sortir. À moins de JEU.regul.bande m de la ligne, si elle va dehors à moins de vBande m/s, elle est freinée juste
 * ce qu'il faut pour s'arrêter 15 cm avant, tant que ce frein reste sous aBande m/s² ; au-delà, elle sort comme avant.
 * Jamais sur une frappe (b.tir), une balle en l'air, ni devant le but (une balle qui roule vers le but y entre).
 */
function lisiere(m) {
  const b = m.balle, C = JEU.regul;
  if (!C.bande || m.terrain === 'rue' || b.possesseur != null || b.tir || b.garde != null || b.filet != null || b.p.y > 0.5 || Math.abs(b.v.y) > 2.5) return;
  const lx = TERRAIN.l / 2;
  let f = 1;
  const freiner = (dist, vout) => {
    if (dist > C.bande || dist < 0.02 || vout < 0.3 || vout > C.vBande) return;
    const a = (vout * vout) / (2 * Math.max(0.05, dist - 0.15));
    if (a <= C.aBande) f = Math.min(f, Math.max(0, 1 - (a * PAS) / vout));
  };
  freiner(lx - Math.abs(b.p.x), b.v.x * Math.sign(b.p.x));
  if (Math.abs(b.p.x) > BUT_DL + 0.4) freiner(LB - Math.abs(b.p.z), b.v.z * Math.sign(b.p.z));
  if (f < 1) { b.v.x *= f; b.v.z *= f; b.w.x *= f; b.w.z *= f; }
}

/** Un corps pendant que le jeu est arrêté. (23/12) Le gardien finit sa parade comme en jeu : but ou balle sortie, son plongeon s'arrêtait net. */
function pasMort(m, j) { if (!(j.gardien && pasCorpsGardien(j, PAS, m))) pasCorps(j, PAS, false); }

/** (23/12) Jeu arrêté, personne ne court : v m/s au plus. */
function calmer(it, v) { it.sprint = 0; it.allure = Math.min(it.allure ?? 0, v / CORPS.vTrot); }
/**
 * (23/12) Un gardien a la balle : l'ordinateur regagne sa place en trottinant, puis allonge s'il est loin ; personne ne sprinte. Celui dont
 * il vient d'arrêter la frappe reste là une seconde, à la regarder dans ses gants (rendu/vie.js : ses mains, sa tête).
 */
function revenir(m, j) {
  const b = m.balle, T = m.tirVu, t = m.t - b.dernierT, it = j.int;
  if (T?.j === j.i && m.joueurs[b.garde].e !== j.e && b.dernierT > T.t0 && b.dernierT - T.t0 < PLAN.tir && t < 1.1) { intentionVide(it); it.regard = b.p; return; }
  calmer(it, 3.2 + 1.4 * clamp(t, 0, 1) + 1.4 * clamp(t - 1.3, 0, 1));
}

/**
 * (25/12, des matchs joués au pouce) Le gardien d'en face a la balle dans les mains : celui qu'on tient le laisse relancer. Le pouce pousse presque
 * toujours vers la balle, et il venait se coller à lui, poitrine contre poitrine, jusqu'à la relance. Le stick l'en approche encore, de moins en
 * moins vite, jamais à moins de pres (m) ; plus près, il recule devant lui (à v m/s au plus), sans lui tourner le dos. S'éloigner reste libre.
 */
const RELANCE = { pres: 1.9, freine: 5, v: 2.6, sur: 0.5 };
function laisserRelancer(m, j) {
  const k = m.joueurs[m.balle.garde], it = j.int, K = RELANCE; let ux = j.p.x - k.p.x, uz = j.p.z - k.p.z; const d = hypot(ux, uz);
  if (k.e === j.e || d < 1e-3 || d > K.pres + 5) return;
  ux /= d; uz /= d;
  // (entre lui et sa ligne de but, il ne recule pas dans les filets : il en sort, vers le terrain)
  if (d < K.pres && (j.p.z - k.p.z) * Math.sign(k.p.z) > 0) { uz -= 0.8 * Math.sign(k.p.z); const l = hypot(ux, uz) || 1; ux /= l; uz /= l; }
  const V = (it.allure ?? 0) * CORPS.vTrot + (it.sprint ?? 0) * (CORPS.vSprint - CORPS.vTrot), vx = (it.dx ?? 0) * V, vz = (it.dz ?? 0) * V;
  // (m/s, vers lui ; et s'il avance pour lancer, autant de moins)
  const vers = -(vx * ux + vz * uz), max = (d > K.pres ? Math.sqrt(2 * K.freine * (d - K.pres)) : -K.v * clamp((K.pres - d) / K.sur, 0, 1)) - Math.max(0, k.v.x * ux + k.v.z * uz);
  if (vers <= max) return;
  const nx = vx + ux * (vers - max), nz = vz + uz * (vers - max), n = hypot(nx, nz);
  it.sprint = 0; it.allure = Math.min(1, n / CORPS.vTrot); if (n > 1e-4) { it.dx = nx / n; it.dz = nz / n; }
  it.regard = m.balle.p; it.contenir = d < K.pres + 1.2;
}

/**
 * (25/12, à côté de FC Mobile) La sortie de but : l'image coupe, le gardien est debout au milieu de son but, la balle dans les gants, les siens se sont
 * ouverts, les autres sont à la place de leur bloc. Il n'a plus qu'à choisir. Avant, il se relevait, chacun rentrait en marchant, et on attendait 3,4 s.
 */
function sortirDuBut(m, H, k) {
  fermerMur(m); donnerAuGardien(m, k); k.tenue = { cle: 'poitrine', x: 0, y: 0, z: 0, t: 1 };
  installer(m, { e: k.e, x: 0, z: H.z, tireur: k.i, ux: 0, uz: -Math.sign(H.z) }, (_m, A, j, out) => { if (j !== k) return placeSortie(m, j, k, out); out.x = 0; out.z = A.z; return true; });
  tenirBalle(m); k.vers = null; k.attente = m.rng.gardiens.entre(JEU.arrets.sortieBut.regarde[0], JEU.arrets.sortieBut.regarde[1]);
}

/**
 * Le temps mort après une sortie : la balle finit sa course ; puis la remise en jeu. (23/12) Avant, les dix joueurs se figeaient, puis
 * partaient tous en courant : maintenant chacun la suit des yeux, et regagne sa place en trottinant quand elle est au gardien ; un humain
 * mène le sien. (25/12) Quand l'image coupe (après un plan, sim/coupe.js, s'il y en a un), la balle est dans les gants, au point de corner ou sur la
 * ligne, et chacun est à sa place (installer) : elle ne saute plus d'un endroit à l'autre sous nos yeux.
 */
function pasHors(m, entrees) {
  const H = m.hors, b = m.balle, C = m.coupe, coin = H.genre === 'corner', des = coin ? 0.2 : 0.45;
  const k = H.genre === 'sortieBut' ? m.joueurs.find((j) => j.gardien && j.e === H.e && !j.absent) ?? null : null;
  H.t = C ? C.a - m.t : H.t - PAS; H.age += PAS;
  // (leurs places : celles de la relance, comme si elle était déjà dans ses gants)
  const va = (!!k || coin) && H.age > des, v = 2.4 + 1.4 * clamp((H.age - des) / 1.2, 0, 1), g = b.garde, x = b.p.x, y = b.p.y, z = b.p.z;
  if (va && k) imaginerBalle(b, k.p.x, 1.1, k.p.z, k.i);
  for (const j of m.joueurs) {
    if (j.absent) continue;
    const it = intentionVide(j.int), src = m.humains[j.e] && m.controle[j.e] === j.i && !j.gardien ? entrees?.[j.e] : null;
    it.regard = b.p;
    if (C?.j === j.i) pasFilme(m, j);
    else if (j === k) { if (va) aller(j, it, 0, H.z, 1.5); }
    else if (src && (src.allure ?? 0) > 0.05) {
      copierIntention(j, src); it.action = null; it.vaBalle = it.tire = it.charge = it.contenir = it.protege = false; calmer(it, 4.4);
    } else if (va && !j.gardien && !src) {
      if (!coin) pasIA(m, j); else { if (j.i === H.tireur) aller(j, it, H.x, H.z, v); else placerCorner(m, H, j); eviter(m, j, it); }
      it.action = null; calmer(it, v);
    }
  }
  imaginerBalle(b, x, y, z, g);
  for (const j of m.joueurs) if (!j.absent) { laisserVoir(m, j); pasMort(m, j); }
  demeler(m);
  for (const j of m.joueurs) borner(j);
  laFinir(m);
  if (H.t > 0) return;
  m.hors = null;
  if (k) { sortirDuBut(m, H, k); m.stats.sortiesBut++; m.ev('sortieBut', { e: H.e, j: k.i }); return; }
  remise(m, H);
}

/** Le jeu est arrêté, l'image n'a pas encore coupé : elle finit sa course, ou reste dans les gants. */
function laFinir(m) {
  if (m.balle.garde != null) tenirBalle(m);
  else { pasBalle(m.balle, (type, f) => chocBalle(m, type, f)); balleCorps(m); }
}

/**
 * Qui remet la balle en jeu. En touche, le joueur de champ debout le plus proche. (25/12) Au corner, celui qui passe le mieux, où qu'il soit : on ne le
 * voit plus y aller (à égalité, le plus proche). Celui qui venait de tirer y courait, et manquait devant le but.
 */
function quiJoue(m, H) {
  const coin = H.genre === 'corner', ok = (j) => !j.absent && !j.gardien && j.e === H.e;
  let i = -1, bd = Infinity;
  for (const pass of [(j) => ok(j) && (coin || (j.mode !== 'sol' && j.mode !== 'releve')), ok]) {
    if (i >= 0) break;
    for (const j of m.joueurs) if (pass(j)) { const d = hypot(j.p.x - H.x, j.p.z - H.z) + (coin ? 1e4 * Math.round(100 * j.k.passe) : 0); if (d < bd) { bd = d; i = j.i; } }
  }
  return i >= 0 ? i : (m.joueurs.find((j) => j.e === H.e && !j.absent)?.i ?? 0);
}

/** Touche au pied ou corner : la balle posée sur la ligne, à celui qui la joue, chacun à sa place ; la suite est celle du coup franc. */
function remise(m, H) {
  m.avantage = null;
  const b = m.balle, coin = H.genre === 'corner', i = coin && !m.joueurs[H.tireur].absent ? H.tireur : quiJoue(m, H);
  for (const j of m.joueurs) { j.demande = null; j.file = j.apres = null; if (j.tireCible != null) { j.tireCible = null; j.tireT = 0; } }
  poserBalle(b, H.x, H.z);
  b.garde = null; b.tir = null; b.recepteur = null; b.possesseur = i; b.dernier = i; b.dernierT = m.t;
  // (un appui d'avant la coupe ne visait rien de ce qu'elle montre : il l'aurait joué tout seul)
  arreter(m, { genre: H.genre, x: H.x, z: H.z, e: H.e, tireur: i, file: null });
  installer(m, m.arret);
  if (coin) m.stats.corners++; else m.stats.touches++;
  m.ev(H.genre, { e: H.e, j: i, x: H.x, z: H.z });
}

const PL = { x: 0, z: 0 }, ESPACE = 0.72, ATTEND = 1.6; // (m, d'un corps à l'autre, au moins ; m/s : l'image vient de couper, ils marchent jusqu'à ce que le tireur soit prêt)
/**
 * (25/12, à côté de FC Mobile : l'image coupe, et les dix sont déjà en place) À chaque balle arrêtée, chacun à sa place d'un coup, face à la balle : hors
 * de l'image, comme au coup d'envoi (rendu : une coupe, match.js). Avant, le tireur traversait le terrain et les autres marchaient vers la surface :
 * 4,2 s d'attente une fois sur deux, 5 et plus une fois sur vingt ; au coup franc, 3,3 s devant un mur. place : où est chacun (sim/arrets.js, ou la
 * sortie de but, sortirDuBut).
 */
function installer(m, A, place = placeArret) {
  // (le tireur et le mur ; ceux qui attaquent, et le gardien d'en face ; puis ceux qui les prennent)
  const la = [], rang = (j) => (j.i === A.tireur || m.mur?.places[j.i] ? 0 : j.e === A.e || j.gardien ? 1 : 2);
  A.installe = m.t;
  for (const passe of [0, 1, 2]) for (const j of m.joueurs) {
    if (j.absent || rang(j) !== passe) continue;
    // (un gardien que le corner ou le mur ne place pas est dans son but : sorti faire la faute, il y rentrait en courant, le but vide)
    if (!place(m, A, j, PL)) { if (!j.gardien) continue; placeGardien(j, A.x, A.z, PL); }
    const T = j.i === A.tireur;
    // (29/12) celui qui prend un attaquant collé au mur : sa place tombait dans un homme du mur, la coupe l'en écartait (degager), et il y retournait
    // aussitôt à petits pas, poussant l'homme du mur hors de la sienne ; le tir attendait trois secondes de plus. Il garde l'écart que la coupe lui a donné
    // (sim/mur.js, placerDefense)
    if (passe) { const x0 = PL.x, z0 = PL.z, S = passe === 2 ? A.prend?.[j.i] : null; degager(PL, la); if (S) { S.ox = PL.x - x0; S.oz = PL.z - z0; } }
    replacer(j, PL.x, PL.z, T ? atan2(A.ux, A.uz) : atan2(A.x - PL.x, A.z - PL.z)); la.push(j);
  }
}

/** Deux défenseurs qui prennent des attaquants voisins avaient la même place, une fois sur vingt : le second s'écarte de ceux qui y sont déjà. */
function degager(P, la) {
  for (let n = 0; n < 6; n++) {
    let q = null, d = ESPACE;
    for (const o of la) { const l = hypot(P.x - o.p.x, P.z - o.p.z); if (l < d) { d = l; q = o; } }
    if (!q) return;
    const ux = d > 0.01 ? (P.x - q.p.x) / d : 1, uz = d > 0.01 ? (P.z - q.p.z) / d : 0;
    P.x = q.p.x + ux * (ESPACE + 0.01); P.z = q.p.z + uz * (ESPACE + 0.01);
  }
}

/** La balle est posée (corner, touche, coup franc) : chacun sa place (sim/arrets.js) ; le tireur est à l'humain de son équipe. */
function arreter(m, A) {
  // (25/12) sa passe était déjà partie quand on a sifflé (il jouait l'avantage) : il retient sa jambe. Elle jouait la balle à peine posée, un adversaire dessus
  const T = m.joueurs[A.tireur]; if (T.g?.type === 'frappe' && !T.g.fait) finirGeste(T);
  m.arret = A; ouvrirArret(m, A);
  m.ecart = { e: 1 - A.e, x: A.x, z: A.z, tireur: A.tireur }; // (tant qu'elle n'est pas jouée, les adversaires n'y touchent pas)
  if (m.humains[A.e]) { if (m.controle[A.e] !== A.tireur) m.changeT[A.e] = m.t; m.controle[A.e] = A.tireur; }
}

/** La balle qui roule encore après le coup de sifflet, pendant que les places se calculent. */
const ROULE = creerBalle();
/**
 * (23/12) Pendant la balle arrêtée (sim/arrets.js) : elle ne bouge pas tant qu'un pied ne l'a pas frappée. Le tireur va derrière elle, les
 * adversaires reculent à 3 m, les coéquipiers se placent (au corner, chacun sa place ; sinon, l'IA), les gardiens restent dans leur but.
 * Prêt : la pause passée, le tireur à sa place, le mur en place et les adversaires à 3 m (4,5 s au plus, 6 s si un adversaire n'est pas encore à 2,4 m).
 * Ensuite, le stick d'un humain tourne autour de la balle, et sa passe, son centre ou sa frappe part de là.
 */
function pasArret(m, entrees) {
  // (31/12) la télé montre celui qui a fait la faute en train de le relever (sim/main-tendue.js) : le coup franc attend, l'horloge aussi
  const A = m.arret, b = m.balle, dist = JEU.coupFranc.distance, filme = m.coupe?.genre === 'main', src = m.humains[A.e] && !filme ? entrees?.[A.e] ?? null : null;
  if (!filme) { A.t -= PAS; A.age += PAS; }
  if (A.releve && !filme) { installer(m, A); A.releve = false; A.file = A.spec = null; m.ev('installe', { e: A.e, j: A.tireur }); }
  if (A.installe == null && A.age >= (JEU.arrets[A.genre].coupe ?? Infinity)) {
    // (on a vu la faute ; un appui d'avant ne visait rien : il aurait joué tout seul)
    const tombe = A.victime != null && ['sol', 'releve'].includes(m.joueurs[A.victime].mode);
    installer(m, A); A.file = A.spec = null; m.joueurs[A.tireur].vise = null;
    m.ev('installe', { e: A.e, j: A.tireur });
    if (ouvrirMain(m, A, tombe, replacer)) { A.releve = true; m.ev('coupe', { j: m.coupe.j, genre: 'main' }); return; }
  }
  // (25/12 : jusqu'à la coupe, elle roule encore ; chacun s'en va comme si elle était déjà au point du coup franc)
  const roule = A.installe == null && JEU.arrets[A.genre].coupe != null, dernier = b.dernier, dernierT = b.dernierT;
  if (roule) copierBalle(b, ROULE);
  poserBalle(b, A.x, A.z); b.garde = null;
  b.possesseur = A.tireur; b.dernier = A.tireur; b.dernierT = m.t;
  const T = m.joueurs[A.tireur];
  const autre = 1 - A.e, tenu = m.humains[autre] && m.controle[autre] != null ? m.joueurs[m.controle[autre]] : null, srcA = tenu && !tenu.gardien && !filme ? entrees?.[autre] : null;
  for (const j of m.joueurs) {
    if (j.absent) continue;
    if (filme) { const it = intentionVide(j.int); if (!dansLePlan(m, j)) { it.regard = { x: m.coupe.fx, z: m.coupe.fz }; it.souple = true; } continue; } // (les autres attendent, et les regardent)
    if (j === T) { pasTireur(m, A, T, src); continue; }
    const it = intentionVide(j.int);
    it.regard = b.p; it.souple = true;
    if (j.gardien) { pasGardien(m, j); if (A.genre === 'corner' && j.e !== A.e) placerGardienCorner(A, j); else if (m.mur && j.e !== A.e) placerGardienMur(m, j); continue; }
    const d = hypot(j.p.x - A.x, j.p.z - A.z);
    if (j.e !== A.e) {
      // (celui que tient l'humain d'en face va où il veut, hors des 3 m : il prend qui il veut)
      if (srcA && j === tenu && (srcA.allure ?? 0) > 0.1) { copierIntention(j, srcA); it.action = null; it.vaBalle = false; it.tire = false; it.charge = false; }
      else if (!placerCorner(m, A, j) && !placerDefense(m, A, j) && A.genre === 'corner') { pasIA(m, j); it.action = null; }
      // (24/12) ceux du mur en font le tour d'eux-mêmes (sim/mur.js) : renvoyés en arrière en longeant les 3 m, ils tournaient autour de leur place
      if (d < (m.mur?.places[j.i] ? dist - 0.4 : dist + 0.3)) {
        // (bola-app#32 : le point de recul est gardé 0,6 s ; recalculé à chaque pas, il sautait d'un côté à l'autre pour
        // quelques millimètres et le joueur, plus vif, oscillait sur place)
        if (!j.recul || j.recul.arret !== A || m.t > j.recul.t + 0.6) j.recul = { ...pointRecul(m, j, A.x, A.z, dist + 0.6), t: m.t, arret: A };
        const q = j.recul; aller(j, it, q.x, q.z, 5); eviter(m, j, it, true);
        // (bola-app#32 : il recule face à la balle, en pas chassés ; avec les demi-tours rapides du lot A, un recul qui
        // hésitait enchaînait les pivots sur place, collé à 1,5 m de la balle jusqu'à la reprise forcée de 6 s)
        it.contenir = true; it.regard = b.p;
        // (correctifs #26) collé au tireur qui vient à la balle (contre un panneau, ils se poussaient 5 s) : il
        // s'efface sur le côté de son chemin, tant que le tireur n'est pas à la balle
        const tx = A.x - T.p.x, tz = A.z - T.p.z, TL = hypot(tx, tz) || 1;
        if (hypot(j.p.x - T.p.x, j.p.z - T.p.z) < 1.1 && hypot(T.p.x - A.x, T.p.z - A.z) > 1.4) {
          const cote = Math.sign((j.p.x - T.p.x) * tz - (j.p.z - T.p.z) * tx) || 1;
          let sx = (tz / TL) * cote, sz = (-tx / TL) * cote;
          // (pas vers un panneau : de l'autre côté du chemin)
          if (Math.abs(j.p.x + sx) > BX - 0.5 || Math.abs(j.p.z + sz) > BZ - 0.5) { sx = -sx; sz = -sz; }
          // (sans oublier de reculer : le pas de côté s'ajoute au recul)
          const rx = (it.dx ?? 0) + sx * 1.2, rz = (it.dz ?? 0) + sz * 1.2, RL = hypot(rx, rz) || 1;
          it.dx = rx / RL; it.dz = rz / RL; it.allure = Math.max(it.allure ?? 0, 0.8);
        }
      } else if (A.genre === 'corner') { eviter(m, j, it, it.contenir, true); } // (25/12 : ils se croisent en allant à leur place : regarder une seconde devant)
      continue;
    }
    if (placerCorner(m, A, j)) { eviter(m, j, it, it.contenir, true); continue; }
    if (placerAttaque(m, A, j)) continue;
    pasIA(m, j);
    j.int.action = null; if (A.installe != null && A.pret == null) calmer(j.int, ATTEND);
  }
  if (roule) { copierBalle(ROULE, b); b.possesseur = null; b.dernier = dernier; b.dernierT = dernierT; }
  if (filme) pasMain(m);
  for (const j of m.joueurs) {
    if (j.absent) continue;
    if (j.gardien && pasCorpsGardien(j, PAS, m)) { borner(j); continue; }
    pasCorps(j, PAS, false);
  }
  if (m.mur) pasMur(m, T); // (il saute quand la frappe arrive)
  if (T.g?.type === 'frappe') pasFrappe(m, T);
  pasCorpsACorps(m, PAS);
  for (const j of m.joueurs) if (!j.absent) borner(j);
  // (l'horloge attend l'humain qui choisit : personne ne gagne de temps en traînant)
  if (!filme && !(A.pret != null && m.humains[A.e])) m.reste -= PAS;
  if (roule) { laFinir(m); return; }
  if (b.v.x || b.v.y || b.v.z) { // elle est partie : le jeu reprend
    if (A.genre !== 'touche') m.derniere = m.t + 3;
    if (A.places) { m.coin = A; A.fin = m.t + 1.6; } // (pendant le vol du centre, chacun reste sur le sien)
    m.arret = null; m.ecart = null;
    return;
  }
  if (A.pret != null) return;
  // (prêt : le tireur à sa place, et les adversaires debout à 3 m, à 0,3 m près)
  const loin = m.joueurs.every((o) => o.absent || o.gardien || o.e === A.e || o.mode === 'sol' || o.mode === 'releve' || hypot(o.p.x - A.x, o.p.z - A.z) >= dist - 0.3);
  // (correctifs #26 : passé 4,5 s, la reprise attend encore que les adversaires soient à 2,4 m au moins, 6 s au plus ;
  // un fautif relevé tard sur le point du coup franc restait à 1,2 m de la balle)
  const presque = m.joueurs.every((o) => o.absent || o.gardien || o.e === A.e || hypot(o.p.x - A.x, o.p.z - A.z) >= dist - 0.6);
  if ((A.t <= 0 && A.place && loin && murEnPlace(m)) || (A.age > 4.5 && presque && !murEnRoute(m)) || A.age > 6) { A.pret = m.t; m.ev('pret', { e: A.e, j: A.tireur, genre: A.genre }); }
}

/**
 * Le tireur d'une balle arrêtée. Un humain : le stick dit où elle partira ; la dernière passe, le dernier centre ou la dernière frappe
 * demandés se chargent tant que la touche est tenue, et partent au relâché, dès qu'il est prêt ; feinte de frappe : il se ravise. L'IA lève
 * la tête, puis la joue ; elle la joue aussi pour un humain qui ne fait rien.
 */
function pasTireur(m, A, T, src) {
  T.aide = src ? m.aides[A.e] : 0;
  const it = T.int;
  if (T.g?.type === 'frappe') { intentionVide(it); return; }
  if (src) { copierIntention(T, src); it.action = null; if (!T.demande && !A.spec?.lache && !A.lance) viserArret(A, it.dx, it.dz, it.allure); } else intentionVide(it);
  if (A.file?.type === 'feinteFrappe') { A.file = A.spec = null; T.vise = null; }
  if (A.file) { A.spec = { ...A.file, humain: true, uneDeux: undefined }; A.file = null; }
  if (A.lance) {
    // (25/12) au corner, il lève le bras, ses partenaires partent ; puis il s'élance
    if (m.t - A.part >= JEU.arrets.corner.signe && libre(T)) { T.demande = { spec: A.lance, t0: m.t }; A.lance = null; }
  } else if (!T.demande && A.spec && libre(T)) {
    const S = A.spec;
    chargerArret(m, T, S, A);
    // (24/12) une passe : à celui qu'il a vu désigné en appuyant, même si un autre se démarque pendant l'élan
    if (!S.tenu && A.pret != null) { S.cible ??= S._qui ?? undefined; elancer(m, A, S); A.spec = null; }
  } else if (!T.demande && A.pret != null && libre(T) && m.t - A.pret > (src || m.humains[A.e] ? JEU.arrets.patience : A.regarde)) {
    if (jouerArret(m, T, A)) elancer(m, A, it.action);
    it.action = null;
  }
  // (il se place, ou il s'élance)
  it.protege = false; it.contenir = false; it.sprint = 0;
  A.place = placerTireur(m, A, T);
  // (sa demande tient jusqu'à la frappe : la balle l'attend)
  if (T.demande) { T.demande.t0 = Math.max(T.demande.t0, m.t - 1); pasDemande(m, T); } else contourner(m, T, it);
}
/** Le tireur prend son élan (S : ce qu'il va jouer) : le jeu reprend. (25/12) Au corner, d'abord un signe, et l'heure où elle sera à la place de chacun. */
function elancer(m, A, S) {
  if (A.part == null) m.ev('reprise', { e: A.e, j: A.tireur, genre: A.genre });
  A.part = m.t;
  if (!A.places) { m.joueurs[A.tireur].demande = { spec: S, t0: m.t }; return; }
  A.lance = S;
  for (const j of m.joueurs) { const Q = j.e === A.e ? A.places[j.i] : null; if (Q) Q.quand = m.t + JEU.arrets.corner.signe + ELAN_COIN + dureeVol(S, hypot(Q.x - A.x, Q.z - A.z)); }
}
/** Du début de sa course au contact (s), au corner. */
const ELAN_COIN = 0.3;

/**
 * Où reculer pour être à dist de la balle (bx, bz) : dans l'axe balle → joueur, ou, si un panneau est derrière lui ou
 * qu'un autre corps barre le chemin, en tournant autour de la balle (par pas de 30°) jusqu'à un point libre.
 */
function pointRecul(m, j, bx, bz, dist) {
  let ux = j.p.x - bx, uz = j.p.z - bz; const L = hypot(ux, uz);
  if (L < 1e-6) { ux = -Math.sign(bx || 1); uz = 0; } else { ux /= L; uz /= L; }
  // (correctifs #26 : sans chemin libre, le point dont le chemin passe le plus loin des autres corps, et non le
  // premier venu : collé au tireur contre un panneau, il le poussait au lieu de le contourner)
  let repli = null, repliMarge = -1;
  for (let k = 0; k < 12; k++) {
    const a = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6), c = cos(a), sn = sin(a);
    const dx = ux * c + uz * sn, dz = -ux * sn + uz * c;
    const x = bx + dx * dist, z = bz + dz * dist;
    if (!(Math.abs(x) < BX - 0.6 && Math.abs(z) < BZ - 0.6)) continue;
    // (le chemin du joueur à ce point : aucun autre corps à moins de 0,7 m)
    const ex = x - j.p.x, ez = z - j.p.z, E = ex * ex + ez * ez || 1;
    // (25/12 : et jamais par la balle. Entouré, il choisissait le point libre d'en face et reculait en passant à un mètre d'elle)
    const w = clamp(((bx - j.p.x) * ex + (bz - j.p.z) * ez) / E, 0, 1);
    if (hypot(bx - j.p.x - ex * w, bz - j.p.z - ez * w) < Math.min(L, dist) - 0.4) continue;
    let marge = Infinity;
    for (const o of m.joueurs) {
      if (o === j || o.absent) continue;
      const u = clamp(((o.p.x - j.p.x) * ex + (o.p.z - j.p.z) * ez) / E, 0, 1);
      marge = Math.min(marge, hypot(o.p.x - j.p.x - ex * u, o.p.z - j.p.z - ez * u));
    }
    if (marge >= 0.7) return { x, z };
    if (marge > repliMarge) { repliMarge = marge; repli = { x, z }; }
  }
  return repli ?? { x: bx + ux * dist, z: bz + uz * dist };
}

function borner(j) {
  const lim = 0.35;
  if (j.p.x > BX - lim) { j.p.x = BX - lim; if (j.v.x > 0) j.v.x = 0; }
  if (j.p.x < -BX + lim) { j.p.x = -BX + lim; if (j.v.x < 0) j.v.x = 0; }
  if (j.p.z > BZ - lim) { j.p.z = BZ - lim; if (j.v.z > 0) j.v.z = 0; }
  if (j.p.z < -BZ + lim) { j.p.z = -BZ + lim; if (j.v.z < 0) j.v.z = 0; }
}

/**
 * (bola-app#26, lot 4) Chaque choc du ballon (sol, panneau, filet, poteau), avec sa place et sa vitesse : pour la vue
 * seulement (le son, le filet qui bouge). Rien de la simulation n'en dépend : l'empreinte ne change pas. Au plus un
 * événement de chaque genre tous les 30 ms (un ballon qui roule contre le filet n'en fait pas cent).
 */
function chocBalle(m, genre, f) {
  const d = (m._chocs ??= {});
  if (m.t - (d[genre] ?? -1) < 0.03) return;
  d[genre] = m.t;
  const b = m.balle;
  m.ev('balleChoc', { genre, f, x: b.p.x, y: b.p.y, z: b.p.z, vx: b.v.x, vy: b.v.y, vz: b.v.z });
}

/** Un pas de simulation. entrees : [intention | null, intention | null] pour les humains des deux équipes. */
export function pas(m, entrees = null) {
  avantChoc(m.balle);
  avancerMonde(m, entrees);
  apresChoc(m.balle, m.t); // (23/12) un choc du ballon se voit à sa forme (ballon.js, ecraser)
}
function avancerMonde(m, entrees) {
  poserTerrain(m.terrain);
  m.t += PAS; m.pas++;
  const b = m.balle;
  if (m.phase === 'attente') return;
  if (m.mur && !m.arret) pasMur(m, null); // (24/12) le coup franc est tiré : le mur retombe et se défait
  // (22/12) les ordres d'une partie en ligne : un changement, le dispositif, prêt à reprendre (sim/effectif.js)
  // (23/12 : le match fini, il n'en reste qu'un, passer la fin)
  if (entrees) for (const e of [0, 1]) { const l = entrees[e]?.ordres; if (m.humains[e] && Array.isArray(l)) for (const o of l.slice(0, 16)) if (m.phase !== 'fin' || o?.passer) ordonner(m, e, o); }
  if (m.phase === 'mitemps') { pasMiTemps(m); return; }
  if (m.phase === 'intro' || m.phase === 'engagement') {
    m.phaseT -= PAS;
    for (const j of m.joueurs) { intentionVide(j.int); j.int.regard = b.p; pasMort(m, j); }
    if (m.phaseT <= 0) m.phase = 'jeu';
    return;
  }
  if (m.phase === 'but' || m.phase === 'fin') {
    for (const j of m.joueurs) { intentionVide(j.int); j.int.regard = b.p; }
    pasFete(m); // (23/12) le buteur court, les autres le rejoignent ou repartent
    pasFinal(m); // (et, le match fini, ils se retrouvent : sim/final.js)
    for (const j of m.joueurs) { surSaLancee(m, j); pasMort(m, j); }
    // (pendant le ralenti du but et la fin, les corps se démêlent aussi : personne ne se fond dans un autre)
    demeler(m);
    for (const j of m.joueurs) borner(j);
    pasBalle(b, (type, f) => chocBalle(m, type, f));
    balleCorps(m);
    if (m.phase === 'but') {
      m.phaseT -= PAS;
      // (22/12) un buteur encore en l'air ou au sol (ciseau, retourné, tête plongeante) se relève d'abord, et la pause l'attend :
      // il se retrouvait debout, à fêter, d'un coup
      const B = m.buteur != null && !m.fetee && !m.fete ? m.joueurs[m.buteur] : null, couche = !!B && (B.mode === 'sol' || B.mode === 'releve' || (B.mode === 'geste' && B.g?.donnees?.tombe != null));
      if (couche && m.phaseT < JEU.butFete && m.attente < 3) { m.phaseT += PAS; m.attente += PAS; }
      if (B && !couche && m.phaseT <= JEU.butPause - 0.35) {
        const j = B; m.fetee = true;
        // (bola-app#26 : quatre célébrations de plus ; la glissade de joie part avec son élan, root motion)
        const nom = m.humains[j.e] ? m.rng.fetes.choix(['victory', 'fist_pump', 'cheering', 'c_chest', 'c_slide']) : m.rng.fetes.choix(['fist_pump', 'c_chest']);
        const glisse = nom === 'c_slide' && !!CLIPS.c_slide;
        lancerGeste(j, nom, { type: 'fete', fin: glisse ? duree(nom) : 1e9, rm: glisse, echelle: 0.85 });
        m.ev('fete', { j: j.i, nom });
        // le coéquipier le plus proche vient applaudir (pouce levé)
        let q = null, dq = 9;
        for (const o of m.joueurs) if (o.e === j.e && o !== j && !o.gardien && !o.absent) { const d = hypot(o.p.x - j.p.x, o.p.z - j.p.z); if (d < dq) { dq = d; q = o; } }
        // (correctifs #26 : seulement s'il est debout et libre ; au sol, il se retrouvait debout d'un coup)
        if (q && q.mode === 'loco') lancerGeste(q, 'c_thumbs', { type: 'fete', fin: 1e9, depuis: 0.05 });
      }
      if (m.phaseT <= 0) {
        if (m.reste <= 0 || (m.premier && Math.max(m.score[0], m.score[1]) >= m.premier)) fin(m);
        else { for (const e of [0, 1]) entraineur(m, e, 0.45); engagement(m, 1 - m.butEquipe); preparerEnvoi(m, 1 - m.butEquipe); m.phase = 'engagement'; m.phaseT = JEU.engagement; m.ev('engagement', {}); }
      }
    }
    return;
  }

  // ── le jeu ──
  for (const e of [0, 1]) {
    const src = m.humains[e] ? entrees?.[e] : null;
    m.renfort[e] = !!src?.renfort; m.sortie[e] = !!src?.sortie;
    if (m.humains[e]) regarder(m, e, src); // (23/12) le partenaire que le porteur regarde fait un appel
    if (src?.changer) changerJoueur(m, e, src.changer === true ? null : src.changer);
    if (src?.action?.type === 'gardien' && !m.coupe) basculerGardien(m, e); // (23/12) prendre son gardien, ou le rendre
    // (bola-app#32, lot B) la croix de la manette (1 2 3 au clavier) : le plan de l'équipe
    if (src?.tactique) choisirPlan(m, e, src.tactique);
  }
  // (23/12) le plan de coupe : une touche le passe, et ne sert alors qu'à ça
  const plan = pasCoupe(m, entrees);
  // (14/12) la balle est sortie : elle finit sa course, puis la remise en jeu
  if (m.hors) {
    // (comme au coup franc : la passe ou la frappe demandée pendant le temps mort part à la remise en jeu)
    const eH = m.hors.e, aH = m.humains[eH] ? entrees?.[eH]?.action : null;
    if (!plan && aH && enFile(aH) && !GESTES.has(aH.type)) m.hors.file = aH;
    pasHors(m, entrees); return;
  }
  // (bola-app#26, lot 2) un coup franc : la balle posée, chacun se place, puis le jeu reprend
  if (m.arret) {
    // (14/12, parties jouées au doigt : une passe ou une frappe demandée pendant la mise en place d'un coup franc était
    // perdue) le dernier appui du tireur humain est gardé, et part à la reprise
    const eA = m.arret.e, aA = m.humains[eA] ? entrees?.[eA]?.action : null;
    if (!plan && aA && (aA.type === 'feinteFrappe' || (enFile(aA) && !GESTES.has(aA.type)))) m.arret.file = aA;
    pasArret(m, entrees); return;
  }
  majControle(m);
  majUsure(m, porteur(m)); // (23/12) la balle gardée trop longtemps
  // (lot B) la possession, les transitions, l'adaptation des plans au score et au temps
  majTactiques(m, porteur(m));
  // (15/12) les phases de jeu : les combinaisons de chaque équipe (sim/phases.js)
  majPhases(m);
  for (const e of [0, 1]) m.mainLibre[e] = laisseFaire(m, e, m.humains[e] ? entrees?.[e] : null);
  for (const j of m.joueurs) {
    const e = j.e;
    if (j.absent) continue;
    if (j.gardien) pasGardien(m, j, m.humains[e] && m.controle[e] === j.i ? entrees?.[e] ?? null : null);
    else if (m.humains[e] && m.controle[e] === j.i && entrees?.[e]) {
      copierIntention(j, entrees[e]);
      noterVeut(m, j, j.int);
      const p = porteur(m);
      // (23/12, la défense automatique : sim/defense.js) stick lâché, il suit le porteur tout seul ; s'il est loin de l'action, ou la balle
      // libre, il joue son rôle comme les autres (l'IA), sans rien tenter
      if (m.mainLibre[e]) {
        if (p && p.e !== e && !p.gardien && (m.duel || presseurDe(m, e, p) === j.i)) suivreSeul(m, j, p);
        else if (!m.duel) { pasIA(m, j); j.int.action = null; j.int.tire = false; j.tireJusque = -9; if (j.demande && !j.demande.spec.humain) j.demande = null; }
      } else if (entrees[e].presse && (!p || p.e !== e)) presser(m, j);
      // (22/12) près d'un porteur lent, il se met en garde tout seul ; (23/12) poussé vers le porteur, le stick l'y tient (cadrer)
      else if (p && p.e !== e && !j.int.contenir && m.aides[e] >= 1 && !p.gardien) cadrer(m, j, p);
      // (17/12 soir, l'aide à la récupération) le porteur d'en face à portée, la balle devant son pied : il la reprend
      // debout sans qu'on appuie (le bouton reste : il la tente de plus loin et quand on veut)
      const AH = JEU.aideHumain;
      if (AH.recup && p && p.e !== e && !j.int.action && libre(j) && m.aides[e] >= 1 && m.t - (j.recupAutoT ?? -9) > AH.recupT * (1 - 0.5 * p.usure)) {
        const bx = m.balle.p.x - j.p.x, bz = m.balle.p.z - j.p.z, db = hypot(bx, bz), dp = hypot(p.p.x - j.p.x, p.p.z - j.p.z);
        if (db < AH.recup + USURE.reprend * p.usure && db < dp - 0.1 && (bx * sin(j.cap) + bz * cos(j.cap)) / (db || 1) > AH.recupAxe) { j.int.action = { type: 'tacle', glisse: false, commande: 'recuperer' }; j.recupAutoT = m.t; }
      }
      if (p === j && m.aides[e] >= 1 && m.terrain !== 'rue') longerLigne(j);
      if (p === j && m.aides[e] >= 1 && !retombe(m, j)) { const { o, d } = adversaireProche(m, j); protegeAuto(m, j, o, d); } // (22/12) quelqu'un sur lui, stick lâché : son corps fait écran
      if (p === j && !j.int.protege) { tournerAutour(m, j, j.int); conduire(m, j, j.int); longerBattu(m, j, j.int); }
      // (bola-app#32, lot A) ○ sur une balle libre : il va la chercher (elle vient au pied à 1,2 m, plus bas) ; (lot A2) il
      // ralentit en arrivant, pour l'amorti du pied (gestes.js gestePrise)
      if (!p && j.prendreT > m.t && b.garde == null && b.p.y < 0.6) {
        const dx = b.p.x + b.v.x * 0.15 - j.p.x, dz = b.p.z + b.v.z * 0.15 - j.p.z, d = hypot(dx, dz);
        // (correctifs #32 : le stick poussé à l'opposé de la balle annule la prise : on reprend la main)
        const it0 = entrees[e];
        if ((it0.allure ?? 0) > 0.5 && d > 1e-6 && (it0.dx * dx + it0.dz * dz) / d < -0.3) j.prendreT = 0;
        else if (d < JEU.aimant.prendre + 1.5 && d > 1e-6) { j.int.dx = dx / d; j.int.dz = dz / d; j.int.allure = clamp(d / 1.6, 0.45, 1); j.int.sprint = Math.max(j.int.sprint, d > 1.8 ? 0.5 : 0); }
      }
      // (22/12) son gardien a la balle et il est resté contre lui, stick au repos : il s'écarte et se propose, à 7 m
      if (b.garde != null && m.joueurs[b.garde].e === e && (entrees[e].allure ?? 0) < 0.03 && m.aides[e] >= 1) {
        const k = m.joueurs[b.garde], dx = j.p.x - k.p.x;
        if (hypot(dx, j.p.z - k.p.z) < 6) { aller(j, j.int, clamp(k.p.x + (dx < 0 ? -5 : 5), -BX + 1.2, BX - 1.2), k.p.z + sens(e) * 5, 4.5); j.int.regard = k.p; }
      }
      // (lot A) le receveur d'une passe de son équipe vient au-devant de la balle, comme sur console, tant que le stick
      // est au repos (le joueur reprend la main en le poussant)
      // (15/12, Sabri : « des fois je vais lui faire une passe […] il va pas pouvoir la récupérer », « un peu plus
      // d'automatisation du joueur ») avec les aides, il y vient aussi stick poussé : au doigt, le stick est presque
      // toujours tenu quand la main passe au receveur, et celui-ci partait dans la direction du passeur, loin de la
      // passe. Il reprend la main en poussant franchement à l'opposé de la balle pendant JEU.regul.reprendre s.
      // (17/12) la balle libre en l'air : le stick poussé à peu près vers sa chute y mène tout droit
      if (!p && b.recepteur == null && b.garde == null && b.p.y > 0.6 && m.aides[e] >= 1 && (entrees[e].allure ?? 0) > 0.3) {
        const r = auDevant(m, j);
        if (r) {
          const dx = r.x - j.p.x, dz = r.z - j.p.z, d = hypot(dx, dz);
          if (d > 0.25 && d < JEU.aerien.rayon && (entrees[e].dx * dx + entrees[e].dz * dz) / d > 0.35) { j.int.dx = dx / d; j.int.dz = dz / d; j.int.allure = clamp(d / 1.2, 0.5, 1); }
        }
      }
      if (!p && b.recepteur === j.i) {
        const itE = entrees[e];
        // (23/12) le stick est encore là où il était pour la passe : le pouce n'a pas bougé, il ne demande rien au receveur
        if (j.pouce && (m.t - j.pouce.t > 0.6 || (itE.dx ?? 0) * j.pouce.dx + (itE.dz ?? 0) * j.pouce.dz < 0.8 * hypot(itE.dx ?? 0, itE.dz ?? 0) * hypot(j.pouce.dx, j.pouce.dz))) j.pouce = null;
        const repos = (itE.allure ?? 0) < 0.25 || !!j.pouce;
        // (23/12) au sol, il va la prendre là où elle est servie, dans sa course (vision.js) ; en l'air, là où elle retombe
        const sol = rouleAuSol(b), r = (sol ? rencontrer(m, j) : null) ?? auDevant(m, j);
        if (r) {
          const dx = r.x - j.p.x, dz = r.z - j.p.z, d = hypot(dx, dz);
          const contre = !repos && (d < 1e-6 || ((itE.dx ?? 0) * dx + (itE.dz ?? 0) * dz) / d < -0.35 || m.aides[e] < 1);
          if (!contre) j.recuT = m.t;
          // (22/12) la balle arrive et le stick lui tourne le dos : il ne la fuit pas, il veut partir avec elle (gestes.js laisserVenir)
          if (contre && m.aides[e] >= 1 && laisserVenir(m, j, itE)) j.recuT = m.t;
          else if (repos || m.t - (j.recuT ?? -9) < JEU.regul.reprendre) {
            const sp = itE.sprint ?? 0;
            if (!sol || !allerLaPrendre(m, j, j.int)) { aller(j, j.int, r.x, r.z, 7); if (!repos) j.int.sprint = Math.max(j.int.sprint ?? 0, sp); }
            j.int.regard = b.p; j.int.vaBalle = true;
          }
        }
      }
      // (22/12) stick au repos, presque arrêté, et sa balle s'est écartée (un amorti un peu long) : il va la chercher et l'arrête,
      // au lieu de la regarder rouler à 1,7 m de lui. (Lancé, c'est l'arrêt du pied de la conduite qui la garde, gestes.js)
      if (p === j && !j.int.action && !j.demande && b.p.y < 0.7 && libre(j) && (entrees[e].allure ?? 0) < 0.03) {
        const d = hypot(b.p.x - j.p.x, b.p.z - j.p.z), suit = j.vaT != null && m.t - j.vaT < 0.1;
        if (suit ? d > 0.45 : d > 0.66 && hypot(j.v.x, j.v.z) < 1.2) {
          const t = clamp(d / 3, 0.2, 0.6);
          aller(j, j.int, b.p.x + b.v.x * t, b.p.z + b.v.z * t, 7); j.int.regard = b.p; j.int.cherche = true; j.vaT = m.t;
        }
      }
      if (b.garde != null) laisserRelancer(m, j);
      j.aide = m.aides[e];
    } else { if (m.duel) pasIADuel(m, j); else pasIA(m, j); j.aide = 0; if (b.garde != null) revenir(m, j); else perceeIA(m, j); if (m.balle.possesseur === j.i && m.terrain !== 'rue') longerLigne(j); }
  }
  for (const j of m.joueurs) if (j.int?.protege && b.possesseur === j.i && !j.gardien && !j.absent) { const { o, d } = adversaireProche(m, j); pasBouclier(m, j, o, d); } else j.bq = null;
  if (ELAN.actif) for (const e of [0, 1]) m.elan[e] = Math.min(1, m.elan[e] + ELAN.parSeconde * PAS);
  for (const j of m.joueurs) j.elan = ELAN.actif ? m.elan[j.e] : 0;
  pasContres(m); // (24/12) une frappe part : ceux qui sont devant se placent, puis se jettent (sim/contre.js)
  for (const j of m.joueurs) if (!j.absent) { agir(m, j); pasDemande(m, j); pasAnticipation(m, j); if (j.prepa?.nom === 'semelle') pasSemelle(m, j); else if (j.pont || j.prepa?.nom === 'pont' || j.prepa?.nom === 'grandPont') { if (pasPont(m, j)) demanderFigure(m, j, 'autre', j.int.dx, j.int.dz); } else pasDribble(m, j); }
  const p = porteur(m);
  for (let i = 0; i < m.joueurs.length; i++) {
    const j = m.joueurs[i];
    if (j.absent) continue;
    if (j.gardien && pasCorpsGardien(j, PAS, m)) { borner(j); continue; }
    // (17/12, « ça fait trop frontal ») le receveur d'une passe ne l'attend plus de face : il s'ouvre vers sa suite (le
    // stick, sinon l'avant du jeu), de JEU.ouverture au plus ; pasCorps tourne son regard d'autant
    j.ouvre = 0;
    if (b.recepteur === i && b.possesseur == null && !j.gardien) {
      const it = j.int ?? {}; let ux = it.dx ?? 0, uz = it.dz ?? 0;
      if (!(ux || uz) || (it.allure ?? 0) < 0.03 || it.vaBalle) { ux = 0; uz = sens(j.e); }
      const versB = atan2(b.p.x - j.p.x, b.p.z - j.p.z);
      j.ouvre = clamp(enrouler(atan2(ux, uz) - versB), -JEU.ouverture, JEU.ouverture);
    }
    const fig = j.g?.type === 'figure' ? j.g : null;
    if (j.ponte) pasPonte(m, j);
    if (j.g?.type === 'elimine') pasElimine(m, j); // (23/12 : pris par un dribble, il suit des yeux celui qui passe ; elimine.js)
    pasCorps(j, PAS, p === j);
    if (p === j && j.mode === 'loco') laisserTomber(j, b, j.v, CORPS.frein * PAS); // (24/12 : sa balle rebondit devant lui, il ne court pas à travers)
    if (fig && j.g !== fig) finFigure(m, j, fig);
    if (j.g?.type === 'frappe') pasFrappe(m, j, PAS);
    if (j.vise && !j.demande && !(j.g?.type === 'frappe' && !j.g.fait)) j.vise = null;
    if (j.g?.type === 'tacle' || j.g?.type === 'tacleDebout') pasTacle(m, j);
    else if (j.g?.type === 'contre') pasContre(m, j);
  }
  // (avant le corps à corps : la percée emporte la balle, elle ne finit pas en simple collision)
  if (ELAN.actif) pasCharges(m);
  pasCorpsACorps(m, PAS);
  for (const j of m.joueurs) if (!j.absent) borner(j);

  // ── la balle ──
  if (b.garde != null) tenirBalle(m);
  else {
    const q = porteur(m);
    // (une passe ou une frappe demandée : plus de touche de conduite, le joueur va à la balle pour la frapper ; 21/12 : la
    // balle roule librement jusqu'au pied, plus de dernière touche qui la calait d'office sur sa course)
    // (22/12) une touche programmée (crochet, semelle, talonnade…) : le pied y va, la balle part à son contact
    for (const j of m.joueurs) {
      if (j !== q && j.g?.type === 'figure') figurePerdue(m, j);
      if (j.tp && (j !== q || (j.demande && !conduitEncore(j.demande)) || j.mode === 'sol' || j.mode === 'releve')) { j.tp = null; if (j.ct && j.ct.t > m.t) { j.ct.t = -9; j.toucheT = m.t - 9; } }
    }
    if (q?.g?.type === 'figure') pasFigure(m, q);
    else if (q?.prepa && !q.prepa.freine && !q.prepa.mene) { /* (un dribble se prépare : la balle roule jusqu'au pied, sim/dribbles.js) */ }
    else if (q?.tp) { if (pasProgramme(m, q)) jouerTouche(m, q); }
    else if (q && (!q.demande || conduitEncore(q.demande))) { // (22/12 : tant que la touche est tenue, ou qu'il tourne vers sa cible, il conduit toujours la balle)
      if (!amortir(m, q)) pasConduite(m, q);
      // (correctifs #32) la prise sur ○ d'un humain se voit : l'amorti du pied, lancé quand la balle arrive (0,6 m), pour
      // que son contact tombe sur elle ; passé 0,8 s, plus d'amorti (la balle est déjà au pied)
      if (q.priseGeste != null) {
        if (m.t - q.priseGeste > 0.8) q.priseGeste = null;
        else if (hypot(b.p.x - q.p.x, b.p.z - q.p.z) < 0.6) { q.priseGeste = null; gestePrise(m, q); }
      }
    }
    // (bola-app#32, lot A) la balle libre au sol, lente (moins de 4 m/s, pas une passe en route) : elle vient au pied du
    // joueur de l'IA le plus proche à 1,2 m (prise automatique), ou de l'humain qui a appuyé sur ○ (6 m/s au plus) ; et
    // la passe vient au pied de son receveur, humain ou IA, qui est venu au-devant (10 m/s au plus) : elle arrive
    // (22/12) ceux qui prennent la balle qui leur arrive : le pied y va, elle s'amortit dessus, elle repart (controles.js)
    for (const j of m.joueurs) if (enPrise(j)) pasPrise(m, j);
    if (!q) preparerPrises(m);
    let touche = false;
    // (correctifs #32, D6 du contrôle du jeu) le receveur désigné tombé, en train de se relever, ou que la balle lente
    // n'atteint plus (arrêtée à plus de 0,8 m de lui) : elle n'est plus à lui, l'IA la reprend ; avant, une balle arrêtée
    // à 1 m d'un receveur au sol restait 4 s immobile, les six autres joueurs plantés à 7-10 m
    if (!q && b.recepteur != null) {
      const Rc = m.joueurs[b.recepteur];
      if (Rc.mode === 'sol' || Rc.mode === 'releve' || (hypot(b.v.x, b.v.z) < 1 && hypot(b.p.x - Rc.p.x, b.p.z - Rc.p.z) > 0.8)) b.recepteur = null;
    }
    const aerien = b.p.y >= 0.45 && b.p.y < JEU.aerien.haut && b.v.y < 1;
    if (!q && (b.p.y < 0.45 || aerien) && b.garde == null) {
      const vb = hypot(b.v.x, b.v.z);
      let best = null, bd = Infinity, bPour = false;
      for (const j of m.joueurs) {
        if (j.gardien || j.absent || !libre(j)) continue;
        const hum = m.humains[j.e] && m.controle[j.e] === j.i;
        if (aerien && !(hum && j.aide >= 1 && !j.demande)) continue; // (17/12) en l'air : seulement le joueur tenu, avec les aides, qui ne demande pas une reprise
        if (j.pont?.file && m.t - j.pont.t < POUSSEE.reprend) continue; // (31/12 : elle vient de quitter son pied)
        const pourLui = b.recepteur === j.i && vb < JEU.aimant.vPasse; // (17/12 : 12,5 m/s, 10 avant ; une passe appuyée se contrôle encore, moins bien)
        const d = hypot(j.p.x - b.p.x, j.p.z - b.p.z);
        // (14/12, parties jouées au doigt : la balle libre restait jusqu'à 1,3 s à 30 cm du pied sans être prise, il
        // fallait penser à ○) au pouce et au clavier (aide 1), courir sur une balle libre la prend, à 0,9 m, sauf si le
        // stick pousse à l'opposé
        const seul = hum && j.aide >= 1 && d < 0.9 && b.recepteur == null && !((j.int.allure ?? 0) > 0.5 && ((j.int.dx ?? 0) * (b.p.x - j.p.x) + (j.int.dz ?? 0) * (b.p.z - j.p.z)) / (d || 1) < -0.3);
        if (!pourLui && (hum ? !((j.prendreT > m.t || seul) && vb < 6) : !(vb < JEU.aimant.vLibreIA && b.recepteur == null))) continue;
        // (21/12) la passe qui lui arrive : il la contrôle quand elle est à son pied, pas à 1,2 m de lui (gestes.js)
        if (pourLui && !j.pont?.file && b.p.y < 0.45 && d < 3 && attendreControle(m, j) > 0) continue;
        // (correctifs #32) la portée : 1,2 m pour la passe qui arrive et pour ○ d'un humain, la portée du pied pour l'IA
        // (22/12 : la passe, à portée de jambe ; avant, 1,2 m, il la contrôlait alors qu'elle l'avait déjà dépassé)
        if (d < (pourLui ? JEU.aimant.passe : hum ? JEU.aimant.prise : JEU.aimant.priseIA) && d < bd) { bd = d; best = j; bPour = pourLui; }
      }
      if (best) {
        // (correctifs #32) la passe qui arrive à son receveur : le contrôle (orienté, il est venu au-devant) ; la balle
        // libre prise sur ○ ou par l'IA : la prise aimantée (gestes.js prendreBalle), sans sortie de contrôle
        const priseHumaine = !bPour && m.humains[best.e] && m.controle[best.e] === best.i && best.prendreT > m.t;
        // (24/12 : une balle qui passe à cinq mètres par seconde ne devient pas la sienne parce qu'elle est près de lui ; il la contrôle, ou
        // elle continue. Elle était à lui sans qu'il l'ait touchée, il la croyait à ses pieds et partait sans elle)
        // (31/12 : celle qu'il a poussée lui-même devant lui : il l'a rejointe, il continue de la conduire, sans s'arrêter pour la contrôler)
        touche = bPour && !best.pont?.file ? pasControle(m, best, false, true) : hypot(b.v.x - best.v.x, b.v.z - best.v.z) > JEU.aimant.vPrise ? pasControle(m, best) : prendreBalle(m, best);
        if (touche) { best.prendreT = 0; best.priseGeste = priseHumaine ? m.t : null; }
      }
    }
    // les autres : le plus proche d'abord
    for (let n = 0; n < 2 && !touche; n++) {
      let best = null, bd = Infinity, attend = false;
      for (const j of m.joueurs) {
        // (22/12 : la passe d'un partenaire à un autre, il la laisse passer)
        if (j === q || j.gardien || j.absent || pasPourLui(m, j)) continue;
        const d = hypot(j.p.x - b.p.x, j.p.z - b.p.z);
        // (21/12 : lui aussi attend qu'elle soit à son pied, et l'y prépare ; 22/12 : tous ceux vers qui elle vient, pas
        // seulement le plus proche, un autre peut la couper un instant plus tard)
        const t = d < 3 && b.p.y < 0.45 && peutControler(m, j) ? attendreControle(m, j) : 0;
        if (d < bd) { bd = d; best = j; attend = t > 0; }
      }
      if (attend) break;
      if (best && bd < 1) touche = pasControle(m, best);
      break;
    }
    oublierControles(m);
    if (!q) preparerContres(m);
    const p0 = m._p0; p0.x = b.p.x; p0.y = b.p.y; p0.z = b.p.z;
    const marque = pasBalle(b, (type, f) => { if (type === 'poteau') m.ev('poteau', { force: f }); else if (type === 'panneau' && f > 6) m.ev('panneau', { force: f }); chocBalle(m, type, f); });
    lisiere(m);
    // personne n'est traversé : jambes, buste, corps au sol (contacts.js)
    balleCorps(m);
    for (const k of m.joueurs) if (k.gardien && !k.absent && contactGardien(m, k, p0)) break;
    if (antiBlocage(b)) { m.stats.antiBlocages++; m.ev('relanceCoin', {}); }
    melee(m);
    if (b.dernier != null) m.aTouche[m.joueurs[b.dernier].e] = b.dernier;
    if (marque >= 0) but(m, marque);
    else horsJeu(m);
  }
  if (m.phase === 'jeu') pasAvantage(m);
  pasSouffle(m, PAS);

  m.reste -= PAS;
  // (22/12, Bola : « ajoute une mi-temps ») au milieu du match, dès qu'aucune frappe n'est en route
  if (m.miTemps && m.periode === 1 && m.phase === 'jeu' && !b.tir && m.reste <= m.duree / 2 && m.reste > 0) commencerMiTemps(m);
  // (23/12 : un corner ou un coup franc obtenu à la dernière seconde se joue)
  if (m.reste <= 0 && m.phase === 'jeu' && !b.tir && !(m.t < m.derniere) && !m.arret) { m.reste = 0; fin(m); }
  if (m.reste < -6 && m.phase === 'jeu') { m.reste = 0; fin(m); }
}

function but(m, e) {
  if (m.phase !== 'jeu') return;
  m.score[e]++;
  m.stats.buts++;
  const b = m.balle;
  const d = b.dernier != null ? m.joueurs[b.dernier] : null;
  // (25/12) déviée par le gardien ou par un défenseur, elle reste à celui qui l'a frappée (elle allait à la pointe, qui fêtait le but d'un autre)
  const tireur = d && d.e === e ? d : m.joueurs[m.aTouche[e]] ?? m.joueurs.find((j) => j.e === e && j.role === 'A');
  m.buteur = m.marque[e] = tireur.i; m.butEquipe = e; m.fetee = false; m.attente = 0;
  arreterJeu(m); m.phase = 'but'; m.phaseT = ouvrirFete(m, tireur) ? FETE.max : JEU.butPause; // (dans la rue, le geste sur place d'avant)
  b.tir = null; b.recepteur = null; b.possesseur = null;
  m.avantage = null; m.ecart = null;
  m.ev('but', { e, j: tireur.i });
}

/** (22/12) Sa place au coup d'envoi, selon le dispositif de son équipe : [x, profondeur]. */
const placeEngagement = (m, j) => (DISPOSITIFS[m.tactique?.[j.e]?.dispositif] ?? DISPOSITIFS.losange).engagement[j.role];

/** (22/12) La mi-temps : le jeu s'arrête, chacun souffle et regagne sa place en marchant ; les Blancs engagent la seconde. */
function commencerMiTemps(m) {
  arreterJeu(m); m.phase = 'mitemps'; m.phaseT = 0; m.periode = 2; m.pret[0] = m.pret[1] = false; fermerCoupe(m);
  m.avantage = null; m.arret = null; m.ecart = null; m.hors = null;
  for (const j of m.joueurs) { j.demande = null; j.file = j.apres = null; j.tp = null; j.prepa = null; j.pont = null; }
  m.balle.garde = null; m.balle.recepteur = null; m.balle.tir = null;
  for (const e of [0, 1]) entraineur(m, e, 0.85);
  souffler(m, 0.35);
  ouvrirPause(m); // (23/12) la télé s'approche : ton joueur et un partenaire, côte à côte (sim/pause.js)
  m.ev('mitemps', {});
}
/** Prêt : chaque humain l'a dit (à deux, 45 s au plus) ; sans humain, 5 s, ou la scène et le tableau (sim/pause.js). */
function pasMiTemps(m) {
  m.phaseT += PAS;
  const b = m.balle, P = m.mitemps;
  pasPause(m);
  for (const j of m.joueurs) {
    intentionVide(j.int);
    if (dansPause(m, j)) { pasMarcheur(m, j); surSaLancee(m, j); pasMort(m, j); continue; }
    if (!j.absent && !j.gardien && m.phaseT > 0.6) {
      const [x, f] = placeEngagement(m, j), px = j.e === 1 && j.role === 'A' ? 0 : (x * TERRAIN.l) / 18, pz = j.e === 1 && j.role === 'A' ? -sens(1) * 0.4 : sens(j.e) * f * LB;
      // (23/12 : pendant la scène, ils ont le temps, ils marchent)
      if (hypot(px - j.p.x, pz - j.p.z) > 0.4) aller(j, j.int, px, pz, P && !P.fini ? 1.7 : 2.6);
      j.int.souple = j.int.doux = true;
    }
    j.int.regard = b.p; surSaLancee(m, j); laisserPasser(m, j); pasMort(m, j);
  }
  demeler(m);
  for (const j of m.joueurs) borner(j);
  pasBalle(b, (type, f) => chocBalle(m, type, f));
  const n = (m.humains[0] ? 1 : 0) + (m.humains[1] ? 1 : 0);
  const prets = (!m.humains[0] || m.pret[0]) && (!m.humains[1] || m.pret[1]);
  if (n ? !prets && !(n === 2 && m.phaseT > 45) : P ? !P.fini || P.tF < PAUSE.tableau : m.phaseT < 5) return;
  engagement(m, 1); preparerEnvoi(m, 1); m.phase = 'engagement'; m.phaseT = JEU.engagement; m.ev('engagement', { periode: 2 });
}

/** Le coup de sifflet final. (23/12) Chacun finit son geste, puis les gagnants fêtent et les battus encaissent (sim/final.js) ; dans la rue, sur place. */
function fin(m) {
  arreterJeu(m); m.phase = 'fin'; fermerFete(m); fermerCoupe(m);
  const gagne = m.score[0] > m.score[1] ? 0 : m.score[1] > m.score[0] ? 1 : -1, b = m.balle;
  m.avantage = null; m.arret = null; m.ecart = null; m.hors = null;
  for (const j of m.joueurs) { j.demande = null; j.file = j.apres = null; j.tp = null; j.prepa = null; j.pont = null; }
  b.garde = null; b.recepteur = null; b.tir = null; b.possesseur = null;
  if (!ouvrirFinal(m, gagne)) for (const j of m.joueurs) {
    // (correctifs #26 : les corps freinent sur leurs appuis, pasCorps de la phase « fin », au lieu de s'arrêter net :
    // la vitesse à 0 d'un coup faisait sauter la pose de course à l'arrêt, 91° à l'avant-bras en 1/60 s)
    if (j.gardien) { j.v.x = 0; j.v.z = 0; j.g = null; j.mode = 'loco'; continue; }
    if (j.e === gagne) lancerGeste(j, m.humains[j.e] && j.role === 'A' ? 'samba' : 'clapping', { type: 'fete', fin: 1e9 });
    else { j.g = null; j.mode = 'loco'; }
  }
  m.ev('fin', { gagne });
}

/** L'empreinte du monde : un hachage FNV-1a des nombres de l'état (positions, vitesses, caps, balle, score). */
export function empreinte(m) {
  const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  let h = 2166136261 >>> 0;
  const mix = (x) => { f[0] = x; for (let k = 0; k < 2; k++) { h ^= u[k]; h = Math.imul(h, 16777619) >>> 0; } };
  for (const j of m.joueurs) { mix(j.p.x); mix(j.p.z); mix(j.v.x); mix(j.v.z); mix(j.cap); mix(j.d); mix(j.phase); }
  const b = m.balle;
  mix(b.p.x); mix(b.p.y); mix(b.p.z); mix(b.v.x); mix(b.v.y); mix(b.v.z); mix(b.w.x); mix(b.w.y); mix(b.w.z);
  mix(m.score[0]); mix(m.score[1]); mix(m.pas);
  return h.toString(16).padStart(8, '0');
}

export { PAS };
