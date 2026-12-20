// Vérifie lib/sfl/finale.ts : la fenêtre de l'annonce et le match de chacun.
// npx tsx tools/finale-check.ts
import assert from "node:assert/strict";
import { fenetreFinale, maFinale } from "../src/lib/sfl/finale";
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
