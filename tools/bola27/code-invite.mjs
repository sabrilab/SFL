// Fabrique un code invité de Bola 27 (15/12/2026 ; Bola : « permets de mettre un code invité si on n'a pas [l'adhésion] »).
//
//   node tools/bola27/code-invite.mjs "Karim"                  # un code pour Karim, sans fin
//   node tools/bola27/code-invite.mjs "Karim" --jusqu 2027-01-31   # valable jusqu'au 31/01/2027 inclus
//   node tools/bola27/code-invite.mjs --liste                  # les invités enregistrés (pas les codes : ils ne sont gardés nulle part)
//   node tools/bola27/code-invite.mjs --retirer "Karim"        # révoque ses codes
//
// Le code (B27-XXXX-XXXX, 32 signes sans 0/O ni 1/I/L) est affiché UNE fois : seule son empreinte va dans acces.json
// (porte/pass.ts, empreinteCode). Puis reconstruire et publier bola27 pour qu'il marche.
import { createHash, randomInt } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FICHIER = join(dirname(fileURLToPath(import.meta.url)), "acces.json");
const SIGNES = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const args = process.argv.slice(2);
const config = JSON.parse(readFileSync(FICHIER, "utf8"));
const ecrire = () => writeFileSync(FICHIER, `${JSON.stringify(config, null, 2)}\n`);
// la même empreinte que porte/pass.ts : SHA-256 de « bola27:<code en capitales, sans tirets> »
const empreinte = (code) => createHash("sha256").update(`bola27:${code.toUpperCase().replace(/[^A-Z0-9]/g, "")}`).digest("hex");

if (args.includes("--liste")) {
  for (const c of config.codes) console.log(`${c.pour ?? "?"}${c.jusquau ? ` (jusqu'au ${c.jusquau})` : ""}`);
  process.exit(0);
}
const i = args.indexOf("--retirer");
if (i >= 0) {
  const avant = config.codes.length;
  config.codes = config.codes.filter((c) => c.pour !== args[i + 1]);
  ecrire();
  console.log(`${avant - config.codes.length} code(s) retiré(s). Reconstruire et publier bola27.`);
  process.exit(0);
}
const j = args.indexOf("--jusqu");
const jusquau = j >= 0 ? args[j + 1] : undefined;
if (jusquau && !/^\d{4}-\d{2}-\d{2}$/.test(jusquau)) throw new Error("--jusqu AAAA-MM-JJ");
const pour = args.find((a, k) => !a.startsWith("--") && k !== j + 1);
if (!pour) throw new Error('Pour qui ? node tools/bola27/code-invite.mjs "Prénom"');
const bloc = () => Array.from({ length: 4 }, () => SIGNES[randomInt(SIGNES.length)]).join("");
const code = `B27-${bloc()}-${bloc()}`;
config.codes.push({ empreinte: empreinte(code), pour, ...(jusquau ? { jusquau } : {}) });
ecrire();
console.log(`Code de ${pour} : ${code}${jusquau ? ` (jusqu'au ${jusquau})` : ""}\nReconstruire et publier bola27 pour qu'il marche.`);
