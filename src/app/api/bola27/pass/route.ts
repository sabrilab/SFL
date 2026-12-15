// Le pass de Bola 27 (lib/sfl/pass-bola27.server.ts) : POST, avec la session du joueur (« Authorization: Bearer … »).
// Réservé aux adhérents (l'abonnement lu chez Stripe, comme la tenue de match) et aux admins, qui y ont toujours accès.
// 403 { adherent: false } : connecté, mais pas adhérent ; la page (app/bola27) propose alors l'adhésion.

import { NextRequest, NextResponse } from "next/server";
import { appelant, estAdmin, serveur } from "@/lib/sfl/serveur-ligue.server";
import { abonnementDe, stripeBranche } from "@/lib/server/stripe.server";
import { clesPass, signerPass } from "@/lib/sfl/pass-bola27.server";

export async function POST(req: NextRequest) {
  const sb = serveur();
  const cles = clesPass();
  if (!sb || !cles) return NextResponse.json({ error: "pas branché" }, { status: 503 });
  const moi = await appelant(sb, req);
  if (!moi) return NextResponse.json({ error: "Session requise." }, { status: 401 });
  try {
    const [admin, profil] = await Promise.all([
      estAdmin(sb, moi.id),
      sb.from("profiles").select("name").eq("id", moi.id).maybeSingle(),
    ]);
    const nom = ((profil.data as { name?: string } | null)?.name ?? "").trim();
    let adherent = false;
    if (!admin && stripeBranche()) adherent = !!(await abonnementDe(moi.id));
    if (!admin && !adherent) return NextResponse.json({ adherent: false }, { status: 403 });
    return NextResponse.json({ pass: signerPass(nom, admin ? "admin" : "adherent", cles.privee) });
  } catch (e) {
    console.error("[bola27] pass", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Ton accès n'a pas pu être vérifié." }, { status: 502 });
  }
}
