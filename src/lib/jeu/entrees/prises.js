// Les quatre dribbles qu'on a sous le pouce (23/12, Bola : « à un moment donné, tu m'avais dit Sombrero, j'ai jamais vu comment
// faire » ; et des commandes « qui ne se chevauchent pas »). Au doigt, il n'y avait que « le jeu choisit » et « de ce côté » : aucun
// dribble ne se demandait par son nom. Maintenant, chaque direction du bouton Sprint en porte un :
//
//   au pouce    toucher Sprint : le jeu choisit (sim/dribbles.js) ; glisser le pouce vers le haut, la droite, le bas ou la gauche :
//               le dribble de cette direction ; son nom est écrit là, autour du bouton (src/app/jouer/tactile.tsx)
//   manette     R3 tenu, puis le stick droit vers le haut, la droite, le bas ou la gauche de l'écran
//   clavier     U tenu, puis I, L, K ou J
//
// Le stick gauche dit de quel côté il sort. L'écran « Dribbles » (src/app/jouer/dribbles.tsx) change celui de chaque direction ; le
// choix reste dans le navigateur. Les commandes ne se partagent pas en ligne : c'est l'action demandée qui part (reseau/synchro.js).
//
// Pur, sauf la mémoire du navigateur (absente au banc et sur le serveur : les quatre d'origine).

export const SENS = ['haut', 'droite', 'bas', 'gauche'];
/** Au départ : par-dessus vers le haut, entre les jambes, en arrière vers le bas, et le tour. */
export const PRISES = { haut: 'sombrero', droite: 'pont', bas: 'rateau', gauche: 'roulette' };

/** Tout ce qu'on peut y mettre, par famille : le nom du moteur, le nom à l'écran, et le court pour le tour du bouton. */
export const DRIBBLES = [
  { nom: 'sombrero', titre: 'Sombrero', famille: 'saut' },
  { nom: 'arcEnCiel', titre: 'Arc-en-ciel', famille: 'saut' },
  { nom: 'louche', titre: 'Louche', famille: 'saut' },
  { nom: 'kangourou', titre: 'Kangourou', famille: 'saut' },
  { nom: 'pont', titre: 'Petit pont', famille: 'passe' },
  { nom: 'grandPont', titre: 'Grand pont', famille: 'passe' },
  { nom: 'roulette', titre: 'Roulette', famille: 'passe' },
  { nom: 'tourniquet', titre: 'Tourniquet', famille: 'passe' },
  { nom: 'pivot', titre: 'Pivot', famille: 'passe' },
  { nom: 'elastico', titre: 'Élastico', famille: 'passe' },
  { nom: 'elasticoInv', titre: 'Élastico inversé', court: 'Élastico inv.', famille: 'passe' },
  { nom: 'croqueta', titre: 'Croqueta', famille: 'passe' },
  { nom: 'croqueta2', titre: 'Double croqueta', court: 'Croqueta x2', famille: 'passe' },
  { nom: 'passement', titre: 'Passement', famille: 'feinte' },
  { nom: 'passement2', titre: 'Double passement', court: 'Double', famille: 'feinte' },
  { nom: 'passementInv', titre: 'Passement inversé', court: 'Tour inversé', famille: 'feinte' },
  { nom: 'roulePassement', titre: 'Roulé-passement', court: 'Roulé-tour', famille: 'feinte' },
  { nom: 'feinteCorps', titre: 'Feinte de corps', court: 'Feinte', famille: 'feinte' },
  { nom: 'feinteFrappe', titre: 'Feinte de frappe', court: 'Fausse frappe', famille: 'feinte' },
  { nom: 'arretDepart', titre: 'Arrêt-départ', court: 'Arrêt-départ', famille: 'feinte' },
  { nom: 'talonTalon', titre: 'Talon-talon', famille: 'feinte' },
  { nom: 'crochet', titre: 'Crochet', famille: 'crochet' },
  { nom: 'crochetExt', titre: 'Crochet extérieur', court: 'Extérieur', famille: 'crochet' },
  { nom: 'crochetTalon', titre: 'Crochet du talon', court: 'Du talon', famille: 'crochet' },
  { nom: 'rabona', titre: 'Coup du foulard', court: 'Foulard', famille: 'crochet' },
  { nom: 'roule', titre: 'Roulé de semelle', court: 'Roulé', famille: 'semelle' },
  { nom: 'pianote', titre: 'Touches de semelle', court: 'Semelles', famille: 'semelle' },
  { nom: 'retrait', titre: 'Le V', famille: 'semelle' },
  { nom: 'derriere', titre: 'Derrière la jambe', court: 'Derrière', famille: 'semelle' },
  { nom: 'hocus', titre: 'Hocus pocus', court: 'Hocus pocus', famille: 'semelle' },
  { nom: 'vaEtVient', titre: 'Va-et-vient', famille: 'semelle' },
  { nom: 'rouleCrochet', titre: 'Roulé-crochet', famille: 'semelle' },
  { nom: 'rateau', titre: 'Râteau', famille: 'semelle' },
  { nom: 'cruyff', titre: 'Cruyff', famille: 'semelle' },
  { nom: 'talonnade', titre: 'Talonnade', famille: 'semelle' },
];
const PAR_NOM = Object.fromEntries(DRIBBLES.map((d) => [d.nom, d]));
/** Le nom d'un dribble à l'écran ; ceux que le jeu choisit sans qu'on puisse les demander y sont aussi. */
export const titreDe = (nom) => PAR_NOM[nom]?.titre ?? (nom === 'petitPont' ? 'Petit pont' : nom === 'virgule' ? 'Virgule' : 'Dribble');
/** Le même, assez court pour tenir autour du bouton. */
export const courtDe = (nom) => PAR_NOM[nom]?.court ?? titreDe(nom);

/** La direction d'un doigt ou d'un stick (écran : x vers la droite, y vers le bas). */
export const sensDe = (x, y) => (Math.abs(x) > Math.abs(y) ? (x > 0 ? 'droite' : 'gauche') : y > 0 ? 'bas' : 'haut');

/** L'action de la simulation (sim/monde.js) qui demande ce dribble ; g : le côté voulu, celui du stick (repère du jeu), ou rien. */
const AUTRE = { talonnade: 'talonnade', feinteFrappe: 'feinteFrappe' };
export const demandeDe = (nom, g) => ({ type: AUTRE[nom] ?? 'dribble', nom, commande: 'dribble', dx: g?.x ?? 0, dz: g?.z ?? 0 });

const CLE = 'bola-jeu-dribbles';
const memoire = () => { try { return globalThis.window?.localStorage ?? null; } catch { return null; } };
let prises = null;
const suivent = new Set();

/** Les quatre du moment (un objet neuf à chaque changement : React le suit par useSyncExternalStore). */
export function lirePrises() {
  if (prises) return prises;
  prises = { ...PRISES };
  try {
    const v = JSON.parse(memoire()?.getItem(CLE) ?? 'null');
    if (v) for (const s of SENS) if (PAR_NOM[v[s]]) prises[s] = v[s];
    if (new Set(Object.values(prises)).size < 4) prises = { ...PRISES };
  } catch { /* (une mémoire abîmée : ceux d'origine) */ }
  return prises;
}
/** Met un dribble dans une direction ; s'il était dans une autre, les deux échangent. */
export function poserPrise(sens, nom) {
  const P = lirePrises();
  if (!PAR_NOM[nom] || !(sens in P) || P[sens] === nom) return P;
  const autre = SENS.find((s) => P[s] === nom);
  prises = { ...P, [sens]: nom, ...(autre ? { [autre]: P[sens] } : null) };
  try { memoire()?.setItem(CLE, JSON.stringify(prises)); } catch { /* (navigation privée : le temps de la page) */ }
  for (const f of suivent) f();
  return prises;
}
export function suivrePrises(f) { suivent.add(f); return () => suivent.delete(f); }

// (24/12) Tant qu'on n'a jamais glissé le pouce sur ce bouton, ses quatre noms se montrent d'eux-mêmes la première fois qu'on a la balle
// (src/app/jouer/tactile.tsx) ; un premier glissé, dans un match ou sur l'écran « Dribbles », et c'est su pour de bon.
const CLE_SU = 'bola-jeu-dribbles-su';
let su = false, montre = 0;
/** À montrer d'elles-mêmes ? (deux fois au plus à chaque ouverture du jeu) */
export function prisesADecouvrir() { try { su ||= memoire()?.getItem(CLE_SU) === '1'; } catch { /* (pas de mémoire : montrées deux fois) */ } return !su && montre < 2; }
export function prisesMontrees() { montre++; }
export function prisesSues() { if (su) return; su = true; try { memoire()?.setItem(CLE_SU, '1'); } catch { /* (navigation privée) */ } }
