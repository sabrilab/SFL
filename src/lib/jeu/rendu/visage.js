// Ce que dit le visage (23/12/2026, Bola : « une grosse passe globale de naturalité, d'humain ») : les neuf nombres de visage-bola.js, à chaque
// image, d'après ce que le joueur fait et ce qui lui arrive. Jusqu'ici, le buteur courait les bras ouverts avec le visage d'un joueur qui attend.
//
//   · LES YEUX vont où la tête ne va pas jusqu'au bout : la balle au pied, vue d'en haut, sans baisser le menton ; ils y sautent, ils ne
//     glissent pas. Hors de portée, ils reviennent droit devant. La paupière descend avec eux. Il cligne toutes les trois ou quatre secondes,
//     jamais à l'instant de toucher la balle.
//   · L'EFFORT : les dents serrées, les sourcils froncés, le temps d'une frappe, d'un tacle, d'une épaule ; les yeux fermés quand le front
//     frappe la balle, ou quand il prend un coup.
//   · LE SOUFFLE : la bouche s'entrouvre en courant, plus grande à mesure qu'il se fatigue.
//   · LA VOIX : deux ou trois syllabes quand il appelle la balle, quand il replace les siens.
//   · UN BUT : des cris coupés de grands sourires pour les uns, la bouche ouverte puis le visage fermé pour les autres.
//   · CHACUN LE SIEN : le sourire monte un peu plus d'un côté, un sourcil un peu plus que l'autre ; toujours les mêmes chez un même joueur.
//
// Tout reste en dessous de ce que ferait un dessin animé : on doit croire le joueur, pas remarquer son visage. Rendu seulement ; son tirage est
// à lui (sa graine) : deux films du même match se ressemblent.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
const lisse = (x) => { const u = borne(x, 0, 1); return u * u * (3 - 2 * u); };
/** 0 avant a, 1 au milieu, 0 après b ; m : la durée des deux pentes (s). */
const fenetre = (t, a, b, m = 0.1) => lisse((t - a) / m) * lisse((b - t) / m);

/** [mâchoire (rad), sourire, lèvres, dedans et dehors des sourcils, paupières du haut et du bas] : VISAGE, visage-bola.js. */
export const EXPRESSIONS = {
  souffle: [0.075, 0.02, 0.2, 0.16, 0.02, 0.06, 0.1],
  attention: [0, 0, 0, -0.42, 0.05, 0.02, 0.24],
  effort: [0.008, 0.1, 0.7, -0.92, -0.25, 0.2, 0.6],
  douleur: [0.05, 0.22, 0.66, 0.25, -0.5, 0.72, 0.7],
  cri: [0.27, 0.56, 0.6, 0.36, 0.45, 0.02, 0.34],
  rage: [0.23, 0.3, 0.86, -0.85, -0.1, 0.1, 0.5],
  sourire: [0.016, 0.74, 0.5, 0.12, 0.15, 0.06, 0.44],
  rire: [0.11, 0.86, 0.55, 0.16, 0.25, 0.3, 0.62],
  tendre: [0, 0.62, 0.2, 0.2, 0.1, 0.62, 0.6],
  salon: [0, 0.5, 0.06, 0.22, 0.28, 0, 0.24],
  grandSourire: [0.02, 0.74, 0.5, 0.24, 0.3, 0.02, 0.4],
  fier: [0, 0.44, 0, -0.12, 0.3, 0.16, 0.36],
  voix: [0.2, 0.06, 0.36, 0.05, 0.25, 0, 0.08],
  pardon: [0.01, -0.12, 0.06, 0.8, 0.3, 0.12, 0.05],
  depit: [0, -0.75, 0, 0.88, -0.2, 0.24, 0.05],
  colere: [0.045, -0.6, 0.34, -0.85, -0.25, 0.14, 0.4],
  ahuri: [0.17, -0.12, 0.1, 0.95, 0.5, -0.08, 0],
  rate: [0.012, 0.16, 0.82, -0.2, -0.5, 0.97, 0.8],
  siffle: [0.03, -0.6, 0, -0.5, 0.1, 0.1, 0.35],
};
const E = EXPRESSIONS;
/** Ceux qui fêtent un but : à quel point ils crient, le reste du temps ils sourient. */
const JOIE = { cOuverts: 0.85, cAvion: 0.8, cDoigt: 0.75, cPoing: 0.9, cOreille: 0.6, cBadge: 0.8, ouverts: 0.7, badge: 0.7, acclame: 0.85, cJoie: 0.8, approche: 0.65, accolade: 0.4, accoladeDos: 0.6, tape: 0.45, bravo: 0.8, poing: 0.85, volte: 0.8, genoux: 0.9,
  ventre: 0.75, roue: 0.75, salto: 0.85, barque: 0.35, assise: 0.35, // (24/12)
  auMilieu: 0.45, aCote: 0.5, photo: 0.35,
  cMontre: 0.8, appelle: 0.8, tendLesBras: 0.6, porte: 0.95, porteur: 0.6, surLeDos: 0.95, dessous: 0.85, // (25/12, à deux)
  montrePied: 0.6 };
/** Ce que coûte un geste, au moment où il porte (0 à 1) ; les autres ne se voient pas sur le visage. */
const EFFORTS = { frappe: 1, acrobatique: 1, finesse: 0.7, exterieur: 0.7, lobFrappe: 0.5, centre: 0.7, lob: 0.45, profondeur: 0.4, passe: 0.25, relance: 0.7, saut: 0.75, tacle: 0.9, tacleDebout: 0.8, contre: 0.9, trebuche: 0.7, releve: 0.35, pivot: 0.3, dribble: 0.35, roulette: 0.35 };
/** Ce qu'il garde de son air à lui quand il joue (1 : comme sur sa carte). */
const CALME = 0.75, enJeu = new Float32Array(7);
const portee = { lacet: 27 * DEG, haut: 15 * DEG, bas: 21 * DEG }; // ce que l'œil tourne au plus

const q1 = new THREE.Quaternion(), v1 = new THREE.Vector3(), d1 = new THREE.Vector3(), mR = new THREE.Matrix4(), vu = { lacet: 0, tangage: 0 };

/** De combien ses yeux doivent tourner pour voir un point du monde, la tête où elle est ; zéro quand il est hors de leur portée. */
function versPoint(perso, cible) {
  const T = perso.rig?.bones?.get('head'); vu.lacet = vu.tangage = 0; if (!T) return vu;
  T.obj.updateWorldMatrix(true, false); const M = T.obj.matrixWorld;
  q1.setFromRotationMatrix(mR.extractRotation(M)).multiply(T.qi ??= T.wq.clone().invert()); // (de la pose de liaison, où il regarde +z, à maintenant)
  d1.copy(cible).sub(v1.setFromMatrixPosition(M)); v1.set(0, 0.106, 0.09).applyQuaternion(q1); d1.sub(v1).applyQuaternion(q1.invert());
  const l = Math.hypot(d1.x, d1.z), k = 1 - lisse((Math.acos(borne(d1.z / Math.max(1e-6, d1.length()), -1, 1)) - 46 * DEG) / (26 * DEG));
  vu.lacet = k * borne(Math.atan2(d1.x, d1.z), -portee.lacet, portee.lacet); vu.tangage = k * borne(Math.atan2(d1.y, l), -portee.bas, portee.haut); return vu;
}
/** Les yeux sur un point du monde, tout de suite : après rendu/regard.js, qui vient de tourner la tête vers lui (l'accueil, un portrait). */
export function yeuxVers(perso, cible) {
  const F = perso.corps?.userData.visage; if (!F) return;
  versPoint(perso, cible); F.v[7] = vu.lacet; F.v[8] = vu.tangage; F.maj();
}
/** Son visage posé d'un coup, sans clignement, celui qu'il a à l'accueil : la photo d'une carte. */
export function poserVisage(perso) { const F = perso.corps?.userData.visage; if (!F) return; F.v.set(F.salon ?? E.salon); F.maj(); }

/** Le visage d'un joueur, en vie ; graine : un nombre à lui. Rien à faire sans tête Bola : maj ne coûte alors rien. */
export function creerExpression(perso, graine = 1, versMonde3 = null) {
  let g = (Math.imul(graine, 69621) >>> 0) % 2147483647 || 1; const de = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const P = new Float32Array(7), V = new Float32Array(7), C = new Float32Array(7), cible = new THREE.Vector3();
  const S = { souffle: de(), effort: 0, cligne: 1 + 3 * de(), b: 0, cri: false, fin: 0, nom: null, t0: 0, sac: 0, dl: 0, dt: 0, l: 0, t: 0, ton: 1, mal: 0, malT: -9, chocT: null, T: 0 };
  let om = 16; // la vivacité des traits, à cette image (rad/s)
  const cote = (k) => (de() < 0.5 ? -k : k) * (0.45 + 0.55 * de()), travers = [cote(0.34), cote(0.3)];
  // à l'accueil et sur sa carte, les uns sourient bouche fermée, les autres à pleines dents
  const dents = de() < 0.45 ? 0.65 + 0.35 * de() : 0.25 * de(), salon = E.salon.map((x, i) => x + (E.grandSourire[i] - x) * dents);
  const mele = (X, k) => { if (k > 0.001) for (let i = 0; i < 7; i++) C[i] += (X[i] - C[i]) * Math.min(1, k); };

  /** Des cris coupés de sourires ; cri : la part du temps qu'il passe à crier. */
  function joie(age, cri) {
    if (S.T >= S.fin) { S.cri = !S.cri && de() < cri * (age < 2.2 ? 1.15 : 0.8); S.fin = S.T + (S.cri ? 0.5 + 0.9 * de() : 0.35 + (1.3 - cri) * de()); S.ton = 0.82 + 0.18 * de(); }
    const rit = age > 1.2 && cri < 0.6;
    mele(S.cri ? E.cri : rit ? E.rire : E.sourire, S.cri ? S.ton : 1);
    if (S.cri) C[0] *= 0.93 + 0.07 * Math.sin(31 * S.T); // (la voix qui porte)
    om = 17;
  }
  /** n syllabes, à partir de d0 ; k : le volume. */
  function voix(age, d0, n, k = 1) {
    const x = (age - d0) / 0.3, i = Math.floor(x); if (x < 0 || i >= n) return;
    const u = x - i, ouvre = Math.max(0, Math.sin(Math.PI * Math.min(1, u / 0.82))) * (i % 2 ? 0.75 : 1);
    mele(E.voix, k * Math.min(1, 0.45 + ouvre)); C[0] = E.voix[0] * k * ouvre + 0.02; om = 30;
  }
  /** Ce que ses bras et sa tête disent déjà (rendu/gestuelle.js, rendu/gardien-corps.js, la fête), son visage le dit aussi. */
  function humeur(nom, age, moral) {
    if (S.nom !== nom || age < S.t0 - 0.2) { S.nom = nom; S.fin = 0; S.cri = false; } S.t0 = age;
    if (JOIE[nom] && moral >= 0) { joie(age, JOIE[nom]); return; }
    switch (nom) {
      case 'embrasse': joie(age, 0.4); if (!S.cri) mele(E.tendre, 0.8); break;
      case 'bras': mele(E.fier, 1); break;
      case 'chut': mele(E.fier, 1); C[1] = age < 2.4 ? 0.12 : 0.5; C[4] = 0.42; break; // (25/12)
      case 'cireur': mele(age < 1.8 ? E.fier : E.rire, 0.9); if (age < 1.8) C[1] = 0.45; break; // (25/12 : il surveille le travail, puis il en rit)
      case 'cire': mele(age < 2.95 ? E.attention : E.rire, age < 2.95 ? 0.7 : 0.9); break;
      case 'oreille': mele(E.fier, 1); C[0] = 0.05; C[2] = 0.35; C[4] = 0.6; break;
      case 'ciel': mele(age < 1.3 ? E.tendre : E.sourire, 1); break;
      case 'check': case 'applaudit': mele(moral < 0 ? E.pardon : E.sourire, moral < 0 ? 0.5 : 0.75); break;
      case 'appel': voix(age, 0.05, 3, 1); break;
      // (23/12, la mi-temps, sim/pause.js) il lui parle, en trois phrases ; l'autre écoute, et répond d'un mot
      case 'coteACote': mele(moral < 0 ? E.attention : E.sourire, moral < 0 ? 0.6 : 0.35); voix(age, 0.3, 5, 0.75); voix(age, 2.05, 2, 0.8); voix(age, 3.1, 4, 0.75); break;
      case 'ecoute': mele(moral < 0 ? E.attention : E.sourire, moral < 0 ? 0.5 : age > 3 ? 0.65 : 0.25); voix(age, 2.85, 1, 0.6); voix(age, 3.7, 2, 0.6); break;
      case 'appelDevant': voix(age, 0.08, 2, 1); break;
      case 'montre': voix(age, 0.1, 2, 0.7); break;
      case 'crie': mele(E.colere, 0.5); voix(age, 0.05, 6, 1.15); break;
      case 'mur': mele(E.attention, 0.8); voix(age, 0.08, 7, 1.15); break; // (24/12, le gardien règle son mur)
      case 'allez': mele(E.attention, 0.7); voix(age, 0.1, 3, 0.95); break;
      case 'arbAvantage': mele(E.attention, 0.6); voix(age, 0.24, 3, 1.05); break; // (23/12, l'arbitre : « avantage ! », « jouez ! »)
      case 'arbRien': mele(E.attention, 0.6); voix(age, 0.12, 2, 0.95); break;
      case 'pardon': mele(E.pardon, 1); break;
      // (24/12 : le cri deux fois ; il montre son cœur, son nom ; il s'endort, puis sourit ; il regarde l'enfant, puis nous)
      case 'rage': if (age < 0.36 || (age > 1.02 && age < 1.36)) mele(E.effort, 0.8); else if (age < 2.2) { mele(E.rage, 1); C[0] *= 1.08 * (0.93 + 0.07 * Math.sin(29 * S.T)); } else mele(E.fier, 1); om = 22; break;
      case 'coeur': mele(age < 0.4 ? E.sourire : E.rire, 0.9); break;
      case 'dodo': mele(E.tendre, 1); if (age > 0.34 && age < 1.75) { C[5] = 1; C[6] = 0.5; C[1] = 0.35; } break;
      case 'epaules': mele(E.fier, 1); C[1] = 0.55; break;
      case 'dos': joie(age, 0.5); break;
      case 'berceau': mele(age < 1.7 ? E.tendre : E.sourire, 1); if (age < 1.7) C[5] = 0.42; break;
      case 'poing': if (age < 1.2) { mele(E.rage, 1); C[0] *= 0.93 + 0.07 * Math.sin(29 * S.T); } else mele(E.fier, 1); om = 20; break;
      case 'cielRate': if (age < 0.55) mele(E.rate, 1); else mele(age < 1.5 ? E.ahuri : E.depit, 0.85); om = 13; break;
      // (25/12) à ça près, il serre les dents ; le visage dans les mains, les yeux fermés ; le pouce au passeur, un demi-sourire
      case 'aCa': mele(age < 0.35 ? E.ahuri : age < 1.5 ? E.rate : E.depit, 0.9); om = 13; break;
      case 'visage': mele(age < 0.3 ? E.ahuri : E.depit, 0.95); if (age > 0.25 && age < 1.45) C[5] = 1; om = 14; break;
      case 'merci': mele(E.sourire, 0.6); break;
      case 'tete': mele(age < 1.5 ? E.ahuri : E.depit, 0.95); om = 12; break;
      case 'hanches': case 'battu': mele(E.depit, 0.9); om = 9; break;
      case 'depit': mele(age < 0.7 ? E.colere : E.depit, 0.95); om = 13; break;
      case 'souffle': case 'front': case 'genouxMains': if (moral < 0) mele(E.depit, 0.7); S.effort = Math.max(S.effort, 0.95); break;
      default:
    }
  }

  /** Le visage de cette image. e : rendu/etat.js ; sol : ses os sont posés, sa tête ne bougera plus. */
  function maj(e, dt) {
    const F = perso.corps.userData.visage; if (!F) return;
    S.T += dt; om = 16; C.fill(0); const air = F.air?.v, biais = F.air?.travers ?? travers; F.travers[0] = biais[0]; F.travers[1] = biais[1]; F.salon = air ?? salon;
    // (24/12) au calme, chacun son air (airDePres, personnage-bola.js) ; tout le reste passe par-dessus
    if (air) { for (let i = 0; i < 7; i++) enJeu[i] = air[i]; enJeu[0] = 0; enJeu[1] = Math.min(0.34, air[1]); enJeu[2] = Math.min(0.05, air[2]); enJeu[3] = Math.min(-0.04, air[3] - 0.22); enJeu[5] = air[5] - 0.13; enJeu[6] = Math.min(0.24, air[6]); mele(enJeu, CALME * (1 - S.effort)); } // (26/12, le jury : « le sourire devient une grimace » de loin) en jeu, la bouche fermée ; les dents, c'est pour les buts et sa carte ; (jury 84 : « paupières lourdes, sourcils tristes ») l'œil ouvert, le sourcil posé
    const s = Math.hypot(e.vx, e.vz), G = e.geste, K = e.corpsG, moral = e.moral ?? 0;
    // le fond : content, abattu, chez lui
    if (e.salon) mele(F.salon, 1); else if (moral > 0) mele(E.sourire, 0.6 * moral); else if (moral < 0) mele(E.depit, -0.8 * moral);
    if (e.balle || e.vient || e.garde > 0.3 || (K && K.alerte > 0.5)) mele(E.attention, air ? 0.6 : 0.75);
    // l'effort de la course monte vite et redescend lentement ; la bouche suit le souffle
    const court = borne((s - 3.4) / 3.6, 0, 1) * 0.75 + 0.5 * (e.las ?? 0);
    const h = humeurDe(e, K);
    S.effort += (court - S.effort) * (1 - Math.exp(-dt / (court > S.effort ? 1.2 : 3.5)));
    // (ce que disent ses bras passe avant : le souffle ne se voit que dessous)
    if (h.nom) humeur(h.nom, h.age, moral);
    if (S.effort > 0.02 && !(h.nom && JOIE[h.nom])) {
      S.souffle += dt * (0.4 + 0.85 * S.effort); const u = 0.5 + 0.5 * Math.sin(2 * Math.PI * S.souffle), k = borne(S.effort * 1.05, 0, 1);
      for (const i of [0, 2, 5, 6]) C[i] = Math.max(C[i], E.souffle[i] * k * (i < 3 ? 0.45 + 0.65 * u : 1));
    }
    // un geste qui coûte : les dents serrées à l'instant où il porte
    let ferme = 0, dur = 0;
    if (G && EFFORTS[G.type]) {
      const n = EFFORTS[G.type], tau = G.impact != null ? (G.impact - G.t) / (G.taux || 1) : 0;
      dur = n * (G.type === 'tacle' ? fenetre(G.t, -0.02, 0.75, 0.12) : G.type === 'releve' || G.type === 'pivot' ? 1 : fenetre(-tau, -0.26, 0.16, 0.12));
      if (e.glisse?.D?.pied === 'tete' || G.surface === 'tete') { dur = Math.max(dur, 0.85 * fenetre(-tau, -0.22, 0.14, 0.1)); ferme = fenetre(-tau, -0.06, 0.09, 0.045); }
      if (G.type === 'contre') ferme = fenetre(-tau, -0.1, 0.2, 0.07); // (24/12 : la balle lui arrive dessus)
    }
    if (K?.D) dur = Math.max(dur, 0.8 * fenetre(K.t, 0.04, 1.1, 0.14));
    if (e.mur?.frappe >= 0) { dur = Math.max(dur, 0.8 * fenetre(e.mur.frappe, 0.16, 0.72, 0.1)); ferme = Math.max(ferme, fenetre(e.mur.frappe, 0.24, 0.62, 0.06)); } // (24/12, le mur : elle part, il ferme les yeux)
    if (e.epaule) dur = Math.max(dur, 0.85); else if (e.bouclier || e.contreDos) dur = Math.max(dur, 0.4);
    if (e.reflexe?.nom === 'tend') dur = Math.max(dur, 0.7 * fenetre(e.reflexe.age, 0, 0.5, 0.12));
    if (dur > 0.01) { mele(E.effort, dur); om = 22; }
    // un coup reçu, une chute, une frappe en plein visage : les yeux se ferment, puis il grimace le temps que ça passe
    if (e.siffle > 0.01) { mele(E.siffle, e.siffle); om = 26; } // (l'arbitre : les lèvres sur le sifflet)
    let mal = 0;
    if (e.choc && e.choc.age < 0.5) mal = borne(1.3 * e.choc.f, 0.3, 1) * (1 - lisse((e.choc.age - 0.1) / 0.4));
    if (e.bousc && e.bousc.age < 0.6) mal = Math.max(mal, borne(e.bousc.f, 0.2, 0.7) * (1 - lisse((e.bousc.age - 0.15) / 0.45)));
    if (e.tape && e.tape.age < 0.6) mal = Math.max(mal, borne(1.2 * e.tape.f, 0.2, 0.9) * (1 - lisse((e.tape.age - 0.12) / 0.45))); // (31/12)
    if (G && G.type === 'chute') mal = Math.max(mal, e.mode === 'releve' ? 0.35 : G.t < 0.12 ? 0.5 : G.t < 0.55 ? 1 : 0.65);
    if (e.reflexe?.nom === 'couvre') { const k = fenetre(e.reflexe.age, 0, 0.45, 0.08); mal = Math.max(mal, k); ferme = Math.max(ferme, k); }
    if (mal > 0.01) { mele(E.douleur, mal); om = 24; }

    // les traits rejoignent ce qu'ils visent, sans à-coup ; une coupe de caméra les pose d'un bloc
    if (e.saut) { P.set(C); V.fill(0); } else {
      const w = om, x = Math.exp(-w * dt);
      for (let i = 0; i < 7; i++) { const d = P[i] - C[i], a = V[i] + w * d; P[i] = C[i] + (d + a * dt) * x; V[i] = (V[i] - w * a * dt) * x; }
    }
    // les yeux : un saut vers une nouvelle cible, puis ils la tiennent, à un degré près (à l'accueil, c'est l'objectif : yeuxVers)
    if (e.regard && versMonde3 && !e.salon) versPoint(perso, versMonde3(e.regard, cible)); else vu.lacet = vu.tangage = 0;
    S.sac -= dt; if (S.sac <= 0) { S.sac = 0.4 + 1.3 * de(); S.dl = (de() - 0.5) * 2.4 * DEG; S.dt = (de() - 0.5) * 1.6 * DEG; }
    const l = vu.lacet + S.dl, t = vu.tangage + S.dt, k = 1 - Math.exp(-dt / 0.022), v = 9 * dt, loin = Math.hypot(l - S.l, t - S.t);
    if (e.saut) { S.l = l; S.t = t; } else { S.l += borne((l - S.l) * k, -v, v); S.t += borne((t - S.t) * k, -v, v); }
    // il cligne : de temps en temps, et souvent quand son regard saute ; pas à l'instant de jouer la balle
    S.cligne -= dt; const joue = e.contact && Math.abs(e.contact.tau) < 0.16;
    if (S.b <= 0 && !joue && !e.saut && (S.cligne <= 0 || (loin > 22 * DEG && S.cligne < 2.2))) { S.b = 1e-6; S.cligne = 1.8 + 3.6 * de(); }
    if (S.b > 0) { S.b += dt; if (S.b > 0.21 || e.saut) S.b = 0; }
    ferme = Math.max(ferme, S.b > 0 ? lisse(S.b / 0.065) * lisse((0.21 - S.b) / 0.125) : 0);

    const f = F.v, bas = borne(-S.t / portee.bas, 0, 1);
    f[0] = Math.max(0, P[0]); f[1] = borne(P[1], -1, 1); f[2] = borne(P[2], 0, 1); f[3] = borne(P[3], -1, 1); f[4] = borne(P[4], -1, 1);
    f[5] = Math.max(borne(P[5] + 0.24 * bas, -0.12, 1), ferme); f[6] = borne(P[6] + 0.25 * ferme, 0, 1); f[7] = S.l; f[8] = S.t; F.maj();
  }
  const hu = { nom: null, age: 0 };
  function humeurDe(e, K) {
    hu.nom = null;
    if (K?.humeur) { hu.nom = K.humeur.nom; hu.age = K.humeur.t; } // (le gardien)
    else if (e.glisse?.D?.fete) { hu.nom = e.glisse.D.fete; hu.age = e.glisse.t; }
    else if (e.humeur) { hu.nom = e.humeur.nom; hu.age = e.humeur.age; }
    return hu;
  }
  return { maj };
}
