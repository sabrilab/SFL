// Vérifie le MVP calculé match par match et la main de l'admin sur lui
// (saisie/mvp.ts, Bola 08/12) : à la J9, les lignes arrivaient dans le
// désordre (Blancs 1, Blancs 3, Noirs 2, Noirs 1…) et le MVP appariait les
// équipes dans cet ordre : le Match 1 (Noirs 1 – Blancs 1) n'avait pas de
// MVP, Joad l'était à tort. Et les élus des votes lus par la grille
// (votes.ts, titresDecides) sont ceux qu'appliquerVotes pose.
//   npx tsx tools/mvp-grille-check.ts
import assert from "node:assert/strict";
import type { MatchEntry, Saison } from "../src/lib/sfl/saisie/types";
import { appliquerMvpAuto, basculerMvp, mvpCalcules } from "../src/lib/sfl/saisie/mvp";
import { appliquerFeuille } from "../src/lib/sfl/feuille-direct";

const l = (player: string, team: string, result: MatchEntry["result"], buts: number, passes: number, t: Partial<MatchEntry> = {}): MatchEntry => ({
  j: 9, player, team, statut: "Présent", result, sflTime: true, buts, passes,
  cleanSheet: false, mvp: false, impact: false, def: false, retard: false, ...t,
});

// La J9 du 06/12, dans l'ordre de la feuille (notes : buts + passes + 3 par victoire SFL Time).
const entries: MatchEntry[] = [
  l("Adel", "Blancs 1", "Victoire", 8, 0), // 11
  l("Gyro", "Blancs 3", "Victoire", 2, 2),
  l("Ibrahim", "Noirs 2", "Victoire", 0, 2),
  l("Zakary", "Noirs 1", "Défaite", 3, 1),
  l("Youss", "Noirs 2", "Victoire", 5, 6), // 14
  l("Kamil", "Blancs 3", "Victoire", 11, 2), // 16
  l("Miken", "Blancs 2", "Défaite", 5, 2),
  l("Afid", "Noirs 3", "Défaite", 0, 0),
  l("Joad", "Blancs 2", "Défaite", 2, 6), // 8
  l("Amîn", "Blancs 1", "Victoire", 6, 5, { arrets: 1, interceptions: 1 }), // 14
];
const saison: Saison = {
  journees: [{
    j: 9, date: "6 déc.", mvpAuto: true,
    matchsDuJour: [
      { equipes: ["Noirs 1", "Blancs 1"] },
      { equipes: ["Noirs 2", "Blancs 2"] },
      { equipes: ["Noirs 3", "Blancs 3"] },
    ],
  }],
  entries,
} as unknown as Saison;

const mvps = (s: Saison) => s.entries.filter((e) => e.mvp).map((e) => e.player).sort();

// 1 · Un MVP par match, apparié comme le moteur.
const auto = appliquerMvpAuto(saison);
assert.deepEqual(mvps(auto), ["Amîn", "Kamil", "Youss"]);
assert.deepEqual([...mvpCalcules(saison, 9)].map((i) => entries[i].player).sort(), ["Amîn", "Kamil", "Youss"]);

// 2 · Sans matchs écrits, Noirs N contre Blancs N, jamais l'ordre des lignes.
const sansDeclares = { ...saison, journees: [{ ...saison.journees[0], matchsDuJour: undefined }] } as Saison;
assert.deepEqual(mvps(appliquerMvpAuto(sansDeclares)), ["Amîn", "Kamil", "Youss"]);

// 3 · La main de l'admin : décocher Youss, cocher Ibrahim ; ça tient au recalcul.
const iY = entries.findIndex((e) => e.player === "Youss");
const iI = entries.findIndex((e) => e.player === "Ibrahim");
const calc = mvpCalcules(auto, 9);
let s = auto;
s = { ...s, entries: s.entries.map((e, i) => (i === iY ? { ...e, ...basculerMvp(e, calc.has(i)) } : e)) };
s = { ...s, entries: s.entries.map((e, i) => (i === iI ? { ...e, ...basculerMvp(e, calc.has(i)) } : e)) };
s = appliquerMvpAuto(s);
assert.deepEqual(mvps(s), ["Amîn", "Ibrahim", "Kamil"]);
assert.equal(s.entries[iY].mvpMain, false);
assert.equal(s.entries[iI].mvpMain, true);

// 4 · Recocher Youss : on revient au calcul, la main s'efface.
s = { ...s, entries: s.entries.map((e, i) => (i === iY ? { ...e, ...basculerMvp(e, calc.has(i)) } : e)) };
assert.equal(s.entries[iY].mvpMain, undefined);
assert.deepEqual(mvps(appliquerMvpAuto(s)), ["Amîn", "Ibrahim", "Kamil", "Youss"]);

// 5 · La feuille en direct garde la main de l'admin.
const decoche = { ...auto, entries: auto.entries.map((e) => (e.player === "Amîn" ? { ...e, mvp: false, mvpMain: false } : e)) };
const apres = appliquerFeuille(decoche, 9, ["Noirs 1", "Blancs 1"], {
  Adel: { buts: 8 }, Zakary: { buts: 3, passes: 1 }, "Amîn": { buts: 6, passes: 5, arrets: 1, interceptions: 1 },
} as never);
assert.equal(apres.entries.find((e) => e.player === "Amîn")!.mvp, false);
assert.equal(apres.entries.find((e) => e.player === "Adel")!.mvp, false);

console.log("mvp-grille : ok");
