// Le banc des manettes du jeu Bola (bola-app#23), sans navigateur : entrees/commande.js (zone morte, jauges, gestes du
// stick droit, défense) et entrees/manettes.js (marques, ordre standard, table de secours de la DualShock 4) sur la
// vraie simulation (sim/monde.js). Des manettes inventées jouent ; chaque contrôle imprime sa mesure, et le banc sort
// en erreur (code 1) si un critère manque.
//
//   npx tsx tools/jeu-banc-manettes.ts
//
// (bola-app#26, lot 3) Plus : le lecteur du stick droit (motifs relatifs au cap, à 0°, 90° et 180°) ; chaque ligne du
// tableau des touches (entrees/touches.js) jouée à la manette (Xbox et PlayStation partagent l'ordre standard des
// boutons) et au clavier (entrees/clavier.js), avec l'action et l'événement de la simulation attendus ; le second doigt
// du pouce donne les mêmes gestes ; l'enchaînement crochet → roulette → frappe ; aucun geste en défense ; le tableau
// exporté en Markdown (--touches=chemin.md).
//
// (23/12) Le gardien en main : R3, puis ✕ et le stick, L1 (trois lignes du tableau) ; loin du but, R3 ne prend rien.
// (24/12) Les quatre dribbles qu'on s'est choisis (entrees/prises.js) : la même direction donne le même au pouce (Sprint glissé), à
// la manette (R3 tenu, stick droit) et au clavier (U tenu, I J K L) ; et les 23 de l'écran « Dribbles », joués devant un défenseur.
// (24/12) Un toucher plus court qu'une image sur Passe, Profondeur ou Tir : la passe part quand même.
// (31/12) Pris en main pendant que l'ordinateur le faisait reculer, il part en sprint ; deux gestes demandés coup sur coup partent tous les deux.
//
// Couvert : zone morte et gâchettes ; marques et ordre des boutons (Xbox, DualSense, DualShock 4 sans mapping, manette
// inconnue) ; sprint à la gâchette ; passe et frappe à la puissance d'appui ; lobée, profondeur, finesse ; crochet,
// roulette, semelle ; pressing, tacle glissé, tacle debout, changer de joueur (LB et stick droit), renfort, sortie du
// gardien ; deux manettes sur un match entier (0 NaN, fin atteinte, même graine et mêmes manettes = même empreinte) ;
// débranchement et rebranchement en plein match (l'IA reprend au pas suivant) ; l'IA contre l'IA inchangée.
import * as Mon from '../src/lib/jeu/sim/monde.js';
import * as Gst from '../src/lib/jeu/sim/gestes.js';
import * as Cmd from '../src/lib/jeu/entrees/commande.js';
import * as Man from '../src/lib/jeu/entrees/manettes.js';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Gs from '../src/lib/jeu/entrees/geste-stick.js';
import * as Clv from '../src/lib/jeu/entrees/clavier.js';
import * as Tch from '../src/lib/jeu/entrees/touches.js';
import * as Pri from '../src/lib/jeu/entrees/prises.js';
import * as Tac from '../src/lib/jeu/entrees/tactile.js';
import * as Eco from '../src/lib/jeu/sim/ecole.js';
import * as Cad from '../src/lib/jeu/entrees/cadre.js';
import * as Cst from '../src/lib/jeu/sim/constantes.js';
import { MUR } from '../src/lib/jeu/sim/mur.js';
import fs from 'node:fs';
import path from 'node:path';

// les mesures des clips : la simulation refuse de démarrer sans elles (sim/clips.js)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(Clp as any).chargerMesures(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'public/jeu/anims/mesures.pak')));

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { creerMonde, demarrer, pas, empreinte, engagement, changerHumains }: Any = Mon;
const { porteur }: Any = Gst;
const { creerCommande, lireManette, intentionDe, zoneMorte, gachette, BOUTONS: K }: Any = Cmd;
const { marqueDe, normaliser }: Any = Man;

let echecs = 0;
function verifier(nom: string, ok: boolean, detail: string) {
  console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${detail}`);
  if (!ok) echecs++;
}
const versJeu = (sx: number, sy: number) => ({ x: -sy, z: -sx });
const f2 = (x: number) => x.toFixed(2);

/** Une manette au repos. */
const pad = () => ({ b: new Float64Array(17), ax: new Float64Array(4) });

/** Un match à une manette (les Noirs), sans intro ; le banc fait les images de 1/60 s (2 pas). */
function partie(graine = 3, humains = [true, false]) {
  const m: Any = creerMonde({ graine, humains, aides: humains.map((h) => (h ? 0.5 : 0)) });
  demarrer(m, { intro: false });
  const cmds = [creerCommande(), creerCommande()];
  const etats = [pad(), pad()];
  let t = 0;
  const evts: Any[] = [];
  const actions: Any[] = []; // les actions sorties des manettes des Noirs
  const image = (fixer?: (e: Any[], t: number) => void) => {
    fixer?.(etats, t);
    for (const e of [0, 1]) if (m.humains[e]) lireManette(cmds[e], etats[e], t, m, e, versJeu);
    if (cmds[0].attente) actions.push({ ...cmds[0].attente });
    for (let k = 0; k < 2; k++) {
      pas(m, [m.humains[0] ? intentionDe(cmds[0]) : null, m.humains[1] ? intentionDe(cmds[1]) : null]);
      evts.push(...m.evts); m.evts.length = 0;
    }
    t += 1 / 60;
  };
  const images = (n: number, fixer?: (e: Any[], t: number) => void) => { for (let i = 0; i < n; i++) image(fixer); };
  // (une première image au repos : une manette ne déclenche rien à sa première lecture)
  image();
  return { m, cmds, etats, image, images, evts, actions, get t() { return t; } };
}

// ── zone morte, gâchettes ──
{
  const a = zoneMorte(0.12, 0.1).amp, b = zoneMorte(0.3, 0).amp, c = zoneMorte(1, 0).amp, d = zoneMorte(0.7, 0.7).amp;
  verifier('zone morte', a === 0 && b > 0 && b < 0.15 && c === 1 && d === 1, `0,16 → ${f2(a)} ; 0,3 → ${f2(b)} ; 1 → ${f2(c)} ; diagonale pleine → ${f2(d)}`);
  verifier('gâchette', gachette(0.05) === 0 && Math.abs(gachette(0.54) - 0.5) < 1e-9 && gachette(1) === 1, `0,05 → 0 ; 0,54 → ${f2(gachette(0.54))} ; 1 → 1`);
}

// ── marques et ordre des boutons ──
{
  const xb = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';
  const ds = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
  const ds4 = '054c-05c4-Sony Computer Entertainment Wireless Controller';
  const autre = '0079-0006-Generic   USB  Joystick  ';
  verifier('marques', marqueDe(xb) === 'xbox' && marqueDe(ds) === 'playstation' && marqueDe(ds4) === 'playstation' && marqueDe(autre) === 'generique', `${marqueDe(xb)}, ${marqueDe(ds)}, ${marqueDe(ds4)}, ${marqueDe(autre)}`);
  const btn = (n: number, on: number[]) => Array.from({ length: n }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0 }));
  const std = normaliser({ id: ds, mapping: 'standard', buttons: btn(17, [2]), axes: [0.5, 0, 0, 0] }, pad());
  // DualShock 4 sous Firefox Linux : □ est le bouton brut 3, R2 l'axe 5
  const brut = normaliser({ id: ds4, mapping: '', buttons: btn(13, [3]), axes: [0, 0, -1, 0.4, 0, 1, 1, 0] }, pad());
  const rien = normaliser({ id: autre, mapping: '', buttons: btn(12, []), axes: [0, 0] }, pad());
  verifier('ordre standard', std && std.b[2] === 1 && std.ax[0] === 0.5, `□ → b[2] = ${std?.b[2]}`);
  verifier('DualShock 4 sans mapping', !!brut && brut.b[2] === 1 && brut.b[7] === 1 && brut.b[6] === 0 && brut.b[15] === 1 && brut.ax[2] === 0.4, `□ → ${brut?.b[2]}, R2 → ${brut?.b[7]}, croix droite → ${brut?.b[15]}, stick droit x → ${brut?.ax[2]}`);
  verifier('manette inconnue ignorée', rien === null, `normaliser → ${rien}`);
}

// ── sprint à la gâchette (le n° 10 seul, la balle laissée loin derrière lui) ──
{
  const vitesse = (rt: number) => {
    const m: Any = creerMonde({ graine: 3, humains: [true, false], aides: [0.5, 0], presents: [4] });
    demarrer(m, { intro: false });
    m.balle.p.z = 12; m.balle.possesseur = null;
    const c = creerCommande(), e = pad();
    let v = 0;
    // 2,5 s de course, vers le but attaqué (avant le panneau)
    for (let i = 0; i < 150; i++) {
      e.ax[0] = 1; e.b[K.RT] = rt;
      lireManette(c, e, i / 60, m, 0, versJeu);
      for (let k = 0; k < 2; k++) pas(m, [intentionDe(c), null]);
      const j = m.joueurs[4]; v = Math.hypot(j.v.x, j.v.z);
    }
    return v;
  };
  const v0 = vitesse(0), v5 = vitesse(0.54), v1 = vitesse(1);
  verifier('sprint à la gâchette', v5 > v0 + 0.5 && v1 > v5 + 0.5, `stick plein ${f2(v0)} m/s ; RT à moitié ${f2(v5)} m/s ; RT à fond ${f2(v1)} m/s`);
}

/** Appuie sur un bouton pendant n images, puis le relâche. */
function appui(P: Any, bouton: number, n: number, autres?: (e: Any[]) => void) {
  for (let i = 0; i < n + 1; i++) P.image((e: Any[]) => { e[0].b.fill(0); autres?.(e); e[0].b[bouton] = i < n ? 1 : 0; });
}

// ── passes et frappes à la puissance d'appui ──
// (bola-app#32 : l'action part à l'appui, chargée ; la puissance est celle du relâché, lue par la simulation à
// l'impact : on la lit dans l'événement « passe » / « frappe » ; la frappe est sur B / ○, la combinaison lue à l'appui)
{
  const P = partie(5);
  const vus: Any[] = P.actions;
  appui(P, K.A, 12); // 0,2 s
  P.images(90);
  const evP = P.evts.find((e: Any) => e.type === 'passe');
  engagement(P.m, 0); P.m.phase = 'jeu';
  vus.length = 0; P.evts.length = 0;
  appui(P, K.B, 27); // 0,45 s
  P.images(30);
  const evF = P.evts.find((e: Any) => e.type === 'frappe');
  verifier('passe à l\'appui', !!evP && Math.abs(evP.p - 12 / 60 / 0.9) < 0.04, `0,2 s → p = ${f2(evP?.p ?? -1)}, passe jouée : ${!!evP}`);
  verifier('frappe à l\'appui (B / ○)', !!evF && Math.abs(evF.p - 0.5) < 0.04, `0,45 s → p = ${f2(evF?.p ?? -1)}, frappe partie : ${!!evF}`);
  // la commande à l'appui : centre (passe lobée au milieu), profondeur, enroulée, piqué, puissante, extérieur, R2 + ○
  const types: string[] = [];
  for (const [b, mod] of [[K.X, -1], [K.Y, -1], [K.B, K.RB], [K.B, K.LB], [K.A, K.RB], [K.B, K.LT], [K.B, K.RT]] as [number, number][]) {
    engagement(P.m, 0); P.m.phase = 'jeu'; vus.length = 0;
    appui(P, b, 20, (e) => { if (mod >= 0) e[0].b[mod] = 1; });
    types.push(vus[0] ? `${vus[0].commande}:${vus[0].type}` : 'rien');
    P.images(60);
  }
  const attendu = 'centre:lob,profondeur:profondeur,finesse:finesse,pique:lobFrappe,passePuissante:passe,exterieur:exterieur,ras:frappe';
  verifier('commandes à l\'appui (□, △, R1 + ○, L1 + ○, R1 + ✕, L2 + ○, R2 + ○)', types.join(',') === attendu, types.join(', '));
}

// ── stick droit : crochet, roulette ; R3 : un dribble au hasard ; L2 + R3 : semelle ──
{
  const P = partie(9);
  const evt = (t: string) => P.evts.some((e: Any) => e.type === t);
  // (depuis que la balle ne traverse plus les corps, l'attaquant blanc placé devant au coup d'envoi la bloque : on
  // l'écarte, le geste se joue balle au pied, sans adversaire sur la route ; bola-app#32, lot B : aussi pour le crochet,
  // le presseur blanc attend maintenant à 3,6 m devant le porteur et lui reprend la balle du pied quand il lui fonce
  // dessus de face — la récupération au pied du point 15 —, avant le coup de stick)
  const ecarter = () => { const o = P.m.joueurs[9]; o.p.x = 7; o.p.z = 6; };
  ecarter();
  P.images(40, (e) => { e[0].ax[0] = 1; });
  // coup sec vers le haut de l'écran
  for (let i = 0; i < 10; i++) P.image((e) => { e[0].ax[0] = 1; e[0].ax[3] = i < 5 ? -1 : 0; });
  P.images(40, (e) => { e[0].ax[0] = 1; });
  const crochet = evt('crochet');
  engagement(P.m, 0); P.m.phase = 'jeu'; ecarter();
  P.images(40, (e) => { e[0].ax[0] = 1; });
  // demi-cercle : de derrière lui (la gauche), par le bas de l'écran, vers l'avant (22/12 : par devant, c'est l'élastico)
  for (let i = 0; i <= 16; i++) { const a = -Math.PI + (Math.PI * i) / 16; P.image((e) => { e[0].ax[0] = 1; e[0].ax[2] = Math.cos(a); e[0].ax[3] = -Math.sin(a); }); }
  // (22/12 : le geste part quand le ballon est au pied, 0,4 s au plus après le stick)
  P.images(26, (e) => { e[0].ax[0] = 1; e[0].ax[2] = 0; e[0].ax[3] = 0; });
  const roulette = evt('roulette');
  P.images(98);
  engagement(P.m, 0); P.m.phase = 'jeu'; ecarter();
  P.images(60, (e) => { e[0].ax[0] = 1; });
  // (22/12 : la balle meurt quand la semelle y est ; en pleine course il la rattrape d'abord, 0,6 s au plus : pasSemelle)
  for (let i = 0; i < 40; i++) P.image((e) => { e[0].ax[0] = 1; e[0].b[K.LT] = i < 6 ? 1 : 0; e[0].b[K.R3] = i < 2 ? 1 : 0; });
  P.image((e) => { e[0].b[K.LT] = 0; });
  const semelle = evt('semelle');
  // (22/12) R3 seul : un dribble tiré au hasard ; six à la suite, on veut au moins trois gestes différents
  const noms: string[] = [];
  for (let k = 0; k < 6; k++) {
    engagement(P.m, 0); P.m.phase = 'jeu'; ecarter(); P.evts.length = 0;
    P.images(50, (e) => { e[0].ax[0] = 1; });
    for (let i = 0; i < 40; i++) P.image((e) => { e[0].ax[0] = 1; e[0].b[K.R3] = i < 2 ? 1 : 0; });
    noms.push(P.evts.find((e: Any) => e.type === 'dribble')?.nom ?? 'rien');
  }
  verifier('gestes du stick droit', crochet && roulette && semelle, `crochet ${crochet}, roulette ${roulette}, semelle ${semelle}`);
  verifier('R3 : un dribble au hasard', !noms.includes('rien') && new Set(noms).size >= 3, noms.join(', '));
}

// ── défense ──
{
  const P = partie(11);
  engagement(P.m, 1); P.m.phase = 'jeu';
  const ev = (t: string) => P.evts.filter((e: Any) => e.type === t).length;
  const c0 = P.m.controle[0];
  P.images(2, (e) => { e[0].b.fill(0); e[0].b[K.LB] = 1; });
  const c1 = P.m.controle[0];
  P.images(2, (e) => { e[0].b.fill(0); });
  // stick droit vers le bas de l'écran (repère du jeu : +x)
  P.images(3, (e) => { e[0].ax[3] = 1; });
  P.images(3, (e) => { e[0].ax[3] = 0; });
  const c2 = P.m.controle[0];
  verifier('changer de joueur', c1 !== c0 && ev('changer') >= 2, `LB : ${c0} → ${c1} ; stick droit : → ${c2} ; ${ev('changer')} changements`);
  // pressing : le joueur va au porteur
  const j = () => P.m.joueurs[P.m.controle[0]];
  const p = porteur(P.m);
  const d0 = p ? Math.hypot(p.p.x - j().p.x, p.p.z - j().p.z) : 0;
  // (bola-app#32, lot B : le porteur de l'IA choisit vite, et à l'engagement il joue souvent la passe de sécurité au fixo ;
  // on mesure ici la course du presseur vers le porteur, pas le choix du porteur : sa décision est retenue pendant l'essai)
  P.images(40, (e) => { e[0].b.fill(0); e[0].b[K.A] = 1; e[0].b[K.RB] = 1; e[0].b[K.Y] = 1; const pp = porteur(P.m); if (pp) pp.decision = 9; });
  const renfort = P.m.renfort[0], sortie = P.m.sortie[0];
  const q = porteur(P.m) ?? P.m.balle;
  const d1 = Math.hypot((q.p?.x ?? q.p.x) - j().p.x, (q.p?.z ?? q.p.z) - j().p.z);
  verifier('pressing, renfort, sortie', d1 < d0 && renfort && sortie, `distance au porteur ${f2(d0)} → ${f2(d1)} m ; renfort ${renfort} ; sortie ${sortie}`);
  P.images(2, (e) => { e[0].b.fill(0); });
  // (bola-app#32 : l'IA joue plus vite, la balle a souvent changé de pied pendant le pressing ; on remet les Blancs au
  // coup d'envoi, le joueur tenu à 1,6 m du porteur, pour essayer le tacle en défense)
  engagement(P.m, 1); P.m.phase = 'jeu';
  { const pb = porteur(P.m), jj = j(); if (pb) { jj.p.x = pb.p.x; jj.p.z = pb.p.z - 1.6; jj.cap = 0; jj.v.x = 0; jj.v.z = 0; } }
  const avant = j();
  // (bola-app#26, lot 3 : la disposition du genre, X / □ tacle glissé, B / ○ tacle debout)
  P.images(2, (e) => { e[0].b[K.X] = 1; });
  const glisse = avant.g?.type === 'tacle' || P.evts.some((e: Any) => e.type === 'tacleBalle' || e.type === 'tacleJambes');
  verifier('tacle glissé (X)', glisse, `geste ${avant.g?.type ?? 'aucun'} ; porteur ${porteur(P.m)?.i ?? '-'} (${porteur(P.m)?.e ?? '-'}), joueur ${avant.i}, mode ${avant.mode}, attaque ${(Cmd as Any).enAttaque(P.m, 0)}, dernière ${JSON.stringify(P.cmds[0].dernier)}`);
}

// ── deux manettes, un match entier, reproductible ──
function deuxManettes(graine: number) {
  const P = partie(graine, [true, true]);
  // deux joueurs inventés, à graine : ils courent vers le but adverse, sprintent, passent, frappent, taclent
  let s = graine * 2654435761 >>> 0;
  const u = () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return s / 4294967296; };
  const tenus = [[0, 0], [0, 0]];
  let nan = 0, images = 0;
  while (P.m.phase !== 'fin' && images < 60 * 200) {
    P.image((e) => {
      for (const k of [0, 1]) {
        const E = e[k];
        const sens = k === 0 ? 1 : -1;
        E.ax[0] = sens * (0.6 + 0.4 * u()); E.ax[1] = (u() - 0.5) * 1.2;
        E.b[K.RT] = u() < 0.5 ? 1 : 0;
        const [bt, n] = tenus[k];
        if (n > 0) { E.b[bt] = 1; tenus[k][1]--; } else { E.b.fill(0, 0, 6); if (u() < 0.03) tenus[k] = [[K.A, K.X, K.B, K.Y, K.LB][Math.floor(u() * 5)], 3 + Math.floor(u() * 40)]; }
      }
    });
    images++;
    for (const j of P.m.joueurs) if (!Number.isFinite(j.p.x + j.p.z + j.v.x + j.v.z)) nan++;
    if (!Number.isFinite(P.m.balle.p.x + P.m.balle.p.y + P.m.balle.p.z)) nan++;
  }
  return { m: P.m, nan, evts: P.evts };
}
{
  const a = deuxManettes(21), b = deuxManettes(21);
  const st = a.m.stats;
  verifier('deux manettes, match entier', a.m.phase === 'fin' && a.nan === 0, `fin ${a.m.phase === 'fin'}, NaN ${a.nan}, score ${a.m.score.join('-')}, ${st.passes} passes, ${st.tirs} frappes, ${st.tacles} tacles`);
  verifier('mêmes manettes, même match', empreinte(a.m) === empreinte(b.m), `${empreinte(a.m)} = ${empreinte(b.m)}`);
}

// ── débranchée en plein match, puis rebranchée ──
{
  const P = partie(13, [true, true]);
  P.images(600, (e) => { e[0].ax[0] = 1; e[1].ax[0] = -1; });
  // (29/12) le débranchement se juge en plein jeu. Avec les corps du jour, cette graine et les deux sticks de côté donnent un but à 7,5 s :
  // l'image 600 tombait en pleine fête, où l'aide d'un joueur ne se remet à zéro qu'à la reprise. On attend la reprise (dix secondes au plus)
  for (let k = 0; k < 600 && (P.m.phase !== 'jeu' || P.m.arret || P.m.hors); k++) P.image((e) => { e[0].ax[0] = 1; e[1].ax[0] = -1; });
  const c1 = P.m.controle[1];
  changerHumains(P.m, [true, false], [0.5, 0]);
  P.image();
  const j1 = P.m.joueurs[c1];
  const reprise = P.m.controle[1] === null && j1.aide === 0;
  P.images(600, (e) => { e[0].ax[0] = 1; });
  changerHumains(P.m, [false, false], [0, 0]);
  P.images(600);
  changerHumains(P.m, [true, true], [0.5, 0.5]);
  P.images(600, (e) => { e[0].ax[0] = 1; e[1].ax[0] = -1; });
  let nan = 0;
  for (const j of P.m.joueurs) if (!Number.isFinite(j.p.x + j.v.x + j.p.z + j.v.z)) nan++;
  verifier('débranchement à chaud', reprise && nan === 0 && P.m.controle[1] != null, `l'IA reprend les Blancs au pas suivant : ${reprise} ; rebranchée : joueur ${P.m.controle[1]} ; NaN ${nan}`);
}

// ── (24/12) derrière le tireur, la gauche et la droite de l'écran sont les deux poteaux (entrees/cadre.js) ──
{
  const { versTerrain, versEcran, garderSens, SENS }: Any = Cad, { BUT_DL, butDe, sens }: Any = Cst;
  // en tribune, rien n'a changé ; et l'écran et le terrain se répondent, où que regarde la caméra
  let ecart = 0;
  for (let k = 0; k < 24; k++) for (const [sx, sy] of [[1, 0], [0, 1], [-0.6, 0.8], [0.3, -0.2]]) {
    const f = { x: Math.sin(k * 0.26), z: Math.cos(k * 0.26) }, v = versTerrain(f, sx, sy), e = versEcran(f, v.x, v.z), d = versTerrain({ x: -1, z: 0 }, sx, sy), a = versJeu(sx, sy);
    ecart = Math.max(ecart, Math.hypot(e.sx - sx, e.sy - sy), Math.hypot(d.x - a.x, d.z - a.z));
  }
  // un coup franc par équipe et par côté, le stick tenu depuis avant le sifflet : il ne compte pas. Puis il pousse la visée : à droite, elle va jusqu'au
  // poteau de droite de l'écran ; lâché, elle y reste ; trois images à gauche, comme une touche du clavier, elle bouge de quelques centimètres ; à fond à gauche, l'autre poteau
  let bons = 0, cas = 0; const dit: string[] = [];
  for (const e of [0, 1]) for (const bx of [-3.2, 0, 3.2]) {
    const m: Any = creerMonde({ graine: 5 + cas, humains: [e === 0, e === 1], aides: [0.5, 0.5] }); demarrer(m, { intro: false });
    const cmd = creerCommande(), P = pad(), zb = butDe(1 - e), z = zb - (cas % 2 ? 11 : 8) * sens(e), b = m.balle, autre = m.joueurs.find((q: Any) => q.e !== e && !q.gardien); cas++;
    b.possesseur = b.dernier = autre.i; m.avantage = { e, x: bx, z, t0: m.t - 9, victime: m.joueurs.find((q: Any) => q.e === e && !q.gardien).i, fautif: null };
    const L = Math.hypot(bx, zb - z), f = { x: -bx / L, z: (zb - z) / L }, droite = Math.sign(versTerrain(f, 1, 0).x), bord = BUT_DL - 0.35, vue: number[] = []; let t = 0, pret = -1, tot = NaN;
    for (let i = 0; i < 1500 && vue.length < 4; i++) {
      const A = m.arret; if (A?.pret != null && pret < 0) pret = i;
      if (A && m.mur && Number.isNaN(tot) && A.age > 0.9) tot = Math.abs(A.visee - (m.mur.D < MUR.pres ? -1 : 1) * m.mur.cote * bord); // (tenu pendant qu'on courait : la visée n'a pas bougé ; de près, elle commence du côté ouvert)
      const n = pret < 0 ? -1 : i - pret; P.ax[0] = !A || A.age < 1 ? -droite * Math.sign(m.mur?.cote ?? 1) : n < 10 ? 0 : n < 80 ? 1 : n < 100 ? 0 : n < 103 ? -1 : n < 120 ? 0 : n < 200 ? -1 : 0;
      if (n === 78 || n === 98 || n === 118 || n === 198) vue.push(A?.visee ?? NaN);
      lireManette(cmd, P, t, m, e, (sx: number, sy: number) => versTerrain(f, sx, sy)); for (let k = 0; k < 2; k++) { pas(m, [e === 0 ? intentionDe(cmd) : null, e === 1 ? intentionDe(cmd) : null]); m.evts.length = 0; } t += 1 / 60;
    }
    const [plein, lache, touche, gauche] = vue.map((x) => (x * droite) / bord), bouge = (lache - touche) * bord;
    if (m.arret?.genre === 'coupFranc' && tot < 1e-9 && plein > 0.99 && Math.abs(lache - plein) < 0.03 && bouge > 0.01 && bouge < 0.2 && gauche < -0.99) bons++; else dit.push(`${e ? 'Blancs' : 'Noirs'} x ${bx} : avant ${f2(tot)}, ${vue.map(f2).join(' ')}`);
  }
  // la coupe vers la tribune : le stick tenu garde le sens qu'il avait ; tourné, lâché ou passé 1,6 s, il reprend celui de l'image
  const but = { x: 0, z: -1 }, tribune = { x: -1, z: 0 }, S: Any = {}, garde = (tt: number, sx: number, sy: number, tient = true) => garderSens(S, tt < 1 ? but : tribune, tient, sx, sy, tt) === but;
  let tenu = true; for (let tt = 0; tt < 1 + SENS.max - 0.05; tt += 1 / 60) tenu = garde(tt, 0, 1) && tenu; const fini = !garde(1 + SENS.max + 0.1, 0, 1);
  const T: Any = {}; garderSens(T, but, true, 0, 1, 0); const tourne = garderSens(T, tribune, true, 1, 0, 1 / 60) === tribune;
  const V: Any = {}; garderSens(V, but, true, 0, 1, 0); const lache = garderSens(V, tribune, true, 0, 1, 0.5) === tribune;
  verifier('Derrière le tireur, le stick vise les poteaux', ecart < 1e-9 && bons === cas && tenu && fini && tourne && lache, `en tribune, comme avant (écart ${ecart.toExponential(0)}) ; ${bons} coups francs sur ${cas} : à droite, lâché, un petit coup, à gauche${dit.length ? ` ; ${dit.join(' | ')}` : ''} ; après la coupe, tenu ${tenu}, ${f2(SENS.max)} s au plus ${fini}, tourné ${tourne}, lâché ${lache}`);
}

// ── l'IA contre l'IA : la même empreinte qu'avant les manettes ──
{
  const m: Any = creerMonde({ graine: 7, duree: 150, humains: [false, false], aides: [0, 0] });
  demarrer(m, { intro: false });
  for (let i = 0; i < 18000; i++) { pas(m); m.evts.length = 0; }
  // (la référence de tools/jeu-banc.ts --graine=7 ; re-bénie par bola-app#26, lot 1 : vrai tacle glissé, chutes et
  // relevés, contrôles anticipés, plongeons bas, IA qui glisse moins souvent — d3f4e37b avant ; re-bénie par le lot 2 :
  // duels (tirage, poussée de dos, tacle contré), fautes et avantage, effet au pied, contrôle raté, centres et reprises,
  // appels, une-deux, pressing coordonné, gardien sur l'angle — 7c88787c avant ; les manettes ne la changent pas)
  // (bola-app#32, lot A : la physique des corps plus vive, la balle aimantée, les passes dosées, les frappes à l'appui et la
  // prise automatique changent le match de l'IA ; 98ccc5d7 aux correctifs #26, 7919334a avant)
  // (bola-app#32, lot A2 : le geste de chaque commande — son clip, son élan, son rythme, 0,17 à 0,3 s pour l'IA au lieu de
  // 0,22 s partout —, le gardien qui plonge même tard et sort dans les pieds, les trois issues du tacle glissé et sa
  // portée selon la course, le tacle debout sans tirage au sort changent le match de l'IA ; 7fcad362 au lot A)
  // (bola-app#32, lot B : l'IA du foot à 5 — postes du losange qui tournent, bloc de zone selon le plan, presseur qui
  // attend hors de sa zone, porteur qui choisit sur des critères, tacles à bon escient, tireur du coup franc qui le
  // joue de son point, rond de 7 m autour de la balle, plans plus marqués — change le match de l'IA ; 59097628 au lot A2)
  // (bola-app#32, lot C, point 8 « le ballon reste accroché de manière réaliste » : la balle marquée est retenue par la
  // poche du filet au lieu de rebondir sur un plan dur, ce qui change la fin de chaque but, donc l'empreinte d'un match
  // qui en a ; b385be9a au lot B ; la même que celle du banc physique, jeu-banc « Ralenti »)
  // (correctifs #32 du 19/11 : la frappe en course qui n'est plus effleurée, la prise aimantée à la portée du pied pour
  // l'IA, la balle aimantée qui ne rebondit plus sur les corps, le gardien qui plonge de près, le receveur au sol oublié,
  // les chutes plus courtes, les alas qui tiennent la largeur et le bloc bas plus bas changent le match de l'IA ; f0095cf5
  // au lot C ; la même que celle du banc physique, npx tsx tools/jeu-banc.ts --graine=7)
  // (14/12 : l'élan de Bola 27 réuni avec la passe #32 ; 72b56bf5 à la passe #32 seule, bac69fd2 à l'élan seul)
  // (22/12 : la balle jouée par de vraies touches, sim/foulee.js, cb74d363 ; avant, 0d8f5b60)
  const REF = 'a44d5bd4'; // (31/12, lot 57 : près d'une ligne, un geste rentre dans le terrain, dribbles.js rentrer ; ed190ebc, 30/12, lot 52 : l'ordinateur serré de près tire du bout du pied, ia.js frapperIA ; 3a570897, lot 51 : marqué de près, il part d'un coup dans l'espace, appels.js seDemarquer) (30/12, lot 50 : la balle amortie cède vers le corps, et le pied d'appui comme le contrôle pied levé en tiennent compte ; l'ordinateur tente plus de gestes ; b575ea22, lot 49 : ceux qui courent sans la balle vont droit, deux gestes de plus ; 175a0cf8, lot 48 : une frappe demandée sur une balle trop haute ne part plus vers la dernière frappe d'un autre ; 443d2e36, lot 46 : dos au but, il roule autour de celui qui est collé derrière lui ; lot 45 : trois gestes de plus, les coéquipiers qui s'évitent plus tôt et laissent la place à leur gardien ; e65bf7ae avant) (30/12, lot 44 : les gestes de petit espace, le poursuivant qui passe tout droit, l'ordinateur serré qui s'échappe ; 6f246f48 avant) (29/12, lot 43 : sans la balle on trottine, départs, freinages et virages à la force d'un homme, le temps de course que l'ordinateur leur connaît, le défenseur qui cède du terrain d'avance, les copains de la fête, 3c54b92d avant ; 26/12, lot 39 : sans la balle, plus calme et face au jeu, des pas de marcheur, fe93f942 avant ; lot 38 : l'ordinateur voit venir celui qui le presse, et joue avant, 3cebe793 avant ; lot 37 : une intention vide efface aussi l'allure et le cap de l'instant d'avant, 420c2fa7 avant ; lot 35 : au but, à la mi-temps et au coup de sifflet, chacun finit sa course ; devant son but, il ne la met plus dans son filet, b266ef6a avant ; lot 34 : à la touche et à la sortie de but aussi, chacun est à sa place dès la coupe, et la balle ne saute plus, c42e19e8 avant ; 25/12, lot 33 : à la coupe d'un corner ou d'un coup franc, les gardiens aussi sont dans leur but, 8ed03be7 avant ; 25/12, lot 32 : le corner, où chacun est à sa place dès la coupe, et le centre que l'on dispute, 290fb659 avant ; 25/12, lot 31 : la sortie des tacles, les joueurs qui se contournent du bon côté, le gardien qui laisse la balle aux siens, 132c370d avant ; 25/12 : les joueurs sans ballon gardent leur course, sim/ia.js, tactique.js, phases.js, ba39c441 avant ; 24/12, 23 h : les ailiers près de la ligne, placePoste, e913a184 avant ; 24/12 au soir, tard : le gardien seul face à un tireur, barrer, reculer, gener, 918ec048 avant ; 24/12, la nuit de Noël : l'enroulée plus vive et le vrai piqué, sim/tir-choix.js, e23163ac avant ; 24/12 dans la nuit : le gardien de côté, surAngle, et son mur qu'il règle, 74b7c33e avant ; 24/12 au soir : le mur et le marquage sur balle arrêtée, sim/mur.js, les frappes enroulées qui arrivent où elles visent, sim/gestes.js, lancer, et le gardien qui relit une balle déviée, sim/gardien.js, deviee, c709cd46 avant ; 24/12 dans l'après-midi : les défenseurs sous un centre, sim/centres.js, et devant une frappe, sim/contre.js, 860362fc avant ; 24/12 à midi : dix-huit fêtes de but, les copains qui courent tout de suite vers le buteur, sim/fete.js, et les ailiers qui gardent leur couloir, sim/ia.js, appel, bde656f8 avant ; 24/12 au matin : petit pont, lignes, balle suivie, bon pied, allures qui retombent, tacle glissé, corps au sol, sim/pont.js, gestes.js, corps.js, tacles.js, contacts.js, 95968826 avant ; 24/12 : le défenseur lit le dribble, sim/elimine.js, il s'écarte une fois passé, sim/contacts.js, et la poussée du ballon en ligne droite, sim/gestes.js, 859fdc34 avant ; 23/12 : un joueur couché se contourne et s'enjambe, il se relève à côté de l'autre, sim/contacts.js, 98719f74 avant ; leurs allures, sim/ia.js, ALLURES, 8477d3e6 avant ; leurs courses, CORPS.souple, d4027890 avant ; le gardien écrit, sim/gardien-parades.js ; 22/12 : dribbles, tacles, passes, frappes et contrôles dessinés, sim/figures.js, tacles.js, frappes.js et controles.js, joués aussi par l'IA)
  verifier('IA contre IA inchangée (graine 7)', empreinte(m) === REF, `${empreinte(m)} (attendu ${REF}, celle du banc physique)`);
}

// ── les correctifs du contrôle : gâchettes vues au repos, Xbox sous Linux, manette rebranchée sous un autre index ──
{
  const btn = (n: number, on: number[]) => Array.from({ length: n }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0 }));
  const ds4 = '054c-05c4-Sony Computer Entertainment Wireless Controller';
  const vu = { repos: [false, false] };
  const a0 = normaliser({ id: ds4, mapping: '', buttons: btn(13, []), axes: [0, 0, 0, 0, 0, 0, 0, 0] }, pad(), vu);
  const g0 = a0.b[6], d0 = a0.b[7];
  normaliser({ id: ds4, mapping: '', buttons: btn(13, []), axes: [0, 0, -1, 0, 0, -1, 0, 0] }, pad(), vu);
  const a2 = normaliser({ id: ds4, mapping: '', buttons: btn(13, []), axes: [0, 0, 1, 0, 0, 0, 0, 0] }, pad(), vu);
  verifier('gâchettes DS4 à 0 avant le premier appui', g0 === 0 && d0 === 0 && a2.b[6] === 1 && Math.abs(a2.b[7] - 0.5) < 1e-9, `axes à 0 au départ : L2 ${f2(g0)}, R2 ${f2(d0)} ; vues au repos puis enfoncées : L2 ${f2(a2.b[6])}, R2 ${f2(a2.b[7])}`);
  const x360 = '045e-028e-Microsoft X-Box 360 pad';
  const x = normaliser({ id: x360, mapping: '', buttons: btn(11, [0, 7]), axes: [0.5, 0, -1, 0, 0, -1, 0, 1] }, pad(), { repos: [false, false] });
  verifier('Xbox 360 sans mapping (Linux)', !!x && x.b[0] === 1 && x.b[9] === 1 && x.b[13] === 1 && x.ax[0] === 0.5 && x.b[6] === 0, x ? `reconnue : A ${x.b[0]}, Menu ${x.b[9]}, croix bas ${x.b[13]}, LX ${f2(x.ax[0])}, LT ${f2(x.b[6])}` : 'non reconnue');
  // rebranchée sous un autre index : elle retrouve son équipe d'avant (les Blancs), pas la première libre
  const pads: Any[] = [];
  const g = (index: number, id: string, on: number[] = []) => ({ index, id, connected: true, mapping: 'standard', buttons: btn(17, on), axes: [0, 0, 0, 0] });
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true, writable: true });
  const M = Man.creerManettes({ versJeu });
  const xb = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', ps = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
  M.mode('salon');
  pads[0] = g(0, xb); pads[1] = g(1, ps); M.lire(0, null);
  pads[0] = g(0, xb, [0]); pads[1] = g(1, ps, [0]); M.lire(0.02, null); // A / ✕ : la Xbox chez les Noirs, la DualSense chez les Blancs
  pads[0] = g(0, xb); pads[1] = g(1, ps); M.lire(0.04, null);
  const avant = M.equipes().map((p: Any) => p?.marque ?? null).join('/');
  const m2: Any = creerMonde({ graine: 3, humains: [true, true], aides: [0.5, 0.5] }); demarrer(m2, { intro: false });
  M.mode('match');
  pads.length = 1; M.lire(1, m2);                                    // la DualSense se débranche
  pads[1] = undefined; pads[2] = g(2, ps); M.lire(2, m2);             // elle revient sous l'index 2
  pads[2] = g(2, ps, [0]); M.lire(2.02, m2);                          // ✕ pour rejoindre
  const apres = M.equipes().map((p: Any) => p?.marque ?? null).join('/');
  const nPlaces = M.instantane().pads.length;
  M.detruire();
  verifier('manette rebranchée sous un autre index', avant === 'xbox/playstation' && apres === 'xbox/playstation' && nPlaces === 2, `avant ${avant}, après ${apres} ; ${nPlaces} places branchées`);
}

// ══ bola-app#26, lot 3 : touches et gestes ══
const { creerLecteur, lireGesteStick, stickDoigt }: Any = Gs;
const { lirePrises, poserPrise, demandeDe, titreDe, courtDe, DRIBBLES, PRISES, SENS }: Any = Pri;
const { etatDepuisTouches, creerEtatClavier }: Any = Clv;
const { TOUCHES, touchesMarkdown }: Any = Tch;

// ── le lecteur du stick droit : chaque motif, relatif au cap (0°, 90°, 180°) ──
{
  // un stick d'écran (sx, sy) dont la direction est « rel » (avant, gauche…) pour un joueur de cap « cap » : on passe
  // par le repère du jeu ; versJeu(sx, sy) = (−sy, −sx), donc l'inverse : sx = −gz, sy = −gx
  const ecran = (cap: number, a: number) => { const h = cap + a; return { sx: -Math.cos(h), sy: -Math.sin(h) }; };
  const REL: Record<string, number> = { avant: 0, gauche: Math.PI / 2, arriere: Math.PI, droite: -Math.PI / 2 };
  const fauxMonde = (cap: number, s: number, devant = false) => ({
    joueurs: [{ e: 0, p: { x: 0, z: 0 }, v: { x: Math.sin(cap) * s, z: Math.cos(cap) * s }, cap }, ...(devant ? [{ e: 1, p: { x: Math.sin(cap) * 0.9, z: Math.cos(cap) * 0.9 }, cap: cap + Math.PI }] : [])],
  });
  // un motif joué : une suite d'angles relatifs (rad) tenus chacun n images de 1/60 s, puis relâché
  const jouerMotif = (cap: number, angles: number[], n: number, s = 4, opts: Any = {}) => {
    const L = creerLecteur(), M = fauxMonde(cap, s, opts.devant), j = M.joueurs[0];
    let t = 0, a: Any = null;
    const lire = (sx: number, sy: number) => { const r = lireGesteStick(L, sx, sy, t, M, j, versJeu, !!opts.fin); if (r && !a) a = r; t += 1 / 60; };
    for (const ang of angles) for (let i = 0; i < n; i++) { const e = ecran(cap, ang); lire(e.sx, e.sy); }
    for (let i = 0; i < 3; i++) lire(0, 0);
    return a;
  };
  const cas: [string, () => Any, string][] = [];
  for (const capDeg of [0, 90, 180]) {
    const cap = (capDeg * Math.PI) / 180;
    cas.push([`${capDeg}° coup sec gauche en course`, () => jouerMotif(cap, [REL.gauche], 6), 'crochet']);
    cas.push([`${capDeg}° coup sec droite à l'arrêt`, () => jouerMotif(cap, [REL.droite], 6, 0), 'feinte']);
    cas.push([`${capDeg}° coup sec avant`, () => jouerMotif(cap, [REL.avant], 6), 'pousser']);
    cas.push([`${capDeg}° coup sec avant, défenseur collé`, () => jouerMotif(cap, [REL.avant], 6, 4, { devant: true }), 'petitPont']);
    cas.push([`${capDeg}° L2 + coup sec avant, un défenseur devant`, () => jouerMotif(cap, [REL.avant], 6, 4, { fin: true, devant: true }), 'sombrero']);
    cas.push([`${capDeg}° coup sec arrière`, () => jouerMotif(cap, [REL.arriere], 6), 'talonnade']);
    cas.push([`${capDeg}° arrière maintenu`, () => jouerMotif(cap, [REL.arriere], 30), 'tirerArriere']);
    cas.push([`${capDeg}° quart avant → gauche`, () => jouerMotif(cap, [0, 0.4, 0.8, 1.2, 1.57], 3), 'passement']);
    cas.push([`${capDeg}° demi-cercle`, () => jouerMotif(cap, [3.14, 2.5, 1.9, 1.2, 0.6, 0], 3), 'roulette']);
  }
  const rates = cas.filter(([, f, att]) => f()?.type !== att).map(([n, f]) => `${n} → ${f()?.type ?? 'rien'}`);
  verifier('stick droit : motifs relatifs au cap (0°, 90°, 180°)', rates.length === 0, rates.length ? rates.join(' ; ') : `${cas.length} motifs, tous justes`);
  // le même stick d'écran donne deux gestes différents selon le cap (relatif au joueur, pas à l'écran)
  const L1 = creerLecteur(), L2 = creerLecteur();
  const M0 = fauxMonde(0, 4), M1 = fauxMonde(Math.PI, 4);
  let a0: Any = null, a1: Any = null;
  for (let i = 0; i < 9; i++) { const sx = i < 6 ? 1 : 0; a0 ??= lireGesteStick(L1, sx, 0, i / 60, M0, M0.joueurs[0], versJeu); a1 ??= lireGesteStick(L2, sx, 0, i / 60, M1, M1.joueurs[0], versJeu); }
  verifier('stick droit relatif au cap, pas à l\'écran', a0?.type === 'talonnade' && a1?.type === 'pousser', `coup sec vers la droite de l'écran : cap 0° → ${a0?.type}, cap 180° → ${a1?.type}`);
  // le second doigt du pouce : le même lecteur, par stickDoigt (46 px = à fond)
  const d = stickDoigt(0, -60), d0 = stickDoigt(10, 0);
  verifier('second doigt → stick', Math.abs(d.y - 1) < 1e-9 && Math.abs(d0.x - 10 / 46) < 1e-9, `60 px vers le haut → (${f2(d.x)}, ${f2(d.y)}) ; 10 px → ${f2(d0.x)}`);
  // pas de faux motif : un stick qui tourne lentement en 1 s n'est ni un quart ni un coup sec
  const lent = jouerMotif(0, [0, 0.3, 0.6, 0.9, 1.2], 14);
  const tour = lent?.type ?? 'rien';
  verifier('stick lent : pas de geste', tour === 'rien' || tour === 'tirerArriere' || tour === null, `quart de cercle en 1,2 s → ${tour}`);
}

// ── le tableau des touches, ligne par ligne, à la manette et au clavier ──
type Image = { b?: string[]; ls?: [number, number]; rs?: [number, number] };
// (bola-app#32, lot B : la croix, la tactique ; au clavier 1 ↑, 2 ←, 3 ↓)
const BTN: Record<string, number> = { A: K.A, B: K.B, X: K.X, Y: K.Y, LB: K.LB, RB: K.RB, LT: K.LT, RT: K.RT, L3: K.L3, R3: K.R3, HAUT: K.HAUT, BAS: K.BAS, GAUCHE: K.GAUCHE };
// (bola-app#32 : Espace = B / ○, S = X / □)
const TOUCHE: Record<string, string> = { A: 'd', B: ' ', X: 's', Y: 'f', LB: 'q', RB: 'r', LT: 'c', RT: 'shift', L3: 'v', R3: 'u', HAUT: '1', GAUCHE: '2', BAS: '3' };
/** n images identiques. */
const tenir = (n: number, im: Image = {}): Image[] => Array.from({ length: n }, () => im);
/** Les touches tenues qui font cette image au clavier (I J K L relatives au joueur de cap « cap », sauf U tenu). */
const versEcran = (gx: number, gz: number) => ({ sx: -gz, sy: -gx });
function touchesDe(im: Image, cap: number | null) {
  const s = new Set<string>();
  for (const b of im.b ?? []) s.add(TOUCHE[b]);
  const [lx, ly] = im.ls ?? [0, 0], [rx, ry] = im.rs ?? [0, 0];
  if (lx > 0.3) s.add('arrowright'); if (lx < -0.3) s.add('arrowleft'); if (ly > 0.3) s.add('arrowup'); if (ly < -0.3) s.add('arrowdown');
  if ((rx || ry) && (cap == null || im.b?.includes('R3'))) {
    // (en défense, ou U tenu, 23/12 : le haut, la gauche, le bas, la droite de l'écran)
    if (ry > 0.3) s.add('i'); if (ry < -0.3) s.add('k'); if (rx < -0.3) s.add('j'); if (rx > 0.3) s.add('l');
  } else if (rx || ry) {
    const g = versJeu(rx, ry), fx = Math.sin(cap as number), fz = Math.cos(cap as number);
    const av = fx * g.x + fz * g.z, ga = fz * g.x - fx * g.z;
    if (av > 0.3) s.add('i'); if (av < -0.3) s.add('k'); if (ga > 0.3) s.add('j'); if (ga < -0.3) s.add('l');
  }
  return s;
}
// le monde d'une ligne : le n° 10 Noir (4) balle au pied, face au but attaqué (−z), et ce qu'il faut autour
type Situation = { libre?: boolean | number; air?: boolean; x?: number; z?: number; cap?: number; v?: number; adv?: [number, number, number][]; fixe?: boolean; defense?: boolean; approche?: boolean; elan?: number; partenaire?: [number, number, number] };
function monde(S: Situation) {
  const m: Any = creerMonde({ graine: 3, humains: [true, false], aides: [0.5, 0], presents: [0, 4, 5, ...(S.adv ?? []).map((a) => a[0]), ...(S.partenaire ? [S.partenaire[0]] : []), ...(S.defense ? [9] : [])] });
  demarrer(m, { intro: false });
  const j = m.joueurs[4], b = m.balle;
  const cap = S.cap ?? Math.PI, v = S.v ?? 0;
  j.p.x = S.x ?? 0; j.p.z = S.z ?? 4; j.cap = cap; j.v.x = Math.sin(cap) * v; j.v.z = Math.cos(cap) * v;
  for (const [i, x, z] of S.adv ?? []) { const o = m.joueurs[i]; o.p.x = x; o.p.z = z; o.cap = 0; o.v.x = o.v.z = 0; }
  if (S.partenaire) { const [i, x, z] = S.partenaire; const o = m.joueurs[i]; o.p.x = x; o.p.z = z; o.cap = Math.PI; o.v.x = o.v.z = 0; }
  if (S.defense) {
    // (23/12) approche : le porteur est à 9 m de notre but, le gardien peut se prendre
    const p = m.joueurs[9], z = S.approche ? 6 : 1; p.p.x = 0; p.p.z = z; p.cap = 0; p.v.x = 0; p.v.z = 0;
    b.p.x = 0; b.p.y = BALL_R; b.p.z = z + 0.45; b.v.x = b.v.y = b.v.z = 0; b.w.x = b.w.y = b.w.z = 0;
    b.possesseur = 9; b.dernier = 9; b.dernierT = m.t;
    j.p.z = z + 1.4; j.cap = Math.PI;
  } else {
    b.p.x = j.p.x + Math.sin(cap) * 0.45; b.p.y = BALL_R; b.p.z = j.p.z + Math.cos(cap) * 0.45;
    b.v.x = j.v.x; b.v.y = 0; b.v.z = j.v.z; b.w.x = b.w.y = b.w.z = 0;
    b.possesseur = 4; b.dernier = 4; b.dernierT = m.t;
    // (la balle libre à 2,5 m devant lui : il n'est pas porteur)
    if (S.libre) { b.p.x = j.p.x + (typeof S.libre === 'number' ? S.libre : 2.5); b.possesseur = null; b.dernier = null; }
    // (bola-app#32 : la balle en l'air devant lui, qui retombe : R2 + ○ y est acrobatique)
    if (S.air) { b.p.y = 1.0; b.v.y = 0.5; }
  }
  b.garde = null; b.tir = null; b.recepteur = null;
  if (S.elan) m.elan[0] = S.elan;
  if (S.fixe !== false) m.controleFixe = [4, null];
  m.controle[0] = 4;
  return m;
}
const BALL_R = 0.11;
/** Joue une suite d'images sur la manette (« pad ») ou au clavier ; rend les actions sorties et les événements. */
function jouerSuite(S: Situation, suite: Image[], appareil: 'pad' | 'clavier', apres = 90) {
  const m = monde(S);
  const c = creerCommande(), e = pad(), ec = creerEtatClavier();
  const actions: Any[] = [], evts: Any[] = [], gestes: string[] = [];
  let t = 0, dernier: Any = null;
  // (en course, le stick gauche reste poussé devant lui si la suite ne dit rien)
  const lsDef: [number, number] | undefined = S.v ? [-Math.cos((S.cap ?? Math.PI)), -Math.sin(S.cap ?? Math.PI)] : undefined;
  const image = (im0: Image) => {
    const im = im0.ls || !lsDef ? im0 : { ...im0, ls: lsDef };
    if (appareil === 'pad') {
      e.b.fill(0); for (const b of im.b ?? []) e.b[BTN[b]] = 1;
      e.ax[0] = im.ls?.[0] ?? 0; e.ax[1] = -(im.ls?.[1] ?? 0); e.ax[2] = im.rs?.[0] ?? 0; e.ax[3] = -(im.rs?.[1] ?? 0);
      lireManette(c, e, t, m, 0, versJeu);
    } else {
      // (comme match.js : relatives au joueur en attaque, à l'écran en défense)
      const cap = (Cmd as Any).enAttaque(m, 0) ? m.joueurs[m.controle[0] ?? 4].cap : null;
      etatDepuisTouches(touchesDe(im, cap), t, ec, cap, versEcran);
      lireManette(c, ec, t, m, 0, versJeu);
    }
    if (c.dernier && c.dernier !== dernier) { dernier = c.dernier; actions.push({ ...dernier }); }
    const ch = c.changer;
    // (bola-app#32, lot B : le choix de tactique à la croix est une action de la table, comme changer)
    if (c.tactique) actions.push({ type: 'tactique', plan: c.tactique });
    for (let k = 0; k < 2; k++) {
      pas(m, [intentionDe(c), null]);
      for (const ev of m.evts) evts.push(ev);
      m.evts.length = 0;
      const g = m.joueurs[4].g?.type; if (g && gestes[gestes.length - 1] !== g) gestes.push(g);
    }
    if (ch) actions.push({ type: 'changer' });
    t += 1 / 60;
  };
  image({});
  for (const im of suite) image(im);
  for (let i = 0; i < apres; i++) image({});
  return { m, actions, evts, gestes };
}
// chaque ligne : la situation, la suite d'images, l'événement de la simulation qui prouve que le geste a eu lieu
const COURSE: Situation = { v: 4.2 };
// (les modificateurs restent tenus 10 images après le relâché du stick : le clavier garde sa direction 0,09 s)
const sec = (dir: [number, number], mods: string[] = []): Image[] => [...tenir(5, { rs: dir, b: mods }), ...tenir(10, { b: mods })];
// (le bouton principal est lâché d'abord, les modificateurs encore tenus : c'est au relâché qu'ils sont lus)
const appuyer = (bt: string[], n = 15, ls?: [number, number]): Image[] => [...tenir(n, { b: bt, ls }), ...tenir(2, { b: bt.slice(1), ls }), ...tenir(2, { ls })];
// (le n° 10 regarde −z, la droite de l'écran : devant lui = stick à droite, sa gauche = le haut de l'écran)
const AV: [number, number] = [1, 0], AR: [number, number] = [-1, 0], GA: [number, number] = [0, 1];
const ESSAIS: Record<string, { S: Situation; suite: Image[]; ev?: string | ((r: Any) => boolean); verif?: (a: Any) => boolean; apres?: number }> = {
  // (bola-app#32 : la disposition de Sabri ; « ev » prouve le geste dans la simulation, « verif » la commande)
  passe: { S: { partenaire: [3, 0, -2] }, suite: appuyer(['A']), ev: 'passe', verif: (a) => a.commande === 'passe' },
  passePuissante: { S: { partenaire: [3, 0, -2] }, suite: appuyer(['A', 'RB']), ev: 'passe', verif: (a) => a.puissante === true && a.commande === 'passePuissante' },
  uneDeux: { S: { partenaire: [3, -1, -4], fixe: false }, suite: [...tenir(12, { b: ['LB', 'A'] }), ...tenir(40, { b: ['LB'] })], ev: (r) => r.evts.some((e: Any) => e.type === 'appelUneDeux') && r.actions.some((a: Any) => a.uneDeux === 'remise'), apres: 200 },
  frappe: { S: {}, suite: appuyer(['B'], 25), ev: 'frappe', verif: (a) => a.commande === 'frappe' },
  finesse: { S: {}, suite: appuyer(['B', 'RB'], 25), ev: 'frappe' },
  pique: { S: {}, suite: appuyer(['B', 'LB'], 25), ev: 'frappe' },
  ras: { S: {}, suite: appuyer(['B', 'RT'], 25), ev: (r) => r.evts.some((e: Any) => e.type === 'elan' && e.commande === 'ras') && r.evts.some((e: Any) => e.type === 'frappe'), verif: (a) => a.r2 === true },
  acrobatique: { S: { air: true }, suite: appuyer(['B', 'RT'], 6), ev: (r) => r.evts.some((e: Any) => e.type === 'elan' && e.commande === 'acrobatique'), verif: (a) => a.r2 === true },
  exterieur: { S: {}, suite: appuyer(['B', 'LT'], 25), ev: 'frappe' },
  feinteFrappe: { S: {}, suite: [...tenir(12, { b: ['B'] }), ...tenir(3, { b: ['B', 'A'] }), ...tenir(3)], ev: (r) => r.evts.some((e: Any) => e.type === 'feinteFrappe') && !r.evts.some((e: Any) => e.type === 'frappe') },
  frappeParfaite: { S: {}, suite: [...tenir(4, { b: ['B'] }), ...tenir(9), ...tenir(2, { b: ['B'] })], ev: (r) => r.evts.some((e: Any) => e.type === 'frappeParfaite') && r.evts.some((e: Any) => e.type === 'frappe') },
  centre: { S: { x: 6.5, z: -9, cap: Math.PI * 1.5, partenaire: [3, 0, -11] }, suite: appuyer(['X']), ev: 'passe' },
  centreLobe: { S: { x: 6.5, z: -9, cap: Math.PI * 1.5, partenaire: [3, 0, -11] }, suite: appuyer(['X', 'LB']), ev: 'passe', verif: (a) => a.haut === true },
  centreTendu: { S: { x: 6.5, z: -9, cap: Math.PI * 1.5, partenaire: [3, 0, -11] }, suite: appuyer(['X', 'RB']), ev: 'passe', verif: (a) => a.tendu === true },
  profondeur: { S: { partenaire: [3, 0, -2] }, suite: appuyer(['Y']), ev: 'passe' },
  profondeurLobee: { S: { partenaire: [3, 0, -2] }, suite: appuyer(['Y', 'LB']), ev: 'passe', verif: (a) => a.lobe === true },
  profondeurTendue: { S: { partenaire: [3, 0, -2] }, suite: appuyer(['Y', 'RB']), ev: 'passe', verif: (a) => a.puissante === true },
  dribble: { S: COURSE, suite: [...tenir(3, { b: ['R3'], ls: AV }), ...tenir(3, { ls: AV })], ev: 'dribble', verif: (a) => a.commande === 'dribble' && a.dz < -0.9 },
  semelle: { S: COURSE, suite: [...tenir(3, { b: ['R3', 'LT'], ls: AV }), ...tenir(3, { b: ['LT'], ls: AV })], ev: 'semelle' },
  jongle: { S: {}, suite: tenir(110, { b: ['LB', 'RB'] }), ev: (r) => r.evts.filter((e: Any) => e.type === 'jongle').length >= 2 },
  prendre: { S: { fixe: true, libre: 1.6 }, suite: appuyer(['B'], 3), ev: (r) => r.evts.some((e: Any) => e.type === 'prendre') && r.evts.some((e: Any) => e.type === 'controle' && e.j === 4) },
  changerA: { S: { fixe: false, libre: true, partenaire: [3, -3, 2] }, suite: [], ev: 'changer' },
  crochet: { S: COURSE, suite: sec(GA), ev: 'crochet' },
  crochetCourt: { S: COURSE, suite: sec(GA, ['LT']), ev: 'crochet', verif: (a) => a.court === true },
  feinte: { S: {}, suite: sec(GA), ev: 'feinte' },
  passement: { S: COURSE, suite: [...tenir(3, { rs: AV }), ...tenir(3, { rs: [0.7071, 0.7071] }), ...tenir(3, { rs: GA }), ...tenir(3)], ev: 'passement' },
  doublePassement: { S: COURSE, suite: [...tenir(3, { rs: AV, b: ['LT'] }), ...tenir(3, { rs: [0.7071, 0.7071], b: ['LT'] }), ...tenir(3, { rs: GA, b: ['LT'] }), ...tenir(10, { b: ['LT'] })], ev: (r) => r.evts.some((e: Any) => e.type === 'passement' && e.double) },
  roulette: { S: COURSE, suite: [...tenir(3, { rs: AR }), ...tenir(2, { rs: [-0.7071, 0.7071] }), ...tenir(3, { rs: GA }), ...tenir(2, { rs: [0.7071, 0.7071] }), ...tenir(3, { rs: AV }), ...tenir(3)], ev: 'roulette' },
  elastico: { S: COURSE, suite: [...tenir(3, { rs: GA }), ...tenir(2, { rs: [0.7071, 0.7071] }), ...tenir(3, { rs: AV }), ...tenir(2, { rs: [0.7071, -0.7071] }), ...tenir(3, { rs: [0, -1] }), ...tenir(3)], ev: (r) => r.evts.some((e: Any) => e.type === 'dribble' && e.nom === 'elastico'), verif: (a) => a.nom === 'elastico' },
  roule: { S: COURSE, suite: [...tenir(30, { rs: GA }), ...tenir(3)], ev: (r) => r.evts.some((e: Any) => e.type === 'dribble' && e.nom === 'roule'), verif: (a) => a.nom === 'roule' },
  derriere: { S: { v: 2.4 }, suite: [...tenir(3, { rs: AR }), ...tenir(3, { rs: [-0.7071, 0.7071] }), ...tenir(3, { rs: GA }), ...tenir(3)], ev: (r) => r.evts.some((e: Any) => e.type === 'dribble' && e.nom === 'derriere'), verif: (a) => a.nom === 'derriere' },
  talonnade: { S: COURSE, suite: sec(AR), ev: 'talonnade' },
  tirerArriere: { S: COURSE, suite: [...tenir(30, { rs: AR }), ...tenir(3)], ev: 'tirerArriere' },
  pousser: { S: COURSE, suite: sec(AV), ev: 'pousser' },
  petitPont: { S: { adv: [[7, 0, 3.0]] }, suite: sec(AV), ev: 'petitPont' },
  sombrero: { S: { adv: [[7, 0, 1.6]] }, suite: sec(AV, ['LT']), ev: 'sombrero', apres: 120 },
  // (23/12) R3 tenu et le stick vers le haut de l'écran (sa droite ici : il regarde la droite de l'écran) : le dribble rangé en haut
  prises: { S: { v: 4.2, adv: [[7, 0, 0.6]] }, suite: [...tenir(3, { b: ['R3'] }), ...tenir(5, { b: ['R3'], rs: GA }), ...tenir(10, { b: ['R3'] }), ...tenir(3)], ev: (r) => r.evts.some((e: Any) => e.type === 'dribble' && e.nom === lirePrises().haut) && r.evts.some((e: Any) => e.type === 'sombrero'), verif: (a) => a.nom === 'sombrero', apres: 120 },
  // (l'élan : la jauge est remplie avant l'essai ; en défense, la percée emporte la balle du porteur)
  percee: { S: { ...COURSE, elan: 1 }, suite: appuyer(['L3'], 3, AV), ev: 'percee' },
  perceeD: { S: { defense: true, elan: 1 }, suite: appuyer(['L3'], 3, AV), ev: (r) => r.evts.some((e: Any) => e.type === 'percee') && r.evts.some((e: Any) => e.type === 'charge') },
  // (défense : □ / X tacle glissé, ○ / B récupérer du pied, debout)
  tacle: { S: { defense: true }, suite: appuyer(['X'], 3), ev: (r) => r.gestes.includes('tacle') && !r.gestes.includes('tacleDebout') },
  recuperer: { S: { defense: true }, suite: appuyer(['B'], 3), ev: (r) => r.gestes.includes('tacleDebout') && !r.gestes.includes('tacle') },
  changer: { S: { defense: true, fixe: false, partenaire: [3, 3, 0] }, suite: appuyer(['LB'], 3), ev: 'changer' },
  choisir: { S: { defense: true, fixe: false, partenaire: [3, 3, 0] }, suite: [...tenir(4, { rs: [0, -1] }), ...tenir(3)], ev: 'changer' },
  // (23/12) le gardien en main : R3 le prend quand l'autre équipe approche, ✕ le fait plonger du côté du stick, L1 le rend
  gardien: { S: { defense: true, approche: true, fixe: false }, suite: appuyer(['R3'], 3), apres: 20, ev: (r) => r.m.mainG[0].on && r.m.controle[0] === 0 && r.evts.some((e: Any) => e.type === 'gardienMain' && e.on) },
  gardienPlonge: { S: { defense: true, approche: true, fixe: false }, suite: [...appuyer(['R3'], 3), ...tenir(8), ...tenir(3, { b: ['A'], ls: [0, 1] }), ...tenir(3, { ls: [0, 1] })], apres: 60, ev: (r) => r.evts.some((e: Any) => e.type === 'plongeMain' && e.j === 0 && e.cote === -1), verif: (a) => a.dx < -0.9 },
  gardienRend: { S: { defense: true, approche: true, fixe: false }, suite: [...appuyer(['R3'], 3), ...tenir(8), ...appuyer(['LB'], 3)], apres: 20, ev: (r) => !r.m.mainG[0].on && r.m.controle[0] === 4 },
  // (bola-app#32, lot B) la croix : le plan de l'équipe change, la simulation le publie (événement « tactique »)
  tactiquePressing: { S: {}, suite: appuyer(['HAUT'], 3), ev: (r) => r.evts.some((e: Any) => e.type === 'tactique' && e.plan === 'pressing' && e.e === 0) && r.m.tactique[0].plan === 'pressing', verif: (a) => a.plan === 'pressing' },
  tactiqueEquilibre: { S: { defense: true }, suite: [...appuyer(['HAUT'], 3), ...appuyer(['GAUCHE'], 3)], ev: (r) => r.m.tactique[0].plan === 'equilibre' && r.m.tactique[0].choisi === 'equilibre', verif: (a) => a.plan === 'pressing' || a.plan === 'equilibre' },
  tactiqueBlocBas: { S: { defense: true }, suite: appuyer(['BAS'], 3), ev: (r) => r.m.tactique[0].plan === 'blocBas', verif: (a) => a.plan === 'blocBas' },
};
// (changer en attaque : la balle libre près de nous, LB)
ESSAIS.changerA.suite = appuyer(['LB'], 3);
{
  const lignes = TOUCHES.filter((l: Any) => l.attendu);
  const manquent = lignes.filter((l: Any) => !ESSAIS[l.id]).map((l: Any) => l.id);
  verifier('chaque ligne du tableau a son essai', manquent.length === 0, manquent.length ? `sans essai : ${manquent.join(', ')}` : `${lignes.length} lignes à essayer`);
  const ratesPad: string[] = [], ratesClavier: string[] = [], ecarts: string[] = [];
  for (const l of lignes) {
    const E = ESSAIS[l.id];
    if (!E) continue;
    const S = E.S;
    const essai = (app: 'pad' | 'clavier') => {
      const r = jouerSuite(S, E.suite, app, E.apres ?? 90);
      // (changer en attaque : la balle part loin du n° 10 avant LB)
      const a = r.actions.find((x: Any) => x.type === l.attendu);
      const okEv = !E.ev ? true : typeof E.ev === 'string' ? r.evts.some((x: Any) => x.type === E.ev) : E.ev(r);
      const ok = !!a && okEv && (!E.verif || E.verif(a));
      if (process.env.BANC_DETAIL === l.id && app === 'pad') console.log(l.id, JSON.stringify(r.actions), r.evts.map((x: Any) => `${x.t.toFixed(2)} ${x.type}${x.j != null ? ' ' + x.j : ''}`).join(', '), r.gestes.join(','));
      return { ok, r, a, txt: `${l.id} : actions ${r.actions.map((x: Any) => x.type).join('/') || 'aucune'}, événement ${okEv}` };
    };
    const p = essai('pad'), c = essai('clavier');
    if (!p.ok) ratesPad.push(p.txt);
    if (!c.ok) ratesClavier.push(c.txt);
    const tp = p.r.actions.map((x: Any) => x.type).join('/'), tc = c.r.actions.map((x: Any) => x.type).join('/');
    if (tp !== tc) ecarts.push(`${l.id} : manette ${tp} ≠ clavier ${tc}`);
  }
  verifier('tableau à la manette (Xbox et PlayStation : mêmes boutons standard)', ratesPad.length === 0, ratesPad.length ? ratesPad.join(' ; ') : `${lignes.length} lignes, chaque geste par sa combinaison`);
  verifier('tableau au clavier', ratesClavier.length === 0, ratesClavier.length ? ratesClavier.join(' ; ') : `${lignes.length} lignes`);
  verifier('mêmes intentions manette et clavier', ecarts.length === 0, ecarts.length ? ecarts.join(' ; ') : 'mêmes actions, dans le même ordre, sur chaque ligne');
}

// ── (bola-app#32, lot A) réactivité, balle aimantée, passes qui arrivent, L1, R2, charge ──
{
  /** Une manette sur un monde de situation, image par image (1/60 s, deux pas) ; f(e, k) règle l'image k. */
  const rejouer = (S: Situation, n: number, f: (e: Any, k: number, m: Any) => void, apresImage?: (m: Any, k: number) => void) => {
    const m = monde(S), c = creerCommande(), e = pad();
    let t = 0;
    const evts: Any[] = [];
    lireManette(c, e, t, m, 0, versJeu); t += 1 / 60;
    for (let k = 0; k < n; k++) {
      e.b.fill(0); e.ax.fill(0);
      f(e, k, m);
      lireManette(c, e, t, m, 0, versJeu);
      for (let s2 = 0; s2 < 2; s2++) { pas(m, [intentionDe(c), null]); for (const ev of m.evts) evts.push({ ...ev, k }); m.evts.length = 0; }
      apresImage?.(m, k);
      t += 1 / 60;
    }
    return { m, evts, c };
  };
  // (le stick d'écran qui va vers (gx, gz) du jeu : versJeu(sx, sy) = (−sy, −sx))
  const stick = (e: Any, gx: number, gz: number) => { e.ax[0] = -gz; e.ax[1] = gx; };
  const res: string[] = [];
  let ok = true;
  // 1. l'appui répond à l'image suivante, un appui bref part tout de suite (passe et frappe)
  // (22/12 : le corps répond à la même image, la balle part quand le pied y est : un vrai armé, 0,2 s pour une passe, 0,27 s pour
  // une frappe arrêtée. Avant, elle partait en 0,15 s, avant que la jambe ne soit partie derrière)
  for (const [nom, bt, S] of [['passe', K.A, { partenaire: [3, 0, -4] }], ['frappe', K.B, {}]] as [string, number, Situation][]) {
    let rep = -1, dep = -1;
    const r0 = rejouer(S, 40, (e, k) => { if (k >= 1 && k < 7) e.b[bt] = 1; }, (m, k) => {
      const j = m.joueurs[4];
      if (rep < 0 && j.g && k >= 1) rep = k - 1;
    });
    const ev0 = r0.evts.find((x: Any) => (x.type === 'passe' || x.type === 'frappe') && x.j === 4);
    dep = ev0 ? ev0.k - 1 : -1;
    const bon = rep >= 0 && rep <= 1 && dep >= 0 && dep <= (nom === 'passe' ? 13 : 17);
    ok &&= bon; res.push(`${nom} : élan ${rep} image(s) après l'appui, balle partie ${dep} images après (appui de 0,1 s)`);
  }
  // (et en pleine course, douze instants de la foulée : la passe tombe dans la foulée en cours, jamais plus tard que la suivante)
  for (const [nom, bt, med, pire] of [['passe', K.A, 16, 28], ['frappe', K.B, 23, 30]] as [string, number, number, number][]) {
    const T: number[] = [];
    for (let d = 0; d < 12; d++) {
      const F = 40 + 3 * d, r = rejouer({ z: 11, cap: Math.PI, partenaire: [3, 1.5, -8] }, F + 60, (e, k) => { stick(e, 0, -0.9); if (k >= F && k < F + 6) e.b[bt] = 1; });
      const ev = r.evts.find((x: Any) => (x.type === 'passe' || x.type === 'frappe') && x.j === 4 && x.k >= F); T.push(ev ? ev.k - F : 99);
    }
    T.sort((x, y) => x - y);
    const bon = T[6] <= med && T[11] <= pire; ok &&= bon; res.push(`${nom} en course, douze instants : balle partie ${T[6]} images après l'appui (médiane), ${T[11]} au pire`);
  }
  // 2. la charge : un appui bref → la puissance juste ; tenu 0,6 s → il attend prêt, la jambe armée puis un pied derrière, la
  // flèche publiée, p ≈ 0,67 ; en course, il continue de courir avec sa balle (22/12 : il restait figé, comme une statue)
  {
    const bref = rejouer({ partenaire: [3, 0, -6] }, 50, (e, k) => { if (k >= 1 && k < 5) e.b[K.A] = 1; });
    const pb = bref.evts.find((x: Any) => x.type === 'passe');
    let pret = 0, fleche = 0;
    const long = rejouer({ partenaire: [3, 0, -6] }, 90, (e, k) => { if (k >= 1 && k < 37) e.b[K.A] = 1; }, (m, k) => { const j = m.joueurs[4]; if (k < 37 && (j.g?.gel || j.arme != null)) pret++; if (j.vise) fleche++; });
    const pl = long.evts.find((x: Any) => x.type === 'passe');
    let vMin = 9, loin = 0;
    const F = 60, court = rejouer({ z: 11, cap: Math.PI, partenaire: [3, 1.5, -8] }, F + 100, (e, k) => { stick(e, 0, -0.9); if (k >= F && k < F + 36) e.b[K.B] = 1; }, (m, k) => { const j = m.joueurs[4]; if (k >= F && k < F + 36) { vMin = Math.min(vMin, Math.hypot(j.v.x, j.v.z)); loin = Math.max(loin, Math.hypot(m.balle.p.x - j.p.x, m.balle.p.z - j.p.z)); } });
    const pc = court.evts.find((x: Any) => x.type === 'frappe');
    const bon = !!pb && pb.p == null && !!pl && Math.abs(pl.p - 36 / 60 / 0.9) < 0.05 && pret > 20 && fleche > 15 && pl.k <= 36 + 14 && !!pc && Math.abs(pc.p - 36 / 60 / 0.9) < 0.05 && vMin > 3 && loin < 1.4 && pc.k <= F + 36 + 26;
    ok &&= bon; res.push(`charge : appui bref p ${pb?.p ?? 'juste'}, tenu 0,6 s p ${pl ? f2(pl.p) : '—'} (prêt ${pret} images, flèche ${fleche} images, balle partie ${pl ? pl.k - 36 : '—'} images après le relâché) ; en course, frappe p ${pc ? f2(pc.p) : '—'}, jamais sous ${f2(vMin)} m/s, balle à ${f2(loin)} m au plus, partie ${pc ? pc.k - F - 35 : '—'} images après le relâché`);
  }
  // 3. trop chargée (1 s), la frappe passe au-dessus de la barre ; à moitié, elle reste sous la barre
  {
    const haut = (n: number) => { let y = NaN; rejouer({ z: 0 }, 160, (e, k) => { if (k >= 1 && k < 1 + n) e.b[K.B] = 1; }, (m) => { const b = m.balle; if (Number.isNaN(y) && b.p.z <= -14.9 && b.tir) y = b.p.y; }); return y; };
    const y1 = haut(60), y5 = haut(27);
    const bon = y1 > 2.05 && !(y5 > 2.05);
    ok &&= bon; res.push(`frappe trop chargée : à la ligne à ${f2(y1)} m (au-dessus de 2 m), à moitié ${Number.isNaN(y5) ? 'arrêtée avant' : f2(y5) + ' m'}`);
  }
  // 4. arrêt net, virage serré, demi-tour immédiat, balle au pied et gardée
  // (22/12 : la réponse dépend de l'instant de la foulée où le stick change — la balle vient de partir du pied, ou elle y
  // est ; un seul instant était un coup de dés : douze, sur un cycle de touches, la médiane et le pire)
  {
    const sit: Situation = { z: 10, cap: Math.PI };
    const garde = (r: Any, j: Any) => porteur(r.m) === j && Math.hypot(r.m.balle.p.x - j.p.x, r.m.balle.p.z - j.p.z) < 1.2;
    const essai = (apres: number, f: (e: Any) => void, fini: (j: Any) => boolean) => {
      const T: number[] = []; let gardees = 0, loin = 0;
      for (let d = 0; d < 12; d++) {
        const F = 130 + 2 * d; let t = -1; // (l'image du relâché)
        const r = rejouer(sit, F + apres, (e, k) => { if (k < F) { stick(e, 0, -1); e.b[K.RT] = 1; } else f(e); }, (m, k) => { if (k >= F && t < 0 && fini(m.joueurs[4])) t = (k - F) / 60; });
        const j = r.m.joueurs[4];
        T.push(t < 0 ? 9 : t); if (garde(r, j)) gardees++; loin = Math.max(loin, Math.hypot(r.m.balle.p.x - j.p.x, r.m.balle.p.z - j.p.z));
      }
      T.sort((x, y) => x - y);
      return { med: T[6], pire: T[11], gardees, loin };
    };
    const a = essai(70, () => {}, (j) => Math.hypot(j.v.x, j.v.z) < 0.3);
    const d = essai(90, (e) => { stick(e, 0, 1); e.b[K.RT] = 1; }, (j) => j.v.z > 2);
    const v = essai(70, (e) => { stick(e, 1, 0); e.b[K.RT] = 1; }, (j) => Math.hypot(j.v.x, j.v.z) > 1 && Math.abs(Math.atan2(j.v.x, j.v.z) - Math.PI / 2) < 0.35);
    const bon = a.med <= 0.6 && a.pire <= 0.75 && a.loin < 0.9 && d.med <= 0.6 && d.pire <= 0.75 && v.med <= 0.65 && v.pire <= 0.8 && a.gardees === 12 && d.gardees === 12 && v.gardees === 12;
    ok &&= bon; res.push(`balle au pied lancé, douze instants (médiane, pire) : arrêt ${f2(a.med)} et ${f2(a.pire)} s (balle à ${f2(a.loin)} m au plus), demi-tour reparti en ${f2(d.med)} et ${f2(d.pire)} s, virage 90° en ${f2(v.med)} et ${f2(v.pire)} s ; balle gardée ${a.gardees}/${d.gardees}/${v.gardees} sur 12`);
  }
  // 5. la passe arrive : couloir libre, 6 à 11 m, quatre angles ; le receveur (Noir n° 3) la contrôle
  {
    let arrive = 0, n = 0;
    for (const [x, z] of [[0, -6], [4, -6], [-5, -4], [6, 1], [-7, 0], [3, -10], [0, -11], [-4, -9]] as [number, number][]) {
      n++;
      const r = rejouer({ partenaire: [3, x, 4 + z] }, 150, (e, k, m) => { const j = m.joueurs[4], o = m.joueurs[3]; if (k >= 1 && k < 5) { e.b[K.A] = 1; const L = Math.hypot(o.p.x - j.p.x, o.p.z - j.p.z) || 1; stick(e, (o.p.x - j.p.x) / L, (o.p.z - j.p.z) / L); } });
      if (r.evts.some((ev: Any) => ev.type === 'controle' && ev.j === 3)) arrive++;
    }
    const bon = arrive >= n - 1;
    ok &&= bon; res.push(`passes qui arrivent (couloir libre) : ${arrive}/${n}`);
  }
  // 6. L1 seul, sans la balle : le joueur le plus proche du ballon ; R2 tenu ne change pas de joueur et fait sprinter
  {
    const r = rejouer({ defense: true, fixe: false, partenaire: [3, 0.5, 2.4] }, 6, (e, k) => { if (k === 1) e.b[K.LB] = 1; });
    const c1 = r.m.controle[0];
    // (R2 tapé quatre fois en défense : le même joueur tenu qu'avec rien ; R2 tenu, sans la balle : le sprint)
    const r2 = rejouer({ defense: true, fixe: false, partenaire: [3, 0.5, 2.4] }, 30, (e, k) => { if (k % 6 < 2) e.b[K.RT] = 1; });
    const r0b = rejouer({ defense: true, fixe: false, partenaire: [3, 0.5, 2.4] }, 30, () => {});
    const c2 = r2.m.controle[0], c0 = r0b.m.controle[0];
    const rs = rejouer({ libre: 9 }, 90, (e) => { e.b[K.RT] = 1; stick(e, 0, -1); });
    const v2 = Math.hypot(rs.m.joueurs[4].v.x, rs.m.joueurs[4].v.z);
    const bon = c1 === 3 && c2 === c0 && v2 > 6.5;
    ok &&= bon; res.push(`L1 : contrôle → ${c1} (le plus proche du ballon : 3) ; R2 tapé : contrôle ${c2} (sans R2 : ${c0}) ; R2 tenu sans la balle : ${f2(v2)} m/s`);
  }
  // 7. un geste raté coûte la balle : un crochet à pleine vitesse, collé à un défenseur (23/12 : deux gestes coup sur coup, eux,
  // s'enchaînent, ou le second attend que le ballon revienne au pied)
  {
    const r = rejouer({ v: 7.3, z: 9, adv: [[7, 0.9, 7.6]] }, 60, (e, k) => { stick(e, 0, -1); e.b[K.RT] = 1; if (k >= 1 && k < 4) e.ax[3] = -1; });
    const rate = r.evts.some((x: Any) => x.type === 'gesteRate');
    const d = rejouer({ v: 4.2 }, 60, (e, k) => { stick(e, 0, -1); if (k >= 2 && k < 5) e.ax[3] = -1; if (k >= 9 && k < 12) e.ax[3] = 1; });
    const deux = d.evts.filter((x: Any) => x.type === 'crochet').length, perdue = d.evts.some((x: Any) => x.type === 'gesteRate');
    ok &&= rate && deux === 2 && !perdue; res.push(`crochet à pleine vitesse contre un défenseur : ${rate ? 'balle perdue' : 'RIEN'} ; deux crochets à 0,12 s : ${deux} joués`);
  }
  verifier('lot A : réactivité, balle aimantée, passes, L1, R2, charge', ok, res.join(' ; '));
}

// ── I J K L : relatives au joueur (I = pousser devant lui, quel que soit son cap) ──
{
  const res: string[] = [];
  for (const capDeg of [0, 90, 180, 270]) {
    const cap = (capDeg * Math.PI) / 180;
    const M = { joueurs: [{ e: 0, p: { x: 0, z: 0 }, v: { x: Math.sin(cap) * 4, z: Math.cos(cap) * 4 }, cap }] }, j = M.joueurs[0];
    for (const [k, att] of [['i', 'pousser'], ['k', 'talonnade'], ['j', 'crochet']] as [string, string][]) {
      const L = creerLecteur(), ec = creerEtatClavier();
      let a: Any = null;
      for (let i = 0; i < 20; i++) {
        etatDepuisTouches(new Set(i < 5 ? [k] : []), i / 60, ec, cap, versEcran);
        a ??= lireGesteStick(L, ec.ax[2], -ec.ax[3], i / 60, M, j, versJeu);
      }
      // (J, sa gauche : le crochet part à gauche de son cap)
      const gauche = a && (Math.cos(cap) * a.dx - Math.sin(cap) * a.dz) > 0.5;
      if (a?.type !== att || (k === 'j' && !gauche)) res.push(`cap ${capDeg}° ${k.toUpperCase()} → ${a?.type ?? 'rien'}`);
    }
  }
  verifier('clavier : I J K L relatives au joueur', res.length === 0, res.length ? res.join(' ; ') : 'I pousse, K talonne, J crochète à sa gauche, aux caps 0°, 90°, 180°, 270°');
}

// ── le pouce (second doigt) : les mêmes gestes que le stick droit de la manette ──
{
  const ecarts: string[] = [];
  const AU_POUCE = ['crochet', 'feinte', 'passement', 'roulette', 'elastico', 'roule', 'derriere', 'talonnade', 'tirerArriere', 'pousser', 'petitPont'];
  for (const id of AU_POUCE) {
    const E = ESSAIS[id];
    const pad1 = jouerSuite(E.S, E.suite, 'pad', 0).actions.map((a: Any) => a.nom ?? a.type).join('/');
    // le pouce : le stick du second doigt (46 px = à fond) dans le même lecteur, sur le même monde
    const m = monde(E.S), L = creerLecteur(), j = m.joueurs[4];
    const out: string[] = [];
    let t = 0;
    for (const im of [{}, ...E.suite] as Image[]) {
      const [rx, ry] = im.rs ?? [0, 0];
      const g = stickDoigt(rx * 60, -ry * 60);
      const a = lireGesteStick(L, g.x, g.y, t, m, j, versJeu, (im.b ?? []).includes('LT'));
      if (a) out.push(a.nom ?? a.type);
      const cap = E.S.cap ?? Math.PI, al = E.S.v ? 1 : 0;
      for (let k = 0; k < 2; k++) { pas(m, [{ dx: Math.sin(cap) * al, dz: Math.cos(cap) * al, allure: al, sprint: 0, action: null, regard: m.balle.p }, null]); m.evts.length = 0; }
      t += 1 / 60;
    }
    if (out.join('/') !== pad1) ecarts.push(`${id} : manette ${pad1} ≠ pouce ${out.join('/')}`);
  }
  verifier('mêmes gestes au pouce (second doigt)', ecarts.length === 0, ecarts.length ? ecarts.join(' ; ') : `${AU_POUCE.length} gestes du stick droit, identiques`);
}

// ── (24/12) les quatre dribbles : la direction du pouce, du stick ou de la touche, le même dribble ──
{
  const ECRAN: Record<string, [number, number]> = { haut: [0, 1], droite: [1, 0], bas: [0, -1], gauche: [-1, 0] };
  const S: Situation = { v: 4.2, adv: [[7, 0, 0.6]] };
  /** Ce qui sort d'un pouce qui glisse sur Sprint ; tard : la balle est à deux mètres devant lui, elle lui arrive après le geste. */
  const pouce = (sens: string | null, tard = false) => {
    const m = monde(S), T = Tac.creerTactile() as Any, c = creerCommande(), b = m.balle, noms: string[] = [];
    let t = 0;
    if (tard) { b.possesseur = null; b.p.z = m.joueurs[4].p.z - 1.7; b.v.z = 0; }
    for (let i = 0; i < 40; i++) {
      if (i === 2) { const [x, y] = sens ? ECRAN[sens] : [0, 0]; (Tac as Any).dribbler(T, x, -y, sens ? lirePrises()[sens] : null); }
      T.stick.x = 1;
      lireManette(c, (Tac as Any).etatTactile(T, t), t, m, 0, versJeu);
      for (let k = 0; k < 2; k++) { const it = intentionDe(c); if (it.action) noms.push(it.action.nom ?? it.action.type); pas(m, [it, null]); m.evts.length = 0; }
      t += 1 / 60;
    }
    return noms.join('/');
  };
  const suite = (sens: string) => [...tenir(3, { b: ['R3'] }), ...tenir(5, { b: ['R3'], rs: ECRAN[sens] }), ...tenir(6, { b: ['R3'] }), ...tenir(3)];
  const deTous = (sens: string) => [pouce(sens), ...(['pad', 'clavier'] as const).map((app) => jouerSuite(S, suite(sens), app, 0).actions.map((a: Any) => a.nom ?? a.type).join('/'))];
  const ecarts: string[] = [];
  const essai = (quoi: string) => { for (const s of SENS) { const v = deTous(s), att = lirePrises()[s]; if (v.some((x) => x !== att)) ecarts.push(`${quoi}, ${s} : ${v.join(' ≠ ')} (attendu ${att})`); } };
  essai("celles d'origine");
  poserPrise('haut', 'louche'); poserPrise('gauche', 'rateau'); // (le râteau était en bas : les deux échangent)
  if (lirePrises().bas !== PRISES.gauche) ecarts.push(`l'échange : en bas ${lirePrises().bas}`);
  essai('changées');
  for (const s of SENS) poserPrise(s, PRISES[s]);
  // touché : le jeu choisit ; demandé juste avant que la balle lui arrive : il l'attend ; R3 lâché avant le stick : un seul dribble
  if (pouce(null) !== 'dribble') ecarts.push(`touché : ${pouce(null)}`);
  if (pouce('haut', true) !== 'sombrero') ecarts.push(`balle pas encore là : ${pouce('haut', true) || 'rien'}`);
  const lache = jouerSuite(S, [...tenir(3, { b: ['R3'] }), ...tenir(3, { b: ['R3'], rs: ECRAN.bas }), ...tenir(5, { rs: ECRAN.bas }), ...tenir(4)], 'pad', 0).actions.map((a: Any) => a.nom ?? a.type).join('/');
  if (lache !== 'rateau') ecarts.push(`R3 lâché avant le stick : ${lache}`);
  verifier('les quatre dribbles : pouce, manette, clavier', ecarts.length === 0, ecarts.length ? ecarts.join(' ; ') : `${SENS.map((s: string) => `${s} ${titreDe(PRISES[s])}`).join(', ')} : les mêmes partout, celles qu'on change aussi ; touché, le jeu choisit`);
  const longs = DRIBBLES.filter((d: Any) => courtDe(d.nom).length > 13).map((d: Any) => courtDe(d.nom));
  verifier('leurs noms tiennent autour du bouton', longs.length === 0 && new Set(DRIBBLES.map((d: Any) => courtDe(d.nom))).size === DRIBBLES.length, longs.length ? longs.join(', ') : `${DRIBBLES.length} noms, 13 lettres au plus, tous différents`);
}

// ── (24/12) un toucher plus court qu'une image, ou que l'attente d'un glissé (60 ms) : posé et levé avant que le jeu ait regardé ──
{
  /** Ce que demandent les boutons ks, tenus tant d'images (0 : posés et levés entre deux images). */
  const touche = (ks: number[], images: number) => {
    const m = monde({ partenaire: [3, 5, -4] }), T = Tac.creerTactile() as Any, c = creerCommande(), noms: string[] = [];
    let t = 0;
    for (let i = 0; i < 40; i++) {
      if (i === 2) for (const k of ks) (Tac as Any).tenir(T, k, true);
      if (i === 2 + images) for (const k of ks) (Tac as Any).tenir(T, k, false);
      lireManette(c, (Tac as Any).etatTactile(T, t), t, m, 0, versJeu);
      for (let k = 0; k < 2; k++) { const it = intentionDe(c); if (it.action) noms.push(it.action.nom ?? it.action.type); pas(m, [it, null]); m.evts.length = 0; }
      t += 1 / 60;
    }
    return noms.join('/');
  };
  const TOUCHES: [string, number[]][] = [['Passe', [K.A]], ['Passe lobée', [K.X]], ['Profondeur', [K.Y]], ['Profondeur lobée', [K.LB, K.Y]], ['Tir', [K.B]]];
  const faux: string[] = [], vus: string[] = [];
  for (const [nom, ks] of TOUCHES) {
    const att = touche(ks, 5), court = [0, 1, 2].map((n) => touche(ks, n));
    if (!att || court.some((x) => x !== att)) faux.push(`${nom} : ${court.map((x) => x || 'rien').join(', ')} (attendu ${att || 'une action'})`); else vus.push(nom);
  }
  verifier('un toucher très court part quand même', faux.length === 0, faux.length ? faux.join(' ; ') : `${vus.join(', ')} : posés et levés entre deux images, comme tenus cinq`);
}

// ── (24/12) l'écran « Dribbles » : chacun passe devant un défenseur, pour les deux équipes, et rejoué donne la même chose ──
{
  const { presentsDe, creerLecon, repeter }: Any = Eco;
  const rates: string[] = [];
  let essais = 0;
  for (const e of [0, 1]) for (const { nom } of DRIBBLES) {
    const neuf = (g: number) => { essais++; const m: Any = creerMonde({ graine: g, humains: [true, false], aides: [1, 0], presents: presentsDe(nom, e) }); demarrer(m, { intro: false }); m.evts.length = 0; return m; };
    const o = repeter(neuf, demandeDe(nom, null), e), m = neuf(o.graine), L = creerLecon(m, o);
    while (!L.fini) { pas(m, L.entrees(m)); L.voir(m.evts); m.evts.length = 0; }
    if (o.n < 0.99 || L.note(m) !== o.n) rates.push(`${nom} (équipe ${e}) : ${o.n.toFixed(1)}, rejoué ${L.note(m).toFixed(1)}`);
  }
  verifier("l'école des dribbles", rates.length === 0, rates.length ? rates.join(' ; ') : `${DRIBBLES.length} dribbles, deux équipes, ${essais} essais : tous réussis, et pareils rejoués`);
}

// ── l'enchaînement : crochet → roulette → frappe (l'élan de la frappe part moins de 1,4 s après le crochet ; 23/12 : trois gestes dessinés à la suite, 1,2 avant) ──
{
  const suite: Image[] = [
    ...sec(GA).map((im) => ({ ...im, ls: AV })),
    ...[AR, [-0.7071, 0.7071], GA, [0.7071, 0.7071], AV].flatMap((d) => tenir(2, { rs: d as [number, number], ls: AV })),
    ...tenir(10, { b: ['B'], ls: AV }), ...tenir(2, { ls: AV }),
  ];
  const r = jouerSuite(COURSE, suite, 'pad', 120);
  const t = (ty: string) => r.evts.find((e: Any) => e.type === ty && e.j === 4)?.t;
  const t0 = t('crochet'), t1 = t('roulette'), te = t('elan'), t2 = t('frappe');
  const ok = t0 != null && t1 != null && te != null && t2 != null && t0 < t1 && t1 < te && te - t0 < 1.4 && t2 - t0 < 1.6 && r.evts.some((e: Any) => e.type === 'enchaine');
  const f = (x?: number) => (x == null ? '—' : x.toFixed(2));
  verifier('enchaînement crochet → roulette → frappe', ok, `crochet ${f(t0)} s, roulette ${f(t1)} s, élan de la frappe ${f(te)} s (${t0 != null && te != null ? (te - t0).toFixed(2) : '—'} s, seuil 1,4), balle frappée ${f(t2)} s (seuil 1,6) ; la frappe a attendu en file : ${r.evts.some((e: Any) => e.type === 'enchaine')}`);
}

// ── (correctifs) la feinte de frappe « ○ puis ✕ » (bola-app#32 : ○ / B ; tenue, la frappe chargée attend armée, la
// feinte la coupe tant qu'elle n'est pas partie ; juste après le relâché, 1 image, aussi : l'impact tombe 0,05 s après) ──
{
  const rates: string[] = [];
  for (const [n, d] of [[25, -10], [25, -3], [25, 0], [25, 1]] as [number, number][]) {
    const suite = d < 0 ? [...tenir(n + d, { b: ['B'] }), ...tenir(2, { b: ['B', 'A'] }), ...tenir(3)] : [...tenir(n, { b: ['B'] }), ...tenir(d), ...tenir(2, { b: ['A'] })];
    const r = jouerSuite({}, suite, 'pad', 60);
    const fr = r.evts.some((e: Any) => e.type === 'frappe'), ff = r.evts.some((e: Any) => e.type === 'feinteFrappe');
    if (fr || !ff) rates.push(`A ${d} image(s) ${d < 0 ? 'avant' : 'après'} le relâché : frappe ${fr}, feinte ${ff}`);
  }
  verifier('feinte de frappe (○ puis ✕)', rates.length === 0, rates.length ? rates.join(' ; ') : 'A pendant la charge (10 et 3 images avant le relâché), au relâché, 1 image après : feinte, aucune frappe');
}

// ── (correctifs #26) B tenu dans le dos d'un porteur qui court : le tirage de maillot, pas un tacle debout ──
{
  const essai = (derriere: boolean) => {
    const m = monde({ defense: true });
    const p = m.joueurs[9], j = m.joueurs[4], b = m.balle;
    // le porteur court vers +z ; le n° 10 Noir colle derrière lui (ou devant lui, face à face)
    p.p.x = 0; p.p.z = 1; p.cap = 0; p.v.x = 0; p.v.z = 3;
    b.p.x = 0; b.p.z = 1.45; b.v.x = 0; b.v.z = 3; b.possesseur = 9;
    j.p.x = 0; j.p.z = derriere ? 0.4 : 2.0; j.cap = derriere ? 0 : Math.PI; j.v.x = 0; j.v.z = derriere ? 3 : 0;
    const c = creerCommande(), e = pad(); let t = 0; const evts: string[] = [], gestes: string[] = [];
    for (let i = 0; i < 40; i++) {
      e.b.fill(0); e.b[K.B] = i > 0 ? 1 : 0; e.ax[0] = 0; e.ax[1] = derriere ? 1 : 0; e.ax[2] = 0; e.ax[3] = 0;
      lireManette(c, e, t, m, 0, versJeu);
      for (let k = 0; k < 2; k++) { pas(m, [intentionDe(c), { dx: 0, dz: 1, allure: 0.85, sprint: 0 }]); for (const ev of m.evts) evts.push(ev.type); m.evts.length = 0; const g = j.g?.type; if (g && gestes[gestes.length - 1] !== g) gestes.push(g); }
      t += 1 / 60;
    }
    return { tirage: evts.includes('tirage'), tacle: gestes.includes('tacleDebout') };
  };
  const dos = essai(true), face = essai(false);
  verifier('B tenu dans le dos : tirage, de face : tacle debout', dos.tirage && !dos.tacle && face.tacle,
    `dans le dos : tirage ${dos.tirage}, tacle debout ${dos.tacle} ; de face : tacle debout ${face.tacle}`);
}

// ── aucun geste en défense ──
{
  const motifs: Image[][] = [sec(GA), sec(AV), sec(AR), [...tenir(30, { rs: AR }), ...tenir(3)], [...tenir(3, { rs: AR }), ...tenir(3, { rs: GA }), ...tenir(3, { rs: AV }), ...tenir(3)], tenir(60, { b: ['LB', 'RB'] }), [...tenir(3, { b: ['R3'] }), ...tenir(3)], [...tenir(3, { b: ['R3'] }), ...tenir(5, { b: ['R3'], rs: GA }), ...tenir(3)]];
  const GESTES = ['crochet', 'feinte', 'passement', 'roulette', 'talonnade', 'tirerArriere', 'pousser', 'petitPont', 'sombrero', 'jongle', 'semelle', 'feinteFrappe', 'dribble', 'figure'];
  const vus: string[] = [];
  for (const su of motifs) {
    const r = jouerSuite({ defense: true }, su, 'pad', 20);
    for (const a of r.actions) if (GESTES.includes(a.type)) vus.push(a.type);
    for (const e of r.evts) if (GESTES.includes(e.type) && e.j === 4) vus.push(`ev ${e.type}`);
  }
  verifier('aucun geste en défense', vus.length === 0, vus.length ? vus.join(', ') : `${motifs.length} motifs du stick droit et des boutons : rien`);
}

// ── la table exportée ──
{
  const md = touchesMarkdown();
  const arg = process.argv.find((a) => a.startsWith('--touches='));
  if (arg) fs.writeFileSync(arg.slice(10), `# Les touches du jeu Bola (bola-app#26, lot 3)\n\nTiré de src/lib/jeu/entrees/touches.js par tools/jeu-banc-manettes.ts (chaque ligne avec une action est vérifiée sur la simulation).\n\n${md}`);
  verifier('tableau en Markdown', md.split('\n').filter((x: string) => x.startsWith('| ') && !x.startsWith('| Action')).length === TOUCHES.length, `${TOUCHES.length} lignes${arg ? ` → ${arg.slice(10)}` : ''}`);
}
// ══ bola-app#26, lot 4 : passer le ralenti du but, couper le son ══
{
  // A / ✕ passe le ralenti : en match seulement (pas dans le salon, où A range la manette), une fois par appui
  const pads: Any[] = [];
  const btn2 = (on: number[]) => Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0 }));
  const g = (on: number[] = []) => ({ index: 0, id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', connected: true, mapping: 'standard', buttons: btn2(on), axes: [0, 0, 0, 0] });
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true, writable: true });
  const M = Man.creerManettes({ versJeu });
  let passes = 0; (M as Any).surPasser = () => { passes++; };
  const m2: Any = creerMonde({ graine: 3, humains: [true, false], aides: [0.5, 0] }); demarrer(m2, { intro: false });
  M.mode('salon'); pads[0] = g(); M.lire(0, null); pads[0] = g([0]); M.lire(0.02, null); pads[0] = g(); M.lire(0.04, null);
  const salon = passes;
  M.mode('match');
  let t = 1; const appui = () => { pads[0] = g([0]); M.lire(t, m2); t += 0.02; pads[0] = g([0]); M.lire(t, m2); t += 0.02; pads[0] = g(); M.lire(t, m2); t += 0.02; };
  appui(); appui();
  const tenu = passes;
  M.detruire();
  // le clavier : M coupe le son (rendu/son.js) et ne sert à aucune touche de jeu ; Entrée passe le ralenti, sans être une touche de jeu
  const { TOUCHES_JEU }: Any = Clv;
  const libre = !TOUCHES_JEU.has('m') && !TOUCHES_JEU.has('enter');
  verifier('ralenti passé à la manette, son coupé au clavier', salon === 0 && tenu === 2 && libre, `A dans le salon : ${salon} ; deux appuis de A en match (tenus 2 images) : ${tenu} ; M et Entrée libres dans le tableau du clavier : ${libre ? 'oui' : 'NON'}`);
}
// ── (bola-app#32, lot C) le panneau des touches du match lit la même table, et Vue / Share le masque ──
{
  const PH = ['attaque', 'libre', 'defense', 'gardien'];
  const ecarts: string[] = [];
  const MOD = /^(L1|R1|R2|L2) \+ (.+)$/;
  for (const l of TOUCHES.filter((x: Any) => x.panneau)) {
    if (!l.court) ecarts.push(`${l.id} sans nom court`);
    for (const ph of Object.keys(l.panneau)) {
      if (!PH.includes(ph)) ecarts.push(`${l.id} : phase « ${ph} »`);
      const m = MOD.exec(l.ps);
      if (m && !TOUCHES.some((b: Any) => b.panneau?.[ph] != null && b.ps === m[2])) ecarts.push(`${l.id} : variante de ${m[2]} sans sa touche en ${ph}`);
    }
  }
  // les variantes L1 et R1 des quatre touches de face, que le panneau montre quand le modificateur est tenu
  for (const f of ['✕', '○', '□', '△']) for (const mod of ['L1', 'R1']) if (!TOUCHES.some((l: Any) => l.panneau?.attaque != null && l.ps === `${mod} + ${f}`)) ecarts.push(`${mod} + ${f} absente`);
  const { TOUCHES_JEU }: Any = Clv;
  const h = TOUCHES.find((l: Any) => l.id === 'touches');
  if (h?.clavier !== 'H' || TOUCHES_JEU.has('h')) ecarts.push('H : la touche du panneau doit rester libre dans le jeu');
  // Vue / Share en match : surPanneau, une fois par appui (et ce n'est pas un geste de jeu qui rendrait la main)
  const pads: Any[] = [];
  const btn3 = (on: number[]) => Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0 }));
  const g = (on: number[] = []) => ({ index: 0, id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', connected: true, mapping: 'standard', buttons: btn3(on), axes: [0, 0, 0, 0] });
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true, writable: true });
  const M = Man.creerManettes({ versJeu });
  let vues = 0; (M as Any).surPanneau = () => { vues++; };
  const m3: Any = creerMonde({ graine: 3, humains: [true, false], aides: [0.5, 0] }); demarrer(m3, { intro: false });
  M.mode('match');
  let t = 1;
  for (const on of [[], [8], [8], [], [8], []]) { pads[0] = g(on); M.lire(t, m3); t += 0.02; }
  const activite = M.activite();
  M.detruire();
  verifier('panneau des touches : la même table, Vue / Share le masque', ecarts.length === 0 && vues === 2 && activite === -Infinity,
    `${TOUCHES.filter((x: Any) => x.panneau).length} lignes au panneau (nom court, phase, variantes de ✕ ○ □ △) ${ecarts.length ? ': ' + ecarts.join(' ; ') : 'cohérentes'} ; H libre dans le jeu ; Vue en match, deux appuis : ${vues} bascule(s), geste de jeu : ${activite === -Infinity ? 'non' : 'OUI'}`);
}
// ── (correctifs) le A / ✕ qui passe le ralenti (phase « but ») ne devient pas une passe au coup d'envoi ──
{
  const pads: Any[] = [];
  const btn2 = (on: number[]) => Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0 }));
  const g = (on: number[] = []) => ({ index: 0, id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', connected: true, mapping: 'standard', buttons: btn2(on), axes: [0, 0, 0, 0] });
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true, writable: true });
  const M = Man.creerManettes({ versJeu });
  const m3: Any = creerMonde({ graine: 3, humains: [true, false], aides: [0.5, 0] }); demarrer(m3, { intro: false });
  M.mode('salon'); pads[0] = g(); M.lire(0, null); pads[0] = g([0]); M.lire(0.02, null); pads[0] = g(); M.lire(0.04, null);
  const rangee = M.equipes()[0] != null;
  M.mode('match');
  let t = 1; const lire = (on: number[] = []) => { pads[0] = g(on); M.lire(t, m3); t += 1 / 60; };
  m3.phase = 'but'; m3.phaseT = 0.5;
  lire(); for (let i = 0; i < 8; i++) lire([0]); lire();
  engagement(m3, 0); m3.phase = 'jeu'; m3.phaseT = 0;
  const evts: string[] = [];
  for (let k = 0; k < 60; k++) { lire(); for (let s2 = 0; s2 < 2; s2++) { pas(m3, [M.intention(0), null]); for (const ev of m3.evts) if (ev.type === 'passe' || ev.type === 'elan' || ev.type === 'frappe') evts.push(ev.type); m3.evts.length = 0; } }
  // (puis un vrai A en jeu fait bien une passe : la commande n'est pas cassée)
  for (let i = 0; i < 12; i++) { lire([0]); pas(m3, [M.intention(0), null]); pas(m3, [M.intention(0), null]); }
  let passeEnJeu = false;
  for (let k = 0; k < 90; k++) { lire(); for (let s2 = 0; s2 < 2; s2++) { pas(m3, [M.intention(0), null]); for (const ev of m3.evts) if (ev.type === 'passe' || ev.type === 'frappe') passeEnJeu = true; m3.evts.length = 0; } }
  M.detruire();
  verifier('A du ralenti oublié au coup d\'envoi', rangee && evts.length === 0 && passeEnJeu, `manette rangée ${rangee} ; 1 s de jeu après le A du ralenti : ${evts.join(', ') || 'rien'} ; un A en jeu ensuite : passe ${passeEnJeu}`);
}

// ── (correctifs #32, contrôles du 19/11) les défauts relevés par les contrôles, rejoués ──
{
  // une manette sur le monde de la situation S, image par image (1/60 s, deux pas) ; f(e, k, m) règle l'image k
  const jouer = (S: Situation, n: number, f: (e: Any, k: number, m: Any) => void, apres?: (m: Any, k: number) => void) => {
    const m = monde(S), c = creerCommande(), e = pad();
    let t = 0;
    const evts: Any[] = [];
    lireManette(c, e, t, m, 0, versJeu); t += 1 / 60;
    for (let k = 0; k < n; k++) {
      e.b.fill(0); e.ax.fill(0);
      f(e, k, m);
      lireManette(c, e, t, m, 0, versJeu);
      for (let s2 = 0; s2 < 2; s2++) { pas(m, [intentionDe(c), null]); for (const ev of m.evts) evts.push({ ...ev, k }); m.evts.length = 0; }
      apres?.(m, k);
      t += 1 / 60;
    }
    return { m, evts, c };
  };
  const stick = (e: Any, gx: number, gz: number) => { e.ax[0] = -gz; e.ax[1] = gx; };
  // 1. (D2 du contrôle du jeu) un appui bref en course : la frappe part fort (au moins 18 m/s), la passe puissante au
  //    moins aussi vite que la passe et à 14 m/s au moins (avant : 9 m/s et 5,6 m/s, la balle effleurée)
  {
    const depart = (bt: number[], mods: number[]) => {
      let v = 0;
      jouer({ z: 9, cap: Math.PI }, 120, (e, k) => { stick(e, 0, -1); if (k >= 45 && k < 51) { for (const x of [...bt, ...mods]) e.b[x] = 1; } if (k >= 43 && k < 51) for (const x of mods) e.b[x] = 1; }, (m) => { const b = m.balle; if (!v && b.possesseur == null && Math.hypot(b.v.x, b.v.z) > 2) v = Math.hypot(b.v.x, b.v.y, b.v.z); });
      return v;
    };
    const vF = depart([K.B], []), vE = depart([K.B], [K.RB]), vX = depart([K.B], [K.LT]), vP = depart([K.A], []), vPP = depart([K.A], [K.RB]);
    verifier('appui bref en course : frappe forte, puissante au moins la passe (correctifs #32)', vF >= 18 && vE >= 13 && vX >= 15 && vPP >= Math.max(14, vP),
      `en course à 3,7 m/s, appui de 0,1 s : frappe ${f2(vF)} m/s (au moins 18), enroulée ${f2(vE)}, extérieur ${f2(vX)} ; passe ${f2(vP)}, puissante ${f2(vPP)} m/s (au moins 14 et la passe)`);
  }
  // 2. (D3 du contrôle du jeu, D1 et D5 du contrôle du code) ○ sur une balle libre arrêtée à 1 / 1,6 / 2,2 m, devant, de
  //    côté ou derrière, avec ou sans R2 : la balle vient au pied (moins de 0,6 m) en 1 s et y reste ; jamais plus loin
  {
    const rates: string[] = [];
    let n = 0;
    for (const d of [1.0, 1.6, 2.2]) for (const a of [0, Math.PI / 2, Math.PI]) for (const r2 of [false, true]) {
      n++;
      let d0 = NaN, dMax = 0, dFin = NaN, k60 = NaN, frappe = false;
      jouer({ z: 4 }, 90, (e, k, m) => {
        if (k === 0) { const b = m.balle, j = m.joueurs[4], h = Math.PI + a; b.p.x = j.p.x + Math.sin(h) * d; b.p.z = j.p.z + Math.cos(h) * d; b.v.x = b.v.z = 0; b.possesseur = null; b.dernier = null; b.dernierT = -9; }
        if (k >= 2 && k < 5) e.b[K.B] = 1;
        if (r2 && k >= 1 && k < 60) e.b[K.RT] = 1;
      }, (m, k) => {
        const b = m.balle, j = m.joueurs[4], dd = Math.hypot(b.p.x - j.p.x, b.p.z - j.p.z);
        if (k === 1) d0 = dd;
        if (k >= 2) dMax = Math.max(dMax, dd);
        if (k === 62) k60 = dd;
        if (k > 62 && k < 90) dFin = Math.max(Number.isNaN(dFin) ? 0 : dFin, dd);
        if (m.evts.some((x: Any) => x.type === 'frappe')) frappe = true;
      });
      if (!(k60 < 0.6 && dFin < 0.7 && dMax < d0 + 0.15 && !frappe)) rates.push(`${d} m à ${Math.round((a * 180) / Math.PI)}°${r2 ? ' avec R2' : ''} : ${f2(k60)} m à 1 s, ${f2(dFin)} m ensuite, au plus ${f2(dMax)} m${frappe ? ', FRAPPÉE' : ''}`);
    }
    verifier('○ sur une balle libre : elle vient au pied et y reste, avec ou sans R2 (correctifs #32)', rates.length === 0, rates.length ? rates.join(' ; ') : `${n} cas : au pied à 1 s, à moins de 0,7 m ensuite, jamais repoussée`);
  }
  // 3. (D2 du contrôle du code) L1, R1 et L2 passent avant R2 sur ○ ; le panneau lit le même modificateur
  {
    const { commandeDe, modificateur }: Any = Cmd;
    const cas: Array<[Any, string]> = [[{ r2: true, lb: true }, 'pique'], [{ r2: true, rb: true }, 'finesse'], [{ r2: true, lt: true }, 'exterieur'], [{ r2: true }, 'ras'], [{}, 'frappe']];
    const faux = cas.filter(([mods, id]) => commandeDe(K.B, mods).id !== id).map(([mods, id]) => `${JSON.stringify(mods)} → ${commandeDe(K.B, mods).id} (attendu ${id})`);
    const panneau = cas.map(([mods]) => modificateur(mods) ?? '—').join(' ');
    verifier('R2 tenu n\'écrase plus L1, R1, L2 (correctifs #32)', faux.length === 0 && panneau === 'L1 R1 L2 R2 —', faux.length ? faux.join(' ; ') : `R2 + L1 + ○ piqué, R2 + R1 + ○ enroulée, R2 + L2 + ○ extérieur, R2 + ○ ras de terre ; panneau : ${panneau}`);
  }
  // 4. (D4 du contrôle du code) clavier AZERTY : les chiffres de la tactique par leur place, et la touche relâchée par sa
  //    place (Maj lâchée avant « 1 » ne laisse rien de tenu)
  {
    const { creerClavier }: Any = Clv;
    const g: Any = globalThis as Any;
    const ecoute: Record<string, Array<(e: Any) => void>> = {};
    const ancien = { add: g.addEventListener, rem: g.removeEventListener };
    g.addEventListener = (type: string, fn: (e: Any) => void) => { (ecoute[type] ??= []).push(fn); };
    g.removeEventListener = () => {};
    const c = creerClavier();
    const ev = (type: string, key: string, code: string) => { for (const fn of ecoute[type] ?? []) fn({ key, code, preventDefault() {} }); };
    ev('keydown', '&', 'Digit1'); const t1 = [...c.tenues]; ev('keyup', '&', 'Digit1'); const t1b = [...c.tenues];
    ev('keydown', 'Shift', 'ShiftLeft'); ev('keydown', '1', 'Digit1'); ev('keyup', 'Shift', 'ShiftLeft'); ev('keyup', '&', 'Digit1'); const t2 = [...c.tenues];
    ev('keydown', '"', 'Digit3'); const t3 = [...c.tenues]; ev('keyup', '"', 'Digit3');
    c.detruire(); g.addEventListener = ancien.add; g.removeEventListener = ancien.rem;
    verifier('clavier AZERTY : 1 2 3 par leur place, relâchées par leur place (correctifs #32)', t1.join() === '1' && t1b.length === 0 && t2.length === 0 && t3.join() === '3',
      `« & » (Digit1) → [${t1}] puis [${t1b}] ; Maj + 1, Maj lâchée d'abord → [${t2}] ; « " » (Digit3) → [${t3}]`);
  }
  // 5. (D4 du contrôle du jeu, retour de 21:19) une balle en l'air qui vient d'un coéquipier : ○ appuyé tôt (à 5 m) reste
  //    une frappe ; R2 + ○ au-dessus de 0,7 m est un retourné ou un ciseau, ○ seul jamais ; en dessous, la demi-volée
  {
    const reprise = (r2: boolean, h: number, dos: boolean) => {
      let clip = '', cmd = '', recup = false;
      const r = jouer({ z: -8, cap: dos ? 0 : Math.PI, partenaire: [3, 8, -8] }, 50, (e, k, m) => {
        if (k === 0) { const b = m.balle; b.p.x = 8; b.p.z = -8; b.p.y = h + 0.6; b.v.x = -11; b.v.z = 0; b.v.y = 1.5; b.possesseur = null; b.dernier = 3; b.dernierT = m.t; b.recepteur = 4; }
        const b = m.balle, j = m.joueurs[4], d = Math.hypot(b.p.x - j.p.x, b.p.z - j.p.z);
        if (d <= 5.2 && d > 3.5) { e.b[K.B] = 1; if (r2) e.b[K.RT] = 1; }
      }, (m) => { const g = m.joueurs[4].g; if (g?.type === 'frappe' && !clip) { clip = g.nom; cmd = g.donnees?.spec?.commande ?? ''; } });
      // (la commande sortie de l'appui : une frappe, jamais « récupérer », le tacle debout de la défense)
      recup = r.c.dernier?.commande === 'recuperer';
      return { clip, cmd, recup, frappe: r.evts.some((x: Any) => x.type === 'frappe' && x.j === 4) };
    };
    const lignes: string[] = [];
    let ok = true;
    for (const dos of [false, true]) {
      const a = reprise(true, 1.3, dos), b = reprise(false, 0.9, dos), c = reprise(true, 0.5, dos);
      const acro = /^rep_(voleeCote|ciseau|retourne)$/, bon = acro.test(a.clip) && !!b.clip && !/^rep_(ciseau|retourne)$/.test(b.clip) && /^(tir_|rep_volee)/.test(c.clip) && !a.recup && !b.recup && !c.recup;
      ok &&= bon;
      lignes.push(`${dos ? 'dos au but' : 'de face'} : R2 + ○ haute ${a.clip || 'rien'} (${a.cmd}), ○ seul à mi-hauteur ${b.clip || 'rien'}, R2 + ○ basse ${c.clip || 'rien'}${a.recup || b.recup || c.recup ? ', RÉCUPÉRER joué' : ''}`);
    }
    verifier('R2 + ○ en l\'air acrobatique, ○ tôt sur un centre reste une frappe (correctifs #32)', ok, lignes.join(' ; '));
  }
  // 6. (D8 du contrôle du jeu) aucun appui perdu : ✕ appuyé pendant un demi-tour (pivot), juste après une passe reçue
  //    (amorti) ou dans la reprise d'appuis : une passe part dans la seconde, vers le stick lu à l'appui
  {
    let n = 0, perdus = 0;
    const ex: string[] = [];
    for (let i = 0; i < 50; i++) {
      // a. le demi-tour lancé, l'appui pendant le pivot (de la 2e à la 26e image après le retour du stick)
      n++;
      const kA = 62 + (i % 25);
      const r = jouer({ z: 10, cap: Math.PI, partenaire: [3, 4, 12] }, 160, (e, k) => { stick(e, 0, k < 60 ? -1 : 1); e.b[K.RT] = k < 60 ? 1 : 0; if (k >= kA && k < kA + 4) e.b[K.A] = 1; });
      const p0 = r.evts.find((x: Any) => x.type === 'passe' && x.j === 4 && x.k >= kA);
      if (!p0 || p0.k - kA > 60) { perdus++; if (ex.length < 4) ex.push(`demi-tour, appui à l'image ${kA}`); }
    }
    for (let i = 0; i < 50; i++) {
      // b. une passe reçue arrêté, l'appui pendant l'amorti ou juste après (de 0 à 24 images après le contrôle)
      n++;
      const dk = i % 25;
      let kC = -1;
      const r = jouer({ z: 4, partenaire: [3, 0, -4] }, 200, (e, k, m) => {
        if (k === 0) { const b = m.balle; b.p.x = 0; b.p.z = -2; b.p.y = 0.11; b.v.x = 0; b.v.z = 8; b.v.y = 0; b.possesseur = null; b.dernier = 3; b.dernierT = m.t; b.recepteur = 4; }
        if (kC >= 0 && k >= kC + dk && k < kC + dk + 4) e.b[K.A] = 1;
      }, (m, k) => { if (kC < 0 && m.balle.possesseur === 4) kC = k; });
      const p0 = r.evts.find((x: Any) => x.type === 'passe' && x.j === 4);
      if (kC < 0 || !p0 || p0.k - (kC + dk) > 60) { perdus++; if (ex.length < 8) ex.push(`amorti, appui ${dk} images après la prise${kC < 0 ? ' (passe jamais reçue)' : ''}`); }
    }
    verifier('aucun appui perdu pendant un pivot ou un amorti (correctifs #32)', perdus === 0, `${perdus} appui(s) sans geste sur ${n}${ex.length ? ' : ' + ex.join(' ; ') : ''}`);
  }
  // 7. (22/12) la passe va au coéquipier visé : il court devant lui, le stick se pose sur l'un des quatre coéquipiers qui l'entourent, un
  //    appui de 0,07 à 0,2 s. (Du tac au tac, la visée se relisait sur sa course : la passe partait devant lui, pas dans son dos.)
  {
    let n = 0;
    const faux: string[] = [];
    for (const v of [0, 2.5, 4.5]) for (const ang of [180, 150, -150, 110, -110, 60, -60, 0]) for (const tient of [4, 8, 12]) {
      const m: Any = creerMonde({ graine: 3, humains: [true, false], aides: [1, 0], presents: [0, 1, 2, 3, 4, 5] }), c = creerCommande(), e = pad(), j = m.joueurs[4], b = m.balle;
      demarrer(m, { intro: false }); m.controleFixe = [4, null]; m.controle[0] = 4;
      j.p.x = 0; j.p.z = 3; j.cap = Math.PI; j.v.x = 0; j.v.z = -v;
      Object.assign(b.p, { x: 0, y: BALL_R, z: 2.55 }); Object.assign(b.v, { x: 0, y: 0, z: -v }); Object.assign(b.w, { x: -v / BALL_R, y: 0, z: 0 });
      b.possesseur = 4; b.dernier = 4; b.dernierT = m.t; b.garde = b.tir = b.recepteur = null;
      // (le visé est le 3 ; les autres à un quart de tour de lui, et à l'opposé)
      const pose = (i: number, q: number) => { const o = m.joueurs[i], h = Math.PI + ((ang + q) * Math.PI) / 180; o.p.x = Math.sin(h) * 7; o.p.z = 3 - v * 0.6 + Math.cos(h) * 7; o.cap = h + Math.PI; o.v.x = o.v.z = 0; };
      pose(3, 0); pose(2, 180); pose(1, 90);
      let t = 0, vers: Any;
      lireManette(c, e, t, m, 0, versJeu);
      for (let k = 0; k < 150 && vers === undefined; k++) {
        const o = m.joueurs[3], x = o.p.x - j.p.x, z = o.p.z - j.p.z, l = Math.hypot(x, z);
        e.b.fill(0); e.ax.fill(0); t += 1 / 60;
        if (k >= 28 && k < 30 + tient) stick(e, x / l, z / l); else if (v) stick(e, 0, -Math.min(1, v / 5));
        if (k >= 30 && k < 30 + tient) e.b[K.A] = 1;
        lireManette(c, e, t, m, 0, versJeu);
        for (let s2 = 0; s2 < 2; s2++) { pas(m, [intentionDe(c), null]); for (const ev of m.evts) if (ev.type === 'passe' && ev.j === 4) vers = b.recepteur; m.evts.length = 0; }
      }
      n++;
      if (vers !== 3) faux.push(`${v} m/s, à ${ang}°, appui de ${tient} images : ${vers === undefined ? 'rien' : `vers le ${vers}`}`);
    }
    verifier('la passe va au coéquipier visé, d\'où qu\'elle parte (22/12)', faux.length === 0, faux.length ? `${faux.length} sur ${n} ailleurs : ${faux.slice(0, 6).join(' ; ')}` : `${n} passes sur ${n}`);
  }
  // 8. (31/12) pris en main pendant que l'ordinateur le faisait reculer, il court : rien de ce que l'ordinateur lui demandait ne reste. (La
  //    marche arrière restait : 2,6 m/s au plus, stick et sprint à fond, une prise en main sur quinze.) Le stick devant lui, là où il a la place.
  {
    let n = 0;
    const lents: string[] = [], v: number[] = [];
    for (let g = 0; g < 10; g++) {
      const m: Any = creerMonde({ graine: 500 + g, duree: 90, humains: [true, false], aides: [1, 0] });
      demarrer(m, { intro: false });
      const it: Any = { dx: 0, dz: 0, allure: 0, sprint: 0, action: null };
      let E: Any = null, repos = 2;
      while (m.t < 60 && m.phase !== 'fin') {
        if (!E && m.t > repos && m.phase === 'jeu' && !m.arret) {
          const j = m.joueurs.find((q: Any) => q.e === 0 && !q.gardien && !q.absent && q.i !== m.controle[0] && q.int.recule && q.mode === 'loco' && !q.g);
          if (j) {
            const ux = Math.sin(j.cap), uz = Math.cos(j.cap), X = j.p.x + ux * 7, Z = j.p.z + uz * 7;
            const libre = Math.abs(X) < 8.5 && Math.abs(Z) < 14 && m.joueurs.every((q: Any) => { const dx = q.p.x - j.p.x, dz = q.p.z - j.p.z, a = dx * ux + dz * uz; return q === j || a < -0.5 || a > 8 || Math.abs(dx * uz - dz * ux) > 1.6; });
            if (libre) { E = { j, t: m.t, v: 0 }; m.controleFixe = [j.i, null]; Object.assign(it, { dx: ux, dz: uz, allure: 1, sprint: 1 }); }
          }
        }
        pas(m, [it, null]); m.evts.length = 0;
        if (!E) continue;
        E.v = Math.max(E.v, Math.hypot(E.j.v.x, E.j.v.z));
        const gene = E.j.mode !== 'loco' || !!E.j.g || !!m.arret || m.phase !== 'jeu';
        if (!gene && m.t - E.t < 1.2) continue;
        if (!gene) { n++; v.push(E.v); if (E.v < 4) lents.push(`graine ${500 + g}, ${E.t.toFixed(1)} s, joueur ${E.j.i} : ${f2(E.v)} m/s`); }
        E = null; repos = m.t + 1.5; m.controleFixe = null; Object.assign(it, { dx: 0, dz: 0, allure: 0, sprint: 0 });
      }
    }
    v.sort((x, y) => x - y);
    verifier('pris en main pendant qu\'il reculait, il part en sprint (31/12)', n >= 20 && !lents.length, `${n} prises en main, ${f2(v[0] ?? 0)} m/s au moins au bout de 1,2 s, ${f2(v[v.length >> 1] ?? 0)} d'ordinaire${lents.length ? `, ${lents.length} au pas : ${lents.slice(0, 4).join(' ; ')}` : ''}`);
  }
  // 9. (31/12) deux gestes demandés coup sur coup : le second part toujours, même derrière un geste d'une seconde. (La demande ne vivait que
  //    0,9 s : derrière un pivot ou un tourniquet, deux appuis rapprochés n'en donnaient souvent qu'un.) Seul, balle au pied, au trot.
  {
    let n = 0;
    const perdus: string[] = [];
    for (const [A, B] of [['pivot', 'passement'], ['tourniquet', 'croqueta'], ['kangourou', 'passement'], ['rabona', 'passement'], ['derriere', 'croqueta'], ['roulette', 'passement'], ['passement', 'croqueta']]) for (const v of [0, 1.5, 3, 4.5]) for (const dt of [0.06, 0.2]) {
      const m: Any = creerMonde({ graine: 5, duree: 60, humains: [true, false], aides: [1, 0] });
      demarrer(m, { intro: false }); m.controleFixe = [4, null]; m.phase = 'jeu'; m.phaseT = 0;
      for (const q of m.joueurs) { q.v.x = q.v.z = 0; if (q.i !== 4 && !q.gardien) q.absent = true; }
      const j = m.joueurs[4], b = m.balle, vus: string[] = [], t0 = m.t; let second = false;
      j.p.x = 0; j.p.z = 6; j.cap = Math.PI; j.v.z = -v; b.p.x = 0; b.p.z = 5.5; b.v.x = b.v.y = 0; b.v.z = -v; Gst.rouler(b); b.possesseur = b.dernier = 4; b.dernierT = m.t; b.garde = null;
      for (let k = 0; k < 3.6 * 120; k++) {
        let action: Any = null;
        if (k === 60) action = { type: 'dribble', nom: A };
        else if (!second && m.t - t0 > 0.5 + dt) { second = true; action = { type: 'dribble', nom: B }; }
        pas(m, [{ dx: 0, dz: -1, allure: v / 4.5, sprint: 0, action }, null]); m.evts.length = 0;
        const nom = j.g?.type === 'figure' ? j.g.donnees.F.nom ?? j.g.donnees.nom ?? j.g.nom : null; if (nom && !vus.includes(nom)) vus.push(nom);
      }
      n++; if (vus.length < 2) perdus.push(`${A} puis ${B}, ${dt} s après, à ${v} m/s : ${vus[0] ?? 'rien'} seulement`);
    }
    verifier('deux gestes demandés coup sur coup partent tous les deux (31/12)', n === 56 && !perdus.length, `${n - perdus.length} fois sur ${n}${perdus.length ? ` : ${perdus.slice(0, 3).join(' ; ')}` : ''}`);
  }
}
console.log(echecs ? `\n${echecs} contrôle(s) en échec` : '\nTout est vert.');
process.exit(echecs ? 1 : 0);
