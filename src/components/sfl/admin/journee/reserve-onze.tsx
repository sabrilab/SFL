"use client";

// La réserve du 11 contre 11 (composer-onze.tsx) : ceux qu'on peut encore
// placer, d'abord les « Je viens », ou tout l'effectif, par ligne si on veut.
// Une place choisie, ceux dont c'est le poste passent devant. Au téléphone,
// une bande au bas de l'écran, sous le pouce ; sur ordinateur, une liste entre
// les deux terrains. « Ajouter » cherche dans toute la ligue, ou un nom d'ailleurs.

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { CarteDe, FORMAT_CARTE } from "@/components/sfl/mini-carte";
import { accord, ligneDe, rolesDe, type Ligne, type Role } from "@/lib/sfl/formations";
import { haptique } from "@/lib/sfl/haptique";
import { cn } from "@/lib/utils";

export interface EnReserve {
  nom: string;
  poste?: string;
  note?: number;
  vient: boolean;
  /** Sorti du terrain à l'instant : il reste sous la main, même sans « Je viens ». */
  sorti: boolean;
}

type Filtre = "viens" | "tous";
const LIGNES: Ligne[] = ["DÉF", "MIL", "ATT"];

export function ReserveOnze({
  joueurs,
  role,
  choisi,
  tenu,
  onToucher,
  onAjouter,
}: {
  joueurs: EnReserve[];
  /** Le poste de la place choisie : les siens devant. */
  role: Role | null;
  choisi: string | null;
  tenu: string | null;
  onToucher: (nom: string) => void;
  onAjouter: () => void;
}) {
  const viennent = joueurs.filter((j) => j.vient);
  const [voulu, setVoulu] = useState<Filtre | null>(null);
  const [ligne, setLigne] = useState<Ligne | null>(null);
  // Tous placés, le reste de l'effectif prend la suite.
  const filtre = voulu ?? (viennent.length ? "viens" : "tous");
  const rang = (j: EnReserve) => (role ? (accord(j.poste, role) ?? 0.5) : 0);
  const liste = (filtre === "viens" ? joueurs.filter((j) => j.vient || j.sorti) : joueurs)
    .filter((j) => !ligne || rolesDe(j.poste).some((r) => ligneDe(r) === ligne))
    .sort((a, b) => rang(b) - rang(a) || Number(b.vient) - Number(a.vient) || (b.note ?? 0) - (a.note ?? 0) || a.nom.localeCompare(b.nom, "fr"));

  const puce = (actif: boolean, libelle: string, onClick: () => void, classe = "") => (
    <button
      key={libelle}
      type="button"
      aria-pressed={actif}
      onClick={() => {
        haptique.choix();
        onClick();
      }}
      className={cn("mono-label h-8 shrink-0 rounded-full px-3", actif ? "bg-foreground text-background" : "bg-secondary text-encre-2", classe)}
    >
      {libelle}
    </button>
  );

  return (
    <>
      <button type="button" onClick={onAjouter} className="bouton-secondaire hidden h-11 shrink-0 items-center justify-center gap-2 text-ligne font-semibold lg:flex">
        <Plus className="size-[18px]" strokeWidth={2.25} /> Ajouter un joueur
      </button>
      {/* Au téléphone, une ligne ; sur ordinateur, qui, puis quelle ligne du terrain. */}
      <div data-filtres className="flex shrink-0 gap-1 overflow-x-auto [scrollbar-width:none] lg:grid lg:grid-cols-6 [&::-webkit-scrollbar]:hidden">
        {puce(filtre === "viens", `Je viens ${viennent.length}`, () => setVoulu("viens"), "lg:col-span-3")}
        {puce(filtre === "tous", "Tous", () => setVoulu("tous"), "lg:col-span-3")}
        {LIGNES.map((l) => puce(ligne === l, l, () => setLigne(ligne === l ? null : l), "lg:col-span-2"))}
      </div>
      <div className="-mx-1 flex min-h-[68px] gap-2 overflow-x-auto px-1 pt-0.5 [scrollbar-width:none] lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-y-auto [&::-webkit-scrollbar]:hidden">
        <button type="button" onClick={onAjouter} className="flex w-[52px] shrink-0 flex-col items-center gap-0.5 lg:hidden">
          <span className="grid size-[49px] place-items-center rounded-[13px] bg-foreground text-background">
            <Plus className="size-5" strokeWidth={2.5} />
          </span>
          <span className="text-[11px] leading-[14px] font-semibold">Ajouter</span>
        </button>
        {liste.map((j) => (
          <button
            key={j.nom}
            type="button"
            draggable={false}
            data-nom={j.nom}
            aria-pressed={choisi === j.nom}
            onClick={() => onToucher(j.nom)}
            className={cn(
              "flex shrink-0 flex-col items-center gap-0.5 rounded-[15px] [-webkit-touch-callout:none] lg:flex-row lg:gap-3 lg:pr-2 [&_img]:pointer-events-none",
              tenu === j.nom && "opacity-25",
              choisi === j.nom && "lg:bg-secondary",
            )}
          >
            <span className={cn("rounded-[14px] p-[1.5px]", choisi === j.nom && "bg-foreground")}>
              <CarteDe name={j.nom} size={FORMAT_CARTE.petite - 0.012} inerte />
            </span>
            <span className="flex w-[52px] flex-col items-center text-center lg:w-auto lg:min-w-0 lg:flex-1 lg:items-start lg:text-left">
              <span className="w-full truncate text-[11px] leading-[14px] font-semibold lg:text-corps">
                <span className="lg:hidden">{j.nom.split(" ")[0]}</span>
                <span className="hidden lg:inline">{j.nom}</span>
              </span>
              {!!rolesDe(j.poste).length && <span className="mono-label max-w-full truncate text-micro text-encre-3">{j.poste}</span>}
            </span>
            {j.vient && filtre === "tous" && <Check aria-label="Vient" className="hidden size-4 shrink-0 text-encre-2 lg:block" strokeWidth={2.5} />}
          </button>
        ))}
      </div>
    </>
  );
}
