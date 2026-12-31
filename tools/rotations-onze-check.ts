// Les rotations du 11 contre 11 (Bola, 31/12/2026 : « pour pas qu'il y en ait un
// qui joue que 15 minutes » ; « un joueur sorti peut revenir »). Ce contrôle
// tient, de six à vingt joueurs de champ, avec ou sans second gardien :
//   1 · le plan calculé : chaque place une fois, le même temps de jeu à une période près,
//       le minimum annoncé, jamais deux périodes de suite au banc si on peut l'éviter ;
//   2 · ce que l'admin change : l'échange, et rien d'autre ; tenu par la feuille ;
//   3 · une équipe qui change après coup : aucun trou qu'on puisse combler ;
//   4 · les changements : chaque entrant a son sortant ;
//   5 · la feuille reste sous la limite de la base (concept_feuilles.places).
//
//   npx tsx tools/rotations-onze-check.ts

import assert from "node:assert/strict";
import { accord, FORMATIONS, roleDe, type Formation } from "../src/lib/sfl/formations";
import { CAMPS, choisirFormation, cleDe, joueursDe, lirePlaces, memesPlaces, placeDe, placesPrises, poser, reecrire, rejouer, retirer, type Places } from "../src/lib/sfl/onze";
import { changementsDe, choisirDecoupe, decoupeDe, DECOUPES, direTour, feuilleDuTour, garderTour, meilleureDecoupe, memeEquipe, minimumDe, partagentLeBut, planAuto, planDe, rendreAuto, tempsDeJeu, type Decoupe, type Plan } from "../src/lib/sfl/rotations-onze";
import type { Camp } from "../src/lib/sfl/maillots";

const MT = 45;
let graine = 11;
const hasard = (n: number) => (graine = (graine * 48271) % 2147483647) % n;
const POSTES = ["DG", "DC", "DD", "MDC", "MC", "MOC", "AG", "AD", "AT", "MC/AG", "DD/DG", null];
const postes = new Map<string, string | null>();
const poste = (nom: string) => postes.get(nom);

/** Une équipe : `champ` joueurs de champ et `gardiens` gardiens, le premier au but. */
function equipe(camp: Camp, champ: number, gardiens: number, places: Places = {}): Places {
  const suite = { ...places };
  const l = camp[0];
  if (gardiens) suite[cleDe(camp, 1)] = `${l}g1`;
  for (let i = 0; i < champ; i++) suite[cleDe(camp, 2 + i)] = `${l}${i}`;
  for (let i = 1; i < gardiens; i++) suite[cleDe(camp, 2 + Math.max(10, champ) + i)] = `${l}g${i + 1}`;
  for (let i = 0; i < gardiens; i++) postes.set(`${l}g${i + 1}`, "G");
  for (let i = 0; i < champ; i++) postes.set(`${l}${i}`, POSTES[hasard(POSTES.length)]);
  return suite;
}
const joues = (plan: Plan, nom: string) => plan.tours.filter((o) => o.includes(nom)).length;
const suivis = (plan: Plan, nom: string) => plan.tours.filter((o, t) => t && !o.includes(nom) && !plan.tours[t - 1].includes(nom)).length;
const unParPlace = (plan: Plan, quoi: string) =>
  plan.tours.forEach((o, t) => {
    const noms = o.filter((n) => n);
    assert.equal(new Set(noms).size, noms.length, `${quoi} · personne deux fois, période ${t + 1}`);
  });

// 1 · Le plan calculé.
const formations = Object.keys(FORMATIONS) as Formation[];
let lent = 0;
for (let champ = 6; champ <= 20; champ++)
  for (const decoupe of DECOUPES)
    for (const gardiens of [0, 1, 2]) {
      const quoi = `1 · ${champ} au champ, ${gardiens} au but, ${decoupe} périodes`;
      const places = choisirFormation(equipe("Noirs", champ, gardiens), "Noirs", formations[hasard(formations.length)]);
      const avant = performance.now();
      const plan = planDe(places, "Noirs", decoupe, poste);
      lent = Math.max(lent, performance.now() - avant);
      assert.equal(plan.manuel, false);
      assert.equal(plan.tours.length, decoupe);
      unParPlace(plan, quoi);
      const debout = Math.min(10, champ) + Math.min(1, gardiens);
      for (const o of plan.tours) assert.equal(o.filter((n) => n).length, debout, `${quoi} · toutes les places tenues`);
      assert.ok(plan.tours[0].every((nom, n) => !n || nom === places[cleDe("Noirs", n)]), `${quoi} · le départ est celui de la feuille`);
      const dansLeChamp = Array.from({ length: champ }, (_, i) => `N${i}`);
      const n = dansLeChamp.map((nom) => joues(plan, nom));
      assert.ok(Math.max(...n) - Math.min(...n) <= 1, `${quoi} · le même temps de jeu à une période près (${n.join(" ")})`);
      const minutes = tempsDeJeu(places, "Noirs", plan, MT).filter(({ nom }) => !nom.startsWith("Ng")).map((x) => x.minutes);
      assert.equal(Math.min(...minutes), minimumDe(places, decoupe, poste, MT), `${quoi} · le minimum annoncé est tenu`);
      if (champ <= 15) assert.equal(dansLeChamp.reduce((s, nom) => s + suivis(plan, nom), 0), 0, `${quoi} · jamais deux périodes de suite au banc`);
      if (gardiens === 2) assert.deepEqual(["Ng1", "Ng2"].map((nom) => joues(plan, nom)), [decoupe / 2, decoupe / 2], `${quoi} · une mi-temps chacun au but`);
      assert.ok(plan.tours.every((o) => !gardiens || accord(poste(o[1]!), "G") === 2), `${quoi} · un gardien au but`);
    }
assert.ok(lent < 1500, `1 · un plan se calcule vite (${Math.round(lent)} ms)`);
// Six remplaçants (son message) : 56 minutes au moins, sept rotations.
{
  const places = equipe("Blancs", 16, 1, equipe("Noirs", 16, 1));
  assert.equal(meilleureDecoupe(places, poste, MT), 8);
  assert.equal(minimumDe(places, 8, poste, MT), 56);
  assert.deepEqual(DECOUPES.map((d) => minimumDe(equipe("Noirs", 15, 1), d, poste, MT)), [45, 60, 56]);
  assert.equal(minimumDe(equipe("Noirs", 10, 1), 4, poste, MT), 90, "1 · sans banc, tout le match");
}
assert.deepEqual(Array.from({ length: 8 }, (_, t) => direTour(t, 8, MT)), ["0′", "11′", "22′", "34′", "Mi-temps", "56′", "67′", "79′"]);
// Chacun à son poste quand c'est possible : deux joueurs par place, personne ne change de poste.
for (const f of formations) {
  const places = choisirFormation(equipe("Noirs", 20, 1), "Noirs", f);
  for (let k = 0; k < 20; k++) postes.set(`N${k}`, roleDe(f, 2 + (k % 10)));
  const plan = planDe(places, "Noirs", 6, poste);
  const hors = plan.tours.flatMap((o) => o.flatMap((nom, n) => (n > 1 && accord(poste(nom!), roleDe(f, n)) !== 2 ? [nom] : [])));
  assert.deepEqual(hors, [], `1 · ${f} : tous à leur poste`);
}

// 2, 3, 4 · Ce que l'admin change, puis ce qui bouge dans l'équipe.
for (let essai = 0; essai < 120; essai++) {
  let places = equipe("Blancs", 8 + hasard(12), hasard(3), equipe("Noirs", 11 + hasard(7), 1 + hasard(2)));
  const decoupe = decoupeDe(places, poste, MT);
  const plans = (p: Places, d: Decoupe) => Object.fromEntries(CAMPS.map((c) => [c, planDe(p, c, d, poste)])) as Record<Camp, Plan>;
  for (let geste = 0; geste < 3; geste++) {
    const avant = plans(places, decoupe);
    const tour = 1 + hasard(decoupe - 1);
    const vue = feuilleDuTour(places, avant, tour);
    assert.deepEqual(CAMPS.map((c) => joueursDe(vue, c).sort()), CAMPS.map((c) => joueursDe(places, c).sort()), "2 · la période montre toute l'équipe");
    const camp = CAMPS[hasard(2)];
    const debout = joueursDe(vue, camp).filter((nom) => Number(placeDe(vue, nom)!.slice(1)) <= 11);
    const [a, b] = [debout[hasard(debout.length)], joueursDe(vue, camp)[hasard(joueursDe(vue, camp).length)]];
    if (a === b) continue;
    assert.equal(memeEquipe(placeDe(vue, a)!, placeDe(vue, b)!), camp);
    const change = poser(vue, b, placeDe(vue, a)!);
    const suite = garderTour(places, camp, avant[camp], tour, change);
    assert.ok(memesPlaces(lirePlaces(JSON.parse(JSON.stringify(suite))), suite), "2 · la feuille se relit telle quelle");
    assert.deepEqual(placesPrises(suite), placesPrises(places), "2 · la compo ne bouge pas");
    const apres = plans(suite, decoupeDe(suite, poste, MT));
    assert.ok(apres[camp].manuel);
    unParPlace(apres[camp], "2");
    apres[camp].tours.forEach((o, t) => {
      const attendu = t === tour ? Array.from({ length: 12 }, (_, n) => (n ? change[cleDe(camp, n)] : undefined)) : avant[camp].tours[t];
      // Une équipe incomplète : la place vide se comble avec celui qu'on vient d'asseoir.
      if (t !== tour || attendu.slice(2).every((nom) => nom)) assert.deepEqual([...o], [...attendu], `2 · période ${t + 1} : l'échange, et rien d'autre`);
    });
    const autre = CAMPS.find((c) => c !== camp)!;
    assert.deepEqual(apres[autre], avant[autre], "2 · l'autre équipe ne bouge pas");
    // Refait sur la même feuille, refait deux fois, annulé.
    assert.deepEqual(rejouer(places, { avant: places, apres: suite }), suite);
    assert.deepEqual(rejouer(suite, { avant: places, apres: suite }), suite);
    assert.deepEqual(rejouer(suite, { avant: suite, apres: places }), places, "2 · annuler rend le plan d'avant");
    assert.deepEqual(reecrire(places, () => suite), suite);
    places = suite;
  }
  // Un joueur s'en va, un autre arrive : le plan gardé n'a pas de trou qu'on puisse combler.
  const parti = joueursDe(places, "Noirs")[2 + hasard(8)];
  let bouge = retirer(places, parti);
  if (hasard(2)) bouge = poser(bouge, "nouveau", placeDe(places, parti)!);
  const apres = plans(bouge, decoupe);
  for (const camp of CAMPS) {
    const plan = apres[camp];
    unParPlace(plan, "3");
    const equipe = joueursDe(bouge, camp);
    assert.ok(plan.tours.every((o) => o.every((nom) => !nom || equipe.includes(nom))), "3 · personne qui n'est plus là");
    const auChamp = equipe.filter((nom) => accord(poste(nom), "G") !== 2 || nom === bouge[cleDe(camp, 1)]).length;
    plan.tours.slice(1).forEach((o, t) => {
      const vides = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((n) => !o[n]).length;
      const assis = equipe.filter((nom) => !o.includes(nom) && accord(poste(nom), "G") !== 2).length;
      assert.ok(!vides || !assis, `3 · ${camp}, période ${t + 2} : une place vide et quelqu'un au banc (${auChamp})`);
    });
    // 4 · Les changements racontent exactement le passage d'un onze au suivant.
    plan.tours.forEach((o, t) => {
      const { changements, bougent } = changementsDe(plan, t);
      if (!t) return assert.deepEqual([changements, bougent], [[], []]);
      const hier = plan.tours[t - 1];
      const tries = (l: (string | undefined)[]) => l.filter((x) => x).sort();
      assert.deepEqual(tries(changements.map((c) => c.entre)), tries(o.filter((nom) => !hier.includes(nom))), "4 · tous les entrants");
      assert.deepEqual(tries(changements.map((c) => c.sort)), tries(hier.filter((nom) => !o.includes(nom))), "4 · tous les sortants, une fois");
      for (const { nom, numero } of bougent) assert.ok(o[numero] === nom && hier.includes(nom) && hier[numero] !== nom);
    });
  }
  // Rendu au calcul : comme si on n'y avait jamais touché.
  const rendu = CAMPS.reduce(rendreAuto, places);
  assert.ok(Object.keys(rendu).every((cle) => cle[0] !== "R"), "2 · l'auto ne laisse rien dans la feuille");
  assert.deepEqual(CAMPS.map((c) => planDe(rendu, c, decoupe, poste).tours), CAMPS.map((c) => planAuto(rendu, c, decoupe, poste)));
  const autreRythme = choisirDecoupe(places, 4);
  assert.deepEqual([decoupeDe(autreRythme, poste, MT), Object.keys(autreRythme).filter((cle) => cle[0] === "R")], [4, ["R"]], "2 · un autre rythme repart de zéro");
}
// Le gardien s'en va après un échange à la main : le but est à celui que la compo y met, même s'il n'est pas gardien.
// Un joueur de champ s'en va : celui qui prend sa place joue autant que les autres.
for (const [champ, decoupe] of [[14, 6], [15, 6], [16, 8]] as const) {
  const depart = equipe("Noirs", champ, 1);
  postes.set("volontaire", "MC").set("nouveau", "MC");
  const plan = planDe(depart, "Noirs", decoupe, poste);
  const vue = feuilleDuTour(depart, { Noirs: plan, Blancs: plan }, 2);
  const main = garderTour(depart, "Noirs", plan, 2, poser(vue, vue.N12, "N9"));
  for (const [nom, places] of [["volontaire", poser(retirer(main, "Ng1"), "volontaire", "N1")], [main.N12, poser(retirer(main, "Ng1"), main.N12, "N1")]] as const)
    assert.ok(planDe(places, "Noirs", decoupe, poste).tours.every((o) => o[1] === nom), `3 · ${champ} au champ : ${nom} garde le but tout le match`);
  const moins = minimumDe(depart, decoupe, poste, MT) - 90 / decoupe;
  for (let i = 0; i < champ; i++) {
    const places = poser(retirer(main, `N${i}`), "nouveau", placeDe(main, `N${i}`)!);
    const minutes = tempsDeJeu(places, "Noirs", planDe(places, "Noirs", decoupe, poste), MT).find((x) => x.nom === "nouveau")!.minutes;
    assert.ok(minutes >= Math.floor(moins), `3 · ${champ} au champ, N${i} remplacé : ${minutes} min`);
  }
}
// Pas de gardien au départ, un autre au banc : le départ reste celui de la feuille.
{
  const places = retirer(equipe("Noirs", 14, 2), "Ng1");
  assert.deepEqual(planDe(places, "Noirs", 6, poste).tours.map((o) => o[1]), [undefined, ...Array(5).fill("Ng2")]);
  assert.deepEqual([partagentLeBut(places, "Noirs", poste), partagentLeBut(equipe("Noirs", 14, 2), "Noirs", poste)], [[], ["Ng1", "Ng2"]]);
}
// Deux admins : annuler son rythme ne change pas celui du plan qu'un autre a gardé dessus.
{
  const depart = equipe("Blancs", 16, 1, equipe("Noirs", 16, 1));
  const trois = choisirDecoupe(depart, 4);
  const plan = planDe(trois, "Noirs", 4, poste);
  const vue = feuilleDuTour(trois, { Noirs: plan, Blancs: planDe(trois, "Blancs", 4, poste) }, 1);
  const sien = garderTour(trois, "Noirs", plan, 1, poser(vue, vue.N12, "N9"));
  assert.deepEqual(rejouer(sien, { avant: trois, apres: depart }), sien, "2 · le plan d'un autre admin garde son rythme");
  assert.deepEqual(rejouer(trois, { avant: trois, apres: depart }), depart, "2 · seul, annuler rend le rythme d'avant");
  assert.equal(rejouer(sien, { avant: sien, apres: choisirDecoupe(sien, 6) }).R, "6");
}
// Une valeur inconnue dans la feuille ne casse rien.
assert.equal(decoupeDe({ ...equipe("Noirs", 12, 1), R: "5" }, poste, MT), meilleureDecoupe(equipe("Noirs", 12, 1), poste, MT));
assert.deepEqual(lirePlaces({ N2: "a", R: "6", R2N2: "a", R9N2: "a", R2N12: "a", R1N2: "a", RN: "a" }), { N2: "a", R: "6", R2N2: "a" });

// 5 · Le pire : deux équipes de vingt et un, des noms longs, huit périodes gardées à la main, toutes les consignes.
{
  const long = (nom: string) => `${nom} Bouzenita-Lao`.slice(0, 18);
  let places = Object.fromEntries(Object.entries(equipe("Blancs", 20, 1, equipe("Noirs", 20, 1))).map(([cle, nom]) => [cle, long(nom)]));
  for (const camp of CAMPS) places = garderTour(places, camp, planDe(places, camp, 8, poste), 1, feuilleDuTour(places, Object.fromEntries(CAMPS.map((c) => [c, planDe(places, c, 8, poste)])) as Record<Camp, Plan>, 1));
  for (const l of ["N", "B"]) for (let n = 2; n <= 11; n++) Object.assign(places, { [`P${l}${n}`]: `${l === "N" ? "B" : "N"}11`, [`M${l}${n}`]: "monte" });
  const taille = Object.entries(places).reduce((s, [cle, nom]) => s + cle.length + nom.length + 8, 2);
  assert.ok(Object.keys(places).filter((cle) => cle[0] === "R").length === 1 + 2 * 7 * 11 && taille < 8000, `5 · ${taille} caractères`);
}
console.log(`rotations-onze-check : tout est ok (${Math.round(lent)} ms au plus par plan)`);
