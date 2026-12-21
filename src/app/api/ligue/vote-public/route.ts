// Le vote du public (lib/sfl/vote-public.ts, Bola, 21/12/2026).
//
// POST { j, candidat, preuve: "stade", lat, lng } ou { j, candidat, preuve: "live", code } : la
// voix de l'appelant pour la journée j. Vérifié ici, à la clé secrète, seule à écrire
// votes_public :
//   · une session au mot de passe choisi (motDePasseChoisi), un compte validé ;
//   · le vote de la journée ouvert (vote_ouvert en base, la même heure que celui des joueurs) ;
//   · l'appelant ne joue pas la journée, le candidat la joue ;
//   · la preuve : au stade (moins de PRES_DU_TERRAIN d'un terrain de la journée) ou le code du live.
// Une voix par compte et par journée ; la redonner la change, tant que le vote est ouvert.
//
// GET ?j= : pour l'admin, le code du live et le décompte ; pour les autres, sa voix (ou null).

import { NextRequest, NextResponse } from "next/server";
import { appelant, estAdmin, motDePasseChoisi, serveur } from "@/lib/sfl/serveur-ligue.server";
import { lireSaisonServeur } from "@/lib/sfl/saison-serveur.server";
import { numeroSaison } from "@/lib/sfl/saisie/types";
import { auStade, decompterPublic, joueursDeLaJournee, terrainsDeLaJournee } from "@/lib/sfl/vote-public";
import { codeDuLive } from "@/lib/sfl/vote-public.server";

export const maxDuration = 30;

const refus = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(req: NextRequest) {
  const sb = serveur();
  if (!sb) return refus("Pas branché.", 503);
  const moi = await appelant(sb, req);
  if (!moi || !(await motDePasseChoisi(sb, moi.id))) return refus("Session requise.", 401);
  const j = Number(req.nextUrl.searchParams.get("j"));
  if (!Number.isInteger(j) || j <= 0) return refus("Journée inconnue.");
  const lue = await lireSaisonServeur(sb).catch(() => null);
  if (!lue) return refus("Saison illisible.", 503);
  const saison = numeroSaison(lue.direct);

  if (await estAdmin(sb, moi.id)) {
    const { data } = await sb.from("votes_public").select("candidat, preuve").eq("saison", saison).eq("j", j);
    const votes = (data ?? []) as { candidat: string; preuve: string }[];
    return NextResponse.json({
      code: codeDuLive(saison, j),
      decompte: decompterPublic(votes),
      stade: votes.filter((v) => v.preuve === "stade").length,
      live: votes.filter((v) => v.preuve === "live").length,
    });
  }
  const { data } = await sb.from("votes_public").select("candidat, preuve").eq("saison", saison).eq("j", j).eq("votant_id", moi.id).maybeSingle();
  return NextResponse.json({ mien: data ?? null });
}

export async function POST(req: NextRequest) {
  const sb = serveur();
  if (!sb) return refus("Pas branché.", 503);
  const moi = await appelant(sb, req);
  if (!moi || !(await motDePasseChoisi(sb, moi.id))) return refus("Session requise.", 401);

  const corps = (await req.json().catch(() => ({}))) as { j?: unknown; candidat?: unknown; preuve?: unknown; lat?: unknown; lng?: unknown; code?: unknown };
  const j = Number(corps.j);
  const candidat = typeof corps.candidat === "string" ? corps.candidat : "";
  const preuve = corps.preuve === "stade" || corps.preuve === "live" ? corps.preuve : null;
  if (!Number.isInteger(j) || j <= 0 || !candidat || !preuve) return refus("Vote incomplet.");

  const { data: profil } = await sb.from("profiles").select("name, valide").eq("id", moi.id).maybeSingle();
  const p = profil as { name?: string; valide?: boolean } | null;
  if (!p?.name || !p.valide) return refus("Compte pas encore validé.", 403);

  const lue = await lireSaisonServeur(sb).catch(() => null);
  if (!lue) return refus("Saison illisible.", 503);
  const saison = numeroSaison(lue.direct);

  const { data: ouvert } = await sb.rpc("vote_ouvert", { p_saison: saison, p_j: j });
  if (ouvert !== true) return refus("Le vote est fermé.", 409);

  const joueurs = joueursDeLaJournee(lue.direct, j);
  if (joueurs.includes(p.name)) return refus("Tu joues cette journée : ton vote est celui des joueurs.", 403);
  if (!joueurs.includes(candidat)) return refus("Ce joueur ne joue pas cette journée.");

  if (preuve === "stade") {
    const lat = Number(corps.lat);
    const lng = Number(corps.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return refus("Position introuvable.");
    if (!auStade(terrainsDeLaJournee(lue.direct, j), { lat, lng })) return refus("Tu n'es pas au stade.", 403);
  } else {
    const attendu = codeDuLive(saison, j);
    const donne = typeof corps.code === "string" ? corps.code.replace(/\D/g, "") : "";
    if (!attendu || donne !== attendu) return refus("Ce n'est pas le code du live.", 403);
  }

  const { error } = await sb
    .from("votes_public")
    .upsert({ saison, j, votant_id: moi.id, candidat, preuve, created_at: new Date().toISOString() }, { onConflict: "saison,j,votant_id" });
  if (error) return refus("Vote pas enregistré.", 500);
  return NextResponse.json({ ok: true });
}
