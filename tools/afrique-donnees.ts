// Régénère src/components/sfl/afrique/donnees.ts : les données des nations du
// Pack Afrique (matières, noms, phrases, sources, poses des totems), sans
// leurs dessins. L'app les lit tout de suite ; les dessins se chargent à part
// (dessins.ts). À relancer après chaque changement d'un fichier de nation ou
// de totem (tools/afrique-donnees-check.ts le rappelle) :
//   npx tsx tools/afrique-donnees.ts
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SKINS_COMPLETS, TOTEMS } from "../src/components/sfl/afrique/registre-dessins";

export function contenuDonnees(): string {
  const skins = Object.fromEntries(Object.entries(SKINS_COMPLETS).map(([id, s]) => [id, Object.fromEntries(Object.entries(s).filter(([k]) => k !== "Motif"))]));
  const totems = Object.fromEntries(
    Object.entries(TOTEMS).map(([id, t]) => [
      id,
      {
        nation: t.nation,
        dessine: t.dessine,
        boite: t.boite,
        // La lune du dos : seulement ce que le type en dit (cx, cy, d).
        pose: t.pose.dos.lune ? { ...t.pose, dos: { ...t.pose.dos, lune: { cx: t.pose.dos.lune.cx, cy: t.pose.dos.lune.cy, d: t.pose.dos.lune.d } } } : t.pose,
      },
    ])
  );
  return `// FICHIER GÉNÉRÉ par tools/afrique-donnees.ts : ne pas modifier à la main.
// Les données des nations du Pack Afrique, sans leurs dessins (registre-dessins.ts,
// chargé à la demande par dessins.ts). Changer le fichier de la nation, puis :
//   npx tsx tools/afrique-donnees.ts

import type { CodeNation } from "@/lib/sfl/pack-afrique";
import type { SkinDonnees, TotemDonnees } from "./types";

export const SKINS_DONNEES: Record<CodeNation, SkinDonnees> = ${JSON.stringify(skins, null, 2)};

export const TOTEMS_DONNEES: Record<CodeNation, TotemDonnees> = ${JSON.stringify(totems, null, 2)};
`;
}

export const CHEMIN_DONNEES = fileURLToPath(new URL("../src/components/sfl/afrique/donnees.ts", import.meta.url));

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(CHEMIN_DONNEES, contenuDonnees());
  console.log("afrique : donnees.ts régénéré");
}
