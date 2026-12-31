"use client";

// Le grand terrain d'un 11 contre 11 (lib/sfl/onze.ts), tel que les joueurs
// le voient dans la page du concept (fiche-concept.tsx) : les Blancs en haut
// sur le noir, les Noirs en bas sur le jaune, chacun dans sa formation
// (lib/sfl/formations.ts), l'arbitre sur la ligne médiane, chaque coach et son banc le
// long de la touche. Une place libre porte son poste, ou son numéro au banc.
//
// L'admin compose ailleurs, une équipe par terrain :
// admin/journee/composer-onze.tsx.

import { useId, type CSSProperties } from "react";
import { useSeason } from "@/components/sfl/season-provider";
import { CarteALaPlace } from "@/components/sfl/carte-role";
import { useCartesRole } from "@/hooks/use-cartes-role";
import { Pastille } from "@/components/sfl/matchs/feuille-de-match";
import { placesDe } from "@/lib/sfl/formations";
import { roleDeLaPlace } from "@/lib/sfl/cartes-role";
import { ARBITRE, capitaineDe, cleDe, formationDe, ONGLET, tailleDuBanc, type Places } from "@/lib/sfl/onze";
import type { Camp } from "@/lib/sfl/maillots";
import "./concepts.css";

const L = 84;
const H = 132;
/** La part de sa moitié qu'une équipe occupe. */
const PROFONDEUR = 0.97;
/** L'arbitre, au bord de la ligne médiane : le rond central reste aux avants. */
const SIFFLET = 8.5;
/** Un banc : sa première place, l'écart entre deux, la longueur qu'il peut prendre. */
const TOUCHE = { x: 92.5, y: 5.6, pas: 11.2, long: 56 };

/** Le tracé d'un terrain à onze, 84 × 132 : une seule fois, peint en deux couleurs. */
const TRACE =
  "M4 4H80V128H4ZM4 66H80M21 4V22H63V4M32 4V10H52V4M35 22A9 9 0 0 0 49 22M21 128V110H63V128M32 128V122H52V128M35 110A9 9 0 0 1 49 110M42 54.5A11.5 11.5 0 1 1 41.99 54.5";

export function TerrainOnze({ places, moi }: { places: Places; moi?: string }) {
  const { allPlayers } = useSeason();
  const cartes = useCartesRole();
  const id = useId().replace(/:/g, "");
  /** Une place : son joueur, ou son signe et son rôle si ce n'est pas un joueur du champ. */
  const place = (cle: string, x: number, y: number, camp: Camp, cote: number, signe: string, role?: string, classe = "") => {
    const nom = places[cle];
    const fonction = roleDeLaPlace(cle);
    return (
      <span key={cle} className={`onze__place ${classe}`} data-camp={camp} style={{ left: `${x}cqw`, top: `${y}cqw` } as CSSProperties}>
        {nom ? (
          <>
            {fonction && cartes.a(nom, fonction) ? (
              <CarteALaPlace cle={cle} nom={nom} size={cote / 254} />
            ) : (
              <Pastille player={allPlayers.find((p) => p.name === nom)} nom={nom} cote={cote} onglet={ONGLET[camp]} maillot={camp} />
            )}
            {capitaineDe(places, camp) === nom && <b className="onze__brassard">C</b>}
            <span className="onze__nom">{nom === moi ? "Toi" : nom.split(" ")[0]}</span>
          </>
        ) : (
          <>
            <span className="onze__libre">{signe}</span>
            {role && <span className="onze__nom">{role}</span>}
          </>
        )}
      </span>
    );
  };
  const equipe = (camp: Camp) => {
    const bas = camp === "Noirs";
    const moitie = H / 2 - 4;
    const champ = placesDe(formationDe(places, camp)).map(({ numero, role, u, v }) => {
      const x = 4 + (bas ? u : 1 - u) * (L - 8);
      const y = v * PROFONDEUR * moitie;
      return place(cleDe(camp, numero), x, bas ? H - 4 - y : 4 + y, camp, 31, role);
    });
    // Le coach d'abord, du côté du milieu ; son banc derrière lui, plus serré s'ils sont nombreux.
    const banc = tailleDuBanc(places, camp);
    const pas = Math.min(TOUCHE.pas, TOUCHE.long / banc);
    const assis = Array.from({ length: banc + 1 }, (_, i) =>
      place(cleDe(camp, i ? 11 + i : "C"), TOUCHE.x, H / 2 + (bas ? 1 : -1) * (TOUCHE.y + i * pas), camp, 28, i ? String(11 + i) : "C", i ? undefined : "Coach", "onze__place--banc"),
    );
    return [...champ, ...assis];
  };
  return (
    <div className="onze">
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
      {place(ARBITRE, SIFFLET, H / 2, "Noirs", 31, "A", "Arbitre", "onze__place--arbitre")}
    </div>
  );
}
