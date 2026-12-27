"use client";

// Ouvrir un dimanche de la ligue aux réponses, ou le retirer : le geste d'un
// admin, et de lui seul (Admin → Journée ; les règles RLS de
// public.convocations refusent tout autre compte).
//
// Jusqu'au 27/12/2026, l'app ouvrait le dimanche suivant d'elle-même : le
// cron du lundi, et chaque admin qui ouvrait l'app (convocation-auto.ts,
// retiré). La « J13 » du 3 janvier est apparue ainsi sur la Map, alors que la
// J12 fermait la saison. Bola : « Personne ne peut ajouter de match pour la
// Sunday Five League à part les admins. » Plus rien ne s'ouvre sans ce geste.
//
// Un seul dimanche ouvert à la fois. Retiré, il garde ses réponses : rouvert,
// les « Je viens » sont toujours là (elles sont scellées, on ne les redemande
// pas).

import { supabase } from "@/lib/supabase";
import { CONVOCATION_VALABLE_MS, libelleDeConvocation } from "@/lib/sfl/convocation-temps";

/** Prévient les écrans ouverts de cet appareil, sans attendre le temps réel (use-presence.ts). */
export const CONVOCATION_EVENT = "sfl-convocation";
const prevenir = () => window.dispatchEvent(new Event(CONVOCATION_EVENT));

const REFUS = "La base a refusé. Réessaie dans un instant.";
const message = (e: unknown) => (e instanceof Error ? e.message : "Base injoignable.");

interface Ligne {
  id: number;
  journee: number;
  date_label: string;
  effectif: number;
  created_at: string;
}

/**
 * Ouvre ce dimanche aux « Je viens » et ferme celui qui l'était. Renvoie null
 * si c'est fait, sinon le message à montrer.
 */
export async function ouvrirDimanche({ date, heure, lieu }: { date: string; heure: string; lieu: string }): Promise<string | null> {
  const maintenant = new Date();
  const label = libelleDeConvocation(date, maintenant);
  if (!label) return "Cette journée n'a pas de date.";
  try {
    const sb = supabase();
    const { data, error } = await sb
      .from("convocations")
      .select("id, journee, date_label, effectif, created_at")
      .order("id", { ascending: false })
      .limit(20);
    if (error) return error.message;
    const lignes = (data ?? []) as Ligne[];
    const deja = lignes.find((l) => l.date_label === label && maintenant.getTime() - new Date(l.created_at).getTime() < CONVOCATION_VALABLE_MS);

    const champs = { statut: "ouverte", heure, lieu };
    const { data: ouverte, error: refus } = deja
      ? await sb.from("convocations").update(champs).eq("id", deja.id).select("id")
      : await sb
          .from("convocations")
          .insert({ ...champs, journee: (lignes[0]?.journee ?? 0) + 1, jour: "Dimanche", date_label: label, effectif: lignes[0]?.effectif ?? 10 })
          .select("id");
    if (refus) return refus.message;
    // Une règle RLS qui refuse une mise à jour ne lève rien : elle ne rend aucune ligne.
    const id = (ouverte as { id: number }[] | null)?.[0]?.id;
    if (id == null) return REFUS;

    const { error: reste } = await sb.from("convocations").update({ statut: "cloturee" }).eq("statut", "ouverte").neq("id", id);
    prevenir();
    return reste ? reste.message : null;
  } catch (e) {
    return message(e);
  }
}

/** Retire ce dimanche de l'app : plus personne ne le voit ni n'y répond. Renvoie null si c'est fait. */
export async function fermerDimanche(id: number): Promise<string | null> {
  try {
    const { data, error } = await supabase().from("convocations").update({ statut: "cloturee" }).eq("id", id).select("id");
    if (error) return error.message;
    if (!data?.length) return REFUS;
    prevenir();
    return null;
  } catch (e) {
    return message(e);
  }
}
