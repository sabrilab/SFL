// Deux qui se font des passes dans la rue (22/12/2026, Bola : « le gameplay, il doit être unifié partout »). C'est le moteur des
// matchs (sim/monde.js) avec un corps à chaque bout, tenus tous les deux comme le serait un joueur : la passe du match, au sol ou
// levée, en une touche ou après un contrôle, et tous ses contrôles, de la semelle à la poitrine. Ce fichier ne dit que ce qu'ils
// veulent : rendre la balle, la garder tant que quelqu'un passe entre eux, revenir à leur place, aller la chercher si elle file.
// Chaque changement du gameplay y arrive tout seul.
//
// Pur, sans three : passants.js les fait vivre dans leur rue, passants-vue.js les montre, le banc de la ville
// (tools/bola27/aventure/banc.ts) les joue.
import { avancer as verser, balleInterpolee, creerBoucle } from '../sim/boucle.js';
import { BALLON, TERRAIN, poserTerrain } from '../sim/constantes.js';
import { rouler } from '../sim/gestes.js';
import { creerFlux } from '../sim/hasard.js';
import { intentionVide } from '../sim/ia.js';
import { creerMonde, demarrer } from '../sim/monde.js';
import { reperes } from './duel.js';

/** Eux deux, parmi les dix du moteur : un de chaque équipe, pour que chacun ait ses commandes. */
export const EUX = [4, 9];
const { hypot, min, sqrt, abs, PI } = Math;
/** La vitesse de départ d'une passe au sol qui arrive à v m/s, d mètres plus loin (elle roule : 1,35 m/s²). */
const depart = (v, d) => sqrt(v * v + 2.7 * d);

/**
 * (x, z) : le milieu, dans la ville ; (ux, uz) : du premier vers le second ; ecart : de combien chacun en est loin (m). Rend le
 * monde et sa boucle pour l'image, et le passage du moteur à la ville (rep, duel.js).
 */
export function creerEchange({ x, z, ux, uz, ecart = 3.5, graine = 1 }) {
  const cle = TERRAIN.cle, M = creerMonde({ graine, duree: 1e6, humains: [true, true], aides: [1, 1] }); demarrer(M, { intro: false }); poserTerrain(cle);
  const rep = reperes({ x, z, ux, uz }), h = creerFlux(graine, 'echange'), b = M.balle, eux = EUX.map((i) => M.joueurs[i]), veut = eux.map(() => intentionVide());
  for (const j of M.joueurs) j.absent = !eux.includes(j);
  const place = [{ x: 0, z: ecart }, { x: 0, z: -ecart }], bi = { x: 0, y: 0, z: 0 };
  eux.forEach((j, k) => { j.p.x = place[k].x; j.p.z = place[k].z; j.v.x = j.v.z = 0; j.cap = k ? 0 : PI; j.int.regard = b.p; });
  let qui = -1, coup = null, remise = false, demandee = -9, occupe = false, regards = [null, null], fuites = [null, null];
  const loin = (j) => hypot(b.p.x - j.p.x, b.p.z - j.p.z), chezLui = (k) => hypot(eux[k].p.x - place[k].x, eux[k].p.z - place[k].z) < 0.9;

  /** La balle aux pieds de k. */
  function donner(k) { const j = eux[k]; b.p.x = j.p.x; b.p.y = BALLON.R; b.p.z = j.p.z + (k ? 0.42 : -0.42); b.v.x = b.v.y = b.v.z = 0; rouler(b); b.garde = b.recepteur = b.tir = b.filet = null; b.possesseur = b.dernier = j.i; b.dernierT = M.t; }
  donner(h.u() < 0.5 ? 0 : 1); const B = creerBoucle(M); balleInterpolee(B, bi);
  /** Elle lui arrive : combien de temps il la garde, et comment il la rend. */
  function prevoir() { coup = { t: M.t + h.entre(0.3, 1.5), v: h.entre(3.8, 5.4), lob: h.u() < 0.22 }; }
  const passe = (k, lob, v) => { demandee = M.t; return lob ? { type: 'lob', cible: eux[1 - k].i } : { type: 'passe', commande: 'passe', cible: eux[1 - k].i, v0: depart(v, loin(eux[1 - k])) }; };

  function vouloir() {
    const a = b.possesseur == null ? -1 : EUX.indexOf(b.possesseur); if (a !== qui) { qui = a; if (a >= 0) prevoir(); }
    for (let k = 0; k < 2; k++) {
      const j = eux[k], o = eux[1 - k], it = intentionVide(veut[k]), P = place[k], f = fuites[k], d = loin(j); it.regard = regards[k] ?? b.p;
      if (f && k !== a) { it.dx = f.x; it.dz = f.z; it.allure = 0.6; it.contenir = true; } // le joueur lui arrive dessus : un pas de côté
      else if (k === a) { // il l'a : il regarde à qui la rendre, et la rend quand l'autre est revenu à sa place
        if (occupe) continue; if (!regards[k]) it.regard = o.p;
        if (M.t > coup.t && (chezLui(1 - k) || M.t > coup.t + 2) && !j.demande && !j.g && M.t - demandee > 0.4) it.action = passe(k, coup.lob, coup.v);
      } else if (b.recepteur === j.i) { // elle lui arrive : le moteur l'y mène ; de temps en temps, il la rend en une touche
        it.regard = b.p; if (remise && !occupe && d < 1.3 && b.p.y < 0.3) { remise = false; it.action = passe(k, false, 4.6); }
      } else if (a < 0 && b.recepteur == null && M.t - b.dernierT > 0.5) { // elle file : le plus près va la chercher
        if (d > loin(o)) continue; it.regard = b.p; it.dx = (b.p.x - j.p.x) / d; it.dz = (b.p.z - j.p.z) / d; it.allure = min(0.8, 0.3 + d * 0.2); if (M.t - demandee > 0.9) { demandee = M.t; it.action = { type: 'prendre' }; }
      } else { const dx = P.x - j.p.x, dz = P.z - j.p.z, e = hypot(dx, dz); if (e > 0.3) { it.dx = dx / e; it.dz = dz / e; it.allure = min(0.42, 0.1 + e * 0.2); it.contenir = true; } } // il l'a rendue : il recule à sa place sans la quitter des yeux
    }
    return veut;
  }
  /** Sa passe part : ce que l'autre en fera, et la place où lui reviendra, jamais tout à fait la même. */
  function partie(e) { const k = EUX.indexOf(e.j); if (k < 0) return; remise = b.p.y < 0.3 && b.v.y < 1 && h.u() < 0.24; place[k].x = h.entre(-0.45, 0.45); place[k].z = (k ? -1 : 1) * (ecart + h.entre(-0.3, 0.3)); }

  return {
    M, B, rep, eux, x, z, bi,
    /**
     * Une image. gene : quelqu'un est entre eux ou tout près, ils gardent la balle ; vus : ce que chacun regarde d'autre qu'elle
     * ({ x, z }, dans la ville), ou null ; pas : le côté où chacun s'écarte ({ x, z }, dans la ville), ou null.
     */
    avancer(dt, gene = false, vus = null, pas = null) {
      occupe = gene; for (let k = 0; k < 2; k++) { const v = vus?.[k], f = pas?.[k], q = v && rep.versCage(v.x, v.z), c = f && rep.versCage(x + f.x, z + f.z), l = c && hypot(c.x, c.z); regards[k] = q ? { x: q.x, y: 1.5, z: q.z } : null; fuites[k] = l > 1e-3 ? { x: c.x / l, z: c.z / l } : null; }
      const avant = TERRAIN.cle; M.evts.length = 0; verser(B, dt, vouloir, 1, () => { for (const e of M.evts) if (e.type === 'passe' && !e.vu) { e.vu = true; partie(e); } });
      if (M.phase !== 'jeu' || abs(b.p.x) > 8 || abs(b.p.z) > 12) { M.phase = 'jeu'; M.hors = M.arret = null; donner(loin(eux[0]) < loin(eux[1]) ? 0 : 1); }
      poserTerrain(avant); balleInterpolee(B, bi); // (un un contre un se joue peut-être à côté, sur un autre terrain)
    },
    /** Où est le ballon, dans la ville, à l'instant de l'image. */
    balle(out) { rep.tourner(bi, out); out.x += x; out.z += z; return out; },
    /** On l'a poussé là, dans la ville (le joueur le bouscule, un mur le retient). */
    pousser(k, X, Z) { const q = rep.versCage(X, Z), p = eux[k].p; if (hypot(q.x - p.x, q.z - p.z) > 1e-4) { p.x = q.x; p.z = q.z; } },
    /**
     * La balle, libre, rencontre un corps ou un mur de la ville : elle est ramenée en (X, Z), repart dans le sens (nx, nz), et plus
     * personne ne l'attend. vx, vz : la vitesse de ce qu'elle touche.
     */
    buter(X, Z, nx, nz, vx = 0, vz = 0) {
      const q = rep.versCage(X, Z), n = rep.versCage(x + nx, z + nz), v = rep.versCage(x + vx, z + vz), c = (b.v.x - v.x) * n.x + (b.v.z - v.z) * n.z; b.p.x = bi.x = q.x; b.p.z = bi.z = q.z; if (c >= 0) return;
      b.v.x -= 1.4 * c * n.x; b.v.z -= 1.4 * c * n.z; if (b.p.y < 0.3) rouler(b); b.recepteur = null; b.dernierT = M.t; M.ev('balleChoc', { genre: 'rebond', f: -c, x: b.p.x, y: b.p.y, z: b.p.z });
    },
    get libre() { return b.possesseur == null && b.garde == null; },
  };
}
