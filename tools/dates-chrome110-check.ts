// Les jours se lisent pareil sur tous les navigateurs.
// Lancer : npx tsx tools/dates-chrome110-check.ts
//
// Certains Chrome 110 écrivent la date « en-CA » « 12/27/2026 » au lieu de
// « 2026-12-27 » : découpée sur les tirets, elle ne donnait plus de date et
// l'admin plantait (« RangeError: Invalid time value », 27/12/2026). Ici, on
// se met à la place de ce navigateur, avant de charger le code de l'app.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const natif = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, "format")!;
Object.defineProperty(Intl.DateTimeFormat.prototype, "format", {
  configurable: true,
  get(this: Intl.DateTimeFormat) {
    const o = this.resolvedOptions();
    const format = natif.get!.call(this) as (d?: Date | number) => string;
    if (o.locale !== "en-CA" || !o.year || !o.month || !o.day) return format;
    return (d?: Date | number) => {
      const p = this.formatToParts(d);
      const lire = (t: string) => p.find((x) => x.type === t)?.value ?? "";
      return `${Number(lire("month"))}/${Number(lire("day"))}/${lire("year")}`;
    };
  },
});

let echecs = 0;
function verifier(nom: string, obtenu: unknown, attendu: unknown) {
  const ok = JSON.stringify(obtenu) === JSON.stringify(attendu);
  if (!ok) echecs++;
  console.log(`${ok ? "ok" : "KO"}  ${nom}${ok ? "" : ` : ${JSON.stringify(obtenu)} au lieu de ${JSON.stringify(attendu)}`}`);
}

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((n) => {
    const chemin = join(dossier, n);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : /\.tsx?$/.test(n) ? [chemin] : [];
  });
}

async function main() {
  const soir = new Date("2026-12-27T19:12:00Z");
  verifier("le navigateur imité écrit bien 12/27/2026", new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(soir), "12/27/2026");

  const { jourIsoDeParis } = await import("../src/lib/format-date");
  verifier("le jour de Paris", jourIsoDeParis(soir), "2026-12-27");
  verifier("minuit et demi à Paris est déjà le lendemain", jourIsoDeParis(new Date("2026-12-31T23:30:00Z")), "2027-01-01");
  verifier("jours et mois sur deux chiffres", jourIsoDeParis(new Date("2027-02-07T11:00:00Z")), "2027-02-07");

  const t = await import("../src/lib/sfl/convocation-temps");
  verifier("la clé d'un dimanche", t.cleDimanche(soir), "2026-12-27");
  verifier("la J12, ce soir : aujourd'hui (l'admin plantait ici)", t.joursAvantDimanche("27 déc.", soir), 0);
  verifier("le 3 janvier, dans sept jours", t.joursAvantDimanche("3 janvier", soir), 7);
  verifier("la J11, il y a sept jours", t.joursAvantDimanche("20 déc.", soir), -7);
  verifier("sans date : null", t.joursAvantDimanche("à venir", soir), null);
  verifier("la clôture d'un dimanche lointain", t.clotureEnMots("24 janvier", soir), "vendredi 22 janvier, minuit");

  const { dimancheAOuvrir } = await import("../src/lib/sfl/saison-officielle");
  verifier("rien à ouvrir en janvier", dimancheAOuvrir([], new Date("2026-12-28T07:00:00Z")), null);
  verifier("le 7 février s'ouvre le lundi 1er", dimancheAOuvrir([], new Date("2027-02-01T07:00:00Z")), "7 février");

  const { jourParis, saisonPasseA } = await import("../src/lib/sfl/saisons-passe");
  verifier("le jour du Passe", jourParis(soir), "2026-12-27");
  verifier("la saison du Passe", saisonPasseA(soir).id, "givre");

  const { prochaineJournee } = await import("../src/lib/sfl/saisie/etat-journee");
  const saison = { numero: 1, entries: [], journees: [{ j: 12, date: "27 déc." }, { j: 13, date: "7 févr." }] } as unknown as Parameters<typeof prochaineJournee>[0];
  verifier("la journée ouverte par défaut : celle du jour", prochaineJournee(saison, soir), 12);

  // Personne ne relit une date « en-CA » entière telle quelle : jourIsoDeParis.
  const fautifs = fichiers("src").filter((f) => {
    const code = readFileSync(f, "utf8");
    return [...code.matchAll(/(?:formatDeDate|DateTimeFormat)\("en-CA",\s*\{([^}]*)\}\s*\)\s*\.format\(/g)].some((m) => !/year/.test(m[1]) || /day/.test(m[1])) || /toLocaleDateString\("en-CA"/.test(code);
  });
  verifier("aucun « en-CA » lu tel quel", fautifs.filter((f) => !f.endsWith("use-titres-du-jour.ts")), []);

  console.log(echecs ? `\n${echecs} échec(s)` : "\nTout est bon.");
  process.exit(echecs ? 1 : 0);
}
void main();
