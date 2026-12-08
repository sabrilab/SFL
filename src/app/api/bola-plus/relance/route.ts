// La relance Bola Plus avant la fin du prix premiers joueurs (Bola, 08/12 ;
// lib/sfl/relance-bola-plus.ts) : à trois jours, la veille, puis trois heures
// avant, une notification à chaque joueur validé qui n'est pas abonné.
//
// Appelée par le cron de Vercel deux fois par soir (vercel.json, ?soir=1 et 2, 17 h et
// 20 h UTC : 18 h et 21 h à Paris l'hiver). Elle ne fait rien hors des
// fenêtres des paliers, ni une fois la fin passée. Un joueur ne reçoit qu'une
// fois chaque palier : ceux qui l'ont déjà (push_envois, même motif et même
// ref) sont écartés.
//
// Jamais de relance à un joueur qui a payé : si Stripe ne répond pas, personne
// n'est prévenu. Les admins, qui organisent, les membres qui ne jouent pas et
// les arbitres ne sont pas relancés.

import { NextRequest, NextResponse } from "next/server";
import { cleVapid } from "@/lib/server/web-push";
import { prevenir, type Envoi } from "@/lib/server/push-envoi";
import { joueursAbonnes, stripeBranche } from "@/lib/server/stripe.server";
import { serveur } from "@/lib/sfl/serveur-ligue.server";
import { isAdmin } from "@/lib/sfl/admin";
import { palierDeRelance, refDeRelance, TEXTES_RELANCE } from "@/lib/sfl/relance-bola-plus";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MOTIF = "bola-plus-relance" as const;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });

  const palier = palierDeRelance(Date.now());
  if (!palier) return NextResponse.json({ status: "pas de palier" });

  const sb = serveur();
  const cle = cleVapid();
  if (!sb || !cle || !stripeBranche() || process.env.NEXT_PUBLIC_BOLA_PLUS_PAIEMENT !== "1") return NextResponse.json({ status: "pas branché" });

  let abonnes: Set<string>;
  try {
    abonnes = await joueursAbonnes();
  } catch (e) {
    console.error("[bola-plus/relance] stripe :", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "stripe muet" }, { status: 502 });
  }

  const { data: profils, error } = await sb.from("profiles").select("id, name, joue, arbitre").eq("valide", true);
  if (error) {
    console.error("[bola-plus/relance] profils :", error.code, error.message);
    return NextResponse.json({ status: "error", message: "La relance n'a pas pu partir." }, { status: 500 });
  }
  const ref = refDeRelance(palier);
  // Ni un membre qui ne joue pas (profiles.joue = false), ni un arbitre : ils ne répondent pas à la convocation.
  const candidats = ((profils ?? []) as { id: string; name: string | null; joue: boolean | null; arbitre: boolean | null }[])
    .filter((p) => !!p.name?.trim() && !isAdmin(p.name) && p.joue !== false && !p.arbitre && !abonnes.has(p.id))
    .map((p) => p.id);
  if (candidats.length === 0) return NextResponse.json({ status: "ok", palier, envoyes: 0 });

  // Déjà prévenus pour ce palier : écartés (le second passage du soir, un cron rejoué).
  const { data: deja, error: errDeja } = await sb.from("push_envois").select("user_id").eq("motif", MOTIF).eq("ref", ref).in("user_id", candidats);
  if (errDeja) {
    console.error("[bola-plus/relance] traces :", errDeja.code, errDeja.message);
    return NextResponse.json({ status: "error", message: "La relance n'a pas pu partir." }, { status: 500 });
  }
  const prevenus = new Set(((deja ?? []) as { user_id: string }[]).map((x) => x.user_id));

  const { titre, texte } = TEXTES_RELANCE[palier];
  const envois = new Map<string, Envoi>();
  for (const uid of candidats) {
    if (prevenus.has(uid)) continue;
    envois.set(uid, { motif: MOTIF, ref, notif: { titre, texte, url: "/profil/bola-plus", tag: "bola-plus-relance" } });
  }
  const bilan = await prevenir(sb, cle, envois);
  return NextResponse.json({ status: "ok", palier, candidats: candidats.length, deja: prevenus.size, envoyes: bilan.recus.size, morts: bilan.morts });
}
