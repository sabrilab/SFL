// Vérifie le vote rouvert APRÈS la révélation (JourneeMeta.revelee, lib/sfl/revelation.ts) :
// la J12 du 27/12, révélée à 19 h, vote rouvert jusqu'à 21 h, titres à 22 h.
// npx tsx tools/vote-rouvert-check.ts
import assert from "node:assert/strict";
import {
  etatRevelation,
  figer,
  finDuVote,
  fixerFinDuVote,
  journeeComptee,
  libelleFinDuVote,
  libelleRevelation,
  prochaineTransition,
  reglageDuVote,
  tenirMainSurLeVote,
  titresTombes,
  voteOuvertA,
} from "../src/lib/sfl/revelation";
import type { JourneeMeta, MatchEntry, Saison } from "../src/lib/sfl/saisie/types";
import { FINALE_PEPITE } from "../src/lib/sfl/saisie/engine";

// Le barème entier, comme une fois les résultats finaux dévoilés ; en attente : tools/finale-en-attente-check.ts.
FINALE_PEPITE.devoilee = "2026-12-27T00:00:00.000Z";

const h = (heure: number, m = 0) => new Date(Date.UTC(2026, 11, 27, heure - 1, m));
const ligne = (player: string, team: string, result: "Victoire" | "Défaite"): MatchEntry =>
  ({ j: 12, player, team, statut: "Présent", result, sflTime: true, buts: 2, passes: 1, cleanSheet: false, mvp: false, impact: false, def: false, retard: false }) as MatchEntry;
const saison = (meta: Partial<JourneeMeta>): Saison =>
  ({
    numero: 1,
    roster: [],
    journees: [{ j: 12, date: "27 déc.", sflTime: true, mvpAuto: true, finDesMatchs: "2026-12-27T15:31:27.526Z", ...meta }],
    entries: [ligne("A", "Noirs 1", "Victoire"), ligne("B", "Blancs 1", "Défaite")],
  }) as unknown as Saison;

// Sans rien : fermé à 18 h, révélée à 19 h, plus rien à régler.
const regle = saison({});
assert.equal(voteOuvertA(regle, 12, h(17, 59)), true);
assert.equal(voteOuvertA(regle, 12, h(18)), false);
assert.equal(journeeComptee(regle, 12, h(18, 59)), false);
assert.equal(titresTombes(regle, 12, h(19)), true);
assert.equal(reglageDuVote(regle, 12, h(19, 30)), null);

// Rouvert à 19 h 30 jusqu'à 21 h.
const rouvert = saison({ votesOuvertsLe: h(19, 30).toISOString(), votesFermesLe: h(21).toISOString(), revelee: h(19).toISOString() });
for (const t of [h(19, 31), h(20, 59), h(21, 30), h(22), new Date("2026-12-28T09:00:00Z"), new Date("2027-01-15T09:00:00Z")]) {
  assert.equal(journeeComptee(rouvert, 12, t), true, `le classement garde la J12 (${t.toISOString()})`);
  assert.equal(figer(rouvert, t), rouvert, "rien n'est figé");
}
assert.equal(voteOuvertA(rouvert, 12, h(20)), true);
assert.equal(voteOuvertA(rouvert, 12, h(21)), false);
assert.equal(titresTombes(rouvert, 12, h(20)), false, "les élus ne se voient pas pendant le vote");
assert.equal(titresTombes(rouvert, 12, h(21, 59)), false);
assert.equal(titresTombes(rouvert, 12, h(22)), true);
assert.equal(titresTombes(rouvert, 12, new Date("2027-01-15T09:00:00Z")), true);
assert.deepEqual([h(20), h(21, 30), h(22)].map((t) => etatRevelation(rouvert, 12, t)), ["vote", "attente", "revelee"]);
assert.deepEqual([libelleFinDuVote(rouvert, 12, h(20)), libelleRevelation(rouvert, 12, h(20))], ["21 h", "22 h"]);
assert.equal(prochaineTransition(rouvert, h(20))?.getTime(), h(21).getTime());
assert.equal(prochaineTransition(rouvert, h(21, 1))?.getTime(), h(22).getTime());
// Sans ses votes encore chargés, un téléphone la retient (comme les autres journées).
assert.equal(journeeComptee(rouvert, 12, h(20), { votesPrets: false }), false);

// L'admin garde la main dessus : « Heure de fin » à 23 h ; après la révélation, plus rien ne bouge.
assert.deepEqual(reglageDuVote(rouvert, 12, h(20)), { garder: true, fermer: true, rouvrir: false });
const plusTard = fixerFinDuVote(rouvert, 12, h(20), h(23));
assert.equal(finDuVote(plusTard.journees[0], 1, h(20))?.getTime(), h(23).getTime());
assert.equal(plusTard.journees[0].revelee, h(19).toISOString());
assert.equal(tenirMainSurLeVote(rouvert, plusTard, h(20)), plusTard);
assert.equal(reglageDuVote(rouvert, 12, h(22, 1)), null);
assert.equal(tenirMainSurLeVote(rouvert, plusTard, h(22, 1)).journees[0].votesFermesLe, h(21).toISOString());

// Une journée déplacée repart de la règle : la marque ne vaut que le jour de la journée.
const deplacee = saison({ date: "3 janv.", finDesMatchs: undefined, revelee: h(19).toISOString() });
assert.equal(journeeComptee(deplacee, 12, h(20)), false);

console.log("vote-rouvert-check : ok");
