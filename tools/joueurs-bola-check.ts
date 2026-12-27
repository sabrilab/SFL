// Vérifie lib/sfl/joueurs-bola.ts, avec des noms inventés sauf le cas du jour :
//   npx tsx tools/joueurs-bola-check.ts

import assert from "node:assert/strict";
import { libelleJour } from "../src/lib/sfl/admin-joueurs";
import { ligneJoueurBola, nomComplet, pseudoDe, rapprocher, type JoueurBola } from "../src/lib/sfl/joueurs-bola";

const j = (name: string, username: string, plus: Partial<JoueurBola> = {}): JoueurBola => ({ id: username, name, username, ...plus });

const JOUEURS = [
  j("Ilhiane", "@abominable", { prenom: "Ilhiane", nom: "Zeroual", inscritLe: "2026-12-25T16:08:00Z" }),
  j("Mohamed Ali B", "mohamedali", { prenom: "Mohamed Ali", nom: "Benali" }),
  j("Fabio D", "fabiod", { prenom: "Fabio", nom: "Durand" }),
  j("Sab Lab", "sablab"),
];
const trouve = (prenom: string, nom = "") => rapprocher(JOUEURS, prenom, nom).map((x) => [x.joueur.username, x.sur]);
const ILHIANE = [["@abominable", true]];

// Le cas du 25/12 : le même prénom, quelle que soit la façon de l'écrire, avec ou sans l'initiale.
for (const [p, n] of [["Ilhiane", ""], ["ilhiane ", ""], ["Ilhiane Z", ""], ["Ilhiane", "Z"], ["Ilhiane", "Zeroual"], ["Iliane", ""], ["Iliane", "z"]])
  assert.deepEqual(trouve(p, n), ILHIANE, `${p} | ${n}`);
// « Ilian », ce que Bola a dit : proposé.
assert.equal(trouve("Ilian")[0]?.[0], "@abominable");
// Le nom tapé dit que c'est quelqu'un d'autre : proposé peut-être, mais rien n'oblige à trancher.
assert.ok(!trouve("Ilhiane", "Durand").some(([, sur]) => sur));

// Pendant la frappe : proposé dès le début du prénom.
assert.equal(trouve("Moh")[0]?.[0], "mohamedali");
assert.equal(trouve("Moh")[0]?.[1], false);
assert.deepEqual(trouve("Fabio"), [["fabiod", true]]);
// Le pseudo aide à trouver, pas à être sûr.
assert.deepEqual(trouve("abominable"), [["@abominable", false]]);
// Un prénom composé : reconnu entier, et par son premier mot quand l'un des deux n'écrit que lui.
assert.deepEqual(trouve("Mohamed Ali"), [["mohamedali", true]]);
assert.deepEqual(trouve("Mohamed"), [["mohamedali", true]]);
assert.deepEqual(trouve("Mohamed Ali", "B"), [["mohamedali", true]]);
const seul = (jb: JoueurBola, prenom: string, nom = "") => rapprocher([jb], prenom, nom).map((x) => x.sur);
assert.deepEqual(seul(j("Jean", "jean"), "Jean-Marc"), [true]);
assert.deepEqual(seul(j("Mohamed", "mo", { prenom: "Mohamed", nom: "Diallo" }), "Mohamed Ali"), [false]);
assert.deepEqual(seul(j("Mohamed", "mo", { prenom: "Mohamed", nom: "Diallo" }), "Mohamed Ali", "Diallo"), [true]);
// L'initiale d'un côté, le nom entier de l'autre.
assert.deepEqual(seul(j("Fabio D", "fabiod"), "Fabio", "Durand"), [true]);
assert.deepEqual(seul(j("Fabio D", "fabiod"), "Fabio", "Martin"), [false]);
// Rien à rapprocher.
for (const p of ["", "I", "Kevin"]) assert.deepEqual(trouve(p), [], p);
// Au plus quatre.
assert.equal(rapprocher(Array.from({ length: 9 }, (_, i) => j(`Fabio ${i}`, `f${i}`)), "Fabio").length, 4);

// Ce que la ligne montre.
const maintenant = new Date("2026-12-26T10:00:00Z");
assert.equal(pseudoDe(JOUEURS[0]), "@abominable");
assert.equal(pseudoDe(JOUEURS[1]), "@mohamedali");
assert.equal(nomComplet(JOUEURS[0]), "Ilhiane Zeroual");
assert.equal(nomComplet(JOUEURS[3]), "Sab Lab");
assert.equal(ligneJoueurBola(JOUEURS[0], maintenant), "@abominable · inscrit hier");
assert.equal(ligneJoueurBola(j("X", "x", { compte: "supporter" }), maintenant), "@x · supporter");
assert.equal(libelleJour("inscrit", maintenant, maintenant), "inscrit aujourd'hui");

console.log("joueurs-bola : tout est bon");
