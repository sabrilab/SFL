"use client";

// Le terrain d'un match ouvert par un joueur (Sabri, 22/10) : le terrain en
// perspective de la feuille de match (feuille-de-match.tsx), avec les places
// du match. Chaque joueur sur sa place, en pastille ; chaque place libre est
// un « + » posé sur le terrain. Toucher un + ajoute un joueur
// (choisir-joueur.tsx) ; toucher une carte la retire, quand c'est permis (une
// petite croix le dit, `retirable`).
//
// Les places se partagent en deux moitiés (Clairs devant, Foncés au fond),
// remplies l'une après l'autre : l'organisateur en premier, devant. Où poser
// chaque carte pour qu'aucune n'en touche une autre, ni le logo du rond
// central, quel que soit le nombre de places : lib/sfl/places-terrain.ts
// (Sabri, 23/10 : les + se chevauchaient). Le cadre épouse ce qu'il montre.
//
// Une équipe du mode Team (unCamp) occupe tout le terrain, en blanc, dans une
// formation fixe (FORMATION) : le capitaine dans les buts, l'attaque au fond.
// Un invité qui n'a pas encore répondu attend sur sa place, en pointillé, sa
// carte voilée ; le mode Team ajoute à son prénom le temps qui reste avant
// que l'invitation tombe (« Adil · 71 h »).
// Une carte à titre (le terrain de l'admin, une journée de ligue) porte ses
// puces sur son coin, or MVP, rouge Impact, bleu Défensive (puces-titres.tsx) ;
// un match Bola, la seule dorée de son ou ses MVP, une fois le match validé
// (Ilyes, 02/11/2026 : la fiche du match, usePucesBola). La carte est un
// bouton nommé : ses titres sont dits dans son nom (« Ilyes, MVP »), le nom
// du bouton couvrant celui des puces.
// Sur le terrain d'un brouillon (l'admin, 24/11/2026), la carte d'un joueur
// qui a répondu lui-même « Je viens » porte une pastille verte cochée sur son
// coin haut droit (`vient`) ; un joueur posé sans avoir répondu n'en a pas.

import { useMemo } from "react";
import { Check, Plus, X } from "lucide-react";
import { useSeason } from "@/components/sfl/season-provider";
import { CADRE_H, Pastille } from "@/components/sfl/matchs/feuille-de-match";
import { SolTerrain } from "@/components/sfl/matchs/sol-terrain";
import { placerTerrain, VUE_PLACES } from "@/lib/sfl/places-terrain";
import { projeter, TERRAIN, vue as vueDe, type Vue } from "@/lib/sfl/terrain-vu";
import { cn } from "@/lib/utils";
import type { BoostType } from "@/lib/sfl/engine";
import { PucesTitres } from "@/components/sfl/puces-titres";
import { NOM_PUCE } from "@/lib/sfl/puces-titres";

export interface Occupant {
  cle: string;
  nom: string;
  /** Invité sans réponse : sa carte attend, voilée, en pointillé. */
  enAttente?: boolean;
  /** Le temps qui lui reste pour répondre (« 71 h »), à côté de son prénom. */
  reste?: string;
  /** Ses titres du match, une fois attribués : ses puces (Bola : le MVP d'un match validé, rien d'autre). */
  titres?: readonly BoostType[];
  /** Il a répondu lui-même « Je viens » : une pastille verte cochée sur sa carte (le terrain d'un brouillon). */
  vient?: boolean;
}

const BLANC = { fond: "#f4f3ef", encre: "#0a0b0d" };
const NOIR = { fond: "#0a0b0d", encre: "#f4f3ef" };
const prenom = (nom: string) => nom.split(" ")[0];
/** Le vert de « complet » (globals.css, .stk--vert). */
const VERT = "#1fa055";

/** Une équipe seule (mode Team), sur tout le terrain : gardien, 2, 1, 2, 1 — en fractions (largeur, profondeur depuis le fond). */
const FORMATION: [number, number][] = [
  [0.5, 0.9],
  [0.27, 0.74],
  [0.73, 0.74],
  [0.5, 0.56],
  [0.22, 0.42],
  [0.78, 0.42],
  [0.5, 0.27],
];

/** La vue de la feuille de match, pour le mode Team. */
const VUE_EQUIPE = vueDe();
/** L'air autour du terrain et des cartes, dans le cadre. */
const MARGE = 12;

export function TerrainPlaces({
  places,
  occupants,
  moi,
  onPlus,
  onOccupant,
  retirable = false,
  hauteur = CADRE_H,
  unCamp = false,
}: {
  places: number;
  /** Dans l'ordre d'arrivée : l'organisateur d'abord. */
  occupants: Occupant[];
  /** Mon nom : ma carte est cerclée et dite « Toi ». */
  moi?: string;
  /** Toucher une place libre (son rang, et si elle est devant, côté clair) ; sans, les + ne se touchent pas. */
  onPlus?: (i: number, devant: boolean) => void;
  onOccupant?: (o: Occupant) => void;
  /** Toucher une carte (autre que la mienne) la retire : une petite croix le montre. */
  retirable?: boolean;
  /** La hauteur du cadre, pour le mode Team ; deux équipes : le cadre épouse ce qu'il montre. */
  hauteur?: number;
  /** Une seule équipe (mode Team) : toutes les places devant, côté blanc. */
  unCamp?: boolean;
}) {
  const { allPlayers } = useSeason();
  const parNom = useMemo(() => new Map(allPlayers.map((p) => [p.name, p])), [allPlayers]);

  const { cases, vu, cadre, decalage } = useMemo(() => {
    if (unCamp) {
      const { l, h } = TERRAIN;
      const cases = FORMATION.slice(0, places).map(([fx, fy], i) => {
        const u = fx * l;
        const v = fy * h;
        return { i, chezMoi: true, u, v, etiquette: 112, ...projeter(u, v, 0, VUE_EQUIPE) };
      });
      return { cases, vu: VUE_EQUIPE, cadre: hauteur, decalage: 0 };
    }
    const d = placerTerrain(places);
    return { cases: d.places, vu: VUE_PLACES as Vue, cadre: d.bas - d.haut + MARGE * 2, decalage: MARGE - d.haut };
  }, [places, unCamp, hauteur]);

  const { l, h } = vu;
  const centre = projeter(l / 2, h / 2, 0, vu);
  const logo = { l: 46 * centre.k, h: projeter(l / 2, h / 2 + 23, 0, vu).y - projeter(l / 2, h / 2 - 23, 0, vu).y };
  const posees = cases.map((c) => ({ ...c, occupant: occupants[c.i] ?? null })).sort((a, b) => a.v - b.v);

  return (
    <div
      // --voile : la couleur du sol sous les joueurs, où se fond l'étiquette d'un invité.
      className="relative w-full overflow-hidden rounded-[22px] bg-[radial-gradient(120%_80%_at_50%_0%,#ffffff_0%,#e6e8e3_70%)] [--voile:#e9ebe6] dark:bg-[radial-gradient(120%_80%_at_50%_0%,#22252a_0%,#111214_70%)] dark:[--voile:#1b1d21]"
      style={{ height: cadre }}
    >
      <div className="absolute inset-x-0 top-0 bottom-0" style={{ transform: `translateY(${decalage}px)` }}>
        <SolTerrain ombres={posees.filter((c) => c.occupant)} vue={vu} />
        {/* Le même logo que la feuille : blanc sur la nuit, noir sur le papier. */}
        {["/bola/symbole-blanc.svg", "/bola/symbole-noir.svg"].map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- le même logo que la feuille
          <img
            key={src}
            src={src}
            alt=""
            aria-hidden
            className={cn("absolute", i === 0 ? "hidden dark:block" : "dark:hidden")}
            style={{
              left: `calc(50% - ${logo.l / 2}px)`,
              top: centre.y - logo.l / 2,
              width: logo.l,
              height: logo.l,
              transform: `scaleY(${logo.h / logo.l})`,
              opacity: 0.85,
            }}
          />
        ))}
        {posees.map(({ i, occupant, chezMoi, x, y, k, etiquette }) => {
          const onglet = chezMoi || unCamp ? BLANC : NOIR;
          const cestMoi = !!occupant && occupant.nom === moi;
          return (
            <div key={i} className="absolute size-0" style={{ left: `calc(50% + ${x}px)`, top: y }}>
              <div
                className="absolute bottom-0 left-0 flex flex-col items-center gap-1"
                style={{ transformOrigin: "50% 100%", transform: `translateX(-50%) scale(${k})` }}
              >
                {occupant ? (
                  <>
                    <button
                      type="button"
                      disabled={!onOccupant}
                      onClick={() => onOccupant?.(occupant)}
                      aria-label={
                        onOccupant && retirable && !cestMoi
                          ? `Retirer ${occupant.nom}`
                          : // Le nom du bouton couvre celui des puces : ses titres y sont dits.
                            [
                              occupant.nom,
                              occupant.enAttente && "invité",
                              occupant.vient && "a dit Je viens",
                              ...(occupant.titres ?? []).map((t) => NOM_PUCE[t]),
                            ]
                              .filter(Boolean)
                              .join(", ")
                      }
                      className={cn(
                        "relative flex rounded-[15px] transition-transform active:scale-95 disabled:active:scale-100",
                        cestMoi && "bg-[#0a0b0d] p-[3px] dark:bg-white",
                        occupant.enAttente && "border-[1.5px] border-dashed border-contraste/70 p-[2px]"
                      )}
                    >
                      <span className={cn("flex rounded-[12px]", cestMoi && "bg-white p-[2px] dark:bg-[#1b1d21]", occupant.enAttente && "opacity-45")}>
                        <Pastille player={parNom.get(occupant.nom)} nom={occupant.nom} cote={42} onglet={onglet} />
                      </span>
                      {retirable && onOccupant && !cestMoi && (
                        <span
                          aria-hidden
                          className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-[#0a0b0d] text-white shadow-[0_0_0_1.5px_rgba(255,255,255,0.3)]"
                        >
                          <X className="size-[10px]" strokeWidth={3.2} />
                        </span>
                      )}
                      {occupant.vient && !(retirable && onOccupant && !cestMoi) && <PastilleVient echelle={k} />}
                      <PucesTitres titres={occupant.titres ?? []} echelle={k} />
                    </button>
                    <span
                      className={cn(
                        "truncate rounded-full py-[2px] leading-[15px] shadow-[inset_0_0_0_1px_rgba(128,128,128,0.45)]",
                        // Quatre ou cinq par rang : l'étiquette se resserre pour garder le prénom.
                        etiquette < 64 ? "px-[4px] text-[10px]" : "px-[7px] text-[11px]"
                      )}
                      style={{
                        // Voilée mais opaque : les lignes du terrain ne passent pas au travers.
                        background: occupant.enAttente ? `color-mix(in srgb, ${onglet.fond} 72%, var(--voile))` : onglet.fond,
                        color: onglet.encre,
                        fontWeight: cestMoi ? 800 : 600,
                        maxWidth: etiquette,
                      }}
                    >
                      {cestMoi ? "Toi" : prenom(occupant.nom)}
                      {occupant.reste && <span className="font-medium tabular-nums opacity-60"> · {occupant.reste}</span>}
                    </span>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={!onPlus}
                      onClick={() => onPlus?.(i, chezMoi)}
                      aria-label="Ajouter un joueur"
                      className="grid size-[42px] place-items-center rounded-[10px] border-[1.5px] border-dashed border-contraste/45 bg-contraste/[0.06] text-contraste/80 transition-transform active:scale-95 disabled:opacity-50"
                    >
                      <Plus className="size-5" strokeWidth={2.4} />
                    </button>
                    <span className="h-[19px]" aria-hidden />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * « Je viens » : une pastille verte cochée, un peu au dehors du coin haut
 * droit de la carte. Elle garde à peu près sa taille à l'écran sur une carte
 * réduite au fond du terrain, comme les puces des titres. Elle déborde à
 * droite plus qu'en haut : une rangée n'est qu'à 5 px de l'étiquette de la
 * rangée de devant (places-terrain.ts), qu'elle ne doit pas toucher. La même
 * sur les équipes du 11 contre 11 (admin/journee/terrain-equipe.tsx).
 */
export function PastilleVient({ echelle }: { echelle: number }) {
  const d = Math.min(22, Math.max(15, 16 / (echelle || 1)));
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute z-[1] grid place-items-center rounded-full text-white"
      style={{
        width: d,
        height: d,
        top: -d * 0.1,
        right: -d * 0.3,
        background: VERT,
        boxShadow: `0 0 0 ${Math.max(1.5, d * 0.1)}px rgba(255,255,255,0.95), 0 0 0 ${Math.max(2, d * 0.1 + 0.75)}px rgba(0,0,0,0.2)`,
      }}
    >
      <Check style={{ width: d * 0.64, height: d * 0.64 }} strokeWidth={3.4} />
    </span>
  );
}
