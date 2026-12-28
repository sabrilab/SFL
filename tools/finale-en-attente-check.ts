// Vérifie la finale en attente (finaleEnAttente, saisie/engine.ts) : la J12 ne compte que la présence,
// la victoire, les buts et les passes D, ses titres ne tombent à aucune heure et rien ne
// s'annonce ; au feu vert, tout ce qui est enregistré compte.
// npx tsx tools/finale-en-attente-check.ts
import assert from "node:assert/strict";
import { decomposer } from "../src/components/sfl/admin/detail-points";
import { resultatsAAnnoncer } from "../src/lib/sfl/annonces-ligue";
import { directFinale } from "../src/lib/sfl/direct-finale";
import { etatRevelation, figer, libelleRevelation, revelationAttendue, titresTombes, verdictDeJournee, voteOuvertA } from "../src/lib/sfl/revelation";
import { coefsPepite, computeJournees, computeStandings, FINALE_PEPITE, pointsPepite, saisonJouee } from "../src/lib/sfl/saisie/engine";
import type { MatchEntry, Saison } from "../src/lib/sfl/saisie/types";
import { appliquerVotes, type VoteFigure } from "../src/lib/sfl/votes";

assert.equal(FINALE_PEPITE.coefs[2], 3);
const a = (h: number, m = 0, jour = 27) => new Date(Date.UTC(2026, 11, jour, h - 1, m));
const ligne = (j: number, player: string, team: string, x: Partial<MatchEntry> = {}): MatchEntry => ({
  j, player, team, statut: "Présent", result: null, sflTime: true, buts: 0, passes: 0, cleanSheet: false, mvp: false, impact: false, def: false, retard: false, ...x,
});
const saison = {
  numero: 1,
  roster: [],
  journees: [
    { j: 11, date: "20 déc.", sflTime: true },
    {
      j: 12, date: "27 déc.", heure: "12h00", sflTime: true, mvpAuto: true, finDesMatchs: a(16, 31).toISOString(),
      revelee: a(19).toISOString(), votesOuvertsLe: a(20, 23).toISOString(), votesFermesLe: a(22).toISOString(),
    },
  ],
  entries: [
    ligne(11, "G1", "Noirs 1", { result: "Victoire", buts: 4, mvp: true, pepiteBonus: 2 }),
    ligne(11, "P1", "Blancs 1", { result: "Défaite", buts: 1, impact: true }),
    ligne(12, "G1", "Noirs 1", { result: "Victoire", buts: 6, passes: 4, mvp: true, arrets: 2, interceptions: 2 }),
    ligne(12, "G2", "Noirs 1", { result: "Victoire", passes: 4, arrets: 4, pepiteBonus: 2, cleanSheet: true }),
    ligne(12, "P1", "Blancs 1", { result: "Défaite", buts: 1, passes: 1, arrets: 3, pepiteBonus: 3 }),
    ligne(12, "P2", "Blancs 1", { result: "Défaite", passes: 1, arrets: 2, def: true, retard: true }),
    ligne(12, "X", "Blancs 1", { extraTime: true, buts: 2, pepiteBonus: 4 }),
  ],
} as unknown as Saison;
const J12 = (s: Saison) => Object.fromEntries(s.entries.filter((e) => e.j === 12).map((e) => [e.player, pointsPepite(s)(e)]));
const total = (s: Saison, n: string) => computeStandings(saisonJouee(s)).find((p) => p.name === n)?.pp ?? 0;
const vote = (votant: string, candidat: string, categorie: "impact" | "def"): VoteFigure => ({ saison: 1, j: 12, categorie, votant, candidat, match_id: "j12-m1", jour: "2026-12-27" });
const votes = [vote("P1", "G2", "impact"), vote("G1", "P1", "def")];
const lire = (s: Saison, t: Date) => figer(appliquerVotes(s, computeJournees(s), votes, t), t);

// En attente : présence 1, victoire 4, buts et passes D ; les autres journées ne bougent pas.
FINALE_PEPITE.devoilee = null;
assert.deepEqual(J12(saison), { G1: 15, G2: 9, P1: 3, P2: 2, X: 0 });
assert.equal(total(saison, "G1"), 1 + 3 + 4 + 2 + 2 + 15);
assert.equal(total(saison, "P1"), 1 + 1 + 1 + 3);
// La saison d'après garde sa J12 à elle.
assert.equal(pointsPepite({ ...saison, numero: 2 })(saison.entries[3]), 1 + 3 + 4 + 2 + 2 + 3);
// Les heures passent : vote ouvert jusqu'à 22 h, puis rien ne tombe, ni à 23 h, ni à minuit, ni les jours d'après.
assert.equal(voteOuvertA(saison, 12, a(21, 30)), true);
assert.equal(voteOuvertA(saison, 12, a(22, 1)), false);
const reference = JSON.stringify(computeStandings(saisonJouee(lire(saison, a(21)))));
for (const t of [a(21), a(22, 30), a(23, 1), a(0, 5, 28), a(12, 0, 28), a(12, 0, 30)]) {
  assert.equal(titresTombes(saison, 12, t), false);
  const vue = lire(saison, t);
  assert.ok(vue.entries.every((e) => e.j !== 12 || (!e.impact && !e.def)), "ni élu, ni case cochée à la main");
  assert.equal(JSON.stringify(computeStandings(saisonJouee(vue))), reference);
  assert.equal(resultatsAAnnoncer(vue, 0, t), null);
  assert.equal(revelationAttendue(saison, t), 12, "la saison ne se clôt pas avant");
  assert.equal(libelleRevelation(saison, 12, t), "en attente");
  assert.equal(verdictDeJournee(saison, 12, t), "en attente");
  if (t > a(22)) assert.equal(etatRevelation(saison, 12, t), "attente");
}
// La J11 garde son Impact.
assert.equal(lire(saison, a(23, 1)).entries[1].impact, true);
// L'écran de la J12 dit les points du classement, sans coefficient.
const ecran = (t: Date) => {
  const vue = lire(saison, t);
  return directFinale({ saisonLue: saison, vue, players: computeStandings(saisonJouee(vue)), revele: true, feuilleDe: () => null, phaseDe: () => "fin", maintenant: t })!;
};
let d = ecran(a(23, 1));
assert.equal(d.matchs[0].coef, null);
assert.deepEqual(d.classement.map((p) => [p.joueur.name, p.gagnes, p.total]), [["G1", 15, 27], ["G2", 9, 9], ["P1", 3, 6], ["P2", 2, 2], ["X", 0, 0]]);
// L'admin voit ce qui compte et ce qui attend.
const detail = (i: number) => decomposer(saison.entries[i], coefsPepite(saison)(saison.entries[i]));
assert.equal(detail(2), "présence 1 · victoire 4 · buts 6 · passes 4 · en attente : coefficient, MVP, arrêts, interceptions");
assert.equal(detail(4), "présence 1 · défaite 0 · buts 1 · passes 1 · en attente : arrêts, bonus 3");

// Le feu vert : les coefficients, les titres et les bonus, tels qu'enregistrés.
FINALE_PEPITE.devoilee = "2026-12-27T00:00:00.000Z";
assert.equal(titresTombes(saison, 12, a(12, 0, 28)), true);
const finale = lire(saison, a(12, 0, 28));
assert.deepEqual(J12(finale), { G1: 1 + 4 + 30 + 2 + 1 + 1, G2: 1 + 4 + 12 + 3 + 1 + 2 + 2, P1: 1 + 2 + 1 + 1 + 3, P2: 1 + 1 + 1 - 1, X: 1 + 4 });
d = ecran(a(12, 0, 28));
assert.equal(d.matchs[0].coef, 3);
assert.equal(revelationAttendue(saison, a(12, 0, 28)), null);
console.log("finale en attente : ok");
