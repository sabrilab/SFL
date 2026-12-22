// Le un contre un de rue (22/12/2026, Sabri : « le gameplay, il doit être unifié partout […] mais aussi dans les mini-jeux »).
// C'est le moteur des matchs (sim/monde.js) sur son terrain de rue : mêmes corps, même ballon, mêmes dribbles, mêmes tacles,
// mêmes boutons. Il n'y a donc ici aucune règle du jeu, et chaque changement du gameplay y arrive tout seul. Ce fichier tient
// la partie : les commandes du joueur, le temps qui passe, et ce que l'écran annonce. Pur, sans three ni page : le banc de la
// ville (tools/bola27/aventure/banc.ts) le joue en entier. L'image est dans duel-vue.js, la cage dans cage.js.
import { avancer as verser, creerBoucle } from '../sim/boucle.js';
import { CLES, MOYENNE } from '../sim/caractere.js';
import { creerMonde, demarrer } from '../sim/monde.js';
import { creerCommande, intentionDe, lireManette, oublier, phaseDe } from '../entrees/commande.js';

/** Le joueur et son adversaire, parmi les dix du moteur. */
export const MOI = 4, LUI = 9;
const NOMS = { passement: 'Passement', passement2: 'Double passement', roulette: 'Roulette', croqueta: 'Croqueta', elastico: 'Élastique', roule: 'Roulé', feinteCorps: 'Feinte de corps', virgule: 'Virgule', retrait: 'Retrait', derriere: 'Derrière', pianote: 'Pianoté' };
/** La force de l'adversaire, du plus facile (1) au plus fort (5) : celle des équipes du mode histoire. */
export const forceDe = (niveau) => 0.75 + 0.175 * (niveau - 1);
/**
 * Sa carte : au niveau 3, la moyenne de la ligue ; quatre points et demi de plus ou de moins par niveau, dans les six stats
 * (sim/caractere.js en fait une pointe, un tacle, une lecture des dribbles). Sans elle, seul le cerveau changeait : qui savait
 * dribbler gagnait autant à Tokyo qu'au parc. Un pouce qui dribble gagne 9 fois sur 10 au niveau 2, 6 au 4, 4 au 5.
 */
export const carteDe = (niveau) => Object.fromEntries(CLES.map((c) => [c, MOYENNE[c] + 4.5 * (niveau - 3)]));
/** Le stick, vu de la caméra derrière le joueur : la droite de l'écran = +x, le haut = −z, vers le but adverse ; et l'inverse. */
export const versJeu = (sx, sy) => ({ x: sx, z: -sy }), versEcran = (gx, gz) => ({ sx: gx, sy: -gz });

/**
 * Du repère du moteur (x d'un mur à l'autre, z dans la longueur, le joueur attaque vers −z) à celui de la ville : la cage est
 * posée en (x, z), le but à marquer du côté (ux, uz). Une rotation pure : a est son angle, à ajouter aux caps.
 */
export function reperes({ x, z, ux, uz }) {
  return {
    a: Math.atan2(-ux, -uz),
    versVille: (mx, mz) => ({ x: x - uz * mx - ux * mz, z: z + ux * mx - uz * mz }),
    versCage: (X, Z) => ({ x: ux * (Z - z) - uz * (X - x), z: -ux * (X - x) - uz * (Z - z) }),
    /** Un vecteur (vitesse, direction, écart) ; v et out peuvent être le même. */
    tourner(v, out) { const { x: mx, y, z: mz } = v; out.x = -uz * mx - ux * mz; out.y = y; out.z = ux * mx - uz * mz; return out; },
  };
}

/** toi : les stats de la carte du joueur { VIT, TIR, PAS, DRI, DEF, PHY } ; null : la moyenne de la ligue. */
export function creerDuel({ but = 3, niveau = 3, graine = 1, toi = null, reduit = false } = {}) {
  const sept = (S) => Array(7).fill(S), M = creerMonde({ graine, duree: 36000, humains: [true, false], aides: [1, 0], terrain: 'rue', force: forceDe(niveau), premier: but, equipes: [sept(toi), sept(carteDe(niveau))] }); demarrer(M, { intro: false });
  const B = creerBoucle(M), cmd = creerCommande(), dits = []; let T = 0, lent = 0, phase = 'attaque', voulue = 'attaque', depuis = 0, fini = false;
  const dire = (type, plus) => dits.push({ type, ...plus }), entrees = [null, null], lire = () => { entrees[0] = intentionDe(cmd); return entrees; };
  /** Ce que le moteur raconte, dans les mots de l'écran. */
  function traduire(e) {
    if (e.type === 'but') { const a = M.score[0], b = M.score[1]; fini = Math.max(a, b) >= but; lent = reduit ? 0 : 1.1; dire(fini ? 'fini' : 'but', { par: e.e, gagne: a > b, a, b }); }
    else if (e.type === 'trompe' && e.j === MOI) dire('elimine', { mot: NOMS[e.nom] ?? 'Éliminé' }); else if (e.type === 'petitPont' && e.j === MOI && e.passe) dire('elimine', { mot: 'Petit pont' }); else if (e.type === 'sombrero' && e.j === MOI) dire('elimine', { mot: 'Sombrero' });
    else if (e.type === 'tacleBalle' && e.j === MOI) dire('pris', { mot: 'Récupéré' }); else if (e.type === 'frappeParfaite' && e.j === MOI) dire('parfait', { mot: 'Parfait' }); else if (e.type === 'poteau') dire('poteau', { mot: 'Poteau' });
  }
  return {
    M, B, cmd,
    /** 'attaque', 'libre' ou 'defense' : les boutons à montrer. */
    get phase() { return phase; }, get ralenti() { return lent > 0 ? 0.3 : 1; }, get fini() { return fini; }, get T() { return T; },
    /** Une image de dt secondes ; etat(t) rend l'état de la manette (l'écran tactile ou le clavier). Rend ce qu'il y a à annoncer ; les évènements du moteur (sons, filets) restent dans M.evts jusqu'à l'image suivante. */
    avancer(dt, etat) {
      dits.length = 0; M.evts.length = 0; T += dt; if (M.phase === 'jeu') lireManette(cmd, etat(T), T, M, 0, versJeu); else if (cmd.vu) oublier(cmd);
      verser(B, dt, lire, this.ralenti); lent -= dt; for (const e of M.evts) traduire(e);
      // (les boutons ne changent qu'une fois la phase installée : un contre n'a pas le temps de les faire clignoter)
      const p = phaseDe(M, 0); if (p !== voulue) { voulue = p; depuis = T; } if (voulue !== phase && T - depuis > 0.18) { phase = voulue; dire('phase', { phase }); } return dits;
    },
  };
}
