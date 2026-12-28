// Banc des podiums de fin de saison (lib/sfl/podiums-finaux.ts), sur des joueurs
// inventés : l'ordre des marches, le départage, les masqués, les chiffres du vainqueur.
//   npx tsx tools/podiums-finaux-check.ts

import type { Player } from "../src/lib/sfl/engine";
import { chiffresDe, classementFinal, PEPITE_D_OR, podiumDe, PRIX } from "../src/lib/sfl/podiums-finaux";
import { type ClassementId } from "../src/lib/sfl/fin-de-saison";
import type { MatchEntry } from "../src/lib/sfl/saisie/types";

let ko = 0;
const verifier = (quoi: string, a: unknown, b: unknown) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  if (!ok) ko++;
  console.log(`${ok ? "ok" : "KO"}  ${quoi}${ok ? "" : ` : ${JSON.stringify(a)} au lieu de ${JSON.stringify(b)}`}`);
};
const joueur = (name: string, p: Partial<Player>): Player =>
  ({ name, poste: "MC", pp: 0, matchs: 5, buts: 0, passes: 0, statut: "Actif", stats: {}, mvp: 0, impact: 0, def: 0, ...p }) as unknown as Player;
const prix = (id: ClassementId) => [PEPITE_D_OR, ...PRIX].find((x) => x.id === id)!;
const noms = (ps: Player[], id: ClassementId) => podiumDe(ps, prix(id)).map((x) => x.joueur.name);

verifier("six trophées, cinq après le Pépite d'Or", PRIX.map((p) => p.id), ["defenseur", "impact", "mvp", "buteur", "passeur"]);
verifier("trois marches, du plus fort au troisième", noms([joueur("A", { buts: 3 }), joueur("B", { buts: 9 }), joueur("C", { buts: 5 }), joueur("D", { buts: 4 })], "buteur"), ["B", "C", "D"]);
verifier("à égalité, le plus de matchs devant, même avec moins de points Pépite", noms([joueur("A", { def: 4, pp: 30, matchs: 6 }), joueur("B", { def: 4, pp: 10, matchs: 7 }), joueur("C", { def: 5, matchs: 1 })], "defenseur"), ["C", "B", "A"]);
verifier("au même nombre de matchs, le plus de buts et passes D réunis", noms([joueur("A", { mvp: 2, pp: 30, buts: 3 }), joueur("B", { mvp: 2, pp: 9, buts: 2, passes: 3 })], "mvp"), ["B", "A"]);
verifier("encore égaux, l'ordre du classement (les points Pépite)", noms([joueur("B", { impact: 2, pp: 12, passes: 4 }), joueur("A", { impact: 2, pp: 9, buts: 4 })], "impact"), ["B", "A"]);
verifier("zéro ne monte pas sur un podium", noms([joueur("A", { mvp: 1 }), joueur("B", {})], "mvp"), ["A"]);
verifier("sans match, pas classé", classementFinal([joueur("A", { pp: 9, matchs: 0 }), joueur("B", { pp: 2 })]).map((p) => p.name), ["B"]);

const ligne = (j: number, p: Partial<MatchEntry>) => ({ player: "A", j, statut: "Présent", result: "Victoire", buts: 0, passes: 0, ...p }) as unknown as MatchEntry;
const saison = { entries: [ligne(1, { buts: 2, def: true }), ligne(3, { buts: 6 }), ligne(4, { buts: 9, extraTime: true }), ligne(5, { result: "Défaite", def: true }), ligne(6, { player: "B", def: true })] };
const a = joueur("A", { matchs: 3, buts: 8, def: 2 });
verifier("défenseur : ses matchs, ses victoires, ses journées", chiffresDe(saison, prix("defenseur"), a).map((c) => `${c.n} ${c.mot}`), ["3 matchs", "2 victoires", "J1 J5 journées"]);
verifier("buteur : sa moyenne, son meilleur match (sans l'extra time)", chiffresDe(saison, prix("buteur"), a).map((c) => `${c.n} ${c.mot}`), ["3 matchs", "2,7 par match", "6 buts en J3"]);

console.log(ko ? `${ko} KO` : "Tout est bon.");
process.exit(ko ? 1 : 0);
