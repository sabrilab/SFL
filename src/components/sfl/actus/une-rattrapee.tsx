"use client";

// La journée rattrapée à la une des Actus (Bola, 22/12 : « une annonce dans l'onglet Actu […]
// la J5, elle a été rattrapée et les gens peuvent voir les stats »). En tête du fil, quelques
// jours après la reprise (journeeRattrapee, saisie/suspens.ts). Celui qui y était lit ce qu'elle
// lui donne ; les autres, le score des matchs joués. Toucher déplie la journée dans les Actus
// (Bola, 22/12 : « ça doit juste nous amener dans le résultat de la journée 5, comme on l'a déjà
// designé dans l'onglet Actu »), pas l'ancien récap (/ligue/journee).

import { useMemo, useState } from "react";
import { useSeason } from "@/components/sfl/season-provider";
import { gainDeJournee } from "@/lib/sfl/annonces-ligue";
import { journeeRattrapee } from "@/lib/sfl/saisie/suspens";

export function UneRattrapee({ moi, ouvrir }: { moi: string | null; ouvrir: (j: number) => void }) {
  const { saison, saisonTitree, journees } = useSeason();
  const [maintenant] = useState(() => new Date());
  const meta = useMemo(() => journeeRattrapee(saison, maintenant), [saison, maintenant]);
  if (!meta) return null;

  const gain = moi ? gainDeJournee(saisonTitree ?? saison, meta.j, moi) : null;
  const matchs = (journees.find((x) => x.j === meta.j)?.matches ?? []).filter((m) => m.teamA.score + m.teamB.score > 0);
  const chiffres = gain
    ? [
        { n: `+${gain.points}`, mot: gain.points > 1 ? "points" : "point" },
        ...(gain.buts ? [{ n: `${gain.buts}`, mot: gain.buts > 1 ? "buts" : "but" }] : []),
        ...(gain.passes ? [{ n: `${gain.passes}`, mot: gain.passes > 1 ? "passes" : "passe" }] : []),
      ]
    : [];

  return (
    <section aria-label={`La J${meta.j} est rattrapée`} className="px-5 md:col-span-full md:mx-auto md:w-full md:max-w-[420px] md:px-0">
      <button type="button" onClick={() => ouvrir(meta.j)} className="glass flex w-full flex-col gap-5 rounded-[26px] p-[18px] text-left active:scale-[0.99]">
        <span className="flex flex-col gap-1.5">
          <span className="mono-label text-encre-3">
            J{meta.j} · {meta.date}
          </span>
          <span className="text-titre font-bold tracking-tight">La J{meta.j} est rattrapée.</span>
        </span>
        {chiffres.length > 0 ? (
          <span className="flex gap-7">
            {chiffres.map((c) => (
              <span key={c.mot} className="flex flex-col gap-1">
                <span className="text-[40px] leading-none font-extrabold tracking-tight tabular-nums">{c.n}</span>
                <span className="mono-label text-encre-3">{c.mot}</span>
              </span>
            ))}
          </span>
        ) : (
          matchs.map((m) => (
            <span key={m.id} className="flex items-center justify-between gap-3">
              <span className="min-w-0 flex-1 truncate text-lecture font-semibold">{m.teamA.name}</span>
              <span className="text-[34px] leading-none font-extrabold tracking-tight tabular-nums">
                {m.teamA.score} – {m.teamB.score}
              </span>
              <span className="min-w-0 flex-1 truncate text-right text-lecture font-semibold">{m.teamB.name}</span>
            </span>
          ))
        )}
        <span className="rounded-full bg-foreground py-3.5 text-center text-lecture font-bold text-background">Voir les stats</span>
      </button>
    </section>
  );
}
