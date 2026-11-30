// Les données des nations (afrique/donnees.ts, lues tout de suite par l'app)
// sont bien celles des fichiers de nation et de totem (chargés à la demande) :
// sinon, relancer npx tsx tools/afrique-donnees.ts.
//   npx tsx tools/afrique-donnees-check.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHEMIN_DONNEES, contenuDonnees } from "./afrique-donnees";

assert.equal(readFileSync(CHEMIN_DONNEES, "utf8"), contenuDonnees(), "afrique/donnees.ts n'est plus à jour : npx tsx tools/afrique-donnees.ts");
console.log("afrique-donnees : ok");
