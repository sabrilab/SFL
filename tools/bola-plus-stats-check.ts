// Banc des stats du paywall Bola Plus (lib/sfl/bola-plus-stats.ts) : le tunnel en
// personnes, les admins exclus, les périodes, les offerts à part.  npx tsx tools/bola-plus-stats-check.ts
import assert from "node:assert/strict";
import { calculer, debut, jourParis, pourCent, type Brut } from "../src/lib/sfl/bola-plus-stats";

const ms = (iso: string) => Date.parse(iso);
const maintenant = ms("2026-12-10T12:00:00Z");
const v = (joueur: string, evenement: string, jour: string, o: { source?: string; formule?: string; fois?: number } = {}) => ({
  joueur,
  nom: joueur.toUpperCase(),
  evenement,
  source: o.source ?? "",
  formule: o.formule ?? null,
  jour,
  fois: o.fois ?? 1,
  dernier: `${jour}T10:00:00Z`,
});

const brut: Brut = {
  admins: ["sabri"],
  stripe: true,
  vues: [
    v("a", "feuille", "2026-12-08"),
    v("a", "feuille-ouverte", "2026-12-08"),
    v("a", "page", "2026-12-08", { source: "ecran-du-jour", fois: 3 }),
    v("a", "clic", "2026-12-08", { formule: "annuel" }),
    v("b", "capsule", "2026-12-09"),
    v("b", "capsule-rangee", "2026-12-09"),
    v("c", "requis", "2026-12-10"),
    v("c", "page", "2026-12-10", { source: "convocation" }),
    v("d", "feuille", "2026-12-10"),
    v("d", "feuille-plus-tard", "2026-12-10"),
    v("sabri", "page", "2026-12-10"),
    v("vieux", "page", "2026-12-01"),
  ],
  passages: [
    { joueur: "a", nom: "A", formule: "annuel", statut: "complete", centimes: 16890, le: ms("2026-12-08T20:00:00Z") },
    { joueur: "c", nom: "C", formule: "mensuel", statut: "expired", centimes: 0, le: ms("2026-12-10T09:00:00Z") },
    { joueur: "e", nom: "E", formule: "annuel", statut: "complete", centimes: 0, le: ms("2026-12-09T09:00:00Z") },
    { joueur: "sabri", nom: "Sabri", formule: "annuel", statut: "complete", centimes: 0, le: ms("2026-12-09T09:00:00Z") },
  ],
  abos: [{ joueur: "a", nom: "A", formule: "annuel", statut: "active", centimes: 16890, source: "ecran-du-jour", le: ms("2026-12-08T20:00:00Z") }],
};

assert.equal(jourParis(ms("2026-12-08T23:30:00Z")), "2026-12-09");
assert.equal(debut("7j", maintenant), "2026-12-04");
assert.equal(debut("tout", maintenant), null);

const s = calculer(brut, "ouverture", maintenant);
// a (payé), b (capsule), c (requis + clic Stripe), d (feuille), e (payé par code, sans vue notée)
assert.deepEqual(
  s.tunnel.map((m) => m.personnes),
  [5, 3, 3, 2]
);
assert.equal(s.ventes.payees, 1);
assert.equal(s.ventes.offertes, 1);
assert.equal(s.ventes.centimes, 16890);
assert.equal(s.abandons.personnes, 1); // c
assert.equal(s.abandons.pagesExpirees, 1);
assert.equal(s.feuille.vues, 2);
assert.equal(s.feuille.touches, 1);
assert.equal(s.feuille.ranges, 1);
assert.equal(s.capsule.ranges, 1);
assert.equal(s.requis.vues, 1);
assert.equal(pourCent(s.conversion), "40 %");
assert.equal(s.personnes[0].etape, "paye");
assert.ok(!s.personnes.some((p) => p.joueur === "sabri"), "les admins ne comptent pas");
assert.ok(!s.personnes.some((p) => p.joueur === "vieux"), "hors période");
assert.equal(s.personnes.find((p) => p.joueur === "a")?.pages, 3);
assert.equal(s.personnes.find((p) => p.joueur === "e")?.offert, true);
const conv = s.sources.find((l) => l.source === "convocation");
assert.deepEqual(conv, { source: "convocation", page: 1, clic: 1, paye: 0 });
assert.deepEqual(s.formules.find((f) => f.formule === "annuel"), { formule: "annuel", clic: 2, paye: 2 });

const auj = calculer(brut, "jour", maintenant);
assert.deepEqual(
  auj.tunnel.map((m) => m.personnes),
  [2, 1, 1, 0]
);
assert.equal(calculer(brut, "tout", maintenant).tunnel[0].personnes, 6);
assert.equal(calculer({ ...brut, vues: [], passages: [], abos: [] }, "tout", maintenant).conversion, null);

console.log("bola-plus-stats : ok");
