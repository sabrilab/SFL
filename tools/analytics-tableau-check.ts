// Le tableau d'Analytics (09/12/2026, lib/sfl/analytics-tableau.ts) : actifs,
// dimanches de journée, fidélité, cohortes, chaleur, entonnoir, rubriques.
//   npx tsx tools/analytics-tableau-check.ts
import assert from "node:assert/strict";
import { lundi, nomsDeZone, rubriqueDe, tableau, totalZone } from "../src/lib/sfl/analytics-tableau";
import { DAY, debutJour, type Evenement } from "../src/lib/sfl/retention";

// Mercredi 09/12/2026, 15 h (Paris).
const now = new Date("2026-12-09T15:00:00+01:00").getTime();
const minuit = debutJour(now);
const jour = (i: number, h = 12) => minuit - i * DAY + h * 3600_000; // il y a i jours, à h heures
const ev = (name: string, at: number, path = "/ligue"): Evenement => ({ name, kind: "view", path, session: "s", at });

assert.equal(new Date(lundi(now)).getDay(), 1);
assert.equal(lundi(now), debutJour(new Date("2026-12-07T10:00:00+01:00").getTime()));

const evenements: Evenement[] = [];
// Pilier : présent les 40 derniers jours.
for (let i = 0; i < 40; i++) evenements.push(ev("Pilier", jour(i)));
// Parti : 3 jours il y a 30 à 32 jours.
for (let i = 30; i < 33; i++) evenements.push(ev("Parti", jour(i)));
// À relancer : 12 jours il y a 10 à 21 jours.
for (let i = 10; i < 22; i++) evenements.push(ev("Relance", jour(i), "/vestiaire"));
// Nouveau : arrivé hier, deux fois dans l'heure (une seule présence).
evenements.push(ev("Nouveau", jour(1, 18)), ev("Nouveau", jour(1, 18) + 600_000, "/profil"));
// L'admin ne compte jamais.
for (let i = 0; i < 40; i++) evenements.push(ev("Sabri", jour(i)));

const profiles = [
  { name: "Pilier", contact_email: null, created_at: jour(40) },
  { name: "Parti", contact_email: null, created_at: jour(33) },
  { name: "Relance", contact_email: null, created_at: jour(22) },
  { name: "Nouveau", contact_email: null, created_at: jour(1) },
  { name: "Sabri", contact_email: null, created_at: jour(60), admin: true },
];
// J9 le dimanche 06/12 (il y a 3 jours), J8 le 29/11.
const journees = [
  { at: jour(10, 11), nom: "J8" },
  { at: jour(3, 11), nom: "J9" },
  { at: jour(-4, 11), nom: "J10" }, // à venir : ignorée
];
const site = [
  { visiteur: "a", etape: "site", t: jour(2) },
  { visiteur: "b", etape: "site", t: jour(2) },
  { visiteur: "a", etape: "connexion", t: jour(2) },
  { visiteur: "a", etape: "cree", t: jour(2) },
  { visiteur: "c", etape: "site", t: jour(80) }, // hors fenêtre
];

const t = tableau({ evenements, profiles, journees, site, now, fenetre: 56 });

// Actifs : Pilier et Nouveau sur 7 j.
assert.equal(t.actifs7, 2);
assert.equal(t.actifs7Avant, 2); // Pilier + Relance (vu de 10 à 21 j, donc dans les 7 à 13 j)
assert.equal(t.actifs7Serie.length, 9);
assert.equal(t.actifs7Serie.at(-1), t.actifs7);

// Le dernier dimanche passé : J9, avec Pilier seul ; record d'avant = J8 (Pilier + Relance).
assert.equal(t.dimanche?.journee, "J9");
assert.equal(t.dimanche?.n, 1);
assert.equal(t.dimanche?.recordAvant, 2);
assert.deepEqual(t.dimanches, [2, 1]);

// Actifs par jour : 56 jours, le dernier aujourd'hui ; J9 marqué ; Sabri absent.
assert.equal(t.parJour.length, 56);
assert.equal(t.parJour.at(-1)!.t, minuit);
assert.equal(t.parJour.at(-1)!.n, 1);
assert.equal(t.parJour.find((j) => j.journee === "J9")?.t, debutJour(jour(3)));
assert.equal(t.parJour.find((j) => j.t === debutJour(jour(1)))?.n, 2);
// La moyenne 7 j n'existe qu'avec 7 jours de journal derrière.
assert.equal(t.parJour[0].moy7, null);
assert.ok(t.parJour.at(-1)!.moy7! > 0);

// Fidélité : 4 joueurs, chacun à sa place.
assert.equal(t.joueurs, 4);
assert.deepEqual(t.fidelite[0][3].noms, ["Pilier"]); // vu aujourd'hui, 40 jours
assert.deepEqual(t.fidelite[0][0].noms, ["Nouveau"]); // vu hier, 1 jour
assert.deepEqual(t.fidelite[2][2].noms, ["Relance"]); // vu il y a 10 j, 12 jours
assert.deepEqual(t.fidelite[3][1].noms, ["Parti"]); // vu il y a 30 j, 3 jours
assert.equal(totalZone(t.fidelite, "Piliers"), 1);
assert.equal(totalZone(t.fidelite, "À relancer"), 1);
assert.equal(totalZone(t.fidelite, "Partis"), 1);
assert.equal(totalZone(t.fidelite, "Nouveaux"), 1);
assert.deepEqual(nomsDeZone(t.fidelite, "À relancer"), ["Relance"]);
assert.equal(t.fidelite.flat().reduce((s, c) => s + c.n, 0), 4);

// Cohortes : 10 semaines au plus ; Pilier arrivé il y a 40 j (hors des 10 semaines ? 40 j < 70 j : dedans).
assert.ok(t.cohortes.length >= 3);
for (const c of t.cohortes) {
  assert.equal(new Date(c.t).getDay(), 1);
  assert.equal(c.n.length, Math.round((lundi(now) - c.t) / (7 * DAY)) + 1);
  assert.ok(c.n.every((v) => v <= c.n[0]));
}
const cNouveau = t.cohortes.find((c) => c.t === lundi(jour(1)))!;
assert.deepEqual(cNouveau.n, [1]);
// S+1 : seules les cohortes dont la semaine d'après est finie.
assert.ok(t.s1.arrives >= 3 && t.s1.revenus <= t.s1.arrives);

// Chaleur : Nouveau ne compte qu'une fois dans son heure.
const hier = (new Date(jour(1, 18)).getDay() + 6) % 7;
assert.equal(t.chaleur[hier][18], 1);
assert.equal(t.chaleur.flat().reduce((s, v) => s + v, 0) > 0, true);
assert.ok(t.pic);

// Entonnoir de getbola.app, sur la fenêtre.
assert.deepEqual(t.site?.map((m) => m.n), [2, 1, 0, 1]);

// Nouveaux comptes : 8 semaines, sans l'admin.
assert.equal(t.nouveaux.length, 8);
assert.equal(t.nouveaux.reduce((s, x) => s + x.n, 0), 4);

// Rubriques.
assert.equal(rubriqueDe("/ligue"), "Actus");
assert.equal(rubriqueDe("/profil/bola-plus?x=1"), "Bola Plus");
assert.equal(rubriqueDe("/"), "Map");
assert.equal(rubriqueDe(null), null);
assert.equal(t.semaines.length, 8);
assert.equal(t.semaines.at(-1), lundi(now));
const actus = t.rubriques.find((r) => r.nom === "Actus")!;
assert.equal(actus.parts.at(-1), 1); // cette semaine, les 2 actifs ont ouvert Actus
for (const r of t.rubriques) for (const p of r.parts) assert.ok(p >= 0 && p <= 1);

// Fenêtre de 7 jours : la chaleur et l'entonnoir rétrécissent.
const t7 = tableau({ evenements, profiles, journees, site, now, fenetre: 7 });
assert.equal(t7.parJour.length, 7);
assert.ok(t7.chaleur.flat().reduce((s, v) => s + v, 0) < t.chaleur.flat().reduce((s, v) => s + v, 0));

console.log("analytics-tableau: ok");
