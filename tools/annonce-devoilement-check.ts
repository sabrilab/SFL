// L'envoi du dévoilement (lib/server/annonce-ligue.ts), contre une base en mémoire et un
// service de push simulé : rien avant 18 h, toute la ligue une seule fois à 18 h (même à deux
// appels en même temps), un échec réessayé, le message des votes à 18 h 30 à ceux qui en ont.
//   npx tsx tools/annonce-devoilement-check.ts
import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { abonnesDeLaLigue, annoncerDevoilement, annoncerVotes } from "../src/lib/server/annonce-ligue";
import { cleVapid } from "../src/lib/server/web-push";
import { FINALE_PEPITE } from "../src/lib/sfl/saisie/engine";
import type { MatchEntry, Saison } from "../src/lib/sfl/saisie/types";
import type { VoteFigure } from "../src/lib/sfl/votes";

type Ligne = Record<string, unknown>;
const paire = () => {
  const e = createECDH("prime256v1");
  e.generateKeys();
  return e;
};
process.env.VAPID_PRIVATE_KEY = paire().getPrivateKey().toString("base64url");
FINALE_PEPITE.devoilee = "2026-12-28T17:00:00.000Z";

const noms = ["N1", "N2", "B1", "B2", "Sans téléphone", "Hors ligue", "Admin"];
const tables: Record<string, Ligne[]> = {
  profiles: noms.map((name) => ({ id: `id-${name}`, name, is_admin: name === "Admin", valide: true })),
  push_abonnements: noms
    .filter((n) => n !== "Sans téléphone")
    .map((n) => ({ user_id: `id-${n}`, endpoint: `https://fcm.googleapis.com/${encodeURIComponent(n)}`, p256dh: paire().getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") })),
  mot_de_passe_a_changer: [],
  annonces_envois: [],
  push_envois: [],
};
/** Le strict nécessaire de supabase-js, sur ces tables. */
function requete(table: string) {
  const filtres: ((l: Ligne) => boolean)[] = [];
  let rendu = () => tables[table].filter((l) => filtres.every((f) => f(l)));
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => (filtres.push((l) => l[c] === v), q),
    in: (c: string, v: unknown[]) => (filtres.push((l) => v.includes(l[c])), q),
    insert: (x: Ligne[]) => ((rendu = () => (tables[table].push(...x), x)), q),
    update: () => ((rendu = () => []), q),
    delete: () => ((rendu = () => ((tables[table] = tables[table].filter((l) => !filtres.every((f) => f(l)))), [])), q),
    upsert: (x: Ligne[]) => {
      const neuves = x.filter((n) => !tables[table].some((l) => l.annonce === n.annonce && l.joueur === n.joueur));
      tables[table].push(...neuves);
      rendu = () => neuves;
      return q;
    },
    then: (ok: (r: { data: Ligne[]; error: null }) => unknown) => Promise.resolve({ data: rendu(), error: null }).then(ok),
  };
  return q;
}
const sb = { from: requete } as unknown as SupabaseClient;

let partis: string[] = [];
let enPanne = "";
globalThis.fetch = (async (url: string) => {
  const nom = decodeURIComponent(url.split("/").pop()!);
  if (nom === enPanne) return new Response(null, { status: 500 });
  partis.push(nom);
  return new Response(null, { status: 201 });
}) as unknown as typeof fetch;

const ligne = (player: string, team: string): MatchEntry => ({
  j: 12, player, team, statut: "Présent", result: team === "Noirs 1" ? "Victoire" : "Défaite", sflTime: true, buts: 0, passes: 0, cleanSheet: false, mvp: false, impact: false, def: false, retard: false,
});
const saison = {
  numero: 1,
  roster: noms.filter((n) => n !== "Hors ligue" && n !== "Admin").map((name) => ({ name })),
  journees: [{ j: 12, date: "27 déc.", heure: "12h00", sflTime: true, mvpAuto: true, finDesMatchs: "2026-12-27T15:31:00.000Z", revelee: "2026-12-27T18:00:00.000Z" }],
  entries: [ligne("N1", "Noirs 1"), ligne("N2", "Noirs 1"), ligne("B1", "Blancs 1"), ligne("B2", "Blancs 1"), ligne("Sans téléphone", "Blancs 1")],
} as unknown as Saison;
const vote = (votant: string, candidat: string): VoteFigure => ({ saison: 1, j: 12, categorie: "impact", votant, candidat, match_id: "j12-m1", jour: "2026-12-27" });
// N1 est élu, N2 garde un vote sans la carte.
const votes = [vote("B1", "N1"), vote("B2", "N1"), vote("Sans téléphone", "N2")];

/** Un passage du cron à cette heure-là : qui a reçu quoi. */
async function passage(iso: string) {
  partis = [];
  const t = new Date(iso);
  Date.now = () => t.getTime();
  const { tous, joueurs } = await abonnesDeLaLigue(sb, saison);
  await annoncerDevoilement(sb, cleVapid()!, saison, tous, t);
  const ligue = partis.splice(0).sort();
  await annoncerVotes(sb, cleVapid()!, saison, votes, joueurs, t);
  return { ligue, votes: partis.splice(0).sort() };
}

async function main() {
  const RIEN = { ligue: [], votes: [] };
  assert.deepEqual(await passage("2026-12-28T12:00:00.000Z"), RIEN);
  assert.deepEqual(await passage("2026-12-28T16:59:59.999Z"), RIEN);
  assert.equal(tables.annonces_envois.length, 0);

  // 18 h, deux appels en même temps, et le téléphone de B2 en panne.
  enPanne = "B2";
  const t = new Date("2026-12-28T17:00:00.000Z");
  Date.now = () => t.getTime();
  const { tous } = await abonnesDeLaLigue(sb, saison);
  assert.deepEqual([...tous.keys()].sort(), ["Admin", "B1", "B2", "N1", "N2"]);
  partis = [];
  await Promise.all([annoncerDevoilement(sb, cleVapid()!, saison, tous, t), annoncerDevoilement(sb, cleVapid()!, saison, tous, t)]);
  assert.deepEqual(partis.sort(), ["Admin", "B1", "N1", "N2"]);
  // Son service revient : lui seul est rappelé, une fois.
  enPanne = "";
  assert.deepEqual(await passage("2026-12-28T17:05:00.000Z"), { ligue: ["B2"], votes: [] });
  assert.deepEqual(await passage("2026-12-28T17:29:59.999Z"), RIEN);

  // 18 h 30 : les votes, à N2 seulement, une fois.
  assert.deepEqual(await passage("2026-12-28T17:30:00.000Z"), { ligue: [], votes: ["N2"] });
  assert.deepEqual(await passage("2026-12-28T17:31:00.000Z"), RIEN);
  assert.deepEqual(new Set(tables.push_envois.map((e) => e.motif)), new Set(["resultats"]));
}

main().then(
  () => console.log("annonce du dévoilement : ok"),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
