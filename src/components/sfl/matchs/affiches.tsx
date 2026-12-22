"use client";

// Les essais d'affiche de match (Bola, 22/12/2026, vocal : « est-ce que tu
// peux me tester différentes versions de montrer les matchs, et les joueurs
// qui vont s'opposer ? […] des trucs un peu plus visuels avec des cartes plus
// grandes »). Six façons de montrer un match à venir, chacune en grand (la
// page du match) et en vignette (le carrousel de la Map) :
//   A · la photo d'équipe : les cinq Blancs au-dessus, les cinq Noirs dessous ;
//   B · le face-à-face : un duel en très grand, on touche pour changer ;
//   C · les cartes : les vraies cartes Bola, le duel choisi en pleine carte ;
//   D · les duels : cinq lignes, un Blanc contre un Noir ;
//   E · l'affiche : une grande carte (1 × φ) par match, on glisse ;
//   F · la journée : les trois matchs du jour sur un seul écran.
// Noir et blanc strict : un camp, un fond. Les Blancs sur l'encre, les Noirs
// sur le papier, pour que chaque maillot se détache. Les biais sont ceux du
// logo (21,8°). Anton pour les chiffres seulement. Tout est mesuré en cqw :
// la même pièce sert en grand et en petit.
//
// Les joueurs sont détourés d'avance (public/design-matchs, un essai) : la
// version choisie demandera le détourage au moment où la photo est posée.
// Page de travail : app/design-matchs.

import "./affiches.css";
import { useState } from "react";
import { FORMAT_CARTE, MiniCarte } from "@/components/sfl/mini-carte";
import { PlayerCard } from "@/components/sfl/player-card";
import { useSeason } from "@/components/sfl/season-provider";
import { SigleLigue } from "@/components/sfl/choix-ligue";
import { ovr, type Player } from "@/lib/sfl/engine";
import type { Camp } from "@/lib/sfl/maillots";
import { rangee, type Place } from "@/lib/sfl/perspective";
import { cn } from "@/lib/utils";

export interface MatchAffiche {
  nom: string;
  /** « 15 h ». */
  heure: string;
  /** Du premier rôle au dernier : le n° i des Blancs joue contre le n° i des Noirs. */
  blancs: string[];
  noirs: string[];
  /** L'image des deux meilleurs (lib/sfl/affiche.ts), quand elle est faite. */
  image?: string;
}

const hex = (nom: string) => Array.from(new TextEncoder().encode(nom), (b) => b.toString(16).padStart(2, "0")).join("");
/** Le prénom seul : les colonnes sont étroites. */
const court = (nom: string) => nom.split(" ")[0];

function useJoueur() {
  const { allPlayers } = useSeason();
  return (nom: string): Player | undefined => allPlayers.find((p) => p.name === nom);
}
function useNote() {
  const joueur = useJoueur();
  return (nom: string) => {
    const p = joueur(nom);
    return p ? ovr(p.stats) : "";
  };
}

/**
 * Un joueur détouré, en buste, au maillot de son camp, posé par son visage :
 * les yeux à la place (x, y), le visage à la taille f, en % de la largeur de
 * la pièce. Toutes les images sont recalées de même (yeux au même point,
 * visage de 260 px sur 1170 × 1118) : à f égal, les têtes ont la même taille.
 */
function Buste({ nom, place, rang = 0 }: { nom: string; place: Place; rang?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/design-matchs/${hex(nom)}.webp`}
      alt=""
      draggable={false}
      className="am-buste"
      style={{ ["--x" as string]: place.x, ["--y" as string]: place.y, ["--f" as string]: place.f, zIndex: 9 - rang }}
    />
  );
}

/** La même rangée de l'autre côté de la coupe. */
const miroir = (places: Place[]): Place[] => places.map((p) => ({ ...p, x: 100 - p.x }));

// ─────────────────────────── A · La photo d'équipe ───────────────────────────

/** De gauche à droite : le premier rôle au centre, les autres en retrait. */
const RANG = [3, 1, 0, 2, 4];

/** Deux ailes qui s'enfoncent de part et d'autre du premier : 1 et 3 à gauche, 2 et 4 à droite. */
function enAiles(premier: Place, options: { pas: number; raison: number; pente?: number }): Place[] {
  const droite = rangee(3, premier, { sens: 1, ...options });
  const gauche = rangee(3, premier, { sens: -1, ...options });
  return [premier, gauche[1], droite[1], gauche[2], droite[2]];
}
const AILES = enAiles({ x: 50, y: 25, f: 24 }, { pas: 0.92, raison: 0.8 });
const AILES_VIGNETTE = enAiles({ x: 50, y: 16, f: 17 }, { pas: 1.2, raison: 0.85, pente: 0.2 });

function Rang({ noms, camp, muet }: { noms: string[]; camp: Camp; muet?: boolean }) {
  const note = useNote();
  return (
    <div className="am-rang" data-camp={camp}>
      {noms.map((n, i) => (
        <Buste key={n} nom={n} place={(muet ? AILES_VIGNETTE : AILES)[i]} rang={i} />
      ))}
      {!muet && (
        <div className="am-rang__noms">
          {RANG.map((i) => (
            <span key={noms[i]}>
              <b>{note(noms[i])}</b>
              {court(noms[i])}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function PhotoEquipe({ m, muet }: { m: MatchAffiche; muet?: boolean }) {
  return (
    <div className={cn("am am-photo", muet && "am-photo--muet")}>
      <Rang noms={m.blancs} camp="Blancs" muet={muet} />
      <Rang noms={m.noirs} camp="Noirs" muet={muet} />
    </div>
  );
}

// ─────────────────────────── B · Le face-à-face ───────────────────────────

/** Deux visages de la même taille, de part et d'autre de la coupe. */
const DUEL: Record<"grand" | "petit" | "pastille", [noir: Place, blanc: Place]> = {
  grand: [
    { x: 28, y: 40, f: 45 },
    { x: 73.5, y: 69, f: 45 },
  ],
  petit: [
    { x: 27, y: 29, f: 30 },
    { x: 73, y: 29, f: 30 },
  ],
  pastille: [
    { x: 27, y: 48, f: 42 },
    { x: 73, y: 48, f: 42 },
  ],
};

/** Le nom tient dans son coin, du côté de la coupe : plus petit quand il est long. */
const tailleNom = (nom: string, place: number) => ({ fontSize: `${Math.min(5.4, place / court(nom).length).toFixed(2)}cqw` });

function Duel({ blanc, noir, petit }: { blanc: string; noir: string; petit?: boolean }) {
  const note = useNote();
  return (
    <div className={cn("am am-duel", petit && "am-duel--petit")}>
      <div className="am-duel__cote" data-camp="Noirs">
        <Buste key={noir} nom={noir} place={DUEL[petit ? "petit" : "grand"][0]} />
        <p>
          <b>{note(noir)}</b>
          <span style={tailleNom(noir, 25.5)}>{court(noir)}</span>
        </p>
      </div>
      <div className="am-duel__cote" data-camp="Blancs">
        <Buste key={blanc} nom={blanc} place={DUEL[petit ? "petit" : "grand"][1]} />
        <p>
          <b>{note(blanc)}</b>
          <span style={tailleNom(blanc, 36)}>{court(blanc)}</span>
        </p>
      </div>
    </div>
  );
}

function FaceAFace({ m }: { m: MatchAffiche }) {
  const [i, setI] = useState(0);
  return (
    <div>
      <Duel blanc={m.blancs[i]} noir={m.noirs[i]} />
      <div className="am-pellicule" role="tablist" aria-label="Les duels">
        {m.blancs.map((b, k) => (
          <button
            key={b}
            type="button"
            role="tab"
            aria-selected={k === i}
            aria-label={`${b} contre ${m.noirs[k]}`}
            onClick={() => {
              navigator.vibrate?.(5);
              setI(k);
            }}
          >
            <Buste nom={m.noirs[k]} place={DUEL.pastille[0]} />
            <Buste nom={b} place={DUEL.pastille[1]} />
          </button>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────── C · Les cartes ───────────────────────────

/** La carte pleine : 170 px, le duel choisi. */
const PLEINE = 0.67;
/** Les cinq duels en dessous, une colonne chacun. */
const COLONNE = 0.26;

function Cartes({ m }: { m: MatchAffiche }) {
  const joueur = useJoueur();
  const [i, setI] = useState(0);
  const carte = (nom: string, camp: Camp) => {
    const p = joueur(nom);
    return p ? <MiniCarte key={nom} player={p} size={PLEINE} maillot={camp} /> : null;
  };
  const petite = (nom: string, camp: Camp) => {
    const p = joueur(nom);
    return p ? <PlayerCard player={p} size={COLONNE} maillot={camp} vertical /> : null;
  };
  return (
    <div>
      <div className="am-paire">
        {carte(m.noirs[i], "Noirs")}
        {carte(m.blancs[i], "Blancs")}
      </div>
      <div className="am-petites" role="tablist" aria-label="Les duels">
        {m.blancs.map((b, k) => (
          <button
            key={b}
            type="button"
            role="tab"
            aria-selected={k === i}
            aria-label={`${m.noirs[k]} contre ${b}`}
            onClick={() => {
              navigator.vibrate?.(5);
              setI(k);
            }}
          >
            {petite(m.noirs[k], "Noirs")}
            {petite(b, "Blancs")}
          </button>
        ))}
      </div>
    </div>
  );
}

/** En vignette : les deux cartes du premier duel, l'une contre l'autre. */
function DeuxCartes({ m }: { m: MatchAffiche }) {
  const joueur = useJoueur();
  return (
    <div className="am am-deux">
      {([
        [m.noirs[0], "Noirs"],
        [m.blancs[0], "Blancs"],
      ] as const).map(([nom, camp]) => {
        const p = joueur(nom);
        return p ? (
          <span key={camp}>
            <PlayerCard player={p} size={FORMAT_CARTE.grande} maillot={camp} vertical />
          </span>
        ) : null;
      })}
    </div>
  );
}

// ─────────────────────────── D · Les duels ───────────────────────────

function Lignes({ m }: { m: MatchAffiche }) {
  const note = useNote();
  return (
    <div className="am am-lignes">
      {m.blancs.map((b, i) => (
        <div key={b} className="am-ligne">
          {([
            ["Noirs", m.noirs[i]],
            ["Blancs", b],
          ] as const).map(([camp, nom]) => (
            <div key={camp} className="am-ligne__cote" data-camp={camp}>
              <Buste nom={nom} place={{ x: camp === "Noirs" ? 15 : 85, y: 13.5, f: 13.5 }} />
              <p>
                <b>{note(nom)}</b>
                <span>{court(nom)}</span>
              </p>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** En vignette : cinq colonnes, un duel par colonne. */
function Colonnes({ m }: { m: MatchAffiche }) {
  return (
    <div className="am am-colonnes">
      {[m.blancs, m.noirs].map((noms, r) => (
        <div key={r} data-camp={r ? "Noirs" : "Blancs"}>
          {noms.map((n) => (
            <span key={n}>
              <Buste nom={n} place={{ x: 10, y: 14.5, f: 13 }} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────── E · L'affiche ───────────────────────────

function Affiche({ m, petit }: { m: MatchAffiche; petit?: boolean }) {
  const note = useNote();
  return (
    <div className={cn("am am-affiche", petit && "am-affiche--petit")}>
      {m.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={m.image} alt="" className="am-affiche__image" draggable={false} />
      ) : (
        <div className="am-affiche__duo">
          <Buste nom={m.noirs[0]} place={petit ? { x: 74, y: 58, f: 45 } : { x: 70, y: 40, f: 35 }} rang={1} />
          <Buste nom={m.blancs[0]} place={petit ? { x: 27, y: 58, f: 45 } : { x: 30, y: 40, f: 35 }} />
        </div>
      )}
      {!petit && (
        <div className="am-affiche__bas">
          <p className="am-affiche__titre">
            <span>{m.nom}</span>
            <b>{m.heure}</b>
          </p>
          <div className="am-affiche__noms">
            {[m.blancs, m.noirs].map((noms, r) => (
              <ul key={r}>
                {noms.map((n) => (
                  <li key={n}>
                    <b>{note(n)}</b>
                    <span>{court(n)}</span>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────── F · La journée ───────────────────────────

/** Cinq joueurs sur la diagonale, de la coupe vers le bord. */
const DIAGONALE = rangee(5, { x: 59.5, y: 17, f: 15 }, { sens: 1, pas: 0.76, raison: 0.86 });
const DIAGONALE_FORTE = rangee(5, { x: 61, y: 24, f: 18 }, { sens: 1, pas: 0.7, raison: 0.78 });
const DIAGONALE_VIGNETTE = rangee(5, { x: 61, y: 22, f: 18 }, { sens: 1, pas: 0.7, raison: 0.78 });

function Panorama({ m, fort, muet }: { m: MatchAffiche; fort?: boolean; muet?: boolean }) {
  const blancs = muet ? DIAGONALE_VIGNETTE : fort ? DIAGONALE_FORTE : DIAGONALE;
  const noirs = miroir(blancs);
  return (
    <div className={cn("am am-pano", fort && "am-pano--fort", muet && "am-pano--muet")}>
      <div className="am-pano__cote" data-camp="Noirs">
        {m.noirs.map((n, i) => (
          <Buste key={n} nom={n} place={noirs[i]} rang={i} />
        ))}
      </div>
      <div className="am-pano__cote" data-camp="Blancs">
        {m.blancs.map((n, i) => (
          <Buste key={n} nom={n} place={blancs[i]} rang={i} />
        ))}
      </div>
      {!muet && (
        <p className="am-pano__texte">
          <span>{m.nom}</span>
          <b>{m.heure}</b>
        </p>
      )}
    </div>
  );
}

// ─────────────────────────── En grand, en vignette ───────────────────────────

export type Version = "a" | "b" | "c" | "d" | "e" | "f";

export const VERSIONS: { v: Version; nom: string }[] = [
  { v: "a", nom: "La photo d'équipe" },
  { v: "b", nom: "Le face-à-face" },
  { v: "c", nom: "Les cartes" },
  { v: "d", nom: "Les duels" },
  { v: "e", nom: "L'affiche" },
  { v: "f", nom: "La journée" },
];

/** Les matchs du jour dans la page du lieu : A à D un match à la fois, E et F tous. */
export function MatchsEnGrand({ v, matchs }: { v: Version; matchs: MatchAffiche[] }) {
  const [n, setN] = useState(matchs.length - 1);
  if (v === "e")
    return (
      <div className="am-rail">
        {[...matchs].reverse().map((m) => (
          <Affiche key={m.nom} m={m} />
        ))}
      </div>
    );
  if (v === "f")
    return (
      <div className="am-journee">
        {matchs.map((m, i) => (
          <Panorama key={m.nom} m={m} fort={i === matchs.length - 1} />
        ))}
      </div>
    );
  const m = matchs[n];
  return (
    <div>
      <div className="am-choix" role="tablist" aria-label="Les matchs du jour">
        {matchs.map((x, i) => (
          <button key={x.nom} type="button" role="tab" aria-selected={i === n} onClick={() => setN(i)}>
            <b>{x.heure}</b>
            <span>{x.nom}</span>
          </button>
        ))}
      </div>
      {v === "a" && <PhotoEquipe key={m.nom} m={m} />}
      {v === "b" && <FaceAFace key={m.nom} m={m} />}
      {v === "c" && <Cartes key={m.nom} m={m} />}
      {v === "d" && <Lignes key={m.nom} m={m} />}
    </div>
  );
}

/** La carte du match dans le carrousel de la Map. */
export function VignetteMap({ v, m, jour, ligne }: { v: Version; m: MatchAffiche; jour: string; ligne: string }) {
  return (
    <div className={`am-vignette am-vignette--${v}`}>
      <div className="am-vignette__image">
        {v === "a" && <PhotoEquipe m={m} muet />}
        {v === "b" && <Duel blanc={m.blancs[0]} noir={m.noirs[0]} petit />}
        {v === "c" && <DeuxCartes m={m} />}
        {v === "d" && <Colonnes m={m} />}
        {v === "e" && <Affiche m={m} petit />}
        {v === "f" && <Panorama m={m} muet />}
      </div>
      <p className="am-vignette__jour">{jour}</p>
      <p className="am-vignette__ligne">
        <SigleLigue ligue="sfl" hauteur={9.5} />
        {ligne}
      </p>
    </div>
  );
}

