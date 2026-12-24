// L'écran « Dribbles », côté terrain (23/12, Bola : « les dribbles […] Sombrero, j'ai jamais vu comment faire ») : ton joueur, à toi, avec
// ton visage et ton maillot, fait sur le terrain de l'accueil le dribble que tu touches, devant un défenseur, en boucle ; une fois sur deux
// au ralenti. La scène elle-même (qui est où, quand il le demande, ce qu'il faut voir) est dans sim/ecole.js : c'est le moteur du match.
//
// Ici : quand elle recommence, le fondu entre deux fois, le ralenti, le pouce que la page fait glisser au même instant (coup), et la
// caméra. Elle est du côté de la télé, à hauteur d'homme, un peu devant lui, et garde le duel dans la part de l'écran que la page laisse
// libre (zone). Le match n'y perd rien : il n'a pas commencé, un monde neuf est posé quand l'écran se ferme (match.js).
//
// Le premier essai qui réussit se cherche sans image, un par image affichée, pendant le fondu : la page ne se fige pas.
import { creerLecon, presentsDe, repetition } from '../sim/ecole.js';
import { demandeDe } from '../entrees/prises.js';

/** Le fondu (s) ; l'allure du ralenti, et jusqu'à combien de temps après la demande ; le pouce : combien de temps il reste poussé après elle. */
const FONDU = 0.17, LENT = 0.36, LENT_T = 1.05, POUCE_T = 0.3;
/**
 * La caméra : l'angle dont elle passe devant lui (rad), sa hauteur, ce qu'elle regarde, la largeur et la hauteur de terrain à voir dans la zone
 * (m), entre quelles distances. suit : sur les deux, un peu plus sur lui, puis presque toute à lui une fois l'autre laissé derrière (2 m) ;
 * travers : elle garde un peu de ses écarts vers elle.
 */
const CAMERA = { angle: 0.36, y: 1.62, vise: 1.08, large: 4.5, haut: 3, loin: [4.6, 11], suit: [0.6, 0.9], travers: 0.8, w: 7 };
const entre = (v) => (v < 0 ? 0 : v > 1 ? 1 : v * v * (3 - 2 * v));
/** Un ressort critique qui tient compte de la vitesse de ce qu'il suit : pas de retard sur une course, pas de sursaut quand il freine. */
function suivre(r, but, dt) {
  if (!r) return { p: but, v: 0, but };
  const vb = dt > 0 ? (but - r.but) / dt : 0, w = CAMERA.w, x = r.p - r.but, k = Math.exp(-w * dt), q = (r.v - vb + w * x) * dt;
  r.p = but + (x + q) * k; r.v = vb + (r.v - vb - w * q) * k; r.but = but;
  return r;
}

/**
 * neuf(graine, presents) : un monde de match démarré, au coup d'envoi ; montrer(M, L) : c'est celui-là qu'on affiche, joué par L.entrees ;
 * dire(vue) : ce que la page doit savoir a changé ({ nom, n, coup, noir }, ou null quand c'est fermé).
 */
export function creerEcole({ neuf, montrer, dire }) {
  const facons = new Map(), vue = { nom: null, n: 0, coup: false, noir: true };
  let E = null;
  const annoncer = (coup, noir) => {
    if (vue.nom === E.nom && vue.n === E.n && vue.coup === coup && vue.noir === noir) return;
    vue.nom = E.nom; vue.n = E.n; vue.coup = coup; vue.noir = noir; dire({ ...vue });
  };
  function lancer() {
    const M = neuf(E.o.graine, presentsDe(E.nom, E.e));
    E.L = creerLecon(M, E.o); E.M = M; E.t = 0; E.c = null;
    montrer(M, E.L); annoncer(false, false);
  }
  return {
    /** ouverte : la page la montre ; prete : la scène est là (avant, c'est encore l'accueil). */
    get ouverte() { return !!E; }, get prete() { return !!E?.L; },
    /** Ce dribble-là, par le joueur de l'équipe e ; zone { x, y, l, h } : la part libre de l'écran (de 0 à 1). */
    montrer(nom, e, zone) {
      const cle = `${nom}${e}`;
      if (E?.cle === cle) { if (zone) E.zone = zone; return; }
      const o = facons.get(cle) ?? null, action = demandeDe(nom, null);
      E = { ...(E ?? { L: null, M: null, c: null, rx: null, rz: null }), cle, nom, e, n: 0, o, zone: zone ?? E?.zone ?? { x: 0, y: 0, l: 1, h: 1 }, attend: E?.L ? FONDU : 0, change: true };
      E.cherche = o ? null : repetition((g) => neuf(g, presentsDe(nom, e)), action, e);
      annoncer(false, true);
    },
    oublier() { if (!E) return; E = null; vue.nom = null; dire(null); },
    /** À chaque image, avant les pas de la simulation. Rend l'allure du temps. */
    image(dt) {
      if (!E) return 1;
      if (E.change) {
        // (l'image est noire : la scène d'avant s'arrête là, la nouvelle se cherche)
        if ((E.attend -= dt) > 0) return 1;
        if (E.cherche) { const r = E.cherche.next(); if (!r.done) return 1; E.o = r.value; facons.set(E.cle, r.value); E.cherche = null; }
        E.change = false; lancer();
        return 1;
      }
      const L = E.L; if (L.fini) { E.n++; lancer(); return 1; }
      const t = L.part == null ? -1 : E.M.t - L.part, lent = E.n % 2 === 1 && L.annonce && t < LENT_T ? LENT : 1;
      annoncer(L.annonce && t < POUCE_T, L.reste < FONDU);
      return lent;
    },
    /** La caméra (repère du jeu) : a, son joueur, b, son défenseur, tels qu'ils sont affichés ; t : la tangente de son demi-angle ; pos, regard : à remplir. */
    cadrer(vus, t, aspect, dt, pos, regard) {
      const C = CAMERA, Z = E.zone, g = E.e ? -1 : 1, a = vus[E.e * 5 + 4].interp, b = vus[(1 - E.e) * 5 + 1].interp;
      const d = Math.min(C.loin[1], Math.max(C.loin[0], C.haut / (2 * t * Z.h), C.large / (2 * t * aspect * Z.l)));
      // (elle glisse avec eux)
      const ecart = g * (a.z - b.z), S = C.suit, fait = E.L.part == null ? 0 : entre((E.M.t - E.L.part - 0.5) / 0.6);
      // (l'autre est derrière lui, ou il est reparti dans l'autre sens : un râteau, un Cruyff)
      const k0 = S[0] + (S[1] - S[0]) * (ecart > 0 ? fait * entre((ecart - 1) / 2) : entre(-ecart / 2));
      if (E.c !== E.L) { E.c = E.L; E.rx = null; E.rz = null; }
      E.rx = suivre(E.rx, C.travers * (k0 * a.x + (1 - k0) * b.x), dt); E.rz = suivre(E.rz, k0 * a.z + (1 - k0) * b.z, dt);
      const ca = Math.cos(C.angle), sa = Math.sin(C.angle) * g;
      // (décalée de côté, et le regard baissé, pour que le duel soit au milieu de la part libre)
      const s = (1 - 2 * (Z.x + Z.l / 2)) * d * t * aspect, bas = (1 - 2 * (Z.y + Z.h / 2)) * d * t;
      pos.set(E.rx.p + d * ca - s * sa, C.y, E.rz.p - d * sa - s * ca);
      regard.set(E.rx.p - s * sa, C.vise - bas, E.rz.p - s * ca);
    },
  };
}
