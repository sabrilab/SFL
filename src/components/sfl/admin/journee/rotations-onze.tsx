"use client";

// Les rotations d'un 11 contre 11 (lib/sfl/rotations-onze.ts ; Bola,
// 31/12/2026 : « que je puisse faire les rotations avec les noms »), dans la
// composition (composer-onze.tsx) :
//   FriseTours        les périodes, sous le pouce ; on en touche une, le terrain la montre ;
//   DerouleRotations  tout le match, changement par changement, avec les noms ;
//   TempsDeJeuOnze    qui joue quand, à quel poste, et combien en tout ;
//   ChoisirRythme     trois, cinq ou sept rotations.

import { ArrowLeftRight, ChevronDown } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { roleDe, type Role } from "@/lib/sfl/formations";
import { haptique } from "@/lib/sfl/haptique";
import type { Camp } from "@/lib/sfl/maillots";
import { formationDe, joueursDe, type Places } from "@/lib/sfl/onze";
import { changementsDe, DECOUPES, direTour, minimumDe, partagentLeBut, tempsDeJeu, type Decoupe, type Plan } from "@/lib/sfl/rotations-onze";
import { cn } from "@/lib/utils";
import { FlecheEntre, FlecheSort } from "./fleches-onze";

/** Tout ce qu'il faut pour montrer les rotations : la feuille, les deux plans, la période à l'écran. */
export interface Rotations {
  places: Places;
  plans: Record<Camp, Plan>;
  decoupe: Decoupe;
  miTemps: number;
  tour: number;
  poste: (nom: string) => string | null | undefined;
}

const tours = (decoupe: number) => Array.from({ length: decoupe }, (_, t) => t);

/** Son prénom ; son nom entier s'ils sont deux à le porter dans l'équipe. */
function prenoms(places: Places, camp: Camp) {
  const equipe = joueursDe(places, camp);
  return (nom: string) => {
    const p = nom.split(" ")[0];
    return equipe.some((n) => n !== nom && n.split(" ")[0] === p) ? nom : p;
  };
}

/** Le moins qu'un joueur joue, avec les plans tels qu'ils sont, sans ceux qui se partagent le but ; null sans personne. */
export function minimumDesPlans({ places, plans, miTemps, poste }: Rotations): number | null {
  const minutes = (Object.keys(plans) as Camp[]).flatMap((camp) => {
    const but = partagentLeBut(places, camp, poste);
    return tempsDeJeu(places, camp, plans[camp], miTemps).flatMap((x) => (but.includes(x.nom) ? [] : x.minutes));
  });
  return minutes.length ? Math.min(...minutes) : null;
}

export function BoutonRythme({ r, onClick, className }: { r: Rotations; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={cn("bouton-secondaire items-center justify-between gap-1.5 px-4 font-semibold max-[379px]:px-3.5", className)}>
      <span className="grid text-left leading-tight whitespace-nowrap">
        {r.decoupe - 1} rotations
        <span className="text-[11px] leading-tight font-medium text-encre-3">{minimumDesPlans(r) ?? 0} min au moins</span>
      </span>
      <ChevronDown className="size-4 shrink-0 text-encre-3 max-[379px]:hidden" />
    </button>
  );
}

export function FriseTours({ r, onTour }: { r: Rotations; onTour: (t: number) => void }) {
  return (
    <div role="tablist" aria-label="Période" className="flex gap-1 rounded-full bg-secondary p-1">
      {tours(r.decoupe).map((t) => {
        const mot = direTour(t, r.decoupe, r.miTemps);
        return (
          <button
            key={t}
            type="button"
            role="tab"
            aria-label={mot}
            aria-selected={r.tour === t}
            onClick={() => onTour(t)}
            className={cn("h-11 min-w-0 flex-1 rounded-full text-corps font-semibold tabular-nums", r.tour === t ? "bouton-principal" : "text-encre-3")}
          >
            {mot === "Mi-temps" ? "MT" : mot}
          </button>
        );
      })}
    </div>
  );
}

/** Les changements d'une équipe au début d'une période : qui entre, à quel poste, pour qui. */
function Changements({ r, camp, tour }: { r: Rotations; camp: Camp; tour: number }) {
  const { changements, bougent } = changementsDe(r.plans[camp], tour);
  const court = prenoms(r.places, camp);
  const role = (n: number) => roleDe(formationDe(r.places, camp), n);
  const avant = (nom: string) => role(r.plans[camp].tours[tour - 1].indexOf(nom));
  return (
    <ul className="grid gap-1.5 text-corps">
      {changements.map(({ entre, sort, numero }) => (
        <li key={`${entre}${sort}`} className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-center gap-2">
          <span className="flex min-w-0 items-center gap-1.5">
            {entre && (
              <>
                <FlecheEntre />
                <span className="truncate font-semibold">{court(entre)}</span>
                <span className="mono-label shrink-0 text-[9.5px] text-encre-3">{role(numero)}</span>
              </>
            )}
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            {sort && (
              <>
                <FlecheSort />
                <span className="truncate text-encre-2">{court(sort)}</span>
              </>
            )}
          </span>
        </li>
      ))}
      {bougent.filter(({ nom, numero }) => avant(nom) !== role(numero)).map(({ nom, numero }) => (
        <li key={nom} className="flex min-w-0 items-center gap-1.5">
          <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-secondary">
            <ArrowLeftRight className="size-3" strokeWidth={2.5} />
          </span>
          <span className="truncate">{court(nom)}</span>
          <span className="mono-label shrink-0 text-[9.5px] text-encre-3">
            {avant(nom)} → {role(numero)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Le match, du coup d'envoi à la fin. Pour une équipe, tout se lit d'un coup ;
 * pour les deux, côte à côte avec leurs terrains, seule la période à l'écran s'ouvre.
 */
export function DerouleRotations({ r, camps, onTour, className }: { r: Rotations; camps: Camp[]; onTour: (t: number) => void; className?: string }) {
  const deux = camps.length > 1;
  return (
    <ol className={cn("flex flex-col gap-1", className)}>
      {tours(r.decoupe).map((t) => {
        const ici = r.tour === t;
        const entrants = camps.reduce((s, camp) => s + changementsDe(r.plans[camp], t).changements.length, 0);
        return (
          <li key={t} className={cn("rounded-[18px] transition-colors", ici && "bg-secondary")}>
            <button type="button" aria-pressed={ici} onClick={() => onTour(t)} className="flex w-full items-baseline justify-between px-3 pt-2.5 pb-2 text-left">
              <span className="font-display text-titre-m leading-none">{direTour(t, r.decoupe, r.miTemps)}</span>
              <span className="text-corps text-encre-3">{t ? `${entrants} changement${entrants > 1 ? "s" : ""}` : "Départ"}</span>
            </button>
            {t > 0 && (!deux || ici) && (
              <div className="grid gap-3 px-3 pb-3">
                {camps.map((camp) => (
                  <div key={camp}>
                    {deux && <span className="mono-label mb-1.5 block text-encre-3">{camp}</span>}
                    <Changements r={r} camp={camp} tour={t} />
                  </div>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Chaque joueur, période par période : son poste quand il joue, un creux quand il souffle, et son total. */
export function TempsDeJeuOnze({ r, camp, choisi, className }: { r: Rotations; camp: Camp; choisi: string | null; className?: string }) {
  const plan = r.plans[camp];
  const court = prenoms(r.places, camp);
  const f = formationDe(r.places, camp);
  const juste = minimumDe(r.places, r.decoupe, r.poste, r.miTemps);
  const but = partagentLeBut(r.places, camp, r.poste);
  /** La mi-temps se voit : un blanc entre les deux moitiés. */
  const moitie = `repeat(${r.decoupe / 2}, minmax(0, 1fr))`;
  const colonnes = { gridTemplateColumns: `minmax(0, 80px) ${moitie} 2px ${moitie} 30px` };
  const apresLaPause = (t: number) => (t * 2 >= r.decoupe ? { gridColumn: t + 3 } : undefined);
  return (
    <div className={className}>
      <div aria-hidden className="grid items-center gap-0.5 px-1.5 pb-1" style={colonnes}>
        <span className="mono-label whitespace-nowrap text-encre-3">Minutes</span>
        {tours(r.decoupe).map((t) => (
          <span key={t} style={apresLaPause(t)} className={cn("text-center text-[10px] font-semibold tabular-nums", r.tour === t ? "text-foreground" : "text-encre-3")}>
            {direTour(t, r.decoupe, r.miTemps).replace("Mi-temps", "MT")}
          </span>
        ))}
      </div>
      <ul>
        {tempsDeJeu(r.places, camp, plan, r.miTemps).map(({ nom, minutes }) => (
          <li key={nom} aria-label={`${nom}, ${minutes} minutes`} className={cn("grid items-center gap-0.5 rounded-[10px] px-1.5 py-[3px]", choisi === nom && "bg-secondary")} style={colonnes}>
            <span className="truncate pr-1 text-corps font-semibold">{court(nom)}</span>
            {plan.tours.map((onze, t) => {
              const n = onze.indexOf(nom);
              const role: Role | null = n > 0 ? roleDe(f, n) : null;
              return (
                <span
                  key={t}
                  className={cn("grid h-5 place-items-center rounded-[5px] text-[9.5px] leading-none font-bold max-[379px]:text-[8.5px]", !role && "shadow-[inset_0_0_0_1px_var(--border)]", r.tour !== t && role && "opacity-70")}
                  style={{ ...apresLaPause(t), ...(role && (camp === "Noirs" ? { background: "#ffe13a", color: "#0b0b0c" } : { background: "#0b0b0c", color: "#ffe13a" })) }}
                >
                  {role}
                </span>
              );
            })}
            <span className={cn("text-right text-corps font-bold tabular-nums", minutes < juste && !but.includes(nom) && "text-[#d9372c]")}>{minutes}′</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ChoisirRythme({ open, onOpenChange, r, onChoisir }: { open: boolean; onOpenChange: (o: boolean) => void; r: Rotations; onChoisir: (d: Decoupe) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} titre="Rotations">
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-[560px] rounded-t-[28px] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
        <SheetHeader className="px-5 pt-5 pb-0">
          <SheetTitle className="text-titre-g font-bold tracking-tight">Rotations</SheetTitle>
        </SheetHeader>
        <div role="listbox" aria-label="Rotations" className="flex flex-col gap-2 overflow-y-auto px-5 pt-3 pb-2">
          {DECOUPES.map((d) => (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={d === r.decoupe}
              onClick={() => {
                haptique.choix();
                if (d !== r.decoupe) onChoisir(d);
                onOpenChange(false);
              }}
              className={cn("flex items-center gap-4 rounded-[20px] px-4 py-3.5 text-left", d === r.decoupe ? "bg-foreground text-background" : "bg-secondary")}
            >
              <span className="font-display w-7 text-[34px] leading-none">{d - 1}</span>
              <span className="min-w-0 flex-1 text-corps leading-snug tabular-nums opacity-70">
                {tours(d)
                  .slice(1)
                  .map((t) => direTour(t, d, r.miTemps))
                  .join(" · ")}
              </span>
              <span className="shrink-0 text-right text-corps leading-tight font-semibold">
                {minimumDe(r.places, d, r.poste, r.miTemps)} min
                <span className="block text-[11px] font-medium opacity-60">au moins</span>
              </span>
            </button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
