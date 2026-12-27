// Un dimanche de la ligue ne s'ouvre que par un admin (Bola, 27/12/2026 : la
// « J13 » du 3 janvier s'était ouverte toute seule, une nuit, à l'ouverture de
// l'app par un admin). Ce contrôle tient :
//   1 · qu'un seul fichier crée une convocation (convocation-ouverte.ts), et
//       qu'il n'est appelé que par Admin → Journée ;
//   2 · que la base ne laisse écrire les convocations et la saison qu'aux admins ;
//   3 · le calendrier d'un dimanche ouvert, le sien même des semaines à l'avance.
//
//   npx tsx tools/convocation-check.ts

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  dimanchePasse,
  equipesVisiblesPour,
  joursAvantDimanche,
  libelleDeConvocation,
  reponsesOuvertesPour,
} from "../src/lib/sfl/convocation-temps";
import { convocationAAnnoncer } from "../src/lib/sfl/annonces-ligue";
import { seedSaison } from "../src/lib/sfl/saisie/store";

const racine = join(__dirname, "..");
const sources = (readdirSync(join(racine, "src"), { recursive: true }) as string[])
  .map((f) => f.replaceAll("\\", "/"))
  .filter((f) => /\.tsx?$/.test(f) && !f.endsWith("schema-sql.server.ts"))
  .map((f) => ({ f, texte: readFileSync(join(racine, "src", f), "utf8") }));

// 1 · Qui crée une convocation.
const crée = sources.filter(({ texte }) => /insert\s+into\s+(public\.)?convocations\b/i.test(texte) || /from\("convocations"\)\s*\.(insert|upsert)\(/.test(texte)).map(({ f }) => f);
assert.deepEqual(crée, ["lib/sfl/convocation-ouverte.ts"], "1 · une convocation se crée ailleurs que par le geste d'un admin");
const appelle = sources.filter(({ f, texte }) => f !== "lib/sfl/convocation-ouverte.ts" && /\bouvrirDimanche\b/.test(texte)).map(({ f }) => f);
assert.deepEqual(appelle, ["components/sfl/admin/journee/page-journee.tsx"], "1 · ouvrirDimanche est appelé hors de Admin → Journée");
const page = sources.find(({ f }) => f === appelle[0])!.texte;
for (const m of page.matchAll(/useEffect\(\(\) => \{[\s\S]*?\n {2}\}, \[[^\]]*\]\);/g)) assert.ok(!/ouvrirDimanche|ouvrirLaConvocation|ouvrirEnPubliant/.test(m[0]), "1 · un dimanche s'ouvre sans qu'on ait rien touché");

// 2 · La base : écrire est réservé aux admins.
const sql = readFileSync(join(racine, "supabase/schema.sql"), "utf8");
const regles = [...sql.matchAll(/create policy "([^"]+)"\s+on public\.convocations for (\w+)([\s\S]*?);/g)];
assert.ok(regles.length >= 2, "2 · les règles de public.convocations sont introuvables");
for (const [, nom, geste, corps] of regles) if (geste !== "select") assert.ok(/with check \(\(select public\.is_league_admin\(\)\)\)/.test(corps), `2 · « ${nom} » laisse écrire un non-admin`);

// 3 · Le calendrier d'un dimanche, à l'heure de Paris.
const t = (iso: string) => new Date(iso);
const J13 = "3 janvier";
assert.equal(libelleDeConvocation("3 janv.", t("2026-12-27T19:00:00+01:00")), J13);
assert.equal(libelleDeConvocation("Dimanche 3 janvier", t("2026-12-27T19:00:00+01:00")), J13);
assert.equal(libelleDeConvocation("", t("2026-12-27T19:00:00+01:00")), null);
assert.ok(reponsesOuvertesPour(J13, t("2026-12-27T10:00:00+01:00")), "3 · ouvert le dimanche d'avant : on répond tout de suite");
assert.ok(reponsesOuvertesPour(J13, t("2027-01-01T23:59:00+01:00")), "3 · le vendredi soir");
assert.ok(!reponsesOuvertesPour(J13, t("2027-01-02T00:00:00+01:00")), "3 · clos à minuit");
assert.ok(!reponsesOuvertesPour("", t("2026-12-28T10:00:00+01:00")));
assert.ok(!equipesVisiblesPour(J13, t("2027-01-01T18:59:00+01:00")) && equipesVisiblesPour(J13, t("2027-01-01T19:00:00+01:00")), "3 · les équipes à 19 h le vendredi");
assert.ok(!dimanchePasse(J13, t("2027-01-03T23:59:00+01:00")) && dimanchePasse(J13, t("2027-01-04T00:00:00+01:00")), "3 · passé au lundi 0 h");
assert.deepEqual(["2027-01-01T12:00:00+01:00", "2027-01-03T23:00:00+01:00", "2027-01-04T00:30:00+01:00"].map((x) => joursAvantDimanche(J13, t(x))), [2, 0, -1]);
// Ouvert trois semaines à l'avance : ni ses équipes ni sa clôture ne suivent le week-end d'ici.
const LOIN = "24 janvier";
for (const x of ["2027-01-08T20:00:00+01:00", "2027-01-09T12:00:00+01:00", "2027-01-10T12:00:00+01:00"]) assert.ok(reponsesOuvertesPour(LOIN, t(x)) && !equipesVisiblesPour(LOIN, t(x)) && !dimanchePasse(LOIN, t(x)), `3 · ${x}`);
// Le passage à l'heure d'été (28/03/2027) ne décale rien.
assert.ok(reponsesOuvertesPour("28 mars", t("2027-03-26T23:59:00+01:00")) && !reponsesOuvertesPour("28 mars", t("2027-03-27T00:00:00+01:00")));
assert.ok(!dimanchePasse("28 mars", t("2027-03-28T23:59:00+02:00")) && dimanchePasse("28 mars", t("2027-03-29T00:00:00+02:00")));

// L'annonce : seulement la semaine de ce dimanche, même ouvert d'avance ; aucune convocation, aucune annonce.
const annonce = (iso: string) => convocationAAnnoncer(seedSaison(), { id: 1, date_label: LOIN, created_at: "2027-01-02T10:00:00Z" }, t(iso));
assert.equal(annonce("2027-01-11T10:00:00+01:00"), null, "3 · annoncé une semaine trop tôt");
assert.ok(annonce("2027-01-18T10:00:00+01:00"), "3 · un dimanche ouvert d'avance ne s'annonce plus");
assert.equal(convocationAAnnoncer(seedSaison(), null, t("2026-12-28T10:00:00+01:00")), null);

console.log("convocation-check : ok");
