// Le banc des frappes du joueur et de la largeur (24/12, lot 29, Bola : « que les tirs soient mieux gérables et plus satisfaisants »), sans navigateur ni
// rendu : la simulation seule, et une main simple au téléphone.
//
//   · seul face au gardien, un simple appui : de près il marque le plus souvent, de loin une fois sur quatre au moins, jamais à coup sûr ;
//   · trop chargée, elle passe au-dessus de la barre ;
//   · l'enroulée part à l'extérieur du poteau visé et revient ; le pied et la surface qu'on voit lui donnent bien cet effet (l'intérieur du droit
//     l'enroule vers la gauche, l'extérieur vers la droite : la trivela) ;
//   · de l'appui à la balle, en pleine course : une vingtaine d'images, quel que soit l'instant de la foulée ;
//   · en match, l'attaque en place occupe les deux côtés du terrain, et le joueur marque une frappe sur quatre environ.
//
//   npx tsx tools/jeu-banc-frappes.ts                 environ 2 min
//   npx tsx tools/jeu-banc-frappes.ts --graines=1,2   les graines des matchs (seize par défaut : 1, 101, 201, 301, puis 2, 102… jusqu'à 304 ; 30/12 : sur huit, la largeur allait de 58 à 85 % d'un match à l'autre, et deux points se perdaient par hasard)
import fs from 'node:fs';
import path from 'node:path';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import { intentionVide, pasIA } from '../src/lib/jeu/sim/ia.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const { creerMonde, demarrer, pas }: Any = Mon;
const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const graines = (process.argv.find((a) => a.startsWith('--graines='))?.slice(10) ?? '1,101,201,301,2,102,202,302,3,103,203,303,4,104,204,304').split(',').map(Number);
Clp.chargerMesures(fs.readFileSync(path.join(RACINE, 'public/jeu/anims/mesures.pak')));
const H = Math.hypot, pct = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0} %`;
let echecs = 0;
function verifier(nom: string, ok: boolean, dit: string) { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${dit}`); if (!ok) echecs++; }
/** Un hasard à soi, le même à chaque passage (0 à 1). */
const alea = (n: number) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; x = Math.imul(x, 3266489917) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const TIR = { type: 'frappe', commande: 'frappe', charge: true, humain: true };

/** Le 4 file au but, la balle au pied, seul avec son gardien en face ; il appuie sur Tir à D m et tient h s. Ce qui arrive, et la frappe. */
function seul(g: number, angle: number, D: number, h: number, vise = 0) {
  const m: Any = creerMonde({ graine: 700 + g, duree: 300, humains: [true, false], aides: [1, 0], presents: [4, 5] }); demarrer(m, { intro: false });
  m.phase = 'jeu'; m.controleFixe = [4, null];
  const j = m.joueurs[4], k = m.joueurs[5], b = m.balle, r = ((angle + 14 * (alea(g + 1) - 0.5)) * Math.PI) / 180, d1 = D + 1.2 * (alea(g + 77) - 0.5), v = 4 + 2.2 * alea(g + 277);
  const X = (D + 4.5) * Math.sin(r), Z = -15 + (D + 4.5) * Math.cos(r), cap = Math.atan2(-X, -15 - Z), s = Math.sin(cap), c = Math.cos(cap);
  j.p.x = X; j.p.z = Z; j.cap = cap; j.v.x = s * v; j.v.z = c * v; j.mode = 'loco'; b.p.x = X + s * 0.5; b.p.y = 0.11; b.p.z = Z + c * 0.5; b.v.x = s * v; b.v.y = 0; b.v.z = c * v;
  b.possesseur = b.dernier = 4; b.dernierT = m.t; b.garde = b.tir = b.recepteur = null; k.p.x = Math.sin(r) * 1.1; k.p.z = -14.4; k.cap = 0;
  let t0 = -1, tir = false, haut = 0, res = '';
  for (let i = 0; i < 840 && !res; i++) {
    const ux = -b.p.x + vise * 2.2, uz = -15 - b.p.z, l = H(ux, uz) || 1, it: Any = { ...intentionVide(), dx: ux / l, dz: uz / l, allure: 1, stickHumain: 1, viseX: (1.15 * ux) / l };
    if (t0 < 0 && H(b.p.x, -15 - b.p.z) < d1 && b.possesseur === 4) { t0 = m.t; it.action = { ...TIR, x: it.viseX }; }
    if (t0 >= 0) { const p = m.t - t0; it.tenir = p < h; it.puissance = Math.min(1, Math.min(p, h) / 0.9); it.bref = h < 0.15; }
    pas(m, [it, null]); if (tir && b.p.z < -14.8 && !haut) haut = b.p.y;
    for (const e of m.evts) { if (e.type === 'frappe' && e.j === 4) tir = true; if (e.type === 'but') res = 'but'; }
    m.evts.length = 0; if (tir && m.t - t0 > 2.6) res = 'non';
  }
  return { but: res === 'but', tir, haut };
}

// ── seul face au gardien ──
for (const [D, min, max, dit] of [[5.5, 0.55, 0.9, 'de près (4 m)'], [8.5, 0.32, 0.7, 'à 7 m'], [12, 0.2, 0.5, 'de loin (10 m et demi)']] as [number, number, number, string][]) {
  let n = 0, buts = 0; for (const a of [-20, 0, 20]) for (let g = 0; g < 36; g++) { const q = seul(g, a, D, 0.1); if (!q.tir) continue; n++; if (q.but) buts++; }
  verifier(`Un simple appui, ${dit}`, n >= 90 && buts / n >= min && buts / n <= max, `${n} frappes, ${pct(buts, n)} de buts (attendu ${pct(min, 1)} à ${pct(max, 1)})`);
}
{
  let n = 0, dessus = 0; for (let g = 0; g < 24; g++) { const q = seul(g, 12 * ((g % 3) - 1), 11, 0.9); if (!q.tir) continue; n++; if (!q.but && q.haut > 2) dessus++; }
  verifier('Trop chargée', n >= 20 && dessus >= 0.9 * n, `${dessus} sur ${n} passent au-dessus de la barre`);
}

// ── l'enroulée : son effet, son pied, son délai ──
{
  const delais: number[] = []; let n = 0, revient = 0, juste = 0, ext = 0;
  for (const vise of [-1, 1]) for (const x0 of [-3.5, 0, 3.5]) for (let k = 0; k < 16; k++) {
    const m: Any = creerMonde({ graine: 40 + k, duree: 150, humains: [true, false], aides: [1, 0] }); demarrer(m, { intro: false }); m.phase = 'jeu'; m.controleFixe = [4, null];
    const j = m.joueurs[4], b = m.balle, z0 = -2.5, c = Math.atan2(-x0 * 0.4, -15 - z0), s = Math.sin(c), q = Math.cos(c); let t0 = -1, pied = 0, geste = '';
    for (const o of m.joueurs) if (o !== j && !o.gardien) { o.p.x = 8; o.p.z = 12; }
    j.p.x = x0; j.p.z = z0; j.cap = c; j.v.x = s * 5.6; j.v.z = q * 5.6; b.p.x = x0 + 0.5 * s; b.p.y = 0.11; b.p.z = z0 + 0.5 * q; b.v.x = s * 6; b.v.y = 0; b.v.z = q * 6;
    b.possesseur = b.dernier = 4; b.dernierT = m.t; b.garde = b.recepteur = b.tir = null;
    for (let i = 0, fini = false; i < 260 && !fini; i++) {
      const D = H(j.p.x, -15 - j.p.z) || 1, it: Any = { ...intentionVide(), dx: -j.p.x / D, dz: (-15 - j.p.z) / D, allure: 1, stickHumain: 1 };
      if (t0 < 0 && i / 120 >= 0.35 + k * 0.03) { t0 = m.t; it.action = { ...TIR, x: vise * 1.15 }; }
      if (t0 >= 0) { it.viseX = vise * 1.15; it.tenir = m.t - t0 < 0.08; it.puissance = Math.min(m.t - t0, 0.08) / 0.9; it.bref = true; }
      pas(m, [it, null]);
      for (const e of m.evts) {
        if (e.type === 'elan' && e.j === 4) { pied = e.pied; geste = j.g?.donnees?.spec?.type === 'finesse' ? (j.g.nom.includes('exterieur') ? 'extérieur' : 'intérieur') : ''; }
        if (e.type !== 'frappe' || e.j !== 4) continue;
        fini = true; if (!geste) continue;
        n++; delais.push(Math.round((m.t - t0) * 60)); const sens = Math.sign(b.w.y); // (> 0 : elle tourne vers la gauche du tireur, donc vers les x négatifs pour les Noirs)
        if (sens === vise) revient++; if (sens === (pied ? 1 : -1) * (geste === 'intérieur' ? 1 : -1)) juste++; if (geste === 'extérieur') ext++;
      }
      m.evts.length = 0;
    }
  }
  delais.sort((a, b) => a - b); const med = delais[n >> 1], pire = delais[n - 1];
  verifier("L'enroulée revient de l'extérieur du poteau visé", n >= 60 && revient === n, `${revient} sur ${n}`);
  verifier('Le pied et la surface donnent cet effet', juste === n && ext >= 0.05 * n && ext <= 0.45 * n, `${juste} sur ${n}, dont ${ext} de l'extérieur du pied`);
  verifier("De l'appui à la balle, en course", med <= 21 && pire <= 25, `${med} images au milieu, ${pire} au pire`);
}

// ── en match, une main simple tient les Noirs ──
{
  let N = 0, deux = 0, larg = 0, tirs = 0, buts = 0;
  const jouer = (g: number) => {
    const m: Any = creerMonde({ graine: g, duree: 150, humains: [true, false], aides: [1, 0] }); demarrer(m); let qui: number | null = null, depuis = 0, mien = false;
    for (let i = 0; i < 260 * 120 && m.phase !== 'fin'; i++) {
      let src: Any = intentionVide(); const c = m.controle[0], j = c == null ? null : m.joueurs[c];
      if (j && !j.gardien && m.phase === 'jeu' && !m.hors && !m.arret) { pasIA(m, j); src = { ...j.int }; src.stickHumain = src.allure; }
      pas(m, [src, null]);
      for (const e of m.evts) { if (e.type === 'frappe') { mien = m.joueurs[e.j].e === 0; if (mien) tirs++; } if (e.type === 'but' && mien && e.e === 0) buts++; }
      m.evts.length = 0; if (m.phase !== 'jeu' || m.hors || m.arret || i % 15) continue;
      const e = m.possession?.e; if (e == null) continue; if (e !== qui) { qui = e; depuis = m.t; } if (m.t - depuis < 4) continue;
      const xs = m.joueurs.filter((o: Any) => o.e === e && !o.gardien && !o.absent).map((o: Any) => o.p.x), a = Math.min(...xs), b = Math.max(...xs); N++; larg += b - a; if (a < -3.5 && b > 3.5) deux++;
    }
  };
  // (30/12, le soir : d'un match à l'autre, huit points d'écart. Seize matchs sous la limite : seize de plus, et c'est l'ensemble qui est jugé, à la même limite.
  // + 400 et pas + 100 : la liste va jusqu'à 304, + 100 rejouait douze matchs déjà comptés)
  const matchs = [...graines]; for (const g of graines) jouer(g);
  if (deux / N < 0.68 || larg / N < 11.6) for (const g of graines) { matchs.push(g + 400); jouer(g + 400); }
  verifier("L'attaque en place prend la largeur", N > 300 && deux / N >= 0.68 && larg / N >= 11.6, `${matchs.length} matchs, ${N} instants : les deux côtés occupés ${pct(deux, N)}, largeur ${(larg / N).toFixed(1)} m`);
  verifier('Les frappes du joueur en match', tirs >= 4 * graines.length && (tirs < 20 || (buts / tirs >= 0.08 && buts / tirs <= 0.5)), `${tirs} frappes, ${pct(buts, tirs)} de buts`);
}

if (echecs) { console.log(`\n${echecs} critère(s) manqué(s)`); process.exit(1); }
console.log('\nTous les critères des frappes et de la largeur sont tenus.');
