// L'envoi des annonces de la ligue (lib/sfl/annonces-ligue.ts dit quand et
// quoi) : à qui, une seule fois par joueur. Partagé par /api/ligue/annoncer,
// que les téléphones sonnent, et /api/ligue/devoilement, que le cron sonne le
// jour des résultats finaux : la réservation est la même, deux appels
// simultanés ne préviennent personne deux fois.

import type { SupabaseClient } from "@supabase/supabase-js";
import { prevenir, type Envoi } from "@/lib/server/push-envoi";
import type { CleVapid } from "@/lib/server/web-push";
import { devoilementAAnnoncer, texteVotes, TEXTE_DEVOILEMENT, votesAAnnoncer } from "@/lib/sfl/annonces-ligue";
import { neJouePas } from "@/lib/sfl/hidden";
import type { MotifNotif } from "@/lib/sfl/motifs-notif";
import type { Notif } from "@/lib/sfl/push";
import { computeJournees } from "@/lib/sfl/saisie/engine";
import type { Saison } from "@/lib/sfl/saisie/types";
import { voixDeLaSaison, type VoteFigure } from "@/lib/sfl/votes";

const couper = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Combien l'ont reçue, et si tout le monde est prévenu. */
export interface BilanAnnonce {
  envoyes: number;
  fini: boolean;
}

/**
 * Ceux de la ligue qui ont un téléphone abonné, par nom : les joueurs de la
 * saison et les admins, pas les joueurs Bola venus par un parrain. `joueurs` :
 * sans un membre qui ne joue pas (profiles.joue = false), à qui ne part ni
 * convocation ni résultat de joueur (30/10) ; `tous` les compte.
 */
export async function abonnesDeLaLigue(sb: SupabaseClient, saison: Saison): Promise<{ joueurs: Map<string, string>; tous: Map<string, string> }> {
  const { data: profils } = await sb.from("profiles").select("id, name, is_admin").eq("valide", true);
  const roster = new Set((saison.roster ?? []).map((r) => r.name));
  const ligue = ((profils ?? []) as { id: string; name: string; is_admin: boolean | null }[]).filter((p) => p.is_admin || roster.has(p.name));
  const { data: abonnements } = await sb
    .from("push_abonnements")
    .select("user_id")
    .in(
      "user_id",
      ligue.map((p) => p.id)
    );
  const abonnes = new Set(((abonnements ?? []) as { user_id: string }[]).map((ab) => ab.user_id));
  const tous = new Map(ligue.filter((p) => abonnes.has(p.id)).map((p) => [p.name, p.id]));
  return { tous, joueurs: new Map([...tous].filter(([nom]) => !neJouePas(nom))) };
}

/**
 * Réserve chaque joueur pour cette annonce, prévient ceux qu'on vient
 * d'inscrire, puis libère ceux qu'on n'a pas pu joindre.
 */
export async function annoncer(
  sb: SupabaseClient,
  cle: CleVapid,
  annonce: string,
  idDe: Map<string, string>,
  motif: MotifNotif,
  ref: string,
  notifDe: (joueur: string) => Notif
): Promise<BilanAnnonce> {
  const { data: reserves, error: refus } = await sb
    .from("annonces_envois")
    .upsert(
      [...idDe.keys()].map((joueur) => ({ annonce, joueur })),
      { onConflict: "annonce,joueur", ignoreDuplicates: true }
    )
    .select("joueur");
  // Table absente (avant la migration) : rien plutôt que deux fois.
  if (refus) return { envoyes: 0, fini: true };
  const envois = new Map<string, Envoi>();
  for (const { joueur } of (reserves ?? []) as { joueur: string }[]) {
    const uid = idDe.get(joueur);
    if (uid) envois.set(uid, { notif: notifDe(joueur), motif, ref });
  }
  const { recus } = await prevenir(sb, cle, envois);
  const rates = [...idDe].filter(([, uid]) => envois.has(uid) && !recus.has(uid)).map(([joueur]) => joueur);
  if (rates.length > 0) await sb.from("annonces_envois").delete().eq("annonce", annonce).in("joueur", rates);
  return { envoyes: recus.size, fini: rates.length === 0 };
}

/** Prévient toute la ligue que les résultats finaux sont là ; null hors de leur fenêtre (devoilementAAnnoncer). */
export async function annoncerDevoilement(sb: SupabaseClient, cle: CleVapid, saison: Saison, abonnes: Map<string, string>, maintenant: Date): Promise<BilanAnnonce | null> {
  const annonce = devoilementAAnnoncer(saison, maintenant);
  if (!annonce || !abonnes.size) return null;
  return annoncer(sb, cle, annonce.cle, abonnes, "resultats", annonce.cle, () => ({ ...TEXTE_DEVOILEMENT, url: "/ligue", tag: annonce.cle }));
}

/** Les points des votes de la saison, à ceux qui en ont : les votes qui ne leur ont pas donné la carte. null hors de leur fenêtre (votesAAnnoncer). */
export async function annoncerVotes(sb: SupabaseClient, cle: CleVapid, saison: Saison, votes: VoteFigure[], abonnes: Map<string, string>, maintenant: Date): Promise<BilanAnnonce | null> {
  const annonce = votesAAnnoncer(saison, maintenant);
  if (!annonce) return null;
  const voix = voixDeLaSaison(saison, computeJournees(saison), votes, maintenant);
  const concernes = new Map([...abonnes].filter(([nom]) => texteVotes(voix, nom)));
  if (!concernes.size) return null;
  return annoncer(sb, cle, annonce.cle, concernes, "resultats", annonce.cle, (joueur) => {
    const { titre, texte } = texteVotes(voix, joueur)!;
    return { titre: couper(titre, 60), texte: couper(texte, 180), url: "/ligue", tag: annonce.cle };
  });
}
