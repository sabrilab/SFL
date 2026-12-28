"use client";

// La cérémonie de fin de saison, plein écran (Bola, 28/12/2026 : « on va annoncer
// les podiums, comme dans la cérémonie en fait, mais ce sera annoncé sur l'appli »).
// Un trophée à la fois : il est seul au milieu, on touche, le vainqueur entre à côté
// de lui avec ses chiffres, puis le 2e et le 3e. Les cinq trophées d'abord, le Pépite
// d'Or en dernier. Toucher avance ; la croix ferme.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { ouvrirCeremonie } from "@/lib/sfl/ceremonie";
import type { Player } from "@/lib/sfl/engine";
import { haptique } from "@/lib/sfl/haptique";
import type { Prix } from "@/lib/sfl/podiums-finaux";
import { Marche, Scene, Vainqueur } from "./remise-des-trophees";

export interface Etape {
  prix: Prix;
  podium: { joueur: Player; valeur: number }[];
}

export function CeremonieFinale({ etapes, moi, fermer }: { etapes: Etape[]; moi: string | null; fermer: () => void }) {
  const [i, setI] = useState(0);
  const [revele, setRevele] = useState(false);
  const boite = useRef<HTMLDivElement>(null);
  // Les annonces (badges, cartes) attendent la fin (lib/sfl/ceremonie.ts).
  useEffect(() => ouvrirCeremonie(), []);
  useEffect(() => {
    boite.current?.focus();
    const touche = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [fermer]);
  const { prix, podium } = etapes[i];
  const [premier, ...suite] = podium;
  const avancer = () => {
    haptique.choix();
    if (!revele) setRevele(true);
    else if (i < etapes.length - 1) {
      setI(i + 1);
      setRevele(false);
    } else fermer();
  };
  return createPortal(
    <div
      ref={boite}
      role="dialog"
      aria-modal="true"
      aria-label="La cérémonie"
      tabIndex={-1}
      onClick={avancer}
      className="rt-ceremonie dark fixed inset-0 z-[60] flex flex-col overflow-x-hidden overflow-y-auto outline-none"
    >
      <span aria-hidden className="rt-cadre rt-cadre--ecran" />
      <div className="absolute inset-x-0 top-0 z-20 flex items-center gap-3 px-5 pt-[calc(env(safe-area-inset-top)+14px)]">
        <span className="flex flex-1 gap-1.5" aria-label={`${i + 1} sur ${etapes.length}`}>
          {etapes.map((e, n) => (
            <span key={e.prix.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/20">
              <span className="block h-full rounded-full bg-white transition-[width] duration-300" style={{ width: n < i ? "100%" : n === i ? (revele ? "100%" : "50%") : 0 }} />
            </span>
          ))}
        </span>
        <button
          type="button"
          aria-label="Fermer"
          onClick={(e) => {
            e.stopPropagation();
            fermer();
          }}
          className="grid size-9 place-items-center rounded-full bg-white/12"
        >
          <X className="size-[18px]" />
        </button>
      </div>
      <div key={prix.id} className="mx-auto flex w-full max-w-[460px] flex-1 flex-col">
        <Scene prix={prix} joueur={premier.joueur} valeur={premier.valeur} plein seul={!revele} />
        {revele && (
          <div className="rt-suite flex flex-col">
            {prix.id !== "pepite" && <Vainqueur prix={prix} joueur={premier.joueur} valeur={premier.valeur} />}
            <ol className="flex flex-col gap-1.5 px-3 pt-3">
              {suite.map((p, n) => (
                <Marche key={p.joueur.name} prix={prix} rang={n === 0 ? 2 : 3} joueur={p.joueur} valeur={p.valeur} moi={p.joueur.name === moi} inerte />
              ))}
            </ol>
          </div>
        )}
        <div className="rt-bas sticky bottom-0 z-20 mt-auto px-5 pt-4 pb-[calc(env(safe-area-inset-bottom)+20px)]">
          <button type="button" className="w-full rounded-full bg-white py-4 text-center text-lecture font-bold text-[#0b0b0c] active:scale-[0.99]">
            {!revele ? "Révéler" : i < etapes.length - 1 ? "Trophée suivant" : "Voir le classement"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
