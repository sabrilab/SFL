"use client";

// Ce que les écrans du mode histoire ont en commun (./histoire.tsx, ./compte.tsx) : les icônes, les pièces, la feuille claire
// posée au milieu de l'écran, et la fiche de ta carte. Les styles « his-… » sont dans histoire.tsx.

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { noteDe, statsDe } from "@/lib/jeu/aventure/progression.js";
import type { FicheJoueur } from "./diffusion";
import type { Progression } from "./histoire";

export const nombre = (n: number) => Math.round(n).toLocaleString("fr-FR");

// ── les icônes (même trait que tactile.tsx) ──
const trait = { fill: "none", stroke: "currentColor", strokeWidth: 2.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const ICONES: Record<string, ReactNode> = {
  passe: <path d="M8 8l18 18M26 8 8 26" {...trait} strokeWidth={3} />,
  tir: <circle cx="17" cy="17" r="10" {...trait} strokeWidth={3} />,
  sprint: <path d="M8 8l9 9-9 9M18 8l9 9-9 9" {...trait} strokeWidth={3.2} />,
  saut: <path d="M17 28V8M8 16l9-9 9 9" {...trait} strokeWidth={3} />,
  piquer: <path d="M17 6v20M8 18l9 9 9-9" {...trait} strokeWidth={3} />,
  tete: <><circle cx="17" cy="20" r="7" {...trait} /><circle cx="17" cy="7" r="3.4" fill="currentColor" /></>,
  genou: <><path d="M10 5v11l11 3-2 10" {...trait} strokeWidth={3} /><circle cx="26" cy="12" r="3.4" fill="currentColor" /></>,
  poitrine: <><path d="M9 28V13c0-3 3-5 8-5s8 2 8 5v15" {...trait} /><circle cx="17" cy="17" r="3.4" fill="currentColor" /></>,
  equilibre: <><path d="M5 26h15c4 0 6-3 6-6" {...trait} strokeWidth={3} /><circle cx="24" cy="12" r="3.4" fill="currentColor" /></>,
  geste: <path d="M26 12A10 10 0 1 0 27 19M27 6v7h-7" {...trait} strokeWidth={3} />,
  ballon: <><circle cx="17" cy="17" r="11" {...trait} strokeWidth={2.4} /><path d="M17 12.500l4.300 3.100-1.600 5h-5.400l-1.600-5zM17 12.500V6.300M21.300 15.600l5.900-1.900M19.700 20.600l3.600 5M14.300 20.600l-3.600 5M12.700 15.600l-5.900-1.900" {...trait} strokeWidth={1.8} /></>,
  main: <><circle cx="17" cy="10.500" r="6" {...trait} strokeWidth={2.4} /><path d="M5 21.500c3.500-1.500 5.500-.500 7.500 1h5.500c2 0 2 3 0 3h-4M18.500 23.500l6-3.500c2.300-1.200 4 1 2.300 2.700-3.500 3.600-6.300 6.300-11.300 6.300-4 0-6-1.500-10.500-1.500" {...trait} strokeWidth={2.2} /></>,
  fouille: <path d="M11 20V10a2.100 2.100 0 0 1 4.200 0v6.500M15.200 16V7.200a2.100 2.100 0 0 1 4.200 0V16M19.400 16V8.800a2.100 2.100 0 0 1 4.200 0V17.500M23.600 17v-4a2.100 2.100 0 0 1 4.200 0v8c0 5.200-3.600 8.800-8.800 8.800-4 0-6.300-1.600-8.300-4.700l-4.300-6.400c-1.400-2.300 1.500-4.100 3.200-2.300L11 18.500" {...trait} strokeWidth={2.2} />,
  album: <path d="M7 7h8v8H7zM19 7h8v8h-8zM7 19h8v8H7zM19 19h8v8h-8z" {...trait} strokeWidth={2.4} />,
  sac: <path d="M9 13h16l2 15H7zM12.500 13V10.500a4.500 4.500 0 0 1 9 0V13" {...trait} strokeWidth={2.4} />,
  maillot: <path d="M12 6 5 10l3 6 3-1v13h12V15l3 1 3-6-7-4c-1 2-3 3-5 3s-4-1-5-3z" {...trait} strokeWidth={2.3} />,
  crampons: <path d="M5 11v11h21c3 0 4-5-1-6-4-1-7-3-9-7l-3 3c-3 1-6 1-8-1zM9 22v4M15 22v4M22 22v4" {...trait} strokeWidth={2.2} />,
  fermer: <path d="M9 9l16 16M25 9 9 25" {...trait} strokeWidth={3} />,
  carte: <><rect x="9" y="4.5" width="16" height="25" rx="3" {...trait} strokeWidth={2.4} /><path d="M13 23h8" {...trait} strokeWidth={2.4} /></>,
  ciel: <path d="M5 15c0-6 5-10 12-10s12 4 12 10M5 15l12 14L29 15M5 15h24" {...trait} strokeWidth={2.2} />,
  camera: <><path d="M5 12V7a2 2 0 0 1 2-2h5M22 5h5a2 2 0 0 1 2 2v5M29 22v5a2 2 0 0 1-2 2h-5M12 29H7a2 2 0 0 1-2-2v-5" {...trait} /><circle cx="17" cy="17" r="4.5" {...trait} /></>,
  piece: <><circle cx="17" cy="17" r="11" {...trait} strokeWidth={2.4} /><path d="M20 11a7 7 0 1 0 0 12" {...trait} strokeWidth={2.4} /></>,
  // le symbole BOLA (public/jeu/plateau/symbole-blanc.svg), ramené aux 34 des autres
  bola: <path transform="scale(.0664)" d="M451.133,255.531c0-108.009-87.559-195.567-195.567-195.567S60,147.522,60,255.531s87.558,195.566,195.566,195.566c8.771,0,17.407-.577,25.872-1.696-57.091-9.652-100.572-59.334-100.572-119.17,0-66.753,54.113-120.867,120.866-120.867s120.867,54.114,120.867,120.867c0,12.206-1.81,23.99-5.175,35.098,21.275-31.301,33.707-69.097,33.707-109.797Z" fill="currentColor" />,
};
export const Icone = ({ nom, className }: { nom: string; className?: string }) => (
  <svg viewBox="0 0 34 34" className={cn("h-full w-full", className)} aria-hidden>
    {ICONES[nom]}
  </svg>
);
export const Pieces = ({ n, className }: { n: number | string; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1 tabular-nums", className)}>
    <span className="inline-block h-[1.15em] w-[1.15em]"><Icone nom="piece" /></span>
    {n}
  </span>
);

/** Une grande feuille claire au milieu de l'écran (choix du pays, fin de mission, ta carte). */
export function Feuille({ children, large, onFermer }: { children: ReactNode; large?: boolean; onFermer?: () => void }) {
  return (
    <div className="his-voile pointer-events-auto absolute inset-0 z-10 flex items-center justify-center bg-black/45 p-3" onPointerDown={(e) => e.stopPropagation()}>
      <div className={cn("his-feuille relative max-h-full overflow-y-auto rounded-[26px] bg-[#f6f5f1] p-5 text-[#111113] landscape:p-6", large ? "w-[min(96vw,720px)]" : "w-[min(94vw,440px)]")}>
        {children}
        {onFermer && <button aria-label="Fermer" onClick={onFermer} className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/[.06]"><span className="h-5 w-5"><Icone nom="fermer" /></span></button>}
      </div>
    </div>
  );
}

/** Ta carte dans l'histoire : reliée au compte Bola, ton vrai nom, ton vrai poste, ton vrai numéro. */
export const ficheDe = (p: Progression, nom: string): FicheJoueur => {
  const v = Object.fromEntries((statsDe(p) as { nom: string; v: number }[]).map((s) => [s.nom, s.v]));
  return { nom, niveau: noteDe(p) - 49, grade: "Or", note: noteDe(p), e: 0, role: "A", poste: p.carte?.poste ?? "AT", numero: p.carte?.numero ?? 10, stats: v as FicheJoueur["stats"] };
};
