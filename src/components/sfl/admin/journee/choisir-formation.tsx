"use client";

// La formation d'une équipe du 11 contre 11 (composer-onze.tsx) : celles de
// lib/sfl/formations.ts, famille par famille, chacune dessinée.

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FAMILLES, placesDe, type Formation } from "@/lib/sfl/formations";
import { haptique } from "@/lib/sfl/haptique";
import type { Camp } from "@/lib/sfl/maillots";
import { cn } from "@/lib/utils";
import "./terrain-equipe.css";

export function ChoisirFormation({
  open,
  onOpenChange,
  camp,
  actuelle,
  onChoisir,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  camp: Camp;
  actuelle: Formation;
  onChoisir: (f: Formation) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} titre="Formation">
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-[560px] rounded-t-[28px] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
        <SheetHeader className="px-5 pt-5 pb-0">
          <SheetTitle className="text-titre-g font-bold tracking-tight">Formation des {camp}</SheetTitle>
        </SheetHeader>
        <div role="listbox" aria-label="Formation" className="overflow-y-auto px-5 pb-2">
          {FAMILLES.map(({ titre, formations }) => (
            <div key={titre} role="group" aria-label={titre} className="pt-4">
              <h3 aria-hidden className="mb-2.5 font-display text-titre-g leading-none">
                {titre}
              </h3>
              <div className="grid grid-cols-3 gap-x-3 gap-y-4">
                {formations.map(([f, nom]) => (
                  <button
                    key={f}
                    type="button"
                    role="option"
                    aria-selected={f === actuelle}
                    onClick={() => {
                      haptique.choix();
                      onChoisir(f);
                      onOpenChange(false);
                    }}
                    className="flex flex-col items-center gap-1.5 transition-transform active:scale-[0.97]"
                  >
                    <span className={cn("block w-full rounded-[18px] p-[3px]", f === actuelle && "shadow-[inset_0_0_0_3px_var(--foreground)]")}>
                      <svg aria-hidden viewBox="0 0 100 118" className="mini-terrain" data-camp={camp}>
                        <path d="M0 59H100M30 118V103H70V118M30 0V15H70V0M64 59A14 14 0 1 1 36 59A14 14 0 1 1 64 59" fill="none" stroke="currentColor" strokeWidth={1.4} opacity={0.4} />
                        {placesDe(f).map(({ numero, u, v }) => (
                          <circle key={numero} cx={8 + u * 84} cy={116 - v * 112} r={5.6} fill="currentColor" />
                        ))}
                </svg>
              </span>
              <span className={cn("text-center leading-tight", nom === f ? "font-display text-titre-m" : "text-corps font-semibold")}>{nom}</span>
            </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
