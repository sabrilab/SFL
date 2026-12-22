// La journée rattrapée, annoncée (Bola, 22/12/2026) : la carte des Actus
// (journeeRattrapee, saisie/suspens.ts) et la notification (repriseAAnnoncer,
// texteReprise, annonces-ligue.ts). Lancer : npx tsx tools/reprise-annonce-check.ts
import assert from "node:assert/strict";
import { gainDeJournee, repriseAAnnoncer, texteReprise } from "../src/lib/sfl/annonces-ligue";
import { journeeComptee } from "../src/lib/sfl/revelation";
import { journeeRattrapee } from "../src/lib/sfl/saisie/suspens";
import type { MatchEntry, Saison } from "../src/lib/sfl/saisie/types";

const ligne = (player: string, team: string, buts = 0, passes = 0, plus: Partial<MatchEntry> = {}) =>
  ({ j: 5, player, statut: "Présent", team, result: "Victoire", sflTime: false, buts, passes, cleanSheet: false, mvp: false, impact: false, def: false, retard: false, ...plus }) as MatchEntry;

const saison = {
  numero: 1,
  journees: [{ j: 5, date: "8 nov.", sflTime: false, mvpAuto: true, reprise: { le: "2026-12-22T01:00:00.000Z", par: "Bola", date: "8 nov." } }],
  entries: [
    ligne("Abdel", "Blancs 1", 5, 2),
    ligne("Yamin", "Blancs 1", 1, 1),
    ligne("Gaïl", "Blancs 1"),
    ligne("Youss", "Noirs 1", 2, 1),
    ligne("Kamil", "Noirs 2", 0, 0, { mvpMain: false }),
    ligne("Yazid", "Blancs 2", 0, 0, { mvpMain: false }),
  ],
  roster: [],
} as unknown as Saison;
const a = (iso: string) => new Date(iso);

// Rattrapée à sa date passée, les deux équipes gagnantes, sans fin des matchs : elle compte aussitôt.
assert.equal(journeeComptee(saison, 5, a("2026-12-22T01:01:00Z")), true);

// La carte des Actus : cinq jours après la reprise, jamais une journée encore en suspens.
assert.equal(journeeRattrapee(saison, a("2026-12-22T01:01:00Z"))?.j, 5);
assert.equal(journeeRattrapee(saison, a("2026-12-27T00:59:00Z"))?.j, 5);
assert.equal(journeeRattrapee(saison, a("2026-12-27T01:01:00Z")), null);
const suspendue = { ...saison, journees: [{ ...saison.journees[0], suspens: { depuis: "x", par: "x", date: "8 nov." } }] } as Saison;
assert.equal(journeeRattrapee(suspendue, a("2026-12-22T10:00:00Z")), null);
assert.equal(journeeRattrapee({ ...saison, entries: [] }, a("2026-12-22T10:00:00Z")), null);

// La notification : jamais la nuit, deux jours au plus.
assert.equal(repriseAAnnoncer(saison, a("2026-12-22T01:40:00Z")), null);
assert.equal(repriseAAnnoncer(saison, a("2026-12-22T07:59:00Z")), null);
assert.deepEqual(repriseAAnnoncer(saison, a("2026-12-22T08:00:00Z")), { cle: "reprise-s1-j5", j: 5 });
assert.equal(repriseAAnnoncer(saison, a("2026-12-22T21:00:00Z")), null);
assert.equal(repriseAAnnoncer(saison, a("2026-12-24T09:00:00Z")), null);

// Les points de chacun : présence 1 + victoire 2, buts, passes, MVP 2.
assert.deepEqual(gainDeJournee(saison, 5, "Abdel"), { points: 12, buts: 5, passes: 2 });
assert.deepEqual(gainDeJournee(saison, 5, "Yazid"), { points: 3, buts: 0, passes: 0 });
assert.equal(gainDeJournee(saison, 5, "Zakary"), null);
for (const n of ["Abdel", "Yamin", "Yazid", "Zakary"]) {
  const t = texteReprise(saison, 5, n);
  assert.ok(t.titre.length <= 60 && t.texte.length <= 180);
  console.log(`${n} : ${t.titre} | ${t.texte}`);
}
console.log("reprise-annonce : ok");
