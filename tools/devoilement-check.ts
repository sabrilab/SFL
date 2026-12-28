// Vérifie le dévoilement de la finale à l'heure dite (FINALE_DEVOILEE, saisie/engine.ts) :
// à venir, tout reste caché ; à cet instant, l'app ouverte bascule d'elle-même (points,
// coefficients, titres, points des votes), et le message des votes part 30 min après.
// npx tsx tools/devoilement-check.ts
import assert from "node:assert/strict";
import { heureDuMessageDesVotes, resultatsAAnnoncer, votesAAnnoncer, votesALaUne, votesEnEnvoi } from "../src/lib/sfl/annonces-ligue";
import { directFinale } from "../src/lib/sfl/direct-finale";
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
const vote = (votant: string, candidat: string): VoteFigure => ({ saison: 1, j: 12, categorie: "impact", votant, candidat, match_id: "j12-m1", jour: "2026-12-27" });
const votes = [vote("B1", "N2"), vote("B2", "N2"), vote("B3", "N3"), vote("N1", "B1"), vote("N2", "B1")];

/** Ce que l'app montre à cet instant, l'horloge du téléphone comprise. */
function a(iso: string) {
  const t = new Date(iso);
  Date.now = () => t.getTime();
  const vue = figer(appliquerVotes(saison, computeJournees(saison), votes, t), t);
  const players = computeStandings(saisonJouee(vue));
  const d = directFinale({ saisonLue: saison, vue, players, revele: true, feuilleDe: () => null, phaseDe: () => "fin", maintenant: t })!;
  return { t, vue, points: Object.fromEntries(players.map((p) => [p.name, p.pp])), coef: d.matchs[0].coef, ecran: Object.fromEntries(d.classement.map((p) => [p.joueur.name, p.total])) };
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
  assert.equal(heureDuMessageDesVotes(x.vue, x.t), null);
}

// À l'instant dit, et ensuite : tout, partout.
for (const iso of [HEURE, "2026-12-28T17:00:00.250Z", "2026-12-29T12:00:00.000Z", "2027-02-10T12:00:00.000Z"]) {
  const x = a(iso);
  assert.deepEqual(x.points, DEVOILE, iso);
  assert.deepEqual(x.ecran, DEVOILE, iso);
  assert.equal(x.coef, 3);
  assert.equal(finaleEnAttente(1, 12), false);
  assert.equal(titresTombes(saison, 12, x.t), true);
  assert.equal(revelationAttendue(saison, x.t), null);
}
// La saison d'après a sa J12 à elle.
assert.equal(finaleEnAttente(2, 12, 0), false);
assert.equal(finaleEnAttente(1, 11, 0), false);
assert.equal(pointsPepite({ ...saison, numero: 2 })(saison.entries[3]), 5);

// Le message des votes : à 18 h 30. Les téléphones ouverts à 18 h le savent et resonnent à ce moment-là.
const vue = a(HEURE).vue;
const dit = (iso: string) => [votesAAnnoncer(vue, new Date(iso))?.cle ?? null, heureDuMessageDesVotes(vue, new Date(iso)), votesEnEnvoi(vue, new Date(iso))];
assert.deepEqual(dit("2026-12-28T17:00:30.000Z"), [null, "2026-12-28T17:30:00.000Z", true]);
assert.deepEqual(dit("2026-12-28T17:30:00.000Z"), ["votes-s1", null, true]);
assert.deepEqual(dit("2026-12-29T20:00:00.000Z"), ["votes-s1", null, false]);
console.log("dévoilement : ok");
