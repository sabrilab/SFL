// Les maillots collector qui restent (03/12, « le vrai compteur des 100 maillots ») : 100 moins les annuels
// payés, lus chez Stripe (lib/server/stripe.server.ts, annuelsPayes). Rien de personnel : un seul nombre,
// gardé une minute en cache. Sans Stripe, ou Stripe muet : { restants: null }, et la page n'affiche
// aucun compteur (jamais un chiffre inventé).

import { NextResponse } from "next/server";
import { annuelsPayes, stripeBranche } from "@/lib/server/stripe.server";
import { COLLECTOR_TOTAL, collectorRestants } from "@/lib/sfl/bola-plus";

export async function GET() {
  if (!stripeBranche()) return NextResponse.json({ restants: null, total: COLLECTOR_TOTAL }, { headers: { "Cache-Control": "no-store" } });
  try {
    const restants = collectorRestants(await annuelsPayes());
    return NextResponse.json({ restants, total: COLLECTOR_TOTAL }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (e) {
    console.error("[stripe] collector", e instanceof Error ? e.message : e);
    return NextResponse.json({ restants: null, total: COLLECTOR_TOTAL }, { headers: { "Cache-Control": "no-store" } });
  }
}
