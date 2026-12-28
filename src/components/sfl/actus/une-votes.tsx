"use client";

// Les points des votes à la une des Actus (Bola, 27/12 : « les joueurs qui ont eu des points
// bonus comme ça, tu leur envoies le message […] tu leur expliques que c'est le nombre de votes
// non comptabilisés qu'ils ont reçus toute la saison, divisé par 2, arrondi au point supérieur »,
// « tu peux très bien citer des exemples »). Seulement à qui en a, cinq jours à partir du
// dévoilement de la J12 (votesALaUne, annonces-ligue.ts) ; la notification dit la même chose.

import { useMemo, useState } from "react";
import { useSeason } from "@/components/sfl/season-provider";
import { useVotes } from "@/hooks/use-votes";
import { exempleDeVotes, votesALaUne } from "@/lib/sfl/annonces-ligue";
import { maintenant as heureDeLaLigue } from "@/lib/sfl/horloge";
import { pointsDesVotes, voixDeLaSaison } from "@/lib/sfl/votes";

const pluriel = (n: number, un: string, des: string) => `${n} ${n > 1 ? des : un}`;

export function UneVotes({ moi, voirClassement }: { moi: string | null; voirClassement: () => void }) {
  const { saison, journees } = useSeason();
  const votes = useVotes();
  const [maintenant] = useState(() => heureDeLaLigue());
  const voix = useMemo(() => (votesALaUne(saison, maintenant) ? voixDeLaSaison(saison, journees, votes, maintenant) : null), [saison, journees, votes, maintenant]);
  const n = (moi && voix?.get(moi)?.sansCarte) || 0;
  if (!voix || !n) return null;
  const points = pointsDesVotes(n);
  const x = exempleDeVotes(voix);

  return (
    <section aria-label="Tes points des votes" className="px-5 md:col-span-full md:mx-auto md:w-full md:max-w-[420px] md:px-0">
      <div className="glass flex w-full flex-col gap-5 rounded-[26px] p-[18px]">
        <div className="flex flex-col gap-1.5">
          <span className="mono-label text-encre-3">Votes de la saison</span>
          <h2 className="text-titre font-bold tracking-tight">Tes votes comptent aussi.</h2>
        </div>
        <div className="flex gap-7">
          <Chiffre n={`${n}`} apres="÷ 2" mot={n > 1 ? "votes sans la carte" : "vote sans la carte"} />
          <Chiffre n={`+${points}`} mot={points > 1 ? "points Pépite" : "point Pépite"} />
        </div>
        <p className="text-corps leading-snug text-encre-2">
          La règle récompense ceux qui ont reçu des votes sans avoir la carte. On prend tous ces votes de la saison, on divise par 2, on arrondit au-dessus.
        </p>
        {x && (
          <div className="flex items-baseline justify-between gap-4 border-t border-contraste/10 pt-3.5">
            <span className="min-w-0 text-corps leading-snug">
              <span className="font-semibold">{x.noms.join(", ")}</span>
              <span className="text-encre-3">
                {" "}
                · {pluriel(x.recues, "vote", "votes")}
                {x.noms.length > 1 ? " chacun" : ""}, tous gagnants
              </span>
            </span>
            <span className="shrink-0 text-lecture font-bold tabular-nums">0 point</span>
          </div>
        )}
        <button type="button" onClick={voirClassement} className="rounded-full bg-foreground py-3.5 text-center text-lecture font-bold text-background active:scale-[0.99]">
          Voir le classement
        </button>
      </div>
    </section>
  );
}

function Chiffre({ n, apres, mot }: { n: string; apres?: string; mot: string }) {
  return (
    <span className="flex flex-col gap-1">
      <span className="flex items-baseline gap-2.5">
        <span className="text-[40px] leading-none font-extrabold tracking-tight tabular-nums">{n}</span>
        {apres && <span className="text-titre-m leading-none font-semibold text-encre-3">{apres}</span>}
      </span>
      <span className="mono-label text-encre-3">{mot}</span>
    </span>
  );
}
