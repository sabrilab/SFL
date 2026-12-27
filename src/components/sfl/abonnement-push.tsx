"use client";

// À chaque ouverture, le téléphone redonne son abonnement aux notifications
// au compte connecté (rafraichirAbonnement). C'était dans l'invitation de
// l'ouverture (invitation-carte.tsx), qui ne se monte pas la veille et le jour
// du match d'un inscrit : un joueur qui changeait de compte le samedi soir ne
// recevait pas les notifications de son dimanche (27/12/2026).

import { useEffect } from "react";
import { useSession } from "@/hooks/use-session";
import { rafraichirAbonnement } from "@/lib/sfl/notifications";

export function AbonnementPush() {
  const nom = useSession()?.name;
  useEffect(() => {
    if (nom) void rafraichirAbonnement().catch(() => {});
  }, [nom]);
  return null;
}
