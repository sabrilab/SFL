// Le saut tous ensemble (24/12) : le buteur debout, deux des siens dans ses bras, et le groupe entier se met à sauter. La simulation dit quand
// (sim/fete.js, F.saute) ; tous lisent la même horloge, chacun avec un souffle de retard et sa hauteur : une bande de copains, pas une machine.
//
// Un saut, c'est un temps au sol, les jambes plient, et un vol dont la durée fait la hauteur : 0,33 s en l'air, 13 cm. Les bras sont ceux de
// la fête (rendu/gestuelle.js, rendu/fetes.js) ; ici, le corps monte et descend, les pointes tombent quand il vole.
// (25/12) Au premier saut, chacun ramène ses pieds sous lui : il retombe à sa place. Avant, ils restaient où la course les avait laissés, et
// deux copains serrés l'un contre l'autre avaient les jambes l'une dans l'autre.
//
// Pur : ni three, ni DOM.

const VOL = 0.328;
/** f : sauts par seconde ; sol : la part du temps au sol ; h : la hauteur (m) ; plie : ce que le bassin descend au sol (m) ; talon, pointe : de combien le talon se lève au sol, la pointe tombe en l'air (deg) ; n : combien de sauts. */
export const ENSEMBLE = { f: 1.95, sol: 1 - VOL * 1.95, h: (9.81 * VOL * VOL) / 8, plie: 0.085, talon: 9, pointe: 32, n: 4 };
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** Où en est son saut. A : { t, depuis le départ commun (s) ; dec, son retard (s) ; k, sa part de la hauteur }. out : { w, à quel point il saute ; y, sa hauteur (m) ; sous, à quel point ses jambes plient ; vole, à quel point il vole ; place, à quel point ses pieds sont revenus sous lui }. */
export function sauter(A, out) {
  const X = ENSEMBLE, T = 1 / X.f, t = A.t - A.dec;
  out.w = out.y = out.sous = out.vole = 0; out.place = t <= 0 ? 0 : lisse((t / T - X.sol) / (1 - X.sol));
  if (t <= 0 || t >= (X.n + X.sol) * T) return out;
  const x = (t / T) % 1, v = (x - X.sol) / (1 - X.sol), i = Math.floor(t / T);
  out.w = lisse(t / (0.5 * T)) * (1 - lisse((t - (X.n + 0.4 * X.sol) * T) / (0.6 * X.sol * T)));
  if (v > 0 && i < X.n) { out.y = 4 * X.h * A.k * (i === 0 ? 0.7 : 1) * v * (1 - v); out.vole = Math.min(1, 5 * v * (1 - v)); } else out.sous = Math.sin(Math.PI * Math.min(1, x / X.sol));
  return out;
}
