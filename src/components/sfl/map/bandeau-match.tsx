"use client";

// Le bandeau de mon match, épinglé en haut de la Map (Bola, 17/12/2026 : la
// piste A + B de l'artifact « Ouvrir l'app sur ton match », sur le retour d'un
// joueur : « Pourquoi moi, qui ai déjà mis “Je viens”, je dois recliquer
// dessus ? »). Il prend la place du lettrage de la commune dès que j'ai un
// dimanche à venir, et suit la semaine (lib/sfl/moment-du-match.ts) :
//   · ce que c'est, en titre : « Il manque 1 », « Tu joues demain »,
//     « Tu es chez les Noirs », « Tu joues à 10 h », « C'est parti », « Joué » ;
//   · pourquoi c'est bien pour moi, en une ligne : l'heure, le lieu, contre
//     qui, combien viennent, le temps à pied ;
//   · mes coéquipiers (ou ceux qui viennent) en petites cartes, et le geste
//     du moment : « Je viens » (en braise, réservée au « Il manque »),
//     « Y aller », « Ton équipe », « La feuille », « Le récap ».
// Toucher le bandeau ouvre la page du match, dont le haut dit la même chose
// en grand (TonDimanche, plus bas). Rien d'autre ne guide : la ligne est une
// information, pas une explication.

import Link from "next/link";
import { Navigation } from "lucide-react";
import { Visages } from "@/components/sfl/suivre";
import { cn } from "@/lib/utils";
import { heureLisible, nomDEquipe, quandDuMatch, type MomentDuMatch } from "@/lib/sfl/moment-du-match";

export interface InfosDuMatch {
  moment: MomentDuMatch;
  j: number | null;
  /** « Dimanche ». */
  jour: string;
  /** Jours jusqu'au match. */
  dans: number;
  /** Mon coup d'envoi, « 10h00 ». */
  heure: string;
  lieu: string | null;
  venus: number;
  /** Mon équipe et l'autre, quand elles sont visibles. */
  equipe: { nom: string; joueurs: string[] } | null;
  adversaire: { nom: string; joueurs: string[] } | null;
  /** Ceux qui viennent, pour les visages avant les équipes. */
  presents: string[];
  /** Minutes à pied, ou en voiture, quand on sait où je suis. */
  trajet: string | null;
  itineraire: string | null;
}

/** Le titre et la ligne d'un moment : les mêmes sur la Map et dans la page du match. */
export function textesDuMoment(i: InfosDuMatch): { titre: string; ligne: string } {
  const h = heureLisible(i.heure);
  const quand = quandDuMatch(i.dans, i.jour);
  const ou = i.lieu;
  const chez = i.equipe ? `chez les ${nomDEquipe(i.equipe.nom)}` : null;
  const contre = i.adversaire ? `contre les ${nomDEquipe(i.adversaire.nom)}` : null;
  const venus = i.venus > 0 ? `${i.venus} vien${i.venus > 1 ? "nent" : "t"}` : null;
  const ligne = (...x: (string | null)[]) => x.filter(Boolean).join(" · ");
  switch (i.moment.genre) {
    case "manque":
      return {
        titre: i.moment.manque > 0 ? `Il manque ${i.moment.manque}` : `${cap(quand)} ${h}`,
        ligne: ligne(i.moment.manque > 0 ? `${cap(quand)} ${h}` : null, ou, venus),
      };
    case "inscrit":
      return { titre: `Tu joues ${quand}`, ligne: ligne(h, ou, venus) };
    case "equipe":
      return chez
        ? { titre: `Tu es ${chez}`, ligne: ligne(contre ? cap(contre) : null, `${quand} ${h}`, ou) }
        : { titre: `Tu joues ${quand}`, ligne: ligne(h, ou) };
    case "jour":
      return { titre: `Tu joues à ${h}`, ligne: ligne(ou, chez, i.trajet) };
    case "pendant":
      return { titre: "C'est parti", ligne: ligne(chez && contre ? `${cap(chez)}, ${contre}` : null, ou) };
    case "apres":
      return { titre: "Joué", ligne: ligne(i.j != null ? `J${i.j}` : null, ou) };
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Les visages à montrer : mon équipe dès qu'elle est connue, sinon ceux qui viennent. */
function visagesDe(i: InfosDuMatch): string[] {
  return (i.equipe?.joueurs ?? i.presents).slice(0, 5);
}

export function BandeauMatch({
  infos,
  onOuvrir,
  onJeViens,
  recap,
  or = false,
  className,
  style,
}: {
  infos: InfosDuMatch;
  /** La finale (fiche-or.css) : « Je viens » en or, les autres boutons d'un or sourd. */
  or?: boolean;
  /** Ouvre la page du match. */
  onOuvrir: () => void;
  onJeViens: () => void;
  recap: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { titre, ligne } = textesDuMoment(infos);
  const g = infos.moment.genre;
  // La finale : les gestes d'un or sourd, hors des boutons de l'app que les styles repeignent (fiche-or.css).
  const encre = or ? "bandeau-or-sourd rounded-full active:scale-[0.97]" : "bouton-encre";
  const visages = visagesDe(infos);
  const braise = infos.moment.genre === "manque" && infos.moment.manque > 0;
  const bouton = "flex h-[34px] shrink-0 items-center gap-[5px] px-3.5 text-[13px] font-semibold";
  return (
    <div
      data-traverse
      className={cn("bandeau-match", or && "bandeau-match--or", "pointer-events-auto rounded-[22px] bg-[#F4F5F2] p-3 text-[#0A0B0D] shadow-[0_8px_22px_rgba(0,0,0,0.24)]", className)}
      style={style}
    >
      <button type="button" onClick={onOuvrir} className="block w-full text-left" aria-label={`${titre}. ${ligne}. Ouvrir le match`}>
        <p className="truncate font-[family-name:var(--font-archivo)] text-[21px] leading-[1.05] font-black tracking-[-0.4px] uppercase">{titre}</p>
        {ligne && <p className="mt-1 line-clamp-2 text-[12.5px] leading-[1.3] text-[#3d4046]">{ligne}</p>}
      </button>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <button type="button" onClick={onOuvrir} aria-label="Ouvrir le match" className="min-w-0 overflow-hidden">
          {visages.length > 0 && <Visages noms={visages} clair />}
        </button>
        <div className="flex shrink-0 items-center gap-1.5">
          {g === "manque" ? (
            <button
              type="button"
              onClick={onJeViens}
              // La braise, réservée au « Il manque N » (la règle de la DA) : un bouton à part, que les styles de l'app ne repeignent pas.
              className={cn(braise && "bandeau-je-viens", braise ? "rounded-full bg-[#FF8A4C] text-[#0A0B0D] shadow-[0_3px_8px_rgba(255,138,76,0.45)] active:scale-[0.97]" : encre, bouton)}
            >
              Je viens
            </button>
          ) : g === "jour" && infos.itineraire ? (
            <>
              {infos.equipe && (
                <button type="button" onClick={onOuvrir} className={cn(encre, bouton)}>
                  Ton équipe
                </button>
              )}
              <a href={infos.itineraire} target="_blank" rel="noopener noreferrer" className={cn(encre, bouton)}>
                <Navigation className="size-[11px]" strokeWidth={2.6} /> Y aller
              </a>
            </>
          ) : g === "apres" ? (
            <Link href={recap} className={cn(encre, bouton)}>
              Le récap
            </Link>
          ) : (
            <button type="button" onClick={onOuvrir} className={cn(encre, bouton)}>
              {g === "pendant" ? "La feuille" : g === "equipe" && infos.equipe ? "Ton équipe" : "Le match"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Le haut de la page du match, pour le joueur du dimanche : ce qu'il vient
 * chercher, dans le premier écran (le joueur du jury : « le bouton du moment
 * et les cinq visages de mon équipe, pour tout voir d'une main en marchant »).
 * Le titre et la ligne du bandeau, en grand, puis mon équipe contre l'autre,
 * ou ceux qui viennent. Le geste du moment reste en bas, sous le pouce.
 */
export function TonDimanche({ infos, className, sansEquipes }: { infos: InfosDuMatch; className?: string; /** Les affiches des matchs suivent (matchs/affiches.tsx) : les équipes y sont en grand. */ sansEquipes?: boolean }) {
  const { titre, ligne } = textesDuMoment(infos);
  const eq = infos.equipe;
  const adv = infos.adversaire;
  return (
    <section className={cn("rounded-[24px] bg-foreground p-4 text-background", className)} aria-label="Ton dimanche">
      {infos.j != null && <p className="mono-label opacity-70">J{infos.j} · Sunday Five League</p>}
      <h2 className="mt-1 font-[family-name:var(--font-archivo)] text-[30px] leading-[1.02] font-black tracking-[-0.6px] uppercase">{titre}</h2>
      {ligne && <p className="mt-1.5 text-[14px] leading-[1.35] opacity-80">{ligne}</p>}
      {sansEquipes ? null : eq ? (
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
          <Equipe nom={`${nomDEquipe(eq.nom)} · toi`} joueurs={eq.joueurs} />
          <span className="mt-6 font-[family-name:var(--font-archivo)] text-[13px] font-black opacity-70">VS</span>
          {adv ? <Equipe nom={nomDEquipe(adv.nom)} joueurs={adv.joueurs} /> : <span />}
        </div>
      ) : infos.presents.length > 0 ? (
        <div className="mt-4">
          <p className="mono-label opacity-70">{infos.venus} viennent</p>
          <div className="mt-2 overflow-hidden">
            <Visages noms={infos.presents.slice(0, 8)} />
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Equipe({ nom, joueurs }: { nom: string; joueurs: string[] }) {
  return (
    <div className="min-w-0">
      <p className="mono-label truncate opacity-70">{nom}</p>
      <div className="mt-2 overflow-hidden">
        <Visages noms={joueurs.slice(0, 6)} />
      </div>
      <p className="mt-1.5 line-clamp-2 text-[12px] leading-[1.3] opacity-75">{joueurs.join(", ")}</p>
    </div>
  );
}
