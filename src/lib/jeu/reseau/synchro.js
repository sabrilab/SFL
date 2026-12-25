// (15/12) Le match à deux en ligne, en « lockstep » : les deux appareils jouent la MÊME simulation (sim/monde.js est
// déterministe : même graine, mêmes intentions au même pas → même match, au bit près ; tools/jeu-banc.ts le vérifie), et
// ne s'échangent que les intentions de leur équipe. Rien d'autre ne passe : quelques centaines d'octets par seconde.
//
//   · le temps est découpé en tours de 2 pas (1/60 s) ; à chaque tour, chaque appareil lit SA commande (le pouce, les
//     boutons à l'écran, le clavier ou sa manette) et l'annonce pour le tour k + retard ;
//   · un tour n'est joué que lorsque les intentions des deux équipes pour ce tour sont là ; sinon, on attend (l'image
//     reste, la caméra continue) : le match ne diverge jamais, il marque au pire un temps ;
//   · chaque appareil applique aussi SA propre intention telle qu'elle a été codée (encoder → decoder), jamais l'objet
//     vivant : les deux simulations reçoivent exactement les mêmes nombres ;
//   · comme la boucle ordinaire (sim/boucle.js), l'action d'un tour (passe, frappe, changer de joueur, plan de jeu, ordres
//     de l'écran des compositions) ne part qu'au premier de ses deux pas ;
//   · tous les 120 tours, une empreinte du monde (sim/monde.js empreinte) est échangée : un écart est compté (desaccords).
//
// (25/12, Bola : « il y a du lag. Surtout quand on joue en réseau ») Un téléphone à 30 images par seconde annonce ses tours
// deux par deux, un autre a une image de 120 ms de temps en temps, le Wi-Fi perd un paquet sur cent : l'autre appareil se
// cognait au bord et se figeait par à-coups. Désormais, et sans que rien ne change à ce que joue la simulation :
//   · le RETARD s'adapte, chacun de son côté : l'autre mesure, tour par tour, de combien de tours d'avance il aurait eu
//     besoin pour ne pas attendre (BESOIN), et le renvoie ; on allonge tout de suite, on raccourcit d'un tour à la fois. Un
//     accroc isolé ne compte pas ; ce qui revient trois fois en sept secondes, oui (en partie si c'est rare : ACCROC). Les tours en plus répètent la commande
//     sans son action ; quand il raccourcit, un tour ne lit rien (lire n'est pas appelé) : l'action attend le tour suivant,
//     elle n'est ni perdue ni doublée ;
//   · l'HORLOGE : chaque message dit où en est celui qui l'envoie. L'écart vu d'un côté moins l'écart vu de l'autre, divisé
//     par deux, dit qui est en avance (la durée du trajet s'annule) : celui-là ralentit de 8 % au plus, l'autre accélère de
//     6 % au plus. Au-delà de 100 ms de retard (retour de l'arrière-plan), un tour de plus par image, comme avant ;
//   · les tours sont RÉPÉTÉS tant que l'autre ne les a pas confirmés (a : le dernier reçu sans trou) : un paquet perdu ne
//     coûte qu'une image, et une coupure du relais ne bloque plus le match pour de bon. Un tour répété ne dit que ce qui
//     change du précédent (dix tours tiennent dans un paquet) ;
//   · par le RELAIS, un envoi toutes les deux images : Supabase compte un message envoyé et un par appareil qui le reçoit,
//     un match en faisait 240 par seconde, il en fait 120 (notre offre en accepte 500 pour tout le projet). Toutes les trois
//     images, le doigt répondait 15 ms plus tard ; à chaque image, 15 ms plus tôt, mais deux matchs en rempliraient l'offre.
// Un appareil qui a encore l'ancienne page ne met pas « a » dans ses messages : on lui parle comme avant, retard fixe.
//
// Sans three ni DOM : le banc (tools/bola27/essais/en-ligne.ts) fait jouer deux mondes l'un contre l'autre.

export const PAS_PAR_TOUR = 2;
/** Un tour, en ms. */
const TOUR = 1000 / 60;
/** Le retard, en tours : jamais moins, jamais plus (300 ms). */
const RETARD_MIN = 2, RETARD_MAX = 18;
/** Ce qu'on accorde, en tours, à ce qui n'arrive que de temps en temps. */
const ACCROC = 4;

/** Une valeur telle qu'elle voyage : ce que JSON en ferait, les nombres au dix-millième (un paquet deux fois plus court). */
function net(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 + 0 : null;
  if (v == null || typeof v !== 'object') return v ?? null;
  if (Array.isArray(v)) return v.map(net);
  const o = {};
  for (const k in v) if (v[k] !== undefined && typeof v[k] !== 'function') o[k] = net(v[k]);
  return o;
}
const copie = (v) => {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(copie);
  const o = {};
  for (const k in v) o[k] = copie(v[k]);
  return o;
};

/** Une intention → un objet qu'on peut envoyer (JSON). Le regard « sur la balle » est un lien vivant : il devient 'B'. */
export function encoder(it, M) {
  if (!it) return null;
  const o = {};
  for (const k in it) {
    const v = it[k];
    if (k === 'regard') o.regard = v == null ? null : v === M.balle.p ? 'B' : net({ x: v.x, y: v.y ?? 0, z: v.z });
    else if (v !== undefined && typeof v !== 'function') o[k] = net(v);
  }
  return o;
}
/** L'inverse : un objet reçu → l'intention que lit la simulation (le regard 'B' redevient la balle de CE monde). */
export function decoder(o, M) {
  if (!o) return null;
  const it = copie(o);
  if (it.regard === 'B') it.regard = M.balle.p;
  return it;
}
/** La même intention, sans ce qui ne part qu'une fois (le second pas d'un tour). */
export function sansAction(it) {
  if (!it) return null;
  return { ...it, action: null, changer: null, tactique: null, ordres: null };
}
/** Ce que c change de p, le tour d'avant : [] (rien), [les champs qui changent, 1], ou [c] (tout). */
function difference(p, c) {
  if (p === c) return [];
  if (!p || !c) return p === c ? [] : [c];
  for (const k in p) if (!(k in c)) return [c];
  const d = {};
  let n = 0;
  for (const k in c) {
    const a = p[k], b = c[k];
    if (a === b || (a && b && typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b))) continue;
    d[k] = b; n++;
  }
  return n ? [d, 1] : [];
}

/** Les plus grandes (sens 1) ou plus petites (-1) valeurs vues par tranches de 100 ms, sur les nb dernières tranches :
 *  lire(t) les rend, de la plus forte à la plus faible. */
function tranches(nb, sens) {
  const v = new Float64Array(nb), q = new Float64Array(nb).fill(-1), l = new Float64Array(nb);
  return {
    noter(t, x) { const c = Math.floor(t / 100), i = c % nb; x *= sens; if (q[i] !== c) { q[i] = c; v[i] = x; } else if (x > v[i]) v[i] = x; },
    lire(t) {
      const c = Math.floor(t / 100);
      let n = 0;
      for (let i = 0; i < nb; i++) if (q[i] >= 0 && c - q[i] < nb) l[n++] = -v[i];
      return l.subarray(0, n).sort().map((x) => -x * sens);
    },
  };
}

/**
 * La synchro d'un match. moi : l'équipe de cet appareil ; retard : en tours, au départ.
 * envoyer(o, vite) : vers l'autre appareil ; vite : le message sera répété, il peut se perdre. liaison() : 'relais' ou autre
 * chose (en direct). Les intentions de l'autre arrivent par recevoir(o). partie : ce qui distingue ce match du précédent (la
 * graine) : à la revanche, l'autre joue encore un instant l'ancien. maintenant() : l'heure, en ms.
 */
export function creerSynchro({ moi, retard = 4, envoyer = () => {}, liaison = () => 'direct', partie = 0, maintenant = () => performance.now() }) {
  const lui = 1 - moi;
  const S = {
    moi, lui, tour: 0, acc: 0, alpha: 0,
    // le retard voulu, en tours ; le vrai est S.retard (le tour qu'annoncera la prochaine lecture, moins le tour courant)
    cible: retard,
    // les intentions codées, par tour : [équipe][tour]
    file: [new Map(), new Map()],
    empreintes: new Map(), desaccords: 0, attente: 0,
    neuf: false, // l'autre a cette version-ci : il confirme, mesure, et comprend les tours répétés
    ecart: 0, allure: 1,
  };
  let prochain = retard; // le premier tour que je n'ai pas encore annoncé
  let recu = retard - 1; // le dernier tour reçu de l'autre, sans trou
  let confirme = retard - 1; // le dernier que lui a reçu de moi
  const dits = new Map(); // ce que j'ai annoncé et qu'il n'a pas confirmé : tour → { c, court, q }
  let sortant = [], dernier = null, envoiA = -1e9, filetA = -1e9;
  const arrivees = new Map(); // tour → l'heure où l'intention de l'autre est arrivée, et le retard qu'il avait
  const besoins = tranches(70, 1), ecarts = tranches(10, -1);
  let retardVu = null, vuP = -1, attend = null, baisseA = 0, imageA = 0, rythme = 0;
  // les premiers tours : personne n'a encore rien dit
  for (let k = 0; k < retard; k++) { S.file[0].set(k, null); S.file[1].set(k, null); }
  Object.defineProperty(S, 'retard', { get: () => prochain - S.tour, enumerable: true });

  /** Où en est cet appareil à l'instant t, en tours (la dernière image, et le temps passé depuis). */
  const ici = (t) => S.tour + Math.min(1, S.acc * 1000 / TOUR) + Math.max(0, Math.min(250, t - imageA)) * rythme;

  S.recevoir = (o) => {
    if (!o || (o.m !== undefined && o.m !== partie)) return;
    if (o.t === 'e' && Array.isArray(o.l)) {
      const t = maintenant();
      const tenu = o.d === retardVu ? o.d : null; // (l'image où son retard change ne se mesure pas)
      let c = null;
      for (const e of o.l) {
        const k = e[0];
        c = e.length === 1 ? c : e.length === 3 ? { ...c, ...e[1] } : e[1];
        if (!(k > recu && k >= S.tour && k < S.tour + 900) || S.file[lui].has(k)) continue;
        S.file[lui].set(k, c);
        if (tenu != null) arrivees.set(k, { t, d: tenu });
      }
      while (S.file[lui].has(recu + 1)) recu++;
      if (o.a === undefined) return;
      S.neuf = true;
      if (o.a > confirme) { for (let k = confirme + 1; k <= o.a; k++) dits.delete(k); confirme = o.a; }
      // cet appareil regarde un ralenti ou ses images sont arrêtées, et l'autre attend encore un tour perdu en route : on le
      // lui redit d'ici (sinon il resterait figé jusqu'à la fin du ralenti)
      if (dits.size && t - envoiA > 100) S.vider();
      if (o.p < vuP) return; // (un message doublé en route par un plus récent)
      vuP = o.p; retardVu = o.d;
      ecarts.noter(t, ici(t) - o.p);
      if (o.e != null) S.ecart = (ecarts.lire(t)[0] - o.e) / 2;
      if (o.g != null) regler(o.g, t);
    } else if (o.t === 'h') {
      const a = S.empreintes.get(o.k);
      if (a != null && a !== o.h) S.desaccords++;
      S.empreintes.set(o.k, o.h);
    }
  };
  /** L'autre dit de quel retard il a besoin : plus, tout de suite ; moins, un tour à la fois. */
  function regler(g, t) {
    const v = Math.max(RETARD_MIN, Math.min(RETARD_MAX, Math.ceil(g)));
    if (v > S.cible) { S.cible = v; baisseA = t + 1500; }
    else if (g <= S.cible - 1 && S.cible > RETARD_MIN && t > baisseA) { S.cible--; baisseA = t + 700; }
  }
  /** Le tour courant peut-il être joué ? */
  S.pret = () => S.file[0].has(S.tour) && S.file[1].has(S.tour);
  /** Combien de tours de l'autre attendent déjà (au-delà de celui-ci). */
  S.avance = () => Math.max(0, recu - S.tour);
  function dire(c) {
    S.file[moi].set(prochain, c);
    dits.set(prochain, { c, court: [prochain, ...difference(dernier, c)], q: maintenant() });
    // (l'ancienne version ne confirme rien)
    if (dits.size > 300) dits.delete(dits.keys().next().value);
    sortant.push([prochain, c]);
    dernier = c; prochain++;
  }
  /**
   * Annonce l'intention de cet appareil pour le tour tour + retard. lire() rend la commande ; elle n'est pas lue si ce tour
   * est déjà annoncé (le retard raccourcit) : l'action qui attend part au tour suivant.
   */
  S.annoncer = (lire, M) => {
    const vise = S.tour + S.cible;
    if (prochain > vise) return;
    const c = encoder(lire(), M);
    dire(c);
    if (prochain <= vise) { const s = sansAction(c); while (prochain <= vise) dire(s); }
  };
  /** Les deux intentions du tour courant, décodées pour le monde M : [noirs, blancs]. */
  S.intentions = (M) => [decoder(S.file[0].get(S.tour), M), decoder(S.file[1].get(S.tour), M)];
  /** Le tour courant joué : on l'oublie ; tous les 120 tours, l'empreinte. */
  S.fini = (empreinte) => {
    S.file[0].delete(S.tour); S.file[1].delete(S.tour);
    S.tour++;
    if (S.tour % 120 === 0 && empreinte) {
      const h = empreinte(), a = S.empreintes.get(S.tour);
      if (a != null && a !== h) S.desaccords++;
      S.empreintes.set(S.tour, h);
      envoyer({ t: 'h', k: S.tour, h, m: partie });
      if (S.empreintes.size > 20) S.empreintes.delete(S.empreintes.keys().next().value);
    }
  };
  /** Envoie ce que l'autre n'a pas encore (une fois par image). */
  S.vider = () => {
    const t = maintenant();
    const o = { t: 'e', m: partie, l: sortant, a: recu, d: S.retard, p: Math.round(ici(t) * 100) / 100 };
    if (!S.neuf) {
      // (rien ne vient depuis une demi-seconde : le relais a pu perdre des messages en se reconnectant ; on redit la fin)
      if (!sortant.length && attend != null && t - attend > 500 && t - filetA > 500) { filetA = t; o.l = [...dits].slice(-40).map(([k, d]) => [k, d.c]); }
      if (o.l.length) envoyer(o);
      sortant = [];
      return;
    }
    sortant = [];
    const relais = liaison() === 'relais';
    if (relais && t - envoiA < 28) return;
    envoiA = t;
    const e = ecarts.lire(t), b = besoins.lire(t);
    if (e.length) o.e = Math.round(e[0] * 100) / 100;
    // le besoin : le troisième pire des sept dernières secondes ; une image longue de temps en temps ne l'allonge que de
    // ACCROC tours au-dessus de l'ordinaire (le pire cinquième) : le doigt de celui qui l'a passe avant un petit arrêt en face
    if (b.length > 2) o.g = Math.round(Math.min(b[2], b[Math.floor(b.length / 5)] + ACCROC) * 10) / 10;
    const depuis = (k0) => { const l = []; for (let k = k0; k < prochain; k++) { const d = dits.get(k); if (d) l.push(l.length ? d.court : [k, d.c]); } return l; };
    // en direct, les dix derniers au plus (un seul paquet) ; ce qui traîne depuis un quart de seconde repart par la voie sûre
    o.l = depuis(Math.max(confirme + 1, prochain - (relais ? 60 : 10)));
    envoyer(o, true);
    const vieux = dits.get(confirme + 1);
    if (!relais && vieux && t - vieux.q > 250 && t - filetA > 120) { filetA = t; envoyer({ ...o, l: depuis(confirme + 1) }); }
  };
  /**
   * Une image : dt secondes à jouer sur le monde M. lire() : la commande de cet appareil ; jouer(a, b) : les deux pas d'un
   * tour ; empreinte() : celle du monde. Rend le nombre de tours joués ; S.alpha dit où en est l'affichage dans le dernier.
   */
  S.image = (dt, M, { lire, jouer, empreinte }) => {
    const t = maintenant(), T = TOUR / 1000;
    const e = S.neuf ? S.ecart : 0;
    S.allure = Math.abs(e) < 0.3 ? 1 : 1 - Math.max(-0.06, Math.min(0.08, e * 0.012));
    S.acc += dt * S.allure;
    // très en retard (l'appareil revient de l'arrière-plan) : un tour de plus par image
    if (S.neuf ? e < -6 && S.avance() > 1 : S.avance() > S.retard + 3) S.acc += T;
    let n = 0, cale = false, besoin = null;
    while (S.acc >= T && n < 8) {
      if (!S.pret()) { S.attente++; attend ??= t; cale = true; S.acc = Math.min(S.acc, S.neuf ? T : 2 * T); break; }
      const a = arrivees.get(S.tour);
      if (a) {
        // de combien de tours d'avance l'autre aurait eu besoin : attendue, son retard et la durée de l'attente (au-delà de
        // 600 ms, ce n'est pas le réseau : une pause, un ralenti qu'un seul regarde) ; sinon, son retard moins ce qui est
        // déjà là après ce tour (avec un tour de retard de moins, chaque tour serait arrivé à la place du suivant)
        const b = attend == null ? a.d - (recu - S.tour) : a.t - attend < 600 ? a.d + Math.max(0, a.t - attend) / TOUR : null;
        if (b != null && (besoin == null || b > besoin)) besoin = b;
        arrivees.delete(S.tour);
      }
      attend = null;
      S.annoncer(lire, M);
      const [x, y] = S.intentions(M);
      jouer(x, y);
      S.fini(empreinte);
      S.acc -= T; n++;
    }
    if (besoin != null) besoins.noter(t, besoin);
    imageA = t; rythme = cale ? 0 : S.allure / TOUR;
    S.vider();
    S.alpha = Math.max(0, Math.min(1, S.acc / T));
    return n;
  };
  return S;
}

/**
 * Le retard de départ (en tours de 1/60 s) pour un aller-retour mesuré : la moitié de l'aller-retour, plus une marge pour les
 * à-coups du réseau, entre 3 tours (50 ms, même Wi-Fi) et 15 (250 ms). Par le relais, deux tours de plus : les envois y sont
 * groupés. Ensuite, chaque appareil règle le sien (25/12).
 */
export function retardPour(rtt, direct = true) {
  if (!(rtt >= 0)) return 8;
  return Math.max(3, Math.min(15, Math.ceil((rtt / 2 + 35) / TOUR) + (direct ? 0 : 2)));
}
