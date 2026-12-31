// Les cartes Coach et Arbitre (Bola, 31/12/2026 : une carte « qui débloquera
// coach. Pareil pour arbitre »). Ce contrôle tient :
//   1 · quelle place demande quelle carte, et à qui un geste oblige à en donner une ;
//   2 · les matchs tenus, comptés sur les feuilles ;
//   3 · que ni le classement ni les matchs de la ligue n'en savent rien.
// Les droits en base : tools/sql/cartes-role-check.sql.
//
//   npx tsx tools/cartes-role-check.ts

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cartesManquantes, compterMatchs, roleDeLaPlace, type RoleDeCarte } from "../src/lib/sfl/cartes-role";
import { poser, type Places } from "../src/lib/sfl/onze";

// 1 · Les places et leurs cartes.
assert.deepEqual(["NC", "BC", "A", "N1", "B12", null].map(roleDeLaPlace), ["coach", "coach", "arbitre", null, null, null]);
const a = (...cartes: [string, RoleDeCarte][]) => (nom: string, role: RoleDeCarte) => cartes.some(([n, r]) => n === nom && r === role);
const feuille: Places = { NC: "Ayman", BC: "Zak", A: "Ilyes", B11: "Selim", N9: "Kamil" };
const geste = (nom: string, cle: string, peut = a()) => cartesManquantes(feuille, poser(feuille, nom, cle), peut);
assert.deepEqual(geste("Selim", "BC"), [{ nom: "Selim", role: "coach" }], "1 · coach sans la carte");
assert.deepEqual(geste("Selim", "BC", a(["Selim", "coach"])), [], "1 · la carte ouvre la place");
assert.deepEqual(geste("Selim", "A", a(["Selim", "coach"])), [{ nom: "Selim", role: "arbitre" }], "1 · la carte Coach n'ouvre pas l'arbitre");
assert.deepEqual(geste("Selim", "N9"), [], "1 · jouer ne demande rien");
assert.deepEqual(geste("Ayman", "BC"), [], "1 · d'un banc de coach à l'autre, les deux l'étaient déjà");
const deux = geste("Ayman", "A").sort((x, y) => x.nom.localeCompare(y.nom));
assert.deepEqual(deux, [{ nom: "Ayman", role: "arbitre" }, { nom: "Ilyes", role: "coach" }], "1 · un échange peut en demander deux");

// 2 · Les matchs tenus.
assert.deepEqual(compterMatchs([feuille, { NC: "Zak", N9: "Ayman" }]), { coach: { Ayman: 1, Zak: 2 }, arbitre: { Ilyes: 1 } });
assert.deepEqual(compterMatchs([]), { coach: {}, arbitre: {} });

// 3 · Rien du classement, des arbitres de la ligue ni de la saison ne lit ces cartes.
for (const f of ["engine.ts", "arbitres.ts", "hidden.ts", "saisie/effectif.ts", "missions-arbitre.ts", "onze.ts"])
  assert.ok(!/cartes-role|cartes_role/.test(readFileSync(new URL(`../src/lib/sfl/${f}`, import.meta.url), "utf8")), `3 · ${f}`);
assert.ok(!/cartes-role/.test(readFileSync(new URL("../src/components/sfl/admin/journee/feuille-arbitre.tsx", import.meta.url), "utf8")), "3 · l'arbitre d'un match de la ligue reste neutre");

console.log("cartes-role-check : ok");
