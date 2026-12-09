"use client";

// Les mails collectés d'Analytics, à copier d'un geste (refonte du
// 24/11/2026). Depuis le 09/12, la tête d'Analytics est le tableau
// (./tableau.tsx) ; les mails s'ouvrent par la ligne « Mails » du reste.
// Les calculs sont dans lib/sfl/analytics-tete.ts.

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Feuille } from "@/components/sfl/admin/journee/ui";
import { Nom } from "@/components/sfl/nom";
import { SURFACE, Tete } from "@/components/sfl/admin/ui-admin";
import type { TeteAnalytics } from "@/lib/sfl/analytics-tete";
import { haptique } from "@/lib/sfl/haptique";
import { cn } from "@/lib/utils";

export type Fenetre = 7 | 30;

/** Les mails collectés, à copier d'un geste pour écrire à la ligue. */
export function FeuilleMails({ open, onOpenChange, mails }: { open: boolean; onOpenChange: (o: boolean) => void; mails: TeteAnalytics["mails"] }) {
  const [copie, setCopie] = useState(false);
  function copier() {
    void navigator.clipboard?.writeText(mails.map((m) => m.email).join(", ")).then(
      () => {
        haptique.sceau();
        setCopie(true);
        setTimeout(() => setCopie(false), 2000);
      },
      () => {}
    );
  }
  return (
    <Feuille
      open={open}
      onOpenChange={onOpenChange}
      titre={`${mails.length} mails`}
      haute
      bas={
        <button type="button" onClick={copier} disabled={!mails.length} className="bouton-principal flex h-12 items-center justify-center gap-2 text-lecture font-semibold disabled:opacity-40">
          {copie ? <Check className="size-4" strokeWidth={2} /> : <Copy className="size-4" strokeWidth={2} />}
          {copie ? "Copiés" : `Copier les ${mails.length}`}
        </button>
      }
    >
      <div className={cn(SURFACE, "liste-admin overflow-hidden")}>
        {mails.map((m) => (
          <div key={m.name} className="ligne-admin flex items-center gap-3 pl-4">
            <Tete nom={m.name} cote={32} />
            <div className="ligne-admin__corps flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2 pr-4">
              <span className="truncate text-ligne font-medium">
                <Nom n={m.name} />
              </span>
              <span className="truncate text-corps text-encre-3">{m.email}</span>
            </div>
          </div>
        ))}
      </div>
    </Feuille>
  );
}
