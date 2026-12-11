"use client";

// La feuille en direct d'un match, sous son terrain (la page du lieu, Map) :
//   · personne ne la tient encore, et c'est MON match, aujourd'hui, d'une
//     journée publiée : « Prendre la feuille » — le premier qui touche la
//     tient (la base départage deux téléphones) ;
//   · quelqu'un la tient : le score et la minute en direct, « Feuille ·
//     Ilyes », et la feuille s'ouvre en lecture pour toute la ligue ; la
//     mienne s'ouvre pour compter ;
//   · scellée : le score final, et la feuille en lecture ; pour un titulaire
//     du match, « Voter » tant que le vote du jour est ouvert (jusqu'à la fin
//     du vote, revelation.ts : il s'ouvre dès que la feuille du match est
//     remplie, votes.ts, voteSousLeMatch). Venu seulement en extra time le
//     compléter, ou en plus de son match, on n'y vote pas : pas de « Voter ».
// Rien pour un match qui n'a pas de feuille et que je ne joue pas.
// Une journée en suspens (12/11/2026, saisie/suspens.ts) gèle la feuille :
// pour un joueur du match, « ‖ En suspens » à la place de « Prendre la
// feuille » ; une feuille déjà là se lit (son score, sans vote), marquée de
// même.

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useSeason } from "@/components/sfl/season-provider";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { useFeuillesDirect, type FeuillesDirect } from "@/hooks/use-feuilles-direct";
import { droitDePrendre, etatDeLaFeuille, joueursDuMatch, MOTS_DU_REFUS, peutPrendre, scoreDeLaFeuille, type Equipes } from "@/lib/sfl/feuille-direct";
import { voteOuvertA } from "@/lib/sfl/revelation";
import { maintenant as heureDeLaLigue } from "@/lib/sfl/horloge";
import { journeeAvecVote, voteSousLeMatch } from "@/lib/sfl/votes";
import { haptique } from "@/lib/sfl/haptique";
import { SIGNE_SUSPENS } from "@/lib/sfl/saisie/suspens";
import { cn } from "@/lib/utils";
import { isAdmin } from "@/lib/sfl/admin";
import { FeuilleDuMatch, PastilleDirect, TableauDAffichage } from "./feuille-du-match";

export function DirectDuMatch({
  j,
  equipes,
  label,
  direct: deLaPage,
}: {
  j: number;
  equipes: Equipes;
  label: string;
  /** Les feuilles de la journée, quand la page les suit déjà (un seul abonnement). */
  direct?: FeuillesDirect;
}) {
  const { saisonLue, journeesDirect: journees } = useSeason();
  const { me } = useMyPlayer();
  const lues = useFeuillesDirect(deLaPage ? null : j);
  const direct = deLaPage ?? lues;
  const [ouverte, setOuverte] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const feuille = direct.feuilleDe(equipes);
  const etat = etatDeLaFeuille(feuille, direct.monId);
  const droit = droitDePrendre(saisonLue, j, equipes, me, heureDeLaLigue());
  // Libre et à moi de la prendre (une feuille rouverte puis libérée aussi) ;
  // une feuille libérée se suit encore en lecture par toute la ligue.
  // 29/11/2026 (J8, Bola) : seuls les admins prennent une feuille ; un joueur
  // la suit en lecture (public.prendre_feuille refuse aussi, « reserve-admin »).
  const prenable = isAdmin(me) && peutPrendre(feuille, droit);

  if (!direct.pret) return null;

  const sheet = <FeuilleDuMatch open={ouverte} onOpenChange={setOuverte} saison={saisonLue} j={j} equipes={equipes} label={label} direct={direct} />;

  if (prenable) {
    return (
      <>
        <button
          type="button"
          disabled={envoi}
          onClick={async () => {
            setEnvoi(true);
            const r = await direct.prendre(equipes);
            setEnvoi(false);
            if (r.ok) {
              haptique.sceau();
              setOuverte(true);
              return;
            }
            haptique.refus();
            toast(r.refus === "tenue" && r.feuille?.preneur_nom ? `Feuille · ${r.feuille.preneur_nom}` : MOTS_DU_REFUS[r.refus]);
          }}
          className="bouton-principal h-14 w-full text-lecture font-semibold disabled:opacity-60"
        >
          Prendre la feuille
        </button>
        {sheet}
      </>
    );
  }

  const gelee = droit === "suspens";
  if (!feuille) {
    if (!gelee) return null;
    const { noirs: n, blancs: b } = joueursDuMatch(saisonLue, j, equipes);
    if (![...n, ...b].includes(me)) return null;
    return (
      <span className="mono-label flex h-14 w-full items-center justify-center gap-2 rounded-full bg-foreground text-background">
        <span aria-hidden>{SIGNE_SUSPENS}</span>
        {MOTS_DU_REFUS.suspens}
      </span>
    );
  }
  const score = scoreDeLaFeuille(saisonLue, j, equipes, feuille.compteurs);
  // Le vote du soir, pour qui a ses voix à donner dans ce match (ni l'extra time, ni un autre match).
  const jn = journees.find((x) => x.j === j);
  const voter = etat === "scellee" && !!jn && journeeAvecVote(jn) && voteOuvertA(saisonLue, j, heureDeLaLigue()) && voteSousLeMatch(saisonLue, jn, me, equipes);
  return (
    <>
      <div className="glass flex flex-col gap-3 rounded-[22px] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <PastilleDirect feuille={feuille} />
          <span className="mono-label text-encre-3">
            {gelee && <span className="text-encre-2">{SIGNE_SUSPENS} {MOTS_DU_REFUS.suspens} · </span>}
            {label}
          </span>
        </div>
        <TableauDAffichage score={score} grand={false} />
        <div className="flex items-center justify-between gap-2">
          <span className="mono-label min-w-0 truncate text-encre-3">Feuille · {feuille.preneur_nom ?? "libre"}</span>
          <span className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                haptique.choix();
                setOuverte(true);
              }}
              className={cn("h-10 shrink-0 px-4 text-ligne font-semibold", etat === "mienne" ? "bouton-principal" : "bouton-secondaire")}
            >
              {etat === "mienne" ? "Ma feuille" : etat === "scellee" ? "Voir" : "Suivre"}
            </button>
            {voter && (
              <Link href="/ligue" onClick={() => haptique.choix()} className="bouton-principal flex h-10 shrink-0 items-center px-4 text-ligne font-semibold">
                Voter
              </Link>
            )}
          </span>
        </div>
      </div>
      {sheet}
    </>
  );
}
