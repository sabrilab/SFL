"use client";

// Un concept dans la page de son lieu : la réponse scellée, comme pour un
// dimanche (reponse-scellee.tsx), les équipes d'un 11 contre 11 une fois
// publiées (terrain-onze.tsx), et ceux qui viennent, en cartes.

import { useState } from "react";
import { ReponseScellee } from "@/components/sfl/reponse-scellee";
import { JeVeuxJouer } from "@/components/sfl/compte/je-veux-jouer";
import { QuiVient } from "@/components/sfl/qui-vient";
import { ConsignesEquipe } from "@/components/sfl/concepts/consignes-equipe";
import { TerrainOnze } from "@/components/sfl/concepts/terrain-onze";
import { dureeDuConcept, equipesDe, quandDuConcept, titreDuConcept, venusDe, type ConceptLu, type ReponseConcept } from "@/lib/sfl/concepts";

export function FicheConcept({
  c,
  moi,
  mine,
  horsSfl,
  onRepondre,
}: {
  c: ConceptLu;
  /** Mon nom de saison. */
  moi: string;
  mine: ReponseConcept | null;
  /** Joueur Bola ou supporter : il demande à jouer au lieu de répondre. */
  horsSfl: boolean;
  onRepondre: (r: ReponseConcept) => Promise<"ok" | "figee" | "erreur">;
}) {
  const venus = venusDe(c);
  // L'admin a effacé ma réponse : la piste revient, sans rouvrir la page.
  const [avant, setAvant] = useState(mine);
  const [tour, setTour] = useState(0);
  if (avant !== mine) {
    setAvant(mine);
    if (!mine) setTour(tour + 1);
  }
  const equipes = equipesDe(c);
  const duree = dureeDuConcept(c);
  const inconnu = [!c.heure && "heure", !c.lieu && "lieu"].filter(Boolean).join(" et ");
  return (
    <section className="glass rounded-3xl p-5">
      <p className="mono-label text-primary">{titreDuConcept(c) === c.nom ? "Sunday Five League" : c.nom}</p>
      <h2 className="mt-1 text-xl font-bold tracking-tight">{quandDuConcept(c)}</h2>
      {duree && <p className="mt-1 text-corps text-encre-3">{[duree.temps, duree.pause, duree.fin && `fin vers ${duree.fin}`].filter(Boolean).join(" · ")}</p>}
      {c.lieu && <p className="mt-1 text-corps text-encre-3">{c.lieu}</p>}
      {inconnu && <p className="mt-1 text-corps text-encre-3 first-letter:uppercase">{inconnu} à venir</p>}
      {!c.ouvert || !c.reponses ? null : horsSfl ? (
        <JeVeuxJouer className="bouton-encre mt-4 flex h-12 w-full items-center justify-center gap-2 text-[15px] font-semibold" />
      ) : (
        <ReponseScellee key={tour} className="mt-4" mine={mine} onRepondre={onRepondre} />
      )}
      {/* Le 11 contre 11 : le grand terrain, dès que l'admin a publié les équipes. */}
      {c.face === "11c11" && equipes && (
        <div className="mt-5">
          <TerrainOnze places={equipes} moi={moi} />
          <ConsignesEquipe places={equipes} moi={moi} className="mt-6" />
        </div>
      )}
      {((c.ouvert && c.reponses) || venus.length > 0) && (
        <div className="mt-4 flex items-baseline justify-between">
          <span className="mono-label text-encre-3">Participants</span>
          <span className="text-corps font-bold tabular-nums">{venus.length}</span>
        </div>
      )}
      {venus.length > 0 && <QuiVient className="mt-3" noms={venus} />}
    </section>
  );
}
