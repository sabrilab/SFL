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
// Sans three ni DOM : le banc (tools/bola27/essais/en-ligne.ts) fait jouer deux mondes l'un contre l'autre.

export const PAS_PAR_TOUR = 2;

/** Une intention → un objet qu'on peut envoyer (JSON). Le regard « sur la balle » est un lien vivant : il devient 'B'. */
export function encoder(it, M) {
  if (!it) return null;
  const o = {};
  for (const k in it) {
    const v = it[k];
    if (k === 'regard') o.regard = v == null ? null : v === M.balle.p ? 'B' : { x: v.x, y: v.y ?? 0, z: v.z };
    else if (v !== undefined && typeof v !== 'function') o[k] = v;
  }
  return o;
}
/** L'inverse : un objet reçu → l'intention que lit la simulation (le regard 'B' redevient la balle de CE monde). */
export function decoder(o, M) {
  if (!o) return null;
  const it = JSON.parse(JSON.stringify(o));
  if (it.regard === 'B') it.regard = M.balle.p;
  return it;
}
/** La même intention, sans ce qui ne part qu'une fois (le second pas d'un tour). */
export function sansAction(it) {
  if (!it) return null;
  return { ...it, action: null, changer: null, tactique: null, ordres: null };
}

/**
 * La synchro d'un match. moi : l'équipe de cet appareil ; retard : en tours.
 * envoyer(o) : vers l'autre appareil. Les intentions de l'autre arrivent par recevoir(o).
 */
export function creerSynchro({ moi, retard = 4, envoyer = () => {} }) {
  const lui = 1 - moi;
  const S = {
    moi, lui, retard, tour: 0, acc: 0,
    // les intentions codées, par tour : [équipe][tour]
    file: [new Map(), new Map()],
    sortant: [],
    empreintes: new Map(), desaccords: 0, attente: 0, attendu: 0,
  };
  // les premiers tours : personne n'a encore rien dit
  for (let k = 0; k < retard; k++) { S.file[0].set(k, null); S.file[1].set(k, null); }

  S.recevoir = (o) => {
    if (!o) return;
    if (o.t === 'e') for (const [k, it] of o.l) { if (k >= S.tour) S.file[lui].set(k, it); }
    else if (o.t === 'h') {
      const a = S.empreintes.get(o.k);
      if (a != null && a !== o.h) S.desaccords++;
      S.empreintes.set(o.k, o.h);
    }
  };
  /** Le tour courant peut-il être joué ? */
  S.pret = () => S.file[0].has(S.tour) && S.file[1].has(S.tour);
  /** Combien de tours de l'autre attendent déjà (au-delà de celui-ci) : si on est en retard, on rattrape. */
  S.avance = () => { let n = 0; while (S.file[lui].has(S.tour + 1 + n)) n++; return n; };
  /** Annonce l'intention de cet appareil pour le tour tour + retard. */
  S.annoncer = (it, M) => {
    const k = S.tour + S.retard;
    if (S.file[moi].has(k)) return;
    const c = encoder(it, M);
    S.file[moi].set(k, c);
    S.sortant.push([k, c]);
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
      envoyer({ t: 'h', k: S.tour, h });
      if (S.empreintes.size > 20) S.empreintes.delete(S.empreintes.keys().next().value);
    }
  };
  /** Envoie ce qui a été annoncé (une fois par image). */
  S.vider = () => { if (S.sortant.length) { envoyer({ t: 'e', l: S.sortant }); S.sortant = []; } };
  return S;
}

/**
 * Le retard (en tours de 1/60 s) pour un aller-retour mesuré : la moitié de l'aller-retour, plus une marge pour les
 * à-coups du réseau, entre 3 tours (50 ms, même Wi-Fi) et 15 (250 ms).
 */
export function retardPour(rtt) {
  if (!(rtt >= 0)) return 8;
  return Math.max(3, Math.min(15, Math.ceil((rtt / 2 + 35) / (1000 / 60))));
}
