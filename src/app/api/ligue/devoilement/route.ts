// Les résultats finaux de la saison 1 sont là : toute la ligue prévenue à
// l'heure du dévoilement (Bola, 28/12/2026 : « il faut que tu préviennes toute
// la ligue »). Quand et quoi : devoilementAAnnoncer (lib/sfl/annonces-ligue.ts),
// réglé sur FINALE_DEVOILEE (saisie/engine.ts).
//
// Les téléphones sonnent déjà /api/ligue/annoncer à l'ouverture ; celle-ci
// existe pour que la notification parte même si personne n'ouvre l'app à cette
// heure-là. Le cron de Vercel l'appelle (vercel.json, le 28 décembre à 17 h UTC,
// 18 h à Paris).
//
// Sans secret, comme /api/journees/rappel : appelée par n'importe qui, elle ne
// fait rien de plus que le cron. Rien avant l'heure, rien le lendemain, et une
// seule fois par joueur (annonces_envois).

import { NextResponse } from "next/server";
import { abonnesDeLaLigue, annoncerDevoilement } from "@/lib/server/annonce-ligue";
import { cleVapid } from "@/lib/server/web-push";
import { devoilementAAnnoncer } from "@/lib/sfl/annonces-ligue";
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
    const saison = (await lireSaisonServeur(sb, maintenant))?.brute;
    if (!saison || !devoilementAAnnoncer(saison, maintenant)) return NextResponse.json({ status: "ok", envoyes: 0 });
    const { tous } = await abonnesDeLaLigue(sb, saison);
    const r = await annoncerDevoilement(sb, cle, saison, tous, maintenant);
    return NextResponse.json({ status: "ok", envoyes: r?.envoyes ?? 0 });
  } catch (e) {
    console.error("[devoilement]", (e as Error).message);
    return NextResponse.json({ status: "error", message: "L'annonce n'a pas pu partir." }, { status: 500 });
  }
}
