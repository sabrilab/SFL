"use client";

// « présenté par » et le logo du partenaire de la ligue (lib/sfl/sponsor.ts).
// Ne rend rien tant qu'aucun sponsor n'est à montrer sur ce téléphone : sans
// la clé d'aperçu, l'app reste exactement la même. Logo noir en mode clair,
// blanc en mode sombre ; jamais en couleur (l'app reste en noir et blanc).

import { useSyncExternalStore } from "react";
import { logoSponsor, sponsorAffiche, SPONSORS } from "@/lib/sfl/sponsor";
import { cn } from "@/lib/utils";

const rien = () => () => {};

export function PresentePar({ className, hauteur = 16, sombre = false, feminin = false }: { className?: string; hauteur?: number; sombre?: boolean; /** « présentée par » (une journée). */ feminin?: boolean }) {
  // L'identifiant (une chaîne, stable) côté client ; rien au rendu serveur.
  const id = useSyncExternalStore(rien, () => sponsorAffiche()?.id ?? "", () => "");
  const s = SPONSORS[id];
  if (!s) return null;
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className={cn("mono-label text-micro", sombre ? "text-white/50" : "text-encre-3")}>{feminin ? "présentée par" : "présenté par"}</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoSponsor(s, "noir")} alt={s.nom} style={{ height: hauteur }} className={cn("w-auto", sombre ? "hidden" : "dark:hidden")} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoSponsor(s, "blanc")} alt="" aria-hidden style={{ height: hauteur }} className={cn("w-auto", sombre ? "block" : "hidden dark:block")} />
    </span>
  );
}
