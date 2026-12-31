"use client";

// Les liens d'une équipe du 11 contre 11 (lib/sfl/liens.ts), joueur par
// joueur, du plus fort au plus faible : la note, et d'où elle vient. Sur le
// terrain (terrain-equipe.tsx), les mêmes, en traits rouges, orange ou verts.

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CarteDe } from "@/components/sfl/mini-carte";
import { noteDeLien, tonDe, type Lien, type Trait } from "@/lib/sfl/liens";
import type { Camp } from "@/lib/sfl/maillots";
import "./terrain-equipe.css";

const s = (n: number) => (n > 1 ? "s" : "");

/** « 3 matchs ensemble, 2 contre », puis ce que chacun y a fait, dans l'ordre des noms : « 28 et 19 buts et passes D ». */
function direLien({ ensemble, contre, buts }: Lien) {
  const matchs = ensemble ? `${ensemble} match${s(ensemble)} ensemble${contre ? `, ${contre} contre` : ""}` : contre ? `${contre} match${s(contre)} l'un contre l'autre` : "Aucun match noté ensemble";
  return buts[0] + buts[1] ? [matchs, `${buts[0]} et ${buts[1]} buts et passes D`] : [matchs];
}

export function LiensOnze({ open, onOpenChange, camp, traits }: { open: boolean; onOpenChange: (o: boolean) => void; camp: Camp; traits: Trait[] }) {
  const note = noteDeLien(traits);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} titre="Liens">
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-[560px] rounded-t-[28px] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
        <SheetHeader className="flex-row items-center gap-3 px-5 pt-5 pb-0">
          <SheetTitle className="text-titre-g font-bold tracking-tight">Liens des {camp}</SheetTitle>
          {note !== null && (
            <span className="lien-note lien-note--grande" data-ton={tonDe(note)}>
              {note}
            </span>
          )}
        </SheetHeader>
        <ul className="flex flex-col gap-2 overflow-y-auto px-5 pt-3 pb-2">
          {[...traits]
            .sort((a, b) => b.lien.note - a.lien.note || b.lien.contre - a.lien.contre)
            .map(({ a, b, noms, lien }) => (
              <li key={a + b} className="flex items-center gap-3 rounded-[18px] bg-secondary p-2 pr-3">
                <span className="flex shrink-0 gap-1">
                  {noms.map((nom) => (
                    <CarteDe key={nom} name={nom} size={42 / 254} inerte className="rounded-[10px] bg-card" />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-ligne leading-snug font-semibold">{noms.join(" et ")}</span>
                  {direLien(lien).map((ligne) => (
                    <span key={ligne} className="block text-corps leading-snug text-encre-3">
                      {ligne}
                    </span>
                  ))}
                </span>
                <span className="lien-note" data-ton={tonDe(lien.note)}>
                  {lien.note}
                </span>
              </li>
            ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
