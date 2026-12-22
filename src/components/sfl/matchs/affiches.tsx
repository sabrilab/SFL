"use client";

// Les affiches des matchs à venir, une fois les équipes faites (Bola,
// 22/12/2026 : « des trucs un peu plus visuels avec des cartes plus
// grandes » ; parmi six essais il a choisi « F puis B ») :
//   · la journée (F) : tous les matchs du jour l'un sous l'autre, les deux
//     équipes en diagonale vers leur point de fuite (lib/sfl/perspective.ts) ;
//   · le duel (B) : toucher un match l'ouvre sur place, un Noir contre un
//     Blanc en très grand, et la pellicule des autres duels dessous ;
//   · la vignette : le premier duel, dans le carrousel de la Map.
// Un seul match ce jour-là : le duel tout de suite.
//
// Noir et blanc strict : un camp, un fond. Les Blancs sur l'encre, les Noirs
// sur le papier, pour que chaque maillot se détache. Les biais sont ceux du
// logo (21,8°). Anton pour les chiffres seulement. Tout est mesuré en cqw :
// la même pièce sert en grand et en petit. Les bustes : lib/sfl/bustes.ts.

import "./affiches.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronUp } from "lucide-react";
import { SigleLigue } from "@/components/sfl/choix-ligue";
import { useSeason } from "@/components/sfl/season-provider";
import { useIdentites } from "@/hooks/use-identites";
import { usePhotoPerso } from "@/hooks/use-player-photo";
import { buste } from "@/lib/sfl/bustes";
import { ovr, type Player } from "@/lib/sfl/engine";
import type { TerrainFeuille } from "@/lib/sfl/feuille";
import type { Camp } from "@/lib/sfl/maillots";
import { heureLisible } from "@/lib/sfl/moment-du-match";
import { rangee, type Place } from "@/lib/sfl/perspective";
import { cn } from "@/lib/utils";

export interface MatchAffiche {
  nom: string;
  /** « 15 h ». */
  heure: string;
  /** Du premier rôle au dernier : le n° i des Noirs joue contre le n° i des Blancs. */
  noirs: string[];
  blancs: string[];
}

/** Les affiches des matchs du jour ; vide tant qu'une équipe n'est pas faite. */
export function affichesDe(terrains: TerrainFeuille[], heure: string, joueur: (nom: string) => Player | undefined): MatchAffiche[] {
  if (terrains.some((t) => !t.a.joueurs.length || !t.b.joueurs.length)) return [];
  const note = (nom: string) => {
    const p = joueur(nom);
    return p ? ovr(p.stats) : 0;
  };
  // Les meilleures notes devant : à égalité, l'ordre de la feuille.
  const roles = (noms: string[]) => [...noms].sort((a, b) => note(b) - note(a));
  return terrains.map((t) => ({ nom: t.label, heure: heureLisible(t.heure ?? heure), noirs: roles(t.a.joueurs), blancs: roles(t.b.joueurs) }));
}

/** Le match à la une : le mien, sinon celui des deux meilleurs. */
export function laUne(matchs: MatchAffiche[], moi: string, joueur: (nom: string) => Player | undefined): number {
  const mien = matchs.findIndex((m) => m.noirs.includes(moi) || m.blancs.includes(moi));
  if (mien >= 0) return mien;
  const force = matchs.map((m) =>
    [m.noirs[0], m.blancs[0]].reduce((s, nom) => {
      const p = joueur(nom);
      return s + (p ? ovr(p.stats) : 0);
    }, 0)
  );
  return Math.max(0, force.lastIndexOf(Math.max(...force)));
}

/** Autant de duels que l'équipe la plus nombreuse : le dernier rôle d'en face en prend deux. */
const duelsDe = (m: MatchAffiche) =>
  Array.from({ length: Math.max(m.noirs.length, m.blancs.length) }, (_, i) => ({
    noir: m.noirs[Math.min(i, m.noirs.length - 1)],
    blanc: m.blancs[Math.min(i, m.blancs.length - 1)],
  }));

/** Le prénom affiché et la note : les colonnes sont étroites. */
function useJoueur() {
  const { allPlayers } = useSeason();
  const { nom: affiche } = useIdentites();
  return (nom: string) => {
    const p = allPlayers.find((x) => x.name === nom);
    return { prenom: affiche(nom).split(" ")[0], note: p ? ovr(p.stats) : "" };
  };
}

/**
 * Un joueur détouré, en buste, au maillot de son camp, posé par son visage :
 * les yeux à la place (x, y), le visage à la taille f, en % de la largeur de
 * la pièce. Toutes les images sont recalées de même (yeux au même point,
 * visage de 260 px sur 1170 × 1118) : à f égal, les têtes ont la même taille.
 */
function Buste({ nom, camp, place, rang = 0, grand }: { nom: string; camp: Camp; place: Place; rang?: number; grand?: boolean }) {
  // Sans photo sur sa carte (jamais posée, ou retirée), pas de buste non plus.
  const photo = usePhotoPerso(nom);
  const petite = photo ? buste(nom, camp) : null;
  const style = { ["--x" as string]: place.x, ["--y" as string]: place.y, ["--f" as string]: place.f, zIndex: 9 - rang };
  if (!petite)
    return (
      <svg aria-hidden viewBox="0 0 1170 1118" className="am-buste am-buste--vide" data-camp-buste={camp} style={style}>
        <path d="M95 1118c8-250 60-392 214-452 92-36 156-62 172-112h208c16 50 80 76 172 112 154 60 206 202 214 452z" />
        <path d="M585 116c-98 0-158 74-158 186 0 142 74 262 158 262s158-120 158-262c0-112-60-186-158-186z" />
      </svg>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={grand ? buste(nom, camp, true)! : petite}
      alt=""
      draggable={false}
      decoding="async"
      className="am-buste"
      // Le duel change d'un toucher : la petite image tient la place de la grande.
      onLoad={grand ? (e) => (e.currentTarget.style.backgroundImage = "none") : undefined}
      style={grand ? { ...style, backgroundImage: `url(${petite})`, backgroundSize: "100% 100%" } : style}
    />
  );
}

/** La même rangée de l'autre côté de la coupe. */
const miroir = (places: Place[]): Place[] => places.map((p) => ({ ...p, x: 100 - p.x }));

// ─────────────────────────── Le duel ───────────────────────────

/** Deux visages de la même taille, de part et d'autre de la coupe. */
const DUEL: Record<"grand" | "vignette" | "pastille", Record<Camp, Place>> = {
  grand: { Noirs: { x: 28, y: 40, f: 45 }, Blancs: { x: 73.5, y: 69, f: 45 } },
  vignette: { Noirs: { x: 27, y: 29, f: 30 }, Blancs: { x: 73, y: 29, f: 30 } },
  pastille: { Noirs: { x: 27, y: 48, f: 42 }, Blancs: { x: 73, y: 48, f: 42 } },
};
/** La largeur qu'un nom peut prendre dans son coin, du côté de la coupe. */
const LARGEUR_NOM: Record<Camp, number> = { Noirs: 25.5, Blancs: 36 };

export type VoirJoueur = (nom: string, camp: Camp) => void;

function Duel({ noir, blanc, onJoueur }: { noir: string; blanc: string; onJoueur?: VoirJoueur }) {
  const joueur = useJoueur();
  const cote = (nom: string, camp: Camp) => {
    const { prenom, note } = joueur(nom);
    const dedans = (
      <>
        <Buste key={nom} nom={nom} camp={camp} place={DUEL.grand[camp]} grand />
        <span className="am-duel__nom">
          <b>{note}</b>
          <span style={{ fontSize: `${Math.min(5.4, LARGEUR_NOM[camp] / prenom.length).toFixed(2)}cqw` }}>{prenom}</span>
        </span>
      </>
    );
    return onJoueur ? (
      <button type="button" className="am-duel__cote" data-camp={camp} onClick={() => onJoueur(nom, camp)} aria-label={`Voir la fiche de ${prenom}`}>
        {dedans}
      </button>
    ) : (
      <div className="am-duel__cote" data-camp={camp}>
        {dedans}
      </div>
    );
  };
  return (
    <div className="am am-duel">
      {cote(noir, "Noirs")}
      {cote(blanc, "Blancs")}
    </div>
  );
}

function FaceAFace({ m, moi, onJoueur }: { m: MatchAffiche; moi: string; onJoueur?: VoirJoueur }) {
  const joueur = useJoueur();
  const duels = duelsDe(m);
  // On arrive sur le sien quand on joue, sinon sur les deux meilleurs.
  const [i, setI] = useState(() => Math.max(0, duels.findIndex((d) => d.noir === moi || d.blanc === moi)));
  const { noir, blanc } = duels[Math.min(i, duels.length - 1)];
  return (
    <div>
      <Duel noir={noir} blanc={blanc} onJoueur={onJoueur} />
      {duels.length > 1 && (
        <div className="am-pellicule" style={{ ["--n" as string]: duels.length }} role="group" aria-label="Les duels">
          {duels.map((d, k) => (
            <button
              key={`${d.noir}-${d.blanc}`}
              type="button"
              aria-pressed={k === i}
              aria-label={`${joueur(d.noir).prenom} contre ${joueur(d.blanc).prenom}`}
              onClick={() => {
                navigator.vibrate?.(5);
                setI(k);
              }}
            >
              <Buste nom={d.noir} camp="Noirs" place={DUEL.pastille.Noirs} />
              <Buste nom={d.blanc} camp="Blancs" place={DUEL.pastille.Blancs} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────── La journée ───────────────────────────

/** L'équipe sur sa diagonale, de la coupe vers le bord ; le match à la une plus grand. */
const DIAGONALE = { premier: { x: 59.5, y: 18.4, f: 15 }, pas: 0.76, raison: 0.86 };
const DIAGONALE_FORTE = { premier: { x: 61, y: 24, f: 18 }, pas: 0.7, raison: 0.78 };

function Panorama({ m, fort }: { m: MatchAffiche; fort?: boolean }) {
  const { premier, ...options } = fort ? DIAGONALE_FORTE : DIAGONALE;
  const places: Record<Camp, Place[]> = {
    Noirs: miroir(rangee(m.noirs.length, premier, { sens: 1, ...options })),
    Blancs: rangee(m.blancs.length, premier, { sens: 1, ...options }),
  };
  return (
    <div className={cn("am am-pano", fort && "am-pano--fort")}>
      {([["Noirs", m.noirs], ["Blancs", m.blancs]] as const).map(([camp, noms]) => (
        <div key={camp} className="am-pano__cote" data-camp={camp}>
          {noms.map((n, i) => (
            <Buste key={n} nom={n} camp={camp} place={places[camp][i]} rang={i} />
          ))}
        </div>
      ))}
      <Bandeau m={m} />
    </div>
  );
}

/** Le nom et l'heure du match, au pied de son affiche. */
function Bandeau({ m, children }: { m: MatchAffiche; children?: ReactNode }) {
  return (
    <span className="am-bandeau" style={{ ["--len" as string]: m.nom.length }}>
      <span>{m.nom}</span>
      {children}
      <b>{m.heure}</b>
    </span>
  );
}

/**
 * Les matchs du jour dans la page du lieu : toucher l'un d'eux ouvre son duel
 * à sa place, toucher son bandeau le referme. `onMatch` prévient la page.
 */
export function JourneeEnGrand({
  matchs,
  fort,
  moi,
  onMatch,
  onJoueur,
}: {
  matchs: MatchAffiche[];
  /** Le match à la une, plus grand que les autres. */
  fort: number;
  moi: string;
  onMatch?: (i: number) => void;
  onJoueur?: (nom: string, camp: Camp, i: number) => void;
}) {
  const [ouvert, setOuvert] = useState<number | null>(null);
  const pieces = useRef<(HTMLDivElement | null)[]>([]);
  // Le duel qui s'ouvre monte sous les yeux : celui du dessus a pu se refermer.
  useEffect(() => {
    if (ouvert == null) return;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pieces.current[ouvert]?.scrollIntoView({ block: "center", behavior: calme ? "auto" : "smooth" });
  }, [ouvert]);
  if (matchs.length === 1) return <FaceAFace m={matchs[0]} moi={moi} onJoueur={onJoueur && ((n, c) => onJoueur(n, c, 0))} />;
  const toucher = (i: number | null) => {
    navigator.vibrate?.(5);
    setOuvert(i);
    if (i != null) onMatch?.(i);
  };
  return (
    <div className="am-journee">
      {matchs.map((m, i) => (
        <div
          key={m.nom}
          ref={(el) => {
            pieces.current[i] = el;
          }}
        >
          {i === ouvert ? (
            <>
              <button type="button" className="am am-tete" onClick={() => toucher(null)} aria-expanded aria-label={`Refermer ${m.nom}, ${m.heure}`}>
                <Bandeau m={m}>
                  <ChevronUp aria-hidden strokeWidth={3} />
                </Bandeau>
              </button>
              <FaceAFace m={m} moi={moi} onJoueur={onJoueur && ((n, c) => onJoueur(n, c, i))} />
            </>
          ) : (
            <button type="button" className="am-touche" onClick={() => toucher(i)} aria-expanded={false} aria-label={`${m.nom}, ${m.heure}`}>
              <Panorama m={m} fort={i === fort} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────── La vignette de la Map ───────────────────────────

/** La largeur de l'image, pour que le carrousel centre la carte. */
export const LARGEUR_VIGNETTE = 250;

/** Le premier duel du match, son jour et son heure (le cadre est celui de la carte du match). */
export function VignetteDuel({ m, jour, ligne, reste }: { m: MatchAffiche; jour: string; ligne: string; reste?: string | null }) {
  const d = duelsDe(m)[0];
  return (
    <span className="am-vignette" style={{ width: LARGEUR_VIGNETTE }}>
      <span className="am am-duel am-duel--petit">
        <span className="am-duel__cote" data-camp="Noirs">
          <Buste nom={d.noir} camp="Noirs" place={DUEL.vignette.Noirs} />
        </span>
        <span className="am-duel__cote" data-camp="Blancs">
          <Buste nom={d.blanc} camp="Blancs" place={DUEL.vignette.Blancs} />
        </span>
      </span>
      <span className="am-vignette__jour">{jour}</span>
      <span className="am-vignette__ligne">
        <SigleLigue ligue="sfl" hauteur={9.5} />
        <span>{ligne}</span>
        {reste && <span className="ml-auto">{reste}</span>}
      </span>
    </span>
  );
}
