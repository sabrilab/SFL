// Les concepts de la SFL (Bola, 27/12/2026 : le 1 contre 1 du 3 janvier, sa
// finale du 17). Ce contrôle tient :
//   1 · la date de la carte, lisible partout (le Mac de Bola est sous Chrome 110) ;
//   2 · qui se fait face sur la carte du 1 contre 1 ;
//   3 · ce que la Map montre : publié et pas passé ; caché, à l'admin seul ;
//   4 · qu'un concept n'est jamais une journée : ni convocation, ni saison.
// Les droits en base : tools/sql/concepts-check.sql.
//
//   npx tsx tools/concepts-check.ts

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { aVenir, dimancheSuivant, estFinale, faceAFace, quandDuConcept, titreDuConcept, venusDe, type ConceptLu } from "../src/lib/sfl/concepts";

const base: ConceptLu = {
  id: 1, face: "1c1", nom: "1 contre 1", etape: null, jour: "2027-01-03", heure: null,
  lieu: null, adresse: null, lat: null, lng: null, ouvert: true, reponses: true, joueurs: [],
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

// 4 · Jamais une journée.
const racine = join(__dirname, "..");
const lire = (f: string) => readFileSync(join(racine, f), "utf8");
const fichiers = ["src/lib/sfl/concepts.ts", "src/lib/sfl/concepts-demo.ts", "src/hooks/use-concepts.ts", ...readdirSync(join(racine, "src/components/sfl/concepts")).map((f) => `src/components/sfl/concepts/${f}`)];
for (const f of fichiers) assert.doesNotMatch(lire(f), /from\("(convocations|presence|saison)"\)|saisie\/(store|mutations|sync)/, `4 · ${f} touche à la ligue`);
const sql = lire("supabase/schema.sql");
const partie = sql.slice(sql.indexOf("Les concepts de la SFL"));
assert.doesNotMatch(partie.slice(0, partie.indexOf("add table public.concepts, public.concept_joueurs")), /public\.(convocations|presence|saison)\b/, "4 · le schéma des concepts touche à la ligue");
assert.match(lire("src/app/map/page.tsx"), /if \(m\.partie \|\| m\.concept\) return \[\];/, "4 · un concept prend la feuille d'une convocation");

console.log("concepts-check : tout est ok");
