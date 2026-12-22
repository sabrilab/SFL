// Le corps qui prend la balle (22/12, Sabri : « atteindre un niveau FIFA », « mock-ups de football humaines »). La simulation a décidé
// quel pied, quelle surface, quand, et le trajet du corps (sim/controles.js) ; les pieds se posent sur leur fiche (rendu/figures.js).
// Ici, le bassin, le dos, les bras et la tête, sans clip, écrits autour de l'instant du contact :
//
//   · avant : il s'assoit un peu sur sa jambe d'appui, le bassin passe au-dessus d'elle, la hanche du pied qui va à la balle s'ouvre ;
//   · au contact : il cède. Plus la balle arrive fort, plus le bassin descend ; le buste se couche du côté de l'appui, les bras
//     s'écartent, celui d'en face devant, celui du même côté derrière ;
//   · après : il repart. Les épaules tournent les premières vers la sortie, le bassin suit, le pas vient en dernier ; le buste penche
//     de ce que le corps accélère, freine ou vire (la force se lit sur le trajet écrit), et les bras reprennent la course ;
//   · un adversaire dans le dos : le bras de son côté s'ouvre et le tient à distance.
//
// Repère des fiches : c = +1 si c'est le pied gauche qui prend la balle ; ce qui est écrit « côté S » se retourne tout seul.
import * as THREE from 'three';
import { auPlan } from '../sim/figures.js';
import { creerPose, poseNeuve } from './pose.js';

const DEG = Math.PI / 180, G = 9.81;
const clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** Une bosse : monte de a à b, tient jusqu'à c, redescend jusqu'à d. */
const bosse = (x, a, b, c, d) => lisse((x - a) / (b - a)) * (1 - lisse((x - c) / (d - c)));

/**
 * Par surface, au contact. ouvre : le bassin tourné vers le pied qui la prend (degrés) ; couche : le buste vers l'appui ; penche : le
 * buste sur la balle ; cede : de combien le bassin descend sur une balle forte (m) ; bras : l'ouverture de celui d'en face, puis de
 * celui du même côté ; haut : la hauteur du bassin (m).
 */
const STYLES = {
  interieur: { ouvre: 17, couche: 7, penche: 9, cede: 0.032, bras: [34, 22], haut: -0.035 },
  exterieur: { ouvre: -11, couche: -4, penche: 10, cede: 0.026, bras: [26, 26], haut: -0.042 },
  dessus: { ouvre: -3, couche: 3, penche: 6, cede: 0.016, bras: [20, 16], haut: -0.036 },
  semelle: { ouvre: 5, couche: 5, penche: 6, cede: 0.012, bras: [30, 24], haut: -0.018 },
};

/** Un ressort amorti critique, par sous-pas de 1/120 s. */
function suivre(R, cle, cible, dt, w) {
  let x = R[cle] ?? cible, y = R[cle + 'V'] ?? 0;
  const n = Math.min(30, Math.ceil(dt * 120)), h = n ? dt / n : 0;
  for (let i = 0; i < n; i++) { y += (w * w * (cible - x) - 2 * w * y) * h; x += y * h; }
  R[cle] = x; R[cle + 'V'] = y;
  return x;
}

/** La pose du haut du corps pendant un contrôle : maj(fig, m, dt) comme creerCorpsFigure (rendu/figures.js). */
export function creerCorpsControle(perso) {
  const pose = creerPose(perso);
  if (!pose) return null;
  const P = poseNeuve(), a0 = { x: 0, z: 0, cap: 0 }, a1 = { x: 0, z: 0, cap: 0 }, a2 = { x: 0, z: 0, cap: 0 };
  let R = {};
  return {
    pose, P,
    commencer() { R = {}; },
    maj(fig, m, dt) {
      const D = fig.D, { F, c } = D, S = STYLES[D.type] ?? STYLES.interieur, t = fig.t, x = t - F.T, tient = F.touches[0].tient, D1 = DEG;
      // la force du corps, lue sur son trajet (fenêtre de 0,14 s), vue de lui : devant, et vers sa gauche
      const h = 0.07, tm = Math.max(h, t); auPlan(D.plan, tm - h, a0); auPlan(D.plan, tm, a1); auPlan(D.plan, tm + h, a2);
      const ax = (a2.x - 2 * a1.x + a0.x) / (h * h), az = (a2.z - 2 * a1.z + a0.z) / (h * h), sc = Math.sin(a1.cap), cc = Math.cos(a1.cap);
      const pousse = ax * sc + az * cc, vire = c * (ax * cc - az * sc), vl = Math.hypot(a2.x - a0.x, a2.z - a0.z) / (2 * h), course = clamp(vl / 4, 0, 1);
      // ce qu'il va tourner : les épaules y sont déjà
      auPlan(D.plan, tm + 0.2, a2); const tourne = c * (a2.cap - a1.cap), virage = Math.min(1, Math.abs(tourne) / 1.1);
      const fort = clamp((D.vr ?? 7) / 11, 0.25, 1.25), pris = bosse(x, -0.2, -0.02, tient, tient + 0.2), cede = bosse(x, -0.07, 0.05, tient + 0.03, tient + 0.24);
      const fin = lisse((t - F.duree + 0.14) / 0.2), pas = clamp((m.pg.z - m.pd.z) / 0.55, -1, 1), libre = 1 - 0.75 * pris;

      // le bassin : bas, sur l'appui, ouvert vers la balle ; il descend quand la balle tape
      P.h = suivre(R, 'h', (S.haut - 0.022 * course) - (S.cede * fort) * cede - 0.018 * Math.min(1, Math.abs(pousse) / 9), dt, 26);
      P.x = suivre(R, 'x', -c * 0.035 * pris * (1 - 0.6 * course), dt, 20); P.z = 0;
      P.bl = suivre(R, 'bl', c * S.ouvre * D1 * pris + 0.22 * tourne - 8 * D1 * pas * libre, dt, 26);
      const penche = clamp(21 * D1 + S.penche * D1 * pris + (pousse > 0 ? 0.42 : 0.24) * Math.atan2(pousse, G), 6 * D1, 40 * D1);
      P.bt = suivre(R, 'bt', 12 * D1 + 0.42 * (penche - 21 * D1), dt, 20);
      const couche = 0.42 * Math.atan2(vire, G) - c * S.couche * D1 * pris;
      P.br = suivre(R, 'br', 0.45 * couche, dt, 20);
      // le buste : les épaules partent les premières vers la sortie ; au contact elles restent face au jeu, contre le bassin qui s'ouvre
      P.tl = suivre(R, 'tl', clamp(0.55 * tourne, -30 * D1, 30 * D1) - 0.35 * c * S.ouvre * D1 * pris + 9 * D1 * pas * libre, dt, 21);
      P.tt = suivre(R, 'tt', penche + 3 * D1, dt, 20);
      P.tr = suivre(R, 'tr', couche, dt, 19);
      // la tête : sur la balle, puis levée vers la sortie, avant les épaules
      P.hl = P.tl + suivre(R, 'hl', clamp(m.tete.lacet - P.tl, -70 * D1, 70 * D1), dt, 14);
      P.ht = suivre(R, 'ht', clamp(m.tete.tangage, -10 * D1, 42 * D1), dt, 13); P.hr = 0.3 * P.tr;

      for (let i = 0; i < 2; i++) {
        const B = P.bras[i], sg = i ? -1 : 1, deS = (i === 0) === (c > 0), ouvre = S.bras[deS ? 1 : 0] * (0.6 + 0.4 * fort) * pris;
        const contre = clamp((i ? 1 : -1) * (m.pg.z - m.pd.z) / 0.5, -1, 1) * (30 + 12 * clamp(pousse / 7, 0, 1)) * (1 - 0.6 * pris);
        // (il s'ouvre aussi quand le corps vire ou se couche de l'autre côté)
        const eq = 24 * clamp((-sg * P.tr) / (20 * D1), -0.3, 1) + 14 * virage * (1 - fin);
        let ouvert = 24 + 5 * (1 - course) + ouvre + eq, devant = -13 + contre + (deS ? -16 : 15) * pris, coude = 80 + 0.35 * contre - (deS ? 14 : 26) * pris - 8 * virage;
        // l'adversaire dans le dos ou à l'épaule : ce bras-là le tient
        const garde = D.gene ? D.gene.p * clamp(0.35 + sg * D.gene.lat, 0, 1) * (1 - fin) : 0;
        if (garde > 0) { ouvert += (54 - ouvert) * garde; devant += ((D.gene.av > 0 ? 24 : -26) - devant) * garde; coude += (66 - coude) * garde; }
        B.ouvert = suivre(R, `o${i}`, (ouvert < 45 ? ouvert : 45 + 27 * (1 - Math.exp(-(ouvert - 45) / 27))) * D1, dt, 19);
        B.devant = suivre(R, `d${i}`, devant * D1, dt, 18); B.coude = suivre(R, `c${i}`, coude * D1, dt, 18); B.dedans = 22 * D1;
      }
      pose.poser(P);
      return 0;
    },
  };
}
