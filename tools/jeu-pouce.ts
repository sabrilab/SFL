// Un pouce simulé, varié, qui tient un joueur du jeu Bola 27 par les vrais boutons tactiles (31/12/2026). Presque tous les bancs regardent des matchs entre
// ordinateurs ; le joueur que Bola tient, lui, vire sec, tacle au mauvais moment, reçoit en plein sprint, revient sur ses pas : ses jambes « sautaient »
// huit fois plus souvent que celles des autres, et aucun banc ne le voyait.
//
//   const pouce = creerPouce(M, graine);          M : un monde (sim/monde.js) avec humains: [true, false], aides: [1, 0]
//   … à chaque image (deux pas)                    pouce.image();
//   … et à chaque pas                              avancerPas(boucle, 1, pouce.entrees);
//
// Une décision tous les 0,15 s, comme un vrai pouce : il court, vire, s'arrête, sprinte, dribble (au hasard, ou un geste choisi), passe, lobe, centre, frappe,
// presse, tacle debout ou glissé, change de joueur. Tiré de la graine seule : le même match revient toujours.
import * as Tac0 from '../src/lib/jeu/entrees/tactile.js';
import * as Com0 from '../src/lib/jeu/entrees/commande.js';
import { DRIBBLES } from '../src/lib/jeu/entrees/prises.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any; const Tac: Any = Tac0, Com: Any = Com0, X = Math.hypot;
const versJeu = (sx: number, sy: number) => ({ x: -sy, z: -sx });
export function creerPouce(M: Any, graine = 7, style: { gestes?: number } = {}) {
  const T = Tac.creerTactile(), c = Com.creerCommande(); T.actif = true;
  let sr = 11 + graine * 7919; const alea = () => (sr = (sr * 16807) % 2147483647) / 2147483647;
  const lache: Record<string, number> = {}, noms = (DRIBBLES as Any[]).map((d) => d.nom);
  let decide = 0, attente: number | null = null, ddr = -9, cible: Any = null, jusque = 0, tient = 0, dernier = -1, prise = 0;
  const vers = (dx: number, dz: number, f = 1) => { const l = X(dx, dz) || 1; T.stick.x = (-dz / l) * f; T.stick.y = (dx / l) * f; };
  const appui = (k: number, d: number) => { if (!T.tenus[k]) { Tac.tenir(T, k, true); lache[k] = M.t + d; } };
  const pense = () => {
    const b = M.balle, moi = M.controle[0] != null ? M.joueurs[M.controle[0]] : null;
    for (const k in lache) if (M.t >= lache[k]) { Tac.tenir(T, +k, false); delete lache[k]; }
    if (M.phase !== 'jeu' || !moi) { T.stick.x = T.stick.y = 0; return; }
    if (M.arret) { if (M.arret.e === 0 && M.arret.pret != null && M.t > M.arret.pret + 0.5) { vers(-M.arret.x, -8); appui(M.arret.genre === 'coupFranc' ? 1 : 0, 0.12); } else T.stick.x = T.stick.y = 0; return; }
    if (M.t < decide) return; decide = M.t + 0.15;
    const sprint = (v: boolean) => { if (!lache[7]) T.tenus[7] = v ? 1 : 0; };
    const por = b.possesseur != null ? M.joueurs[b.possesseur] : null, gk = M.joueurs.find((j: Any) => j.e === 1 && j.gardien), bz = Math.sign(gk.p.z) * 15.4, dB = X(moi.p.x - b.p.x, moi.p.z - b.p.z);
    if (attente && (M.t - attente > 1.1 || (por && por.i !== moi.i))) attente = null;
    if (por && por.i === moi.i) {
      if (dernier !== moi.i) { dernier = moi.i; prise = M.t; cible = null; }
      let pres = 99, q: Any = null; for (const o of M.joueurs) if (o.e === 1 && !o.gardien && !o.absent) { const d = X(o.p.x - moi.p.x, o.p.z - moi.p.z); if (d < pres) { pres = d; q = o; } }
      const but = X(moi.p.x, bz - moi.p.z), s = Math.sign(bz);
      if (attente) return;
      if (but < 9 && Math.abs(moi.p.x) < 6) { vers(-moi.p.x * 0.6 + (alea() - 0.5) * 4, bz - moi.p.z); appui(1, 0.08 + alea() * 0.25); attente = M.t; return; }
      if (pres < 2.2 && M.t - ddr > 1.6 && alea() < (style.gestes ?? 0.6)) { ddr = M.t; const r = alea(); if (r < 0.4) Tac.dribbler(T, 0, 0, null); else Tac.dribbler(T, 0, 1, noms[Math.floor(alea() * noms.length)]); if (alea() < 0.3) cible = { a: (alea() - 0.5) * 3, s }; return; }
      if ((pres < 2.4 && alea() < 0.35) || M.t - prise > 3 + alea() * 4) { // une passe : vers un partenaire, à l'œil
        let best: Any = null, bs = -1e9; for (const p of M.joueurs) if (p.e === 0 && !p.gardien && p.i !== moi.i && !p.absent) { let li = 99; for (const o of M.joueurs) if (o.e === 1) li = Math.min(li, X(o.p.x - p.p.x, o.p.z - p.p.z)); const sc = li + (p.p.z - moi.p.z) * s * 0.25 + alea() * 2; if (sc > bs) { bs = sc; best = p; } }
        if (best) { vers(best.p.x - moi.p.x, best.p.z - moi.p.z); const r = alea(); appui(Math.abs(moi.p.x) > 5.5 && but < 13 ? 2 : r < 0.7 ? 0 : r < 0.85 ? 3 : 2, 0.06 + alea() * 0.2); attente = M.t; return; }
      }
      if (!cible || M.t > jusque) { const r = alea(); jusque = M.t + 0.4 + alea() * 1.2; cible = r < 0.12 ? { stop: true } : r < 0.5 ? { a: (alea() - 0.5) * 3.4 } : { a: (alea() - 0.5) * 0.9 }; tient = alea(); if (cible.stop) jusque = M.t + 0.35 + alea() * 0.4; }
      if (cible.stop) { T.stick.x = T.stick.y = 0; sprint(false); return; }
      let dx = -moi.p.x * 0.35, dz = bz - moi.p.z; const l = X(dx, dz) || 1; dx /= l; dz /= l; const C = Math.cos(cible.a), S = Math.sin(cible.a); let ux = dx * C - dz * S, uz = dx * S + dz * C;
      if (Math.abs(moi.p.x) > 7.8 && ux * moi.p.x > 0) ux = -ux * 0.4; if (Math.abs(moi.p.z) > 13.6 && uz * moi.p.z > 0) uz = -uz * 0.4;
      vers(ux, uz, tient < 0.15 ? 0.6 : 1); sprint(tient > 0.55 && pres > 1.6);
      return;
    }
    dernier = -1;
    if (por && por.e === 0) { vers(0.2 * (b.p.x - moi.p.x), bz - moi.p.z); sprint(false); }
    else if (!por) { vers(b.p.x + b.v.x * 0.25 - moi.p.x, b.p.z + b.v.z * 0.25 - moi.p.z); sprint(dB > 3); }
    else {
      vers(por.p.x - moi.p.x, por.p.z - moi.p.z); sprint(dB > 2.5 && alea() < 0.8);
      if (dB < 1.4 && alea() < 0.35) Tac.frapperBoutons(T, [1]); else if (dB < 2.6 && dB > 1.2 && alea() < 0.04) Tac.frapperBoutons(T, [2]);
      const ds = M.joueurs.filter((j: Any) => j.e === 0 && !j.gardien && !j.absent).map((j: Any) => X(j.p.x - b.p.x, j.p.z - b.p.z)).sort((x: number, y: number) => x - y); if (dB > ds[0] + 3) Tac.frapperBoutons(T, [4]);
    }
  };
  /** À appeler une fois par image (deux pas) ; rend la fonction des entrées. */
  return { image() { pense(); Com.lireManette(c, Tac.etatTactile(T, M.t), M.t, M, 0, versJeu); }, entrees: () => [Com.intentionDe(c), null], T, c };
}
