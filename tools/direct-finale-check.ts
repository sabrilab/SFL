// Vérifie lib/sfl/direct-finale.ts : les Actus du jour de la finale, le match montré
// et le classement qui bouge à chaque geste.
// npx tsx tools/direct-finale-check.ts
import assert from "node:assert/strict";
import { chronoDuJour, directFinale, estLaFinale } from "../src/lib/sfl/direct-finale";
import type { FeuilleDirect } from "../src/lib/sfl/feuille-direct";
import type { ChronoMatch, Phase } from "../src/lib/sfl/chrono-match";
import { figer } from "../src/lib/sfl/revelation";
import { computeStandings, FINALE_PEPITE, saisonJouee } from "../src/lib/sfl/saisie/engine";
import type { MatchEntry, Saison } from "../src/lib/sfl/saisie/types";

// Le barème entier, comme une fois les résultats finaux dévoilés ; en attente : tools/finale-en-attente-check.ts.
FINALE_PEPITE.devoilee = "2026-12-27T00:00:00.000Z";

const a = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 27, h - 1, m));
assert.equal(estLaFinale({ numero: 1 }, 12), true);
assert.equal(estLaFinale({ numero: 1 }, 11), false);
assert.equal(estLaFinale({ numero: 2 }, 12), false, "la J12 de la saison d'après est une journée comme les autres");

const ligne = (j: number, player: string, team: string, x: Partial<MatchEntry> = {}): MatchEntry => ({
  j, player, team, statut: "Présent", result: null, sflTime: true, buts: 0, passes: 0, cleanSheet: false, mvp: false, impact: false, def: false, retard: false, ...x,
});
// Trois niveaux : F (la finale), P (la petite finale), B (le Bronze) ; la finale est composée en premier.
const J11 = (n: string, buts: number) => ligne(11, n, "Noirs 1", { result: "Victoire", buts });
const saison = {
  numero: 1,
  roster: [],
  journees: [
    { j: 11, date: "20 déc.", sflTime: true },
    { j: 12, date: "27 déc.", sflTime: true, mvpAuto: true, matchsDuJour: [{ equipes: ["Noirs 1", "Blancs 1"], heure: "14h40" }, { equipes: ["Noirs 2", "Blancs 2"], heure: "13h20" }, { equipes: ["Noirs 3", "Blancs 3"], heure: "12h00" }] },
  ],
  entries: [
    J11("F1", 20), J11("F2", 19), J11("P1", 10), J11("P2", 9), J11("B1", 2), J11("B2", 1),
    ligne(12, "F1", "Noirs 1"), ligne(12, "F2", "Blancs 1"), ligne(12, "P1", "Noirs 2"), ligne(12, "P2", "Blancs 2"), ligne(12, "B1", "Noirs 3"), ligne(12, "B2", "Blancs 3"),
  ],
} as unknown as Saison;

const avec = (x: Record<string, Partial<MatchEntry>>): Saison => ({ ...saison, entries: saison.entries.map((e) => (e.j === 12 && x[e.player] ? { ...e, ...x[e.player] } : e)) });
const lire = (s: Saison, t: Date, o: { feuilles?: Partial<FeuilleDirect>[]; phases?: Record<string, Phase>; revele?: boolean } = {}) => {
  const vue = o.revele ? s : figer(s, t);
  return directFinale({
    saisonLue: s,
    vue,
    players: computeStandings(saisonJouee(vue)),
    revele: !!o.revele,
    feuilleDe: (e) => (o.feuilles?.find((f) => f.noirs === e[0]) as FeuilleDirect) ?? null,
    phaseDe: (e) => o.phases?.[e[0]] ?? "avant",
    maintenant: t,
  })!;
};
const fini0 = () => ({ B1: { buts: 3, result: "Victoire" }, B2: { result: "Défaite" } }) as Record<string, Partial<MatchEntry>>;
const total = (d: ReturnType<typeof lire>, n: string) => d.classement.find((p) => p.joueur.name === n)!;

// Avant : rien n'a bougé, le Bronze attend, dans l'ordre des heures.
let d = lire(saison, a(9));
assert.deepEqual(d.matchs.map((m) => [m.nom, m.heure, m.phase, m.coef]), [["Le Bronze", "12 h", "avant", 1.5], ["La petite finale", "13 h 20", "avant", 2], ["La finale", "14 h 40", "avant", 3]]);
assert.equal(d.courant, 0);
assert.deepEqual(d.classement.map((p) => [p.joueur.name, p.total, p.gagnes]), [["F1", 24, 0], ["F2", 23, 0], ["P1", 14, 0], ["P2", 13, 0], ["B1", 6, 0], ["B2", 5, 0]]);

// Le coup d'envoi : un nul, la présence comprise.
d = lire(saison, a(12, 2), { phases: { "Noirs 3": "mt1" } });
assert.equal(d.matchs[0].phase, "en-cours");
assert.deepEqual([total(d, "B1").gagnes, total(d, "B2").gagnes, total(d, "P1").gagnes], [2, 2, 0]);

// La finale : un but, il mène ; rejoint, la victoire et le ×3 s'en vont ; dépassé, ils changent de camp.
const enFinale = (x: Record<string, Partial<MatchEntry>>) => lire(avec(x), a(15), { phases: { "Noirs 1": "mt1" } });
d = enFinale({ F1: { buts: 1 } });
assert.equal(d.matchs[d.courant].nom, "La finale");
assert.deepEqual([total(d, "F1").gagnes, total(d, "F2").gagnes], [8, 1]);
d = enFinale({ F1: { buts: 1 }, F2: { buts: 1 } });
assert.deepEqual([total(d, "F1").gagnes, total(d, "F2").gagnes], [3, 3]);
d = enFinale({ F1: { buts: 1 }, F2: { buts: 2, passes: 1 } });
assert.deepEqual([total(d, "F1").gagnes, total(d, "F2").gagnes], [2, 14]);
assert.deepEqual([d.classement[0].joueur.name, d.classement[0].rang, d.classement[0].avant, d.classement[0].total], ["F2", 1, 2, 37]);
// Le MVP calculé dès le premier but ne donne rien avant la révélation.
assert.equal(total(enFinale({ F1: { buts: 1, mvp: true } }), "F1").gagnes, 8);

// La feuille ouverte l'emporte sur la saison, tenue ou libérée ; scellée et relue, la saison reprend.
const feuille = { noirs: "Noirs 1", blancs: "Blancs 1", preneur: "x", fin: null, compteurs: { F1: { buts: 2, passes: 1 }, F2: { csc: 1 } } };
d = lire(saison, a(15), { feuilles: [feuille] });
assert.deepEqual(d.matchs[2].score, [3, 0]);
assert.equal(total(d, "F1").gagnes, 14);
assert.equal(d.matchs[2].phase, "en-cours");
d = lire(saison, a(15, 50), { feuilles: [{ ...feuille, fin: "2026-12-27T14:45:00Z" }] });
assert.deepEqual([d.matchs[2].phase, total(d, "F1").gagnes], ["fini", 14]);

// Libérée pour l'autre admin : elle porte toujours le score.
d = lire(saison, a(15), { feuilles: [{ ...feuille, preneur: null }] });
assert.deepEqual([d.matchs[2].score, d.matchs[2].phase, total(d, "F1").gagnes], [[3, 0], "en-cours", 14]);
// Scellée 0-0 par erreur, rouverte puis libérée : la finale n'a pas commencé, le Bronze se joue.
d = lire(avec({ F1: { result: "Nul" }, F2: { result: "Nul" }, B1: { buts: 1 } }), a(12, 20), { feuilles: [{ ...feuille, preneur: null, compteurs: {} }], phases: { "Noirs 3": "mt1" } });
assert.deepEqual([d.matchs[d.courant].nom, d.matchs[0].phase, d.matchs[2].phase], ["Le Bronze", "en-cours", "avant"]);

// Fini, le résultat enregistré fait foi, avant comme après la révélation : un but ajouté après
// « Fin du match », un but contre son camp que la « Saisie » ne compte pas.
for (const s of [
  avec({ F1: { buts: 2, result: "Nul" }, F2: { buts: 1, result: "Nul" } }),
  avec({ F1: { buts: 2, result: "Victoire" }, F2: { buts: 2, result: "Défaite" } }),
]) {
  const [avant, apres] = [lire(s, a(16, 30)), lire(s, a(19, 5), { revele: true })];
  for (const n of ["F1", "F2"]) assert.equal(total(avant, n).total, total(apres, n).total);
  assert.equal(avant.matchs[2].devant, apres.matchs[2].devant);
}

// Hors des matchs : l'absence injustifiée et le remplaçant venu comptent dès le premier match, pas avant.
const autour = { ...saison, entries: [...saison.entries.filter((e) => !(e.j === 12 && e.player === "B2")), J11("A1", 3), J11("R1", 3), ligne(12, "B2", "Blancs 3"), ligne(12, "A1", null as never, { statut: "Absence injustifiée" }), ligne(12, "R1", null as never)] } as unknown as Saison;
d = lire(autour, a(11));
assert.deepEqual([total(d, "A1").gagnes, total(d, "R1").gagnes], [0, 0]);
d = lire(autour, a(12, 5), { phases: { "Noirs 3": "mt1" } });
assert.deepEqual([total(d, "A1").gagnes, total(d, "R1").gagnes], [-2, 1]);

// Un renfort : sur chaque terrain, les points de ce match-là ; au classement, la journée.
const renfort = { ...avec(fini0()), entries: [...avec(fini0()).entries, ligne(12, "B1", "Noirs 2", { extraTime: true } as Partial<MatchEntry>)] } as Saison;
d = lire(renfort, a(13, 25), { phases: { "Noirs 2": "mt1" } });
const surTerrain = (i: number, n: string) => d.matchs[i].joueurs.flat().find((x) => x.nom === n)!.points;
assert.ok(surTerrain(1, "B1") < surTerrain(0, "B1"));
assert.equal(surTerrain(0, "B1") + surTerrain(1, "B1"), total(d, "B1").gagnes);

// Le chrono essayé la veille ne compte pas.
const chrono = (le: string | null) => ({ lance_le: le }) as ChronoMatch;
assert.equal(chronoDuJour(chrono("2026-12-26T18:00:00Z")), null);
assert.ok(chronoDuJour(chrono("2026-12-27T11:00:00Z")));
assert.ok(chronoDuJour(chrono(null)));

// Le match montré : le dernier fini jusqu'à l'heure du suivant ; un match qui déborde reste.
const fini = { B1: { buts: 1, result: "Victoire" }, B2: { result: "Défaite" } } as Record<string, Partial<MatchEntry>>;
assert.equal(lire(avec(fini), a(13, 10)).courant, 0);
assert.equal(lire(avec(fini), a(13, 20)).courant, 1);
assert.equal(lire(avec({ B1: { buts: 1 } }), a(13, 30)).courant, 0);
assert.equal(lire(avec({ B1: { buts: 1 }, P1: { buts: 1 } }), a(13, 30)).courant, 1);
assert.equal(lire(avec({ B1: { buts: 1 }, P1: { buts: 1 } }), a(13, 30)).matchs[0].phase, "fini");
assert.equal(lire(saison, a(13, 25)).courant, 1); // rien saisi : l'heure décide

// Révélée : le classement est celui de l'app, titres compris, et les places d'avant sont celles d'avant la J12.
const tout = avec({ ...fini, F1: { buts: 1, result: "Défaite", impact: true }, F2: { buts: 2, passes: 1, result: "Victoire", mvp: true }, P1: { result: "Nul" }, P2: { result: "Nul" } });
d = lire(tout, a(19, 5), { revele: true });
assert.deepEqual([total(d, "F1").gagnes, total(d, "F2").gagnes, total(d, "F2").avant, total(d, "F2").rang], [3, 16, 2, 1]);
assert.deepEqual(d.classement.map((p) => p.total), computeStandings(tout).map((p) => p.pp).sort((x, y) => y - x));
// En direct, le même soir, sans les titres : le même compte moins eux.
assert.deepEqual([total(lire(tout, a(18)), "F1").gagnes, total(lire(tout, a(18)), "F2").gagnes], [2, 14]);

// Rien à montrer : brouillon, ou équipes absentes.
assert.equal(lire({ ...saison, journees: saison.journees.map((m) => (m.j === 12 ? { ...m, brouillon: { par: "x", le: "x" } } : m)) } as unknown as Saison, a(9)), null);
assert.equal(lire({ ...saison, entries: saison.entries.filter((e) => e.j !== 12) }, a(9)), null);
console.log("direct de la finale : ok");
