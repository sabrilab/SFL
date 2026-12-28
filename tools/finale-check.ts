// Vérifie lib/sfl/finale.ts : la fenêtre de l'annonce et le match de chacun.
// npx tsx tools/finale-check.ts
import assert from "node:assert/strict";
import { fenetreFinale, heuresFinale, maFinale } from "../src/lib/sfl/finale";
import type { Player } from "../src/lib/sfl/engine";

const j = (name: string, pp: number) => ({ name, pp }) as unknown as Player;
const ps = Array.from({ length: 34 }, (_, i) => j(`J${i + 1}`, 100 - i));

assert.equal(maFinale(ps, "J1")?.match?.n, 3);
assert.equal(maFinale(ps, "J10")?.match?.n, 3);
assert.equal(maFinale(ps, "J11")?.match?.n, 2);
assert.equal(maFinale(ps, "J20")?.match?.n, 2);
assert.equal(maFinale(ps, "J21")?.match?.n, 1);
assert.equal(maFinale(ps, "J30")?.match?.n, 1);
assert.equal(maFinale(ps, "J31")?.match, null);
assert.equal(maFinale(ps, "J31")?.place, 31);
assert.equal(maFinale(ps, "Inconnu"), null);
assert.equal(maFinale([...ps, j("Zero", 0)], "Zero"), null);
// Ex aequo : même place, même match.
const eg = [j("A", 10), j("B", 10), j("C", 5)];
assert.equal(maFinale(eg, "B")?.place, 1);

assert.equal(fenetreFinale(new Date("2026-12-20T22:00:00Z")), false);
assert.equal(fenetreFinale(new Date("2026-12-20T23:30:00Z")), true);
assert.equal(fenetreFinale(new Date("2026-12-27T22:30:00Z")), true);
assert.equal(fenetreFinale(new Date("2026-12-27T23:30:00Z")), false);
console.log("finale : ok");

// ×1,5, ×2, ×3 : les coefficients des matchs de la J12 (saisie/engine.ts, coefsPepite).
import { coefsPepite, entryPP, FINALE_PEPITE } from "../src/lib/sfl/saisie/engine";
import type { MatchEntry, Saison } from "../src/lib/sfl/saisie/types";

// Le barème entier, comme une fois les résultats finaux dévoilés ; en attente : tools/finale-en-attente-check.ts.
FINALE_PEPITE.devoilee = "2026-12-27T00:00:00.000Z";
const ligne = (j: number, player: string, team: string, result: "Victoire" | "Défaite", buts = 0): MatchEntry => ({
  j, player, team, statut: "Présent", result, sflTime: false, buts, passes: 0, cleanSheet: false, mvp: false, impact: false, def: false, retard: false,
});
const s = {
  journees: [{ j: 11, date: "2026-12-20", sflTime: false }, { j: 12, date: "2026-12-27", sflTime: false, matchsDuJour: [{ equipes: ["Noirs 1", "Blancs 1"] }, { equipes: ["Noirs 2", "Blancs 2"] }, { equipes: ["Noirs 3", "Blancs 3"] }] }],
  entries: [ligne(11, "A", "Noirs 3", "Victoire", 2), ligne(12, "B", "Noirs 1", "Victoire", 1), ligne(12, "C", "Blancs 1", "Défaite"), ligne(12, "D", "Noirs 2", "Victoire"), ligne(12, "E", "Blancs 2", "Défaite"), ligne(12, "F", "Noirs 3", "Victoire", 2), ligne(12, "G", "Blancs 3", "Défaite")],
} as unknown as Saison;
const coef = coefsPepite(s);
const pp = (n: string) => { const e = s.entries.find((x) => x.player === n)!; return entryPP(e, coef(e)); };
assert.equal(pp("A"), 5); // J11, Noirs 3 : pas la finale
assert.equal(pp("B"), 7); // Bronze gagné : 1 + 4 + 1 × 1,5, le demi-point monte
assert.equal(pp("C"), 1); // Bronze perdu : la présence
assert.equal(pp("D"), 5); // petite finale : 1 + 4
assert.equal(pp("E"), 1);
assert.equal(pp("F"), 11); // finale : 1 + 4 + 2 × 3
assert.equal(pp("G"), 1);
// SFL Time ou pas, la victoire vaut 4 ; buts et passes D ensemble avant l'arrondi ; le reste ne se multiplie pas.
const g = (x: Partial<MatchEntry>, c = 3) => entryPP({ ...ligne(12, "F", "Noirs 3", "Victoire"), ...x }, c);
assert.equal(g({ sflTime: true, buts: 2, passes: 3 }), 20);
assert.equal(g({ sflTime: true, buts: 1, passes: 2 }, 1.5), 10); // 1 + 4 + 4,5
assert.equal(g({ mvp: true, impact: true, def: true, cleanSheet: true, retard: true, arrets: 4 }), 5 + 2 + 1 + 1 + 3 - 1 + 2);
assert.equal(g({ result: "Défaite", buts: 3, passes: 2 }), 6); // perdu : un point chacun
assert.equal(g({ result: "Nul", buts: 3 }), 5);
assert.equal(g({ extraTime: true, buts: 3 }), 1);
// Le niveau des joueurs fait le match, pas son numéro : le haut du classement en Noirs 1.
const passe = [ligne(11, "B", "Noirs 1", "Victoire", 9), ligne(11, "C", "Blancs 1", "Victoire", 9), ligne(11, "D", "Noirs 2", "Victoire", 4)];
const inverse = { ...s, entries: [...passe, ...s.entries.filter((e) => e.j === 12)] } as Saison;
const c = coefsPepite(inverse);
const du = (n: string) => c(inverse.entries.find((x) => x.j === 12 && x.player === n)!);
assert.deepEqual(["B", "C", "D", "E", "F", "G"].map(du), [3, 3, 2, 2, 1.5, 1.5]);
// Une pénalité n'est pas multipliée ; la saison d'après n'a pas de coefficient.
assert.equal(entryPP({ ...ligne(12, "F", "Noirs 3", "Défaite"), statut: "Absence injustifiée" }, 3), -2);
assert.equal(coefsPepite({ ...s, numero: 2 })(s.entries.find((x) => x.player === "F")!), 1);
assert.equal(coefsPepite({ entries: [], journees: [] })(s.entries[0]), 1);
console.log("finale ×1,5 ×2 ×3 : ok");

// Les heures de l'annonce sont celles de la J12, match par match, même si le haut du classement est en Noirs 1.
const heures = (hs: (string | undefined)[], entries = inverse.entries) =>
  heuresFinale({ entries, journees: [{ j: 12, date: "27 déc.", sflTime: true, matchsDuJour: [1, 2, 3].map((n, i) => ({ equipes: [`Noirs ${n}`, `Blancs ${n}`] as [string, string], heure: hs[i] })) }] });
assert.deepEqual(heures(["14h40", "13h20", "12h00"]), ["12 h", "13 h 20", "14 h 40"]);
assert.deepEqual(heures(["12h00", "13h20", "14h40"]), ["14 h 40", "13 h 20", "12 h"]); // elles suivent les joueurs
assert.deepEqual(heures(["14h40", "13h20", "12h00"], []), ["12 h", "13 h 20", "14 h 40"]); // sans équipes : l'ordre des heures
assert.equal(heures(["14h40", undefined, "12h00"]), null);
assert.equal(heuresFinale({ entries: [], journees: [] }), null);
console.log("heures de la finale : ok");
