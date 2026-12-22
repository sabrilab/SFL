// Vérifie les affiches des matchs à venir (matchs/affiches.tsx) : le nom et
// l'heure des matchs, la rangée en perspective, et que chaque joueur détouré
// a bien ses quatre images. npx tsx tools/affiches-check.ts

import assert from "node:assert/strict";
import fs from "node:fs";
import { buste } from "../src/lib/sfl/bustes";
import { matchsDeJournee } from "../src/lib/sfl/matchs-du-jour";
import { heureParDefaut, nomDuMatch } from "../src/lib/sfl/noms-des-matchs";
import { PENTE, rangee } from "../src/lib/sfl/perspective";

const finale = { j: 12, date: "27 déc." };
assert.deepEqual([0, 1, 2].map((i) => nomDuMatch(finale, i)), ["Le Bronze", "La petite finale", "La finale"]);
assert.equal(nomDuMatch({ j: 12, date: "9 mai" }, 2), "Match 3", "la J12 d'une autre saison");
assert.equal(nomDuMatch({ j: 11, date: "20 déc." }, 0), "Match 1");
assert.equal(heureParDefaut(finale, 2), "15h00");
assert.equal(heureParDefaut({ j: 11, date: "20 déc." }, 0), null);

const equipe = (name: string) => ({ name, score: 0, players: [] });
const match = (n: number, heure?: string) => ({ id: `m${n}`, label: "", teamA: equipe(`Noirs ${n}`), teamB: equipe(`Blancs ${n}`), ...(heure ? { heure } : {}) });
const jour = matchsDeJournee({ ...finale, matches: [match(1), match(2, "14h00"), match(3)] } as never, [], { heure: "12h00", lieu: null });
assert.deepEqual(jour.map((m) => m.heure), ["12h00", "14h00", "15h00"], "l'heure de l'admin passe avant celle de la finale");

for (let n = 1; n <= 8; n++) {
  const places = rangee(n, { x: 59.5, y: 18.4, f: 15 }, { sens: 1, pas: 0.76, raison: 0.86 });
  assert.equal(places.length, n);
  assert.ok(places.at(-1)!.x <= 97, `à ${n}, le dernier reste dans la pièce`);
  for (let i = 1; i < n; i++) {
    assert.ok(Math.abs(places[i].f / places[i - 1].f - 0.86) < 1e-9, "même proportion d'un rang à l'autre");
    assert.ok(Math.abs((places[i].y - places[0].y) / (places[i].x - places[0].x) - PENTE) < 1e-9, "tous sur la diagonale");
  }
}

const noms = fs.readdirSync("public/sfl/bustes/noirs").filter((f) => !f.endsWith("-s.webp")).map((f) => Buffer.from(f.slice(0, -5), "hex").toString("utf8"));
for (const nom of noms)
  for (const camp of ["Noirs", "Blancs"] as const)
    for (const grande of [true, false]) {
      const image = buste(nom, camp, grande);
      assert.ok(image && fs.existsSync(`public${image}`), `${nom}, ${camp}`);
    }
const liste = fs.readFileSync("src/lib/sfl/bustes.ts", "utf8").match(/new Set\(\[([\s\S]*?)\]\)/)![1].match(/"[^"]+"/g)!;
assert.equal(liste.length, noms.length, "la liste et les images vont ensemble");
assert.equal(buste("Inconnu", "Noirs"), null);

console.log(`affiches : tout est bon, ${noms.length} joueurs détourés`);
