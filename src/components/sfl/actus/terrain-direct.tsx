"use client";

// Le terrain du match en direct, couché dans la largeur du téléphone (Bola,
// 25/12/2026 : « un visu du terrain avec les joueurs, leur nombre de passes D et tout
// ça », le classement juste en dessous). Celui des Actus (carte-journee.tsx) est
// debout et prend l'écran entier : ici, les Noirs à gauche et les Blancs à droite,
// comme le score au-dessus, et les premières places du classement restent à l'écran.
//
// Une équipe par moitié, sa défense près de son but, son attaque vers le rond, les
// deux rangs décalés pour qu'aucune étiquette ne touche une carte. Le même gazon et
// la même craie que les autres terrains (globals.css, --gazon-*), en légère
// perspective, calculée ici : le terrain est dessiné dans un cadre de 366 × H, les
// cartes sont posées dessus en pourcentage de sa largeur.

import { useId } from "react";
import { CarteDe, MiniCarte } from "@/components/sfl/mini-carte";
import { PucesTitres } from "@/components/sfl/puces-titres";
import { useSeason } from "@/components/sfl/season-provider";
import { useTitresDuJour } from "@/hooks/use-titres-du-jour";
import type { JoueurDirect, MatchDirect } from "@/lib/sfl/direct-finale";
import type { Player } from "@/lib/sfl/engine";
import { FINALE } from "@/lib/sfl/finale";
import { MAILLOTS } from "@/lib/sfl/maillots";

const L = 366;
/** La carte debout, et ce qu'elle prend avec son étiquette, à l'échelle 1. */
const CARTE = 45;
const PAS = 97;
/** Le bord du fond, sous le haut des premières cartes ; le recul du fond (sa largeur sur celle de devant). */
const FOND = 34;
const RECUL = 1.13;
/** Les pieds du premier rang, et l'air sous ceux du dernier. */
const PREMIER = 86;
const DEVANT = 16;
const PHI = (1 + Math.sqrt(5)) / 2;

/** Du but vers l'avant : défense, milieu, attaque (le premier poste de la fiche). */
function avancee(poste: string | undefined): number {
  const p = (poste ?? "").split("/")[0].trim().toUpperCase();
  if (p === "G" || p === "GB") return 0;
  if (p.startsWith("D") || p === "LAT" || p === "MD") return 1;
  if (p === "MDC") return 1.5;
  if (p.startsWith("A") || p === "BU") return 3;
  return 2;
}

interface Pose {
  x: JoueurDirect;
  camp: 0 | 1;
  player: Player | undefined;
  /** Sur le terrain : 0 → 1 de gauche à droite, puis du fond vers l'avant. */
  u: number;
  v: number;
}

function placer(match: MatchDirect, trouver: (nom: string) => Player | undefined) {
  const camps = match.joueurs.map((camp) => camp.map((x) => ({ x, player: trouver(x.nom) })).sort((a, b) => avancee(a.player?.poste) - avancee(b.player?.poste)));
  // À nombre pair (4, 6), les deux rangs seraient côte à côte : l'avant descend d'un demi-rang.
  const demi = (c: unknown[]) => (c.length % 2 ? 0 : 0.5);
  const rangs = Math.max(3, ...camps.map((c) => Math.ceil(c.length / 2) + demi(c)));
  const poses: Pose[] = camps.flatMap((c, camp) => {
    const arriere = Math.ceil(c.length / 2);
    return c.map((j, i): Pose => {
      const devant = i >= arriere;
      const n = devant ? c.length - arriere : arriere;
      const rang = (devant ? i - arriere + demi(c) : i) + (rangs - n - demi(c)) / 2;
      const u = devant ? 0.345 : 0.125;
      // La profondeur où ses pieds tombent à la hauteur de son rang.
      const y = PREMIER + rang * PAS - FOND;
      return { ...j, camp: camp as 0 | 1, u: camp ? 1 - u : u, v: (y * RECUL) / (profondeur(rangs) + y * (RECUL - 1)) };
    });
  });
  return { poses, rangs };
}

/** La hauteur du terrain à l'écran, du bord du fond à celui de devant. */
const profondeur = (rangs: number) => PREMIER + (rangs - 1) * PAS + DEVANT - FOND;

export function TerrainDirect({ match, points }: { match: MatchDirect; points: (x: JoueurDirect, camp: 0 | 1) => React.ReactNode }) {
  const id = useId().replace(/:/g, "");
  const { allPlayers } = useSeason();
  const titresDe = useTitresDuJour(FINALE.j);
  const { poses, rangs } = placer(match, (nom) => allPlayers.find((p) => p.name.toLowerCase() === nom.trim().toLowerCase()));
  const h = FOND + profondeur(rangs) + 8;
  /** Un point du terrain dans le cadre ; k : l'échelle de ce qui s'y tient debout. */
  const vu = (u: number, v: number) => {
    const k = 1 / (RECUL - (RECUL - 1) * v);
    return { x: L / 2 + (u - 0.5) * (L - 8) * k, y: FOND + profondeur(rangs) * v * k, k };
  };
  const trace = (pts: [number, number][], ferme = true) =>
    pts.map(([u, v], i) => `${i ? "L" : "M"}${vu(u, v).x.toFixed(1)} ${vu(u, v).y.toFixed(1)}`).join("") + (ferme ? "Z" : "");
  const arc = (cu: number, cv: number, r: number, de: number, a: number): [number, number][] =>
    Array.from({ length: 33 }, (_, i) => {
      const t = ((de + ((a - de) * i) / 32) * Math.PI) / 180;
      return [cu + (r * Math.cos(t)) / 1.55, cv + r * Math.sin(t)];
    });
  const coin = vu(0, 1);
  const centre = vu(0.5, 0.5);
  return (
    <div className="relative w-full" style={{ height: h }}>
      <svg aria-hidden viewBox={`0 0 ${L} ${h}`} preserveAspectRatio="none" className="absolute inset-0 size-full" overflow="visible">
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--gazon-haut)", stopOpacity: "var(--gazon-haut-a)" }} />
            <stop offset="1" style={{ stopColor: "var(--gazon-bas)", stopOpacity: "var(--gazon-bas-a)" }} />
          </linearGradient>
          <radialGradient id={`${id}o`}>
            <stop offset="0" stopColor="#000" stopOpacity="0.5" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x={coin.x + 2} y={coin.y - 6} width={L - 2 * coin.x - 4} height={14} rx={6} style={{ fill: "var(--gazon-bord)", fillOpacity: "var(--gazon-bord-a)" }} />
        <path d={trace([[0, 0], [1, 0], [1, 1], [0, 1]])} fill={`url(#${id}f)`} stroke={`url(#${id}f)`} strokeWidth={8} strokeLinejoin="round" />
        <g fill="rgba(255,255,255,0.07)">
          {[0, 2, 4, 6].map((i) => (
            <path key={i} d={trace([[i / 8, 0], [(i + 1) / 8, 0], [(i + 1) / 8, 1], [i / 8, 1]])} />
          ))}
        </g>
        <g fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth={1.6} strokeLinejoin="round" vectorEffect="non-scaling-stroke">
          <path d={trace([[0.025, 0.04], [0.975, 0.04], [0.975, 0.96], [0.025, 0.96]])} />
          <path d={trace([[0.5, 0.04], [0.5, 0.96]], false)} />
          <path d={trace(arc(0.5, 0.5, 0.17, 0, 360))} />
          <path d={trace([[0.025, 0.27], ...arc(0.025, 0.5, 0.23, -90, 90), [0.025, 0.73]], false)} />
          <path d={trace([[0.975, 0.27], ...arc(0.975, 0.5, 0.23, 270, 90), [0.975, 0.73]], false)} />
        </g>
        {poses.map(({ x, u, v }) => {
          const p = vu(u, v);
          return <ellipse key={x.nom} cx={p.x} cy={p.y - 14} rx={30 * p.k} ry={9 * p.k} fill={`url(#${id}o)`} />;
        })}
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/bola/symbole-blanc.svg" alt="" aria-hidden className="absolute size-7 -translate-x-1/2 -translate-y-1/2 opacity-85" style={{ left: "50%", top: centre.y, transform: "scaleY(0.86)" }} />
      {poses
        .sort((a, b) => a.v - b.v)
        .map(({ x, camp, player, u, v }) => {
          const p = vu(u, v);
          const maillot = camp ? MAILLOTS.Blancs : MAILLOTS.Noirs;
          const faits = [x.buts > 0 && `${x.buts}B`, x.passes > 0 && `${x.passes}P`].filter(Boolean).join(" ");
          return (
            <div key={x.nom} className="absolute size-0" style={{ left: `${(p.x / L) * 100}%`, top: p.y }}>
              <div className="absolute bottom-0 left-0 flex flex-col items-center" style={{ transformOrigin: "50% 100%", transform: `translateX(-50%) scale(${p.k})` }}>
                <div className="relative flex" style={{ height: CARTE * PHI }}>
                  {player ? (
                    <MiniCarte player={player} size={CARTE / 254} onglet={{ fond: maillot.fond, encre: maillot.encre }} maillot={maillot.nom} vertical detail={faits ? `${x.buts} B · ${x.passes} P` : undefined} />
                  ) : (
                    <CarteDe name={x.nom} size={CARTE / 254} />
                  )}
                  {!x.extra && <PucesTitres titres={titresDe(x.nom, [...match.equipes])} echelle={p.k} />}
                  {points(x, camp)}
                </div>
                <span
                  className="mt-[3px] flex max-w-[104px] items-center gap-[5px] rounded-full px-[7px] py-[2px] text-legende leading-[13px] font-semibold whitespace-nowrap shadow-[inset_0_0_0_1px_rgba(128,128,128,0.45)]"
                  style={{ background: maillot.fond, color: maillot.encre }}
                >
                  <span className="min-w-0 truncate">{x.nom.split(" ")[0]}</span>
                  {faits && <span className="shrink-0 font-bold tabular-nums">{faits}</span>}
                </span>
              </div>
            </div>
          );
        })}
    </div>
  );
}
