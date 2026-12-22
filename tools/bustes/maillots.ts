// Étape 1 des bustes d'affiche (tools/bustes/LISEZMOI.md) : télécharge la photo
// de chaque joueur et la repeint aux deux maillots, par le calque de l'app
// (lib/sfl/calque-maillot.ts), sans génération.
//
//   npx tsx tools/bustes/maillots.ts <dossier> "Ilyes" "Gaïl" …
//
// Écrit <dossier>/src/<hex>.jpg et <dossier>/cal/<hex>-<noir|blanc>.png.

import fs from "node:fs";
import sharp from "sharp";
import { calquerMaillot, type Diagnostic, type Teinte } from "../../src/lib/sfl/calque-maillot";
import { SUPABASE_URL } from "../../src/lib/supabase";

const [dossier, ...noms] = process.argv.slice(2);
const hex = (n: string) => Buffer.from(n, "utf8").toString("hex");

async function main() {
  for (const d of ["src", "cal"]) fs.mkdirSync(`${dossier}/${d}`, { recursive: true });
  for (const nom of noms) {
    const photo = `${dossier}/src/${hex(nom)}.jpg`;
    if (!fs.existsSync(photo)) {
      const r = await fetch(`${SUPABASE_URL}/storage/v1/object/public/photos/${hex(nom)}.jpg`);
      if (!r.ok) {
        console.log(`${nom} : pas de photo (${r.status})`);
        continue;
      }
      fs.writeFileSync(photo, Buffer.from(await r.arrayBuffer()));
    }
    const { data, info } = await sharp(photo).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const brut = { width: info.width, height: info.height, channels: 4 as const };
    for (const teinte of ["noir", "blanc"] as Teinte[]) {
      const vu: Diagnostic = { maillot: null };
      const peint = calquerMaillot(new Uint8ClampedArray(data), info.width, info.height, teinte, vu);
      await sharp(Buffer.from(peint ?? data), { raw: brut }).removeAlpha().png({ compressionLevel: 1 }).toFile(`${dossier}/cal/${hex(nom)}-${teinte}.png`);
      console.log(nom, teinte, `${info.width} px, maillot ${vu.maillot}`, vu.refus ?? "");
    }
  }
}
void main();
