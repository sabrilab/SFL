// Le jour des résultats finaux de la saison 1 : toute la ligue prévenue à
// l'heure du dévoilement (Bola, 28/12/2026 : « il faut que tu préviennes toute
// la ligue »), puis, une demi-heure après, les points des votes à ceux qui en
// ont (Bola, 27/12). Quand et quoi : devoilementAAnnoncer et votesAAnnoncer
// (lib/sfl/annonces-ligue.ts), réglés sur FINALE_DEVOILEE (saisie/engine.ts).
//
// Les téléphones sonnent déjà /api/ligue/annoncer, mais seulement quand l'app
// se lance ; celle-ci existe pour que les deux messages partent à l'heure. Le
// cron de Vercel l'appelle (vercel.json, le 28 décembre à 17 h et 17 h 30 UTC,
// 18 h et 18 h 30 à Paris).
//
// Sans secret, comme /api/journees/rappel : appelée par n'importe qui, elle ne
// fait rien de plus que le cron. Rien avant l'heure, rien la nuit, et une seule
// fois par joueur (annonces_envois).

import { NextResponse } from "next/server";
import { abonnesDeLaLigue, annoncerDevoilement, annoncerVotes } from "@/lib/server/annonce-ligue";
import { cleVapid } from "@/lib/server/web-push";
import { devoilementAAnnoncer, votesAAnnoncer } from "@/lib/sfl/annonces-ligue";
import { lireSaisonServeur } from "@/lib/sfl/saison-serveur.server";
import { serveur } from "@/lib/sfl/serveur-ligue.server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const sb = serveur();
  const cle = cleVapid();
  if (!sb || !cle) return NextResponse.json({ status: "pas branché" });
  const maintenant = new Date();
  try {
    const lue = await lireSaisonServeur(sb, maintenant);
    const saison = lue?.brute;
    if (!saison || (!devoilementAAnnoncer(saison, maintenant) && !votesAAnnoncer(saison, maintenant))) return NextResponse.json({ status: "ok", ligue: 0, votes: 0 });
    const { tous, joueurs } = await abonnesDeLaLigue(sb, saison);
    const ligue = await annoncerDevoilement(sb, cle, saison, tous, maintenant);
    const votes = await annoncerVotes(sb, cle, saison, lue.votes, joueurs, maintenant);
    return NextResponse.json({ status: "ok", ligue: ligue?.envoyes ?? 0, votes: votes?.envoyes ?? 0 });
  } catch (e) {
    console.error("[devoilement]", (e as Error).message);
    return NextResponse.json({ status: "error", message: "L'annonce n'a pas pu partir." }, { status: 500 });
  }
}
