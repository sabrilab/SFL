// Les heures des trois matchs de la finale, pour l'annonce et la une des Actus
// (Bola, 22/12 : « il faut toujours que ce soit corrélé »). Les joueurs ne
// reçoivent pas une journée en brouillon : la route ne donne que ces trois heures,
// jamais la composition. Ouverte à tous, comme la une qui les montre ; le cache
// d'une minute évite de relire la saison à chaque ouverture.

import { NextResponse } from "next/server";
import { lireHeuresFinale } from "@/lib/sfl/saison-serveur.server";
import { serveur } from "@/lib/sfl/serveur-ligue.server";

export const dynamic = "force-dynamic";

export async function GET() {
  const sb = serveur();
  const heures = sb ? await lireHeuresFinale(sb) : null;
  return NextResponse.json(
    { heures },
    { headers: { "Cache-Control": heures ? "public, max-age=0, s-maxage=60, stale-while-revalidate=300" : "no-store" } },
  );
}
