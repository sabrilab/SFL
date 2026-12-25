"use client";

// L'habillage de la diffusion de Bola 27 (17/12/2026), comme à la télé.
//
// Sabri, 17/12 (vocal) : « améliore les HUD, notamment quand les cartes arrivent, il faut que ce soit exactement celle de
// l'application. Les mêmes cartes. Il faut qu'il y ait une animation d'arrivée […] au début, un truc un peu comme ils
// font à la télé quand il y a des matchs, avec tout un display spécifique par rapport à ce qui se passe », puis
// « améliore aussi les cinématiques d'après-but ».
//
// Ce que ce fichier dessine (la page, ./page.tsx, le pose au-dessus du match ; rien ici ne touche à la simulation) :
//   - CarteJoueur : LA carte de l'app (components/sfl/bola-card.tsx, BolaCard), avec la fiche du joueur tirée par
//     lib/jeu/match.js (profilsJoueurs : nom d'utilisateur, poste de l'app, numéro, note, six stats) et son portrait pris
//     dans le match (match.portraits) ; elle arrive en se retournant, un reflet passe sur le papier ;
//   - Habillage : l'avant-match au plateau (6,6 s, la durée de l'intro) : le lieu, les compositions des Noirs puis des
//     Blancs en cartes, le duel (ta carte contre celle d'en face), le coup d'envoi ;
//   - BandeauScore : le tableau de la télé en haut (Noirs, Blancs, le temps), et ce qui se passe en jeu dans une
//     languette qui sort de son côté (un arrêt, un poteau, la dernière minute, et depuis le 24/12 ton dribble quand il a
//     pris le défenseur), quelques secondes, sans couvrir le jeu ;
//   - TiersBut : le bas de l'écran pendant la célébration : la carte du buteur, son nom, la minute, la passe décisive ;
//   - Ralenti : l'habillage du ralenti du but : un volet au début, « Ralenti » dans un coin, les deux cartes du duel
//     (le buteur, le gardien battu) dans les coins du haut ;
//   - MiTemps (22/12) : le score et les chiffres de la première période, les compositions, reprendre ;
//   - FinDuMatch : le score, la carte du meilleur joueur en MVP, les chiffres du match (22/12 : un seul tableau, qui tient
//     sur un téléphone en largeur ; avant, le score et les chiffres sortaient par le haut).
// (22/12, Bola : « mettre des vrais noms de joueurs qu'on a dans l'appli ») les fiches sont celles de la ligue
// (lib/jeu/equipes.js) : leur prénom, sans arobase, et leur tempérament à la place d'un niveau tiré au hasard.
// Noir et blanc, la police du score (Anton) ; rien de tout cela pendant le jeu, sauf le tableau et sa languette.
// (25/12, « les téléphones qui sont pas pro […] il y a du lag ») Jamais de flou de fond (backdrop-blur) ni de mélange (mix-blend-mode) au-dessus du
// jeu : il change à chaque image, et pour une pastille de cinquante pixels, le téléphone coupait son dessin en deux, relisait l'écran et le floutait
// soixante fois par seconde. Un noir un peu plus dense donne la même pastille.

import { createContext, memo, useContext, useEffect, useState, type CSSProperties } from "react";
import { BolaCard } from "@/components/sfl/bola-card";
import { cn } from "@/lib/utils";
import { titreDe } from "@/lib/jeu/entrees/prises.js";
import { CLASSE_SCORE } from "@/lib/jeu/police.js";

export type FicheJoueur = {
  nom: string;
  /** Sa place dans l'effectif (0 à 6), et ce qui le distingue sur le terrain (Buteur, Mur, Fusée…). */
  i?: number;
  temperament?: string;
  /** (la carte du mode histoire) */
  niveau?: number;
  grade?: string;
  note: number;
  e: number;
  role: string;
  poste: string;
  numero: number;
  stats: { VIT: number; TIR: number; PAS: number; DRI: number; DEF: number; PHY: number };
};
export type Annonce =
  | { n: number; type: "but"; j: number; e: number; passeur: number | null; joue: number; score: [number, number] }
  | { n: number; type: "arret"; j: number; e: number }
  | { n: number; type: "poteau"; j: number | null; e: number | null }
  | { n: number; type: "minute" }
  | { n: number; type: "dribble"; nom: string; j: number; e: number }
  | { n: number; type: "changement"; e: number; entrent: string[]; sortent: string[] };
export type But = { j: number; e: number; passeur: number | null; joue: number; score: [number, number]; P: FicheJoueur; passeurP: FicheJoueur | null; gardienP: FicheJoueur };
export type MatchDiffusion = { joueursProfils: FicheJoueur[]; portrait: (P: FicheJoueur) => string | null; moi: number };
/** Le portrait d'une fiche, pris dans le match (null tant qu'il ne l'est pas). */
export type Portrait = (P: FicheJoueur) => string | null;
export type FicheChiffres = { possession: [number, number]; frappes: [number, number]; reprises: [number, number]; arrets: [number, number] };

// (22/12, le mode histoire) les deux équipes du match, leur nom court pour le tableau, leurs couleurs, et le lieu ; hors
// d'une mission, les Noirs contre les Blancs au Stade BOLA
export type Equipe = { nom: string; court: string; fond: string; encre: string };
export type Affiche = { equipes: [Equipe, Equipe]; lieu: string; mention: string };
export const AFFICHE: Affiche = {
  equipes: [{ nom: "Noirs", court: "NOI", fond: "#000000", encre: "#ffffff" }, { nom: "Blancs", court: "BLA", fond: "#ffffff", encre: "#000000" }],
  lieu: "Stade BOLA",
  mention: "Bola 27 · en direct",
};
export const LAffiche = createContext<Affiche>(AFFICHE);
/** Le temps joué, comme à la télé : 1:24 */
export const tempsJoue = (s: number) => {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

/**
 * LA carte de l'app (BolaCard), à la largeur voulue, qui arrive : elle monte en se retournant (de dos à face), se pose
 * avec un léger rebond, et un reflet passe sur le papier. delai : en secondes.
 */
export const CarteJoueur = memo(function CarteJoueur({
  P,
  photo,
  largeur,
  delai = 0,
  edition = "base",
  className,
  style,
  depart = "bas",
}: {
  P: FicheJoueur;
  photo: string | null | undefined;
  largeur: number;
  delai?: number;
  edition?: "base" | "mvp";
  className?: string;
  style?: CSSProperties;
  depart?: "bas" | "gauche" | "droite" | "haut";
}) {
  return (
    <div
      className={cn("dif-carte relative shrink-0", `dif-depuis-${depart}`, className)}
      style={{ width: largeur, animationDelay: `${delai}s`, ...style }}
    >
      <div className="dif-carte-ombre" style={{ borderRadius: largeur * 0.09 }}>
        <BolaCard
          name={P.nom}
          username={P.nom}
          position={P.poste}
          overall={P.note}
          stats={P.stats}
          numero={P.numero}
          photo={photo ?? null}
          edition={edition}
          size={largeur / 254}
        />
      </div>
      <span className="dif-reflet" style={{ animationDelay: `${delai + 0.55}s`, borderRadius: largeur * 0.09 }} />
    </div>
  );
});

/** La largeur d'une carte selon l'écran : une part de la hauteur (paysage), bornée par la largeur. */
function useLargeurCarte(partH: number, partW: number, max: number) {
  const lire = () => (typeof window === "undefined" ? 120 : Math.round(Math.min(window.innerHeight * partH, window.innerWidth * partW, max)));
  const [l, setL] = useState(lire);
  useEffect(() => {
    const maj = () => setL(lire());
    addEventListener("resize", maj);
    return () => removeEventListener("resize", maj);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return l;
}

/** Une pastille d'équipe : un rond noir bordé de blanc (Noirs) ou blanc (Blancs). */
function Pastille({ e, className }: { e: number; className?: string }) {
  const { fond } = useContext(LAffiche).equipes[e];
  return <span className={cn("inline-block shrink-0 rounded-full", e === 0 && "border border-white/80", className)} style={{ background: fond }} />;
}

/**
 * L'avant-match au plateau, sur la durée de l'intro (6,6 s) : le lieu (0 → 6,2 s, en bas à gauche), la composition des
 * Noirs (0,35 → 2,6 s), celle des Blancs (2,6 → 4,8 s), le duel (4,8 → 6,0 s), « Coup d'envoi » (5,9 → 6,6 s).
 */
export function Habillage({ match, photo, monCamp }: { match: MatchDiffusion; photo: Portrait; monCamp: number }) {
  const L = useLargeurCarte(0.3, 0.165, 176);
  const Ld = useLargeurCarte(0.42, 0.22, 230);
  const P = match.joueursProfils;
  const { equipes: E, lieu, mention } = useContext(LAffiche);
  const compo = (e: number, cls: string) => (
    <div className={cn("absolute inset-0 flex flex-col items-center justify-center", cls)}>
      <div className="dif-titre-compo mb-[2.2vh] flex items-center gap-2.5">
        <span className={cn("dif-penche px-4 py-1 text-[clamp(20px,4.4vh,34px)] leading-none", e === 0 && "ring-1 ring-white/40", CLASSE_SCORE)} style={{ background: E[e].fond, color: E[e].encre }}>
          {E[e].nom.toUpperCase()}
        </span>
        <span className="dif-penche bg-black/70 px-3 py-[5px] text-[11px] font-semibold uppercase tracking-[0.2em] text-white/85">La composition</span>
      </div>
      <div className="flex items-end gap-[1.4vw]">
        {[0, 1, 2, 3, 4].map((r) => {
          const j = e * 5 + r;
          return <CarteJoueur key={j} P={P[j]} photo={photo(P[j])} largeur={L} delai={(e === 0 ? 0.45 : 2.7) + r * 0.11} />;
        })}
      </div>
    </div>
  );
  const toi = match.moi, face = (1 - monCamp) * 5 + 4;
  return (
    <div className="dif-habillage pointer-events-none absolute inset-0 overflow-hidden">
      <div className="dif-voile absolute inset-0" />
      {compo(0, "dif-compo-1")}
      {compo(1, "dif-compo-2")}
      {/* le duel : ta carte contre celle d'en face */}
      <div className="dif-duel absolute inset-0 flex items-center justify-center gap-[5vw]">
        <CarteJoueur P={P[toi]} photo={photo(P[toi])} largeur={Ld} delai={4.85} depart="gauche" />
        <span className={cn("text-[clamp(26px,6vh,52px)] leading-none text-white", CLASSE_SCORE)}>VS</span>
        <CarteJoueur P={P[face]} photo={photo(P[face])} largeur={Ld} delai={4.95} depart="droite" />
      </div>
      <div className="dif-envoi absolute inset-x-0 top-1/2 -translate-y-1/2 text-center">
        <span className={cn("dif-penche inline-block bg-white px-6 py-2 text-[clamp(34px,8vh,72px)] leading-none tracking-tight text-black", CLASSE_SCORE)}>COUP D&apos;ENVOI</span>
      </div>
      <div className="dif-lieu absolute bottom-[5%] left-[3.5%]">
        <div className="dif-penche inline-block bg-white px-3 py-[3px] text-[10px] font-bold uppercase tracking-[0.22em] text-black">{mention}</div>
        <div className={cn("dif-penche mt-1 bg-black/85 px-4 py-1.5 text-[clamp(20px,4.6vh,40px)] leading-none tracking-tight text-white", CLASSE_SCORE)}>{lieu.toUpperCase()}</div>
      </div>
    </div>
  );
}

/** La languette du tableau : ce qui se passe en jeu, quelques secondes. */
function texteAnnonce(a: Annonce, P: FicheJoueur[]): { mot: string; qui?: string; e?: number } | null {
  if (a.type === "arret") return { mot: "Arrêt", qui: P[a.j]?.nom, e: a.e };
  if (a.type === "changement") return { mot: `▲ ${a.entrent.join(", ")}`, qui: `▼ ${a.sortent.join(", ")}`, e: a.e };
  if (a.type === "poteau") return { mot: "Poteau", e: a.e ?? undefined };
  if (a.type === "minute") return { mot: "Dernière minute" };
  if (a.type === "dribble") return { mot: titreDe(a.nom), qui: P[a.j]?.nom, e: a.e };
  return null;
}

/**
 * Le tableau de la télé : [● NOIRS 1][0 BLANCS ○][1:24], et sa languette. Le chiffre de l'équipe qui marque saute.
 */
export const BandeauScore = memo(function BandeauScore({ noirs, blancs, reste, annonce, P }: { noirs: number; blancs: number; reste: string; annonce: Annonce | null; P: FicheJoueur[] }) {
  // (la languette se retire d'elle-même : l'annonce vue reste vue, la suivante la remplace)
  const [finie, setFinie] = useState(-1);
  useEffect(() => {
    if (!annonce || annonce.type === "but") return;
    const n = annonce.n;
    const id = window.setTimeout(() => setFinie(n), 2800);
    return () => clearTimeout(id);
  }, [annonce]);
  const vue = annonce && annonce.type !== "but" && annonce.n !== finie ? annonce : null;
  const t = vue ? texteAnnonce(vue, P) : null;
  const E = useContext(LAffiche).equipes;
  return (
    <div className={cn("dif-bandeau relative flex items-stretch leading-none", CLASSE_SCORE)}>
      <div className="flex items-stretch overflow-hidden rounded-[7px] shadow-[0_6px_24px_rgba(0,0,0,.35)]">
        <span className="flex items-center gap-2 py-[7px] pl-3 pr-2.5 text-[15px] tracking-[0.04em] landscape:text-[clamp(15px,2.6vh,26px)]" style={{ background: E[0].fond, color: E[0].encre }}>
          <Pastille e={0} className="h-2.5 w-2.5" />
          {E[0].court}
          <span key={`n${noirs}`} className="dif-chiffre ml-1 min-w-[0.7em] text-center text-[20px] tabular-nums landscape:text-[clamp(20px,3.4vh,34px)]">{noirs}</span>
        </span>
        <span className="flex items-center gap-2 py-[7px] pl-2.5 pr-3 text-[15px] tracking-[0.04em] landscape:text-[clamp(15px,2.6vh,26px)]" style={{ background: E[1].fond, color: E[1].encre }}>
          <span key={`b${blancs}`} className="dif-chiffre mr-1 min-w-[0.7em] text-center text-[20px] tabular-nums landscape:text-[clamp(20px,3.4vh,34px)]">{blancs}</span>
          {E[1].court}
          <Pastille e={1} className="h-2.5 w-2.5 ring-1 ring-black/30" />
        </span>
        <span className="flex items-center bg-black/65 px-3 text-[17px] tabular-nums text-white/90 landscape:text-[clamp(17px,2.9vh,30px)]">{reste}</span>
      </div>
      {t && (
        <div key={vue!.n} className="dif-languette absolute left-full top-0 flex h-full items-center pl-1.5">
          <span className="flex h-full items-center gap-2 rounded-[6px] bg-white px-3 text-[13px] uppercase tracking-[0.06em] text-black shadow-[0_6px_24px_rgba(0,0,0,.35)] landscape:text-[clamp(13px,2.2vh,22px)]">
            {t.e != null && <Pastille e={t.e} className="h-2 w-2 ring-1 ring-black/30" />}
            {t.mot}
            {t.qui && <span className="font-sans text-[0.72em] font-semibold normal-case tracking-normal text-black/60">{t.qui}</span>}
          </span>
        </div>
      )}
    </div>
  );
});

/**
 * Le bas de l'écran pendant la célébration : la carte du buteur, BUT, son nom, la minute, la passe décisive. (25/12) sort : la télé a changé de
 * plan, on a eu trois secondes pour la lire ; elle s'en va, la mêlée a l'image pour elle.
 */
export function TiersBut({ but, photo, monCamp, sort = false }: { but: But; photo: Portrait; monCamp: number; sort?: boolean }) {
  const E = useContext(LAffiche).equipes;
  const L = useLargeurCarte(0.27, 0.15, 150);
  const B = but.P, passe = but.passeurP;
  return (
    <div className={cn("dif-tiers pointer-events-none absolute flex items-end gap-3", sort && "dif-sort")} style={{ left: "calc(env(safe-area-inset-left) + 3.5%)", bottom: "calc(env(safe-area-inset-bottom) + 6%)" }}>
      <CarteJoueur P={B} photo={photo(B)} largeur={L} delai={0.25} depart="gauche" />
      <div className="dif-tiers-texte mb-1 flex flex-col items-start gap-1">
        <span className={cn("dif-penche flex items-center gap-2 px-3 py-[3px] text-[11px] font-bold uppercase tracking-[0.22em]", but.e === 0 && "ring-1 ring-white/40")} style={{ background: E[but.e].fond, color: E[but.e].encre }}>
          <Pastille e={but.e} className="h-2 w-2" />
          But · {tempsJoue(but.joue)}
        </span>
        <span className={cn("dif-penche bg-black/85 px-3.5 py-1.5 text-[clamp(22px,5.2vh,44px)] leading-none tracking-tight text-white", CLASSE_SCORE)}>
          {B.nom}
          {but.e === monCamp && B.i === 4 && B.nom !== "Toi" && <span className="ml-2 align-middle text-[0.5em] text-white/60">TOI</span>}
        </span>
        <span className="dif-penche bg-black/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85">
          {passe ? `Passe de ${passe.nom}` : `${E[0].nom} ${but.score[0]} – ${but.score[1]} ${E[1].nom}`}
        </span>
      </div>
    </div>
  );
}

const PENCHE_G = { rotate: "-3deg" }, PENCHE_D = { rotate: "3deg" };
/**
 * Le ralenti : un volet (deux bandes, noire puis blanche, qui traversent l'écran avec BOLA 27) au début ; « Ralenti »
 * en haut à gauche ; les deux cartes du duel en haut à droite : le buteur contre le gardien battu. (25/12) Elles s'en vont avec le
 * premier angle (seul) : au second, la caméra suit la balle dans le but, et elles couvraient le buteur.
 */
export function Ralenti({ but, photo, seul = false }: { but: But | null; photo: Portrait; seul?: boolean }) {
  const L = useLargeurCarte(0.2, 0.1, 120);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="dif-tag-ralenti absolute flex items-center gap-2" style={{ top: "calc(env(safe-area-inset-top) + 4%)", left: "calc(env(safe-area-inset-left) + 3%)" }}>
        <span className="dif-point h-2 w-2 rounded-full bg-white" />
        <span className={cn("dif-penche bg-black/80 px-3 py-1 text-[clamp(14px,2.8vh,22px)] leading-none tracking-[0.08em] text-white", CLASSE_SCORE)}>RALENTI</span>
      </div>
      {but && (
        <div className={cn("absolute flex items-start gap-2", seul && "dif-monte")} style={{ top: "calc(env(safe-area-inset-top) + 4%)", right: "calc(env(safe-area-inset-right) + 3%)" }}>
          <CarteJoueur P={but.P} photo={photo(but.P)} largeur={L} delai={0.55} depart="haut" style={PENCHE_G} />
          <span className={cn("dif-vs mt-[30%] text-[clamp(14px,2.6vh,22px)] leading-none text-white", CLASSE_SCORE)}>VS</span>
          <CarteJoueur P={but.gardienP} photo={photo(but.gardienP)} largeur={L} delai={0.68} depart="haut" style={PENCHE_D} />
        </div>
      )}
    </div>
  );
}

/**
 * Le volet de la télé : une grande bande noire, BOLA 27 sur du blanc au milieu, entre dans l'image, la couvre toute, et repart (0,8 s).
 * (23/12) Elle la couvre entre 0,28 et 0,5 s : la coupe se fait dessous (match.js, sousLeVolet), on ne voit plus les joueurs sauter à leur place.
 */
export function Volet() {
  return (
    <div className="dif-volet pointer-events-none absolute inset-0 overflow-hidden">
      <span className="dif-volet-noir absolute inset-y-[-10%] left-[-67.5%] flex w-[235%] items-stretch justify-center bg-black">
        <span className="dif-volet-blanc flex w-[24%] items-center justify-center bg-white">
          <span className={cn("text-[clamp(28px,7vh,64px)] leading-none tracking-tight text-black", CLASSE_SCORE)}>BOLA 27</span>
        </span>
      </span>
    </div>
  );
}

/** Les chiffres du match : les Noirs à gauche, les Blancs à droite, une ligne par chiffre. */
export function LignesFiche({ fiche }: { fiche: FicheChiffres }) {
  return (
    <div className="w-full max-w-[320px] overflow-hidden rounded-2xl bg-black/60 px-5 py-3">
      {(
        [
          ["Possession", fiche.possession, "%"],
          ["Frappes", fiche.frappes, ""],
          ["Balles reprises", fiche.reprises, ""],
          ["Arrêts", fiche.arrets, ""],
        ] as [string, [number, number], string][]
      ).map(([nom, v, u], n) => {
        const tot = v[0] + v[1];
        return (
          <div key={nom} className="jeu-ligne py-[7px]" style={{ animationDelay: `${0.15 + n * 0.09}s` }}>
            <div className="flex items-baseline justify-between text-[15px] tabular-nums">
              <span className={cn("w-12 text-left font-bold", v[0] < v[1] && "text-white/45")}>{v[0]}{u}</span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">{nom}</span>
              <span className={cn("w-12 text-right font-bold", v[1] < v[0] && "text-white/45")}>{v[1]}{u}</span>
            </div>
            <div className="mt-[5px] flex h-[3px] gap-[3px]">
              <span className="rounded-full bg-white/25" style={{ flexGrow: tot ? v[0] : 1 }}><span className={cn("block h-full rounded-full bg-white", v[0] < v[1] && "opacity-50")} /></span>
              <span className="rounded-full bg-white/25" style={{ flexGrow: tot ? v[1] : 1 }}><span className={cn("block h-full rounded-full bg-white", v[1] < v[0] && "opacity-50")} /></span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Le titre d'un tableau et le score entre les deux noms. */
function GrandScore({ titre, noirs, blancs }: { titre: string; noirs: number; blancs: number }) {
  const E = useContext(LAffiche).equipes;
  const nom = "flex min-w-0 flex-1 items-center gap-2.5 truncate text-[clamp(18px,3.4vw,30px)] uppercase";
  return (
    <>
      <span className="dif-penche bg-white px-3 py-[3px] text-[11px] font-bold uppercase tracking-[0.22em] text-black">{titre}</span>
      <div className={cn("flex w-full max-w-[560px] items-center gap-4 leading-none", CLASSE_SCORE)}>
        <span className={cn(nom, "justify-end")}><Pastille e={0} className="h-3 w-3" />{E[0].nom}</span>
        <span className="text-[clamp(52px,15vh,96px)] tabular-nums">
          <span className={cn(noirs < blancs && "text-white/45")}>{noirs}</span>
          <span className="mx-3 inline-block h-[0.07em] w-[0.28em] bg-white/40 align-[0.36em]" />
          <span className={cn(blancs < noirs && "text-white/45")}>{blancs}</span>
        </span>
        <span className={nom}>{E[1].nom}<Pastille e={1} className="h-3 w-3" /></span>
      </div>
    </>
  );
}

/**
 * (22/12, Bola : « ajoute une mi-temps ») La mi-temps, comme à la télé : le score, les chiffres de la première période, les
 * compositions, et reprendre (A sur la manette, Entrée au clavier). À deux, le jeu repart quand les deux sont prêts.
 */
export function MiTemps({ noirs, blancs, fiche, pret, attend, seul, onCompos, onReprendre }: { noirs: number; blancs: number; fiche: FicheChiffres | null; pret: boolean; attend: boolean; seul: boolean; onCompos: (() => void) | null; onReprendre: () => void }) {
  return (
    <div className="dif-mitemps absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/55 px-6 landscape:gap-3" onPointerDown={(e) => e.stopPropagation()}>
      <GrandScore titre="Mi-temps" noirs={noirs} blancs={blancs} />
      {fiche && <LignesFiche fiche={fiche} />}
      {!seul && (
        <div className="flex w-full max-w-[320px] gap-2">
          {onCompos && (
            <button onClick={onCompos} className="h-12 flex-1 rounded-full border border-white/60 text-[15px] font-semibold text-white">
              Compos
            </button>
          )}
          <button disabled={pret} onClick={onReprendre} className="h-12 flex-[1.4] rounded-full bg-white text-[15px] font-bold text-black disabled:bg-white/25 disabled:text-white">
            {pret && attend ? "Ton pote arrive" : "Reprendre"}
          </button>
        </div>
      )}
    </div>
  );
}

/** À la fin : le score, la carte du meilleur joueur en MVP, les chiffres. À gauche des boutons ; au-dessus, tenu droit. */
export function FinDuMatch({ noirs, blancs, fiche, buts, toi, photo }: { noirs: number; blancs: number; fiche: FicheChiffres | null; buts: But[]; toi: FicheJoueur | undefined; photo: Portrait }) {
  const E = useContext(LAffiche).equipes;
  const L = useLargeurCarte(0.35, 0.21, 220);
  // le meilleur buteur (le dernier à avoir marqué en cas d'égalité) ; un match sans but : ton joueur
  // (22/12 : par joueur, et non par place, un changement ne lui prend pas ses buts)
  const cle = (P: FicheJoueur) => `${P.e}:${P.i}`;
  const compte = new Map<string, number>();
  for (const b of buts) compte.set(cle(b.P), (compte.get(cle(b.P)) ?? 0) + 2);
  for (const b of buts) if (b.passeurP) compte.set(cle(b.passeurP), (compte.get(cle(b.passeurP)) ?? 0) + 1);
  let P0 = toi, best = -1;
  for (const b of buts) {
    const v = compte.get(cle(b.P)) ?? 0;
    if (v >= best) { best = v; P0 = b.P; }
  }
  const nb = P0 ? buts.filter((b) => cle(b.P) === cle(P0)).length : 0;
  return (
    <div className="pointer-events-none absolute inset-0 bg-black/50">
      <div
        className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+60px)] flex flex-col items-center gap-3 px-4 landscape:inset-y-0 landscape:right-[min(42vw,360px)] landscape:justify-center landscape:gap-2.5"
        style={{ paddingLeft: "max(16px, env(safe-area-inset-left))" }}
      >
        <GrandScore titre="Fin du match" noirs={noirs} blancs={blancs} />
        <div className="flex w-full items-center justify-center gap-4 lg:gap-8">
          {P0 && (
            <div className="flex shrink-0 flex-col items-center gap-2">
              <CarteJoueur P={P0} photo={photo(P0)} largeur={L} delai={0.4} edition="mvp" />
              <span className="dif-mvp max-w-[180px] truncate text-[11px] font-semibold text-white/75">
                {L < 100 ? P0.nom : E[P0.e].nom}{nb ? ` · ${nb} but${nb > 1 ? "s" : ""}` : ""}
              </span>
            </div>
          )}
          {fiche && <LignesFiche fiche={fiche} />}
        </div>
      </div>
    </div>
  );
}

/** Les animations de l'habillage (une seule feuille, posée par la page). Mouvement réduit : tout apparaît sans bouger. */
export const STYLE_DIFFUSION = `
  .dif-penche { transform: skewX(-12deg); }
  .dif-carte { animation: dif-carte .75s cubic-bezier(.2,.85,.25,1.08) both; }
  .dif-carte-ombre { box-shadow: 0 14px 40px rgba(0,0,0,.5); }
  .dif-depuis-bas { --dx: 0px; --dy: 46px; --ry: -110deg; }
  .dif-depuis-haut { --dx: 0px; --dy: -40px; --ry: 110deg; }
  .dif-depuis-gauche { --dx: -60px; --dy: 0px; --ry: -110deg; }
  .dif-depuis-droite { --dx: 60px; --dy: 0px; --ry: 110deg; }
  @keyframes dif-carte {
    0% { opacity: 0; transform: perspective(900px) translate(var(--dx), var(--dy)) rotateY(var(--ry)) scale(.86); }
    45% { opacity: 1; }
    72% { transform: perspective(900px) translate(0, -4px) rotateY(-6deg) scale(1.03); }
    100% { opacity: 1; transform: perspective(900px); }
  }
  /* (25/12) sans mix-blend-mode: screen : un blanc en transparence donne la même image, et le téléphone n'a plus à relire ce qu'il y a dessous */
  .dif-reflet { position: absolute; inset: 0; pointer-events: none; overflow: hidden;
    background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,.55) 48%, rgba(255,255,255,.1) 56%, transparent 64%) no-repeat;
    background-size: 260% 100%; background-position: 140% 0; animation: dif-reflet .9s ease-out both; }
  @keyframes dif-reflet { from { background-position: 140% 0 } to { background-position: -60% 0 } }

  .dif-voile { background: radial-gradient(ellipse at 50% 55%, rgba(0,0,0,.35), rgba(0,0,0,.72)); animation: dif-voile 6.6s linear both; }
  @keyframes dif-voile { 0%, 3% { opacity: 0 } 8%, 86% { opacity: 1 } 96%, 100% { opacity: 0 } }
  .dif-compo-1 { animation: dif-compo-1 6.6s linear both; }
  .dif-compo-2 { animation: dif-compo-2 6.6s linear both; }
  @keyframes dif-compo-1 { 0%, 4% { opacity: 0 } 5%, 36% { opacity: 1; transform: none } 39%, 100% { opacity: 0; transform: translateX(-4%) } }
  @keyframes dif-compo-2 { 0%, 38% { opacity: 0; transform: translateX(4%) } 40%, 70% { opacity: 1; transform: none } 73%, 100% { opacity: 0; transform: translateX(-4%) } }
  .dif-titre-compo { animation: dif-titre .5s cubic-bezier(.2,.8,.2,1) both; }
  .dif-compo-1 .dif-titre-compo { animation-delay: .3s }
  .dif-compo-2 .dif-titre-compo { animation-delay: 2.55s }
  @keyframes dif-titre { from { opacity: 0; transform: translateX(-30px) } to { opacity: 1; transform: none } }
  .dif-duel { animation: dif-duel 6.6s linear both; }
  @keyframes dif-duel { 0%, 71% { opacity: 0 } 73%, 88% { opacity: 1; transform: none } 91%, 100% { opacity: 0; transform: scale(1.06) } }
  .dif-envoi { animation: dif-envoi 6.6s cubic-bezier(.2,.9,.3,1.2) both; }
  @keyframes dif-envoi { 0%, 88% { opacity: 0; transform: translateY(-50%) scale(.7) } 91%, 98% { opacity: 1; transform: translateY(-50%) } 100% { opacity: 0; transform: translateY(-50%) } }
  .dif-lieu { animation: dif-lieu 6.6s cubic-bezier(.2,.8,.2,1) both; }
  @keyframes dif-lieu { 0%, 2% { opacity: 0; transform: translateX(-24px) } 7%, 86% { opacity: 1; transform: none } 92%, 100% { opacity: 0 } }

  /* (25/12) le tableau reste à l'écran tout le match : ses animations finies, elles lâchent leurs calques (backwards, et non both : la fin est l'état naturel) */
  .dif-bandeau { animation: dif-bandeau .55s cubic-bezier(.2,.8,.2,1) backwards; }
  @keyframes dif-bandeau { from { opacity: 0; transform: translateY(-14px) } to { opacity: 1; transform: none } }
  .dif-chiffre { display: inline-block; animation: dif-chiffre .6s cubic-bezier(.2,.9,.3,1.3) backwards; }
  @keyframes dif-chiffre { 0% { transform: translateY(70%); opacity: 0 } 60% { transform: translateY(-12%) scale(1.25); opacity: 1 } 100% { transform: none } }
  .dif-languette { animation: dif-languette 2.8s cubic-bezier(.2,.8,.2,1) both; }
  @keyframes dif-languette { 0% { opacity: 0; transform: translateX(-12px) } 10%, 86% { opacity: 1; transform: none } 100% { opacity: 0; transform: translateX(-6px) } }

  .dif-sort { animation: dif-sort .32s cubic-bezier(.5,0,.8,.4) forwards; }
  @keyframes dif-sort { to { opacity: 0; transform: translateX(-28px) } }
  .dif-monte { animation: dif-monte .26s cubic-bezier(.5,0,.8,.4) forwards; }
  @keyframes dif-monte { to { opacity: 0; transform: translateY(-24px) } }
  .dif-tiers-texte > * { animation: dif-titre .45s cubic-bezier(.2,.8,.2,1) both; }
  .dif-tiers-texte > :nth-child(1) { animation-delay: .45s } .dif-tiers-texte > :nth-child(2) { animation-delay: .55s } .dif-tiers-texte > :nth-child(3) { animation-delay: .68s }

  .dif-volet-noir { animation: dif-volet .8s both; }
  .dif-volet-blanc { animation: dif-volet-blanc .8s both; }
  @keyframes dif-volet { 0% { transform: translateX(-100%) skewX(-14deg); animation-timing-function: cubic-bezier(.25,.5,.45,1) } 40% { transform: translateX(-5%) skewX(-14deg); animation-timing-function: linear } 58% { transform: translateX(5%) skewX(-14deg); animation-timing-function: cubic-bezier(.55,0,.75,.5) } 100% { transform: translateX(100%) skewX(-14deg) } }
  @keyframes dif-volet-blanc { 0% { transform: translateX(-70%); animation-timing-function: cubic-bezier(.25,.5,.45,1) } 40% { transform: translateX(-6%); animation-timing-function: linear } 58% { transform: translateX(6%); animation-timing-function: cubic-bezier(.55,0,.75,.5) } 100% { transform: translateX(70%) } }
  .dif-tag-ralenti { animation: dif-titre .45s cubic-bezier(.2,.8,.2,1) .5s both; }
  .dif-point { animation: dif-point 1.1s ease-in-out infinite; }
  @keyframes dif-point { 0%, 100% { opacity: 1 } 50% { opacity: .2 } }
  .dif-vs { animation: dif-titre .4s ease-out .8s both; }
  .dif-mitemps { animation: dif-mitemps .4s ease-out .3s both; }
  @keyframes dif-mitemps { from { opacity: 0 } to { opacity: 1 } }
  .dif-mvp { animation: dif-titre .45s cubic-bezier(.2,.8,.2,1) .7s both; }

  @media (prefers-reduced-motion: reduce) {
    .dif-carte, .dif-reflet, .dif-titre-compo, .dif-chiffre, .dif-tiers-texte > *, .dif-tag-ralenti, .dif-vs, .dif-mvp, .dif-mitemps, .dif-bandeau { animation: none !important; }
    .dif-volet { display: none; }
  }
`;
