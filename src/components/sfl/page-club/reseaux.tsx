"use client";

// « Les réseaux du club » : les visuels que Bola Club fabrique tout seul
// (Bola, 29/11/2026 : « générer des templates spécifiques… que le club
// pourra publier sur les réseaux sociaux : victoires, défaites, enfin toutes
// les choses que les grands clubs font sur Facebook, Instagram »).
//
// Chaque visuel est un gabarit nourri par un fait de l'app : la feuille de
// match close (victoire, défaite), le mois fini (joueur du mois), le
// week-end planifié (affiche, story du jour de match), les scores du
// dimanche (résultats). Le blason, les couleurs et le nom viennent du club ;
// le titre est en Libre Caslon (club-titre), les chiffres en Anton
// (font-display), la palette est celle de l'app (Pelouse, le rouge rare pour
// la défaite seulement).
//
// Les gabarits sont composés à leur taille de publication (1080 × 1350,
// 1080 × 1080, 1080 × 1920) puis réduits à leur cadre (Ecran, ecosysteme.tsx).
// Leurs photos sont dans public/club/reseaux/ (prompts Seedream 5.5 dans les
// fichiers du projet, bola-club-landing/reseaux/) ; tant qu'une photo
// manque, le gabarit prend un portrait du haut de page, ou son fond seul.
// Textes dans lib/sfl/page-club.ts (RESEAUX_CLUB).

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Ecusson } from "@/components/sfl/equipe/ecusson";
import { RESEAUX_CLUB } from "@/lib/sfl/page-club";
import { cn } from "@/lib/utils";
import { ADV, BLASON, Ecran } from "./ecosysteme";

const PELOUSE = "#3fcb74";
const ROUGE = "#ff5a5f";
const BLANC = "#f3f3ef";

/** Une photo de fond : la première source qui charge, sinon rien (le fond du gabarit reste). */
function Fond({ sources, className }: { sources: readonly string[]; className?: string }) {
  const [i, setI] = useState(0);
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setI((n) => n + 1);
  }, [i]);
  if (i >= sources.length) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={img} key={sources[i]} src={sources[i]} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setI((n) => n + 1)} className={cn("absolute inset-0 size-full object-cover select-none", className)} />
  );
}

/** L'en-tête commun : le blason et le nom du club, l'équipe ou la date à droite. */
function Entete({ droite }: { droite: string }) {
  return (
    <div className="relative flex items-center justify-between">
      <div className="flex items-center gap-4">
        <Ecusson initiales="FCD" fond="noir" blason={BLASON} taille={76} />
        <span className="text-[30px] font-bold tracking-[0.18em] uppercase">FC Démo</span>
      </div>
      <span className="text-[26px] font-bold tracking-[0.16em] text-white/75 uppercase">{droite}</span>
    </div>
  );
}

/** Le score : les deux blasons et le chiffre entre eux. */
function Score({ nous, eux, sigle, adversaire, taille = 230 }: { nous: number; eux: number; sigle: string; adversaire: string; taille?: number }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex w-[220px] flex-col items-center gap-3">
        <Ecusson initiales="FCD" fond="noir" blason={BLASON} taille={130} />
        <span className="text-[26px] font-bold">FC Démo</span>
      </div>
      <span className="font-display leading-none tabular-nums" style={{ fontSize: taille }}>
        {nous}–{eux}
      </span>
      <div className="flex w-[220px] flex-col items-center gap-3">
        <Ecusson initiales={sigle} fond="blanc" blason={ADV[sigle]} taille={130} />
        <span className="text-center text-[26px] font-bold text-white/80">{adversaire}</span>
      </div>
    </div>
  );
}

/* ------------------------------ les gabarits ----------------------------- */

/** Victoire : 1080 × 1350. */
function Victoire() {
  return (
    <div className="relative flex h-full w-full flex-col p-[72px] text-[#f3f3ef]" style={{ background: "linear-gradient(170deg,#12301f,#07120c)" }}>
      <Fond sources={["/club/reseaux/victoire.webp", "/club/joueurs/seniors.webp"]} className="object-[50%_30%]" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.55)_0%,rgba(0,0,0,0)_28%,rgba(0,0,0,0.15)_45%,rgba(5,12,8,0.94)_72%)]" />
      <Entete droite="Seniors · J11" />
      <div className="relative mt-auto">
        <p className="club-titre text-[190px] leading-[0.9]" style={{ color: BLANC }}>
          Victoire.
        </p>
        <div className="mt-10">
          <Score nous={3} eux={1} sigle="OT" adversaire="Olymp. Témoin" />
        </div>
        <div className="mt-10 flex items-center gap-5 border-t border-white/15 pt-8 text-[30px] font-semibold text-white/80">
          <span className="size-4 rounded-full" style={{ background: PELOUSE }} />
          Karim 12′ 54′ · Yanis 78′
        </div>
      </div>
    </div>
  );
}

/** Défaite : 1080 × 1350, sobre, le seul rouge de la page. */
function Defaite() {
  return (
    <div className="relative flex h-full w-full flex-col p-[72px] text-[#f3f3ef]" style={{ background: "linear-gradient(170deg,#1a1c1b,#0a0b0a)" }}>
      <Fond sources={["/club/reseaux/defaite.webp", "/club/joueurs/veterans.webp"]} className="object-[50%_30%] grayscale-[0.7]" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.55)_0%,rgba(0,0,0,0.1)_30%,rgba(8,9,8,0.95)_70%)]" />
      <Entete droite="U17 · J9" />
      <div className="relative mt-auto">
        <span className="block h-2 w-28 rounded-full" style={{ background: ROUGE }} />
        <p className="club-titre mt-8 text-[190px] leading-[0.9]">Défaite.</p>
        <div className="mt-10">
          <Score nous={1} eux={2} sigle="UM" adversaire="US Modèle" />
        </div>
        <p className="mt-10 border-t border-white/15 pt-8 text-[30px] font-semibold text-white/75">On se retrouve samedi, à la maison.</p>
      </div>
    </div>
  );
}

/** Joueuse du mois : 1080 × 1350. */
function JoueurDuMois() {
  return (
    <div className="relative flex h-full w-full flex-col p-[72px] text-[#f3f3ef]" style={{ background: "linear-gradient(160deg,#1f6b45,#0b0b0b 85%)" }}>
      <Fond sources={["/club/joueurs/feminines.webp"]} className="object-[50%_22%]" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.5)_0%,rgba(0,0,0,0)_25%,rgba(0,0,0,0)_45%,rgba(4,10,7,0.95)_78%)]" />
      <Entete droite="Novembre" />
      <div className="relative mt-auto">
        <p className="text-[28px] font-bold tracking-[0.22em] uppercase" style={{ color: PELOUSE }}>
          Joueuse du mois · Féminines
        </p>
        <div className="mt-4 flex items-end justify-between">
          <p className="club-titre text-[210px] leading-[0.85]">Awa</p>
          <div className="flex flex-col items-end">
            <span className="font-display text-[170px] leading-[0.85]">77</span>
            <span className="mt-2 text-[28px] font-bold tracking-[0.18em] text-white/70">DÉF</span>
          </div>
        </div>
        <div className="mt-12 grid grid-cols-3 border-t border-white/15 pt-8">
          {[
            ["6", "matchs"],
            ["3", "passes"],
            ["+4", "de note"],
          ].map(([v, l]) => (
            <div key={l}>
              <p className="font-display text-[84px] leading-none">{v}</p>
              <p className="mt-2 text-[26px] font-semibold text-white/65">{l}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** La story du jour de match : 1080 × 1920. */
function JourDeMatch() {
  return (
    <div className="relative flex h-full w-full flex-col px-[80px] pt-[150px] pb-[170px] text-[#f3f3ef]" style={{ background: "linear-gradient(170deg,#12301f,#07120c)" }}>
      <Fond sources={["/club/reseaux/jour-de-match.webp", "/club/joueurs/u11.webp"]} className="object-[50%_30%]" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.6)_0%,rgba(0,0,0,0.1)_30%,rgba(0,0,0,0.25)_55%,rgba(4,10,7,0.95)_80%)]" />
      <Entete droite="U13" />
      <p className="club-titre relative mt-14 text-[176px] leading-[0.88]">
        Jour
        <br />
        de match.
      </p>
      <div className="relative mt-auto">
        <div className="flex items-center justify-center gap-14">
          <Ecusson initiales="FCD" fond="noir" blason={BLASON} taille={240} />
          <span className="club-titre text-[90px] text-white/70">vs</span>
          <Ecusson initiales="AE" fond="blanc" blason={ADV.AE} taille={240} />
        </div>
        <p className="mt-12 text-center font-display text-[150px] leading-none">14 h</p>
        <p className="mt-5 text-center text-[38px] font-semibold text-white/80">Samedi · Stade municipal, terrain 2</p>
      </div>
    </div>
  );
}

const WEEK_END = [
  { jour: "Sam 10 h", cat: "U11", adv: "Racing Exemple", sigle: "RE", maison: true },
  { jour: "Sam 14 h", cat: "U13", adv: "AS Exemple", sigle: "AE", maison: true },
  { jour: "Sam 16 h 30", cat: "U17", adv: "US Modèle", sigle: "UM", maison: false },
  { jour: "Dim 11 h", cat: "Féminines", adv: "Étoile Factice", sigle: "EF", maison: false },
  { jour: "Dim 15 h", cat: "Seniors", adv: "Olymp. Témoin", sigle: "OT", maison: true },
];

/** L'affiche du week-end : 1080 × 1080. */
function WeekEnd() {
  return (
    <div className="relative flex h-full w-full flex-col p-[64px] text-[#f3f3ef]" style={{ background: "linear-gradient(170deg,#1b4a30,#0a1a11)" }}>
      <Fond sources={["/club/reseaux/week-end.webp"]} className="object-center" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(4,12,8,0.55),rgba(4,12,8,0.88)_45%)]" />
      <Entete droite="5 et 6 décembre" />
      <p className="club-titre relative mt-10 text-[120px] leading-[0.9]">Ce week-end.</p>
      <div className="relative mt-auto divide-y divide-white/12">
        {WEEK_END.map((m) => (
          <div key={m.cat} className="flex items-center gap-6 py-[18px]">
            <span className="w-[200px] shrink-0 text-[30px] font-bold text-white/65">{m.jour}</span>
            <span className="w-[190px] shrink-0 text-[32px] font-bold">{m.cat}</span>
            <Ecusson initiales={m.sigle} fond="blanc" blason={ADV[m.sigle]} taille={52} />
            <span className="min-w-0 flex-1 truncate text-[30px] font-semibold text-white/85">{m.adv}</span>
            <span className={cn("rounded-full px-4 py-1.5 text-[22px] font-bold", m.maison ? "bg-white text-[#0a0b0d]" : "bg-white/12 text-white/75")}>{m.maison ? "maison" : "extérieur"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const RESULTATS = [
  { cat: "Seniors", nous: 3, eux: 1, sigle: "OT", adv: "Olymp. Témoin" },
  { cat: "U13", nous: 4, eux: 0, sigle: "AE", adv: "AS Exemple" },
  { cat: "Féminines", nous: 2, eux: 2, sigle: "EF", adv: "Étoile Factice" },
  { cat: "U17", nous: 1, eux: 2, sigle: "UM", adv: "US Modèle" },
  { cat: "Vétérans", nous: 1, eux: 0, sigle: "RE", adv: "Racing Exemple" },
];

/** Les résultats du dimanche : 1080 × 1080. */
function Resultats() {
  return (
    <div className="relative flex h-full w-full flex-col p-[64px] text-[#f3f3ef]" style={{ background: "linear-gradient(170deg,#141615,#080908)" }}>
      <Fond sources={["/club/reseaux/resultats.webp"]} className="object-center opacity-40" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,9,8,0.4),rgba(8,9,8,0.9)_40%)]" />
      <Entete droite="Dimanche 29" />
      <p className="club-titre relative mt-10 text-[120px] leading-[0.9]">Les résultats.</p>
      <div className="relative mt-auto flex flex-col gap-[14px]">
        {RESULTATS.map((r) => {
          const issue = r.nous > r.eux ? "V" : r.nous < r.eux ? "D" : "N";
          return (
            <div key={r.cat} className="flex items-center gap-6 rounded-[22px] bg-white/[0.07] px-7 py-[14px]">
              <span className="grid size-[50px] shrink-0 place-items-center rounded-full text-[24px] font-bold text-[#0a0b0d]" style={{ background: issue === "V" ? PELOUSE : issue === "D" ? ROUGE : "#c9ccd1" }}>
                {issue}
              </span>
              <span className="w-[200px] shrink-0 text-[32px] font-bold">{r.cat}</span>
              <span className="font-display text-[56px] leading-none tabular-nums">
                {r.nous}–{r.eux}
              </span>
              <span className="ml-auto flex items-center gap-4 text-[28px] font-semibold text-white/75">
                {r.adv}
                {ADV[r.sigle] && <Ecusson initiales={r.sigle} fond="blanc" blason={ADV[r.sigle]} taille={48} />}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------ la section ------------------------------- */

type Cle = keyof typeof RESEAUX_CLUB.visuels;

/** Un visuel, son cadre arrondi, et dessous quand il part et à quel format. */
function Visuel({ cle, largeur, hauteur, children, className, cadre }: { cle: Cle; largeur: number; hauteur: number; children: ReactNode; className?: string; cadre?: string }) {
  const v = RESEAUX_CLUB.visuels[cle];
  return (
    <figure className={cn("flex flex-col", className)}>
      <div className={cn("w-full", cadre)}>
        <Ecran largeur={largeur} hauteur={hauteur} className="rounded-[18px] shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_40px_70px_-35px_rgba(0,0,0,0.9)]">
          {children}
        </Ecran>
      </div>
      <figcaption className="mt-4 flex items-baseline justify-between gap-3 px-1">
        <span className="text-[clamp(14px,3.8vw,16px)] font-semibold text-white/80">{v.quand}</span>
        <span className="shrink-0 text-[11px] font-bold tracking-[0.18em] text-white/45 uppercase">{v.format}</span>
      </figcaption>
    </figure>
  );
}

/** La story, posée dans un téléphone. */
function Story() {
  const v = RESEAUX_CLUB.visuels.jourDeMatch;
  return (
    <figure className="flex flex-col items-center justify-center">
      <div className="w-[min(100%,300px)] rounded-[38px] bg-[#0b0b0d] p-[7px] shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_40px_70px_-30px_rgba(0,0,0,0.9)] min-[960px]:w-[74%]">
        <Ecran largeur={1080} hauteur={1920} className="rounded-[31px]">
          <JourDeMatch />
        </Ecran>
      </div>
      <figcaption className="mt-4 flex w-[min(100%,300px)] items-baseline justify-between gap-3 px-1 min-[960px]:w-[74%]">
        <span className="text-[clamp(14px,3.8vw,16px)] font-semibold text-white/80 whitespace-nowrap">{v.quand}</span>
        <span className="shrink-0 text-[11px] font-bold tracking-[0.18em] text-white/45 uppercase">{v.format}</span>
      </figcaption>
    </figure>
  );
}

export function Reseaux() {
  return (
    <div className="flex flex-col gap-10 min-[960px]:gap-14">
      {/* Les trois posts du match et du mois : un rail sur téléphone, une rangée sur ordinateur. */}
      <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] min-[960px]:mx-0 min-[960px]:grid min-[960px]:grid-cols-3 min-[960px]:gap-6 min-[960px]:overflow-visible min-[960px]:px-0">
        <Visuel cle="victoire" largeur={1080} hauteur={1350} className="w-[78vw] max-w-[360px] shrink-0 snap-center min-[960px]:w-auto min-[960px]:max-w-none">
          <Victoire />
        </Visuel>
        <Visuel cle="joueurDuMois" largeur={1080} hauteur={1350} className="w-[78vw] max-w-[360px] shrink-0 snap-center min-[960px]:w-auto min-[960px]:max-w-none">
          <JoueurDuMois />
        </Visuel>
        <Visuel cle="defaite" largeur={1080} hauteur={1350} className="w-[78vw] max-w-[360px] shrink-0 snap-center min-[960px]:w-auto min-[960px]:max-w-none">
          <Defaite />
        </Visuel>
      </div>
      {/* La story du jour de match dans un téléphone, l'affiche et les résultats du week-end. */}
      <div className="grid gap-10 min-[720px]:grid-cols-2 min-[960px]:grid-cols-3 min-[960px]:items-center min-[960px]:gap-6">
        <Story />
        <Visuel cle="weekEnd" largeur={1080} hauteur={1080}>
          <WeekEnd />
        </Visuel>
        <Visuel cle="resultats" largeur={1080} hauteur={1080} className="min-[720px]:col-span-2 min-[960px]:col-span-1">
          <Resultats />
        </Visuel>
      </div>
    </div>
  );
}
