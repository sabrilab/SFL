// Le moment de mon match (lib/sfl/moment-du-match.ts) : la semaine d'un joueur,
// dans l'ordre, et rien pour qui ne vient pas.
//   npx tsx tools/moment-du-match-check.ts
import assert from "node:assert/strict";
import { heureLisible, minutesDeLHeure, momentDuMatch, nomDEquipe, quandDuMatch, veilleOuJourDeMatch, type EtatDuMatch } from "../src/lib/sfl/moment-du-match";

const base: EtatDuMatch = { mine: null, peutRepondre: true, dans: 3, maintenant: 20 * 60, coupDEnvoi: 600, joue: false, equipe: false, manque: 1 };
const m = (x: Partial<EtatDuMatch>) => momentDuMatch({ ...base, ...x })?.genre ?? null;

// Pas encore répondu.
assert.deepEqual(momentDuMatch(base), { genre: "manque", manque: 1 });
assert.deepEqual(momentDuMatch({ ...base, manque: -2 }), { genre: "manque", manque: 0 });
assert.equal(m({ peutRepondre: false }), null);
assert.equal(m({ mine: "absent" }), null);
// Inscrit, puis les équipes.
assert.equal(m({ mine: "present" }), "inscrit");
assert.equal(m({ mine: "present", equipe: true }), "equipe");
assert.equal(m({ mine: "present", dans: 1, equipe: true }), "equipe");
// Le jour même.
assert.equal(m({ mine: "present", dans: 0, maintenant: 8 * 60 }), "jour");
assert.equal(m({ mine: "present", dans: 0, maintenant: 600 }), "pendant");
assert.equal(m({ mine: "present", dans: 0, maintenant: 719 }), "pendant");
assert.equal(m({ mine: "present", dans: 0, maintenant: 720 }), "apres");
assert.equal(m({ mine: "present", dans: 0, maintenant: 8 * 60, joue: true }), "apres");
assert.equal(m({ mine: "present", dans: 0, coupDEnvoi: null }), "jour");
// Le jour même, pas inscrit : rien à faire (les réponses sont closes), ou « Je viens » si elles rouvrent.
assert.equal(m({ dans: 0, peutRepondre: false }), null);
// Passé, ou joué un autre jour.
assert.equal(m({ mine: "present", dans: -1 }), null);
assert.equal(m({ mine: "present", dans: null }), null);
assert.equal(m({ mine: "present", joue: true }), null);

assert.equal(minutesDeLHeure("10h00"), 600);
assert.equal(minutesDeLHeure("13:30"), 810);
assert.equal(minutesDeLHeure("midi"), null);
assert.equal(heureLisible("10h00"), "10 h");
assert.equal(heureLisible("13h05"), "13 h 05");
assert.equal(nomDEquipe("Noirs 1"), "Noirs");
assert.equal(nomDEquipe("Blancs 2"), "Blancs 2");
assert.equal(quandDuMatch(1, "Dimanche"), "demain");
assert.equal(quandDuMatch(3, "Dimanche"), "dimanche");
assert.equal(veilleOuJourDeMatch(true, 6, 18), true);
assert.equal(veilleOuJourDeMatch(true, 6, 17), false);
assert.equal(veilleOuJourDeMatch(true, 7, 23), true);
assert.equal(veilleOuJourDeMatch(false, 7, 10), false);
console.log("moment-du-match : ok");
