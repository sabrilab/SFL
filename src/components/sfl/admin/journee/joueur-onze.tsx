"use client";

// Le joueur choisi pendant qu'on compose le 11 contre 11 (composer-onze.tsx) :
// sa carte, ses six stats, le brassard, ses consignes (consignes-onze.tsx) et la
// sortie. Au téléphone, au-dessus de la réserve ; sur ordinateur, entre les deux terrains, où, sans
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
  /** Combien il a de consignes. */
  consignes: number;
  /** Absent : il n'a pas de numéro. */
  onConsignes?: () => void;
  /** Coach ou arbitre sans sa carte (lib/sfl/cartes-role.ts) : la lui donner. */
  carte?: { mot: string; donner: () => void };
  /** Absent : il n'a pas de place. */
  onSortir?: () => void;
}

function useStats(nom: string) {
  const player = useSeason().allPlayers.find((p) => p.name === nom);
  return player ? STAT_KEYS.map((k) => ({ nom: estGardien(player.poste) ? ABREGES_GARDIEN[k] : k, valeur: player.stats[k] })) : [];
}

const PILULE = "h-9 flex-auto rounded-full px-2.5 text-corps font-semibold whitespace-nowrap max-lg:flex-1";

function Boutons({ nom, capitaine, onCapitaine, consignes, onConsignes, carte, onSortir }: { nom: string } & GestesDuChoisi) {
  if (!onSortir) return null;
  return (
    <div className="flex gap-1.5">
      {onCapitaine && (
        <button type="button" aria-pressed={capitaine} onClick={onCapitaine} className={cn(PILULE, capitaine ? "bg-foreground text-background" : "bg-secondary")}>
          Capitaine
        </button>
      )}
      {onConsignes && (
        <button type="button" onClick={onConsignes} className={cn(PILULE, "bg-secondary")}>
          Consignes{consignes > 0 && <span className="ml-1 tabular-nums opacity-60">{consignes}</span>}
        </button>
      )}
      {carte && (
        <button type="button" onClick={carte.donner} className={cn(PILULE, "bg-foreground text-background")}>
          {carte.mot}
        </button>
      )}
      <button type="button" aria-label={`Retirer ${nom}`} onClick={onSortir} className="ml-auto grid size-9 shrink-0 place-items-center rounded-full bg-secondary">
        <X className="size-4" strokeWidth={2.25} />
      </button>
    </div>
  );
}

/** Au téléphone : ses stats et ses boutons, à la place des filtres de la réserve. */
export function LigneDuChoisi({ nom, ...gestes }: { nom: string } & GestesDuChoisi) {
  const stats = useStats(nom);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-7 items-center gap-3 px-1">
        <span className="min-w-0 flex-1 truncate text-lecture font-bold">{nom.split(" ")[0]}</span>
        {stats.map((s) => (
          <span key={s.nom} className="grid shrink-0 justify-items-center gap-0.5 leading-none">
            <span className="mono-label text-[9px] leading-none text-encre-3">{s.nom}</span>
            <span className="text-corps leading-none font-bold tabular-nums">{s.valeur}</span>
          </span>
        ))}
      </div>
      <Boutons nom={nom} {...gestes} />
    </div>
  );
}

/** Sur ordinateur : la carte, ses stats à côté, ses boutons dessous. */
export function FicheDuChoisi({ nom, ...gestes }: { nom: string } & GestesDuChoisi) {
  const stats = useStats(nom);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3.5">
        <CarteDe name={nom} size={101 / 254} inerte />
        <dl className="flex min-w-0 flex-1 flex-col justify-between">
          {stats.map((s) => (
            <div key={s.nom} className="flex items-baseline justify-between gap-2">
              <dt className="mono-label text-encre-3">{s.nom}</dt>
              <dd className="text-ligne leading-none font-bold tabular-nums">{s.valeur}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Boutons nom={nom} {...gestes} />
    </div>
  );
}

/** Les deux équipes, ligne à ligne ; la plus forte à l'encre. Leur note générale est à côté de leur nom. */
export function DeuxEquipes({ places, note }: { places: Places; note: (nom: string) => number | undefined }) {
  const [noirs, blancs] = CAMPS.map((camp) => forceDe(places, camp, note));
  const chiffre = (moi: number | null, lui: number | null) => <span className={cn("text-titre-m font-bold tabular-nums", (moi ?? 0) < (lui ?? 0) && "text-encre-3")}>{moi ?? "–"}</span>;
  return (
    <div className="flex flex-col gap-2.5">
      {(["ATT", "MIL", "DÉF"] as Ligne[]).map((l) => (
        <div key={l} className="grid grid-cols-[1fr_auto_1fr] items-center">
          {chiffre(noirs[l], blancs[l])}
          <span className="mono-label text-encre-3">{l}</span>
          <span className="text-right">{chiffre(blancs[l], noirs[l])}</span>
        </div>
      ))}
    </div>
  );
}
