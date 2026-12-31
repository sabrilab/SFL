"use client";

// Les consignes d'un joueur du 11 contre 11 (composer-onze.tsx), comme la page
// des consignes d'un jeu de foot (Bola, 31/12/2026) : son pressing, dont
// l'adversaire à presser, touché sur son terrain ; ce qu'il fait ballon au
// pied ; ce qu'il tire. Chaque toucher s'enregistre, un second l'enlève.

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronsUp, Crosshair, Shield, type LucideIcon } from "lucide-react";
import { CarteDe, FORMAT_CARTE } from "@/components/sfl/mini-carte";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cibleDe, DIRE_PLACEMENT, DIRE_PRESSING, DIRE_ROLE, donnerPlacement, donnerPressing, placementDe, pressingDe, type Placement, type Pressing } from "@/lib/sfl/consignes";
import { placesDe } from "@/lib/sfl/formations";
import { haptique } from "@/lib/sfl/haptique";
import { basculerRole, campDe, CAMPS, cleDe, direPlace, formationDe, PLACEMENTS, PRESSINGS, recoitDesConsignes, tenantDe, type Places, type RoleEquipe } from "@/lib/sfl/onze";
import { cn } from "@/lib/utils";
import "./terrain-equipe.css";

/** Le signe d'une consigne, le même ici et sur la carte du joueur (terrain-equipe.tsx). */
export const SIGNE_PRESSING: Record<Pressing | "individuel", LucideIcon> = { individuel: Crosshair, haut: ChevronsUp, zone: Shield };
export const SIGNE_PLACEMENT: Record<Placement, LucideIcon> = { monte: ArrowUp, reste: ArrowDown };
const TIREURS: RoleEquipe[] = ["penaltys", "francs", "corners"];

export function ConsignesOnze({
  open,
  onOpenChange,
  places,
  cle,
  onChanger,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  places: Places;
  /** Sa place dans le onze. */
  cle: string;
  onChanger: (suite: Places) => void;
}) {
  /** « Individuel » touché, l'adversaire pas encore. */
  const [viser, setViser] = useState(false);
  // Fermé sans passer par la croix (sa place s'est vidée) : le viseur aussi.
  if (viser && !open) setViser(false);
  const nom = places[cle];
  const camp = campDe(cle);
  if (!nom || !camp) return null;
  const enFace = CAMPS.find((x) => x !== camp)!;
  const cible = cibleDe(places, cle);
  const pressing = viser ? "individuel" : pressingDe(places, cle);

  const fermer = (o: boolean) => {
    if (!o) setViser(false);
    onOpenChange(o);
  };
  const ecrire = (suite: Places) => {
    haptique.choix();
    setViser(false);
    onChanger(suite);
  };

  const touche = (actif: boolean, libelle: string, onClick: () => void, Signe?: LucideIcon, sous?: string | null) => (
    <button
      key={libelle}
      type="button"
      aria-pressed={actif}
      onClick={onClick}
      className={cn("flex h-12 min-w-0 items-center justify-center gap-1.5 rounded-[16px] px-2 text-corps font-semibold", actif ? "bg-foreground text-background" : "bg-secondary")}
    >
      {Signe && <Signe className="size-4 shrink-0" strokeWidth={2.25} />}
      <span className="flex min-w-0 flex-col items-center">
        <span className="max-w-full truncate leading-tight">{libelle}</span>
        {sous && <span className="max-w-full truncate text-[11px] leading-tight font-medium opacity-60">{sous}</span>}
      </span>
    </button>
  );

  return (
    <Sheet open={open} onOpenChange={fermer} titre={`Consignes de ${nom}`}>
      <SheetContent
        side="bottom"
        // Le bouton d'où l'on venait a quitté l'écran : au clavier, on revient sur le joueur.
        finalFocus={() => document.querySelector<HTMLElement>(`[data-place="${cle}"]`)}
        className="mx-auto max-h-[92dvh] max-w-[560px] rounded-t-[28px] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]"
      >
        <SheetHeader className="flex-row items-center gap-3 px-5 pt-5 pb-0">
          <CarteDe name={nom} size={FORMAT_CARTE.petite} inerte />
          <span className="min-w-0">
            <SheetTitle className="truncate text-titre-g font-bold tracking-tight">{nom}</SheetTitle>
            <span className="mono-label text-encre-3">{direPlace(places, cle)}</span>
          </span>
        </SheetHeader>
        <div className="flex flex-col gap-4 overflow-y-auto px-5 pt-3 pb-2">
          {/* Au but et sur le banc, il peut seulement être tireur. */}
          {recoitDesConsignes(cle) && (
            <>
              <section>
                <h3 className="mono-label mb-2 text-encre-3">Pressing</h3>
                <div className="grid grid-cols-3 gap-2">
                  {touche(
                    pressing === "individuel",
                    "Individuel",
                    () => {
                      if (cible) return ecrire(donnerPressing(places, cle, cible));
                      haptique.choix();
                      setViser(!viser);
                    },
                    SIGNE_PRESSING.individuel,
                  )}
                  {/* « Individuel » touché puis abandonné : revenir sur le pressing en cours le garde. */}
                  {PRESSINGS.map((p) => touche(pressing === p, DIRE_PRESSING[p], () => ecrire(viser && pressingDe(places, cle) === p ? places : donnerPressing(places, cle, p)), SIGNE_PRESSING[p]))}
                </div>
                {pressing === "individuel" && (
                  <div role="listbox" aria-label={`Adversaire à presser, chez les ${enFace}`} className="viseur mt-2" data-camp={enFace}>
                    <svg aria-hidden viewBox="0 0 100 92" preserveAspectRatio="none">
                      <path d="M28 92V79H72V92M50 0A17 10 0 0 0 67 0M33 0A17 10 0 0 0 50 10A17 10 0 0 0 67 0" />
                    </svg>
                    {placesDe(formationDe(places, enFace)).map(({ numero, role, u, v }) => {
                      const la = cleDe(enFace, numero);
                      const lui = places[la];
                      return (
                        <button
                          key={numero}
                          type="button"
                          role="option"
                          aria-selected={cible === la}
                          aria-label={[role, lui ?? "libre"].join(", ")}
                          onClick={() => ecrire(donnerPressing(places, cle, la))}
                          className="viseur__place"
                          style={{ left: `${7 + u * 86}%`, top: `${(1 - v) * 98 + 1}%` }}
                        >
                          {lui ? <CarteDe name={lui} size={42 / 254} inerte /> : <span className="viseur__libre">{role}</span>}
                          <span className="viseur__nom">{lui ? lui.split(" ")[0] : role}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
              <section>
                <h3 className="mono-label mb-2 text-encre-3">Avec le ballon</h3>
                <div className="grid grid-cols-2 gap-2">
                  {PLACEMENTS.map((p) => touche(placementDe(places, cle) === p, DIRE_PLACEMENT[p], () => ecrire(donnerPlacement(places, cle, p)), SIGNE_PLACEMENT[p]))}
                </div>
              </section>
            </>
          )}
          <section>
            <h3 className="mono-label mb-2 text-encre-3">Tireur</h3>
            <div className="grid grid-cols-3 gap-2">
              {TIREURS.map((role) => {
                const tenant = tenantDe(places, role, camp);
                return touche(tenant === nom, DIRE_ROLE[role], () => ecrire(basculerRole(places, role, nom)), undefined, tenant !== nom ? tenant?.split(" ")[0] : null);
              })}
            </div>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
