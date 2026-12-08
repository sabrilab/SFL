// Se désabonner de l'adhésion SFL, ou revenir dessus (Bola, 08/12 : « permets à l'utilisateur qui
// s'est abonné […] de pouvoir se désabonner, parce que c'est une souscription sans engagement »).
// POST { resilier: true | false }, pour le compte qui appelle seulement : l'abonnement s'arrête à
// la fin de la période payée (lib/server/stripe.server.ts, changerResiliation).

import { NextRequest, NextResponse } from "next/server";
import { appelant, serveur } from "@/lib/sfl/serveur-ligue.server";
import { changerResiliation, stripeBranche } from "@/lib/server/stripe.server";

export async function POST(req: NextRequest) {
  if (!stripeBranche()) return NextResponse.json({ error: "L'adhésion n'est pas encore ouverte." }, { status: 503 });
  const sb = serveur();
  if (!sb) return NextResponse.json({ error: "pas branché" }, { status: 503 });
  const moi = await appelant(sb, req);
  if (!moi) return NextResponse.json({ error: "Session requise." }, { status: 401 });
  const corps = (await req.json().catch(() => null)) as { resilier?: unknown } | null;
  if (typeof corps?.resilier !== "boolean") return NextResponse.json({ error: "Demande incomprise." }, { status: 400 });
  try {
    const a = await changerResiliation(moi.id, corps.resilier);
    if (!a) return NextResponse.json({ error: "Aucune adhésion en cours." }, { status: 404 });
    return NextResponse.json({ abonne: true, formule: a.formule, fin: a.fin, resilie: !!a.resilie });
  } catch (e) {
    console.error("[stripe] résiliation", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Ça n'a pas marché, réessaie dans un instant." }, { status: 502 });
  }
}
