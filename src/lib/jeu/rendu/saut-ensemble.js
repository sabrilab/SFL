// Le saut tous ensemble (24/12) : le buteur debout, deux des siens dans ses bras, et le groupe entier se met à sauter. La simulation dit quand
// (sim/fete.js, F.saute) ; tous lisent la même horloge, chacun avec un souffle de retard et sa hauteur : une bande de copains, pas une machine.
//
// Un saut, c'est un temps au sol, les jambes plient, et un vol dont la durée fait la hauteur : 0,33 s en l'air, 13 cm. Les bras sont ceux de
// la fête (rendu/gestuelle.js, rendu/fetes.js) ; ici, le corps monte et descend, les pointes tombent quand il vole.
// (25/12) Au premier saut, chacun ramène ses pieds sous lui : il retombe à sa place. Avant, ils restaient où la course les avait laissés, et
// deux copains serrés l'un contre l'autre avaient les jambes l'une dans l'autre.
//
// (31/12, « beaucoup plus humaines ») Vu de près, ils sautaient comme des piquets : le bassin arrivait au sol à 1,6 m/s et ne pliait plus qu'à 0,6 à
// l'image suivante, les genoux gardaient le même pli du sol jusqu'en haut, puis se tendaient. Un corps qui saute fait le contraire :
//   · au sol, ses jambes l'arrêtent et le renvoient, sans cran : le bassin descend de ce qu'il faut pour cela, sept centimètres ;
//   · il part jambes tendues, sur la pointe des pieds (tend, talon) ;
//   · en l'air, elles se replient DERRIÈRE lui (replie, recule) : la cuisse reste droite, le talon monte. Celui qui serre un copain contre lui n'a pas
//     la place d'avancer le genou ;
//   · il les retend avant de toucher l'herbe, de la pointe d'abord.
//
// Pur : ni three, ni DOM.

const VOL = 0.328, CADENCE = 1.95;
export const ENSEMBLE = {
  f: CADENCE, sol: 1 - VOL * CADENCE,          // sauts par seconde ; la part du temps au sol
  h: (9.81 * VOL * VOL) / 8, n: 4,             // la hauteur (m) ; combien de sauts
  elan: 0.3, premier: 0.7,                     // s : il plie et pousse pour le premier ; et sa part de la hauteur
  tend: 0.06,                                  // au départ et à la réception, ses jambes sont tendues : le bassin plus haut que debout, de tant (m)
  talon: [30, 42, 27, 4],                      // son talon (deg) : à la fin de la poussée, en plein vol, quand il touche l'herbe, au plus bas de son pli
  replie: [0.08, 0.06], recule: [0.18, 0.12],  // en plein vol, de combien ses pieds remontent sous lui et passent derrière (m) : le copain, le buteur
  recoit: 0.42, prend: 0.8,                    // le dernier : il se reçoit en tant de secondes ; la part de sa vitesse que ses jambes ont à prendre
};
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * Où en est son saut. A : { t, depuis le départ commun (s) ; dec, son retard (s) ; k, sa part de la hauteur } ; qui : 0 un copain, 1 le buteur.
 * out : { w, à quel point il saute ; y, son bassin ; pied, la pointe de ses pieds au-dessus de l'herbe ; recule, de combien ils passent derrière (m) ;
 * talon (deg) ; vole, à quel point il vole ; place, à quel point ses pieds sont revenus sous lui }.
 */
export function sauter(A, out, qui = 0) {
  const X = ENSEMBLE, T = 1 / X.f, Ts = X.sol * T, v0 = (4 * X.h * A.k) / VOL, s = A.t - A.dec - X.elan, fin = (X.n - 1) * T + VOL;
  out.w = out.y = out.pied = out.recule = out.talon = out.vole = 0; out.place = lisse(s / VOL);
  if (s <= -X.elan || s >= fin + X.recoit) return out;
  out.w = lisse((s + X.elan) / 0.12) * (1 - lisse((s - fin - 0.5 * X.recoit) / (0.5 * X.recoit)));
  if (s < 0) { // il plie, il pousse
    const u = 1 + s / X.elan; out.y = X.tend * u * u * (3 - 2 * u) + X.premier * v0 * X.elan * u * u * (u - 1); out.talon = X.talon[0] * lisse((u - 0.55) / 0.45);
    return out;
  }
  if (s >= fin) { // le dernier : il se reçoit, et se redresse
    const u = (s - fin) / X.recoit; out.y = X.tend * (1 - u * u * (3 - 2 * u)) - v0 * X.prend * X.recoit * u * (1 - u) * (1 - u); out.talon = X.talon[2] * (1 - lisse(u / 0.35));
    return out;
  }
  const i = Math.floor(s / T), x = s - i * T, fi = i === 0 ? X.premier : 1;
  if (x < VOL) {
    const v = x / VOL, b = Math.sin(Math.PI * v) ** 2 * fi, vol = 4 * X.h * A.k * fi * v * (1 - v);
    out.vole = Math.min(1, 5 * v * (1 - v)); out.y = X.tend + vol; out.pied = vol + X.replie[qui] * b; out.recule = X.recule[qui] * b;
    out.talon = v < 0.5 ? X.talon[0] + (X.talon[1] - X.talon[0]) * lisse(v / 0.35) : X.talon[1] + (X.talon[2] - X.talon[1]) * lisse((v - 0.55) / 0.45);
  } else { // au sol : la vitesse à laquelle il arrive, celle à laquelle il repart
    const u = (x - VOL) / Ts; out.y = X.tend - v0 * Ts * u * (1 - u) * (fi * (1 - u) + u);
    out.talon = X.talon[3] + (X.talon[2] - X.talon[3]) * (1 - lisse(u / 0.42)) + (X.talon[0] - X.talon[3]) * lisse((u - 0.5) / 0.5);
  }
  return out;
}
