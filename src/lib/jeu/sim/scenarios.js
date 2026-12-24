// Les scènes rejouables du jeu (bola-app#23) : placements, graine et suites d'intentions au pas près, pour les captures
// 01 à 09 des comptes rendus et les essais. Une scène = { graine, presents?, creer(monde) → { entrees(monde) } } ;
// entrees rend, à chaque pas, les intentions des deux équipes (null = l'IA joue). Le même scénario rejoué donne la même
// image (la simulation est à graine et à pas fixe) ; la page l'avance par _test.avancer(n), sans dépendre des images
// par seconde. Rien ici n'est montré au joueur : c'est un outil de banc, appelé seulement par /jouer?banc.
import { PAS, BALLON } from './constantes.js';
import { rouler, demanderFrappe } from './gestes.js';
import { faute } from './contacts.js';
import { tomber } from './corps.js';
import { atan2, cos, hypot, sin } from './maths.js';
import { scenesGardien } from './scenarios-gardien.js';

const R = BALLON.R;
const intention = (dx, dz, allure, sprint = 0, extra = {}) => ({ dx, dz, allure, sprint, ...extra });

function poser(j, x, z, cap, vx = 0, vz = 0) { j.p.x = x; j.p.z = z; j.cap = cap; j.v.x = vx; j.v.z = vz; }
function balleA(M, x, z, vx = 0, vz = 0, possesseur = null) {
  const b = M.balle;
  b.p.x = x; b.p.y = R; b.p.z = z; b.v.x = vx; b.v.y = 0; b.v.z = vz; rouler(b);
  b.possesseur = possesseur; b.dernier = possesseur; b.dernierT = M.t; b.garde = null; b.tir = null; b.recepteur = null;
}

export const SCENARIOS = {
  // 01 : course lancée et virage. Le n° 10 Noir part de sa moitié balle au pied, sprint plein, puis tourne de 80°.
  course: {
    graine: 101, presents: [0, 4, 5, 6, 8],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 2.5, 11, Math.PI, 0, -5.5);
      balleA(M, 2.5, 10.2, 0, -6.4, 4);
      poser(M.joueurs[6], -4, -6, 0); poser(M.joueurs[8], 3, -9, 0);
      const t0 = M.t;
      return {
        entrees(m) {
          const t = m.t - t0;
          // le virage : le stick tourne de 80° vers le haut de l'écran (−x), en 0,3 s
          const a = t < 1.4 ? 0 : Math.min(1, (t - 1.4) / 0.3) * (80 * Math.PI) / 180;
          return [intention(-sin(a), -cos(a), 1, 1), null];
        },
      };
    },
  },
  // (15/12, le chantier du ballon) la conduite seule, pour la filmer de près : trot, sprint, deux virages, demi-tour, arrêt.
  conduite: {
    graine: 151, presents: [4],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 2, 12, Math.PI, 0, 0);
      balleA(M, 2, 11.55, 0, 0, 4);
      const t0 = M.t, D = Math.PI / 180;
      return {
        entrees(m) {
          const t = m.t - t0;
          if (t < 1.4) return [intention(0, -1, 0.6, 0), null];              // trot
          if (t < 3.0) return [intention(0, -1, 1, 1), null];                // sprint
          if (t < 3.9) return [intention(-sin(65 * D), -cos(65 * D), 1, 0), null]; // virage vers le haut de l'écran
          if (t < 4.8) return [intention(sin(55 * D), -cos(55 * D), 1, 0), null];  // et retour
          if (t < 6.3) return [intention(0, 1, 1, 0), null];                 // demi-tour
          return [intention(0, 0, 0, 0), null];                              // arrêt
        },
      };
    },
  },
  // 02 : duel épaule contre épaule le long du panneau du bas de l'écran (+x).
  epaule: {
    graine: 102, presents: [0, 4, 5, 6],
    creer(M) {
      M.humains = [true, true]; M.controleFixe = [4, 6];
      poser(M.joueurs[4], 7.6, 6, Math.PI, 0, -6);
      balleA(M, 7.6, 5.0, 0, -6.6, 4);
      poser(M.joueurs[6], 7.0, 6.6, Math.PI, 0, -6.4);
      return {
        entrees(m) {
          // le défenseur serre le porteur : il vise son épaule, en courant dans le même sens
          const a = m.joueurs[4], d = m.joueurs[6];
          const ex = (a.p.x - 0.55 - d.p.x) * 1.6;
          return [intention(0.05, -1, 1, 0.5), intention(ex, -1, 1, 0.75, { charge: true })];
        },
      };
    },
  },
  // 03 : tacle glissé de trois quarts arrière sur un porteur Blanc lancé à 5 m/s ; chute, balle qui file.
  tacle: {
    graine: 103, presents: [0, 2, 5, 9],
    creer(M) {
      M.humains = [true, true]; M.controleFixe = [2, 9];
      poser(M.joueurs[9], 1.5, -2, 0, 0, 5);
      balleA(M, 1.5, -1.2, 0, 5.6, 9);
      poser(M.joueurs[2], 3.6, -4.4, 0.5, 1.5, 5.5);
      let fait = false;
      return {
        entrees(m) {
          // (15/12, conduite par touches : la balle va et vient devant le porteur ; le tacleur vise le point où elle
          // était, 0,9 m devant lui, pour que la scène reste un tacle dans les jambes)
          const t = m.joueurs[2], v = m.joueurs[9];
          const dx = v.p.x - t.p.x, dz = v.p.z + 0.9 - t.p.z, d = hypot(dx, dz) || 1;
          const act = !fait && d < 2.1 ? { type: 'tacle', glisse: true } : null;
          if (act) fait = true;
          return [intention(dx / d, dz / d, 1, 0.6, { action: act }), intention(0, 1, 1, 0.1)];
        },
      };
    },
  },
  // 04 : une passe Blanche à 21 m/s sur un Noir, qui veut la contrôler en se tournant de 90°.
  controle: {
    graine: 104, presents: [0, 3, 5, 8],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [3, null];
      poser(M.joueurs[3], 1, 2, Math.PI / 2);
      poser(M.joueurs[8], -8, 2.5, -Math.PI / 2);
      balleA(M, -7.2, 2.4, 21, -0.4, null);
      M.balle.dernier = 8; M.balle.recepteur = 3;
      return { entrees: () => [intention(0, -1, 0.06, 0), null] };
    },
  },
  // 05 : frappe à 11 m, pleine puissance, vers la lucarne opposée ; le gardien plonge.
  frappe: {
    graine: 105, presents: [4, 5],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], -1.2, -3.4, Math.PI);
      balleA(M, -1.1, -4.0, 0, 0, 4);
      poser(M.joueurs[5], -0.2, -14, 0);
      let n = 0;
      return {
        entrees() {
          n++;
          return [intention(0, 0, 0, 0, { action: n === 12 ? { type: 'frappe', p: 0.42, x: 1.05, y: 1.1 } : null }), null];
        },
      };
    },
  },
  // (bola-app#26) 06 : une balle à hauteur de poitrine sur un Noir arrêté : l'amorti de la poitrine, anticipé.
  poitrine: {
    graine: 106, presents: [0, 3, 5, 8],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [3, null];
      poser(M.joueurs[3], 1, 2, -Math.PI / 2);
      poser(M.joueurs[8], -8, 2.5, -Math.PI / 2);
      const b = M.balle;
      b.p.x = -5; b.p.y = 1.05; b.p.z = 2; b.v.x = 9; b.v.y = 3.3; b.v.z = 0; b.w.x = b.w.y = b.w.z = 0;
      b.possesseur = null; b.dernier = 8; b.dernierT = M.t; b.garde = null; b.tir = null; b.recepteur = 3;
      return { entrees: () => [intention(0, 0, 0, 0), null] };
    },
  },
  // 07 : passement de jambes en course face à un défenseur.
  passement: {
    graine: 107, presents: [0, 4, 5, 6],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 0, 6, Math.PI, 0, -3);
      balleA(M, 0, 5.4, 0, -3.3, 4);
      poser(M.joueurs[6], 0.2, 2.4, 0);
      let n = 0;
      return {
        entrees() {
          n++;
          return [intention(0, -1, 0.6, 0, { action: n === 30 ? { type: 'passement', dx: 1, dz: 0 } : null }), null];
        },
      };
    },
  },
  // 09 : sombrero à l'arrêt (kick_up_soccerball) au-dessus d'un défenseur qui arrive.
  sombrero: {
    graine: 109, presents: [0, 4, 5, 6],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 0, 4, Math.PI, 0, 0);
      balleA(M, 0, 3.6, 0, 0, 4);
      poser(M.joueurs[6], 0.1, 1.6, 0);
      let n = 0;
      return { entrees() { n++; return [intention(0, -1, n < 140 ? 0 : 0.6, 0, { action: n === 6 ? { type: 'sombrero' } : null, regard: M.balle.p }), null]; } };
    },
  },
  // 08 : frappe basse vers le poteau : le plongeon bas du gardien, couché sur le côté.
  plongeonBas: {
    graine: 108, presents: [4, 5],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 0.4, -1.6, Math.PI);
      balleA(M, 0.4, -2.2, 0, 0, 4);
      poser(M.joueurs[5], 0, -14, 0);
      let n = 0;
      return { entrees() { n++; return [intention(0, 0, 0, 0, { action: n === 12 ? { type: 'frappe', p: 0.3, x: 1.15, y: 0.2 } : null }), null]; } };
    },
  },
  // ── (bola-app#26, lot 2) duels, ballon, IA collective ──
  // 10 : tirage de maillot. Le n° 10 Noir file balle au pied, le défenseur Blanc collé dans son dos le tient (faute au
  // bout de 0,8 s, l'arbitre regarde l'avantage).
  tirage: {
    graine: 110, presents: [0, 4, 5, 6],
    creer(M) {
      M.humains = [true, true]; M.controleFixe = [4, 6];
      poser(M.joueurs[4], 1, 5, Math.PI, 0, -4.2);
      balleA(M, 1, 4.4, 0, -5, 4);
      poser(M.joueurs[6], 1.05, 5.62, Math.PI, 0, -4.2);
      return {
        entrees(m) {
          const p = m.joueurs[4], d = m.joueurs[6];
          return [intention(0, -1, 1, 0), intention((p.p.x - d.p.x) * 2, -1, 1, 0.3, { tire: true })];
        },
      };
    },
  },
  // 11 : centre du côté gauche, l'attaquant Noir le reprend de la tête au point de penalty.
  centre: {
    graine: 61, presents: [1, 4, 5, 7],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [1, null];
      poser(M.joueurs[1], -6.5, -9.5, Math.PI / 2);
      balleA(M, -6.05, -9.5, 0, 0, 1);
      poser(M.joueurs[4], 0.3, -9.8, Math.PI);
      poser(M.joueurs[5], 0, -14.2, 0);
      poser(M.joueurs[7], 2.5, -11.5, 0);
      let n = 0;
      return { entrees() { n++; return [intention(0, 0, 0, 0, { action: n === 6 ? { type: 'centre', p: 0.9, cible: 4 } : null }), null]; } };
    },
  },
  // 12 : frappe brossée de l'intérieur du pied droit, de 12 m : la balle part à droite du but et revient sur le poteau.
  brossee: {
    graine: 112, presents: [4, 5],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 2.2, -2.4, Math.PI);
      balleA(M, 2.36, -3.0, 0, 0, 4);
      poser(M.joueurs[5], 0.3, -14, 0);
      let n = 0;
      return { entrees() { n++; return [intention(0, 0, 0, 0, { action: n === 12 ? { type: 'finesse', p: 0.6, x: -1.0, y: 1.0 } : null }), null]; } };
    },
  },
  // 13 : coup franc. Une faute notée sur le porteur Noir, le Blanc prend la balle : coup franc au point de la faute, les
  // Blancs reculent à 3 m, le Noir fauté le joue.
  coupFranc: {
    graine: 113, presents: [0, 2, 4, 5, 6, 8, 9],
    creer(M) {
      M.humains = [false, false];
      poser(M.joueurs[4], 1, 2, Math.PI, 0, -3); balleA(M, 1, 1.55, 0, -3.3, 4);
      poser(M.joueurs[6], 1.3, 2.8, Math.PI); poser(M.joueurs[8], 2.2, 0.6, 0); poser(M.joueurs[9], -0.4, -1.4, 0);
      poser(M.joueurs[2], -4, -2, Math.PI);
      faute(M, M.joueurs[6], M.joueurs[4], 'debout');
      const o = M.joueurs[8]; balleA(M, o.p.x, o.p.z + 0.4, 0, 0, 8);
      return { entrees: () => [null, null] };
    },
  },
  // 14 : une-deux. Le Noir passe au mur, repart dans le dos du défenseur planté, reçoit la remise.
  uneDeux: {
    graine: 84, presents: [2, 4, 5, 8],
    creer(M) {
      M.humains = [false, true]; M.controleFixe = [null, 8];
      poser(M.joueurs[2], -2, 2, Math.PI); balleA(M, -2, 1.55, 0, 0, 2);
      poser(M.joueurs[4], 1.2, -1.6, Math.PI * 0.8); poser(M.joueurs[8], -2.0, 0.6, 0);
      let n = 0;
      return {
        entrees(m) {
          n++;
          if (n === 3) { const a = m.joueurs[2]; a.uneDeux = { t: m.t, cible: 4, x: -3.4, z: -3.5 }; demanderFrappe(m, a, { type: 'passe', p: 0.25, cible: 4 }); }
          return [null, intention(0, 0, 0, 0)];
        },
      };
    },
  },
  // 15 : pressing coordonné sur un porteur Blanc dos au but : le chasseur, le second presseur qui ferme le milieu, le
  // couvreur entre la balle et le but.
  pressing: {
    graine: 121, presents: [0, 1, 2, 3, 4, 8, 9],
    creer(M) {
      M.humains = [false, true]; M.controleFixe = [null, 9];
      poser(M.joueurs[9], 0.5, -0.7, Math.PI); balleA(M, 0.5, -1.1, 0, 0, 9);
      poser(M.joueurs[8], 4.5, 2.5, 0);
      poser(M.joueurs[1], 0, 9, Math.PI); poser(M.joueurs[2], -2, 3.5, Math.PI); poser(M.joueurs[3], 2.5, 4.5, Math.PI); poser(M.joueurs[4], 0, 3, Math.PI);
      return { entrees(m) { m.balle.dernierT = m.t; return [null, intention(0, 0, 0, 0)]; } };
    },
  },
  // ── (bola-app#26, lot 3) les gestes des touches ──
  // 16 : double passement (LT + quart de cercle) en course face à un défenseur.
  doublePassement: {
    graine: 116, presents: [0, 4, 5, 6],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 0, 6, Math.PI, 0, -3);
      balleA(M, 0, 5.4, 0, -3.3, 4);
      poser(M.joueurs[6], 0.2, 2.4, 0);
      let n = 0;
      return { entrees() { n++; return [intention(0, -1, 0.6, 0, { action: n === 30 ? { type: 'passement', dx: 1, dz: 0, double: true } : null }), null]; } };
    },
  },
  // 17 : jonglage sur place (LB + RB tenus).
  jongle: {
    graine: 117, presents: [0, 4, 5],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 0, 4, Math.PI, 0, 0);
      balleA(M, 0, 3.6, 0, 0, 4);
      let n = 0;
      return { entrees() { n++; return [intention(0, 0, 0, 0, { action: n % 36 === 6 ? { type: 'jongle' } : null, regard: M.balle.p }), null]; } };
    },
  },
  // (23/12) un joueur couché au milieu : ton joueur l'enjambe en courant, puis revient en marchant et en fait le tour (sim/contacts.js, pasCouches ;
  // rendu/enjamber.js)
  enjambe: {
    graine: 141, presents: [0, 4, 5, 6],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      const A = M.joueurs[6];
      poser(M.joueurs[4], -4.6, 0.05, Math.PI / 2); poser(A, 0, 0, 0); tomber(A, 'arriere');
      balleA(M, 7.5, -11);
      const t0 = M.t;
      return {
        entrees(m) {
          const t = m.t - t0;
          if (A.mode === 'sol') A.solT = 0; // (il reste là le temps de la scène)
          if (t < 2.3) return [intention(1, 0, 0.75), null];
          if (t < 3.1) return [intention(0, 0, 0), null];
          return [intention(-1, 0, 0.24), null];
        },
      };
    },
  },
  // 18 : feinte de frappe (X puis A) devant un défenseur, qui part pour la frappe.
  feinteFrappe: {
    graine: 118, presents: [0, 4, 5, 6],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 0, 2, Math.PI, 0, 0);
      balleA(M, 0, 1.55, 0, 0, 4);
      poser(M.joueurs[6], 0.3, -0.6, 0);
      let n = 0;
      return { entrees() { n++; return [intention(0, -1, n < 60 ? 0 : 0.5, 0, { action: n === 6 ? { type: 'feinteFrappe' } : null }), null]; } };
    },
  },
  // 19 : l'enchaînement crochet → roulette → frappe, la frappe en file pendant la roulette.
  enchainement: {
    graine: 119, presents: [0, 4, 5, 7],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 1, 6, Math.PI, 0, -4.2);
      balleA(M, 1, 5.4, 0, -4.6, 4);
      poser(M.joueurs[7], -2.5, -1, 0);
      let n = 0;
      const A = { 12: { type: 'crochet', dx: -1, dz: 0 }, 48: { type: 'roulette', dx: 0, dz: -1 }, 70: { type: 'frappe', p: 0.55, x: -0.8 } };
      return { entrees() { n++; return [intention(0, -1, 1, 0, { action: A[n] ?? null }), null]; } };
    },
  },
};

Object.assign(SCENARIOS, scenesGardien(balleA)); // (23/12) le gardien, filmé et mesuré

// (bola-app#32, lot A2) une scène par commande, pour la planche « une animation distincte par commande » : le Noir n° 4,
// balle au pied, arrêté (ou lancé : suffixe « _course »), face au but des Blancs (−z), un coéquipier (n° 3) à servir ;
// l'action part à la 12e image, avec sa commande (id de entrees/touches.js), comme une touche d'un appui bref.
const SPEC_COMMANDE = {
  passe: { type: 'passe' }, passePuissante: { type: 'passe', puissante: true }, frappe: { type: 'frappe' }, finesse: { type: 'finesse' },
  pique: { type: 'lobFrappe' }, ras: { type: 'frappe', r2: true }, acrobatique: { type: 'frappe', r2: true }, exterieur: { type: 'exterieur' },
  centre: { type: 'centre' }, centreLobe: { type: 'centre', haut: true }, centreTendu: { type: 'centre', tendu: true },
  profondeur: { type: 'profondeur' }, profondeurLobee: { type: 'profondeur', lobe: true }, profondeurTendue: { type: 'profondeur', puissante: true },
};
for (const [id, spec] of Object.entries(SPEC_COMMANDE)) {
  for (const course of [false, true]) {
    if (course && id === 'acrobatique') continue;
    SCENARIOS[`geste_${id}${course ? '_course' : ''}`] = {
      graine: 130, presents: [0, 3, 4, 5],
      creer(M) {
        M.humains = [true, false]; M.controleFixe = [4, null];
        const flanc = id.startsWith('centre'), v = course ? 5 : 0;
        const x = flanc ? 5.5 : 0;
        poser(M.joueurs[4], x, 3, Math.PI, 0, -v);
        if (id === 'acrobatique') { balleA(M, x, 2.55, 0, 0, 4); M.balle.p.y = 1.0; M.balle.v.y = 0.5; }
        else balleA(M, x, 2.6, 0, -v, 4);
        poser(M.joueurs[3], flanc ? -1 : 3, -6, 0);
        poser(M.joueurs[5], 0, -14, 0);
        let n = 0;
        return {
          entrees() {
            n++;
            const action = n === 12 ? { ...spec, commande: id, p: null, charge: false } : null;
            return [intention(0, course ? -1 : 0, course ? 0.7 : 0, 0, { action }), null];
          },
        };
      },
    };
  }
}
// la défense : récupérer du pied (○) et le tacle glissé (□) sur un porteur Blanc qui arrive ; la balle libre prise (○)
SCENARIOS.geste_recuperer = {
  graine: 131, presents: [0, 4, 5, 6],
  creer(M) {
    M.humains = [true, true]; M.controleFixe = [4, 6];
    poser(M.joueurs[4], 0, 1, 0); poser(M.joueurs[6], 0, 2.6, Math.PI, 0, -2.5); balleA(M, 0, 2.15, 0, -2.6, 6);
    let n = 0;
    return { entrees() { n++; return [intention(0, 0, 0, 0, { action: n === 8 ? { type: 'tacle', glisse: false, commande: 'recuperer' } : null }), intention(0, -1, 0.35, 0)]; } };
  },
};
SCENARIOS.geste_tacle = {
  graine: 132, presents: [0, 4, 5, 6],
  creer(M) {
    M.humains = [true, true]; M.controleFixe = [4, 6];
    poser(M.joueurs[4], 0.2, 1, 0, 0, 4); poser(M.joueurs[6], 0, 4.6, Math.PI, 0, -3); balleA(M, 0, 4.1, 0, -3.2, 6);
    let n = 0;
    return { entrees() { n++; return [intention(0, 1, 0.6, 0, { action: n === 6 ? { type: 'tacle', glisse: true, commande: 'tacle' } : null }), intention(0, -1, 0.45, 0)]; } };
  },
};
SCENARIOS.geste_prendre = {
  graine: 133, presents: [0, 4, 5],
  creer(M) {
    M.humains = [true, false]; M.controleFixe = [4, null];
    poser(M.joueurs[4], 0, 4, Math.PI); balleA(M, 0.4, 2.3, 0, 0, null);
    let n = 0;
    return { entrees() { n++; return [intention(0, 0, 0, 0, { action: n === 8 ? { type: 'prendre', commande: 'prendre' } : null }), null]; } };
  },
};
// (lot A2, point 15) les trois issues du tacle glissé et le saut du porteur, pour la vidéo tacles.mp4 : de face sur la
// balle au pied (contrée), de côté sur une balle poussée loin (prise, vers un coéquipier), par derrière (fauché, faute)
function sceneTacle(tacleur, porteurV, balleD, coequipier) {
  return {
    graine: 134, presents: [0, 2, 4, 5, 6],
    creer(M) {
      M.humains = [true, true]; M.controleFixe = [4, 6];
      poser(M.joueurs[6], 0, 4, Math.PI, 0, -porteurV);
      balleA(M, 0, 4 - balleD, 0, -porteurV, balleD > 0.6 ? null : 6);
      const [x, z, cap, vx, vz] = tacleur;
      poser(M.joueurs[4], x, z, cap, vx, vz);
      poser(M.joueurs[2], coequipier[0], coequipier[1], 0);
      let n = 0;
      return { entrees() { n++; return [intention(Math.sin(M.joueurs[4].cap), Math.cos(M.joueurs[4].cap), 0.65, 0, { action: n === 4 ? { type: 'tacle', glisse: true, commande: 'tacle' } : null }), intention(0, -1, porteurV / 7, 0)]; } };
    },
  };
}
SCENARIOS.tacleContre = sceneTacle([0.15, 1.4, 0, 0, 4.5], 3, 0.4, [6, -6]);
SCENARIOS.taclePropre = sceneTacle([2.0, 2.6, -Math.PI / 2, -4.5, 0], 3, 1.3, [-1, -6]);
SCENARIOS.tacleFaute = sceneTacle([-0.1, 6, Math.PI, 0, -6.5], 3, 0.4, [6, -6]);
SCENARIOS.tacleSaut = {
  graine: 135, presents: [0, 4, 5, 6],
  creer(M) {
    M.humains = [true, true]; M.controleFixe = [4, 6];
    poser(M.joueurs[6], 0, 5.5, Math.PI, 0, -6); balleA(M, 0, 1.2, 0, -0.5, null);
    poser(M.joueurs[4], 2.4, 2.0, -Math.PI / 2, -4.5, 0);
    let n = 0;
    return { entrees() { n++; return [intention(-1, 0, 0.7, 0, { action: n === 1 ? { type: 'tacle', glisse: true, commande: 'tacle' } : null }), intention(0, -1, 1, 1)]; } };
  },
};

// (24/12, lot 26) la frappe contrée : un défenseur de l'IA devant le tireur, à « dist » m du ballon et « lat » m de sa route (vers la gauche
// de celui qui la regarde venir). Basse, il jette la jambe en travers ; haute, il se met de côté et la prend dans le corps (sim/contre.js).
function sceneContre(graine, lat, dist, y, cap = 0) {
  return {
    graine, presents: [0, 4, 5, 7],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null]; M.force = [1, 1.3];
      poser(M.joueurs[4], -0.05, -2.4, Math.PI); balleA(M, 0.08, -3, 0, 0, 4);
      const L = hypot(0.08, 12), ux = -0.08 / L, uz = -12 / L;
      poser(M.joueurs[7], 0.08 + ux * dist + lat * uz, -3 + uz * dist + lat * ux, cap); poser(M.joueurs[5], 0.2, -14.3, 0); poser(M.joueurs[0], 0, 14, Math.PI);
      let n = 0;
      return { entrees() { n++; return [intention(0, 0, 0, 0, { action: n === 10 ? { type: 'frappe', p: 0.5, x: 0, y } : null }), null]; } };
    },
  };
}
SCENARIOS.contreJambe = sceneContre(4, 0.55, 2.4, 0.5);
SCENARIOS.contreCorps = sceneContre(10, 0.6, 2.6, 2.4);
// (24/12, lot 26) le centre disputé : l'ailier la lève, le receveur va la chercher, le défenseur part de derrière lui et monte avec lui
// (sim/centres.js).
SCENARIOS.centreDispute = {
  graine: 21, presents: [0, 1, 4, 5, 7],
  creer(M) {
    M.humains = [true, false]; M.controleFixe = [1, null]; M.force = [1, 1.2];
    poser(M.joueurs[1], -6.5, -9.5, Math.PI / 2); balleA(M, -6.05, -9.5, 0, 0, 1);
    poser(M.joueurs[4], 0.4, -10.6, Math.PI); poser(M.joueurs[5], 0, -14.2, 0); poser(M.joueurs[7], 1.3, -12.5, 0); poser(M.joueurs[0], 0, 14, Math.PI);
    let n = 0;
    return { entrees() { n++; return [intention(0, 0, 0, 0, { action: n === 12 ? { type: 'centre', haut: true, p: 0.8, cible: 4 } : null }), null]; } };
  },
};

// (24/12, lot 27) le coup franc et son mur (sim/mur.js) : une faute sur le 10 en (bx, bz), devant le but des Blancs ; il la joue. tient : combien
// de temps il garde le bouton (s) ; x : où il vise, vers la ligne de but.
function sceneMur(graine, bx, bz, tient, x, stick = null) {
  return {
    graine,
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      const J = M.joueurs, pose = [[0, 0, 13.6, Math.PI], [1, bx - 3.4, bz + 2.2, Math.PI], [2, -bx * 0.6 - 1.5, bz - 2.6, Math.PI], [3, 0.6, bz + 6.4, Math.PI], [5, 0.2, -14.3, 0],
        [7, bx - 1.6, bz - 2.4, 0], [8, -bx * 0.6 - 0.9, bz - 4, 0], [9, bx * 0.4, bz + 4.6, Math.PI]];
      for (const [i, px, pz, cap] of pose) poser(J[i], px, pz, cap);
      poser(J[4], bx, bz + 0.4, Math.PI, 0, -3); balleA(M, bx, bz, 0, -3.3, 4); poser(J[6], bx + 0.5, bz + 0.9, Math.PI);
      faute(M, J[6], J[4], 'debout'); balleA(M, J[7].p.x, J[7].p.z + 0.4, 0, 0, 7);
      let t0 = null;
      return {
        entrees(m) {
          const it = intention(0, 0, 0, 0), A = m.arret, attend = stick ? 1.9 : 0.35;
          if (stick && A?.pret != null && m.t < A.pret + attend) stick(it, m.t - A.pret);
          if (!A || A.pret == null || m.t < A.pret + attend) return [it, null];
          if (t0 == null) { t0 = m.t; it.action = { type: 'frappe', charge: true, x: 0, humain: true }; }
          const p = m.t - t0; if (!stick) { it.viseAuto = true; it.viseX = x; } it.tenir = p < tient; it.puissance = Math.min(1, Math.min(p, tient) / 0.9); it.bref = tient < 0.15;
          return [it, null];
        },
      };
    },
  };
}
SCENARIOS.coupFrancMur = sceneMur(3, 2.4, -6, 0.5, 1.15);
// (il vise au stick, d'un poteau à l'autre, puis charge)
SCENARIOS.coupFrancVise = sceneMur(3, -1.6, -5.4, 0.5, null, (it, t) => { const s = Math.sin(Math.min(t, 1.55) * 3.4); it.dx = Math.sign(s); it.dz = -0.001; it.allure = Math.min(1, Math.abs(s)); });

// (24/12) seul face au gardien, venu du côté (a : degrés, à gauche si négatif) : il court au but et frappe à « d » m, sans viser (gestes.js, viserLeCoin)
function sceneSeul(graine, a, d, tient = 0.08) {
  return {
    graine, presents: [0, 4, 5, 7],
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      const j = M.joueurs[4], r = (a * Math.PI) / 180, x = sin(r) * (d + 4), z = -15 + cos(r) * (d + 4), c = atan2(-x, -15 - z); let t0 = null;
      poser(j, x, z, c, sin(c) * 4, cos(c) * 4); balleA(M, x + 0.5 * sin(c), z + 0.5 * cos(c), sin(c) * 4.5, cos(c) * 4.5, 4);
      poser(M.joueurs[5], 0, -14, 0); poser(M.joueurs[7], -0.5 * x, z + 3, c); poser(M.joueurs[0], 0, 14, Math.PI);
      return {
        entrees(m) {
          const L = hypot(j.p.x, -15 - j.p.z) || 1, it = intention(-j.p.x / L, (-15 - j.p.z) / L, 0.9, 0), x0 = (-j.p.x / L) * 1.15;
          if (t0 == null && L < d + 0.6) { t0 = m.t; it.action = { type: 'frappe', commande: 'frappe', charge: true, x: x0, humain: true }; }
          if (t0 != null) { const p = m.t - t0; it.viseX = x0; it.tenir = p < tient; it.puissance = Math.min(1, Math.min(p, tient) / 0.9); it.bref = tient < 0.15; if (p > 1) it.allure = 0; }
          return [it, null];
        },
      };
    },
  };
}
SCENARIOS.seulDeCote = sceneSeul(3, 45, 7);
SCENARIOS.seulDeFace = sceneSeul(5, 8, 7.5, 0.4);

export { PAS };
