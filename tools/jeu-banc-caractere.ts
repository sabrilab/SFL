// Le banc du caractère des joueurs, du banc de touche, de la mi-temps et des dispositifs (22/12/2026), sans navigateur.
//
//   · sans fiches, le match garde l'empreinte qu'il avait (REF, la même que tools/jeu-banc-manettes.ts) ;
//   · chaque stat se sent, mesurée : la pointe et le démarrage (VIT), la dispersion et la force des frappes (TIR), celle des
//     passes (PAS), le défenseur qui se remet plus ou moins vite d'un dribble (DRI, DEF), l'épaule (PHY), les tacles (DEF) ;
//   · deux équipes de même niveau se valent, la plus forte gagne plus souvent, sans gagner toujours ;
//   · chacun joue selon ses goûts : un buteur frappe plus, un dribbleur dribble plus, à l'IA ;
//   · la mi-temps tombe une fois, au milieu, chacun est à sa place, et la seconde s'engage ; à deux, elle attend les deux ;
//   · un changement et un dispositif donnés par un ordre tombent pareil dans deux mondes (la partie en ligne) ;
//   · chaque dispositif se voit (où sont les quatre joueurs quand l'équipe attaque) et aucun n'écrase les autres.
//
//   npx tsx tools/jeu-banc-caractere.ts [--matchs=24, 72 pour les goûts] [--partie=mesures|niveaux|gouts|dispositif-<losange|carre|trois|deux>]
//
// (sans --partie, les sept parties tournent, trois à la fois, chacune dans son processus)
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import * as Gst from '../src/lib/jeu/sim/gestes.js';
import * as Car from '../src/lib/jeu/sim/caractere.js';
import * as Eff from '../src/lib/jeu/sim/effectif.js';
import * as Tac from '../src/lib/jeu/sim/tactique.js';
import * as Lig from '../src/lib/jeu/joueurs-ligue.js';
import * as Cst from '../src/lib/jeu/sim/constantes.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { creerMonde, demarrer, pas, empreinte }: Any = Mon;
const { porteur }: Any = Gst;
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PARTIE = process.argv.find((a) => a.startsWith('--partie='))?.slice(9) ?? '';
if (!PARTIE) void (async () => {
  // (trois à la fois : la machine a quatre cœurs)
  const file = ['mesures', 'niveaux', 'gouts', ...(Tac as Any).ORDRE_DISPOSITIFS.map((d: string) => `dispositif-${d}`)], codes: number[] = [];
  const ouvrier = async () => {
    for (let p = file.shift(); p; p = file.shift()) codes.push(await new Promise<number>((fini) => {
      let sortie = '';
      const q = spawn(process.execPath, [...process.execArgv, new URL(import.meta.url).pathname, `--partie=${p}`, ...process.argv.slice(2)], { stdio: ['ignore', 'pipe', 'inherit'] });
      q.stdout.on('data', (d) => { sortie += d; });
      q.on('close', (c) => { process.stdout.write(sortie); fini(c ?? 1); });
    }));
  };
  await Promise.all([ouvrier(), ouvrier(), ouvrier()]);
  console.log(codes.some(Boolean) ? '\nDes ÉCHECS.' : '\nTout est vert.');
  process.exit(codes.some(Boolean) ? 1 : 0);
})();
(Clp as Any).chargerMesures(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/mesures.pak')));
// (22/12 : 72 matchs pour les goûts : à 24, quarante frappes et vingt tacles par camp, le hasard suffisait à cacher la différence)
const N = Number(process.argv.find((a) => a.startsWith('--matchs='))?.slice(9) ?? (PARTIE === 'gouts' || PARTIE.startsWith('dispositif-') ? 72 : 24));
const REF = /REF = '([0-9a-f]+)'/.exec(fs.readFileSync(path.join(RACINE, 'tools/jeu-banc-manettes.ts'), 'utf8'))?.[1];
let echecs = 0;
const verifier = (nom: string, ok: boolean, detail: string) => { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${detail}`); if (!ok) echecs++; };
const CLES = Car.CLES as string[], MOY: Any = Car.MOYENNE;
const carte = (plus: Record<string, number> = {}) => Object.fromEntries(CLES.map((c) => [c, MOY[c] + (plus[c] ?? 0)]));
const equipe = (c: Any) => Array.from({ length: 7 }, () => c);
const jouer = (o: Any, chaque: ((m: Any) => void) | null = null, max = 400) => {
  const m = creerMonde({ humains: [false, false], aides: [0, 0], duree: 90, ...o });
  demarrer(m, { intro: false });
  while (m.phase !== 'fin' && m.t < max) { pas(m, null); chaque?.(m); m.evts.length = 0; }
  return m;
};
const ecart = (l: number[]) => { const a = l.reduce((x, y) => x + y, 0) / l.length; return Math.sqrt(l.reduce((x, y) => x + (y - a) ** 2, 0) / l.length); };

// ── sans fiches, rien n'a changé ──
if (PARTIE === 'mesures') {
  const m = creerMonde({ graine: 7, duree: 150, humains: [false, false], aides: [0, 0] });
  demarrer(m, { intro: false });
  for (let i = 0; i < 18000; i++) { pas(m); m.evts.length = 0; }
  verifier('sans fiches, le match d\'avant', empreinte(m) === REF, `graine 7 : ${empreinte(m)} (attendu ${REF})`);
}

// ── VIT : 0 → 3 s, arrêté puis stick à fond ──
const courir = (c: Any) => {
  const m = creerMonde({ graine: 3, humains: [true, false], aides: [1, 0], presents: [4], equipes: [equipe(c), equipe(c)] });
  demarrer(m, { intro: false });
  const j = m.joueurs[4]; j.p.x = 0; j.p.z = 13; m.balle.p.x = 8; m.balle.possesseur = null;
  const it = { dx: 0, dz: -1, allure: 1, sprint: 1 };
  for (let i = 0; i < 360; i++) pas(m, [it, null]);
  return { d: 13 - j.p.z, v: Math.hypot(j.v.x, j.v.z) };
};
if (PARTIE === 'mesures') {
  const a = courir(carte({ VIT: 8 })), b = courir(carte()), c = courir(carte({ VIT: -8 }));
  verifier('VIT : la course', a.d - c.d > 1.2 && a.d > b.d && b.d > c.d, `en 3 s, ${a.d.toFixed(1)} m avec 8 points de plus, ${b.d.toFixed(1)} m à la moyenne, ${c.d.toFixed(1)} m avec 8 de moins ; pointe ${a.v.toFixed(2)}, ${b.v.toFixed(2)}, ${c.v.toFixed(2)} m/s`);
}

// ── TIR et PAS : la même frappe, la même passe, 120 fois ──
const lancer = (c: Any, action: Any) => {
  const angles: number[] = [], forces: number[] = [];
  for (let g = 1; g <= 120; g++) {
    const m = creerMonde({ graine: g, humains: [true, false], aides: [0.5, 0], presents: [4, 2], equipes: [equipe(c), equipe(c)] });
    demarrer(m, { intro: false });
    const j = m.joueurs[4], o = m.joueurs[2], b = m.balle;
    j.p.x = 0; j.p.z = -4; j.cap = Math.PI; b.p.x = 0; b.p.z = -4.4; b.possesseur = 4; o.p.x = -3; o.p.z = -11;
    for (let i = 0; i < 120; i++) {
      pas(m, [{ dx: 0, dz: 0, allure: 0, sprint: 0, action: i === 5 ? action : null }, null]);
      const e = m.evts.find((x: Any) => x.type === 'passe' || x.type === 'tir' || x.type === 'frappe'); m.evts.length = 0;
      if (e) { angles.push((Math.atan2(b.v.x, -b.v.z) * 180) / Math.PI); forces.push(Math.hypot(b.v.x, b.v.y, b.v.z)); break; }
    }
  }
  return { n: angles.length, s: ecart(angles), v: forces.reduce((x, y) => x + y, 0) / (forces.length || 1) };
};
if (PARTIE === 'mesures') {
  const tir = { type: 'frappe', p: 0.7, dx: 0.12, dz: -1, commande: 'frappe' };
  const a = lancer(carte({ TIR: 8 }), tir), c = lancer(carte({ TIR: -8 }), tir);
  verifier('TIR : la frappe', a.n > 100 && c.s / a.s > 1.5 && a.v > c.v * 1.06, `dispersion ${a.s.toFixed(1)}° avec 8 points de plus, ${c.s.toFixed(1)}° avec 8 de moins ; ${a.v.toFixed(1)} et ${c.v.toFixed(1)} m/s (${a.n} frappes)`);
  const passe = { type: 'passe', p: 0.5, dx: -0.4, dz: -1, commande: 'passe' };
  const p = lancer(carte({ PAS: 8 }), passe), q = lancer(carte({ PAS: -8 }), passe);
  verifier('PAS : la passe', p.n > 100 && q.s / p.s > 1.4, `dispersion ${p.s.toFixed(2)}° et ${q.s.toFixed(2)}° (${p.n} passes)`);
}

// ── deux équipes pareilles, une plus forte ──
if (PARTIE === 'niveaux') {
  const G = [0, 0, 0], B = [0, 0], F = [0, 0, 0], BF = [0, 0], c = carte();
  const tout = (n: number) => equipe(carte(Object.fromEntries(CLES.map((k) => [k, n]))));
  for (let g = 1; g <= N; g++) {
    const m = jouer({ graine: g, equipes: [equipe(c), equipe(c)] });
    G[m.score[0] > m.score[1] ? 0 : m.score[0] < m.score[1] ? 1 : 2]++; B[0] += m.score[0]; B[1] += m.score[1];
    const f = jouer({ graine: 100 + g, equipes: g % 2 ? [tout(8), tout(-8)] : [tout(-8), tout(8)] }), s = g % 2 ? f.score : [f.score[1], f.score[0]];
    F[s[0] > s[1] ? 0 : s[0] < s[1] ? 1 : 2]++; BF[0] += s[0]; BF[1] += s[1];
  }
  verifier('deux équipes pareilles se valent', Math.abs(G[0] - G[1]) <= N * 0.45, `${N} matchs : ${G[0]} à ${G[1]}, ${G[2]} nuls ; ${B[0]} buts à ${B[1]}`);
  verifier('la plus forte gagne plus souvent, pas toujours', F[0] > F[1] * 1.5 && BF[0] > BF[1] * 1.3 && F[0] < N, `16 points d'écart partout : ${F[0]} victoires, ${F[1]} défaites, ${F[2]} nuls ; ${BF[0]} buts à ${BF[1]}`);
}

// ── les goûts : deux buteurs et deux dribbleurs dans la même équipe ; en face, deux murs et deux passeurs ──
if (PARTIE === 'gouts') {
  const tir = [0, 0], dri = [0, 0], tac = [0, 0], prise = [0, 0], c = carte();
  const buteur = carte({ TIR: 8, DRI: -5, PAS: -3 }), dribbleur = carte({ DRI: 8, TIR: -5, PAS: -3 }), mur = carte({ DEF: 8, TIR: -4, DRI: -4 }), passeur = carte({ DEF: -6, PAS: 4, VIT: 2 });
  for (let g = 1; g <= N; g++) {
    const E = g % 2 ? [[c, buteur, dribbleur, buteur, dribbleur, c, c], [c, mur, passeur, mur, passeur, c, c]] : [[c, dribbleur, buteur, dribbleur, buteur, c, c], [c, passeur, mur, passeur, mur, c, c]];
    jouer({ graine: 200 + g, equipes: E }, (m) => {
      for (const e of m.evts) {
        const j = e.j != null ? m.joueurs[e.j] : null; if (!j || j.gardien) continue;
        const q = (j.i % 5) % 2 === g % 2 ? 0 : 1;
        if (j.e === 0 && e.type === 'frappe') tir[q]++;
        if (j.e === 0 && e.type === 'dribble') dri[q]++;
        if (j.e === 1 && /^tacle(Balle|Contre|Jambes)$/.test(e.type)) { tac[q]++; if (e.type === 'tacleBalle') prise[q]++; }
      }
    });
  }
  verifier('un buteur frappe plus', tir[0] > tir[1] * 1.25, `${tir[0]} frappes pour les deux buteurs, ${tir[1]} pour les deux dribbleurs (${N} matchs)`);
  verifier('un dribbleur dribble plus', dri[1] > dri[0] * 1.25, `${dri[1]} dribbles pour les dribbleurs, ${dri[0]} pour les buteurs`);
  verifier('un mur tacle plus', tac[0] > tac[1] * 1.15, `${tac[0]} tacles au contact pour les deux murs (${prise[0]} ballons pris), ${tac[1]} pour les autres (${prise[1]})`);
}

// ── le souffle ──
if (PARTIE === 'mesures') {
  const E = (Lig as Any).tirerEquipes(5).map((e: Any[]) => e.map((j) => j.stats)), fin: number[] = [], mi: number[] = [];
  for (let g = 1; g <= 6; g++) {
    let vu = false;
    const m = jouer({ graine: g, duree: 180, equipes: E }, (mm) => { if (!vu && mm.reste < 90) { vu = true; for (const j of mm.joueurs) if (!j.gardien) mi.push(j.souffle); } });
    for (const j of m.joueurs) if (!j.gardien) fin.push(j.souffle);
  }
  const a = (l: number[]) => l.reduce((x, y) => x + y, 0) / l.length;
  verifier('le souffle', a(mi) > 0.6 && a(mi) < 0.9 && a(fin) > 0.35 && a(fin) < 0.75 && Math.min(...fin) >= 0, `sans pause ni changement, ${a(mi).toFixed(2)} après 1 min 30 (de ${Math.min(...mi).toFixed(2)} à ${Math.max(...mi).toFixed(2)}), ${a(fin).toFixed(2)} à la fin (de ${Math.min(...fin).toFixed(2)} à ${Math.max(...fin).toFixed(2)})`);
}

// ── la mi-temps, les changements, les ordres ──
if (PARTIE === 'mesures') {
  const E = (Lig as Any).tirerEquipes(11).map((e: Any[]) => e.map((j) => j.stats));
  const faire = (humains: boolean[], quand: number[]) => {
    const m = creerMonde({ graine: 11, duree: 60, humains, aides: [1, 1], equipes: E, miTemps: true });
    demarrer(m, { intro: false });
    let mt = 0, tMi = 0, reste = 0, place = 0, engage = -1, dureeMi = 0, chg = 0;
    const attente = { dx: 0, dz: 0, allure: 0, sprint: 0 };
    while (m.phase !== 'fin' && m.t < 200) {
      const dit = (e: number) => ({ ...attente, ordres: m.phase === 'mitemps' && Math.abs(m.phaseT - quand[e]) < Cst.PAS * 0.6 ? [{ changement: [2, 5] }, { dispositif: 'carre' }, { pret: true }] : [] });
      const avant = m.phase;
      pas(m, [humains[0] ? dit(0) : null, humains[1] ? dit(1) : null]);
      for (const e of m.evts) { if (e.type === 'mitemps') { mt++; tMi = m.t; reste = m.reste; } if (e.type === 'changement') chg++; if (e.type === 'engagement' && e.periode === 2) { engage = m.balle.possesseur; dureeMi = m.t - tMi; } }
      m.evts.length = 0;
      if (avant === 'mitemps' && m.phase === 'engagement') place = 1;
    }
    return { m, mt, reste, place, engage, dureeMi, chg };
  };
  const ia = faire([false, false], [0, 0]), un = faire([true, false], [9, 0]), deux = faire([true, true], [4, 7]), bis = faire([true, true], [4, 7]);
  // (24/12 : le retour des deux coéquipiers, filmé de près (sim/pause.js), puis cinq secondes de tableau)
  verifier('la mi-temps', ia.mt === 1 && Math.abs(ia.reste - 30) < 6 && ia.engage === 9 && ia.dureeMi > 4.9 && ia.dureeMi < 12, `une seule, à ${ia.reste.toFixed(1)} s de la fin d'un match de 60 s, ${ia.dureeMi.toFixed(1)} s sans humain, engagement du joueur ${ia.engage}`);
  verifier('elle attend celui qui joue, puis les deux', Math.abs(un.dureeMi - 9) < 0.1 && Math.abs(deux.dureeMi - 7) < 0.1, `seul, prêt à 9 s : ${un.dureeMi.toFixed(1)} s ; à deux, prêts à 4 et 7 s : ${deux.dureeMi.toFixed(1)} s`);
  verifier('un changement et un dispositif par ordre', un.m.effectif[0].place[2] === 5 && un.m.effectif[0].place[5] === 2 && un.m.tactique[0].dispositif === 'carre' && un.m.joueurs[2].k.vite === (Car as Any).caractere(E[0][5]).vite, `places ${un.m.effectif[0].place.join(' ')}, ${un.m.tactique[0].dispositif}`);
  verifier('deux appareils, le même match', empreinte(deux.m) === empreinte(bis.m), `${empreinte(deux.m)} = ${empreinte(bis.m)}`);
  verifier('échanges refusés', !(Eff as Any).changement(un.m, 0, 5, 6) && !(Eff as Any).changement(un.m, 0, 2, 9) && !(Eff as Any).changement(un.m, 0, 3, 3), 'banc contre banc, place inconnue, soi-même');
}

// ── les dispositifs ──
// (22/12) Un dispositif se voit si, quand l'équipe tient la balle, les trois coéquipiers du porteur sont plus près de ses places que
// de celles des trois autres. Tout se compare sur les mêmes images : avant, on comparait des moyennes prises sur des matchs
// différents, et leur hasard (0,5 à 1,5 m) valait presque l'écart cherché.
// (22/12, passes dessinées) un passeur ne s'arrête plus pour donner sa balle, il finit 0,6 m plus loin : le 2-2 est à 0,30 m du 1-1-2
// au lieu de 0,44, à 0,05 près sur 20 matchs. Deux fois plus de matchs, et 0,15 m d'écart au moins (0,25 sur 12 matchs avant).
// (24/12) et 72 : sur 24, l'écart allait de 0,13 à 0,41 d'une retouche du gardien à l'autre ; sur 72, 0,19 et 0,21.
if (PARTIE.startsWith('dispositif-')) {
  const T = Tac as Any, id = PARTIE.slice(11), n = Math.max(6, N);
  const POSTES = ['fixo', 'aileBalle', 'aileFaible', 'pivot'], loin: Record<string, number> = Object.fromEntries(T.ORDRE_DISPOSITIFS.map((d: string) => [d, 0]));
  /** La plus courte distance moyenne (m) de trois joueurs à trois des quatre places. */
  const ecartAux = (js: Any[], P: Any[]) => {
    let b = Infinity;
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) for (let z = 0; z < 4; z++) {
      if (x === y || y === z || x === z) continue;
      b = Math.min(b, [x, y, z].reduce((s, q, i) => s + Math.hypot(P[q].x - js[i].p.x, P[q].z - js[i].p.z), 0) / 3);
    }
    return b;
  };
  let k = 0, pris = 0, mis = 0;
  for (let g = 1; g <= n; g++) {
    const e = g % 2, m = creerMonde({ graine: 300 + g, humains: [false, false], aides: [0, 0], duree: 90 });
    m.tactique[e].dispositif = id; demarrer(m, { intro: false });
    for (let i = 0; m.phase !== 'fin' && m.t < 200; i++) {
      pas(m, null); m.evts.length = 0;
      const p = porteur(m);
      // (dix fois par seconde ; l'équipe tient la balle depuis 2 s, au milieu du terrain)
      if (i % 12 || m.phase !== 'jeu' || !p || p.gardien || p.e !== e || m.possession.e !== e || m.t - m.possession.t < 2 || Math.abs(p.p.z) > 7) continue;
      const js = m.joueurs.filter((j: Any) => j.e === e && !j.gardien && j !== p);
      for (const d of T.ORDRE_DISPOSITIFS) {
        m.tactique[e].dispositif = d;
        loin[d] += ecartAux(js, POSTES.map((q) => T.placePoste(m, e, q, p.p.x, T.av(e, p.p.z))));
      }
      m.tactique[e].dispositif = id; k++;
    }
    pris += m.score[1 - e]; mis += m.score[e];
  }
  const E = T.ORDRE_DISPOSITIFS.map((d: string) => [d, loin[d] / (k || 1)] as [string, number]), sien = loin[id] / (k || 1), autre = Math.min(...E.filter((x: Any) => x[0] !== id).map((x: Any) => x[1]));
  verifier(`${T.DISPOSITIFS[id].nom} se voit`, autre > sien + 0.15, `à ${sien.toFixed(2)} m de leurs places en moyenne, et de celles des autres dispositifs : ${E.filter((x: Any) => x[0] !== id).map((x: Any) => `${T.DISPOSITIFS[x[0]].nom} ${x[1].toFixed(2)} m`).join(', ')} (${(k / 10).toFixed(0)} s de possession)`);
  verifier(`${T.DISPOSITIFS[id].nom} n'écrase pas les autres`, Math.abs(mis - pris) <= n * 0.9, `${n} matchs contre le losange, ${mis} buts à ${pris}`);
}
if (PARTIE) process.exit(echecs ? 1 : 0);
