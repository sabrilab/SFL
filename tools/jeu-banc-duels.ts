// Le banc des duels du jeu Bola (22/12, lot 8, Sabri : « atteindre un niveau FIFA », « t'inspirer vraiment de FIFA Volta »), sans
// navigateur ni rendu : la simulation seule, jouée par un humain simple au stick (entrees/commande.js, comme sur un téléphone).
//
//   · la garde : un porteur zigzague devant un défenseur de l'IA ; il reste entre lui et son but, à bonne distance ;
//   · se contourner : deux adversaires face à face ne se poussent pas sur place (13 fois par match avant ce lot) ;
//   · la protection : le stick lâché avec un défenseur sur lui, il met son corps entre l'autre et la balle, la garde, et repart
//     aussitôt que le stick revient ; seul, il ne protège rien ;
//   · dos au but, un adversaire collé derrière lui : un dribble demandé vers le but, il roule la balle autour de lui et le passe ;
//     au stick seul, il part à côté de lui, corps et balle ensemble ;
//   · la passe demandée pendant que la balle arrive, le stick retourné au même moment : elle part quand même ;
//   · l'épaule s'entend.
//
//   npx tsx tools/jeu-banc-duels.ts                 environ 40 s
//   npx tsx tools/jeu-banc-duels.ts --graines=1,2   les graines des matchs joués au stick (1 à 4 par défaut)
import fs from 'node:fs';
import path from 'node:path';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import * as Gst from '../src/lib/jeu/sim/gestes.js';
import * as Cmd from '../src/lib/jeu/entrees/commande.js';
import * as Eli from '../src/lib/jeu/sim/elimine.js';
import * as Son from '../src/lib/jeu/rendu/son.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { creerMonde, demarrer, pas }: Any = Mon;
const { rouler }: Any = Gst;
const { creerCommande, lireManette, intentionDe, BOUTONS }: Any = Cmd;
const { planSons }: Any = Son;
const { battu }: Any = Eli;
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const graines = (process.argv.find((a) => a.startsWith('--graines='))?.slice(10) ?? '1,2,3,4').split(',').map(Number);
Clp.chargerMesures(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/mesures.pak')));
const H = Math.hypot, f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '—');
const enrouler = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const quantile = (t: number[], p: number) => { const s = [...t].sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))] : NaN; };
/** Du stick au terrain, comme la caméra du match (écran : x à droite, y en bas). */
const versJeu = (sx: number, sy: number) => ({ x: -sy, z: -sx });
let echecs = 0;
function verifier(nom: string, ok: boolean, dit: string) { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${dit}`); if (!ok) echecs++; }
const poser = (j: Any, x: number, z: number, cap: number, vx = 0, vz = 0) => { j.p.x = x; j.p.z = z; j.cap = cap; j.v.x = vx; j.v.z = vz; j.mode = 'loco'; j.g = null; };
const balleA = (m: Any, x: number, z: number, vx = 0, vz = 0, pos: number | null = null) => { const b = m.balle; b.p.x = x; b.p.y = 0.11; b.p.z = z; b.v.x = vx; b.v.y = 0; b.v.z = vz; rouler(b); b.possesseur = pos; b.dernier = pos; b.dernierT = m.t; b.garde = null; b.tir = null; b.recepteur = null; };

// ── la garde ──
{
  let n = 0, bien = 0, entre = 0, passes = 0; const ecarts: number[] = [], essais = 24;
  for (let g = 0; g < essais; g++) {
    const m: Any = creerMonde({ graine: 300 + g, humains: [true, false], aides: [1, 0], presents: [0, 4, 5, 6] }); demarrer(m, { intro: false }); m.controleFixe = [4, null];
    const p = m.joueurs[4], o = m.joueurs[6], v = 2 + (g % 3), x0 = ((g % 5) - 2) * 1.5;
    poser(p, x0, 8, Math.PI, 0, -v); poser(o, x0 + ((g % 3) - 1) * 0.8, 3.5, 0); balleA(m, x0, 7.5, 0, -v, 4);
    const but = m.joueurs[5].p; let passe = false;
    for (let i = 0; i < 300 && m.phase === 'jeu' && m.balle.possesseur === 4; i++) {
      // (il avance vers le but, en changeant de côté toutes les 0,6 s)
      const c = Math.floor(i / 72) % 2 ? 1 : -1, dx = 0.75 * c - 0.15 * p.p.x, dz = -1, l = H(dx, dz);
      pas(m, [{ dx: dx / l, dz: dz / l, allure: v / 6.2, sprint: 0, stickHumain: 1 }, null]); m.evts.length = 0;
      if (i < 60) continue;
      const bx = m.balle.p.x, bz = m.balle.p.z, d = H(o.p.x - bx, o.p.z - bz), ux = but.x - bx, uz = -15 - bz, L = H(ux, uz) || 1, av = ((o.p.x - bx) * ux + (o.p.z - bz) * uz) / L;
      n++; ecarts.push(d); if (d > 0.7 && d < 4) bien++; if (av > 0.2) entre++; else passe = true;
    }
    if (passe) passes++;
  }
  verifier('La garde', bien / n >= 0.75 && entre / n >= 0.85, `${essais} porteurs qui zigzaguent vers lui : à bonne distance de la balle ${Math.round((100 * bien) / n)} % du temps (médiane ${f2(quantile(ecarts, 0.5))} m), entre elle et son but ${Math.round((100 * entre) / n)} % ; passé ${passes} fois`);
}

// ── des matchs joués au stick ──
const bloque: Any = { fois: 0, long: 0 }, prot: Any = { essais: 0, oui: 0, garde: 0, loin: 0 }, quand: number[] = [], profil: number[] = [], repart: number[] = [];
for (const g of graines) {
  const m: Any = creerMonde({ graine: g, humains: [true, false], aides: [1, 0], duree: 120 }); demarrer(m, { intro: false });
  const c = creerCommande(), e: Any = { b: new Float64Array(17), ax: new Float64Array(4) }, face = new Map<number, number>();
  // (phase : 0 il joue, 1 il a lâché le stick, 2 il repart)
  let t = 0, ph = 0, t0 = 0, tR = 0, moi = -1, ux = 0, uz = 0, vu = false, tProt = -1, calme = 0, pres = 9;
  while (m.phase !== 'fin' && t < 170) {
    t += 1 / 60;
    const b = m.balle, h = m.controle[0], j = h != null ? m.joueurs[h] : null; let sx = 0, sz = 0; e.b.fill(0);
    if (j && m.phase === 'jeu') {
      const por = b.possesseur != null ? m.joueurs[b.possesseur] : null, zb = Math.sign(m.joueurs.find((x: Any) => x.e === 1 && x.gardien).p.z) * 15;
      let o: Any = null, d = 9; for (const q of m.joueurs) if (q.e === 1 && !q.gardien && q.mode !== 'sol' && !battu(q)) { const D = H(q.p.x - j.p.x, q.p.z - j.p.z); if (D < d) { d = D; o = q; } } // (26/12 : un homme qu'il vient de battre n'est pas une menace, le jeu l'ignore aussi)
      const aLui = por === j && t > calme && j.mode === 'loco' && H(b.p.x - j.p.x, b.p.z - j.p.z) < 0.8 && Math.abs(j.p.x) < 7.5;
      if (ph === 0) {
        if (aLui && d < 1.35) { ph = 1; t0 = t; moi = h; vu = false; tProt = -1; pres = d; prot.essais++; }
        else if (por === j) { sx = -j.p.x * 0.5; sz = zb - j.p.z; if (o && d < 3.5) { sx += (o.p.x - j.p.x) * 2; sz += (o.p.z - j.p.z) * 2; } }
        else if (por && por.e === 0) sz = zb - j.p.z; else { sx = b.p.x + b.v.x * 0.25 - j.p.x; sz = b.p.z + b.v.z * 0.25 - j.p.z; e.b[BOUTONS.RT] = por ? 1 : 0; }
      } else if (ph === 1) {
        const J = m.joueurs[moi]; pres = Math.min(pres, d);
        if (J.int?.protege && tProt < 0) { tProt = t - t0; prot.oui++; quand.push(tProt); }
        if (J.bq && !vu && Math.abs(enrouler(J.cap - J.bq.cap)) < 0.25) { vu = true; profil.push(t - t0); }
        if (h !== moi || (por && por.e === 1) || H(b.p.x - J.p.x, b.p.z - J.p.z) > 2.2) { ph = 0; calme = t + 1.5; }
        // (23/12 : l'adversaire est resté en garde, à plus de 1,1 m : il n'y avait rien à protéger, il lui fait face exprès)
        else if (t - t0 > 1.2) { if (tProt < 0 && pres > 1.1) { prot.essais--; prot.loin++; } else prot.garde++; ph = 2; tR = t; const l = o ? H(J.p.x - o.p.x, J.p.z - o.p.z) || 1 : 1; ux = o ? (J.p.x - o.p.x) / l : 0; uz = o ? (J.p.z - o.p.z) / l : 1; }
      }
      if (ph === 2) {
        const J = m.joueurs[moi]; sx = ux; sz = uz;
        if (J.v.x * ux + J.v.z * uz > 2) { repart.push(t - tR); ph = 0; calme = t + 1.2; } else if ((por && por.e === 1) || h !== moi || t - tR > 1.5) { ph = 0; calme = t + 1.2; }
      }
    } else ph = 0;
    const l = H(sx, sz) || 1; e.ax[0] = -sz / l; e.ax[1] = sx / l; if (!(sx || sz)) e.ax.fill(0);
    lireManette(c, e, t, m, 0, versJeu); const I = intentionDe(c);
    for (let q = 0; q < 2; q++) { pas(m, [q ? { ...I, action: null, changer: null } : I, null]); m.evts.length = 0; }
    if (m.phase !== 'jeu') { face.clear(); continue; }
    // deux adversaires à touche-touche, l'un au moins veut passer, et ils n'avancent pas
    for (let a = 0; a < 5; a++) for (let q = 5; q < 10; q++) {
      const A = m.joueurs[a], B = m.joueurs[q], k = a * 16 + q; if (A.absent || B.absent || A.gardien || B.gardien) continue;
      const nx = B.p.x - A.p.x, nz = B.p.z - A.p.z, d = H(nx, nz) || 1, veut = (x: Any, s: number) => ((x.int?.allure ?? 0) > 0.3 ? (s * (x.int.dx * nx + x.int.dz * nz)) / d : 0);
      if (d < 0.74 && A.mode === 'loco' && B.mode === 'loco' && !A.bq && !B.bq && Math.max(veut(A, 1), veut(B, -1)) > 0.6 && H(A.v.x + B.v.x, A.v.z + B.v.z) / 2 < 1.6) face.set(k, (face.get(k) ?? 0) + 1 / 60);
      else if (face.has(k)) { const du = face.get(k)!; face.delete(k); if (du > 0.15) bloque.fois++; if (du > 0.5) bloque.long++; }
    }
  }
}
const nM = graines.length;
verifier('Se contourner', bloque.fois / nM <= 5 && bloque.long / nM <= 1.5, `${f2(bloque.fois / nM)} fois par match deux adversaires se poussent sur place, ${f2(bloque.long / nM)} plus de 0,5 s (13 fois avant ce lot)`);
// (25/12 : la balle gardée, de 74 à 85 % selon les quatre matchs tirés, 79 % sur seize : le seuil est en dessous de ce hasard-là)
verifier('La protection', prot.essais >= 8 * nM && prot.oui / prot.essais >= 0.8 && quantile(quand, 0.5) <= 0.3 && quantile(profil, 0.5) <= 0.6 && prot.garde / prot.essais >= 0.7 && quantile(repart, 0.5) <= 0.4,
  `stick lâché ${prot.essais} fois avec un défenseur à moins de 1,35 m : il protège ${prot.oui} fois, ${f2(quantile(quand, 0.5))} s après, de profil à ${f2(quantile(profil, 0.5))} s ; balle gardée ${prot.garde} fois (${prot.loin} fois de plus, l'autre est resté à distance) ; stick repris, il court à 2 m/s en ${f2(quantile(repart, 0.5))} s`);
{
  // (le défenseur est joué : il reste où il est)
  let oui = 0; const essais = 16;
  for (let g = 0; g < essais; g++) {
    const m: Any = creerMonde({ graine: 500 + g, humains: [true, true], aides: [1, 0], presents: [0, 4, 5, 6] }); demarrer(m, { intro: false }); m.controleFixe = [4, 6];
    const a = (g * Math.PI) / 8, d = 3.6 + (g % 4), v = [0, 2, 4][g % 3]; poser(m.joueurs[4], 0, 2, Math.PI, 0, -v); poser(m.joueurs[6], Math.sin(a) * d, 2 + Math.cos(a) * d, a + Math.PI); balleA(m, 0, 1.55, 0, -v, 4);
    let vu = false; for (let i = 0; i < 120; i++) { pas(m, [{ dx: 0, dz: 0, allure: 0, sprint: 0 }, { dx: 0, dz: 0, allure: 0, sprint: 0 }]); m.evts.length = 0; vu ||= !!m.joueurs[4].bq; }
    if (vu) oui++;
  }
  verifier('Seul, il ne protège rien', oui === 0, `stick lâché ${essais} fois, l'adversaire à 3,6 m ou plus : ${oui} protection(s)`);
}
{
  // (30/12) dos au but, un adversaire collé derrière lui (0,8 à 1,1 m) : il demande un dribble vers le but, stick poussé un peu avant,
  // comme un pouce. Il lui mettait la balle dans les pieds : gardée 3 fois sur 24 ; le geste qui roule autour de lui (pivot)
  let n = 0, garde = 0, passe = 0, roule = 0;
  for (const e of [0, 1]) for (const [d, th] of [[0.9, 0], [0.9, 0.5], [0.9, -0.5], [1.1, 0.3], [1.1, -0.3], [0.8, 0.2]]) for (const quand of [0.6, 0.9]) {
    const g = e ? -1 : 1, m: Any = creerMonde({ graine: 40 + n, humains: [e === 0, e === 1], duree: 180 }), a = e * 5 + 4, k = (1 - e) * 5 + 1; demarrer(m, { intro: false }); m.controleFixe = e ? [null, a] : [a, null];
    for (const o of m.joueurs) if (o.i !== a && o.i !== k && !o.gardien) poser(o, ((o.i % 5) * 3 - 6) * g, (o.e === e ? -12 : 12) * g, 0);
    const j = m.joueurs[a], o = m.joueurs[k], c0 = e ? Math.PI : 0;
    poser(j, 0, 0, c0); poser(o, Math.sin(Math.PI + th) * d * g, Math.cos(Math.PI + th) * d * g, enrouler(c0 + th)); j.capV = j.cap; o.capV = o.cap;
    balleA(m, 0, 0.45 * g, 0, 0, a); m.phase = 'jeu';
    const t0 = m.t; let demande = false, perdu = false, fait = false; n++;
    while (m.t - t0 < quand + 1.7) {
      const t = m.t - t0, it: Any = { dx: 0, dz: 0, allure: 0, sprint: 0, stickHumain: 1 };
      if (t > quand - 0.12) { it.dz = -g; it.allure = 1; }
      if (!demande && t >= quand) { demande = true; it.action = { type: 'dribble', commande: 'dribble', dx: 0, dz: -g }; }
      pas(m, e ? [null, it] : [it, null]); m.evts.length = 0;
      if (j.g?.type === 'figure' && j.g.donnees.nom === 'pivot') fait = true;
      if (demande && m.balle.dernier != null && m.joueurs[m.balle.dernier].e !== e) perdu = true;
    }
    if (fait) roule++; if (!perdu) garde++; if (!perdu && (o.p.z - j.p.z) * g > 0) passe++;
  }
  verifier('Dos au but, il roule autour de lui', garde / n >= 0.75 && passe / n >= 0.65, `${n} fois un adversaire collé dans son dos, un dribble demandé vers le but : balle gardée ${garde} fois, passé devant lui ${passe} fois ; le pivot choisi ${roule} fois`);
}
{
  // (30/12) la même chose sans rien demander, le stick seul vers lui (ou à 20 ou 45° de lui), arrêté ou au pas : la touche partait dans ses pieds
  // (balle gardée 72 fois sur 100, passé 20 fois ; pile vers lui, une fois sur deux et jamais) ; il part à côté de lui (tournerAutour)
  let n = 0, garde = 0, passe = 0, s = 12345; const u = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 100; i++) {
    const e = i % 2, g = e ? -1 : 1, d = 0.75 + 0.65 * u(), th = (u() - 0.5) * 1.4, quand = 0.35 + 0.7 * u(), dev = [0, 0, 0.35, -0.35, 0.8, -0.8][Math.floor(u() * 6)], va = u() < 0.35 ? 1.6 : 0;
    const m: Any = creerMonde({ graine: 400 + i, humains: [e === 0, e === 1], duree: 180 }), a = e * 5 + 4, k = (1 - e) * 5 + 1; demarrer(m, { intro: false }); m.controleFixe = e ? [null, a] : [a, null];
    for (const o of m.joueurs) if (o.i !== a && o.i !== k && !o.gardien) poser(o, ((o.i % 5) * 3 - 6) * g, (o.e === e ? -12 : 12) * g, 0);
    const j = m.joueurs[a], o = m.joueurs[k], c0 = e ? Math.PI : 0, vx = Math.sin(Math.PI + dev) * g, vz = Math.cos(Math.PI + dev) * g;
    poser(j, 0, 0, c0); poser(o, Math.sin(Math.PI + th) * d * g, Math.cos(Math.PI + th) * d * g, enrouler(c0 + th)); j.capV = j.cap; o.capV = o.cap; j.v.z = o.v.z = va * g;
    balleA(m, 0, 0.45 * g, 0, va * g, a); m.phase = 'jeu';
    const t0 = m.t; let perdu = 0;
    while (m.t - t0 < quand + 1.9 && !perdu) {
      const t = m.t - t0, it: Any = t > quand ? { dx: vx, dz: vz, allure: 1, sprint: 0, stickHumain: 1 } : { dx: 0, dz: va ? g : 0, allure: va ? 0.35 : 0, sprint: 0, stickHumain: 1 };
      pas(m, e ? [null, it] : [it, null]); m.evts.length = 0;
      if (m.balle.dernier != null && m.joueurs[m.balle.dernier].e !== e) perdu = t;
    }
    if (perdu && perdu < quand) continue; // (pris avant qu'il ait bougé)
    n++; if (!perdu) garde++; if (!perdu && (j.p.x - o.p.x) * vx + (j.p.z - o.p.z) * vz > 0.1) passe++;
  }
  verifier('Dos au but, au stick seul : il passe à côté de lui', garde / n >= 0.85 && passe / n >= 0.5, `${n} fois un adversaire collé dans son dos, le stick poussé vers lui : balle gardée ${garde} fois, passé devant lui ${passe} fois`);
}

// ── la passe pendant que la balle arrive, le stick retourné ──
{
  const temps: number[] = []; let jamais = 0, n = 0;
  for (let g = 0; g < 48; g++) {
    const m: Any = creerMonde({ graine: 700 + g, humains: [true, false], aides: [1, 0], presents: [2, 3, 4] }); demarrer(m, { intro: false }); m.controleFixe = [4, null];
    const p = m.joueurs[4], a = ((g % 8) * Math.PI) / 4, v = [0, 2.5, 5][g % 3], vb = 7 + (g % 4);
    poser(p, 0, 0, Math.PI, 0, -v); poser(m.joueurs[3], Math.sin(a + 2.4) * 8, Math.cos(a + 2.4) * 8, 0); poser(m.joueurs[2], Math.sin(a) * 6, Math.cos(a) * 6, 0);
    balleA(m, Math.sin(a) * 4, Math.cos(a) * 4, -Math.sin(a) * vb, -Math.cos(a) * vb - v); m.balle.dernier = 2; m.balle.recepteur = 4;
    const c = creerCommande(), e: Any = { b: new Float64Array(17), ax: new Float64Array(4) }; let tA = -1, part = -1, touche = -1;
    lireManette(c, e, 0, m, 0, versJeu);
    for (let k = 1; k < 150 && part < 0; k++) {
      const t = k / 60, d = H(m.balle.p.x - p.p.x, m.balle.p.z - p.p.z);
      // (il court tout droit ; dès que la balle est au pied, il demande la passe et pousse le stick dans l'autre sens)
      if (touche < 0 && (p.g?.type === 'controle' || m.balle.possesseur === 4) && d < 1.1) { touche = t; tA = t; }
      const dz = touche >= 0 ? 1 : v > 0 ? -1 : 0; e.ax[0] = -dz; e.ax[1] = 0; e.b[BOUTONS.A] = tA >= 0 && t < tA + 0.1 ? 1 : 0;
      lireManette(c, e, t, m, 0, versJeu); const I = intentionDe(c);
      for (let q = 0; q < 2; q++) { pas(m, [q ? { ...I, action: null, changer: null } : I, null]); for (const ev of m.evts) if (ev.type === 'passe' && ev.j === 4 && tA >= 0) part = t - tA; m.evts.length = 0; }
    }
    if (tA < 0) continue;
    n++; if (part < 0) jamais++; else temps.push(part);
  }
  verifier('Passe pendant le contrôle, stick retourné', n >= 30 && jamais <= n * 0.05 && quantile(temps, 0.5) <= 0.55 && quantile(temps, 0.9) <= 0.75, `${n} passes : départ ${f2(quantile(temps, 0.5))} s après l'appui, ${f2(quantile(temps, 0.9))} s au plus tard neuf fois sur dix ; ${jamais} jamais partie(s)`);
}

// ── les sons ──
{
  const m: Any = creerMonde({ graine: 1, humains: [true, false] }), sons = (type: string) => planSons([{ type, a: 4, b: 6, gagnant: 4, perdant: 6 }], m, []).length;
  const a = sons('epauleTouche'), b = sons('epaule');
  verifier("L'épaule s'entend", a > 0 && b > 0, `épaules qui se touchent ${a} son(s), l'un des deux bousculé ${b}`);
}
console.log(echecs ? `\n${echecs} critère(s) manqué(s)` : '\ntout est bon');
process.exitCode = echecs ? 1 : 0;
