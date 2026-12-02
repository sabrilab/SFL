// « S'abonner » à Bola Plus : la page de paiement Stripe (Checkout), pour le
// compte qui appelle (lib/server/stripe.server.ts). Tant que Bola Plus n'est
// pas ouvert à tous (voitBolaPlus), seuls les admins y arrivent ; sans les
// variables Stripe, la route répond 503 et l'app garde « Je suis intéressé ».

import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { appelant, estAdmin, serveur } from "@/lib/sfl/serveur-ligue.server";
import { sessionPaiement, stripeBranche } from "@/lib/server/stripe.server";
import { FORMULES, type Formule } from "@/lib/sfl/bola-plus";
import { nettoyer } from "@/lib/sfl/bola-plus-parcours";

const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://tpfusliksgxcvfrodchk.supabase.co";
const CLE_PUBLIQUE =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_oZ4YpiQZFgtnu2jTz-mrtw_Dt133w86";

/**
 * Sans la clé serveur (les aperçus Vercel ne l'ont pas, 02/12) : un client qui
 * agit au nom de l'appelant, avec la clé publique et son jeton. Le jeton est
 * vérifié par Supabase (getUser), l'admin lu par is_league_admin() en base
 * (la même règle qu'estAdmin), le nom par sa propre fiche (RLS).
 */
function auNomDe(req: NextRequest): SupabaseClient | null {
  const jeton = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!jeton) return null;
  return createClient(SUPABASE_URL, CLE_PUBLIQUE, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${jeton}` } },
  });
}

export async function POST(req: NextRequest) {
  if (!stripeBranche()) return NextResponse.json({ error: "Le paiement n'est pas encore ouvert." }, { status: 503 });
  const cle = serveur();
  const sb = cle ?? auNomDe(req);
  if (!sb) return NextResponse.json({ error: "Session requise." }, { status: 401 });
  const moi = await appelant(sb, req);
  if (!moi) return NextResponse.json({ error: "Session requise." }, { status: 401 });
  // Pour l'instant, Bola Plus n'est visible que des admins (voitBolaPlus) : la route suit.
  const admin = cle ? await estAdmin(cle, moi.id) : (await sb.rpc("is_league_admin")).data === true;
  if (!admin) return NextResponse.json({ error: "Pas encore ouvert." }, { status: 403 });
  const corps = (await req.json().catch(() => null)) as { formule?: string; parcours?: unknown } | null;
  const formule = FORMULES.find((f) => f === corps?.formule) as Formule | undefined;
  if (!formule) return NextResponse.json({ error: "Formule inconnue." }, { status: 400 });
  const { data: profil } = await sb.from("profiles").select("name").eq("id", moi.id).maybeSingle();
  try {
    const url = await sessionPaiement({
      formule,
      joueur: moi.id,
      email: moi.email ?? null,
      nom: (profil as { name?: string } | null)?.name ?? "",
      origine: req.nextUrl.origin,
      // Le parcours avant l'achat (bola-plus-parcours.ts) : des clés connues, en texte court.
      parcours: nettoyer(corps?.parcours),
    });
    return NextResponse.json({ url });
  } catch (e) {
    console.error("[stripe] paiement", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Le paiement n'a pas pu s'ouvrir." }, { status: 502 });
  }
}
