"use client";

// « Rejoindre la SFL » (02/12, Bola : un clic mène à la page de paiement) : la page de paiement Stripe
// (/api/bola-plus/paiement, lib/server/stripe.server.ts). Le bouton ne
// remplace « Je suis intéressé » (sfl/bola-plus.tsx) que lorsque
// NEXT_PUBLIC_BOLA_PLUS_PAIEMENT vaut 1 dans Vercel. Le nom du prestataire
// n'apparaît jamais à l'écran : seulement sur sa propre page de paiement.

import { useEffect, useState } from "react";
import { estMembre, useAbonne } from "@/hooks/use-abonne";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type { Formule } from "@/lib/sfl/bola-plus";
import { metadataIci } from "@/lib/sfl/bola-plus-parcours-store";
import { noterVue } from "@/lib/sfl/bola-plus-vues";
import { MonAdhesion } from "@/components/sfl/mon-adhesion";

/** Le paiement Stripe est ouvert (NEXT_PUBLIC_BOLA_PLUS_PAIEMENT=1, posé dans Vercel quand les clés y sont). */
export const PAIEMENT_ACTIF = process.env.NEXT_PUBLIC_BOLA_PLUS_PAIEMENT === "1";

/** « Rejoindre la SFL » : la page de paiement Stripe (/api/bola-plus/paiement), puis retour sur la page ; le libellé donné (LIBELLE_REJOINDRE de bola-plus.ts : le gain de l'annuel, 03/12). */
export function BoutonSAbonner({ formule, libelle = "Rejoindre la SFL" }: { formule: Formule; libelle?: string }) {
  const [enCours, setEnCours] = useState(false);
  const [adhesion, setAdhesion] = useState(false);
  const abo = useAbonne();
  // Retour en arrière depuis la page de paiement (Bola, 08/12 : « le bouton n'est plus effectif ») : le
  // navigateur rend la page telle qu'il l'avait gardée (bfcache), bouton encore « en cours » ; il redevient
  // touchable. Et s'il revient sans que la page ait été gardée, rien n'est en cours.
  useEffect(() => {
    const retour = (e: PageTransitionEvent) => {
      if (e.persisted) setEnCours(false);
    };
    const visible = () => {
      if (document.visibilityState === "visible") setEnCours(false);
    };
    window.addEventListener("pageshow", retour);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("pageshow", retour);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  async function payer() {
    if (enCours) return;
    setEnCours(true);
    noterVue("clic", { formule });
    try {
      const { data } = await supabase().auth.getSession();
      const jeton = data.session?.access_token;
      if (!jeton) throw new Error("Reconnecte-toi, puis réessaie.");
      const r = await fetch("/api/bola-plus/paiement", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${jeton}` },
        body: JSON.stringify({ formule, parcours: metadataIci() }),
      });
      const json = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!r.ok || !json.url) throw new Error(json.error ?? "Le paiement n'a pas pu s'ouvrir.");
      window.location.assign(json.url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Le paiement n'a pas pu s'ouvrir.");
      setEnCours(false);
    }
  }
  // Déjà membre (Bola, 08/12 : plus de paywall une fois payé) : à la place du bouton, la carte de membre,
  // et à côté « Se désabonner » (Bola, 08/12 : sans engagement, « faut que ce soit très clair »), mon-adhesion.tsx.
  if (estMembre(abo)) {
    return (
      <div className="flex w-full items-center gap-2">
        <div role="status" className="bouton-principal pointer-events-none flex h-[52px] min-w-0 flex-1 items-center justify-center text-lecture font-bold">
          Membre SFL
        </div>
        <button type="button" onClick={() => setAdhesion(true)} className="bouton-secondaire h-[52px] shrink-0 px-4 text-corps font-semibold">
          Se désabonner
        </button>
        <MonAdhesion ouverte={adhesion} onFermer={() => setAdhesion(false)} />
      </div>
    );
  }
  return (
    <button type="button" onClick={payer} aria-disabled={enCours || undefined} className="bouton-principal h-[52px] w-full text-lecture font-bold aria-disabled:opacity-40">
      {libelle}
    </button>
  );
}
