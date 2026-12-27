// Vérifie les points des votes de la saison (votes.ts, avecPointsDesVotes ; Bola, 27/12) :
// cachés tant que la J12 attend, puis la moitié des votes sans la carte, arrondie
// au-dessus, une seule fois, sans rien compter comme un dimanche joué ; et leur message.
// npx tsx tools/points-des-votes-check.ts
import assert from "node:assert/strict";
import { decomposer } from "../src/components/sfl/admin/detail-points";
import { honneurDe } from "../src/lib/sfl/a-l-honneur";
import { exempleDeVotes, texteVotes, votesAAnnoncer, votesALaUne, votesEnEnvoi } from "../src/lib/sfl/annonces-ligue";
import { journeesParJoueur } from "../src/lib/sfl/blessures";
import { dimanchesDe } from "../src/lib/sfl/fiche-joueur";
import { figer } from "../src/lib/sfl/revelation";
import { computeJournees, computeStandings, FINALE_DEVOILEE, FINALE_PEPITE, pointsPepite } from "../src/lib/sfl/saisie/engine";
import type { MatchEntry, Saison } from "../src/lib/sfl/saisie/types";
import { journeesJoueesPar } from "../src/lib/sfl/sfl-payant";
import { appliquerVotes, pointsDesVotes, voixDeLaSaison, type VoteFigure } from "../src/lib/sfl/votes";

// Un seul interrupteur : on ne dévoile pas sans dater, et l'heure écrite est lisible et passée, sinon le message ne partirait pas avec le reste.
assert.ok(FINALE_DEVOILEE === null || Date.parse(FINALE_DEVOILEE) <= Date.now());
assert.equal(FINALE_PEPITE.enAttente, FINALE_DEVOILEE === null);
assert.equal(FINALE_PEPITE.devoilee, FINALE_DEVOILEE);
assert.deepEqual([0, 1, 2, 3, 5, 6, 7].map(pointsDesVotes), [0, 1, 1, 2, 3, 3, 4]);

const ligne = (j: number, player: string, team: string, x: Partial<MatchEntry> = {}): MatchEntry => ({
  j, player, team, statut: "Présent", result: team.startsWith("Noirs") ? "Victoire" : "Défaite", sflTime: false, buts: 0, passes: 0, cleanSheet: false,
  mvp: false, impact: false, def: false, retard: false, ...x,
});
const equipe = (j: number, noms: string[], team: string) => noms.map((n) => ligne(j, n, team));
const NOIRS = ["N1", "N2", "N3", "N4"];
const BLANCS = ["B1", "B2", "B3", "B4"];
const saison = {
  numero: 1,
  roster: [],
  journees: [
    { j: 11, date: "20 déc.", sflTime: false, mvpAuto: true, finDesMatchs: "2026-12-20T15:00:00.000Z", revelee: "2026-12-20T18:00:00.000Z" },
    { j: 12, date: "27 déc.", sflTime: false, mvpAuto: true, finDesMatchs: "2026-12-27T15:31:00.000Z", revelee: "2026-12-27T18:00:00.000Z" },
  ],
  entries: [
    ...equipe(11, NOIRS, "Noirs 1"), ...equipe(11, BLANCS, "Blancs 1"),
    // B4 ne joue pas la J12.
    ...equipe(12, NOIRS, "Noirs 1"), ...equipe(12, BLANCS.slice(0, 3), "Blancs 1"),
  ],
} as unknown as Saison;
const m = (j: number) => computeJournees(saison).find((x) => x.j === j)!.matches![0].id;
const voter = (j: number, categorie: "impact" | "def", bulletins: Record<string, string>): VoteFigure[] =>
  Object.entries(bulletins).map(([votant, candidat]) => ({ saison: 1, j, categorie, votant, candidat, match_id: m(j), jour: j === 11 ? "2026-12-20" : "2026-12-27" }));
const votes = [
  // J11 : N1 élu Impact 3 à 1 ; B1 élu Impact, B4 perd 1 ; Défensive : B1 et B4 ex æquo (élus), N2 élu 2 voix, N1 perd la sienne.
  ...voter(11, "impact", { B1: "N1", B2: "N1", B3: "N1", B4: "N2", N1: "B1", N2: "B1", N3: "B1", N4: "B4" }),
  ...voter(11, "def", { B1: "N2", B2: "N2", B3: "N1", N1: "B1", N2: "B4" }),
  // J12 : B1 élu Impact 3 à 1 sur B2 ; N1 perd 1 à 2 sur N3.
  ...voter(12, "impact", { N1: "B1", N2: "B1", N3: "B1", N4: "B2", B1: "N3", B2: "N3", B3: "N1" }),
];
const t = new Date("2026-12-28T11:00:00.000Z");
const lire = (s: Saison) => figer(appliquerVotes(s, computeJournees(s), votes, t), t);
const points = (s: Saison) => Object.fromEntries(computeStandings(s).map((p) => [p.name, p.pp]));

// En attente : rien, nulle part.
FINALE_PEPITE.enAttente = true;
const avant = lire(saison);
assert.ok(avant.entries.every((e) => !e.bonusVotes));
assert.equal(votesALaUne(avant, t), false);
assert.equal(votesAAnnoncer(avant, t), null);

// Dévoilé : N1 1 (déf J11) + 1 (impact J12) = 2 → 1 ; N2 1 → 1 ; B4 1 → 1 ; B2 1 → 1 ; B1 et N3, tous gagnants : 0.
FINALE_PEPITE.enAttente = false;
FINALE_PEPITE.devoilee = "2026-12-28T10:00:00.000Z";
const apres = lire(saison);
const voix = voixDeLaSaison(apres, computeJournees(apres), votes, t);
assert.deepEqual([...voix].sort().map(([n, v]) => [n, v.recues, v.sansCarte]), [["B1", 7, 0], ["B2", 1, 1], ["B4", 2, 1], ["N1", 5, 2], ["N2", 3, 1], ["N3", 2, 0]]);
const lignes = apres.entries.filter((e) => e.bonusVotes);
assert.deepEqual(lignes.map((e) => [e.player, e.bonusVotes]).sort(), [["B2", 1], ["B4", 1], ["N1", 1], ["N2", 1]]);
const sans = points({ ...apres, entries: apres.entries.filter((e) => !e.bonusVotes) });
const avecVotes = points(apres);
for (const n of [...NOIRS, ...BLANCS]) assert.equal(avecVotes[n] - sans[n], lignes.find((e) => e.player === n)?.bonusVotes ?? 0, n);
assert.equal(lignes.reduce((s, e) => s + pointsPepite(apres)(e), 0), 4);
// Reposées, jamais additionnées : la même saison, à la référence près.
assert.equal(appliquerVotes(apres, computeJournees(apres), votes, t), apres);
// Ni match, ni présence, ni journée jouée, ni équipe de plus.
assert.equal(computeStandings(apres).find((p) => p.name === "B4")!.matchs, 1);
assert.equal(journeesJoueesPar(apres.entries, "B4"), 1);
assert.deepEqual([...journeesParJoueur(apres.entries).get("B4")!], [11]);
assert.deepEqual(computeJournees(apres), computeJournees({ ...apres, entries: apres.entries.filter((e) => !e.bonusVotes) }));
assert.deepEqual(dimanchesDe(apres, "B4").map((d) => [d.j, d.horsMatch, d.points]), [[12, "Bonus des votes", 1], [11, null, 1 + 1]]);
assert.equal(decomposer(lignes[0]), "votes sans la carte 1");
// L'équipe type et les MVP du jour ne comptent que le jour.
const sansVotes = { ...apres, entries: apres.entries.filter((e) => !e.bonusVotes) } as Saison;
assert.deepEqual(honneurDe(apres, 12).equipeType, honneurDe(sansVotes, 12).equipeType);
assert.deepEqual(honneurDe(apres, 12).mvp, honneurDe(sansVotes, 12).mvp);
// La saison d'après a ses votes, pas ces points.
const saison2 = { ...saison, numero: 2 } as Saison;
assert.ok(appliquerVotes(saison2, computeJournees(saison2), votes.map((v) => ({ ...v, saison: 2 })), t).entries.every((e) => !e.bonusVotes));

// Le message : une demi-heure après, cinq jours, jamais la nuit, à qui en a.
const a = (iso: string) => votesAAnnoncer(apres, new Date(iso));
assert.equal(a("2026-12-28T10:20:00Z"), null);
assert.deepEqual(a("2026-12-28T10:31:00Z"), { cle: "votes-s1" });
assert.equal(a("2026-12-28T21:00:00Z"), null);
assert.equal(a("2026-12-29T07:59:00Z"), null);
assert.deepEqual(a("2026-12-29T08:00:00Z"), { cle: "votes-s1" });
assert.equal(a("2027-01-02T10:00:00Z"), null);
// Pas de clôture tant qu'il a à partir.
assert.deepEqual(["2026-12-28T10:01:00Z", "2026-12-29T09:59:00Z", "2026-12-29T10:00:00Z"].map((x) => votesEnEnvoi(apres, new Date(x))), [true, true, false]);
assert.equal(texteVotes(voix, "B1"), null);
assert.equal(texteVotes(voix, "Personne"), null);
assert.deepEqual(exempleDeVotes(voix), { recues: 7, noms: ["B1"] });
const vrais = new Map([["Adel", { recues: 9, sansCarte: 7 }], ["Selim", { recues: 13, sansCarte: 0 }], ...["Zak yeazy", "Miken", "Isma"].map((n) => [n, { recues: 8, sansCarte: 0 }] as const)] as [string, { recues: number; sansCarte: number }][]);
assert.deepEqual(exempleDeVotes(vrais), { recues: 8, noms: ["Isma", "Miken", "Zak yeazy"] });
assert.deepEqual(texteVotes(vrais, "Adel"), {
  titre: "+4 points Pépite pour tes votes",
  texte: "7 votes reçus cette saison sans avoir la carte. Divisé par 2, arrondi au-dessus. Isma, Miken et Zak yeazy : 8 votes chacun, tous gagnants, donc 0 point.",
});
for (const n of vrais.keys()) {
  const x = texteVotes(vrais, n);
  assert.ok(!x || (x.titre.length <= 60 && x.texte.length <= 180));
}
console.log("points des votes : ok");
