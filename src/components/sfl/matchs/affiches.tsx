"use client";

// Les affiches des matchs, une fois les équipes faites (Bola,
// 22/12/2026 : « des trucs un peu plus visuels avec des cartes plus
// grandes » ; parmi six essais il a choisi « F puis B ») :
//   · la journée (F) : tous les matchs du jour l'un sous l'autre, les deux
//     équipes en diagonale vers leur point de fuite (lib/sfl/perspective.ts) ;
//   · le duel (B) : toucher un match l'ouvre sur place, un Noir contre un
//     Blanc en très grand, et la pellicule des autres duels dessous ;
//   · la vignette : le premier duel, dans le carrousel de la Map.
// Un seul match ce jour-là : le duel tout de suite.
// Un dimanche joué garde ses affiches, en gris, le score à la place de l'heure
// (Bola, 22/12 : « ces photos-là […] pour tous les matchs qui ont été joués.
// Donc tu grises toute la carte ») ; ceux qui ont marqué ou fait marquer
// passent devant.
//
// Noir et blanc strict : un camp, un fond. Les Blancs sur l'encre, les Noirs
// sur le papier, pour que chaque maillot se détache. Les biais sont ceux du
// logo (21,8°). Anton pour les chiffres seulement. Tout est mesuré en cqw :
// la même pièce sert en grand et en petit. Les bustes : lib/sfl/bustes.ts ;
// qui passe devant : lib/sfl/affiches.ts.

import "./affiches.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronUp } from "lucide-react";
import { SigleLigue } from "@/components/sfl/choix-ligue";
import { useSeason } from "@/components/sfl/season-provider";
import { useIdentites } from "@/hooks/use-identites";
import { usePhotoPerso } from "@/hooks/use-player-photo";
import type { MatchAffiche } from "@/lib/sfl/affiches";
import { buste } from "@/lib/sfl/bustes";
import { ovr } from "@/lib/sfl/engine";
import type { Camp } from "@/lib/sfl/maillots";
import { rangee, type Place } from "@/lib/sfl/perspective";
import { cn } from "@/lib/utils";

/** Le grand chiffre de l'affiche : le score, sinon l'heure. */
const chiffreDe = (m: MatchAffiche) => (m.score ? m.score.join(" – ") : m.heure);
const enMots = (m: MatchAffiche) => `${m.nom}, ${m.score ? `Noirs ${m.score[0]}, Blancs ${m.score[1]}` : m.heure}`;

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
export function Buste({ nom, camp, place, rang = 0, grand, sansSilhouette }: { nom: string; camp: Camp; place: Place; rang?: number; grand?: boolean; /** Pas de photo : rien, au lieu de la silhouette. */ sansSilhouette?: boolean }) {
  // Sans photo sur sa carte (jamais posée, ou retirée), pas de buste non plus.
  const photo = usePhotoPerso(nom);
  const petite = photo ? buste(nom, camp) : null;
  const style = { ["--x" as string]: place.x, ["--y" as string]: place.y, ["--f" as string]: place.f, zIndex: 9 - rang };
  if (!petite && sansSilhouette) return null;
  if (!petite)
    return (
      <svg aria-hidden viewBox="0 0 1170 1118" className="am-buste am-buste--vide" data-camp-buste={camp} style={style}>
        <path className="am-vide__maillot" d="M80 1118c8-256 58-392 214-450 86-32 150-58 176-96h230c26 38 90 64 176 96 156 58 206 194 214 450z" />
        <path className="am-vide__cou" d="M492 452h186v128c0 44-42 84-93 84s-93-40-93-84z" />
        <path className="am-vide__peau" d="M585 168c-90 0-142 58-142 150-17-3-27 10-24 34 4 31 15 53 34 53 12 88 72 150 132 150s120-62 132-150c19 0 30-22 34-53 3-24-7-37-24-34 0-92-52-150-142-150z" />
        <path className="am-vide__cheveux" d="M438 332c-26-150 34-232 147-232s173 82 147 232c-9-6-13-20-15-44-6-46-22-70-50-78-52 14-112 14-164 0-28 8-44 32-50 78-2 24-6 38-15 44z" />
      </svg>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={grand ? buste(nom, camp, true)! : petite}
      alt=""
      draggable={false}
      decoding="async"
      loading={grand ? undefined : "lazy"}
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
    <div data-joue={m.joue || undefined}>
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
    <div className={cn("am am-pano", fort && "am-pano--fort")} data-joue={m.joue || undefined}>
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

/** Le nom du match et son heure, ou son score, au pied de son affiche. */
function Bandeau({ m, children }: { m: MatchAffiche; children?: ReactNode }) {
  return (
    <span className="am-bandeau" style={{ ["--len" as string]: m.nom.length }}>
      <span>{m.nom}</span>
      {children}
      <b>{chiffreDe(m)}</b>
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
              <button type="button" className="am am-tete" data-joue={m.joue || undefined} onClick={() => toucher(null)} aria-expanded aria-label={`Refermer ${enMots(m)}`}>
                <Bandeau m={m}>
                  <ChevronUp aria-hidden strokeWidth={3} />
                </Bandeau>
              </button>
              <FaceAFace m={m} moi={moi} onJoueur={onJoueur && ((n, c) => onJoueur(n, c, i))} />
            </>
          ) : (
            <button type="button" className="am-touche" onClick={() => toucher(i)} aria-expanded={false} aria-label={enMots(m)}>
              <Panorama m={m} fort={i === fort} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────── La vignette de la Map ───────────────────────────

/** La largeur de l'image, pour que le carrousel centre la carte : le dimanche joué, en retrait. */
export const LARGEUR_VIGNETTE = { aVenir: 250, joue: 196 };

/** Le premier duel du match, son jour et son heure ou son score (le cadre est celui de la carte du match). */
export function VignetteDuel({ m, jour, ligne, reste }: { m: MatchAffiche; jour: string; ligne: string; reste?: string | null }) {
  const d = duelsDe(m)[0];
  return (
    <span className="am-vignette" style={{ width: LARGEUR_VIGNETTE[m.joue ? "joue" : "aVenir"] }}>
      <span className="am am-duel am-duel--petit">
        <span className="am-duel__cote" data-camp="Noirs">
          <Buste nom={d.noir} camp="Noirs" place={DUEL.vignette.Noirs} />
        </span>
        <span className="am-duel__cote" data-camp="Blancs">
          <Buste nom={d.blanc} camp="Blancs" place={DUEL.vignette.Blancs} />
        </span>
      </span>
      <span className="am-vignette__jour">
        {jour}
        {m.joue && m.score && <b>{chiffreDe(m)}</b>}
      </span>
      <span className="am-vignette__ligne">
        <SigleLigue ligue="sfl" hauteur={9.5} />
        <span>{ligne}</span>
        {reste && <span className="ml-auto">{reste}</span>}
      </span>
    </span>
  );
}
