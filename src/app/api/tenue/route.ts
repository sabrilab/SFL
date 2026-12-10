// La tenue de match d'un membre SFL (lib/sfl/tenue.ts) : GET lit la sienne, ce que sa fiche sait déjà
// et les numéros pris ; POST { taille, nom, numero } la pose (poser_tenue en base, supabase/schema.sql).
// Réservé aux membres : l'adhésion est lue chez Stripe, et la formule (annuel ou non) aussi, puisque
// l'annuel passe devant pour les numéros (Bola, 08/12). Les admins y ont accès sans adhésion.
// GET ?tous=1, admins seuls : toutes les tenues avec le prénom (et l'id du joueur), pour la commande
// et pour les numéros des stats du paywall (app/profil/bola-plus/stats).

import { NextRequest, NextResponse } from "next/server";
import { appelant, estAdmin, serveur } from "@/lib/sfl/serveur-ligue.server";
import { abonnementDe, stripeBranche } from "@/lib/server/stripe.server";
import { estTaille, nomDos, nomDosValide, numeroValide, type EtatTenue, type Taille } from "@/lib/sfl/tenue";
import type { SupabaseClient, User } from "@supabase/supabase-js";

type Ligne = { joueur: string; taille: string; nom_dos: string; numero: number | null; annuel: boolean; perdu: number | null; pose_le: string };

/** Le joueur qui appelle, et s'il est membre (Stripe) ou admin ; null s'il n'a pas droit à la tenue. */
async function droit(sb: SupabaseClient, moi: User): Promise<{ annuel: boolean; admin: boolean } | null> {
  const admin = await estAdmin(sb, moi.id);
  const a = stripeBranche() ? await abonnementDe(moi.id) : null;
  if (!a && !admin) return null;
  return { annuel: a?.formule === "annuel", admin };
}

/** La table n'est pas encore en base (Supabase : 42P01 en SQL, PGRST205 par l'API) : la tenue reste cachée. */
class TableAbsente extends Error {}
const absente = (code?: string) => code === "42P01" || code === "PGRST205";

async function etat(sb: SupabaseClient, moi: string, annuel: boolean): Promise<EtatTenue> {
  const [{ data: lignes, error }, { data: fiche }] = await Promise.all([
    sb.from("tenues_match").select("joueur, taille, nom_dos, numero, annuel, perdu, pose_le"),
    sb.from("fiches").select("nom, maillot").eq("player_id", moi).maybeSingle(),
  ]);
  if (absente(error?.code)) throw new TableAbsente();
  if (error) throw new Error(error.message);
  const toutes = (lignes ?? []) as Ligne[];
  const mienne = toutes.find((l) => l.joueur === moi);
  const f = fiche as { nom?: string | null; maillot?: string | null } | null;
  return {
    tenue: mienne && estTaille(mienne.taille) ? { taille: mienne.taille, nom: mienne.nom_dos, numero: mienne.numero, perdu: mienne.perdu } : null,
    proposition: { taille: estTaille(f?.maillot) ? (f!.maillot as Taille) : null, nom: nomDos(f?.nom ?? "") },
    pris: toutes.filter((l) => l.joueur !== moi && l.numero != null).map((l) => ({ numero: l.numero!, annuel: l.annuel })),
    annuel,
  };
}

export async function GET(req: NextRequest) {
  const sb = serveur();
  if (!sb) return NextResponse.json({ error: "pas branché" }, { status: 503 });
  const moi = await appelant(sb, req);
  if (!moi) return NextResponse.json({ error: "Session requise." }, { status: 401 });
  try {
    if (req.nextUrl.searchParams.get("tous") === "1") {
      if (!(await estAdmin(sb, moi.id))) return NextResponse.json({ error: "Réservé aux admins." }, { status: 403 });
      const { data } = await sb.from("tenues_match").select("joueur, taille, nom_dos, numero, annuel, perdu, pose_le").order("pose_le");
      const lignes = (data ?? []) as Ligne[];
      const { data: profils } = await sb.from("profiles").select("id, name").in("id", lignes.map((l) => l.joueur));
      const noms = new Map(((profils ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
      return NextResponse.json({ tenues: lignes.map((l) => ({ id: l.joueur, joueur: noms.get(l.joueur) ?? "?", taille: l.taille, nom: l.nom_dos, numero: l.numero, annuel: l.annuel, perdu: l.perdu, le: l.pose_le })) });
    }
    const d = await droit(sb, moi);
    if (!d) return NextResponse.json({ error: "Réservé aux membres SFL." }, { status: 403 });
    return NextResponse.json(await etat(sb, moi.id, d.annuel));
  } catch (e) {
    if (e instanceof TableAbsente) return NextResponse.json({ absente: true }, { status: 503 });
    console.error("[tenue] lecture", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Ta tenue n'a pas pu être lue." }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const sb = serveur();
  if (!sb) return NextResponse.json({ error: "pas branché" }, { status: 503 });
  const moi = await appelant(sb, req);
  if (!moi) return NextResponse.json({ error: "Session requise." }, { status: 401 });
  const corps = (await req.json().catch(() => null)) as { taille?: unknown; nom?: unknown; numero?: unknown } | null;
  const nom = typeof corps?.nom === "string" ? nomDos(corps.nom).trim() : "";
  if (!estTaille(corps?.taille)) return NextResponse.json({ error: "Choisis ta taille." }, { status: 400 });
  if (!nomDosValide(nom)) return NextResponse.json({ error: "Le nom au dos : des lettres, 12 au plus." }, { status: 400 });
  if (!numeroValide(corps?.numero)) return NextResponse.json({ error: "Choisis un numéro entre 1 et 99." }, { status: 400 });
  try {
    const d = await droit(sb, moi);
    if (!d) return NextResponse.json({ error: "Réservé aux membres SFL." }, { status: 403 });
    const { data, error } = await sb.rpc("poser_tenue", { p_joueur: moi.id, p_taille: corps.taille, p_nom: nom, p_numero: corps.numero, p_annuel: d.annuel });
    if (error) throw new Error(error.message);
    if (data === "pris") return NextResponse.json({ error: `Le ${corps.numero} vient d'être pris. Choisis-en un autre.`, ...(await etat(sb, moi.id, d.annuel)) }, { status: 409 });
    return NextResponse.json(await etat(sb, moi.id, d.annuel));
  } catch (e) {
    console.error("[tenue] pose", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Ta tenue n'a pas pu être enregistrée." }, { status: 502 });
  }
}
