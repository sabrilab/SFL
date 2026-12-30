// Les concepts de la SFL (Bola, 27/12/2026 : le 1 contre 1 du 3 janvier, sa
// finale du 17). Ce contrôle tient :
//   1 · la date de la carte, lisible partout (le Mac de Bola est sous Chrome 110) ;
//   2 · qui se fait face sur la carte du 1 contre 1 ;
//   3 · ce que la Map montre : publié et pas passé ; caché, à l'admin seul ;
//   4 · la feuille du 11 contre 11 (Bola, 30/12/2026) : poser, échanger, compléter ;
//   5 · qu'un concept n'est jamais une journée : ni convocation, ni saison.
// Les droits en base : tools/sql/concepts-check.sql.
//
//   npx tsx tools/concepts-check.ts

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { aVenir, dimancheSuivant, equipesDe, estFinale, faceAFace, quandDuConcept, titreDuConcept, venusDe, type ConceptLu } from "../src/lib/sfl/concepts";
import { completer, direPlace, lirePlaces, photoDuOnze, placeDe, poser, rejouer, retirer, tailleDuBanc, type Places } from "../src/lib/sfl/onze";
import type { Camp } from "../src/lib/sfl/maillots";

const base: ConceptLu = {
  id: 1, face: "1c1", nom: "1 contre 1", etape: null, jour: "2027-01-03", heure: null,
  lieu: null, adresse: null, lat: null, lng: null, ouvert: true, reponses: true, joueurs: [], feuille: null,
};
const finale: ConceptLu = { ...base, id: 2, etape: "La finale", jour: "2027-01-17", reponses: false };

// 1 · La date.
assert.equal(quandDuConcept(base), "Dim. 3 janv.");
assert.equal(quandDuConcept({ ...base, heure: "14h00" }), "Dim. 3 janv. · 14 h");
assert.equal(quandDuConcept({ ...base, heure: "14h30" }, true), "3 janv. · 14 h 30");
assert.equal(titreDuConcept(base), "1 contre 1");
assert.equal(titreDuConcept(finale), "La finale");
assert.deepEqual([estFinale(base), estFinale(finale)], [false, true]);

// 2 · Le face-à-face.
const tous = () => true;
assert.deepEqual(faceAFace([], "Kamil", tous), [null, null], "2 · personne : les deux 1");
assert.deepEqual(faceAFace(["Souley"], "Kamil", tous), ["Souley", null]);
assert.deepEqual(faceAFace(["Souley", "Zakary", "Yassir"], "Kamil", tous), ["Zakary", "Yassir"], "2 · les deux derniers arrivés");
assert.deepEqual(faceAFace(["Kamil"], "Kamil", tous), ["Kamil", null], "2 · moi seul, à gauche");
assert.deepEqual(faceAFace(["Kamil", "Souley", "Yassir"], "Kamil", tous), ["Kamil", "Yassir"], "2 · moi contre le dernier arrivé");
assert.deepEqual(faceAFace(["Souley", "Nadir"], "Kamil", (n) => n !== "Nadir"), ["Souley", null], "2 · sans photo, son 1 reste");
assert.deepEqual(faceAFace(["Nadir", "Souley"], "Nadir", (n) => n !== "Nadir"), [null, "Souley"]);
const j = (name: string, reponse: "present" | "absent") => ({ id: name, name, reponse });
assert.deepEqual(venusDe({ ...base, joueurs: [j("Souley", "present"), j("Kamil", "absent"), j("Sabri", "present")] }), ["Souley"], "2 · ni absent, ni joueur masqué");

// 3 · Sur la Map.
const ids = (l: ConceptLu[]) => l.map((c) => c.id);
assert.deepEqual(ids(aVenir([finale, base], "2026-12-27")), [1, 2], "3 · dans l'ordre des dates");
assert.deepEqual(ids(aVenir([finale, base], "2027-01-03")), [1, 2], "3 · encore là le jour même");
assert.deepEqual(ids(aVenir([finale, base], "2027-01-04")), [2], "3 · parti le lendemain");
assert.deepEqual(ids(aVenir([{ ...base, ouvert: false }, finale], "2026-12-27")), [2], "3 · caché");
assert.deepEqual(ids(aVenir([{ ...base, ouvert: false }, finale], "2026-12-27", true)), [1, 2], "3 · caché, l'admin le voit pour le publier");
assert.deepEqual(ids(aVenir([{ ...base, ouvert: false }, finale], "2027-01-04", true)), [2], "3 · passé, l'admin non plus");
assert.deepEqual(["2026-12-27", "2026-12-28", "2027-01-02"].map(dimancheSuivant), ["2027-01-03", "2027-01-03", "2027-01-03"], "3 · le dimanche qui vient");
assert.deepEqual(aVenir([base], ""), [], "3 · rien avant de savoir le jour");

// 4 · La feuille du 11 contre 11.
const venus = (n: number, note = 80) => Array.from({ length: n }, (_, i) => ({ nom: `j${i + 1}`, note: note - i }));
const taille = (l: Places, camp: Camp) => Object.keys(l).filter((cle) => cle[0] === camp[0] && !cle.endsWith("C")).length;
assert.deepEqual(poser({}, "Kamil", "N9"), { N9: "Kamil" });
assert.deepEqual(poser({ N9: "Kamil", B9: "Souley" }, "Kamil", "B9"), { B9: "Kamil", N9: "Souley" }, "4 · l'un sur l'autre, ils s'échangent");
assert.deepEqual(poser({ N9: "Kamil" }, "Souley", "N9"), { N9: "Souley" }, "4 · pris par un nouveau, l'autre retourne à la liste");
assert.deepEqual(poser({ N9: "Kamil" }, "Kamil", "NC"), { NC: "Kamil" }, "4 · une seule place par joueur");
assert.deepEqual(retirer({ N9: "Kamil", A: "Joad" }, "Kamil"), { A: "Joad" });
assert.deepEqual(completer({}, [{ nom: "a" }, { nom: "b" }, { nom: "c" }]), { N9: "a", B9: "b", N10: "c" }, "4 · sans note, un camp après l'autre");
let l = completer({ NC: "j1", A: "Joad", B4: "j2" }, venus(22));
assert.deepEqual([l.NC, l.A, l.B4], ["j1", "Joad", "j2"], "4 · la compo auto ne déplace personne");
assert.equal(new Set(Object.values(l)).size, Object.keys(l).length, "4 · personne deux fois");
assert.ok(Math.abs(taille(l, "Noirs") - taille(l, "Blancs")) <= 1, "4 · deux équipes du même nombre");
l = completer({}, venus(22));
assert.deepEqual([taille(l, "Noirs"), taille(l, "Blancs"), Object.keys(l).some((cle) => Number(cle.slice(1)) > 11)], [11, 11, false], "4 · vingt-deux : deux onze, buts compris");
const total = (camp: Camp) => Object.entries(l).reduce((s, [cle, nom]) => s + (cle[0] === camp[0] ? 81 - Number(nom.slice(1)) : 0), 0);
assert.ok(Math.abs(total("Noirs") - total("Blancs")) <= 5, "4 · des équipes de même force");
l = completer({}, venus(27));
assert.deepEqual([l.N12, l.B12].map((nom) => Number(nom.slice(1)) > 22), [true, true], "4 · les suivants au banc");
assert.deepEqual([tailleDuBanc(l, "Noirs"), tailleDuBanc({ N18: "a" }, "Noirs")], [5, 7]);
assert.equal(tailleDuBanc({ N12: "a", N13: "b", N14: "c", N15: "d", N16: "e" }, "Noirs", true), 6, "4 · en composant, toujours une place de plus");
l = completer({}, [...venus(6), { nom: "Adel", note: 60, poste: "G" }, { nom: "Sidali", note: 59, poste: "G" }, { nom: "Joad", note: 58, poste: "G" }]);
assert.deepEqual([l.N1, l.B1].sort(), ["Adel", "Sidali"], "4 · un gardien par but");
assert.ok(placeDe(l, "Joad"), "4 · le troisième gardien joue");
assert.equal(completer({}, [{ nom: "Hocine", poste: "DC/MDC" }]).N4, "Hocine", "4 · à son poste");
assert.deepEqual(lirePlaces({ N9: "a", Z1: "b", B0: "c", NC: 3, A: "", BC: "d", N100: "e" }), { N9: "a", BC: "d" }, "4 · la base ne rend que des places");
assert.deepEqual(lirePlaces(null), {});
assert.deepEqual(["N9", "B1", "NC", "B13", "A"].map(direPlace), ["Noirs · 9", "Blancs · Gardien", "Noirs · Coach", "Blancs · Remplaçant", "Arbitre"]);
assert.deepEqual(photoDuOnze({ N9: "Souley", N10: "Kamil", N1: "Yassir", NC: "Joad" }, "Noirs", "Kamil", tous), ["Kamil", "Souley", "Yassir"], "4 · moi devant, le gardien derrière, le coach n'y est pas");

// Un geste refait sur une feuille qui a bougé : le mien, et rien de celui d'un autre admin.
const refait = (places: Places, avant: Places, apres: Places) => rejouer(places, { avant, apres });
let sort = 7;
const hasard = (n: number) => (sort = (sort * 48271) % 2147483647) % n;
const cles = ["A", ...["N", "B"].flatMap((c) => ["C", ...Array.from({ length: 14 }, (_, i) => i + 1)].map((n) => `${c}${n}`))];
for (let tour = 0; tour < 4000; tour++) {
  let avant: Places = {};
  for (let i = hasard(20); i > 0; i--) avant = poser(avant, `j${hasard(26)}`, cles[hasard(cles.length)]);
  const nom = `j${hasard(26)}`;
  const apres = [() => poser(avant, nom, cles[hasard(cles.length)]), () => retirer(avant, nom), () => completer(avant, venus(26))][hasard(3)]();
  assert.deepEqual(refait(avant, avant, apres), apres, "4 · refait sur la même feuille, le même geste");
  assert.deepEqual(refait(apres, avant, apres), apres, "4 · refait deux fois, rien de plus");
  assert.deepEqual(refait(apres, apres, avant), avant, "4 · annulé, la feuille d'avant");
  let autre = avant;
  for (let i = hasard(6); i > 0; i--) autre = poser(autre, `k${hasard(9)}`, cles[hasard(cles.length)]);
  const l2 = Object.values(refait(autre, avant, apres));
  assert.equal(new Set(l2).size, l2.length, "4 · personne deux fois, même à deux admins");
  assert.ok(Object.values(autre).filter((n) => n[0] === "k").every((n) => l2.includes(n)), "4 · ceux qu'un autre vient de poser restent");
}
assert.deepEqual(refait({ N9: "Kamil", B9: "Souley", A: "Joad" }, { N9: "Kamil" }, {}), { B9: "Souley", A: "Joad" }, "4 · annuler ne rend pas la feuille d'avant l'autre admin");

assert.deepEqual([equipesDe(base), equipesDe({ ...base, feuille: { places: { N9: "a" }, publiee: false } }), equipesDe({ ...base, feuille: { places: { N9: "a" }, publiee: true } })], [null, null, { N9: "a" }], "4 · un brouillon ne se montre pas");

// 5 · Jamais une journée.
const racine = join(__dirname, "..");
const lire = (f: string) => readFileSync(join(racine, f), "utf8");
const fichiers = ["src/lib/sfl/concepts.ts", "src/lib/sfl/concepts-demo.ts", "src/lib/sfl/onze.ts", "src/components/sfl/admin/journee/composer-onze.tsx", "src/hooks/use-concepts.ts", ...readdirSync(join(racine, "src/components/sfl/concepts")).map((f) => `src/components/sfl/concepts/${f}`)];
for (const f of fichiers) assert.doesNotMatch(lire(f), /from\("(convocations|presence|saison)"\)|saisie\/(store|mutations|sync)/, `5 · ${f} touche à la ligue`);
const sql = lire("supabase/schema.sql");
const partie = sql.slice(sql.indexOf("Les concepts de la SFL"));
assert.doesNotMatch(partie.slice(0, partie.indexOf("add table public.concepts, public.concept_joueurs")), /public\.(convocations|presence|saison)\b/, "5 · le schéma des concepts touche à la ligue");
assert.match(lire("src/app/map/page.tsx"), /if \(m\.partie \|\| m\.concept\) return \[\];/, "5 · un concept prend la feuille d'une convocation");

console.log("concepts-check : tout est ok");
