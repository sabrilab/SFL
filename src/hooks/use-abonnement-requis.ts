"use client";

// Faut-il un abonnement Bola Plus pour répondre à la convocation ?
// (lib/sfl/sfl-payant.ts). L'abonnement se lit chez Stripe (use-abonne.ts),
// seulement quand la réponse peut changer quelque chose : après la journée gratuite, ou en aperçu admin. Un nouveau
// joueur, sans aucune journée jouée, a sa première journée offerte (Bola, 07/12).

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useAbonne } from "@/hooks/use-abonne";
import { useSession } from "@/hooks/use-session";
import { PAIEMENT_ACTIF } from "@/components/sfl/bola-plus-paiement";
import { isAdmin } from "@/lib/sfl/admin";
import { voitBolaPlus } from "@/lib/sfl/bola-plus";
import { abonnementRequis, apresJourneeGratuite, CLE_APERCU_PAYANT, journeesJoueesPar } from "@/lib/sfl/sfl-payant";
import { useSeason } from "@/components/sfl/season-provider";

function lireApercu(): boolean {
  try {
    return localStorage.getItem(CLE_APERCU_PAYANT) === "1";
  } catch {
    return false;
  }
}

const rien = () => () => {};

export function useAbonnementRequis(): boolean {
  const session = useSession();
  const nom = session?.name ?? null;
  const { saison } = useSeason();
  // Toutes saisons comprises : la journée offerte est pour qui n'a jamais joué.
  const jouees = useMemo(
    () => journeesJoueesPar(saison.entries, nom) + (saison.archives ?? []).reduce((n, a) => n + journeesJoueesPar(a.entries, nom), 0),
    [saison.entries, saison.archives, nom],
  );
  const apercu = useSyncExternalStore(rien, lireApercu, () => false);
  const [maintenant, setMaintenant] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setMaintenant(Date.now());
    Promise.resolve().then(tick);
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const utile =
    maintenant != null &&
    jouees > 0 &&
    ((apercu && isAdmin(nom)) || (PAIEMENT_ACTIF && voitBolaPlus(nom) && !isAdmin(nom) && apresJourneeGratuite(maintenant)));

  const lu = useAbonne(utile);
  const abonne = lu === "chargement" || lu === null ? null : lu.abonne;

  if (!utile || maintenant == null) return false;
  return abonnementRequis({ nom, maintenant, paiementActif: PAIEMENT_ACTIF, abonne, apercu, journeesJouees: jouees });
}
