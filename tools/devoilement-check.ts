// Vérifie le dévoilement de la finale à l'heure dite (FINALE_DEVOILEE, saisie/engine.ts) :
// à venir, tout reste caché ; à cet instant, l'app ouverte bascule d'elle-même (points,
// coefficients, titres, points des votes), et le message des votes part 30 min après.
// npx tsx tools/devoilement-check.ts
import assert from "node:assert/strict";
import { devoilementAAnnoncer, heureDuDevoilement, resultatsAAnnoncer, TEXTE_DEVOILEMENT, votesAAnnoncer, votesALaUne, votesEnEnvoi } from "../src/lib/sfl/annonces-ligue";
import { directFinale } from "../src/lib/sfl/direct-finale";
import { dernierBilan, etatDivisions } from "../src/lib/sfl/divisions";
import { figer, libelleRevelation, prochaineTransition, revelationAttendue, titresTombes } from "../src/lib/sfl/revelation";
import { computeJournees, computeStandings, FINALE_PEPITE, finaleEnAttente, pointsPepite, saisonJouee } from "../src/lib/sfl/saisie/engine";
import type { MatchEntry, Saison } from "../src/lib/sfl/saisie/types";
import { appliquerVotes, type VoteFigure } from "../src/lib/sfl/votes";

const HEURE = "2026-12-28T17:00:00.000Z"; // 18 h à Paris
const ligne = (player: string, team: string, x: Partial<MatchEntry> = {}): MatchEntry => ({
  j: 12, player, team, statut: "Présent", result: team.startsWith("Noirs") ? "Victoire" : "Défaite", sflTime: true, buts: 0, passes: 0, cleanSheet: false, mvp: false, impact: false, def: false, retard: false, ...x,
});
const saison = {
  numero: 1,
  roster: [],
  journees: [{ j: 12, date: "27 déc.", heure: "12h00", sflTime: true, mvpAuto: true, finDesMatchs: "2026-12-27T15:31:00.000Z", revelee: "2026-12-27T18:00:00.000Z", votesOuvertsLe: "2026-12-27T22:19:50.457Z" }],
  entries: [
    ligne("N1", "Noirs 1", { buts: 2, passes: 1, mvp: true }), ligne("N2", "Noirs 1", { arrets: 2 }), ligne("N3", "Noirs 1"),
    ligne("B1", "Blancs 1", { buts: 1, pepiteBonus: 3 }), ligne("B2", "Blancs 1", { impact: true }), ligne("B3", "Blancs 1"),
  ],
} as unknown as Saison;
/** Une J3 jouée, pour que les divisions existent. */
const J3 = saison.entries.map((e) => ({ ...ligne(e.player, e.team!), j: 3 }));
const vote = (votant: string, candidat: string): VoteFigure => ({ saison: 1, j: 12, categorie: "impact", votant, candidat, match_id: "j12-m1", jour: "2026-12-27" });
const votes = [vote("B1", "N2"), vote("B2", "N2"), vote("B3", "N3"), vote("N1", "B1"), vote("N2", "B1")];

/** Ce que l'app montre à cet instant, l'horloge du téléphone comprise. */
function a(iso: string) {
  const t = new Date(iso);
  Date.now = () => t.getTime();
  const vue = figer(appliquerVotes(saison, computeJournees(saison), votes, t), t);
  const players = computeStandings(saisonJouee(vue));
  const d = directFinale({ saisonLue: saison, vue, players, revele: true, feuilleDe: () => null, phaseDe: () => "fin", maintenant: t })!;
  return { t, vue, points: Object.fromEntries(players.map((p) => [p.name, p.pp])), coef: d.matchs[0].coef, ecran: Object.fromEntries(d.classement.map((p) => [p.joueur.name, p.total])), jour: Object.fromEntries(d.classement.map((p) => [p.joueur.name, p.gagnes])) };
}

const CACHE = { N1: 1 + 4 + 3, N2: 5, N3: 5, B1: 2, B2: 1, B3: 1 };
const DEVOILE = { N1: 1 + 4 + 9 + 2, N2: 1 + 4 + 1 + 1, N3: 5 + 1, B1: 1 + 1 + 1 + 3, B2: 1, B3: 1 };

// Sans heure, ou une heure illisible : jamais.
for (const heure of [null, "demain à 18 h"]) {
  FINALE_PEPITE.devoilee = heure;
  assert.deepEqual(a("2026-12-31T12:00:00.000Z").points, CACHE);
  assert.equal(prochaineTransition(saison, new Date("2026-12-28T12:00:00.000Z"))?.toISOString(), undefined);
}

FINALE_PEPITE.devoilee = HEURE;
// Une fonction de points gardée par un écran resté ouvert bascule aussi.
Date.now = () => Date.parse("2026-12-28T16:59:00.000Z");
const gardee = pointsPepite(saison);
assert.equal(gardee(saison.entries[0]), 8);
Date.now = () => Date.parse(HEURE);
assert.equal(gardee(saison.entries[0]), 16);
// Avant : rien ne change, et le minuteur de l'app se règle sur l'heure.
for (const iso of ["2026-12-28T08:00:00.000Z", "2026-12-28T16:59:59.999Z"]) {
  const x = a(iso);
  assert.deepEqual(x.points, CACHE, iso);
  assert.deepEqual(x.ecran, CACHE, iso);
  assert.equal(x.coef, null);
  assert.ok(x.vue.entries.every((e) => !e.impact && !e.def && !e.bonusVotes));
  assert.equal(finaleEnAttente(1, 12), true);
  assert.equal(titresTombes(saison, 12, x.t), false);
  assert.equal(revelationAttendue(saison, x.t), 12);
  assert.equal(libelleRevelation(saison, 12, x.t), "en attente");
  assert.equal(prochaineTransition(saison, x.t)?.toISOString(), HEURE);
  assert.equal(resultatsAAnnoncer(x.vue, 0, x.t), null);
  assert.equal(votesALaUne(x.vue, x.t), false);
  assert.equal(devoilementAAnnoncer(x.vue, x.t), null);
  assert.equal(heureDuDevoilement(x.vue, x.t), HEURE);
}

// À l'instant dit, et ensuite : tout, partout.
for (const iso of [HEURE, "2026-12-28T17:00:00.250Z", "2026-12-29T12:00:00.000Z", "2027-02-10T12:00:00.000Z"]) {
  const x = a(iso);
  assert.deepEqual(x.points, DEVOILE, iso);
  assert.deepEqual(x.ecran, DEVOILE, iso);
  // Le point des votes de N3 est au total, pas aux points du jour ; pareil dans « Les divisions · après la J12 ».
  assert.deepEqual(x.jour, { ...DEVOILE, N3: 5 }, iso);
  const divisions = dernierBilan(etatDivisions({ ...x.vue, journees: [{ j: 3, date: "25 oct.", sflTime: false }, ...x.vue.journees], entries: [...J3, ...x.vue.entries] }))!;
  assert.deepEqual(Object.fromEntries([...divisions.parNom].map(([n, m]) => [n, m.points])), x.jour, iso);
  assert.equal(x.coef, 3);
  assert.equal(finaleEnAttente(1, 12), false);
  assert.equal(titresTombes(saison, 12, x.t), true);
  assert.equal(revelationAttendue(saison, x.t), null);
}
// La saison d'après a sa J12 à elle.
assert.equal(finaleEnAttente(2, 12, 0), false);
assert.equal(finaleEnAttente(1, 11, 0), false);
assert.equal(pointsPepite({ ...saison, numero: 2 })(saison.entries[3]), 5);

// Toute la ligue est prévenue à 18 h, une fois ; le message des votes part à 18 h 30. Les
// téléphones ouverts d'ici là savent quand resonner. Les résultats de la J12 (27/12) ne repartent pas.
const vue = a(HEURE).vue;
const dit = (iso: string) => {
  const t = new Date(iso);
  assert.equal(resultatsAAnnoncer(vue, 0, t), null, iso);
  return [devoilementAAnnoncer(vue, t)?.cle ?? null, votesAAnnoncer(vue, t)?.cle ?? null, heureDuDevoilement(vue, t), votesEnEnvoi(vue, t)];
};
assert.deepEqual(dit(HEURE), ["devoilement-s1", null, "2026-12-28T17:30:00.000Z", true]);
assert.deepEqual(dit("2026-12-28T17:30:00.000Z"), ["devoilement-s1", "votes-s1", null, true]);
assert.deepEqual(dit("2026-12-28T21:30:00.000Z"), [null, null, null, true]);
assert.deepEqual(dit("2026-12-29T08:30:00.000Z"), ["devoilement-s1", "votes-s1", null, true]);
assert.deepEqual(dit("2026-12-29T20:00:00.000Z"), [null, "votes-s1", null, false]);
const deux = { ...vue, numero: 2 } as Saison;
assert.equal(devoilementAAnnoncer(deux, new Date(HEURE)), null);
assert.equal(heureDuDevoilement(deux, new Date("2026-12-28T12:00:00.000Z")), null);
assert.equal(resultatsAAnnoncer(deux, 0, new Date(HEURE))?.cle, "resultats-s2-j12");
assert.ok(TEXTE_DEVOILEMENT.titre.length <= 60 && TEXTE_DEVOILEMENT.texte.length <= 180);
console.log("dévoilement : ok");
