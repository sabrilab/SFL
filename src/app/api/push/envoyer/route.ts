// Envoi d'une notification à tous les téléphones abonnés — admin seulement.
//
// Appelée par le panneau « Notifications » de l'admin. L'appelant montre son
// jeton Supabase : la route vérifie qu'il est admin, puis lit les abonnements
// AVEC SES DROITS (la RLS de push_abonnements laisse l'admin tout lire), sans
// clé de service. Les abonnements que le service de push dit morts sont
// effacés au passage.
//
// `essai: true` n'envoie qu'aux téléphones de l'admin lui-même : de quoi voir
// la notification avant de l'envoyer à toute la ligue.
//
// `cible: "presents"` (Bola, 08/12 : « les gens qui ont signifié qu'ils
// venaient dimanche […] leur envoyer une notif pour dire qu'il faut payer ») :
// seulement ceux qui ont dit « Je viens » à la convocation ouverte, sans les
// admins ni les abonnés Bola Plus (lus chez Stripe ; Stripe muet = rien ne
// part, jamais un joueur qui a payé). `compter: true` dit à qui elle partirait,
// sans rien envoyer.
//
// `cible: "blesses"` (Bola, 21/12 : « pour tous les blessés, une notif en
// mode viens regarder le match ») : ceux qui ont une blessure en cours
// (table blessures, fin vide), sans les admins.
//
// Chaque annonce garde sa trace (motif « annonce », lib/server/push-envoi.ts)
// pour la page Activité : écrite avec la clé secrète, la seule qui le peut ;
// sans elle, l'annonce part quand même.
//
// Admin au sens d'estAdmin, lu avec les droits de l'appelant : pas tant
// qu'il doit encore changer son mot de passe (04/11/2026). La base le
// retenait déjà (is_league_admin dans la RLS des abonnements) ; la route ne
// laisse plus ce compte aller jusqu'aux traces, écrites à la clé secrète.

import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cleVapid } from "@/lib/server/web-push";
import { prevenir, type Envoi } from "@/lib/server/push-envoi";
import { estAdmin, serveur } from "@/lib/sfl/serveur-ligue.server";
import { estNotif, type Notif } from "@/lib/sfl/push";
import { joueursAbonnes, stripeBranche } from "@/lib/server/stripe.server";
import { isAdmin } from "@/lib/sfl/admin";

export const maxDuration = 60;

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://tpfusliksgxcvfrodchk.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "sb_publishable_oZ4YpiQZFgtnu2jTz-mrtw_Dt133w86";

function erreur(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req: NextRequest) {
  const cle = cleVapid();
  if (!cle) return erreur("Les notifications ne sont pas encore branchées.", 503);

  const corps = (await req.json().catch(() => ({}))) as {
    accessToken?: string;
    notif?: unknown;
    essai?: unknown;
    cible?: unknown;
    compter?: unknown;
  };
  if (!corps.accessToken) return erreur("Session requise.", 401);
  const presents = corps.cible === "presents" || corps.cible === "blesses";
  const compter = presents && corps.compter === true;
  if (!compter && !estNotif(corps.notif)) return erreur("Titre, texte ou lien invalide.", 400);

  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${corps.accessToken}` } },
  });
  const { data: auth, error: authError } = await sb.auth.getUser(corps.accessToken);
  if (authError || !auth.user) return erreur("Session invalide.", 401);
  if (!(await estAdmin(sb, auth.user.id))) return erreur("Réservé à l'admin.", 403);

  let requete = sb.from("push_abonnements").select("user_id");
  if (corps.essai === true) requete = requete.eq("user_id", auth.user.id);
  else if (presents) {
    const cibles = corps.cible === "blesses" ? await blessesEnCours(sb) : await presentsNonMembres(sb);
    if ("erreur" in cibles) return erreur(cibles.erreur, cibles.status);
    if (compter) {
      const { data } = await sb.from("push_abonnements").select("user_id").in("user_id", cibles.ids);
      const joignables = new Set(((data ?? []) as { user_id: string }[]).map((a) => a.user_id));
      return NextResponse.json({
        joignables: cibles.joueurs.filter((j) => joignables.has(j.id)).map((j) => j.nom),
        sansNotif: cibles.joueurs.filter((j) => !joignables.has(j.id)).map((j) => j.nom),
        telephones: (data ?? []).length,
      });
    }
    requete = requete.in("user_id", cibles.ids);
  }
  const { data: abonnements, error } = await requete;
  if (error) return erreur("Abonnements illisibles.", 500);

  const notif = corps.notif as Notif;
  const joueurs = [...new Set((abonnements as { user_id: string }[]).map((a) => a.user_id))];
  const envois = new Map(joueurs.map((uid): [string, Envoi] => [uid, { notif, motif: "annonce" }]));
  const bilan = await prevenir(sb, cle, envois, { traces: serveur(), de: auth.user.id });

  return NextResponse.json({ envoyes: bilan.telephones, morts: bilan.morts, echecs: bilan.echecs });
}

/** Ceux qui ont dit « Je viens » à la convocation ouverte, sans les admins ni les abonnés Bola Plus. */
async function presentsNonMembres(
  sb: SupabaseClient
): Promise<{ ids: string[]; joueurs: { id: string; nom: string }[] } | { erreur: string; status: number }> {
  if (!stripeBranche()) return { erreur: "Stripe n'est pas branché : impossible de savoir qui a payé.", status: 503 };
  const { data: conv } = await sb.from("convocations").select("id").eq("statut", "ouverte").order("id", { ascending: false }).limit(1);
  const id = (conv as { id: number }[] | null)?.[0]?.id;
  if (id == null) return { ids: [], joueurs: [] };
  const { data: lignes, error } = await sb.from("presence").select("player_id").eq("convocation_id", id).eq("reponse", "present");
  if (error) return { erreur: "Convocation illisible.", status: 500 };
  const ids = ((lignes ?? []) as { player_id: string }[]).map((l) => l.player_id);
  if (ids.length === 0) return { ids: [], joueurs: [] };
  let abonnes: Set<string>;
  try {
    abonnes = await joueursAbonnes();
  } catch {
    return { erreur: "Stripe ne répond pas : rien n'est parti.", status: 502 };
  }
  const { data: profils } = await sb.from("profiles").select("id, name, nom_affiche").in("id", ids);
  const joueurs = ((profils ?? []) as { id: string; name: string; nom_affiche: string | null }[])
    .filter((p) => !isAdmin(p.name) && !abonnes.has(p.id))
    .map((p) => ({ id: p.id, nom: (p.nom_affiche ?? p.name).split(" ")[0] }));
  return { ids: joueurs.map((j) => j.id), joueurs };
}

/** Ceux qui ont une blessure en cours (pas encore « Je suis remis »), sans les admins. */
async function blessesEnCours(
  sb: SupabaseClient
): Promise<{ ids: string[]; joueurs: { id: string; nom: string }[] } | { erreur: string; status: number }> {
  const { data: lignes, error } = await sb.from("blessures").select("joueur").is("fin", null);
  if (error) return { erreur: "Blessures illisibles.", status: 500 };
  const noms = [...new Set(((lignes ?? []) as { joueur: string }[]).map((l) => l.joueur))];
  if (noms.length === 0) return { ids: [], joueurs: [] };
  const { data: profils } = await sb.from("profiles").select("id, name, nom_affiche").in("name", noms);
  const joueurs = ((profils ?? []) as { id: string; name: string; nom_affiche: string | null }[])
    .filter((p) => !isAdmin(p.name))
    .map((p) => ({ id: p.id, nom: (p.nom_affiche ?? p.name).split(" ")[0] }));
  return { ids: joueurs.map((j) => j.id), joueurs };
}
