"use client";

// Le joueur choisi pendant qu'on compose le 11 contre 11 (composer-onze.tsx) :
// sa carte, ses six stats, le brassard et la sortie. Au téléphone, une ligne
// au-dessus de la réserve ; sur ordinateur, entre les deux terrains, où, sans
// personne de choisi, les deux équipes se comparent ligne à ligne.

import { X } from "lucide-react";
import { CarteDe } from "@/components/sfl/mini-carte";
import { useSeason } from "@/components/sfl/season-provider";
import { STAT_KEYS } from "@/lib/sfl/engine";
import type { Ligne } from "@/lib/sfl/formations";
import { ABREGES_GARDIEN, estGardien } from "@/lib/sfl/gardien";
import { CAMPS, forceDe, type Places } from "@/lib/sfl/onze";
import { cn } from "@/lib/utils";

export interface GestesDuChoisi {
  capitaine: boolean;
  /** Absent : il n'est pas dans une équipe. */
  onCapitaine?: () => void;
  /** Absent : il n'a pas de place. */
  onSortir?: () => void;
}

function useStats(nom: string) {
  const player = useSeason().allPlayers.find((p) => p.name === nom);
  return player ? STAT_KEYS.map((k) => ({ nom: estGardien(player.poste) ? ABREGES_GARDIEN[k] : k, valeur: player.stats[k] })) : [];
}

function Boutons({ nom, capitaine, onCapitaine, onSortir }: { nom: string } & GestesDuChoisi) {
  return (
    <span className="flex shrink-0 gap-1.5">
      {onCapitaine && (
        <button
          type="button"
          aria-pressed={capitaine}
          aria-label={`${nom} capitaine`}
          onClick={onCapitaine}
          className={cn("grid size-9 place-items-center rounded-full text-lecture font-extrabold", capitaine ? "bg-foreground text-background" : "border-[1.5px] border-foreground/30")}
        >
          C
        </button>
      )}
      {onSortir && (
        <button type="button" aria-label={`Retirer ${nom}`} onClick={onSortir} className="grid size-9 place-items-center rounded-full border-[1.5px] border-foreground/30">
          <X className="size-4" strokeWidth={2.25} />
        </button>
      )}
    </span>
  );
}

/** Au téléphone : une ligne, à la place des filtres de la réserve. */
export function LigneDuChoisi({ nom, ...gestes }: { nom: string } & GestesDuChoisi) {
  const stats = useStats(nom);
  return (
    <div className="flex h-9 items-center gap-2.5">
      <span className="min-w-0 flex-1 truncate text-lecture font-bold">{nom.split(" ")[0]}</span>
      {stats.map((s) => (
        <span key={s.nom} className="grid shrink-0 justify-items-center gap-0.5 leading-none">
          <span className="mono-label text-[9px] leading-none text-encre-3">{s.nom}</span>
          <span className="text-corps leading-none font-bold tabular-nums">{s.valeur}</span>
        </span>
      ))}
      <Boutons nom={nom} {...gestes} />
    </div>
  );
}

/** Sur ordinateur : la carte, et ses stats à côté. */
export function FicheDuChoisi({ nom, ...gestes }: { nom: string } & GestesDuChoisi) {
  const stats = useStats(nom);
  return (
    <div className="flex gap-3.5">
      <CarteDe name={nom} size={101 / 254} inerte />
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <dl className="grid gap-[5px]">
          {stats.map((s) => (
            <div key={s.nom} className="flex items-baseline justify-between gap-2">
              <dt className="mono-label text-encre-3">{s.nom}</dt>
              <dd className="text-ligne leading-none font-bold tabular-nums">{s.valeur}</dd>
            </div>
          ))}
        </dl>
        <Boutons nom={nom} {...gestes} />
      </div>
    </div>
  );
}

/** Les deux équipes, ligne à ligne ; la plus forte à l'encre. */
export function DeuxEquipes({ places, note }: { places: Places; note: (nom: string) => number | undefined }) {
  const [noirs, blancs] = CAMPS.map((camp) => forceDe(places, camp, note));
  const chiffre = (moi: number | null, lui: number | null, grand: boolean) => (
    <span className={cn("tabular-nums", grand ? "font-display text-[44px] leading-none" : "text-titre-m font-bold", (moi ?? 0) < (lui ?? 0) && "text-encre-3")}>{moi ?? "–"}</span>
  );
  return (
    <div className="flex flex-col gap-2.5">
      {(["note", "ATT", "MIL", "DÉF"] as ("note" | Ligne)[]).map((l) => (
        <div key={l} className="grid grid-cols-[1fr_auto_1fr] items-center">
          {chiffre(noirs[l], blancs[l], l === "note")}
          <span className="mono-label text-encre-3">{l === "note" ? "Note" : l}</span>
          <span className="text-right">{chiffre(blancs[l], noirs[l], l === "note")}</span>
        </div>
      ))}
    </div>
  );
}
