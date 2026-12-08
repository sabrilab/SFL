// Les stats du paywall Bola Plus, pour les deux admins (lib/sfl/bola-plus-stats.ts ;
// Bola, 08/12/2026). Rend le brut, que l'écran découpe par période :
//   · les gestes vus par l'app (bola_plus_vues), avec le nom de chaque compte ;
//   · les pages de paiement Stripe et les abonnements (sans Stripe : vides, stripe: false) ;
//   · les comptes admins, qui ne comptent pas.
// Avec la clé serveur si elle est là (production) ; sinon au nom de l'appelant (les aperçus
// Vercel ne l'ont pas) : la RLS de bola_plus_vues ne rend alors les lignes qu'à un admin.

import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { appelant, estAdmin, serveur } from "@/lib/sfl/serveur-ligue.server";
import { abosBolaPlus, passagesBolaPlus, stripeBranche } from "@/lib/server/stripe.server";
import { isAdmin } from "@/lib/sfl/admin";
import type { Abo, Brut, Passage, Vue } from "@/lib/sfl/bola-plus-stats";

const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://tpfusliksgxcvfrodchk.supabase.co";
const CLE_PUBLIQUE =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_oZ4YpiQZFgtnu2jTz-mrtw_Dt133w86";

/** Le paiement réel a démarré le 02/12 : rien à lire chez Stripe avant. */
const STRIPE_DEPUIS = Date.parse("2026-12-01T00:00:00Z") / 1000;

function auNomDe(req: NextRequest): SupabaseClient | null {
  const jeton = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!jeton) return null;
  return createClient(SUPABASE_URL, CLE_PUBLIQUE, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${jeton}` } },
  });
}

export async function GET(req: NextRequest) {
  const cle = serveur();
  const sb = cle ?? auNomDe(req);
  if (!sb) return NextResponse.json({ error: "Session requise." }, { status: 401 });
  const moi = await appelant(sb, req);
  if (!moi) return NextResponse.json({ error: "Session requise." }, { status: 401 });
  const admin = cle ? await estAdmin(sb, moi.id) : (await sb.rpc("is_league_admin")).data === true;
  if (!admin) return NextResponse.json({ error: "Réservé à l'admin." }, { status: 403 });

  const [lignes, profils] = await Promise.all([
    sb.from("bola_plus_vues").select("joueur, evenement, source, formule, jour, fois, dernier_at").order("jour", { ascending: true }).limit(20000),
    sb.from("profiles").select("id, name, is_admin"),
  ]);
  const noms = new Map<string, string>();
  const admins: string[] = [];
  for (const p of (profils.data ?? []) as { id: string; name: string | null; is_admin: boolean | null }[]) {
    if (p.name) noms.set(p.id, p.name);
    if (p.is_admin || isAdmin(p.name)) admins.push(p.id);
  }
  // La table pas encore en base : des stats Stripe seules, et l'écran le dit.
  const sansTable = !!lignes.error && /bola_plus_vues|does not exist|schema cache/i.test(lignes.error.message);
  if (lignes.error && !sansTable) console.error("[stats] bola_plus_vues", lignes.error.code);
  const vues: Vue[] = ((lignes.data ?? []) as { joueur: string; evenement: string; source: string; formule: string | null; jour: string; fois: number; dernier_at: string }[]).map((l) => ({
    joueur: l.joueur,
    nom: noms.get(l.joueur) ?? "?",
    evenement: l.evenement,
    source: l.source,
    formule: l.formule,
    jour: l.jour,
    fois: l.fois,
    dernier: l.dernier_at,
  }));

  let passages: Passage[] = [];
  let abos: Abo[] = [];
  let stripe = stripeBranche();
  if (stripe) {
    try {
      [passages, abos] = await Promise.all([passagesBolaPlus(STRIPE_DEPUIS), abosBolaPlus()]);
      for (const x of [...passages, ...abos]) if (noms.has(x.joueur)) x.nom = noms.get(x.joueur)!;
    } catch (e) {
      console.error("[stripe] stats", e instanceof Error ? e.message : e);
      stripe = false;
    }
  }
  const brut: Brut & { sansTable: boolean; lecture: boolean } = { vues, passages, abos, admins, stripe, sansTable, lecture: !lignes.error || sansTable };
  return NextResponse.json(brut, { headers: { "Cache-Control": "no-store" } });
}
