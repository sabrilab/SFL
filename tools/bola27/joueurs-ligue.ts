// La table des vrais joueurs de Bola 27 (src/lib/jeu/joueurs-ligue.js), refaite d'après la ligue (22/12/2026).
//
//   npx tsx tools/bola27/joueurs-ligue.ts <joueurs.txt> <votes.txt>            → écrit les lignes de TABLE à l'écran
//   npx tsx tools/bola27/joueurs-ligue.ts <joueurs.txt> <votes.txt> --compare  → dit ce qui change dans la table du dépôt
//
// Les deux fichiers viennent de la base, en lecture seule, et ne se versionnent JAMAIS : le dépôt est public, et ils portent
// les feuilles de match de chacun. Seuls les noms affichés, les postes et les six stats entrent dans le jeu.
//
//   joueurs.txt, une ligne par joueur : nom de la saison | nom affiché | poste | VIT,TIR,PAS,DRI,DEF,PHY de départ (vide : 75) |
//     ses journées, séparées par des espaces, chacune J.buts.passes.arrêts.interceptions.F, où F = P (présent) ou A, puis
//     m (MVP), i (impact), d (défensive), r (retard), n (pas de résultat), x (extra time)
//     → saison.data (entries), profiles et fiches (nom affiché, poste) ; consentements : la DERNIÈRE ligne de chacun, et
//       seulement ceux dont hors_app vaut vrai. Sabri n'y est pas (joueur caché), ni les invités (X1 à X4), ni les comptes d'essai.
//   votes.txt, sur une ligne : les titres élus au vote, « J.impact.nom ; J.def.nom ; … » (votes_figures, les journées votées)
//
// La mise à jour officielle est celle de l'app (src/lib/sfl/saisie/evolution.ts) : après J4, J8, J12… Un nouveau joueur qui
// a sa vraie tête dans public/jeu/tetes/joueurs/index.json garde sa clé dans TETES.
import fs from 'node:fs';
import { evoluer } from '../../src/lib/sfl/saisie/evolution';
import { ovr } from '../../src/lib/sfl/engine';
import { JOUEURS } from '../../src/lib/jeu/joueurs-ligue.js';

const [fJoueurs, fVotes] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!fJoueurs || !fVotes) { console.error('npx tsx tools/bola27/joueurs-ligue.ts <joueurs.txt> <votes.txt> [--compare]'); process.exit(1); }
const CLES = ['VIT', 'TIR', 'PAS', 'DRI', 'DEF', 'PHY'] as const;
const TETES = new Set(['Zakary', 'Ilyes', 'Jouneid', 'Sidali']);

const joueurs = fs.readFileSync(fJoueurs, 'utf8').trim().split('\n').map((l) => {
  const [nom, affiche, poste, base, jours] = l.split('|');
  return { nom, affiche, poste: poste === '—' || !poste ? 'MC' : poste, base: base ? base.split(',').map(Number) : CLES.map(() => 75), jours: (jours ?? '').split(' ').filter(Boolean) };
});
const elus = new Set(fs.readFileSync(fVotes, 'utf8').trim().split(' ; '));
const votees = new Set([...elus].map((v) => Number(v.split('.')[0])));

const entries = joueurs.flatMap((p) => p.jours.map((x) => {
  const [j, buts, passes, arrets, interceptions, f] = x.split('.');
  const J = Number(j), titre = (c: string, lettre: string) => (votees.has(J) ? elus.has(`${J}.${c}.${p.nom}`) : f.includes(lettre));
  return {
    j: J, player: p.nom, team: 'x', statut: f[0] === 'P' ? 'Présent' : 'Absent', result: f.includes('n') ? null : 'V', sflTime: false,
    buts: Number(buts), passes: Number(passes), arrets: Number(arrets), interceptions: Number(interceptions), cleanSheet: false,
    mvp: f.includes('m'), impact: titre('impact', 'i'), def: titre('def', 'd'), retard: f.includes('r'), extraTime: f.includes('x'),
  };
}));
const derniere = Math.max(...entries.map((e) => e.j));
const journees = Array.from({ length: derniere }, (_, k) => ({ j: k + 1, date: '', sflTime: false }));
const bases = new Map(joueurs.map((p) => [p.nom, Object.fromEntries(CLES.map((c, i) => [c, p.base[i]]))]));
type Saison = Parameters<typeof evoluer>[0];
type Depart = Parameters<typeof evoluer>[1];
const ev = evoluer({ numero: 1, journees, entries, roster: [] } as unknown as Saison, ((n: string) => bases.get(n)!) as unknown as Depart);

const lignes = joueurs
  .map((p) => ({ ...p, s: (ev.joueurs.get(p.nom)?.officielles ?? bases.get(p.nom)!) as Record<(typeof CLES)[number], number> }))
  .sort((a, b) => ovr(b.s as never) - ovr(a.s as never));

console.error(`mise à jour officielle après la J${ev.calendrier.derniereApresJ}, ${lignes.length} joueurs`);
if (process.argv.includes('--compare')) {
  const avant = new Map((JOUEURS as { nom: string; stats: Record<string, number> }[]).map((j) => [j.nom, j.stats]));
  let n = 0;
  for (const p of lignes) {
    const a = avant.get(p.affiche), change = !a ? 'nouveau' : CLES.filter((c) => a[c] !== p.s[c]).map((c) => `${c} ${a[c]} → ${p.s[c]}`).join(', ');
    if (change) { n++; console.log(`${p.affiche} : ${change}`); }
    avant.delete(p.affiche);
  }
  for (const nom of avant.keys()) { n++; console.log(`${nom} : n'y est plus`); }
  console.log(n ? `${n} lignes changent` : 'la table du dépôt est à jour');
} else {
  const q = (s: string) => `'${s.replace(/'/g, "\\'")}'`;
  for (const p of lignes) console.log(`  [${q(p.affiche)}, '${p.poste}', ${CLES.map((c) => p.s[c]).join(', ')}${TETES.has(p.nom) ? `, '${p.nom}'` : ''}],`);
}
