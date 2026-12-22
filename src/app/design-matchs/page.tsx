"use client";

// Atelier des affiches de match — page de travail, non reliée à la navigation
// (Bola, 22/12/2026 : « tester différentes versions de montrer les matchs et
// les joueurs qui vont s'opposer »). Six versions (components/sfl/matchs/
// affiches.tsx), chacune dans la page du match et en vignette sur la Map.
// `?v=a…f` choisit la version, `&vue=map` la vignette, `&nu=1` cache la barre.
// La Map est une capture : la vignette y est posée à la place du carrousel.
// Les équipes sont des exemples (les vraies ne sont pas composées) ; les
// joueurs et leurs notes sont ceux de la saison.
// En production, réservé aux admins (sinon une page vide).

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, LocateFixed, Plus } from "lucide-react";
import { BoutonRetour } from "@/components/layout/bouton-retour";
import { SigleLigue } from "@/components/sfl/choix-ligue";
import { MatchsEnGrand, VERSIONS, VignetteMap, type MatchAffiche, type Version } from "@/components/sfl/matchs/affiches";
import { useSession } from "@/hooks/use-session";
import { cn } from "@/lib/utils";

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
    heure: "13 h 30",
    blancs: ["Jouneid", "Miken", "Zakaria", "Ibrahim", "Ahmed"],
    noirs: ["Souley", "Gaïl", "Massi Sidali", "Ryad", "Ayman"],
  },
  {
    nom: "La finale",
    heure: "15 h",
    blancs: ["Zakary", "Sidali", "Abdel", "Yacine", "Selim laouadi"],
    noirs: ["Anas", "Kamil", "Ilyes", "Adel", "Youss"],
    image: "/design-matchs/affiche-finale.webp",
  },
];

function Atelier() {
  const params = useSearchParams();
  const router = useRouter();
  const v = (VERSIONS.find((x) => x.v === params.get("v"))?.v ?? "a") as Version;
  const surLaMap = params.get("vue") === "map";
  const nu = params.get("nu") === "1";
  const aller = (version: Version, map: boolean) => router.replace(`/design-matchs?v=${version}${map ? "&vue=map" : ""}`, { scroll: false });

  return (
    // Plein écran par-dessus la barre d'onglets, comme la page du lieu.
    <div className="fixed inset-0 z-50 overflow-x-hidden overflow-y-auto bg-background">
      <div className={cn("mx-auto w-full max-w-[430px]", !nu && !surLaMap && "pb-24")}>
      {surLaMap ? (
        <div className="relative h-dvh w-full bg-cover bg-top" style={{ backgroundImage: "url(/design-matchs/map.webp)" }}>
          <div className="absolute inset-x-0 bottom-[118px]">
            {/* Les ronds de la Map, sans geste : seulement leur place au-dessus du carrousel. */}
            <div aria-hidden className="mb-1 flex items-center gap-2.5 px-4 *:grid *:size-11 *:place-items-center *:rounded-full *:shadow-md">
              <span className="mr-auto bg-white text-[#12261a]"><ChevronDown className="size-5" /></span>
              <span className="bg-[#12261a] text-white"><Plus className="size-5" /></span>
              <span className="bg-white text-[#12261a]"><LocateFixed className="size-5" /></span>
            </div>
            <div
              className="flex snap-x snap-mandatory items-end gap-2.5 overflow-x-auto pt-2 pb-7 [scrollbar-width:none] before:w-[calc(50%-var(--l)/2-10px)] before:shrink-0 before:content-[''] after:w-16 after:shrink-0 after:content-['']"
              style={{ ["--l" as string]: `${{ e: 176, f: 300 }[v as string] ?? 262}px` }}
            >
              {[...MATCHS].reverse().map((m) => (
                <div key={m.nom} className="shrink-0 snap-center">
                  <VignetteMap v={v} m={m} jour="Dimanche" ligne={`${m.heure} · ${m.nom}`} />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="px-4 pt-[calc(env(safe-area-inset-top,0px)+10px)]">
          <div className="relative flex flex-col items-center">
            <BoutonRetour titre="la Map" className="absolute top-0 left-0" />
            <span className="lettrage mt-12 max-w-full -rotate-[3deg] text-center" style={{ ["--taille" as string]: "21px" }}>
              Péronne-en-Mélantois
            </span>
            <p className="mono-label mt-2 mb-5 flex items-center gap-2 text-muted-foreground">
              <SigleLigue ligue="sfl" hauteur={10} className="text-foreground" />
              <span>Dimanche 27 déc.</span>
            </p>
          </div>
          <MatchsEnGrand key={v} v={v} matchs={MATCHS} />
          <div className="h-6" />
        </div>
      )}
      {!nu && (
        <div className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-[430px] items-center gap-1.5 border-t bg-background px-3 pt-2.5 pb-[calc(env(safe-area-inset-bottom,0px)+10px)]">
          {VERSIONS.map((x) => (
            <button
              key={x.v}
              type="button"
              aria-label={x.nom}
              aria-pressed={x.v === v}
              onClick={() => aller(x.v, surLaMap)}
              className={cn("size-10 shrink-0 rounded-full text-[15px] font-black uppercase", x.v === v ? "bg-foreground text-background" : "text-foreground")}
            >
              {x.v}
            </button>
          ))}
          <button type="button" onClick={() => aller(v, !surLaMap)} className="ml-auto h-10 rounded-full border px-4 text-[13px] font-bold">
            {surLaMap ? "La page" : "La Map"}
          </button>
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
