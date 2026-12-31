"use client";

// Les consignes de mon équipe, sous le grand terrain du 11 contre 11
// (fiche-concept.tsx), une fois les équipes publiées : les miennes d'abord.
// Celles d'en face ne se montrent pas.

import { CarteDe } from "@/components/sfl/mini-carte";
import { Nom } from "@/components/sfl/nom";
import { consignesDe } from "@/lib/sfl/consignes";
import { campDe, placeDe, type Places } from "@/lib/sfl/onze";
import { cn } from "@/lib/utils";

export function ConsignesEquipe({ places, moi, className }: { places: Places; moi: string; className?: string }) {
  const camp = campDe(placeDe(places, moi) ?? "");
  const liste = camp ? consignesDe(places, camp).sort((a, b) => Number(b.nom === moi) - Number(a.nom === moi)) : [];
  if (!liste.length) return null;
  return (
    <div className={className}>
      <span className="mono-label text-encre-3">Consignes des {camp}</span>
      <ul className="mt-3 flex flex-col gap-1.5">
        {liste.map(({ cle, nom, mots }) => (
          <li key={cle} className={cn("flex items-center gap-3 rounded-[18px] p-2 pr-3.5", nom === moi ? "bg-foreground text-background" : "bg-secondary")}>
            <CarteDe name={nom} size={40 / 254} inerte className="rounded-[10px] bg-card" />
            <span className="min-w-0">
              <span className="block truncate text-ligne font-semibold">{nom === moi ? "Toi" : <Nom n={nom} />}</span>
              <span className="block text-corps opacity-70">{mots.join(" · ")}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
