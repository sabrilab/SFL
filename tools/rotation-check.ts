// La rotation à trois équipes (lib/sfl/rotation.ts, 13/12/2026) : la règle de Sabri.
//   npx tsx tools/rotation-check.ts
import assert from "node:assert/strict";
import { ajouterBut, bilan, changer, DUREE_MANCHE, feuilleEnTexte, lancer, resteDuChrono, rotationNeuve, verdict, type EtatRotation } from "../src/lib/sfl/rotation";

const t0 = 1_000_000;
let s: EtatRotation = rotationNeuve(10, ["Ilyes", "Zak", "Ayman", "Yanis", "Gaïl", "Selim"]);
assert.deepEqual(s.terrain, ["A", "B"]);
assert.equal(s.attente, "C");
assert.equal(verdict(s, t0).fini, false);

// Manche 1 : A mène 2-0 → B sort, C entre, le chrono s'arrête.
s = { ...s, chrono: lancer(s.chrono, t0) };
s = ajouterBut(s, "A", "Ilyes", t0 + 30_000, "b1");
assert.equal(verdict(s, t0 + 30_000).fini, false, "1-0 avant les 5 min : on joue");
s = ajouterBut(s, "A", "Yanis", t0 + 60_000, "b2");
let v = verdict(s, t0 + 60_000);
assert.ok(v.fini && v.sort === "B" && v.gagnant === "A" && v.parButs);
assert.equal(s.chrono.finLe, null, "2 buts : le chrono s'arrête");
assert.equal(resteDuChrono(s.chrono, t0 + 999_000), DUREE_MANCHE - 60);
s = changer(s, "B", "2 buts marqués", t0 + 61_000);
assert.deepEqual(s.terrain, ["A", "C"]);
assert.equal(s.attente, "B");
assert.equal(s.depuis.A, 1);
assert.equal(s.depuis.C, 2);
assert.equal(s.manche, 2);
assert.equal(s.manches[0].duree, 60);

// 2 buts dans le match (1-1) ne suffisent pas : 2 buts POUR une équipe.
s = { ...s, chrono: lancer(s.chrono, t0) };
s = ajouterBut(s, "A", "Zak", t0 + 10_000, "b3");
s = ajouterBut(s, "C", "Ayman", t0 + 20_000, "b4");
assert.equal(verdict(s, t0 + 20_000).fini, false, "1-1 : on joue");

// Fin des 5 minutes sur 1-1 : l'équipe déjà en place (A, depuis la manche 1) sort.
v = verdict(s, t0 + 300_000);
assert.ok(v.fini && v.sort === "A" && v.gagnant === null);
s = changer(s, "A", v.fini ? v.raison : "", t0 + 300_000);
assert.deepEqual(s.terrain, ["B", "C"]);
assert.equal(s.attente, "A");
assert.equal(s.manches[1].duree, 300);

// Fin des 5 minutes sur 1-0 : le perdant sort.
s = { ...s, chrono: lancer(s.chrono, t0) };
s = ajouterBut(s, "C", "Selim", t0 + 100_000, "b5");
v = verdict(s, t0 + 300_000);
assert.ok(v.fini && v.sort === "B" && v.gagnant === "C" && !v.parButs);

// Première manche nulle : les deux sont entrées ensemble, l'admin choisit.
let p = rotationNeuve(10, ["a", "b", "c"]);
p = { ...p, chrono: lancer(p.chrono, t0) };
v = verdict(p, t0 + 300_000);
assert.ok(v.fini && v.sort === null);

// 2-1 : celui qui atteint 2 gagne.
let q = rotationNeuve(10, ["a", "b", "c"]);
q = ajouterBut(q, "B", null, t0, "x1");
q = ajouterBut(q, "A", null, t0, "x2");
q = ajouterBut(q, "B", null, t0, "x3");
v = verdict(q, t0);
assert.ok(v.fini && v.gagnant === "B" && v.sort === "A");

// Bilan.
const r = bilan(s);
assert.deepEqual([r.A.v, r.A.n, r.A.d, r.A.bp, r.A.bc, r.A.points], [1, 1, 0, 3, 1, 4]);
assert.deepEqual([r.B.joues, r.B.d, r.B.points], [1, 1, 0]);
assert.deepEqual([r.C.joues, r.C.n, r.C.points], [1, 1, 1]);
assert.match(feuilleEnTexte(s), /1\. Noirs 2-0 Blancs \(Ilyes, Yanis\) · Blancs sortent/);
console.log("rotation: ok");
