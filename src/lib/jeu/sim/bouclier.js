// La protection de balle (22/12, Bola : « atteindre un niveau FIFA », « t'inspirer vraiment de FIFA Volta dans la dynamique et le
// rig »). Avant, il tournait le dos tout droit à l'adversaire, plié en deux, les avant-bras devant lui, la balle loin devant ; et au
// doigt, aucun bouton ne le faisait. Maintenant, son corps fait écran :
//
//   · de profil, l'épaule et le bras du côté de l'autre, la balle de l'autre côté, sur le pied éloigné ; quand l'autre tourne, il glisse
//     autour d'elle (les pas de garde.js) et reste entre les deux ; sans place pour passer, c'est la balle qu'il ramène de son côté ;
//     il ne change de profil que si l'autre passe vraiment ;
//   · il la fait rouler sous la semelle, un peu devant, un peu derrière (gestes.js protegerParTouches) ;
//   · l'autre bute contre lui (contacts.js dos) ;
//   · celui qu'une main dirige protège tout seul : stick lâché, la balle au pied et quelqu'un sur lui (protegeAuto). Il reste face à
//     un adversaire encore à distance : là, on dribble. Le stick repoussé, il repart aussitôt.
//
// Le duel vu de lui, pour la suite et pour le dessin (rendu/duels.js) : j.bq = { o (l'autre), c (1 : il est à sa gauche, donc la balle
// à son pied droit), cap (le cap voulu), t (depuis quand) }, ou null.
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { CORPS as C } from './constantes.js';
import { atan2, cos, hypot, sin } from './maths.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const enrouler = (a) => { let d = a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/** Les réglages (rad, m, s, m/s). */
export const BOUCLIER = {
  profil: 0.87, change: 0.6,       // de combien il s'ouvre, du dos tourné vers le profil ; il change de côté quand l'autre est passé de tant
  loin: 3,                         // au-delà, personne à écarter
  glisse: 2, zone: 0.06, recule: 0.25, // il glisse à sa place à tant au plus, à tant près ; sans place entre l'autre et la balle, il recule de tant
  balle: 0.4, roule: 0.2, temps: 0.95, // la balle à tant de lui ; la semelle la fait rouler de tant (rad), tous les tant
  // tout seul : le stick au repos depuis tant ; l'autre à moins de tant dans son dos ou sur le côté, de tant s'il lui fait face, et
  // tant de plus pour finir ; il ne court plus, et il a la balle au pied
  auto: { repos: 0.14, dos: 1.7, face: 1.05, sort: 0.45, v: 2.4, balle: 0.85 },
};

/** Le porteur j protège sa balle de l'adversaire o, à d m : de quel côté il se met, et son cap. */
export function pasBouclier(m, j, o, d) {
  const K = BOUCLIER, b = m.balle.p, it = j.int;
  if (!o || d > K.loin) { j.bq = null; return; }
  // de l'autre vers la balle (w = 1), ou vers lui quand la balle est trop près de l'autre pour qu'il passe entre les deux
  const w = clamp((hypot(b.x - o.p.x, b.z - o.p.z) - 0.8) / 0.3, 0, 1);
  const u = atan2(j.p.x + (b.x - j.p.x) * w - o.p.x, j.p.z + (b.z - j.p.z) * w - o.p.z), su = sin(u), cu = cos(u);
  const B = (j._bq ??= { o: -1, c: 1, cap: 0, t: 0 }), e = enrouler(j.cap - u);
  if (!j.bq) { B.c = e >= 0 ? 1 : -1; B.t = m.t; } else if (e * B.c < -K.change) B.c = -B.c;
  B.o = o.i; B.cap = enrouler(u + B.c * K.profil);
  j.bq = B; it.regard = o.p;
  // il glisse à sa place : la balle à K.balle de lui, de l'autre côté
  const ex = (b.x - su * K.balle - j.p.x) * w + su * K.recule * (1 - w), ez = (b.z - cu * K.balle - j.p.z) * w + cu * K.recule * (1 - w), L = hypot(ex, ez);
  it.sprint = 0; it.vaBalle = true;
  if (L > K.zone) { it.dx = ex / L; it.dz = ez / L; it.allure = clamp((5 * (L - 0.5 * K.zone)) / (C.vTrot * C.balleV), 0.05, K.glisse / (C.vTrot * C.balleV)); } else { it.dx = 0; it.dz = 0; it.allure = 0; }
}

/** Celui qu'une main dirige : son corps fait écran sans bouton (o : l'adversaire le plus proche, à d m). */
export function protegeAuto(m, j, o, d) {
  const K = BOUCLIER.auto, b = m.balle, it = j.int;
  if (!((j.veut?.a ?? 0) < 0.1)) { j.bqR = m.t; return; }
  if (m.t - (j.bqR ??= m.t) < K.repos || !o || it.protege || it.action || it.tenir || j.demande || j.file || j.arme != null || j.prepa || j.mode !== 'loco' || j.crochetT > 0) return;
  if (b.p.y > 0.4 || hypot(b.p.x - j.p.x, b.p.z - j.p.z) > K.balle || hypot(j.v.x, j.v.z) > K.v) return;
  const av = ((o.p.x - j.p.x) * sin(j.cap) + (o.p.z - j.p.z) * cos(j.cap)) / (d || 1); // 1 : devant lui
  if (d < K.dos + (K.face - K.dos) * clamp((av + 0.2) / 0.9, 0, 1) + (j.bq ? K.sort : 0)) it.protege = true;
}
