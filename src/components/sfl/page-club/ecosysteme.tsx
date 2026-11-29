"use client";

// « Partout dans le club. » : l'écosystème Bola Club sur tous ses supports
// (Bola, 29/11/2026 : « tablettes, écrans… des socles, des petites scènes,
// minimaliste… transportable un peu partout et sur des échelles
// différentes »).
//
// Cinq petites scènes, chacune un support posé sur son socle sous une
// lumière douce : l'écran du club-house (scores, matchs à venir, joueur du
// mois), la borne de l'entrée (la Map vivante, map-vivante.tsx), la tablette
// du banc (la compo), l'ordinateur du bureau (le planning, une vraie capture)
// et deux téléphones (les cartes du joueur et du parent, de vraies
// captures). Les écrans du club-house et du banc sont composés ici, à la
// manière de l'app (palette Pelouse, titres Libre Caslon, chiffres Anton),
// à une taille fixe puis réduits à leur cadre (Ecran) : ils gardent leurs
// proportions à toutes les tailles.
//
// Rien ne bouge : des images, pas des outils. Textes dans
// lib/sfl/page-club.ts (ECOSYSTEME_CLUB).

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Ecusson } from "@/components/sfl/equipe/ecusson";
import type { Blason } from "@/lib/sfl/blason";
import { ECOSYSTEME_CLUB, ORDINATEUR_CLUB, ROLES_CLUB, type CaptureClub } from "@/lib/sfl/page-club";
import { cn } from "@/lib/utils";
import { MapVivante } from "./map-vivante";

export const BLASON: Blason = { forme: "ecu", motif: "parti", couleurs: ["#0E4D32", "#F4F3EF", "#A7ADB4"], embleme: "initiales" };
export const ADV: Record<string, Blason> = {
  OT: { forme: "pointe", motif: "bande", couleurs: ["#F2F0EA", "#1A1B1E", "#8F949A"], embleme: "initiales" },
  AE: { forme: "rond", motif: "rayures", couleurs: ["#1B2A4A", "#E9E6DE", "#B9A46A"], embleme: "initiales" },
  UM: { forme: "blason", motif: "coupe", couleurs: ["#7A1F24", "#F2EFE8", "#C9CCD1"], embleme: "initiales" },
  EF: { forme: "ecu", motif: "chevron", couleurs: ["#0F3B5C", "#F4F3EF", "#D4B25C"], embleme: "initiales" },
  RE: { forme: "ovale", motif: "uni", couleurs: ["#16161A", "#F4F3EF", "#B0B4BA"], embleme: "initiales" },
};
const PELOUSE = "#3fcb74";
const FOND_APP = "linear-gradient(170deg, #12301f 0%, #0a1a11 60%, #07120c 100%)";

/** Un écran composé à `largeur` × `hauteur` px, réduit à la largeur de son cadre. */
export function Ecran({ largeur, hauteur, children, className }: { largeur: number; hauteur: number; children: ReactNode; className?: string }) {
  const cadre = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(0);
  useEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const mesure = () => setEchelle(el.clientWidth / largeur);
    mesure();
    const ro = new ResizeObserver(mesure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [largeur]);
  return (
    <div ref={cadre} className={cn("relative overflow-hidden", className)} style={{ aspectRatio: `${largeur} / ${hauteur}` }}>
      {echelle > 0 && (
        <div className="absolute top-0 left-0 origin-top-left" style={{ width: largeur, height: hauteur, transform: `scale(${echelle})` }}>
          {children}
        </div>
      )}
    </div>
  );
}

/** Une capture de l'app, à sa taille. */
function Capture({ c, className }: { c: CaptureClub; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={c.src} alt={c.lue} width={c.largeur} height={c.hauteur} loading="lazy" decoding="async" draggable={false} className={cn("block h-auto w-full select-none", className)} />
  );
}

/* ------------------------------ les écrans ------------------------------ */

const A_VENIR = [
  { jour: "Sam 14 h", cat: "U13", adv: "AS Exemple", sigle: "AE", maison: true },
  { jour: "Sam 16 h 30", cat: "U17", adv: "US Modèle", sigle: "UM", maison: false },
  { jour: "Dim 11 h", cat: "Féminines", adv: "Étoile Factice", sigle: "EF", maison: false },
  { jour: "Dim 15 h", cat: "Seniors", adv: "Olympique Témoin", sigle: "OT", maison: true },
];

/** L'écran du club-house : 1280 × 720. */
function EcranClubHouse() {
  return (
    <div className="flex h-full w-full flex-col gap-7 p-12 text-[#f3f3ef]" style={{ background: FOND_APP }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Ecusson initiales="FCD" fond="noir" blason={BLASON} taille={64} />
          <div className="flex flex-col">
            <span className="club-titre text-[44px] leading-none">FC Démo</span>
            <span className="mt-1 text-[17px] font-semibold text-white/55">Stade municipal · ce week-end</span>
          </div>
        </div>
        <span className="font-display text-[44px] leading-none text-white/80 tabular-nums">18:42</span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[1.15fr_1fr] gap-6">
        <div className="flex flex-col gap-6">
          <div className="rounded-[26px] bg-white/[0.06] p-7">
            <p className="text-[14px] font-bold tracking-[0.2em] text-white/45 uppercase">Dernier résultat · Seniors</p>
            <div className="mt-5 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Ecusson initiales="FCD" fond="noir" blason={BLASON} taille={72} />
                <span className="text-[22px] font-bold">FC Démo</span>
              </div>
              <span className="font-display text-[92px] leading-none tabular-nums">3 – 1</span>
              <div className="flex items-center gap-4">
                <span className="text-[22px] font-bold text-white/70">Olymp. Témoin</span>
                <Ecusson initiales="OT" fond="blanc" blason={ADV.OT} taille={72} />
              </div>
            </div>
            <p className="mt-5 text-[17px] font-semibold" style={{ color: PELOUSE }}>
              Troisième victoire de suite
            </p>
          </div>
          <div className="flex-1 rounded-[26px] bg-white/[0.06] p-7">
            <p className="text-[14px] font-bold tracking-[0.2em] text-white/45 uppercase">À venir</p>
            <div className="mt-3 divide-y divide-white/[0.08]">
              {A_VENIR.map((m) => (
                <div key={m.cat + m.jour} className="flex items-center gap-4 py-3">
                  <span className="w-[120px] shrink-0 text-[18px] font-bold text-white/60">{m.jour}</span>
                  <span className="w-[130px] shrink-0 text-[20px] font-bold">{m.cat}</span>
                  <Ecusson initiales={m.sigle} fond="blanc" blason={ADV[m.sigle]} taille={36} />
                  <span className="min-w-0 flex-1 truncate text-[19px] font-semibold text-white/85">{m.adv}</span>
                  <span className={cn("rounded-full px-3 py-1 text-[14px] font-bold", m.maison ? "bg-white text-[#0a0b0d]" : "bg-white/10 text-white/70")}>{m.maison ? "à la maison" : "extérieur"}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-[26px] bg-[#1d3b2a]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/club/joueurs/u11.webp" alt="" loading="lazy" className="absolute inset-0 size-full object-cover object-[50%_25%]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
          <div className="absolute inset-x-7 bottom-7">
            <p className="text-[14px] font-bold tracking-[0.2em] text-white/60 uppercase">Joueur du mois · U13</p>
            <div className="mt-2 flex items-end justify-between">
              <span className="club-titre text-[52px] leading-none">Timéo Aubrac</span>
              <span className="font-display text-[76px] leading-none">73</span>
            </div>
            <p className="mt-2 text-[17px] font-semibold text-white/70">5 buts en novembre · +3 depuis septembre</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const COMPO = [
  { p: "Basile", n: 71, x: 50, y: 88 },
  { p: "Eliott", n: 68, x: 18, y: 66 },
  { p: "Maël", n: 70, x: 50, y: 70 },
  { p: "Noé", n: 69, x: 82, y: 66 },
  { p: "Marius", n: 72, x: 32, y: 45 },
  { p: "Gaspard", n: 71, x: 68, y: 45 },
  { p: "Côme", n: 71, x: 25, y: 20 },
  { p: "Timéo", n: 73, x: 75, y: 20 },
];
const BANC = [
  { p: "Lubin", min: 12 },
  { p: "Léandre", min: 20 },
  { p: "Aloïs", min: 8 },
  { p: "Malo", min: 0 },
];

/** La compo du banc : 1180 × 820. */
function EcranCompo() {
  return (
    <div className="flex h-full w-full gap-8 p-10 text-[#f3f3ef]" style={{ background: FOND_APP }}>
      <div className="relative h-full flex-[1.25] overflow-hidden rounded-[28px]" style={{ background: "repeating-linear-gradient(180deg, #2f9a57 0 70px, #2b8f51 70px 140px)" }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          <g fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.5" vectorEffect="non-scaling-stroke">
            <rect x="4" y="3" width="92" height="94" />
            <line x1="4" y1="50" x2="96" y2="50" />
            <circle cx="50" cy="50" r="9" />
            <rect x="28" y="82" width="44" height="15" />
            <rect x="28" y="3" width="44" height="15" />
          </g>
        </svg>
        {COMPO.map((j) => (
          <div key={j.p} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5" style={{ left: `${j.x}%`, top: `${j.y}%` }}>
            <span className="grid size-[64px] place-items-center rounded-[14px] bg-[#0a0b0d] font-display text-[30px] leading-none shadow-[0_6px_16px_rgba(0,0,0,0.35)]">{j.n}</span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[15px] font-bold text-[#0a0b0d]">{j.p}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-6">
        <div>
          <p className="text-[15px] font-bold tracking-[0.2em] text-white/45 uppercase">U13 · samedi 14 h</p>
          <p className="club-titre mt-2 text-[46px] leading-none">FC Démo – AS Exemple</p>
          <p className="mt-3 text-[19px] font-semibold text-white/60">12 viennent sur 14 · 3-3-1</p>
        </div>
        <div className="rounded-[24px] bg-white/[0.06] p-6">
          <p className="text-[15px] font-bold tracking-[0.2em] text-white/45 uppercase">Sur le banc · temps de jeu</p>
          <div className="mt-4 flex flex-col gap-4">
            {BANC.map((b) => (
              <div key={b.p} className="flex items-center gap-4">
                <span className="w-[100px] shrink-0 text-[19px] font-bold">{b.p}</span>
                <span className="h-3 flex-1 overflow-hidden rounded-full bg-white/10">
                  <span className="block h-full rounded-full" style={{ width: `${(b.min / 25) * 100}%`, background: PELOUSE }} />
                </span>
                <span className="w-[60px] text-right font-display text-[24px] tabular-nums">{b.min}′</span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-auto flex gap-3">
          <span className="flex h-16 flex-1 items-center justify-center rounded-full bg-white text-[19px] font-bold text-[#0a0b0d]">Faire entrer Lubin</span>
          <span className="flex h-16 w-[150px] items-center justify-center rounded-full bg-white/10 text-[19px] font-bold">34:12</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ les supports ----------------------------- */

const VERRE = "shadow-[0_0_0_1px_rgba(255,255,255,0.07),0_40px_70px_-30px_rgba(0,0,0,0.8)]";

/** Le socle : un bloc mat, sa face du dessus éclairée, son ombre au sol. */
function Socle({ className, haut = 22 }: { className?: string; haut?: number }) {
  return (
    <div aria-hidden className={cn("relative mx-auto", className)}>
      <div className="h-[10px] rounded-t-[6px] bg-gradient-to-b from-[#3a3d3a] to-[#2a2c2a]" />
      <div className="rounded-b-[4px] bg-gradient-to-b from-[#1c1e1c] to-[#121312]" style={{ height: haut }} />
      <div className="absolute inset-x-[-12%] -bottom-4 h-6 rounded-[50%] bg-black/60 blur-xl" />
    </div>
  );
}

/** Une petite scène : une lumière, un support, son socle, puis le lieu. */
function Scene({ lieu, phrase, children, className, cadre }: { lieu: string; phrase: string; children: ReactNode; className?: string; cadre?: string }) {
  return (
    <figure className={cn("relative flex flex-col overflow-hidden rounded-[28px] bg-[#0d0e0d] ring-1 ring-white/[0.06]", className)}>
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_38%,rgba(255,255,255,0.09),transparent_70%)]" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-[#161816]" />
      <div className={cn("relative flex flex-1 items-end justify-center px-6 pt-10 pb-2 min-[960px]:px-10 min-[960px]:pt-14", cadre)}>{children}</div>
      <figcaption className="relative px-6 pt-6 pb-6 min-[960px]:px-8 min-[960px]:pb-8">
        <p className="text-[11px] font-bold tracking-[0.22em] text-white/50 uppercase">{lieu}</p>
        <p className="mt-1.5 text-[clamp(15px,4vw,18px)] leading-snug font-semibold text-white/80">{phrase}</p>
      </figcaption>
    </figure>
  );
}

function Tele() {
  return (
    <div className="flex w-full max-w-[640px] flex-col items-center">
      <div className={cn("w-full rounded-[14px] bg-[#050505] p-[7px]", VERRE)}>
        <Ecran largeur={1280} hauteur={720} className="rounded-[8px]">
          <EcranClubHouse />
        </Ecran>
      </div>
      <div aria-hidden className="h-6 w-[6px] bg-gradient-to-b from-[#2a2c2a] to-[#1a1b1a]" />
      <Socle className="w-[46%]" haut={14} />
    </div>
  );
}

function Borne() {
  return (
    <div className="flex w-[min(62%,260px)] flex-col items-center">
      <div className={cn("w-full rounded-[18px] bg-[#050505] p-[8px]", VERRE)}>
        <MapVivante lue={ECOSYSTEME_CLUB.scenes.entree.phrase} className="rounded-[11px]" />
      </div>
      <div aria-hidden className="h-10 w-[22%] bg-gradient-to-b from-[#2a2c2a] to-[#161716]" />
      <Socle className="w-[70%]" haut={16} />
    </div>
  );
}

function Tablette() {
  return (
    <div className="flex w-full max-w-[460px] flex-col items-center">
      <div className={cn("w-full rounded-[26px] bg-[#0b0b0d] p-[11px]", VERRE)}>
        <Ecran largeur={1180} hauteur={820} className="rounded-[16px]">
          <EcranCompo />
        </Ecran>
      </div>
      {/* Le pied incliné de la tablette. */}
      <div aria-hidden className="h-7 w-[30%] [clip-path:polygon(18%_0,82%_0,100%_100%,0_100%)] bg-gradient-to-b from-[#2c2e2c] to-[#1a1b1a]" />
      <Socle className="w-[50%]" haut={10} />
    </div>
  );
}

function Ordinateur() {
  return (
    <div className="flex w-full max-w-[720px] flex-col items-center">
      <div className={cn("w-[92%] rounded-t-[16px] bg-[#16171a] p-[8px] pb-[12px]", VERRE)}>
        <Capture c={ORDINATEUR_CLUB.capture} className="rounded-[4px]" />
      </div>
      <div aria-hidden className="relative h-[12px] w-full rounded-b-[14px] bg-gradient-to-b from-[#3a3b3f] to-[#161719]">
        <div className="absolute top-0 left-1/2 h-[4px] w-[16%] -translate-x-1/2 rounded-b-[6px] bg-[#0e0f11]" />
      </div>
      <Socle className="mt-3 w-[70%]" haut={12} />
    </div>
  );
}

function Telephones() {
  const joueur = ROLES_CLUB.roles[0].carte;
  const parent = ROLES_CLUB.roles[1].carte;
  return (
    <div className="flex w-full max-w-[420px] flex-col items-center">
      <div className="flex items-end justify-center gap-[6%]">
        {[joueur, parent].map((c, i) => (
          <div key={c.src} className={cn("w-[40%] rounded-[30px] bg-[#0b0b0d] p-[6px]", VERRE, i === 1 && "mb-6")}>
            <Capture c={c} className="rounded-[24px]" />
          </div>
        ))}
      </div>
      <Socle className="mt-1 w-[78%]" haut={14} />
    </div>
  );
}

export function Ecosysteme() {
  const s = ECOSYSTEME_CLUB.scenes;
  return (
    <div className="grid gap-4 min-[960px]:grid-cols-3 min-[960px]:gap-5">
      <Scene {...s.clubHouse} className="min-[960px]:col-span-2">
        <Tele />
      </Scene>
      <Scene {...s.entree} className="min-[960px]:row-span-2">
        <Borne />
      </Scene>
      <Scene {...s.banc}>
        <Tablette />
      </Scene>
      <Scene {...s.poche}>
        <Telephones />
      </Scene>
      <Scene {...s.bureau} className="min-[960px]:col-span-3" cadre="min-[960px]:pt-16">
        <Ordinateur />
      </Scene>
    </div>
  );
}
