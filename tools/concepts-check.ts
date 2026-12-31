// Les concepts de la SFL (Bola, 27/12/2026 : le 1 contre 1 du 3 janvier, sa
// finale du 17). Ce contrôle tient :
//   1 · la date de la carte, lisible partout (le Mac de Bola est sous Chrome 110) ;
//   2 · qui se fait face sur la carte du 1 contre 1 ;
//   3 · ce que la Map montre : publié et pas passé ; caché, à l'admin seul ;
//   4 · la feuille du 11 contre 11 (Bola, 30/12/2026) : poser, échanger, compléter ;
//       les formations, le capitaine, la force d'une équipe (31/12/2026) ;
//   5 · qu'un concept n'est jamais une journée : ni convocation, ni saison.
// Les droits en base : tools/sql/concepts-check.sql.
//
//   npx tsx tools/concepts-check.ts

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { aVenir, dimancheSuivant, dureeDuConcept, equipesDe, estFinale, faceAFace, quandDuConcept, titreDuConcept, venusDe, type ConceptLu } from "../src/lib/sfl/concepts";
import { liensDe, noteDeLien, tonDe, traitsDe, voisinsDe } from "../src/lib/sfl/liens";
import type { Saison } from "../src/lib/sfl/saisie/types";
import { accord, FAMILLES, FORMATIONS, nomDe, placesDe, rolesDe, type Formation } from "../src/lib/sfl/formations";
import { cibleDe, consignesDe, direAdversaire, direConsignes, donnerPlacement, donnerPressing, nombreDeConsignes, placementDe, pressingDe } from "../src/lib/sfl/consignes";
import {
  ajouter, assiseLibre, auBoutDuBanc, basculerRole, capitaineDe, choisirFormation, completer, direPlace, forceDe, formationDe, lirePlaces, memesPlaces, photoDuOnze, placeDe, placesPrises, poser, recoitDesConsignes, reecrire, rejouer, retirer, ROLES_EQUIPE, tailleDuBanc, tenantDe, type Places,
} from "../src/lib/sfl/onze";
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
const onze: ConceptLu = { ...base, id: 4, face: "11c11", heure: "12h30" };
assert.deepEqual(dureeDuConcept(onze), { temps: "2 × 45 min", pause: "pause de 10 min", fin: "14 h 10" }, "1 · deux mi-temps de 45, dix de pause");
assert.equal(dureeDuConcept({ ...onze, heure: null })?.fin, null, "1 · sans heure, pas de fin");
assert.equal(dureeDuConcept(base), null, "1 · le 1 contre 1 n'a pas de durée");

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
const poste = (l: Places, nom: string) => direPlace(l, placeDe(l, nom)!).split(" · ")[1];
assert.equal(poste(completer({}, [{ nom: "Hocine", poste: "DC/MDC" }]), "Hocine"), "DC", "4 · à son poste");
assert.deepEqual(lirePlaces({ N9: "a", Z1: "b", B0: "c", NC: 3, A: "", BC: "d", N100: "e" }), { N9: "a", BC: "d" }, "4 · la base ne rend que des places");
assert.deepEqual(lirePlaces(null), {});
assert.deepEqual(["N9", "B1", "NC", "B13", "A"].map((cle) => direPlace({}, cle)), ["Noirs · AT", "Blancs · Gardien", "Noirs · Coach", "Blancs · Remplaçant", "Arbitre"]);
assert.deepEqual(photoDuOnze({ N9: "Souley", N10: "Kamil", N1: "Yassir", NC: "Joad" }, "Noirs", "Kamil", tous), ["Kamil", "Souley", "Yassir"], "4 · moi devant, le gardien derrière, le coach n'y est pas");

// Les formations : onze numéros, un gardien, chacun sur le terrain et loin des autres.
const formations = Object.keys(FORMATIONS) as Formation[];
for (const f of formations) {
  const places = placesDe(f);
  assert.deepEqual(places.map((p) => p.numero).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], `4 · ${f} : les onze numéros`);
  assert.deepEqual(places.filter((p) => p.role === "G").map((p) => p.numero), [1], `4 · ${f} : un seul gardien`);
  assert.ok(places.every((p) => p.u >= 0.1 && p.u <= 0.9 && p.v >= 0.1 && p.v <= 0.89), `4 · ${f} : personne hors du terrain`);
  for (const a of places) for (const b of places) assert.ok(a === b || Math.abs(a.u - b.u) >= 0.155 || Math.abs(a.v - b.v) >= 0.2, `4 · ${f} : ${a.numero} sur ${b.numero}`);
  // Autant de défenseurs que la formation le dit.
  assert.equal(places.filter((p) => ["DD", "DC", "DG"].includes(p.role)).length, f[0] === "3" ? 3 : Number(f[0]), `4 · ${f} : sa défense`);
}
assert.deepEqual(FAMILLES.flatMap((x) => x.formations.map(([f]) => f)).sort(), [...formations].sort(), "4 · chaque formation rangée, une seule fois");
assert.deepEqual([nomDe("4-3-3 faux 9"), nomDe("4-1-2-1-2"), nomDe("3-5-2")], [{ titre: "4-3-3", variante: "Faux 9" }, { titre: "4-4-2", variante: "Losange" }, { titre: "3-5-2" }]);
assert.deepEqual([accord("AT", "F9"), accord("MOC", "F9"), accord("AG", "F9"), accord("DC", "F9")], [2, 2, 1, 0], "4 · un avant ou un meneur en faux 9");
assert.deepEqual([rolesDe("mc/BU"), rolesDe("—"), rolesDe("LA B.R.I"), rolesDe(null)], [["MC", "AT"], [], [], []]);
assert.deepEqual([accord("AT", "AT"), accord("AD", "AG"), accord("G", "AT"), accord("—", "AT")], [2, 1, 0, null], "4 · à son poste, voisin, ailleurs, on ne sait pas");
assert.deepEqual([formationDe({}, "Noirs"), formationDe({ FN: "9-9-9" }, "Noirs"), formationDe({ FB: "3-5-2" }, "Blancs")], ["4-3-3", "4-3-3", "3-5-2"]);
assert.deepEqual(lirePlaces({ N9: "a", FN: "4-4-2", FB: "toString", KN: "a", KB: "a" }), { N9: "a", FN: "4-4-2", KN: "a" }, "4 · formation connue, capitaine dans son équipe");
const range = { N9: "a", B9: "b", FN: "4-4-2" };
assert.deepEqual(placesPrises(range), [["N9", "a"], ["B9", "b"]], "4 · un réglage n'est pas un joueur");
assert.equal(placeDe({ FN: "4-4-2" }, "4-4-2"), null);
assert.deepEqual(choisirFormation({ N9: "a", N2: "b" }, "Noirs", "5-3-2"), { N9: "a", N2: "b", FN: "5-3-2" }, "4 · la formation ne déplace le nom de personne");
assert.ok(memesPlaces(choisirFormation(range, "Blancs", "4-3-3"), range), "4 · la même formation, aucun geste");
const cap = basculerRole({ N9: "a", B9: "b", N12: "c" }, "capitaine", "a");
assert.deepEqual([capitaineDe(cap, "Noirs"), capitaineDe(cap, "Blancs")], ["a", null]);
assert.equal(capitaineDe(basculerRole(cap, "capitaine", "c"), "Noirs"), "c", "4 · un seul capitaine par équipe");
assert.deepEqual(basculerRole(cap, "capitaine", "a"), { N9: "a", B9: "b", N12: "c" }, "4 · et on lui reprend");
assert.equal(capitaineDe(poser(cap, "a", "N2"), "Noirs"), "a", "4 · il change de poste, il garde le brassard");
for (const [parti, l] of [["en face", poser(cap, "a", "B9")], ["sorti", retirer(cap, "a")], ["coach", poser(cap, "a", "NC")]] as const) assert.equal(capitaineDe(l, "Noirs"), null, `4 · ${parti}, il rend le brassard`);
assert.deepEqual(basculerRole({ A: "Joad" }, "capitaine", "Joad"), { A: "Joad" }, "4 · un arbitre n'est pas capitaine");
// Les tireurs, comme le capitaine : un par équipe, qui suit le joueur.
const tireur = basculerRole(basculerRole(cap, "penaltys", "a"), "corners", "c");
assert.deepEqual([tenantDe(tireur, "penaltys", "Noirs"), tenantDe(tireur, "francs", "Noirs"), tenantDe(tireur, "corners", "Noirs"), capitaineDe(tireur, "Noirs")], ["a", null, "c", "a"]);
assert.deepEqual(retirer(tireur, "a"), { B9: "b", N12: "c", TCN: "c" }, "4 · parti, il laisse tous ses rôles");
// Les consignes vont au poste : « mon défenseur gauche presse l'attaquant droit ».
const consigne = donnerPlacement(donnerPressing({ N3: "Sidali Ben", B7: "Selim L", N9: "Kamil" }, "N3", "B7"), "N3", "monte");
assert.deepEqual([cibleDe(consigne, "N3"), pressingDe(consigne, "N3"), placementDe(consigne, "N3"), nombreDeConsignes(consigne, "N3")], ["B7", "individuel", "monte", 2]);
assert.deepEqual(direConsignes(basculerRole(consigne, "corners", "Sidali Ben"), "N3"), ["Pressing individuel sur Selim", "Monte", "Corners"]);
assert.deepEqual(direConsignes(poser(consigne, "Naim", "N3"), "N3"), ["Pressing individuel sur Selim", "Monte"], "4 · remplacé, le poste garde sa consigne");
assert.equal(direConsignes(poser(consigne, "Anas", "B7"), "N3")[0], "Pressing individuel sur Anas", "4 · l'adversaire remplacé, le nouveau est pressé");
assert.deepEqual([direAdversaire({}, "B7"), direAdversaire({}, "B8"), direAdversaire({ FB: "4-4-2" }, "B7")], ["l'AD", "le MC", "le MD"], "4 · la place encore libre");
assert.deepEqual(donnerPressing(consigne, "N3", "B7"), donnerPlacement({ N3: "Sidali Ben", B7: "Selim L", N9: "Kamil" }, "N3", "monte"), "4 · la même une seconde fois l'enlève");
assert.equal(pressingDe(donnerPressing(consigne, "N3", "zone"), "N3"), "zone", "4 · un seul pressing à la fois");
assert.deepEqual(consignesDe(basculerRole(consigne, "capitaine", "Kamil"), "Noirs").map((x) => [x.cle, x.mots.length]), [["N3", 2], ["N9", 1]]);
assert.deepEqual(consignesDe(consigne, "Blancs"), [], "4 · en face, rien");
assert.deepEqual(["N3", "B11", "N1", "N12", "NC", "A"].map(recoitDesConsignes), [true, true, false, false, false, false], "4 · une consigne, c'est pour le champ");
assert.deepEqual(lirePlaces({ N3: "a", PN3: "B7", MN3: "monte", PN4: "N7", PN5: "B12", PN6: "haut", MN7: "haut", PN1: "B9", PNC: "haut", TPN: "a", TFN: "z", TXN: "a" }), { N3: "a", PN3: "B7", MN3: "monte", PN6: "haut", TPN: "a" }, "4 · la base ne rend que des consignes connues");
assert.ok(memesPlaces(lirePlaces(consigne), consigne));
// Ajouté à la main, on ne finit pas dans le but sans être gardien.
const pleins = Object.fromEntries(["N", "B"].flatMap((c) => Array.from({ length: 10 }, (_, i) => [`${c}${i + 2}`, `${c}j${i}`])));
assert.equal(placeDe(ajouter(pleins, { nom: "Adil", poste: "MC" }), "Adil"), "N12", "4 · les onze complets : au banc");
assert.equal(placeDe(ajouter(pleins, { nom: "Adil", poste: "G" }), "Adil"), "N1", "4 · un gardien, dans le but");
assert.equal(placeDe(ajouter({ ...pleins, N12: "x", B12: "y", N1: "g", B1: "h" }, { nom: "Adil" }), "Adil"), "N13");
assert.equal(placeDe(ajouter({}, { nom: "Adil", poste: "AT" }), "Adil"), "N9");
assert.deepEqual([auBoutDuBanc({}, "N17"), auBoutDuBanc({}, "N16"), auBoutDuBanc({ N12: "a", N13: "b", N14: "c", N15: "d", N16: "e" }, "N17"), auBoutDuBanc({}, "A")], [false, true, true, false]);
// Relecture du 31/12 : chaque défaut trouvé, et ce qu'il donne maintenant.
assert.deepEqual([tailleDuBanc({ N16: "a" }, "Noirs", true), auBoutDuBanc({ N16: "a" }, "N17"), assiseLibre({ N12: "a", N16: "b" }, "Noirs")], [6, true, "N13"], "4 · le « + » reste au bout du banc, et remplit la première place libre");
{
  const plein = Object.fromEntries([2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => [`N${n}`, `n${n}`]));
  const face = Object.fromEntries([1, 2, 3, 4, 5, 6, 8, 9, 10, 11].map((n) => [`B${n}`, `b${n}`]));
  assert.equal(placeDe(ajouter({ ...plein, ...face }, { nom: "Adil", poste: "AD" }, (n) => (n[0] === "b" ? 80 : 70)), "Adil"), "B7", "4 · que le but ici : la place libre en face");
  const base = { N9: "a", N4: "b", KN: "a", TPN: "a" };
  assert.deepEqual(rejouer(poser(base, "a", "N7"), { avant: base, apres: poser(base, "c", "N9") }), { N4: "b", N7: "a", N9: "c", KN: "a", TPN: "a" }, "4 · il joue encore, chez l'autre admin : il garde ses rôles");
  assert.deepEqual(rejouer(poser(base, "a", "N7"), { avant: base, apres: basculerRole(base, "capitaine", "a") }), { N4: "b", N7: "a", TPN: "a" }, "4 · repris exprès, il le perd");
  assert.deepEqual(rejouer({ N16: "x" }, { avant: {}, apres: { N16: "y" } }), { N16: "x", N12: "y" }, "4 · deux admins sur la même place du banc");
}
{
  const f = { N9: "Kamil", N7: "Selim", KN: "Kamil", TPN: "Kamil" };
  const echange = { avant: f, apres: poser(f, "Selim", "N9") };
  assert.deepEqual(rejouer(poser(echange.apres, "Adil", "N9"), { avant: echange.apres, apres: f }), { N9: "Adil", N7: "Kamil", KN: "Kamil", TPN: "Kamil" }, "4 · annuler un échange dont l'autre est sorti : personne d'autre ne sort");
  assert.deepEqual(rejouer(poser(f, "Adil", "N7"), echange), { N9: "Kamil", N7: "Adil", KN: "Kamil", TPN: "Kamil" });
  assert.deepEqual(rejouer({ N12: "x", N13: "y" }, { avant: { N12: "y" }, apres: {} }), { N12: "x" }, "4 · annuler un remplaçant assis à côté");
  assert.deepEqual(reecrire({ N9: "a", ZN: "demain", FN: "9-9-9" }, (p) => poser(p, "b", "N8")), { N9: "a", N8: "b", ZN: "demain", FN: "9-9-9" }, "4 · un réglage d'une version plus récente reste");
}
assert.deepEqual([direAdversaire({ B7: "Adil Zerhoui", B9: "Adil" }, "B7"), direAdversaire({ B7: "Adil Zerhoui", N9: "Adil" }, "B7")], ["Adil Zerhoui (AD)", "Adil"], "4 · deux Adil en face : on dit lequel");

// Les liens (liens.ts), sur deux saisons.
{
  const ligne = (j: number, player: string, team: string, result: string | null, buts = 0, passes = 0) => ({ j, player, team, statut: "Présent", result, sflTime: false, buts, passes, cleanSheet: false, mvp: false });
  const jour = (j: number) => ({ j, date: "D1", sflTime: false });
  const saison = {
    numero: 1, roster: [], convocations: [], journees: [jour(1), jour(2)],
    entries: [ligne(1, "Kylian", "Noirs 1", "Victoire", 0, 3), ligne(1, "Zakary", "Noirs 1", "Victoire", 3, 0), ligne(1, "Adil", "Blancs 1", "Défaite"), ligne(1, "X1", "Blancs 1", "Défaite", 4, 4), ligne(2, "Kylian", "Noirs 1", null), ligne(2, "Adil", "Noirs 1", null), ligne(2, "Zakary", "Blancs 1", null)],
    archives: [{ numero: 0, nom: "Saison 0", cloturee: "", journees: [jour(1)], roster: [], entries: [ligne(1, "Zakary", "Orange", "Nul", 1), ligne(1, "Kylian", "Bleu", "Nul", 1)] }],
  } as unknown as Saison;
  const lire = liensDe(saison);
  const { note, ...faits } = lire("Zakary", "Kylian");
  assert.deepEqual([faits, lire("Kylian", "Zakary").note], [{ ensemble: 1, contre: 1, buts: [3, 3] }, note], "5 · ensemble, l'un contre l'autre, buts et passes D ; dans les deux sens");
  assert.ok(note > lire("Kylian", "Adil").note && lire("Kylian", "Adil").note > 0, "5 · les passes font monter le lien ; jouer contre compte un peu");
  assert.deepEqual([lire("Kylian", "Adil").ensemble, lire("Adil", "X1").note, lire("Kylian", "Personne").note], [0, 0, 0], "5 · ni match à venir, ni place d'Xtratime");
  assert.deepEqual([0, 29, 30, 59, 60, 99].map(tonDe), ["rouge", "rouge", "orange", "orange", "vert", "vert"]);
  for (const f of formations) {
    const traits = voisinsDe(f);
    const places = placesDe(f);
    for (const a of places) for (const b of places) if (a.numero < b.numero && Math.abs(a.u - b.u) < 0.148) assert.ok(Math.abs(a.v - b.v) > 0.2279, `5 · ${f} : ${a.numero} et ${b.numero} se couvrent`);
    assert.ok(traits.length >= 13 && traits.length <= 24 && placesDe(f).every((p) => traits.some((t) => t.includes(p.numero))), `5 · ${f} : chacun a un voisin`);
  }
  for (const f of ["4-4-2", "4-4-2 double pivot", "4-2-3-1", "4-5-1"] as const) assert.ok(["2-7", "3-11"].every((c) => voisinsDe(f).some((t) => [...t].sort((x, y) => x - y).join("-") === c)), `5 · ${f} : chaque latéral est lié à son ailier`);
  const inverse = lire("Adil", "Zakary");
  assert.deepEqual([inverse.ensemble, inverse.contre, inverse.buts], [0, 1, [0, 0]]);
  assert.deepEqual([traitsDe({ N9: "Kylian", N1: "Zakary" }, "Noirs", lire), noteDeLien([])], [[], null], "5 · deux places sans lien, pas de trait");
  const duo = traitsDe({ N4: "Kylian", N5: "Zakary" }, "Noirs", lire);
  assert.deepEqual([duo.map((t) => [t.a, t.b].sort()), noteDeLien(duo)], [[["N4", "N5"]], note]);
}
// La compo auto suit la formation : vingt-deux postes, vingt-deux joueurs à leur poste.
for (const f of formations) {
  const effectif = placesDe(f).flatMap((p, i) => [{ nom: `n${p.numero}`, poste: p.role, note: 80 - i }, { nom: `b${p.numero}`, poste: p.role, note: 80 - i }]);
  const auto = completer(choisirFormation(choisirFormation({}, "Noirs", f), "Blancs", f), effectif);
  const justes = placesPrises(auto).filter(([cle, nom]) => accord(effectif.find((e) => e.nom === nom)!.poste, placesDe(f).find((p) => p.numero === Number(cle.slice(1)))!.role) === 2).length;
  assert.equal(placesPrises(auto).length, 22, `4 · ${f} : tout le monde joue`);
  assert.ok(justes >= 18, `4 · ${f} : ${justes} sur 22 à leur poste`);
}
// Son brouillon d'aujourd'hui, sans formation ni capitaine : rien ne bouge.
const ancien = Object.fromEntries([...Array.from({ length: 16 }, (_, i) => `N${i + 2}`), ...Array.from({ length: 11 }, (_, i) => `B${i + 1}`), "B14", "B15", "B16", "B17"].map((cle, i) => [cle, `j${i}`]));
assert.ok(memesPlaces(lirePlaces(ancien), ancien), "4 · une feuille d'avant se relit telle quelle");
assert.deepEqual(forceDe({}, "Noirs", () => 80), { note: null, ATT: null, MIL: null, DÉF: null });
assert.deepEqual(forceDe({ N9: "a", N7: "b", N6: "c", N1: "d", N12: "e", NC: "f" }, "Noirs", (nom) => ({ a: 90, b: 80, c: 70, d: 60, e: 10, f: 10 })[nom]), { note: 75, ATT: 85, MIL: 70, DÉF: 60 }, "4 · ni le banc ni le coach ne comptent");

// Un geste refait sur une feuille qui a bougé : le mien, et rien de celui d'un autre admin.
const refait = (places: Places, avant: Places, apres: Places) => rejouer(places, { avant, apres });
let sort = 7;
const hasard = (n: number) => (sort = (sort * 48271) % 2147483647) % n;
const cles = ["A", ...["N", "B"].flatMap((c) => ["C", ...Array.from({ length: 14 }, (_, i) => i + 1)].map((n) => `${c}${n}`))];
for (let tour = 0; tour < 4000; tour++) {
  let avant: Places = {};
  for (let i = hasard(20); i > 0; i--) avant = poser(avant, `j${hasard(26)}`, cles[hasard(cles.length)]);
  const nom = `j${hasard(26)}`;
  const poste = `N${2 + hasard(10)}`;
  if (hasard(2)) avant = donnerPressing(avant, poste, `B${1 + hasard(11)}`);
  if (hasard(2)) avant = basculerRole(choisirFormation(avant, "Noirs", formations[hasard(9)]), ROLES_EQUIPE[hasard(4)], `j${hasard(26)}`);
  const apres = [
    () => poser(avant, nom, cles[hasard(cles.length)]),
    () => retirer(avant, nom),
    () => completer(avant, venus(26)),
    () => basculerRole(avant, "capitaine", nom),
    () => choisirFormation(avant, hasard(2) ? "Noirs" : "Blancs", formations[hasard(9)]),
    () => basculerRole(avant, "penaltys", nom),
    () => donnerPressing(avant, poste, hasard(2) ? "haut" : `B${1 + hasard(11)}`),
    () => donnerPlacement(avant, poste, hasard(2) ? "monte" : "reste"),
  ][hasard(8)]();
  assert.deepEqual(refait(avant, avant, apres), apres, "4 · refait sur la même feuille, le même geste");
  assert.deepEqual(refait(apres, avant, apres), apres, "4 · refait deux fois, rien de plus");
  assert.deepEqual(refait(apres, apres, avant), avant, "4 · annulé, la feuille d'avant");
  let autre = avant;
  for (let i = hasard(6); i > 0; i--) autre = poser(autre, `k${hasard(9)}`, cles[hasard(cles.length)]);
  if (hasard(2)) autre = donnerPressing(autre, poste, "zone");
  if (hasard(2)) autre = choisirFormation(autre, "Noirs", formations[hasard(9)]);
  if (hasard(2)) autre = basculerRole(autre, "capitaine", `k${hasard(9)}`);
  const nous = refait(autre, avant, apres);
  if (pressingDe(autre, poste) === "zone" && pressingDe(avant, poste) !== "zone") assert.equal(pressingDe(nous, poste), "zone", "4 · la consigne qu'un autre vient de donner reste");
  for (const camp of ["Noirs", "Blancs"] as const) {
    if (formationDe(autre, camp) !== formationDe(avant, camp)) assert.equal(formationDe(nous, camp), formationDe(autre, camp), "4 · la formation qu'un autre vient de choisir reste");
    const brassard = capitaineDe(autre, camp);
    const la = brassard && placeDe(nous, brassard);
    if (la && la[0] === camp[0] && !la.endsWith("C") && (brassard !== capitaineDe(avant, camp) || brassard === capitaineDe(apres, camp))) assert.equal(capitaineDe(nous, camp), brassard, "4 · le brassard d'un autre admin, ou que personne n'a repris, reste");
  }
  const l2 = placesPrises(nous).map(([, n]) => n);
  assert.equal(new Set(l2).size, l2.length, "4 · personne deux fois, même à deux admins");
  assert.ok(placesPrises(autre).map(([, n]) => n).filter((n) => n[0] === "k").every((n) => l2.includes(n)), "4 · ceux qu'un autre vient de poser restent");
}
assert.deepEqual(refait({ N8: "c", KN: "c" }, { N9: "a", N8: "c", KN: "c" }, { N9: "a", N8: "c", KN: "a" }), { N8: "c", KN: "c" }, "4 · le brassard donné à quelqu'un qui vient de sortir ne se perd pas");
assert.deepEqual(refait({ N9: "Kamil", B9: "Souley", A: "Joad" }, { N9: "Kamil" }, {}), { B9: "Souley", A: "Joad" }, "4 · annuler ne rend pas la feuille d'avant l'autre admin");

assert.deepEqual([equipesDe(base), equipesDe({ ...base, feuille: { places: { N9: "a" }, publiee: false } }), equipesDe({ ...base, feuille: { places: { N9: "a" }, publiee: true } })], [null, null, { N9: "a" }], "4 · un brouillon ne se montre pas");

// 5 · Jamais une journée.
const racine = join(__dirname, "..");
const lire = (f: string) => readFileSync(join(racine, f), "utf8");
const fichiers = ["src/lib/sfl/concepts.ts", "src/lib/sfl/concepts-demo.ts", "src/lib/sfl/onze.ts", "src/lib/sfl/formations.ts", "src/lib/sfl/consignes.ts", ...["composer-onze", "consignes-onze", "reserve-onze", "joueur-onze", "terrain-equipe", "choisir-formation"].map((f) => `src/components/sfl/admin/journee/${f}.tsx`), "src/hooks/use-concepts.ts", ...readdirSync(join(racine, "src/components/sfl/concepts")).map((f) => `src/components/sfl/concepts/${f}`)];
for (const f of fichiers) assert.doesNotMatch(lire(f), /from\("(convocations|presence|saison)"\)|saisie\/(store|mutations|sync)/, `5 · ${f} touche à la ligue`);
const sql = lire("supabase/schema.sql");
const partie = sql.slice(sql.indexOf("Les concepts de la SFL"));
assert.doesNotMatch(partie.slice(0, partie.indexOf("add table public.concepts, public.concept_joueurs")), /public\.(convocations|presence|saison)\b/, "5 · le schéma des concepts touche à la ligue");
assert.match(lire("src/app/map/page.tsx"), /if \(m\.partie \|\| m\.concept\) return \[\];/, "5 · un concept prend la feuille d'une convocation");

console.log("concepts-check : tout est ok");
