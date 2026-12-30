"use client";

// Le grand terrain d'un 11 contre 11 (lib/sfl/onze.ts) : les Blancs en haut
// sur le noir, les Noirs en bas sur le jaune, l'arbitre au milieu, chaque
// coach et son banc le long de la touche. Une place libre porte son numéro
// (12 et la suite, les remplaçants) ; prise, le visage de celui qui vient.
//
// Les joueurs le voient dans la page du concept (fiche-concept.tsx) ; l'admin
// y compose (admin/journee/composer-onze.tsx) : chaque place se touche alors.

import { useId, type CSSProperties, type ReactNode } from "react";
import { useSeason } from "@/components/sfl/season-provider";
import { Pastille } from "@/components/sfl/matchs/feuille-de-match";
import { ARBITRE, cleDe, direPlace, tailleDuBanc, type Places } from "@/lib/sfl/onze";
import type { Camp } from "@/lib/sfl/maillots";
import "./concepts.css";

/** Le 4-3-3, par numéro : la largeur et la profondeur depuis son but, en part de sa moitié. */
const PLACES: Record<number, [number, number]> = {
  1: [0.5, 0.105],
  2: [0.87, 0.325],
  5: [0.655, 0.3],
  4: [0.345, 0.3],
  3: [0.13, 0.325],
  8: [0.22, 0.57],
  6: [0.5, 0.495],
  10: [0.78, 0.57],
  11: [0.15, 0.82],
  9: [0.5, 0.745],
  7: [0.85, 0.82],
};
const L = 84;
const H = 132;
/** Un banc : sa première place, l'écart entre deux, la longueur qu'il peut prendre. */
const TOUCHE = { x: 92.5, y: 5.6, pas: 11.2, long: 56 };
const ONGLET: Record<Camp, { fond: string; encre: string }> = { Noirs: { fond: "#0b0b0c", encre: "#fff" }, Blancs: { fond: "#fff", encre: "#0b0b0c" } };

/** Le tracé d'un terrain à onze, 84 × 132 : une seule fois, peint en deux couleurs. */
const TRACE =
  "M4 4H80V128H4ZM4 66H80M21 4V22H63V4M32 4V10H52V4M35 22A9 9 0 0 0 49 22M21 128V110H63V128M32 128V122H52V128M35 110A9 9 0 0 1 49 110M42 54.5A11.5 11.5 0 1 1 41.99 54.5";

export interface Composition {
  onToucher: (cle: string) => void;
  /** La place choisie, ou celle du joueur choisi. */
  choisie: string | null;
  /** La place sous la carte tenue. */
  survol: string | null;
}

export function TerrainOnze({ places, moi, composer }: { places: Places; moi?: string; composer?: Composition }) {
  const { allPlayers } = useSeason();
  const id = useId().replace(/:/g, "");
  const visage = (nom: string, camp: Camp, cote: number) => (
    <>
      <Pastille player={allPlayers.find((p) => p.name === nom)} nom={nom} cote={cote} onglet={ONGLET[camp]} maillot={camp} />
      <span className="onze__nom">{nom === moi ? "Toi" : nom.split(" ")[0]}</span>
    </>
  );
  /** Une place : son joueur, ou son signe et son rôle si ce n'est pas un joueur du champ. */
  const place = (cle: string, x: number, y: number, camp: Camp, cote: number, signe: string, role?: string, classe = "") => {
    const nom = places[cle];
    const commun = { className: `onze__place ${classe}`, "data-camp": camp, style: { left: `${x}cqw`, top: `${y}cqw` } as CSSProperties };
    const dedans: ReactNode = nom ? (
      visage(nom, camp, cote)
    ) : (
      <>
        <span className="onze__libre">{signe}</span>
        {role && <span className="onze__nom">{role}</span>}
      </>
    );
    if (!composer)
      return (
        <span key={cle} {...commun}>
          {dedans}
        </span>
      );
    return (
      <button
        key={cle}
        type="button"
        {...commun}
        data-place={cle}
        data-nom={nom}
        data-choisie={composer.choisie === cle || undefined}
        data-survol={composer.survol === cle || undefined}
        aria-pressed={composer.choisie === cle}
        aria-label={[direPlace(cle), nom ?? "libre"].join(", ")}
        onClick={() => composer.onToucher(cle)}
      >
        {dedans}
      </button>
    );
  };
  const equipe = (camp: Camp) => {
    const bas = camp === "Noirs";
    const champ = Object.entries(PLACES).map(([n, [u, v]]) => {
      const x = 4 + (bas ? u : 1 - u) * (L - 8);
      const y = bas ? H - 4 - v * (H / 2 - 4) : 4 + v * (H / 2 - 4);
      return place(cleDe(camp, Number(n)), x, y, camp, 36, n, n === "1" ? "Gardien" : undefined);
    });
    // Le coach d'abord, du côté du milieu ; son banc derrière lui, plus serré s'ils sont nombreux.
    const banc = tailleDuBanc(places, camp, !!composer);
    const pas = Math.min(TOUCHE.pas, TOUCHE.long / banc);
    const assis = Array.from({ length: banc + 1 }, (_, i) =>
      place(cleDe(camp, i ? 11 + i : "C"), TOUCHE.x, H / 2 + (bas ? 1 : -1) * (TOUCHE.y + i * pas), camp, 28, i ? String(11 + i) : "C", i ? undefined : "Coach", "onze__place--banc"),
    );
    return [...champ, ...assis];
  };
  return (
    <div className="onze" data-terrain>
      <svg aria-hidden viewBox={`0 0 ${L} ${H}`} className="onze__sol">
        <clipPath id={id}>
          <rect width={L} height={H / 2} />
        </clipPath>
        <rect width={L} height={H} fill="#ffe13a" />
        <path d={TRACE} fill="none" stroke="#0b0b0c" strokeWidth={0.55} />
        <g clipPath={`url(#${id})`}>
          <rect width={L} height={H / 2} fill="#0b0b0c" />
          <path d={TRACE} fill="none" stroke="#ffe13a" strokeWidth={0.55} />
        </g>
      </svg>
      {equipe("Blancs")}
      {equipe("Noirs")}
      {place(ARBITRE, L / 2, H / 2, "Noirs", 36, "A", "Arbitre", "onze__place--arbitre")}
    </div>
  );
}
