"use client";

// Les affiches des matchs à venir avant que les équipes soient publiées —
// page de travail, non reliée à la navigation (Bola, 22/12/2026, « f puis b »).
// Le parcours : la vignette sur la Map, on la touche, la journée s'ouvre, on
// touche un match, son duel s'ouvre (components/sfl/matchs/affiches.tsx).
// La Map est une capture et les équipes sont des exemples (les vraies ne se
// montrent pas avant leur publication) ; les joueurs et leurs notes sont ceux
// de la saison. En production, réservé aux admins (sinon une page vide).

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BoutonRetour } from "@/components/layout/bouton-retour";
import { SigleLigue } from "@/components/sfl/choix-ligue";
import { JourneeEnGrand, VignetteDuel } from "@/components/sfl/matchs/affiches";
import type { MatchAffiche } from "@/lib/sfl/affiches";
import { useSession } from "@/hooks/use-session";

const PRODUCTION = process.env.NEXT_PUBLIC_BOLA_ENV === "production";

const MATCHS: MatchAffiche[] = [
  {
    nom: "Le Bronze",
    heure: "12 h",
    blancs: ["Isma", "Adrien", "Joad", "Moh Pims", "Azzedine"],
    noirs: ["Yamin", "Yassir", "Amîn", "Moustapha", "Gyro"],
  },
  {
    nom: "La petite finale",
    heure: "13 h 20",
    blancs: ["Jouneid", "Miken", "Zakaria", "Ibrahim", "Ahmed"],
    noirs: ["Souley", "Gaïl", "Massi Sidali", "Ryad", "Ayman"],
  },
  {
    nom: "La finale",
    heure: "14 h 40",
    blancs: ["Zakary", "Sidali", "Abdel", "Yacine", "Selim laouadi"],
    noirs: ["Anas", "Kamil", "Ilyes", "Adel", "Youss"],
  },
];

function Atelier() {
  const router = useRouter();
  const page = useSearchParams().get("vue") === "page";
  return (
    // Plein écran par-dessus la barre d'onglets, comme la page du lieu.
    <div className="fixed inset-0 z-50 overflow-x-hidden overflow-y-auto bg-background">
      <div className="mx-auto w-full max-w-[430px]">
        {page ? (
          <div className="px-4 pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-10">
            <div className="relative flex flex-col items-center">
              <BoutonRetour titre="la Map" onRetour={() => router.replace("/design-matchs")} className="absolute top-0 left-0" />
              <span className="lettrage mt-12 max-w-full -rotate-[3deg] text-center" style={{ ["--taille" as string]: "21px" }}>
                Péronne-en-Mélantois
              </span>
              <p className="mono-label mt-2 mb-5 flex items-center gap-2 text-muted-foreground">
                <SigleLigue ligue="sfl" hauteur={10} className="text-foreground" />
                <span>Dimanche 27 déc.</span>
              </p>
            </div>
            <JourneeEnGrand matchs={MATCHS} fort={2} moi="" />
          </div>
        ) : (
          <div className="relative h-dvh w-full bg-cover bg-top" style={{ backgroundImage: "url(/design-matchs/map.webp)" }}>
            <div className="absolute inset-x-0 bottom-[136px] grid place-items-center">
              <button
                type="button"
                onClick={() => router.push("/design-matchs?vue=page")}
                aria-label="Ouvrir la journée"
                className="rounded-[24px] bg-[#F4F5F2] p-[5px] text-left shadow-[0_8px_12px_rgba(0,0,0,0.22)] transition-transform active:scale-[0.97]"
              >
                <VignetteDuel m={MATCHS[2]} jour="Dimanche" ligne="14 h 40 · La finale" reste="dans 5 j" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function DesignMatchs() {
  const session = useSession();
  if (PRODUCTION && !(session?.server && session.admin)) return null;
  return (
    <Suspense>
      <Atelier />
    </Suspense>
  );
}
