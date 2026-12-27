// Hors saison officielle, un dimanche de la ligue ne s'ouvre que par un admin (Bola, 27/12/2026 : la
// « J13 » du 3 janvier s'était ouverte toute seule, une nuit, à l'ouverture de
// l'app par un admin). Ce contrôle tient :
//   1 · que deux fichiers seulement créent une convocation : convocation-ouverte.ts,
//       appelé par Admin → Journée seul, et le cron du lundi, pendant la saison
//       officielle seul (saison-officielle.ts, partie 4) ;
//   2 · que la base ne laisse écrire les convocations et la saison qu'aux admins ;
//   3 · le calendrier d'un dimanche ouvert, le sien même des semaines à l'avance.
//
//   npx tsx tools/convocation-check.ts

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  clotureEnMots,
  dimanchePasse,
  equipesVisiblesPour,
  joursAvantDimanche,
  libelleDeConvocation,
  reponsesOuvertesPour,
} from "../src/lib/sfl/convocation-temps";
import { convocationAAnnoncer } from "../src/lib/sfl/annonces-ligue";
import { dernierDimanche, dimancheAOuvrir, rendezVousDuDimanche } from "../src/lib/sfl/saison-officielle";
import { seedSaison } from "../src/lib/sfl/saisie/store";
import type { Terrain } from "../src/lib/sfl/saisie/types";

const racine = join(__dirname, "..");
const sources = (readdirSync(join(racine, "src"), { recursive: true }) as string[])
  .map((f) => f.replaceAll("\\", "/"))
  .filter((f) => /\.tsx?$/.test(f) && !f.endsWith("schema-sql.server.ts"))
  .map((f) => ({ f, texte: readFileSync(join(racine, "src", f), "utf8") }));

// 1 · Qui crée une convocation.
const crée = sources.filter(({ texte }) => /insert\s+into\s+(public\.)?convocations\b/i.test(texte) || /from\("convocations"\)\s*\.(insert|upsert)\(/.test(texte)).map(({ f }) => f);
const CRON = "app/api/convocation/cron/route.ts";
const GESTE = "lib/sfl/convocation-ouverte.ts";
assert.deepEqual([...crée].sort(), [CRON, GESTE], "1 · une convocation se crée ailleurs que par le geste d'un admin ou le cron du lundi");
const cron = sources.find(({ f }) => f === CRON)!.texte;
assert.equal(cron.match(/insert\s+into\s+public\.convocations/g)?.length, 1);
assert.ok(/const label = dimancheAOuvrir\(lignes, maintenant\);\s*if \(label\) \{[\s\S]*?insert into public\.convocations[\s\S]*?'ouverte'/.test(cron), "1 · le cron ouvre un dimanche sans demander à saison-officielle.ts");
const appelle = sources.filter(({ f, texte }) => f !== "lib/sfl/convocation-ouverte.ts" && /\bouvrirDimanche\b/.test(texte)).map(({ f }) => f);
assert.deepEqual(appelle, ["components/sfl/admin/journee/page-journee.tsx"], "1 · ouvrirDimanche est appelé hors de Admin → Journée");
const page = sources.find(({ f }) => f === appelle[0])!.texte;
for (const m of page.matchAll(/useEffect\(\(\) => \{[\s\S]*?\n {2}\}, \[[^\]]*\]\);/g)) assert.ok(!/ouvrirDimanche|ouvrirLaConvocation|ouvrirEnPubliant/.test(m[0]), "1 · un dimanche s'ouvre sans qu'on ait rien touché");

// 2 · La base : écrire est réservé aux admins.
const sql = readFileSync(join(racine, "supabase/schema.sql"), "utf8");
const regles = [...sql.matchAll(/create policy "([^"]+)"\s+on public\.convocations for (\w+)([\s\S]*?);/g)];
assert.ok(regles.length >= 2, "2 · les règles de public.convocations sont introuvables");
for (const [, nom, geste, corps] of regles) if (geste !== "select") assert.ok(/with check \(\(select public\.is_league_admin\(\)\)\)/.test(corps), `2 · « ${nom} » laisse écrire un non-admin`);

// Une ancienne version de l'app insère sans dire le statut : la base refuse, la nôtre le dit toujours.
assert.ok(/alter table public\.convocations alter column statut drop default;/.test(sql), "2 · une ancienne version de l'app peut encore ouvrir un dimanche");
assert.ok(/statut: "ouverte"/.test(sources.find(({ f }) => f === GESTE)!.texte));
// Ouvert ou retiré, un dimanche se voit tout de suite sur les autres téléphones.
assert.ok(/alter publication supabase_realtime add table public\.convocations;/.test(sql), "2 · public.convocations n'est pas diffusée en temps réel");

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

// Les réponses closes (samedi 0 h), « Tu viens ? » ne part plus, même si le dimanche s'ouvre ce jour-là.
const annonceJ13 = (iso: string) => convocationAAnnoncer(seedSaison(), { id: 1, date_label: J13, created_at: "2026-12-28T10:00:00Z" }, t(iso));
assert.ok(annonceJ13("2027-01-01T21:59:00+01:00"), "3 · le vendredi soir, on peut encore répondre");
assert.equal(annonceJ13("2027-01-02T11:00:00+01:00"), null, "3 · « Tu viens ? » alors que les réponses sont closes");
// La journée encore en brouillon : l'heure et le lieu que l'admin a donnés au dimanche, pas ceux de la journée d'avant.
const deuxTerrains = { ...seedSaison(), terrains: [{ id: 1, nom: "Five de Lille", defaut: true }, { id: 2, nom: "Hippodrome de Marcq" }] as Terrain[] };
const brouillon = convocationAAnnoncer(deuxTerrains, { id: 1, date_label: J13, created_at: "2026-12-28T10:00:00Z", heure: "13h07", lieu: "Hippodrome de Marcq" }, t("2026-12-29T10:00:00+01:00"));
assert.equal(brouillon?.texte, "13h07 à l'Hippodrome de Marcq. Tu viens ?", "3 · la notification dit l'heure ou le lieu d'une autre journée");
// La clôture, datée quand le dimanche est loin.
assert.equal(clotureEnMots(J13, t("2026-12-28T10:00:00+01:00")), "vendredi minuit");
assert.equal(clotureEnMots(LOIN, t("2026-12-28T10:00:00+01:00")), "vendredi 22 janvier, minuit");

// 4 · La saison officielle : du 7 février au 23 mai 2027, le lundi matin ouvre le dimanche qui vient. Jamais avant, jamais après.
const lundi = (jour: string) => t(`${jour}T07:00:00Z`);
const passe = [{ date_label: "27 décembre", statut: "cloturee", created_at: "2026-12-20T11:56:34Z" }];
for (const j of ["2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"]) assert.equal(dimancheAOuvrir(passe, lundi(j)), null, `4 · un dimanche s'ouvre en janvier (${j})`);
assert.equal(dimancheAOuvrir(passe, lundi("2027-02-01")), "7 février", "4 · la première journée de la saison officielle");
assert.equal(dernierDimanche(), "2027-05-23");
let ouverts = 0;
for (let d = lundi("2026-12-28").getTime(); d < lundi("2027-12-27").getTime(); d += 7 * 24 * 3600_000) if (dimancheAOuvrir(passe, new Date(d))) ouverts += 1;
assert.equal(ouverts, 16, "4 · seize dimanches, pas un de plus");
assert.equal(dimancheAOuvrir(passe, lundi("2027-05-24")), null, "4 · un dimanche s'ouvre après la dernière journée");
// Déjà ouvert, ou retiré par un admin : on n'y touche pas. Un autre dimanche choisi par un admin : il reste.
const ligne = (date_label: string, statut: string) => [{ date_label, statut, created_at: "2027-01-30T10:00:00Z" }, ...passe];
assert.equal(dimancheAOuvrir(ligne("7 février", "ouverte"), lundi("2027-02-01")), null);
assert.equal(dimancheAOuvrir(ligne("7 février", "cloturee"), lundi("2027-02-01")), null, "4 · un dimanche retiré par un admin se rouvre tout seul");
assert.equal(dimancheAOuvrir(ligne("14 février", "ouverte"), lundi("2027-02-01")), null, "4 · le cron ferme ou double le dimanche ouvert par un admin");
assert.equal(dimancheAOuvrir(ligne("31 janvier", "ouverte"), lundi("2027-02-01")), "7 février", "4 · un dimanche passé bloque le suivant");
// L'heure et le lieu : la journée préparée ; sinon l'heure de la dernière, sur le terrain habituel (pas Péronne, celui de la finale).
const terrains = [{ id: 1, nom: "Hippodrome de Marcq", defaut: true }, { id: 2, nom: "Péronne-en-Mélantois" }] as Terrain[];
const finale = { ...seedSaison(), terrains, journees: [{ j: 12, date: "27 déc.", sflTime: false, heure: "12h00", terrainId: 2 }] };
assert.deepEqual(rendezVousDuDimanche(finale, "7 février"), { heure: "12h00", lieu: "Hippodrome de Marcq" });
assert.deepEqual(rendezVousDuDimanche({ ...finale, journees: [...finale.journees, { j: 13, date: "7 févr.", sflTime: false, heure: "11h00", terrainId: 2 }] }, "7 février"), { heure: "11h00", lieu: "Péronne-en-Mélantois" });
assert.deepEqual(rendezVousDuDimanche(null, "7 février"), { heure: "12h30", lieu: "Hippodrome de Marcq" });

console.log("convocation-check : ok");
