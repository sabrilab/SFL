// Le régime d'une machine (25/12/2026, Bola : « les téléphones qui sont pas pro […] ils ont du mal à afficher, du coup, il y a du lag ») :
// ce qu'elle tient sans à-coup, mesuré pendant qu'on joue. Remplace la définition adaptative du 14/12 (match.js, adapter), qui baissait tout dès
// que les images s'espaçaient de plus de 24 ms, sans savoir pourquoi :
//
//   · un iPhone en économie d'énergie, ou trop chaud, n'appelle la page que 30 fois par seconde : l'ancienne règle y voyait une machine à bout,
//     coupait la définition, les lumières, l'anticrénelage, puis une image sur deux : 15 images par seconde, floues, alors qu'il avait de la
//     marge. Ici : une cadence tenue à 33 ms se vérifie d'un essai court en petite définition ; si rien ne va plus vite, c'est l'écran qui est
//     bridé, et l'image reste entière ;
//   · entre 41 et 60 images par seconde (une image sur quatre arrive en retard : c'est ce qui se voit le plus), elle ne faisait rien. Ici on
//     compte les images en retard, pas leur moyenne ;
//   · quand c'est le processeur qui peine, baisser la définition ne sert à rien : on allège ce qu'il calcule (rendu/frugal.js) ;
//   · une machine qui ne tient pas 45 images par seconde après tout ça passe à 30 bien régulières, avec une image propre, plutôt qu'à 38 qui
//     sautent ; un écran à 120 Hz qui ne suit pas passe d'abord à 60.
//
// On descend vite, on remonte lentement ; une remontée qui échoue fait attendre trois fois plus avant la suivante : la qualité ne bat pas.
// Sans three ni DOM : tools/bola27/essais/regime.ts y fait passer des machines simulées.

/** Du plus beau au plus léger, quand c'est la carte graphique qui peine : la définition, puis ce que match.js coupe à chaque niveau. */
export const CRANS = [
  { echelle: 1, niveau: 0 },
  { echelle: 0.9, niveau: 0 },
  { echelle: 0.85, niveau: 1 },
  { echelle: 0.8, niveau: 2 },
  { echelle: 0.7, niveau: 3 },
  { echelle: 0.6, niveau: 4 },
  { echelle: 0.5, niveau: 4 },
];
/** L'image d'une machine qui passe à 30 par seconde : elle a deux fois plus de temps, elle repart d'ici. */
const CRAN_MOITIE = 3;
/** ms : au-delà, une image est arrivée en retard (à 60, puis à 30 par seconde). */
const RETARD = 21, RETARD_30 = 42;
/** ms sans à-coup avant d'essayer un cran de mieux ; ce qu'une remontée ratée multiplie par trois ; pour revenir de 30 à 60. */
const PATIENCE = 6000, PATIENCE_MAX = 180000, PATIENCE_60 = 45000;
/** L'essai « l'écran est-il bridé ? » : la définition, le nombre d'images, celles qu'on ne compte pas ; ms entre deux essais. */
const ESSAI = { echelle: 0.5, images: 26, passe: 8, tous: 20000 };

const borner = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, Math.round(v))) : a);

/**
 * poser({ echelle, niveau, frugal, diviseur }) : appelé à chaque changement (diviseur 2 : un appel de l'écran sur deux est dessiné).
 * depart : ce que la machine tenait au dernier match (etat()), ou null. bornes : { cran, frugal }, le mieux permis (le mode « léger » de la pause).
 */
export function creerRegime({ poser, depart = null, bornes = {} }) {
  const mieux = { cran: bornes.cran ?? 0, frugal: bornes.frugal ?? 0 };
  const e = {
    cran: Math.max(mieux.cran, borner(depart?.cran, 0, CRANS.length - 1)), frugal: Math.max(mieux.frugal, borner(depart?.frugal, 0, 2)),
    moitie: !!depart?.moitie, // trente images par seconde sur un écran à 60
    cent: false, // soixante sur un écran à 120
    bride: false, // l'écran n'appelle que trente fois par seconde (économie d'énergie, chaleur)
    essai: null,
  };
  let horloge = 0, avant = 0, n, retards, calcul, duree, trente, rapides, vites; // (la fenêtre d'images en cours)
  let calme = 0, mauvaises = 0, patience = e.moitie ? PATIENCE_60 : PATIENCE, montee = -1e9, essaye = -1e9;
  const zero = () => { n = retards = calcul = duree = trente = rapides = vites = 0; };
  zero();
  const lent = () => e.moitie || e.bride, diviseur = () => (e.moitie || e.cent ? 2 : 1);
  const applique = () => { const c = CRANS[e.cran]; poser({ echelle: e.essai ? ESSAI.echelle : c.echelle, niveau: c.niveau, frugal: e.frugal, diviseur: diviseur() }); };

  function descendre(processeur, fort) {
    if (horloge - montee < 12000) patience = Math.min(PATIENCE_MAX, patience * 3); // (la dernière remontée n'a pas tenu)
    montee = -1e9; mauvaises = 0;
    if (processeur && e.frugal < 2) e.frugal++;
    else if (e.cran < CRANS.length - 1) e.cran = Math.min(CRANS.length - 1, e.cran + (fort ? 2 : 1));
    else if (e.frugal < 2) e.frugal++;
    else if (!lent()) { e.moitie = true; e.cran = Math.max(mieux.cran, CRAN_MOITIE); patience = Math.max(patience, PATIENCE_60); }
    else return;
    applique();
  }
  /** Un cran de mieux : la définition d'abord, puis ce que le processeur épargne s'il a de la marge ; la cadence en dernier, elle demande le double. */
  function monter(moyen) {
    if (e.cran > mieux.cran) e.cran--;
    else if (e.frugal > mieux.frugal && moyen < (lent() ? 18 : 8)) e.frugal--;
    else if (e.moitie && moyen < 9) { e.moitie = false; e.cran = Math.max(mieux.cran, CRAN_MOITIE); }
    else return;
    montee = horloge; applique();
  }
  /** La fin d'une fenêtre (une seconde environ). */
  function juger() {
    const part = retards / n, js = calcul / n, d = duree / n, fort = d > (lent() ? 60 : 30), pile = trente / n, sorti = rapides / n;
    zero();
    if (e.bride && sorti > 0.3) { e.bride = false; calme = horloge; return; } // (branché, refroidi : l'écran est revenu à 60)
    if (part <= 0.04) { mauvaises = 0; if (horloge - calme > patience) { calme = horloge; monter(js); } return; }
    calme = horloge;
    // trente images par seconde, pile, et un processeur qui a le temps : est-ce l'écran ?
    if (!lent() && pile > 0.85 && js < 22 && horloge - essaye > ESSAI.tous) { essaye = horloge; e.essai = { n: 0, trente: 0 }; applique(); return; }
    // (une image sur huit en retard deux secondes de suite, ou une sur vingt pendant six : un cran de moins)
    mauvaises += part > 0.12 ? 1 : 0.34; if (mauvaises < 2 && !fort) return;
    descendre(js > (lent() ? 20 : 10), fort);
  }

  return {
    /** L'écran appelle, à l'heure ms : faut-il le laisser passer sans rien dessiner ? À demander une fois par appel. */
    saute: (ms) => ms - avant < (e.moitie ? 27 : e.cent ? 12 : 0), // (à l'heure plutôt qu'au compte : une image qui a débordé sur l'appel suivant n'attend pas en plus)
    /** Une image dessinée : ms, l'heure de l'écran ; js, ce que le processeur y a passé (ms). */
    image(ms, js) {
      const d = ms - avant; avant = ms;
      if (!(d > 0) || d > 1000) { zero(); return; } // (l'onglet revient de l'arrière-plan)
      horloge += d;
      if (e.essai) {
        const E = e.essai; if (++E.n <= ESSAI.passe) return; if (d > 28) E.trente++;
        if (E.n < ESSAI.images) return;
        const bride = E.trente / (ESSAI.images - ESSAI.passe) > 0.8; e.essai = null; zero(); calme = horloge; mauvaises = 0;
        if (bride) { e.bride = true; applique(); } else descendre(false, true);
        return;
      }
      n++; duree += d; calcul += js; if (d > (lent() ? RETARD_30 : RETARD)) retards++; if (d > 29 && d < 38) trente++; if (d < 24) rapides++; if (d < 10) vites++;
      // (un écran à 120 Hz qui ne suit pas : soixante bien régulières, avant de toucher à l'image)
      if (n >= 45 && !e.cent && !lent() && vites / n > 0.25 && vites / n < 0.85) { e.cent = true; zero(); applique(); return; }
      if (n >= 60 || (duree > 1300 && n >= 6)) juger();
    },
    /** L'image vient de s'interrompre (pause, chargement, taille) : la fenêtre en cours ne compte pas. */
    oublier() { zero(); avant = 0; calme = horloge; mauvaises = 0; },
    appliquer: applique,
    /** Ce que la machine tient : à garder pour le prochain match ; et de quoi le lire (bride, essai). */
    etat: () => ({ cran: e.cran, frugal: e.frugal, moitie: e.moitie, bride: e.bride, cent: e.cent, essai: !!e.essai }),
  };
}
