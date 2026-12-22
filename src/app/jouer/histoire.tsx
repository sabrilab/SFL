"use client";

// Le mode histoire de Bola 27, côté page (22/12/2026, Ilyes et Sabri) : les cartes des missions posées sur la ville, les
// commandes au doigt et au clavier, la petite carte, la boutique, le choix du pays, la fin d'une mission. Le monde en 3D
// est dans src/lib/jeu/aventure/ ; ici on ne fait que lire `vue` à chaque image et tenir des touches.
//
//   en l'air     le stick dévie, une carte touchée devient la cible, « Piquer » accélère
//   au sol       le stick marche, le reste de l'écran tourne la caméra ; Sprint pousse la balle devant ; Frappe, tenue, se
//                charge et montre où elle tombe (le doigt qui glisse vise), lâchée, elle t'y emmène ; Saut ; le ballon au
//                pied, à la main ou rangé ; à côté d'une mission, sa fiche
//   chez les gens  un seul bouton, quand il y a quelque chose à portée : fouiller, ou prendre l'objet du coin ; ce qu'on trouve
//                s'affiche en haut, et se range dans l'album (Ta carte, Collection)
//   dans la rue  les gestes de la brésilienne, ou les touches du un contre un (celles du match)
//   au clavier   ZQSD ou les flèches, la souris pour regarder, Maj sprint ou piqué, Espace saut, tir ou passe, F la frappe
//                (tenue), B le ballon, E l'action, I J K L les gestes
//
// Une grosse mission (cinq contre cinq) sort d'ici par onMatch : la page (page.tsx) lance le match avec ses tenues, sa
// force et son décor, puis rend le score ; la fin de la mission est dessinée ici, et on revient dans la rue.

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as EvenementPointeur, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CLASSE_SCORE } from "@/lib/jeu/police.js";
import { MISSIONS, MONDES, NATIONS, mission as missionDe, tableau } from "@/lib/jeu/aventure/missions.js";
import { NEUF, acheter, avancee, ecrire, finir as finirMission, lire, noteDe, statsDe } from "@/lib/jeu/aventure/progression.js";
import { OBJETS, objet } from "@/lib/jeu/aventure/objets.js";
import { couleur, encre, tenuesDuMatch } from "@/lib/jeu/aventure/couleurs.js";
import { ENDROITS, MONDES_ALBUM, TOUS, TRESORS, combien, fouiller, possede, prendre as prendreTresor, prime, reste } from "@/lib/jeu/aventure/collection.js";
import { jourDe } from "@/lib/jeu/aventure/artefacts.js";
import { CarteJoueur, type Affiche, type FicheJoueur } from "./diffusion";
import { CommandesTactiles, type MatchTactile } from "./tactile";
import { VraiTerrain } from "./vrai-terrain";
import type { Apparence } from "./avatar";
import type { Humain } from "./effectifs";

// ───────────────────────────────────────────────────────────── les formes venues des fichiers purs
export type Mission = {
  id: string; type: "jongles" | "duel" | "match" | "boutique"; monde: string; ville: string; lat: number; lon: number; lieu: string; titre: string; mot?: string; niveau?: number; force?: number;
  xp?: number; pieces?: number; but?: number; adverse?: string; tenue?: string; tenueAdverse?: string; equipe?: string; decor?: string; salle?: boolean; or?: boolean; tournoi?: number; rayon?: string;
};
type Objet = { id: string; rayon: string; nom: string; prix: number; couleur?: string; tenue?: string; serie?: string; marque?: string; album?: string };
/** Ce qu'on trouve chez les gens (collection.js) : des pièces, un artefact, un objet de l'album (et ce que rapporte l'album complet). */
type Trouve = { type: "pieces"; n: number } | { type: "artefact"; artefact: { id: string; nom: string; mot: string } } | { type: "tresor"; tresor: { id: string; nom: string; monde: string }; n: number; sur: number; prime: Objet | null };
type Maison = { id: string; genre: string; plan: keyof typeof ENDROITS; tresor: string | null; x: number; z: number };
type Tournoi = { nation: string; tour: number; graine: number };
export type Progression = { pieces: number; xp: number; faites: Record<string, number>; objets: string[]; porte: { crampons: string; maillot: string }; stats: Record<string, number>; artefacts: Record<string, string>; tournoi: Tournoi | null; fouilles: { jour: string | null; l: Record<string, string[]> }; tresors: Record<string, string>; maison: Record<string, number> };
type Vu = { id: string; x: number; y: number; d: number; e: number; on: boolean; cible?: boolean; z?: number };
type Vue = { t: number; l: number; h: number; sol: boolean; frappe: number; vise: { on: boolean; x: number; y: number; d: number; id: string | null }; altitude: number; cartes: Vu[]; x: number; z: number; cap: number; camera: number; distance: number };
type JeuRue = { type: "jongles" | "duel"; n: number; but: number; a: number; b: number; style: number; no: number; phase?: "attaque" | "libre" | "defense"; appel?: { geste: string; dans: number; no: number } | null; ev: { type: string; note?: string; geste?: string; mot?: string; gagne?: boolean } | null };
type EtatMonde = { phase: "chute" | "voile" | "sol" | "rue"; cible: string | null; proche: string | null; ville: string | null; message: string | null; jeu: JeuRue | null; dedans: { id: string; genre: string; plan: string; action: { type: "fouille" | "tresor"; id: string } | null } | null; boutique: { mission: string; objet: string | null } | null; charge: number; pause: boolean; ballon: "pied" | "main" | "sans"; geste: "libre" | "arme" | "tir" | "vol" };
type Routes = { nom: string; o: { x: number; z: number; demi: number }; routes: { p: ArrayLike<number>; l: number }[]; places: { m: Mission; x: number; z: number }[]; maisons: Maison[] };
type Aventure = {
  commander: (c: { x?: number; y?: number; sprint?: boolean; piquer?: boolean }) => void; tourner: (dx: number, dy: number) => void;
  vue: Vue; surImage: (f: ((v: Vue) => void) | null) => void; viser: (id: string) => void; agir: () => void; quitterRue: () => void; sortir: () => void; toucher: (g: string) => void; sauter: () => void;
  /** les commandes du un contre un : celles des matchs (tactile.tsx) */
  readonly duel: MatchTactile | null;
  /** la frappe qui emmène (tenue puis lâchée), et le ballon : au pied, à la main, rangé */
  armer: () => void; lacher: () => void; annuler: () => void; ballon: () => void;
  routes: () => Routes | null; majProgression: (p: Progression) => Promise<void> | null; retomber: () => void; pauser: (v: boolean) => void; detruire: () => void;
  /** la tête et les épaules du joueur, prises dans le monde : la photo de sa carte (une data URL) */
  portrait: () => string | null;
  /** les photos des objets de l'album : { id: data URL } */
  album: () => Record<string, string>;
};
/** Ce que la page reçoit pour lancer un cinq contre cinq. */
export type MatchHistoire = { cle: string; mission: Mission; terrain: "salle" | "hippodrome"; ville: string | null; tenues: [string, string]; force: number; feminine: boolean; noms: [string, string]; lieu: string; tour: { mot: string } | null; toi?: Omit<Humain, "avatar"> | null };
export type ScoreMatch = { phase: string; noirs: number; blancs: number } | null;
const COURTS: Record<string, string> = { "Ton équipe": "TOI", "Ceux d’en face": "EUX", "Les Numéros 10": "N10", "Côte d’Ivoire": "CIV", "Afrique du Sud": "AFS" };
const courtDe = (n: string) => COURTS[n] ?? n.replace(/^(Les|La|Le|As|O) /, "").normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
/** Les noms et les couleurs d'une mission, pour l'habillage du match. */
export const afficheDe = (m: MatchHistoire): Affiche => ({
  equipes: m.noms.map((nom, e) => ({ nom, court: courtDe(nom), fond: couleur(m.tenues[e]), encre: encre(m.tenues[e]) })) as Affiche["equipes"],
  lieu: m.lieu, mention: m.tour ? `${m.mission.titre} · ${m.tour.mot}` : m.mission.titre,
});

const COULEUR = { passe: "#63E6A6", tir: "#FF8A4C", geste: "#FFD24A", neutre: "#FFFFFF", or: "#FFCE6A" };
const nationDe = (id: string) => (NATIONS as { id: string; nom: string; maillot: string }[]).find((n) => n.id === id)!;
const finir = finirMission as unknown as (p: Progression, m: Mission, r: { gagne: boolean; style?: number }) => { p: Progression };
const nombre = (n: number) => Math.round(n).toLocaleString("fr-FR");

// ───────────────────────────────────────────────────────────── les icônes (même trait que tactile.tsx)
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
};
const Icone = ({ nom, className }: { nom: string; className?: string }) => (
  <svg viewBox="0 0 34 34" className={cn("h-full w-full", className)} aria-hidden>
    {ICONES[nom]}
  </svg>
);
const Pieces = ({ n, className }: { n: number | string; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1 tabular-nums", className)}>
    <span className="inline-block h-[1.15em] w-[1.15em]"><Icone nom="piece" /></span>
    {n}
  </span>
);

// ───────────────────────────────────────────────────────────── les cartes des missions, au-dessus de la ville
const grand = (m: Mission) => (m.type === "jongles" ? String(m.but) : m.type === "duel" ? "1c1" : m.type === "match" ? "5c5" : null);
/** Le ton d'une carte : l'or de la finale, le noir du cinq contre cinq, le blanc de la rue. */
const tonDe = (m: Mission) => (m.or ? "or" : m.type === "match" ? "noir" : m.type === "boutique" ? "bleu" : "blanc");

function CarteMission({ m, faite, refs, onViser }: { m: Mission; faite: boolean; refs: (el: HTMLButtonElement | null) => void; onViser: () => void }) {
  const g = grand(m);
  return (
    <button ref={refs} onClick={onViser} data-ton={tonDe(m)} className="his-carte absolute left-0 top-0 flex items-stretch overflow-hidden text-left opacity-0" aria-label={`${m.titre}, ${m.lieu}`}>
      <span className={cn("his-carte-tete flex shrink-0 items-center justify-center leading-none", CLASSE_SCORE)}>
        {g ?? <span className="block h-[22px] w-[22px]"><Icone nom={m.rayon === "crampons" ? "crampons" : "maillot"} /></span>}
      </span>
      <span className="his-carte-corps flex flex-col justify-center pr-3">
        <span className="his-carte-lieu text-[9.5px] font-semibold leading-tight opacity-65">{m.lieu}</span>
        <span className="flex items-center gap-1.5 whitespace-nowrap text-[13px] font-bold leading-tight">
          {m.titre}
          {faite && <span className="h-[7px] w-[7px] rounded-full bg-[#2fb46c]" />}
        </span>
        <span data-loin className="text-[10px] font-medium leading-tight tabular-nums opacity-65" />
      </span>
    </button>
  );
}

// ───────────────────────────────────────────────────────────── le stick et les boutons
function Stick({ a }: { a: Aventure }) {
  const zone = useRef<HTMLDivElement>(null), socle = useRef<HTMLDivElement>(null), tete = useRef<HTMLDivElement>(null);
  const S = useRef({ id: -1, x0: 0, y0: 0, R: 46 });
  const poser = (x: number, y: number, tenu: boolean) => {
    if (socle.current) {
      socle.current.style.opacity = tenu ? "1" : "0.45";
      socle.current.style.left = tenu ? `${S.current.x0}px` : "calc(env(safe-area-inset-left) + 19vmin)";
      socle.current.style.top = tenu ? `${S.current.y0}px` : "calc(100% - 25vmin)";
    }
    if (tete.current) tete.current.style.transform = `translate(${x * S.current.R}px, ${y * S.current.R}px)`;
    a.commander({ x, y: -y });
  };
  useEffect(() => () => a.commander({ x: 0, y: 0 }), [a]);
  return (
    <div
      ref={zone}
      className="absolute bottom-0 left-0 top-[22%] w-[42%] touch-none"
      onPointerDown={(e) => {
        const s = S.current; if (s.id !== -1) return; zone.current?.setPointerCapture(e.pointerId); const b = zone.current!.getBoundingClientRect();
        s.R = (socle.current?.offsetWidth ?? 110) * 0.36; s.id = e.pointerId; s.x0 = Math.max(s.R + 8, e.clientX - b.left); s.y0 = Math.min(b.height - s.R - 8, e.clientY - b.top); poser(0, 0, true);
      }}
      onPointerMove={(e) => {
        const s = S.current; if (e.pointerId !== s.id) return; const b = zone.current!.getBoundingClientRect(), dx = (e.clientX - b.left - s.x0) / s.R, dy = (e.clientY - b.top - s.y0) / s.R, l = Math.hypot(dx, dy), k = Math.min(1, l) / (l || 1); poser(dx * k, dy * k, true);
      }}
      onPointerUp={(e) => { if (e.pointerId === S.current.id) { S.current.id = -1; poser(0, 0, false); } }}
      onPointerCancel={(e) => { if (e.pointerId === S.current.id) { S.current.id = -1; poser(0, 0, false); } }}
    >
      <div ref={socle} className="pointer-events-none absolute flex aspect-square w-[30vmin] max-w-[150px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/25 opacity-45 ring-1 ring-white/35 backdrop-blur-[2px]" style={{ left: "calc(env(safe-area-inset-left) + 19vmin)", top: "calc(100% - 25vmin)" }}>
        <div ref={tete} className="h-[42%] w-[42%] rounded-full bg-white/90 shadow-[0_3px_12px_rgba(0,0,0,.35)]" />
      </div>
    </div>
  );
}

/** Un bouton rond, à la place donnée (en centièmes du petit côté de l'écran, depuis le coin bas droit). */
function Rond({ nom, mot, touche, d, x, y, couleur = COULEUR.neutre, appel, onBas, onHaut, onPerdu, onGlisse, jauge }: { nom: string; mot: string; touche?: string | false; d: number; x: number; y: number; couleur?: string; appel?: JeuRue["appel"]; onBas: () => void; onHaut?: () => void; onPerdu?: () => void; onGlisse?: (dx: number, dy: number) => void; jauge?: (el: HTMLSpanElement | null) => void }) {
  const doigt = useRef({ x: 0, y: 0 });
  return (
    <div className="absolute flex flex-col items-center" style={{ width: `min(${d}vmin, ${d * 5.4}px)`, right: `calc(env(safe-area-inset-right) + min(${x}vmin, ${x * 5.4}px))`, bottom: `calc(env(safe-area-inset-bottom) + min(${y}vmin, ${y * 5.4}px))` }}>
      <button
        aria-label={mot}
        className="his-rond pointer-events-auto flex aspect-square w-full touch-none items-center justify-center rounded-full"
        style={{ ["--c" as string]: couleur }}
        data-appel={appel?.geste === nom || undefined}
        onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.dataset.tenu = "1"; doigt.current = { x: e.clientX, y: e.clientY }; onBas(); }}
        onPointerMove={onGlisse && ((e) => { if (!e.currentTarget.dataset.tenu) return; const q = doigt.current; onGlisse(e.clientX - q.x, e.clientY - q.y); q.x = e.clientX; q.y = e.clientY; })}
        onPointerUp={(e) => { delete e.currentTarget.dataset.tenu; onHaut?.(); }}
        onPointerCancel={(e) => { delete e.currentTarget.dataset.tenu; (onPerdu ?? onHaut)?.(); }}
      >
        {jauge && <span ref={jauge} className="his-jauge" />}
        {appel?.geste === nom && <span key={appel.no} className="his-appel" style={{ animationDuration: `${appel.dans}s` }} />}
        <span className="h-[54%] w-[54%]"><Icone nom={nom} /></span>
      </button>
      <span className="mt-1 whitespace-nowrap text-[10px] font-semibold leading-none text-white [text-shadow:0_1px_3px_rgba(0,0,0,.8)]">{mot}{touche && <kbd className="ml-1 rounded-[4px] bg-white/90 px-1 py-px font-sans text-[9px] font-bold text-black [text-shadow:none]">{touche}</kbd>}</span>
    </div>
  );
}

const TOUCHES_DUEL = { dribble: "Maj · F", tacle: "Maj · Espace", tir: "Espace", glisser: "F" };
/** Les boutons du moment ; au clavier, chacun porte sa touche. */
function Boutons({ a, etat, clavier, jauge }: { a: Aventure; etat: EtatMonde; clavier: boolean; jauge: (el: HTMLSpanElement | null) => void }) {
  useEffect(() => () => a.commander({ sprint: false, piquer: false }), [a, etat.phase]);
  if (etat.phase === "chute" || etat.phase === "voile") return <Rond nom="piquer" mot="Piquer" touche={clavier && "Maj"} d={19} x={6} y={12} onBas={() => a.commander({ piquer: true })} onHaut={() => a.commander({ piquer: false })} />;
  if (etat.jeu?.type === "jongles") return (
    <>
      <Rond nom="passe" mot="Passe" touche={clavier && "Espace"} d={22} x={6} y={11} couleur={COULEUR.passe} appel={etat.jeu.appel} onBas={() => a.toucher("passe")} />
      <Rond nom="equilibre" mot="Équilibre" touche={clavier && "K"} d={13.5} x={32} y={9} couleur={COULEUR.geste} appel={etat.jeu.appel} onBas={() => a.toucher("equilibre")} />
      <Rond nom="genou" mot="Genou" touche={clavier && "J"} d={13.5} x={35} y={29} couleur={COULEUR.geste} appel={etat.jeu.appel} onBas={() => a.toucher("genou")} />
      <Rond nom="poitrine" mot="Poitrine" touche={clavier && "L"} d={13.5} x={22} y={42} couleur={COULEUR.geste} appel={etat.jeu.appel} onBas={() => a.toucher("poitrine")} />
      <Rond nom="tete" mot="Tête" touche={clavier && "I"} d={13.5} x={5} y={44} couleur={COULEUR.geste} appel={etat.jeu.appel} onBas={() => a.toucher("tete")} />
    </>
  );
  // le un contre un : les boutons des matchs, au même endroit, aux mêmes gestes
  if (etat.jeu?.type === "duel") return a.duel && <div className="his-duel absolute inset-0" style={{ ["--uj" as string]: "min(1vmin, 5.4px)" }}><CommandesTactiles match={a.duel} phase={etat.jeu.phase ?? "attaque"} seul={{ touches: clavier ? TOUCHES_DUEL : null }} /></div>;
  if (etat.boutique) return null;
  // chez les gens : prendre ce qui est à portée ; la balle, sous le bras ou dans le sac
  if (etat.dedans) return (
    <>
      {etat.dedans.action && <Rond key={etat.dedans.action.type + etat.dedans.action.id} nom="fouille" mot={etat.dedans.action.type === "tresor" ? "Prendre" : "Fouiller"} touche={clavier && "E"} d={22} x={6} y={11} couleur={COULEUR.geste} onBas={() => a.agir()} />}
      <Rond nom={etat.ballon === "main" ? "sac" : "main"} mot={etat.ballon === "main" ? "Ranger" : "À la main"} touche={clavier && "B"} d={13.5} x={32} y={10} onBas={() => a.ballon()} />
    </>
  );
  const [icone, mot] = ({ pied: ["main", "À la main"], main: ["sac", "Ranger"], sans: ["ballon", "Ballon"] } as const)[etat.ballon];
  return (
    <>
      <Rond nom="tir" mot="Frappe" touche={clavier && "F"} d={22} x={6} y={11} couleur={COULEUR.tir} jauge={jauge} onBas={() => a.armer()} onHaut={() => a.lacher()} onPerdu={() => a.annuler()} onGlisse={(dx, dy) => a.tourner(dx * 0.0062, dy * 0.0048)} />
      <Rond nom="sprint" mot="Sprint" touche={clavier && "Maj"} d={16} x={32} y={9} onBas={() => a.commander({ sprint: true })} onHaut={() => a.commander({ sprint: false })} />
      {!etat.proche && <Rond nom="saut" mot="Saut" touche={clavier && "Espace"} d={13.5} x={26} y={33} onBas={() => a.sauter()} />}
      {!etat.proche && <Rond nom={icone} mot={mot} touche={clavier && "B"} d={13.5} x={6} y={43} onBas={() => a.ballon()} />}
    </>
  );
}

// ───────────────────────────────────────────────────────────── la petite carte : les vraies rues, autour de toi
function PetiteCarte({ a, etat, noms, prog }: { a: Aventure; etat: EtatMonde; noms: Record<string, string>; prog: Progression }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const cible = useRef(etat.cible);
  useEffect(() => { cible.current = etat.cible; }, [etat.cible]);
  // les maisons ouvertes : en jaune si l'objet du coin y est encore, en gris s'il ne reste qu'à fouiller, rien si tout est pris
  const maisons = useRef<{ x: number; z: number; c: string }[]>([]);
  useEffect(() => { const jour = jourDe(); maisons.current = (a.routes()?.maisons ?? []).flatMap((q) => { const r = reste(prog, q, jour); return r.tresor || r.endroits.length ? [{ x: q.x, z: q.z, c: r.tresor ? COULEUR.geste : "rgba(255,255,255,.6)" }] : []; }); }, [a, etat.ville, prog]);
  useEffect(() => {
    const R = a.routes(), c = toile.current; if (!R || !c) return;
    // les rues dessinées une fois, à un pixel pour deux mètres
    const k = 0.5, n = Math.round(R.o.demi * 2 * k), fond = document.createElement("canvas"); fond.width = fond.height = n; const f = fond.getContext("2d")!; f.strokeStyle = "rgba(255,255,255,.86)"; f.lineCap = "round"; f.lineJoin = "round";
    for (const r of R.routes) { f.lineWidth = Math.max(1.6, r.l * k); f.beginPath(); for (let i = 0; i < r.p.length; i += 2) f.lineTo((r.p[i] + R.o.demi) * k, (r.p[i + 1] + R.o.demi) * k); f.stroke(); }
    let raf = 0; const dessiner = () => {
      raf = requestAnimationFrame(dessiner); const dpr = Math.min(3, window.devicePixelRatio || 1), L = c.clientWidth; if (c.width !== Math.round(L * dpr)) c.width = c.height = Math.round(L * dpr); const g = c.getContext("2d")!, v = a.vue, e = 0.42;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L, L); g.save(); g.beginPath(); g.arc(L / 2, L / 2, L / 2, 0, 7); g.clip(); g.fillStyle = "rgba(12,14,17,.72)"; g.fillRect(0, 0, L, L);
      // le haut de la carte = là où l'on regarde
      g.translate(L / 2, L / 2); g.rotate(v.camera + Math.PI); const x = v.x - R.o.x, z = v.z - R.o.z; g.drawImage(fond, -(x + R.o.demi) * e, -(z + R.o.demi) * e, R.o.demi * 2 * e, R.o.demi * 2 * e);
      for (const q of maisons.current) { const dx = (q.x - v.x) * e, dy = (q.z - v.z) * e; if (Math.hypot(dx, dy) > L / 2 - 6) continue; g.save(); g.translate(dx, dy); g.rotate(-(v.camera + Math.PI)); g.fillStyle = q.c; g.beginPath(); g.moveTo(0, -5); g.lineTo(5, -0.6); g.lineTo(3.6, -0.6); g.lineTo(3.6, 4); g.lineTo(-3.6, 4); g.lineTo(-3.6, -0.6); g.lineTo(-5, -0.6); g.closePath(); g.fill(); g.restore(); }
      for (const p of R.places) { let dx = (p.x - v.x) * e, dy = (p.z - v.z) * e; const d = Math.hypot(dx, dy), vise = p.m.id === cible.current, bord = L / 2 - 7; if (d > bord) { if (!vise) continue; dx *= bord / d; dy *= bord / d; } g.beginPath(); g.arc(dx, dy, vise ? 5.2 : 3.4, 0, 7); g.fillStyle = p.m.or ? COULEUR.or : p.m.type === "match" ? COULEUR.tir : p.m.type === "boutique" ? "#8fd0ff" : "#fff"; g.fill(); if (vise) { g.lineWidth = 1.6; g.strokeStyle = "#fff"; g.stroke(); } }
      g.rotate(-(v.camera + Math.PI)); g.rotate(-(v.cap - v.camera)); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(0, 2.4); g.lineTo(-5, 5); g.closePath(); g.fill(); g.restore();
    };
    raf = requestAnimationFrame(dessiner); return () => cancelAnimationFrame(raf);
  }, [a, etat.ville]);
  if (!etat.ville) return null;
  return (
    <div className="pointer-events-none flex flex-col items-center gap-1">
      <canvas ref={toile} className="aspect-square w-[min(25vmin,112px)] rounded-full ring-1 ring-white/45" />
      <span className="text-[10px] font-semibold leading-none text-white [text-shadow:0_1px_3px_rgba(0,0,0,.8)]">{noms[etat.ville]}</span>
    </div>
  );
}

// ───────────────────────────────────────────────────────────── les fiches posées sur l'écran
/** La fiche de la mission à portée : ce que c'est, ce que ça rapporte, un bouton. */
function Fiche({ m, prog, clavier, onJouer }: { m: Mission; prog: Progression; clavier: boolean; onJouer: () => void }) {
  const mot = m.type === "jongles" ? "Rejoindre le cercle" : m.type === "duel" ? "Le défier" : m.tournoi ? "Choisir ton équipe" : "Jouer le match";
  return (
    <div className="his-fiche pointer-events-auto absolute bottom-[calc(env(safe-area-inset-bottom)+14px)] left-1/2 flex w-[min(88vw,340px)] -translate-x-1/2 flex-col gap-2.5 rounded-[20px] bg-white p-4 text-[#111113] portrait:bottom-[46vmin]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold leading-tight text-black/50">{m.lieu}</div>
          <div className={cn("mt-0.5 text-[26px] leading-[1]", CLASSE_SCORE)}>{m.titre}</div>
        </div>
        {!!m.niveau && <div className="mt-1 flex gap-[3px]" aria-label={`Difficulté ${m.niveau} sur 5`}>{[1, 2, 3, 4, 5].map((k) => <span key={k} className={cn("h-3 w-[5px] rounded-full", k <= m.niveau! ? (m.niveau === 5 ? "bg-[#e5482d]" : "bg-black") : "bg-black/12")} />)}</div>}
      </div>
      {m.mot && <p className="text-[13.5px] leading-snug text-black/75">{m.mot}</p>}
      <div className="flex items-center gap-2">
        <button onClick={onJouer} className={cn("h-11 flex-1 rounded-full text-[15px] font-bold", m.or ? "bg-[#c9a24a] text-black" : "bg-black text-white")}>
          {mot}{clavier && <kbd className="ml-2 rounded-[5px] border border-current px-1.5 py-px font-sans text-[11px] font-semibold opacity-60">E</kbd>}
        </button>
        <div className="flex shrink-0 flex-col items-end text-[12.5px] font-bold leading-tight tabular-nums">
          {!!m.xp && <span>+{prog.faites[m.id] ? Math.round(m.xp * 0.35) : m.xp} XP</span>}
          {!!m.pieces && <Pieces n={prog.faites[m.id] ? Math.round(m.pieces * 0.35) : m.pieces} className={m.xp ? "text-black/55" : ""} />}
        </div>
      </div>
    </div>
  );
}

/** Le produit devant lequel on se tient. */
function Rayon({ o, prog, onAcheter }: { o: Objet; prog: Progression; onAcheter: () => void }) {
  const a = prog.objets.includes(o.id), porte = prog.porte[o.rayon as "crampons" | "maillot"] === o.id, manque = !a && prog.pieces < o.prix;
  return (
    <div className="his-fiche pointer-events-auto absolute bottom-[calc(env(safe-area-inset-bottom)+14px)] left-1/2 flex w-[min(88vw,320px)] -translate-x-1/2 items-center justify-between gap-4 rounded-[20px] bg-white p-4 text-[#111113] portrait:bottom-[46vmin]">
      <div>
        <div className="text-[11px] font-semibold leading-tight text-black/50">{o.marque ?? o.serie ?? (o.rayon === "crampons" ? "Crampons" : "Maillot")}</div>
        <div className={cn("mt-0.5 text-[24px] leading-[1]", CLASSE_SCORE)}>{o.nom}</div>
      </div>
      <button disabled={porte || manque} onClick={onAcheter} className={cn("flex h-11 shrink-0 items-center justify-center rounded-full px-5 text-[15px] font-bold", porte ? "bg-black/[.07] text-black/55" : manque ? "bg-black/[.07] text-[#c23a22]" : "bg-black text-white")}>
        {porte ? "Porté" : a ? "Porter" : o.prix ? <Pieces n={o.prix} /> : "Prendre"}
      </button>
    </div>
  );
}

/** Ce qu'on vient de trouver : des pièces, un artefact, un objet de l'album et, avec le dernier, sa récompense. */
function Trouvaille({ t, photos }: { t: Trouve; photos: Record<string, string> | null }) {
  if (t.type === "pieces") return <div className="his-trouve flex h-12 items-center rounded-full bg-white px-5 text-[#111113]"><Pieces n={`+${t.n}`} className={cn("gap-2 text-[25px] leading-none", CLASSE_SCORE)} /></div>;
  if (t.type === "artefact") return (
    <div className="his-trouve flex h-14 items-center gap-4 rounded-full bg-white pl-6 pr-2 text-[#111113]">
      <span className={cn("text-[23px] leading-none", CLASSE_SCORE)}>{t.artefact.nom}</span>
      <span className="flex h-10 items-center rounded-full bg-[#FFD24A] px-4 text-[15px] font-bold leading-none">{t.artefact.mot}</span>
    </div>
  );
  return (
    <div className="his-trouve flex items-center gap-4 rounded-[24px] bg-white py-2.5 pl-3 pr-6 text-[#111113]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photos?.[t.tresor.id] && <img src={photos[t.tresor.id]} alt="" className="h-[76px] w-[76px]" />}
      <div>
        <div className={cn("text-[23px] leading-none", CLASSE_SCORE)}>{t.tresor.nom}</div>
        <div className="mt-2.5 flex items-center gap-[5px]" aria-label={`${t.n} sur ${t.sur}`}>{Array.from({ length: t.sur }, (_, k) => <span key={k} className={cn("h-2 w-2 rounded-full", k < t.n ? "bg-[#111113]" : "bg-black/15")} />)}</div>
        {t.prime && <div className="mt-2.5 flex items-center gap-2 text-[14px] font-bold leading-none"><span className="h-6 w-6" style={{ color: t.prime.couleur }}><Icone nom="crampons" /></span>{t.prime.nom}</div>}
      </div>
    </div>
  );
}

/** L'album : huit objets par pays, en silhouette tant qu'on ne les a pas ; au bout de la rangée, ce que donne le pays complet. */
function Album({ prog, photos, onPorter, onFermer }: { prog: Progression; photos: Record<string, string>; onPorter: (o: Objet) => void; onFermer: () => void }) {
  return (
    <Feuille large onFermer={onFermer}>
      <div className="flex items-baseline gap-3 pr-10"><span className={cn("text-[30px] leading-none", CLASSE_SCORE)}>Collection</span><span className="text-[15px] font-bold tabular-nums text-black/45">{TOUS.filter((t) => possede(prog, t.id)).length}/{TOUS.length}</span></div>
      {MONDES_ALBUM.map((m) => {
        const o = prime(m) as Objet | null, n = combien(prog, m), fait = !!o && prog.objets.includes(o.id);
        return (
          <div key={m} className="mt-3.5 landscape:mt-2">
            <div className="flex items-baseline gap-2 text-[13px] font-bold leading-none">{(MONDES as { id: string; nom: string }[]).find((x) => x.id === m)?.nom}<span className="font-semibold tabular-nums text-black/45">{n}/{TRESORS[m as keyof typeof TRESORS].length}</span></div>
            <div className="mt-1.5 grid grid-cols-5 gap-1.5 landscape:mt-1 landscape:grid-cols-9">
              {TRESORS[m as keyof typeof TRESORS].map((t) => {
                const eu = possede(prog, t.id);
                return (
                  <div key={t.id} className={cn("flex aspect-square items-center justify-center rounded-[16px]", eu ? "bg-white" : "bg-black/[.045]")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photos[t.id]} alt={eu ? t.nom : ""} title={eu ? t.nom : undefined} className="h-[86%] w-[86%] object-contain" style={eu ? undefined : { filter: "brightness(0)", opacity: 0.13 }} />
                  </div>
                );
              })}
              {o && (
                <button disabled={!fait} aria-label={`Crampons ${o.nom}`} onClick={() => onPorter(o)} className={cn("flex aspect-square items-center justify-center rounded-[16px]", fait ? "bg-[#111113]" : "bg-transparent shadow-[inset_0_0_0_2px_rgba(0,0,0,.12)]", prog.porte.crampons === o.id && "ring-2 ring-black ring-offset-2 ring-offset-[#f6f5f1]")}>
                  <span className="h-[56%] w-[56%]" style={{ color: fait ? o.couleur : "rgba(0,0,0,.2)" }}><Icone nom="crampons" /></span>
                </button>
              )}
            </div>
          </div>
        );
      })}
    </Feuille>
  );
}

/** Le score d'une petite mission, et le mot de la dernière touche. */
function ScoreRue({ j }: { j: JeuRue }) {
  const mot = j.ev?.mot ?? (j.ev?.type === "touche" ? (j.ev.note === "juste" ? "Parfait" : null) : j.ev?.type === "tombe" ? "Tombée" : j.ev?.type === "but" || j.ev?.type === "fini" ? "But" : j.ev?.type === "gagne" ? "Validé" : null);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] flex flex-col items-center gap-1 [text-shadow:0_2px_14px_rgba(0,0,0,.45)]">
      <div className={cn("flex items-baseline gap-2 leading-none", CLASSE_SCORE)}>
        {j.type === "jongles" ? <><span key={j.n} className="his-saute text-[clamp(44px,15vmin,84px)] tabular-nums">{j.n}</span><span className="text-[clamp(18px,5vmin,28px)] text-white/70">/ {j.but}</span></> : <><span key={`a${j.a}`} className="his-saute text-[clamp(44px,15vmin,84px)] tabular-nums">{j.a}</span><span className="text-[clamp(22px,6vmin,34px)] text-white/60">–</span><span key={`b${j.b}`} className="his-saute text-[clamp(44px,15vmin,84px)] tabular-nums">{j.b}</span></>}
      </div>
      <div className="flex h-6 items-center gap-2 text-[15px] font-bold">{j.type === "jongles" && j.style > 1.05 && <span className="rounded-full bg-[#FFD24A] px-2.5 py-1 text-[12px] leading-none text-black [text-shadow:none]">Style ×{j.style.toFixed(1).replace(".", ",")}</span>}{mot && <span key={j.no} className="his-saute">{mot}</span>}</div>
    </div>
  );
}

/** Une grande feuille claire au milieu de l'écran (choix du pays, fin de mission, ta carte). */
function Feuille({ children, large, onFermer }: { children: ReactNode; large?: boolean; onFermer?: () => void }) {
  return (
    <div className="his-voile pointer-events-auto absolute inset-0 z-10 flex items-center justify-center bg-black/45 p-3" onPointerDown={(e) => e.stopPropagation()}>
      <div className={cn("his-feuille relative max-h-full overflow-y-auto rounded-[26px] bg-[#f6f5f1] p-5 text-[#111113] landscape:p-6", large ? "w-[min(96vw,720px)]" : "w-[min(94vw,440px)]")}>
        {children}
        {onFermer && <button aria-label="Fermer" onClick={onFermer} className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/[.06]"><span className="h-5 w-5"><Icone nom="fermer" /></span></button>}
      </div>
    </div>
  );
}

const MaillotVu = ({ tenue, className }: { tenue: string; className?: string }) => {
  const c = TEINTES[tenue] ?? ["#17171a", "#f3f3ef"];
  return (
    <svg viewBox="0 0 34 34" className={className} aria-hidden>
      <path d="M12 5.5 4.5 9.700l3 6.300 3.500-1.200V28.500h12V14.800l3.500 1.200 3-6.300L22 5.500c-1 1.900-3 2.900-5 2.900s-4-1-5-2.900z" fill={c[0]} stroke={c[1]} strokeWidth={1.7} strokeLinejoin="round" />
    </svg>
  );
};
// les deux couleurs de chaque pays (celles d'aventure/tenues.js, recopiées : la feuille se dessine sans charger la 3D)
const TEINTES: Record<string, [string, string]> = {
  dz: ["#f3f3ef", "#0b7a43"], ma: ["#a4161f", "#0d6a43"], sn: ["#f3f3ef", "#e2b31c"], ci: ["#ee7a1b", "#d9661a"], cm: ["#0f6a43", "#d9242c"], ml: ["#e8b21a", "#b8232a"],
  ng: ["#22a35c", "#0c6e3a"], eg: ["#c61a2b", "#17171a"], za: ["#f1c421", "#0f5a3c"], ke: ["#8f1b22", "#17171a"], ug: ["#d6352f", "#efc32a"], tz: ["#1f63ad", "#efc32a"],
};

/** Afrique 27 : les douze pays, puis les trois matchs. */
function ChoixPays({ prog, onChoisir, onJouer, onFermer, onRecommencer }: { prog: Progression; onChoisir: (id: string) => void; onJouer: () => void; onFermer: () => void; onRecommencer: () => void }) {
  const t = prog.tournoi;
  if (!t) return (
    <Feuille large onFermer={onFermer}>
      <div className={cn("text-[30px] leading-none", CLASSE_SCORE)}>Afrique 27</div>
      <div className="mt-4 grid grid-cols-3 gap-2 landscape:grid-cols-6">
        {(NATIONS as { id: string; nom: string }[]).map((n) => (
          <button key={n.id} onClick={() => onChoisir(n.id)} className="flex flex-col items-center gap-1 rounded-2xl bg-white px-1 pb-2.5 pt-2 transition-transform active:scale-95">
            <MaillotVu tenue={n.id} className="h-14 w-14" />
            <span className="text-center text-[12.5px] font-semibold leading-tight">{n.nom}</span>
          </button>
        ))}
      </div>
    </Feuille>
  );
  const T = tableau(t.nation, t.graine) as { tour: string; nation: string }[];
  return (
    <Feuille onFermer={onFermer}>
      <div className="flex items-center gap-3"><MaillotVu tenue={t.nation} className="h-14 w-14" /><div className={cn("text-[30px] leading-none", CLASSE_SCORE)}>{nationDe(t.nation).nom}</div></div>
      <div className="mt-4 flex flex-col gap-1.5">
        {T.map((x, k) => (
          <div key={x.tour} className={cn("flex items-center gap-3 rounded-2xl px-3 py-2", k === t.tour ? "bg-black text-white" : "bg-white", k > t.tour && "opacity-55")}>
            <span className="w-14 text-[12px] font-semibold opacity-70">{x.tour}</span>
            <MaillotVu tenue={x.nation} className="h-8 w-8" />
            <span className="flex-1 text-[15px] font-bold">{nationDe(x.nation).nom}</span>
            {k < t.tour && <span className="text-[12px] font-semibold text-[#1f8f54]">Gagné</span>}
          </div>
        ))}
      </div>
      <button onClick={onJouer} className="mt-4 h-12 w-full rounded-full bg-black text-[16px] font-bold text-white">Jouer</button>
      <button onClick={onRecommencer} className="mt-1 h-9 w-full text-[13px] font-semibold text-black/55">Changer de pays</button>
    </Feuille>
  );
}

const ficheDe = (p: Progression, nom: string): FicheJoueur => {
  const v = Object.fromEntries((statsDe(p) as { nom: string; v: number }[]).map((s) => [s.nom, s.v]));
  return { nom, niveau: noteDe(p) - 49, grade: "Or", note: noteDe(p), e: 0, role: "A", poste: "AT", numero: 10, stats: v as FicheJoueur["stats"] };
};

/** La fin d'une mission : gagné ou pas, ce que ça rapporte, la note qui monte. */
function Fin({ titre, score, gagne, avant, apres, photo, nom, bouton, onSuite, second, onSecond }: { titre: string; score?: [number, number]; gagne: boolean; avant: Progression; apres: Progression; photo: string | null; nom: string; bouton: string; onSuite: () => void; second?: string; onSecond?: () => void }) {
  const dn = noteDe(apres) - noteDe(avant), dx = apres.xp - avant.xp, dp = apres.pieces - avant.pieces;
  return (
    <Feuille large={gagne && dx > 0}>
      <div className="flex items-center gap-6 portrait:flex-col">
        {gagne && dx > 0 && <CarteJoueur P={ficheDe(apres, nom)} photo={photo} largeur={typeof window !== "undefined" && window.innerHeight < 460 ? 150 : 190} />}
        <div className="w-full min-w-0 flex-1">
          <div className="text-[12px] font-semibold text-black/50">{titre}</div>
          <div className={cn("mt-1 text-[44px] leading-[0.95]", CLASSE_SCORE)}>{gagne ? "Gagné" : score && score[0] === score[1] ? "Match nul" : "Perdu"}{score && <span className="ml-4 tabular-nums text-black/45">{score[0]} – {score[1]}</span>}</div>
          {gagne && (
            <div className="mt-3 flex flex-wrap gap-2 text-[15px] font-bold">
              {dx > 0 && <span className="rounded-full bg-black px-3 py-1.5 leading-none text-white">+{dx} XP</span>}
              {dp > 0 && <span className="rounded-full bg-white px-3 py-1.5 leading-none"><Pieces n={`+${dp}`} /></span>}
              {dn > 0 && <span className="rounded-full bg-[#FFD24A] px-3 py-1.5 leading-none">Note {noteDe(avant)} → {noteDe(apres)}</span>}
            </div>
          )}
          {gagne && dx > 0 && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/10"><span className="his-barre block h-full rounded-full bg-black" style={{ width: `${avancee(apres) * 100}%` }} /></div>}
          <button onClick={onSuite} className="mt-5 h-12 w-full rounded-full bg-black text-[16px] font-bold text-white">{bouton}</button>
          {second && <button onClick={onSecond} className="mt-1 h-9 w-full text-[13px] font-semibold text-black/55">{second}</button>}
        </div>
      </div>
    </Feuille>
  );
}

/** Ta carte dans l'histoire : la note, les stats, le vestiaire, et le vrai terrain. */
function MaCarte({ prog, photo, nom, onPorter, onTerrain, onAlbum, onFermer }: { prog: Progression; photo: string | null; nom: string; onPorter: (o: Objet) => void; onTerrain: () => void; onAlbum: () => void; onFermer: () => void }) {
  const miens = (OBJETS as Objet[]).filter((o) => prog.objets.includes(o.id));
  return (
    <Feuille large onFermer={onFermer}>
      <div className="flex gap-6 portrait:flex-col portrait:items-center">
        <CarteJoueur P={ficheDe(prog, nom)} photo={photo} largeur={typeof window !== "undefined" && window.innerHeight < 460 ? 170 : 210} />
        <div className="w-full min-w-0 flex-1">
          <div className="flex items-baseline justify-between pr-10"><span className={cn("text-[30px] leading-none", CLASSE_SCORE)}>{noteDe(prog)}</span><span className="text-[13px] font-semibold tabular-nums text-black/55">{nombre(prog.xp)} XP</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10"><span className="block h-full rounded-full bg-black" style={{ width: `${avancee(prog) * 100}%` }} /></div>
          <div className="mt-4 flex flex-wrap gap-2">
            {miens.map((o) => (
              <button key={o.id} aria-label={`${o.nom}, ${o.rayon}`} onClick={() => onPorter(o)} className={cn("flex h-12 w-12 items-center justify-center rounded-2xl bg-white", prog.porte[o.rayon as "crampons" | "maillot"] === o.id && "ring-2 ring-black")}>
                {o.rayon === "maillot" ? <MaillotVu tenue={o.tenue === "blancs" ? "blancs_" : o.tenue ?? ""} className="h-9 w-9" /> : <span className="h-8 w-8" style={{ color: o.couleur === "#f4f3ee" ? "#b9b6ab" : o.couleur }}><Icone nom="crampons" /></span>}
              </button>
            ))}
          </div>
          <button onClick={onAlbum} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-bold"><span className="h-5 w-5"><Icone nom="album" /></span>Collection<span className="tabular-nums text-black/45">{TOUS.filter((t) => possede(prog, t.id)).length}/{TOUS.length}</span></button>
          <button onClick={onTerrain} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1f8f54] text-[15px] font-bold text-white"><span className="h-5 w-5"><Icone nom="camera" /></span>Le vrai terrain</button>
        </div>
      </div>
    </Feuille>
  );
}

/** Le départ : où est-ce qu'on tombe ? */
function Voyage({ prog, onPartir, onFermer }: { prog: Progression; onPartir: (monde: string) => void; onFermer: () => void }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-[#f6f5f1] text-[#111113]" style={{ paddingTop: "calc(env(safe-area-inset-top) + 14px)", paddingBottom: "calc(env(safe-area-inset-bottom) + 14px)" }}>
      <div className="flex items-center justify-between px-5 landscape:px-[max(20px,env(safe-area-inset-left))]">
        <div className={cn("text-[30px] leading-none", CLASSE_SCORE)}>Tu tombes où&nbsp;?</div>
        <button aria-label="Fermer" onClick={onFermer} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/[.06]"><span className="h-5 w-5"><Icone nom="fermer" /></span></button>
      </div>
      <div className="mt-4 flex min-h-0 flex-1 gap-3 px-5 portrait:flex-col landscape:px-[max(20px,env(safe-area-inset-left))]">
        {(MONDES as { id: string; nom: string; pays: string; image: string }[]).map((m) => {
          const l = (MISSIONS as Mission[]).filter((x) => x.monde === m.id && x.type !== "boutique"), faites = l.filter((x) => prog.faites[x.id]).length;
          return (
            <button key={m.id} onClick={() => onPartir(m.id)} className="his-monde relative min-h-0 flex-1 overflow-hidden rounded-[24px] text-left text-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
              <span className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2">
                <span><span className="block text-[12px] font-semibold leading-tight text-white/75">{m.pays}</span><span className={cn("block text-[clamp(26px,7vmin,40px)] leading-[0.95]", CLASSE_SCORE)}>{m.nom}</span></span>
                <span className="text-[13px] font-bold tabular-nums">{faites}/{l.length}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ───────────────────────────────────────────────────────────── le mode histoire
const NOM_VILLE: Record<string, string> = { roubaix: "Roubaix", marcq: "Marcq-en-Barœul", peronne: "Péronne-en-Mélantois", rio: "Rio de Janeiro", tokyo: "Tokyo" };

export function Histoire({ apparence, photo, nom, match, charge, erreur: echec, score, onMatch, onQuitter }: {
  apparence: Apparence | null; photo: string | null; nom: string; match: MatchHistoire | null; charge: number | null; erreur: string | null; score: ScoreMatch; onMatch: (m: MatchHistoire | null) => void; onQuitter: () => void;
}) {
  const boite = useRef<HTMLDivElement>(null);
  const [prog, setProg] = useState<Progression>(() => (typeof window === "undefined" ? NEUF : lire()) as Progression);
  const garder = useCallback((p: Progression) => { ecrire(p); setProg(p); return p; }, []);
  const progRef = useRef(prog);
  useEffect(() => { progRef.current = prog; }, [prog]);
  const essai = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("histoire");
  const [ou, setOu] = useState<{ monde: string; depart: string | null; n: number } | null>(() => { const m = essai ? (missionDe(essai) as Mission | null) : null; return m ? { monde: m.monde, depart: m.id, n: 0 } : null; });
  const [a, setA] = useState<Aventure | null>(null);
  const [etat, setEtat] = useState<EtatMonde | null>(null);
  const [progres, setProgres] = useState(0);
  const [erreur, setErreur] = useState(false);
  const [feuille, setFeuille] = useState<null | "pays" | "carte" | "terrain" | "album">(null);
  // ce qu'on vient de trouver chez les gens, et les photos des objets (tirées par le moteur, une fois)
  const [trouve, setTrouve] = useState<{ no: number; t: Trouve } | null>(null);
  const [photos, setPhotos] = useState<Record<string, string> | null>(null);
  const [fin, setFin] = useState<null | { mission: Mission; gagne: boolean; avant: Progression; apres: Progression; score?: [number, number] }>(null);
  const [clavier, setClavier] = useState(false);
  // la photo de ta carte : celle de l'app si tu en as une, sinon ton joueur pris en photo dans la rue
  const [portrait, setPortrait] = useState<string | null>(null);
  const enMatch = !!match;

  // ── lancer un cinq contre cinq ──
  const partir = useCallback((m: Mission, t: Tournoi | null) => {
    const T = t ? (tableau(t.nation, t.graine) as { tour: string; nation: string; force: number }[])[t.tour] : null;
    onMatch({
      cle: `${m.id}:${t?.tour ?? 0}:${Date.now()}`, mission: m, terrain: m.salle ? "salle" : "hippodrome", ville: m.salle || m.decor === "hippodrome" ? null : m.ville, feminine: m.equipe === "feminine",
      tenues: tenuesDuMatch(...((T ? [t!.nation, T.nation] : [m.tenue ?? "noirs", m.tenueAdverse ?? "blancs"]) as [string, string])) as [string, string], force: T?.force ?? m.force ?? 1, noms: T ? [nationDe(t!.nation).nom, nationDe(T.nation).nom] : [m.equipe === "feminine" ? "Les Numéros 10" : "Ton équipe", m.adverse ?? "En face"], lieu: m.lieu, tour: T ? { mot: T.tour } : null,
    });
    setFeuille(null);
  }, [onMatch]);
  const lancerRef = useRef<(m: Mission) => void>(() => {});
  const finRueRef = useRef<(m: Mission, r: { gagne: boolean; style: number }) => void>(() => {});
  const fouilleRef = useRef<(d: { lieu: string; type: "fouille" | "tresor"; id: string }) => Trouve | null>(() => null);
  useEffect(() => {
    lancerRef.current = (m) => { if (m.tournoi) { a?.pauser(true); setFeuille("pays"); } else partir(m, null); };
    finRueRef.current = (m, r) => { const avant = progRef.current, q = finir(avant, m, r); garder(q.p); setFin({ mission: m, gagne: r.gagne, avant, apres: q.p }); };
    fouilleRef.current = (d) => {
      const r = (d.type === "tresor" ? prendreTresor(progRef.current, d.id, jourDe()) : fouiller(progRef.current, d.lieu, d.id, jourDe())) as { p: Progression; trouve: Trouve } | null; if (!r) return null;
      garder(r.p); progRef.current = r.p; void a?.majProgression(r.p); if (r.trouve.type === "tresor" && a) setPhotos((q) => q ?? a.album()); setTrouve((q) => ({ no: (q?.no ?? 0) + 1, t: r.trouve })); return r.trouve;
    };
  });
  useEffect(() => { if (!trouve) return; const t = window.setTimeout(() => setTrouve(null), trouve.t.type === "pieces" ? 1500 : trouve.t.type === "artefact" ? 2400 : trouve.t.prime ? 4200 : 3000); return () => window.clearTimeout(t); }, [trouve]);

  // ── le monde en 3D : monté quand on part, démonté pendant un cinq contre cinq ──
  useEffect(() => {
    if (!ou || enMatch || !boite.current) return;
    let fini = false, monde: Aventure | null = null;
    (async () => {
      try {
        const { creerAventure } = await import("@/lib/jeu/aventure/aventure.js");
        // ta tête en 3D, gardée sur l'appareil, est aussi celle de la ville (absente : la tête à composants)
        if (typeof apparence?.tete3d === "string") {
          try { const T = await import("@/lib/jeu/tete-tripo.js"), o = await T.lireGlb(apparence.tete3d); if (o) await T.poserTete(apparence.tete3d, o, apparence); } catch {}
        }
        if (fini || !boite.current) return;
        const petit = Math.min(window.innerWidth, window.innerHeight) < 600;
        const options = {
          apparence, progression: progRef.current, monde: ou.monde, depart: ou.depart, tempsVoulu: new URLSearchParams(window.location.search).get("temps"), reduit: window.matchMedia("(prefers-reduced-motion: reduce)").matches, fin: !petit && (navigator.hardwareConcurrency || 4) >= 8,
          surEtat: (e: EtatMonde) => { if (!fini) setEtat({ ...e }); },
          surProgres: (p: number) => { if (!fini) setProgres(p); },
          surMission: (m: Mission) => { if (!fini) lancerRef.current(m); },
          surFinRue: (m: Mission, r: { gagne: boolean; style: number }) => { if (!fini) finRueRef.current(m, r); },
          surFouille: (d: { lieu: string; type: "fouille" | "tresor"; id: string }) => (fini ? null : fouilleRef.current(d)),
        };
        monde = (await creerAventure(boite.current, options as unknown as Parameters<typeof creerAventure>[1])) as unknown as Aventure;
        if (fini) { monde.detruire(); return; }
        if (!photo) setPortrait(monde.portrait());
        setA(monde);
        if (new URLSearchParams(window.location.search).has("banc")) (window as unknown as { __bolaMonde: Aventure }).__bolaMonde = monde;
      } catch (e) { console.error(e); if (!fini) setErreur(true); }
    })();
    return () => { fini = true; monde?.detruire(); setA(null); setEtat(null); setProgres(0); };
  }, [ou, enMatch, apparence, photo]);

  // ── la fin d'un cinq contre cinq : le score vient de la page ──
  const matchFini = match && score?.phase === "fin" ? match : null;
  const compte = useRef<string | null>(null);
  useEffect(() => {
    if (!matchFini || compte.current === matchFini.cle || !score) return;
    compte.current = matchFini.cle;
    const fait: [number, number] = [score.noirs, score.blancs], gagne = fait[0] > fait[1], avant = progRef.current, m = matchFini.mission, t = avant.tournoi;
    // un tournoi ne paie qu'à la fin : entre les deux, on monte d'un tour
    if (m.tournoi && t) { const dernier = t.tour >= m.tournoi - 1, apres = garder(gagne ? (dernier ? { ...(finir(avant, m, { gagne: true }) ).p, tournoi: null } : { ...avant, tournoi: { ...t, tour: t.tour + 1 } }) : avant); setFin({ mission: m, gagne, avant, apres, score: fait }); return; }
    const q = finir(avant, m, { gagne }); garder(q.p); setFin({ mission: m, gagne, avant, apres: q.p, score: fait });
  }, [matchFini, score, garder]);
  const revenir = (id: string, monde: string) => { setFin(null); setOu((o) => ({ monde, depart: id, n: (o?.n ?? 0) + 1 })); onMatch(null); };

  // ── les cartes, posées à chaque image sans passer par React ; celles qui se gênent se réduisent à leur pastille ──
  const cartes = useRef(new Map<string, HTMLButtonElement>()), alti = useRef<HTMLSpanElement>(null), jauge = useRef<HTMLSpanElement>(null), portee = useRef<HTMLSpanElement>(null);
  const missions = useMemo(() => (MISSIONS as Mission[]).filter((m) => m.monde === ou?.monde), [ou?.monde]);
  useEffect(() => {
    if (!a) return;
    const poids = new Map(missions.map((m) => [m.id, m.or ? 0 : m.type === "match" ? 1 : m.type === "boutique" ? 3 : 2]));
    a.surImage((v) => {
      if (alti.current) alti.current.textContent = nombre(v.altitude);
      // la frappe qui se charge : l'anneau du bouton, et la distance au-dessus du rond où elle tombe (sur une mission, sa carte le dit)
      if (jauge.current) jauge.current.style.setProperty("--p", v.frappe.toFixed(3));
      if (portee.current) { const w = v.vise, on = w.on && !w.id, el = portee.current; el.style.opacity = on ? "1" : "0"; if (on) { const t = `${w.d < 40 ? Math.round(w.d) : Math.round(w.d / 5) * 5} m`; if (el.textContent !== t) el.textContent = t; el.style.transform = `translate(${Math.min(v.l - 40, Math.max(40, w.x)).toFixed(1)}px, ${Math.min(v.h - 60, Math.max(70, w.y - 22)).toFixed(1)}px) translate(-50%, -100%)`; } }
      // les coins déjà pris : la carte et les pièces à gauche, l'altitude ou le plan à droite
      const air = !v.sol, coins = [[128, 28, 256, 60], air ? [v.l - 62, 26, 124, 56] : [v.l - 62, 66, 124, 132], ...(air ? [] : [[v.l - 85, v.h - 95, 170, 190]])], prises: number[][] = [...coins], l = v.cartes.filter((c) => poids.has(c.id)).sort((p, q) => Number(q.cible ?? 0) - Number(p.cible ?? 0) || poids.get(p.id)! - poids.get(q.id)! || p.d - q.d);
      for (const c of l) {
        const el = cartes.current.get(c.id); if (!el) continue; if (!c.on) { if (el.style.opacity !== "0") { el.style.opacity = "0"; el.style.pointerEvents = "none"; } continue; }
        const e = c.cible ? Math.max(0.82, c.e) : c.e * 0.92, w = 150 * e, h = 48 * e, gene = (L: number) => prises.some((r) => Math.abs(r[0] - c.x) < (r[2] + L) / 2 + 4 && Math.abs(r[1] - (c.y - h / 2)) < (r[3] + h) / 2 + 3), petite = !c.cible && (gene(w) || (!air && c.d > 160));
        if (petite && gene(h)) { el.style.opacity = "0"; el.style.pointerEvents = "none"; continue; }
        const x = c.cible ? Math.min(v.l - w / 2 - 8, Math.max(w / 2 + 8, c.x)) : c.x, y = coins.reduce((b, r) => (Math.abs(r[0] - x) < (r[2] + w) / 2 && b - h < r[1] + r[3] / 2 ? r[1] + r[3] / 2 + h + 4 : b), c.y);
        prises.push([x, y - h / 2, petite ? h : w, h]); el.dataset.petite = petite ? "1" : "0"; el.dataset.cible = c.cible ? "1" : "0"; el.style.opacity = "1"; el.style.pointerEvents = air ? "auto" : "none"; el.style.zIndex = c.cible ? "9" : "1";
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) scale(${e.toFixed(3)})`; const q = el.querySelector("[data-loin]"); if (q) { const t = c.cible ? (c.d > 950 ? `${(c.d / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(c.d / 5) * 5} m`) : ""; if (q.textContent !== t) q.textContent = t; }
      }
    });
    return () => a.surImage(null);
  }, [a, missions]);

  const proche = etat?.proche ? (missionDe(etat.proche) as Mission | null) : null;
  const devant = etat?.boutique?.objet ? (objet(etat.boutique.objet) as Objet | null) : null;
  const prendre = (o: Objet) => { const p = acheter(progRef.current, o) as Progression | null; if (p) { garder(p); progRef.current = p; void Promise.resolve(a?.majProgression(p)).then(() => { if (a && !photo) setPortrait(a.portrait()); }); } };
  const etatRef = useRef(etat);
  const acheterRef = useRef<() => void>(() => {});
  useEffect(() => { etatRef.current = etat; acheterRef.current = () => { if (devant) prendre(devant); }; });

  // ── le clavier et la souris ──
  const ouvert = !!feuille || !!fin;
  useEffect(() => {
    if (!a) return; const tenues = new Set<string>();
    const stick = () => { const k = (...c: string[]) => c.some((q) => tenues.has(q)); let x = Number(k("KeyD", "ArrowRight")) - Number(k("KeyA", "ArrowLeft")), y = Number(k("KeyW", "ArrowUp")) - Number(k("KeyS", "ArrowDown")); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const maj = k("ShiftLeft", "ShiftRight"); a.commander({ x, y, sprint: maj, piquer: maj }); };
    const bas = (e: KeyboardEvent) => {
      if (ouvert || e.ctrlKey || e.metaKey) return; setClavier(true); if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault(); if (e.repeat) return; const j = etatRef.current?.jeu; if (j?.type === "duel") return; tenues.add(e.code); stick(); // (en duel, le clavier est celui des matchs : duel-vue.js)
      if (!j && e.code === "KeyF") a.armer(); if (!j && e.code === "KeyB") a.ballon();
      if (e.code === "Space") { if (j) a.toucher("passe"); else a.sauter(); }
      if (e.code === "KeyE" || e.code === "Enter") { if (j) a.toucher("passe"); else if (etatRef.current?.boutique) acheterRef.current(); else a.agir(); }
      const g = { KeyI: "tete", KeyK: "equilibre", KeyJ: "genou", KeyL: "poitrine" }[e.code]; if (g) a.toucher(g);
    };
    const haut = (e: KeyboardEvent) => { if (tenues.delete(e.code) && e.code === "KeyF") a.lacher(); stick(); }, perdu = () => { if (tenues.has("KeyF")) a.annuler(); tenues.clear(); stick(); };
    addEventListener("keydown", bas); addEventListener("keyup", haut); addEventListener("blur", perdu);
    return () => { removeEventListener("keydown", bas); removeEventListener("keyup", haut); removeEventListener("blur", perdu); perdu(); };
  }, [a, ouvert]);
  const regard = useRef({ id: -1, x: 0, y: 0 });
  const regarder = {
    onPointerDown: (e: EvenementPointeur<HTMLDivElement>) => { if (regard.current.id !== -1) return; e.currentTarget.setPointerCapture(e.pointerId); regard.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (e.pointerType !== "mouse") setClavier(false); },
    onPointerMove: (e: EvenementPointeur<HTMLDivElement>) => { const r = regard.current; if (!a || e.pointerId !== r.id) return; a.tourner((e.clientX - r.x) * 0.0062, (e.clientY - r.y) * 0.0048); r.x = e.clientX; r.y = e.clientY; },
    onPointerUp: (e: EvenementPointeur<HTMLDivElement>) => { if (e.pointerId === regard.current.id) regard.current.id = -1; },
    onPointerCancel: () => { regard.current.id = -1; },
  };

  const air = etat?.phase === "chute" || etat?.phase === "voile";
  const fermerFeuille = () => { setFeuille(null); a?.pauser(false); };

  return (
    <div className={cn("his absolute inset-0 z-[5] select-none overflow-hidden text-white", enMatch && "pointer-events-none")}>
      {!enMatch && <div className="absolute inset-0 bg-[#c3d3df]" />}
      {!enMatch && <div ref={boite} className="absolute inset-0" />}
      {ou && !enMatch && a && etat && !fin && (
        <>
          <div className="absolute inset-0 touch-none" {...regarder} />
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {missions.map((m) => (
              <CarteMission key={m.id} m={m} faite={!!prog.faites[m.id]} refs={(el) => { if (el) cartes.current.set(m.id, el); else cartes.current.delete(m.id); }} onViser={() => a.viser(m.id)} />
            ))}
          </div>
          {!etat.jeu && !clavier && <Stick a={a} />}
          <div className="pointer-events-none absolute inset-0"><Boutons a={a} etat={etat} clavier={clavier} jauge={(el) => { jauge.current = el; }} /></div>
          <span ref={portee} className={cn("pointer-events-none absolute left-0 top-0 text-[clamp(17px,5vmin,24px)] leading-none tabular-nums opacity-0 [text-shadow:0_1px_8px_rgba(0,0,0,.7)]", CLASSE_SCORE)} />
          {etat.jeu && <ScoreRue j={etat.jeu} />}

          {/* en haut : quitter, ta note, tes pièces ; à droite, l'altitude ou la petite carte */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-[max(14px,env(safe-area-inset-left))]" style={{ paddingTop: "calc(env(safe-area-inset-top) + 12px)" }}>
            <div className="flex items-center gap-2">
              <button aria-label={etat.jeu ? "Arrêter" : etat.dedans ? "Sortir" : "Quitter"} onClick={() => (etat.jeu ? a.quitterRue() : etat.dedans ? a.sortir() : (setOu(null)))} className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur"><span className="h-5 w-5"><Icone nom="fermer" /></span></button>
              {!etat.jeu && (
                <button aria-label="Ta carte" onClick={() => { a.pauser(true); setFeuille("carte"); }} className="pointer-events-auto flex h-10 items-center gap-2.5 rounded-full bg-black/45 pl-3 pr-3.5 backdrop-blur">
                  <span className="h-5 w-5"><Icone nom="carte" /></span>
                  <span className={cn("text-[19px] leading-none", CLASSE_SCORE)}>{noteDe(prog)}</span>
                  <span className="h-1 w-10 overflow-hidden rounded-full bg-white/25"><span className="block h-full bg-white" style={{ width: `${avancee(prog) * 100}%` }} /></span>
                  <Pieces n={nombre(prog.pieces)} className="text-[13px] font-bold" />
                </button>
              )}
              {!etat.jeu && !etat.dedans && !air && <button aria-label="Retomber du ciel" onClick={() => a.retomber()} className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur"><span className="h-[22px] w-[22px]"><Icone nom="ciel" /></span></button>}
            </div>
            {air ? (
              <div className="text-right leading-none [text-shadow:0_1px_10px_rgba(0,0,0,.4)]"><span ref={alti} className={cn("text-[clamp(28px,9vmin,44px)] tabular-nums", CLASSE_SCORE)} /><span className="ml-1 text-[14px] font-bold">m</span></div>
            ) : !etat.jeu && !etat.dedans && <PetiteCarte a={a} etat={etat} noms={NOM_VILLE} prog={prog} />}
          </div>

          {etat.phase === "sol" && proche && !feuille && <Fiche m={proche} prog={prog} clavier={clavier} onJouer={() => a.agir()} />}
          {devant && <Rayon o={devant} prog={prog} onAcheter={() => prendre(devant)} />}
          {trouve && !feuille && <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+62px)] flex justify-center"><Trouvaille key={trouve.no} t={trouve.t} photos={photos} /></div>}
          {etat.message && !proche && <div className="pointer-events-none absolute inset-x-0 bottom-[30%] text-center text-[15px] font-bold [text-shadow:0_1px_8px_rgba(0,0,0,.6)]">{etat.message}</div>}
          {(ou.monde === "nord" || ou.monde === "rio") && <span className="pointer-events-none absolute bottom-[3px] left-1/2 -translate-x-1/2 text-[8px] leading-none text-white/55">{ou.monde === "nord" ? "IGN" : "© OpenStreetMap · EOX, Copernicus Sentinel-2"}</span>}
          {ou.monde === "tokyo" && <span className="pointer-events-none absolute bottom-[3px] left-1/2 -translate-x-1/2 text-[8px] leading-none text-white/55">© OpenStreetMap · 国土地理院</span>}
        </>
      )}

      {/* le chargement : le nom de la ville, le pourcentage */}
      {ou && !enMatch && !a && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#f6f5f1] text-[#111113]">
          <div className={cn("text-[clamp(34px,11vmin,64px)] leading-none", CLASSE_SCORE)}>{(MONDES as { id: string; nom: string }[]).find((m) => m.id === ou.monde)?.nom}</div>
          {erreur ? <button onClick={() => { setErreur(false); setOu({ ...ou, n: ou.n + 1 }); }} className="h-11 rounded-full bg-black px-6 text-[15px] font-bold text-white">Réessayer</button> : <div className="h-1 w-40 overflow-hidden rounded-full bg-black/10"><span className="block h-full rounded-full bg-black transition-[width] duration-300" style={{ width: `${Math.round(progres * 100)}%` }} /></div>}
        </div>
      )}

      {/* une grosse mission se charge : l'affiche */}
      {match && charge != null && (() => {
        const { equipes: E, lieu, mention } = afficheDe(match);
        return (
          <div className="pointer-events-auto absolute inset-0 flex flex-col bg-[#f6f5f1] text-[#111113]">
            <div className="flex min-h-0 flex-1 portrait:flex-col">
              {E.map((e, k) => (
                <div key={k} className="his-camp flex min-w-0 flex-1 items-center justify-center px-6 text-center" data-k={k} style={{ background: e.fond, color: e.encre }}>
                  <span className={cn("text-[clamp(28px,9.5vmin,72px)] leading-[0.95]", CLASSE_SCORE)}>{e.nom.toUpperCase()}</span>
                </div>
              ))}
            </div>
            <div className="flex shrink-0 items-center justify-between gap-5 px-[max(22px,env(safe-area-inset-left))] pt-4" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 18px)" }}>
              <div className="min-w-0"><div className="truncate text-[12px] font-semibold opacity-60">{mention}</div><div className="truncate text-[19px] font-bold leading-tight">{lieu}</div></div>
              {echec ? <button onClick={() => onMatch(null)} className="h-11 shrink-0 rounded-full bg-black px-6 text-[15px] font-bold text-white">Retour en ville</button> : <div className="h-1 w-40 shrink-0 overflow-hidden rounded-full bg-black/10"><span className="block h-full rounded-full bg-black transition-[width] duration-300" style={{ width: `${Math.round(charge * 100)}%` }} /></div>}
            </div>
          </div>
        );
      })()}

      {!ou && !enMatch && <Voyage prog={prog} onPartir={(monde) => setOu({ monde, depart: null, n: 0 })} onFermer={onQuitter} />}

      {feuille === "pays" && a && (
        <ChoixPays prog={prog} onFermer={fermerFeuille} onRecommencer={() => garder({ ...prog, tournoi: null })} onChoisir={(id) => garder({ ...prog, tournoi: { nation: id, tour: 0, graine: Math.floor(Math.random() * 1e6) } })} onJouer={() => partir(missionDe("afrique") as Mission, prog.tournoi)} />
      )}
      {feuille === "carte" && a && <MaCarte prog={prog} photo={photo ?? portrait} nom={nom} onPorter={prendre} onTerrain={() => setFeuille("terrain")} onAlbum={() => { setPhotos((q) => q ?? a.album()); setFeuille("album"); }} onFermer={fermerFeuille} />}
      {feuille === "album" && a && photos && <Album prog={prog} photos={photos} onPorter={prendre} onFermer={() => setFeuille("carte")} />}
      {feuille === "terrain" && <VraiTerrain prog={prog} onGain={(p) => { garder(p); progRef.current = p; }} onFermer={fermerFeuille} />}

      {fin && (() => {
        const m = fin.mission, t = m.type === "match", suite = t && m.tournoi && fin.gagne && fin.apres.tournoi;
        return (
          <div className="pointer-events-auto">
            <Fin
              titre={suite ? `${m.titre} · ${(tableau(fin.apres.tournoi!.nation, fin.apres.tournoi!.graine) as { tour: string }[])[fin.apres.tournoi!.tour - 1].tour}` : `${m.titre} · ${m.lieu}`} score={fin.score} gagne={fin.gagne} avant={fin.avant} apres={fin.apres} photo={photo ?? portrait} nom={nom}
              bouton={suite ? "Match suivant" : fin.gagne ? "Continuer" : "Rejouer"} onSuite={() => { if (suite) { setFin(null); partir(m, fin.apres.tournoi); } else if (!fin.gagne && t) { setFin(null); partir(m, m.tournoi ? fin.apres.tournoi : null); } else if (t) revenir(m.id, m.monde); else { setFin(null); a?.quitterRue(); if (!fin.gagne) window.setTimeout(() => a?.agir(), 60); } }}
              second={!fin.gagne || suite ? "Retour en ville" : undefined} onSecond={() => { if (t) revenir(m.id, m.monde); else { setFin(null); a?.quitterRue(); } }}
            />
          </div>
        );
      })()}

      <style>{STYLE}</style>
    </div>
  );
}

const STYLE = `
.his-carte { border-radius: 14px; background: #fff; color: #111113; min-height: 44px; will-change: transform, opacity; transform-origin: 50% 100%; box-shadow: 0 8px 26px rgba(10,16,24,.28); transition: opacity .18s; }
.his-carte-tete { min-width: 44px; padding: 0 8px; font-size: 21px; }
.his-carte[data-ton=noir] { background: #111113; color: #fff; }
.his-carte[data-ton=or] { background: linear-gradient(180deg, #f1d48a, #c9a24a); color: #1d1606; }
.his-carte[data-ton=bleu] { background: #dcecf8; }
.his-carte[data-petite="1"] .his-carte-corps { display: none; }
.his-carte[data-cible="1"] { box-shadow: 0 0 0 3px #ff8a4c, 0 10px 30px rgba(10,16,24,.35); }
.his-carte[data-ton=or][data-cible="1"] { box-shadow: 0 0 0 3px #fff, 0 10px 34px rgba(201,162,74,.6); }
.his-rond { position: relative; color: var(--c); background: rgba(10,12,16,.42); box-shadow: inset 0 0 0 1.5px var(--c); transition: transform .1s, background-color .1s; }
.his-duel .jeu-bouton:not([data-tenu]) { background: rgba(10,12,16,.42); }
.his-duel .jeu-bouton + span { color: #fff; }
.his-rond[data-appel] { background: color-mix(in srgb, var(--c) 82%, transparent); color: #0b0c0e; }
.his-appel { position: absolute; inset: 0; border-radius: 50%; box-shadow: 0 0 0 3px #fff; animation: his-appel linear both; }
@keyframes his-appel { from { transform: scale(2.3); opacity: 0; } 45% { opacity: .9; } to { transform: scale(1); opacity: 1; } }
.his-rond[data-tenu] { background: var(--c); color: #0b0c0e; transform: scale(.94); }
.his-jauge { position: absolute; inset: -10px; border-radius: 999px; pointer-events: none; background: conic-gradient(var(--c) calc(var(--p, 0) * 360deg), transparent 0); -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px)); mask: radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px)); }
.his-fiche { box-shadow: 0 16px 44px rgba(10,16,24,.34); animation: his-monte .28s cubic-bezier(.2,.9,.3,1.1) both; }
.his-feuille { box-shadow: 0 26px 70px rgba(0,0,0,.4); animation: his-pose .3s cubic-bezier(.2,.9,.3,1.05) both; }
.his-trouve { box-shadow: 0 16px 44px rgba(10,16,24,.34); animation: his-trouve .34s cubic-bezier(.2,.9,.3,1.25) both; }
@keyframes his-trouve { from { opacity: 0; transform: translateY(16px) scale(.86) } to { opacity: 1; transform: none } }
.his-saute { display: inline-block; animation: his-saute .26s cubic-bezier(.2,.9,.3,1.3) both; }
.his-camp { animation: his-camp .5s cubic-bezier(.2,.8,.2,1) both; }
.his-camp[data-k="1"] { animation-name: his-camp-d; }
@keyframes his-camp { from { transform: translateX(-18%); opacity: 0 } }
@keyframes his-camp-d { from { transform: translateX(18%); opacity: 0 } }
.his-barre { animation: his-barre 1s .2s cubic-bezier(.3,.8,.2,1) both; }
@keyframes his-monte { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }
@keyframes his-pose { from { opacity: 0; transform: translateY(12px) scale(.98) } to { opacity: 1; transform: none } }
@keyframes his-saute { from { transform: scale(1.35) } to { transform: none } }
@keyframes his-barre { from { width: 0 } }
@media (prefers-reduced-motion: reduce) { .his-fiche, .his-feuille, .his-saute, .his-barre, .his-camp, .his-trouve { animation: none } }
`;
