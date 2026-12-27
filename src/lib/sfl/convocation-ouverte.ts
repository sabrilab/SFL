"use client";

// Ouvrir un dimanche de la ligue aux réponses, ou le retirer : le geste d'un
// admin, et de lui seul (Admin → Journée ; les règles RLS de
// public.convocations refusent tout autre compte).
//
// Jusqu'au 27/12/2026, l'app ouvrait le dimanche suivant d'elle-même : le
// cron du lundi, et chaque admin qui ouvrait l'app (convocation-auto.ts,
// retiré). La « J13 » du 3 janvier est apparue ainsi sur la Map, alors que la
// J12 fermait la saison. Bola : « Personne ne peut ajouter de match pour la
// Sunday Five League à part les admins. » Plus rien ne s'ouvre sans ce geste,
// sauf pendant la saison officielle, à partir du 7 février 2027 : le lundi
// matin, le cron ouvre le dimanche qui vient (saison-officielle.ts).
//
// Un seul dimanche ouvert à la fois. Retiré, il garde ses réponses : rouvert,
// les « Je viens » sont toujours là (elles sont scellées, on ne les redemande
// pas).

import { supabase } from "@/lib/supabase";
import { CONVOCATION_VALABLE_MS, dimanchePasse, libelleDeConvocation } from "@/lib/sfl/convocation-temps";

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
  statut: string;
  created_at: string;
}

/**
 * Ouvre ce dimanche aux « Je viens » et ferme celui qui l'était. Renvoie null
 * si c'est fait, sinon le message à montrer. `siAucun` (en publiant) : ne fait
 * rien si un autre dimanche est ouvert en base, l'écran a pu ne pas le savoir.
 */
export async function ouvrirDimanche({ date, heure, lieu, siAucun = false }: { date: string; heure: string; lieu: string; siAucun?: boolean }): Promise<string | null> {
  const maintenant = new Date();
  const label = libelleDeConvocation(date, maintenant);
  if (!label) return "Cette journée n'a pas de date.";
  try {
    const sb = supabase();
    const { data, error } = await sb
      .from("convocations")
      .select("id, journee, date_label, effectif, statut, created_at")
      .order("id", { ascending: false })
      .limit(20);
    if (error) return error.message;
    const lignes = (data ?? []) as Ligne[];
    const ouvertes = lignes.filter((l) => l.statut === "ouverte");
    if (siAucun && ouvertes.some((l) => l.date_label !== label && !dimanchePasse(l.date_label, maintenant))) {
      prevenir();
      return null;
    }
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

    // Ferme ceux qui étaient ouverts en arrivant, et eux seuls : deux admins au
    // même instant ne se ferment pas l'un l'autre.
    const autres = ouvertes.map((l) => l.id).filter((x) => x !== id);
    const { error: reste } = autres.length ? await sb.from("convocations").update({ statut: "cloturee" }).in("id", autres) : { error: null };
    prevenir();
    return reste ? reste.message : null;
  } catch (e) {
    return message(e);
  }
}

/**
 * Retire le dimanche ouvert de l'app : plus personne ne le voit ni n'y répond.
 * Un autre resté ouvert derrière lui (une fermeture coupée par le réseau)
 * part avec : il réapparaîtrait à sa place. Renvoie null si c'est fait.
 */
export async function fermerDimanche(): Promise<string | null> {
  try {
    const { data, error } = await supabase().from("convocations").update({ statut: "cloturee" }).eq("statut", "ouverte").select("id");
    if (error) return error.message;
    if (!data?.length) return REFUS;
    prevenir();
    return null;
  } catch (e) {
    return message(e);
  }
}
