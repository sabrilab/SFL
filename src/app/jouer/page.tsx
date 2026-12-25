"use client";

// Jouer : le jeu de foot de Bola (Sabri, 02/11/2026 : « je veux du FIFA »,
// vertical, au pouce, les joueurs en 3D avec leur visage).
//
// 03/11 : « le plateau Bola avec un gameplay de 5 contre 5, à fond ». Les Noirs
// contre les Blancs sur le plateau BOLA, un match minuté. Le moteur est dans
// lib/jeu (three.js, chargé seulement ici) ; cette page tient le plein écran,
// le tableau du haut (score, chrono), les écrans d'avant et d'après. Ta tête
// porte ta photo du studio ; les autres sont des statues.
//
// Gestes, dans le bas de l'écran : glisser = courir (loin = sprint) ; toucher =
// passe (ou tacle en défense) ; coup sec vers la droite = frappe ; coup sec
// vers le haut ou le bas = dribble ; sans la balle, coup sec vers le porteur = tacle glissé ; un second doigt = le stick
// droit des gestes techniques (bola-app#26, lot 3). Depuis bola-app#23, le
// match est une simulation physique à pas fixe (lib/jeu/sim) : élan, contacts, ballon libre, gardiens qui lisent la
// trajectoire ; ?banc&graine=N rejoue le même match. La caméra est sur le côté, comme à la télé. Pas de texte d'aide : un pouce fantôme montre le geste tant
// qu'on n'a pas touché l'écran (pas quand on joue à la manette).
//
// Les manettes (bola-app#23) : s'il y en a une de visible (le navigateur ne la montre qu'après un appui), « Jouer » ouvre
// l'écran Manettes (./manettes.tsx) : qui joue les Noirs, qui joue les Blancs (une manette, Noirs contre l'IA ; deux,
// Noirs contre Blancs). A / ✕ ou Menu sur une manette, avant le match, l'ouvre aussi ; Menu / Options ou « Jouer » le
// lance. Une manette branchée ou débranchée en plein match ne l'arrête pas : l'IA reprend son équipe. Menu / Options
// met en pause (deux barres au milieu, sans texte ; Échap ou P au clavier ; un toucher sur le voile reprend). Sur
// l'écran d'attente, une manette branchée apparaît tout de suite en petit au-dessus de « Jouer ». (bola-app#26, lot 3)
// L'écran Manettes ouvre le schéma des touches (./touches.tsx ; Vue / Share sur la manette aussi).
// (bola-app#32, lot B) « IA contre IA » : sous « Jouer » avant le match (et après), et dans la pause ; l'IA joue les deux
// équipes (le mode démonstration d'un stream : un nouveau match repart seul après la fin) ; une manette, une touche ou
// un toucher reprend la main. Le plan d'une équipe (pressing, équilibre, bloc bas : la croix de la manette, 1 2 3 au
// clavier ; l'IA qui s'adapte au score et au temps) s'affiche un instant sous le score, en un court libellé noir et blanc.
// (bola-app#32, lot C) Pendant le match, le panneau des touches (./panneau-touches.tsx) montre sur un côté les touches
// utiles de l'appareil qui joue, selon la phase ; Vue / Share, H au clavier ou un toucher sur le panneau le masquent
// (affiché par défaut, le choix gardé dans le navigateur) ; masqué, l'écran est propre (le mode d'un stream). En
// paysage, le score et le temps sont plus grands (lisibles pour un spectateur en 16:9). (25/12) Au doigt, ils sont en haut à
// gauche (scoreAGauche) : au milieu, ils cachaient la flèche du joueur qu'on tient dès qu'il partait sur l'aile d'en face.
// (14/12) « Sur la table » (./realite.tsx) : la réalité augmentée, le match en maquette sur la table, mêmes commandes.
// (15/12) « À deux » (./en-ligne.tsx) : un match contre un pote, chacun sur son appareil (un code, un lien).
// (15/12) « Ton avatar » (./avatar.tsx) : ta tête, de zéro ou d'après une photo, gardée sur l'appareil ; elle va à
// l'attaquant des Noirs (ton équipe).
// (22/12, Bola : « mettre des vrais noms de joueurs qu'on a dans l'appli ») Qui joue (./effectifs.ts) : deux équipes de sept,
// les joueurs de la ligue avec leurs stats et leur tête. Au salon, elles changent sans recharger le stade (ton avatar validé,
// un pote qui arrive, « Autres équipes »). L'écran des compositions (./compo.tsx) s'ouvre du salon, de la pause et de la
// mi-temps : le banc, le dispositif, le plan. Deux mi-temps, avec leur tableau (MiTemps, ./diffusion.tsx).
// (22/12) « Histoire » (./histoire.tsx) : on tombe du ciel sur une ville, on y marche, on y prend ses missions ; une grosse
// mission revient ici, en cinq contre cinq, avec ses tenues, sa force et la ville autour du terrain.
// (17/12) L'habillage de la diffusion (./diffusion.tsx), comme à la télé : les vraies cartes de l'app (BolaCard) avec
// le portrait de chaque joueur pris dans le match, qui arrivent en se retournant ; au plateau, l'avant-match (le lieu, les
// compositions, le duel, le coup d'envoi) ; le tableau de la télé et sa languette (arrêt, poteau, dernière minute) ; au
// but, la carte du buteur en bas, puis le ralenti habillé (volet, « Ralenti », buteur contre gardien) ; l'homme du match.

import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { BoutonRetour } from "@/components/layout/bouton-retour";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { isAdmin } from "@/lib/sfl/admin";
import { photoPerso, rafraichirPhotos } from "@/lib/sfl/photos";
import { cn } from "@/lib/utils";
import { EcranManettes, ManettesVues, type MagasinManettes } from "./manettes";
import { SchemaTouches, type Appareil } from "./touches";
import { PanneauTouches, TOUCHE_PANNEAU, type InfoPanneau } from "./panneau-touches";
import { CommandesTactiles, type MatchTactile } from "./tactile";
import { BarreRealite, BoutonRealite, useRealite, type MatchAR } from "./realite";
import EditeurAvatar, { lireAvatar, type Apparence } from "./avatar";
import { useEnLigne, PanneauDeux, BandeauLigne, type MatchLigne } from "./en-ligne";
import { AFFICHE, LAffiche, BandeauScore, CarteJoueur, FinDuMatch, Habillage, MiTemps, Ralenti, STYLE_DIFFUSION, TiersBut, Volet, type Annonce, type But, type FicheChiffres, type MatchDiffusion, type Portrait } from "./diffusion";
import { Histoire, afficheDe, type MatchHistoire } from "./histoire";
import { EcranCompos, type MatchCompo } from "./compo";
import { EcranDribbles, type MatchDribbles, type VueEcole } from "./dribbles";
import { allureDe, cleDe, equipesDe, versReseau, type Equipes, type Partie } from "./effectifs";
// la police du score et de « BUT » : un mot à changer dans lib/jeu/police.js pour passer à Inter 800 (décision 1 de #25)
import { CLASSE_SCORE } from "@/lib/jeu/police.js";

type Etat = {
  terrain?: "salle" | "hippodrome";
  plus?: { x: number; y: number; sol: number } | null;
  enLigne?: { equipe: number } | null;
  /** (23/12) sifflet : les derniers plans, au coup de sifflet final (sim/final.js) ; fin vient avec le score */
  phase: "attente" | "intro" | "engagement" | "jeu" | "but" | "mitemps" | "sifflet" | "fin";
  noirs: number;
  blancs: number;
  reste: number;
  message: string | null;
  buteur: "moi" | "noirs" | "blancs" | null;
  pause: boolean;
  manettes: boolean;
  ralenti: boolean;
  /** (23/12) un plan de coupe est à l'écran (sim/coupe.js) : une occasion manquée, un bel arrêt */
  coupe: boolean;
  volet: number; // (23/12) le volet de la télé : il grandit à chaque passage (match.js, sousLeVolet)
  /** (25/12) la fête du but : 0, la télé est encore sur le but ; 1, elle a rejoint le buteur ; 2, son second plan */
  fete: 0 | 1 | 2;
  /** (25/12) l'angle du ralenti à l'écran : 0, le premier, sur la frappe */
  angle: number;
  elan: [number, number];
  fiche: null | FicheChiffres;
  demo: boolean;
  qualite: "auto" | "leger" | "normal" | "eleve";
  tactique: { n: number; lignes: { e: number; plan: string; nom: string; style: string }[] } | null;
  panneau: InfoJeu[];
  // (17/12) la diffusion : la dernière annonce (but, arrêt, poteau, dernière minute) et les buts du match
  annonce?: Annonce | null;
  buts?: But[];
  // (22/12) à la mi-temps, les équipes prêtes à reprendre ; combien de portraits sont pris (l'écran se redessine avec eux)
  prets?: [boolean, boolean];
  photos?: number;
  /** (24/12) l'écran « Dribbles » : ce que son joueur montre sur le terrain (rendu/ecole-vue.js) */
  ecole?: VueEcole;
};
// (14/12) le match dit aussi « tactile » : les commandes tactiles portent leurs noms elles-mêmes, sans le panneau
type InfoJeu = Omit<InfoPanneau, "appareil"> & { appareil: InfoPanneau["appareil"] | "tactile" };
type Match = {
  demarrer: () => void;
  detruire: () => void;
  vitrine: (o: { equipe: number; pote: boolean } | null) => void;
  salon: (ouvert: boolean) => void;
  reprendre: () => void;
  qualite: (mode: "auto" | "leger" | "normal" | "eleve") => void;
  passer: () => void;
  demo: () => void;
  reprendreMain: () => void;
  manettes: MagasinManettes & { reconnues: () => number };
} & MatchTactile &
  MatchAR &
  MatchLigne &
  MatchCine &
  MatchDiffusion &
  MatchDribbles &
  MatchCompo & { equipes: (eq: Equipes, allure: ReturnType<typeof allureDe>) => Promise<boolean> };

const chrono = (s: number) => {
  const t = Math.max(0, Math.ceil(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
const rien = () => () => {};
// (lot C) le panneau des touches masqué : gardé dans le navigateur (en try/catch : stockage absent ou refusé)
const CLE_PANNEAU = "bola-jeu-panneau-touches";
const lirePanneauCache = () => {
  try {
    return localStorage.getItem(CLE_PANNEAU) === "cache";
  } catch {
    return false;
  }
};
// (15/12 : « je vois le jeu, mais j'ai pas les commandes ») un écran tactile, même quand le pointeur principal est fin :
// un iPad avec clavier ou trackpad, un ordinateur à écran tactile, une app posée sur l'écran d'accueil
const estTactile = () => {
  try {
    return window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(any-pointer: coarse)").matches || (navigator.maxTouchPoints ?? 0) > 0;
  } catch {
    return false;
  }
};

// (15/12, Sabri : « tu le fais à l'hippodrome de Marcq […] le terrain city ») le décor : le city de l'hippodrome de
// Marcq (par défaut) ou le plateau BOLA (la salle) ; gardé dans le navigateur, ?terrain=salle|hippodrome l'impose
type Terrain = "salle" | "hippodrome";
const CLE_TERRAIN = "bola27.terrain";
const lireTerrain = (): Terrain => {
  try {
    const u = new URLSearchParams(window.location.search).get("terrain");
    if (u === "salle" || u === "hippodrome") return u;
    // (17/12, Sabri : « le fond, quand il y a le joueur, au début, ça peut être le stade de Bola ») le Stade BOLA par
    // défaut ; l'hippodrome se choisit dans les cartes du menu
    return localStorage.getItem(CLE_TERRAIN) === "hippodrome" ? "hippodrome" : "salle";
  } catch {
    return "salle";
  }
};

// (17/12) les deux terrains, pour les cartes du menu et leur aperçu (images prises dans le jeu : public/jeu/menu/)
const TERRAINS: { cle: Terrain; nom: string; court: string; lieu: string; images: string[] }[] = [
  { cle: "salle", nom: "Stade BOLA", court: "Stade BOLA", lieu: "En salle · le plateau BOLA", images: [0, 1, 2].map((k) => `/jeu/menu/salle-${k}.webp`) },
  { cle: "hippodrome", nom: "Hippodrome de Marcq", court: "Hippodrome", lieu: "Le city · Marcq-en-Barœul · en plein air", images: [0, 1, 2].map((k) => `/jeu/menu/hippodrome-${k}.webp`) },
];

/** (17/12) L'aperçu d'un terrain : ses images en fondu, son nom, et le choisir. */
function ApercuTerrain({ cle, actuel, onChoisir, onFermer }: { cle: Terrain; actuel: Terrain | null; onChoisir: () => void; onFermer: () => void }) {
  const T = TERRAINS.find((t) => t.cle === cle)!;
  const [k, setK] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setK((v) => (v + 1) % T.images.length), 3200);
    return () => clearInterval(id);
  }, [T.images.length]);
  return (
    <div className="fixed inset-0 z-[75] flex flex-col bg-black text-white" onPointerDown={(e) => e.stopPropagation()} style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {T.images.map((src, n) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src}
            src={src}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[1400ms] ease-out"
            style={{ opacity: n === k ? 1 : 0, transform: n === k ? "scale(1.06)" : "scale(1)" }}
          />
        ))}
        <span className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-black/40" />
        <button onClick={onFermer} aria-label="Fermer" className="absolute left-4 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 px-6 pb-5 landscape:flex-row landscape:items-end landscape:justify-between landscape:px-[max(24px,env(safe-area-inset-right))]">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/60">{T.lieu}</div>
            <div className={cn("mt-1 text-[40px] uppercase leading-[0.95]", CLASSE_SCORE)}>{T.nom}</div>
            <div className="mt-3 flex gap-1.5">
              {T.images.map((src, n) => (
                <button key={src} aria-label={`Image ${n + 1}`} onClick={() => setK(n)} className={cn("h-[3px] w-6 rounded-full", n === k ? "bg-white" : "bg-white/30")} />
              ))}
            </div>
          </div>
          <button
            onClick={onChoisir}
            className="h-14 w-full shrink-0 rounded-full bg-white text-[17px] font-bold text-black landscape:w-[260px]"
          >
            {actuel === cle ? "Jouer ici" : "Choisir ce terrain"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Un des petits boutons du salon, deux par rangée. */
/** (24/12) Sous le bouton de l'écran « Dribbles » : les touches de la manette branchée, celles du clavier, ou rien (au doigt). */
const appareilDe = (magasin: MagasinManettes | null): Appareil | null => {
  const pads = magasin?.instantane().pads.filter((p) => p.reconnue) ?? [];
  if (pads.length) return pads.every((p) => p.marque === "playstation") ? "playstation" : "xbox";
  return estTactile() ? null : "clavier";
};

const BoutonSalon = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className="h-11 truncate rounded-full border border-white/60 px-3 text-[14px] font-semibold text-white"
  >
    {children}
  </button>
);

/** (22/12) Le banc de captures (?banc) joue sans équipes, dix joueurs pareils, sauf avec ?equipes. */
const sansEquipes = () => {
  const q = new URLSearchParams(window.location.search);
  return q.has("banc") && !q.has("equipes");
};
const tirer = () => 1 + Math.floor(Math.random() * 1e6);

type Profil = { nom: string; niveau: number; grade: string; note: number };
type Etiquette = { on: boolean; sec: boolean; x: number; y: number; e: number; j: number; l: number };
type MatchCine = MatchDiffusion & { profils: Profil[]; etiquette: (o: Etiquette) => Etiquette };

/**
 * (15/12, Sabri : « quand on filme le mec, mettre son nom au-dessus […] très social », « on met sa carte en haut à droite
 * ou en haut à gauche, comme si c'était un duel ») L'habillage des cinématiques : l'étiquette suit la tête du buteur
 * (lue à chaque image dans le match, sans passer par l'état de la page) ; les deux cartes restent dans les coins du haut.
 */
function Cinematique({ match }: { match: MatchCine }) {
  const etiq = useRef<HTMLDivElement>(null);
  const nom = useRef<HTMLSpanElement>(null);
  const niv = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const o: Etiquette = { on: false, sec: false, x: 0, y: 0, e: 0, j: -1, l: 0.05 };
    let raf = 0, vu = -1, mot: HTMLElement | null = null, zone: { x: number; haut: number; bas: number } | null = null;
    // (25/12) la taille de l'image, relue quand elle change ; l'étiquette se pose par transform (left et top refaisaient la mise en page à chaque image)
    const cadre = etiq.current?.parentElement;
    let large = cadre?.clientWidth ?? 0, haute = cadre?.clientHeight ?? 0, ici = "", taille = 0;
    const mesure = new ResizeObserver(() => { large = cadre!.clientWidth; haute = cadre!.clientHeight; });
    if (cadre) mesure.observe(cadre);
    let bandeau: HTMLElement | null = null, score: { g: number; d: number; bas: number } | null = null;
    const image = () => {
      match.etiquette(o);
      const el = etiq.current, B = el?.parentElement;
      if (el && B) {
        const change = o.on && vu !== o.j;
        if (change) {
          vu = o.j;
          // (17/12) le nom du joueur filmé (sa fiche de carte), plus celui de son camp ; (22/12) et son tempérament
          const P = match.joueursProfils[o.j], Q = match.profils[o.e];
          if (nom.current) nom.current.textContent = P?.nom ?? Q.nom;
          if (niv.current) niv.current.textContent = P?.temperament ?? `Niv. ${Q.niveau} · ${Q.grade}`;
          el.dataset.camp = o.e === 0 ? "noir" : "blanc";
          taille = el.offsetHeight; o.l = el.offsetWidth / 2 / large;
        }
        // (22/12) le nom ne passe pas sur le mot du résultat (BUT) : la place du mot n'est relue que quand il change
        const M = document.querySelector<HTMLElement>(".jeu-mot"), S = document.querySelector<HTMLElement>(".dif-bandeau");
        if (M !== mot || change) {
          mot = M;
          const P = M?.parentElement;
          zone = M && P ? { x: ((M.offsetWidth + el.offsetWidth) / 2 / B.clientWidth) * 100 + 1.5, haut: (P.offsetTop / B.clientHeight) * 100 - 1, bas: ((P.offsetTop + P.offsetHeight + el.offsetHeight) / B.clientHeight) * 100 + 1 } : null;
        }
        // (23/12) ni sur le score : filmé de près, le joueur a la tête juste sous le bandeau ; le nom se glisse entre les deux
        if (S !== bandeau || change) {
          bandeau = S;
          const R = S?.getBoundingClientRect(), C = B.getBoundingClientRect(), l = el.offsetWidth / 2;
          score = R ? { g: ((R.left - C.left - l) / C.width) * 100 - 1, d: ((R.right - C.left + l) / C.width) * 100 + 1, bas: ((R.bottom - C.top + el.offsetHeight) / C.height) * 100 + 1 } : null;
        }
        const x = Math.max(9, Math.min(91, o.x * 100));
        // (25/12) juste au-dessus de ses cheveux, à cinq pixels, qu'on le filme de près ou de loin ; entier : de tout près, le haut de l'image le
        // coupait. S'il ne tient plus entre les deux, il s'efface
        const plafond = ((taille + 5) / haute) * 100, posee = o.y * 100 - (5 / haute) * 100;
        let y = Math.max(plafond, Math.min(92, posee));
        if (score) y += Math.max(0, score.bas - y) * Math.max(0, Math.min(1, 1 + Math.min(x - score.g, score.d - x) / 4));
        const dessus = zone != null && Math.abs(x - 50) < zone.x && y > zone.haut && y < zone.bas && +getComputedStyle(M!).opacity > 0.1 && +getComputedStyle(M!.parentElement!).opacity > 0.1;
        // (il garde sa place tant qu'il n'est pas descendu sur le front, et ne revient qu'avec la sienne : ceux qui sautent ensemble le faisaient clignoter)
        const op = o.on && !dessus && posee > plafond - (el.style.opacity === "1" ? 6 : 1) ? "1" : "0", fondu = o.sec ? "0s" : "";
        if (el.style.transitionDuration !== fondu) el.style.transitionDuration = fondu;
        if (el.style.opacity !== op) el.style.opacity = op;
        const net = window.devicePixelRatio || 1, au = (v: number) => Math.round(v * net) / net; // (au pixel : le nom reste net)
        const la = `translate(${au((x / 100) * large)}px, ${au((y / 100) * haute)}px)`;
        if (o.on && la !== ici) el.style.transform = ici = la;
      }
      raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);
    return () => { cancelAnimationFrame(raf); mesure.disconnect(); };
  }, [match]);
  return (
    <div className="pointer-events-none absolute inset-0">
      <div
        ref={etiq}
        className="absolute left-0 top-0 flex w-max will-change-transform -translate-x-1/2 -translate-y-full flex-col items-center gap-[3px] opacity-0 transition-opacity duration-150 data-[camp=blanc]:[--f:#fff] data-[camp=blanc]:[--t:#000] [--f:#000] [--t:#fff]"
      >
        <span ref={nom} className="rounded-full bg-[var(--f)] px-[10px] py-[4px] text-[clamp(11px,1.7vw,15px)] font-semibold leading-none text-[var(--t)] [box-shadow:0_2px_10px_rgba(0,0,0,.35)]" />
        <span ref={niv} className="rounded-full bg-black/55 px-[8px] py-[3px] text-[clamp(8px,1.15vw,11px)] font-medium uppercase leading-none tracking-[0.1em] text-white" />
      </div>
    </div>
  );
}

/** Les crans de l'élan (un cran plein : 8 vingt-quatrièmes). (25/12) Ils se remplissent par transform : la largeur animée refaisait la mise en page et la peinture dix fois par cran. */
const Elan = memo(function Elan({ noirs, blancs }: { noirs: number; blancs: number }) {
  return (
    <div className="flex items-center gap-3">
      {[noirs, blancs].map((v, e) => (
        <div key={e} className={cn("flex gap-[3px]", e === 0 && "flex-row-reverse")}>
          {[0, 1, 2].map((n) => {
            const f = Math.max(0, Math.min(1, v * 3 - n));
            return (
              <span key={n} className={cn("relative h-[5px] w-[22px] overflow-hidden rounded-full bg-black/55", v * 3 >= 2 && n < 2 && "jeu-elan-pret")}>
                <span
                  className={cn("absolute inset-0 bg-white transition-transform duration-150", e === 0 ? "origin-right" : "origin-left", f < 1 && "opacity-45")}
                  style={{ transform: `scaleX(${f})` }}
                />
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
});

export default function JouerPage() {
  const { me } = useMyPlayer();
  const monte = useSyncExternalStore(rien, () => true, () => false);
  const [etat, setEtat] = useState<Etat | null>(null);
  const [pret, setPret] = useState(false);
  const [avatarOuvert, setAvatarOuvert] = useState(false);
  const [apercuTerrain, setApercuTerrain] = useState<Terrain | null>(null);
  const [progres, setProgres] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null);
  const [touche, setTouche] = useState(false);
  const boite = useRef<HTMLDivElement>(null);
  const match = useRef<Match | null>(null);
  const [salon, setSalon] = useState(false);
  // le schéma des touches (bola-app#26, lot 3), ouvert depuis l'écran Manettes : l'appareil montré d'abord
  const [touches, setTouches] = useState<Appareil | null>(null);
  const [reduit, setReduit] = useState(false);
  // (22/12) le mode histoire, et la grosse mission en cours : le match de la page est alors celui de la mission
  const [histoire, setHistoire] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("histoire"));
  const [mission, setMission] = useState<MatchHistoire | null>(null);
  const [monAvatar, setMonAvatar] = useState<Apparence | null>(() => (typeof window === "undefined" ? null : lireAvatar()));
  const changerPartie = useCallback((h: boolean, m: MatchHistoire | null) => {
    setPret(false);
    setProgres(0);
    setEtat(null);
    setErreur(null);
    setMonAvatar(lireAvatar());
    setHistoire(h);
    setMission(m);
  }, []);
  const surMission = useCallback((m: MatchHistoire | null) => changerPartie(true, m), [changerPartie]);
  const quitterHistoire = useCallback(() => changerPartie(false, null), [changerPartie]);
  const [terrain, setTerrain] = useState<Terrain | null>(() => (typeof window === "undefined" ? null : lireTerrain()));
  const choisirTerrain = (t: Terrain) => {
    if (t === terrain) return;
    try {
      localStorage.setItem(CLE_TERRAIN, t);
    } catch {
      /* stockage refusé : le choix vaut pour la partie */
    }
    setPret(false);
    setProgres(0);
    setEtat(null);
    setTerrain(t);
  };
  // (les manettes appellent ces deux-là depuis la boucle du jeu : on passe par des références)
  const ouvrirSalon = useRef<() => void>(() => {});
  const lancer = useRef<() => void>(() => {});
  const [magasin, setMagasin] = useState<MagasinManettes | null>(null);
  const [jeuTactile, setJeuTactile] = useState<MatchTactile | null>(null);
  const [jeuCine, setJeuCine] = useState<MatchCine | null>(null);
  const [jeuCompo, setJeuCompo] = useState<(MatchCompo & MatchDribbles) | null>(null);
  // (14/12) la réalité augmentée : le match en maquette sur la table (./realite.tsx, lib/jeu/rendu/ar.js)
  const [jeuAR, setJeuAR] = useState<MatchAR | null>(null);
  const realite = useRealite(jeuAR);
  const racine = useRef<HTMLDivElement>(null);
  // (lot C) le panneau des touches : affiché par défaut, masqué d'une touche (Vue / Share, H) ou d'un toucher
  const [panneauCache, setPanneauCache] = useState(lirePanneauCache);
  const basculerPanneau = () => setPanneauCache((c) => !c);
  useEffect(() => {
    try {
      localStorage.setItem(CLE_PANNEAU, panneauCache ? "cache" : "vu");
    } catch {
      /* stockage refusé : le choix vaut pour la partie */
    }
  }, [panneauCache]);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key?.toLowerCase() === TOUCHE_PANNEAU) setPanneauCache((c) => !c);
    };
    addEventListener("keydown", touche);
    return () => removeEventListener("keydown", touche);
  }, []);
  // (14/12) les commandes tactiles : un écran tactile tenu en paysage (ou ?tactile, pour les essais à la souris)
  const [paysageTactile, setPaysageTactile] = useState(false);
  const [debout, setDebout] = useState(false); // un téléphone tenu droit : on lui montre de le tourner
  useEffect(() => {
    const force = new URLSearchParams(window.location.search).has("tactile");
    let vue = "";
    const vueDe = () => `${window.screen?.orientation?.type ?? window.orientation}|${window.innerWidth}x${window.innerHeight}`;
    const voir = () => {
      vue = vueDe();
      // (15/12, l'app posée sur l'écran d'accueil d'un iPhone : la fenêtre garde parfois ses dimensions de portrait après
      // la rotation) le sens de l'écran d'abord, les dimensions de la fenêtre seulement à défaut
      const sens = window.screen?.orientation?.type ?? null;
      const angle = typeof window.orientation === "number" ? window.orientation : null;
      const enLargeur = sens ? sens.startsWith("landscape") : angle != null ? Math.abs(angle) === 90 : window.innerWidth > window.innerHeight;
      const large = enLargeur || window.innerWidth > window.innerHeight;
      setPaysageTactile(force || (estTactile() && large));
      setDebout(!force && estTactile() && !large);
    };
    voir();
    // (une app posée sur l'écran d'accueil ne prévient pas toujours du changement de taille : on regarde encore un peu
    // après la rotation, quand la fenêtre a pris ses nouvelles dimensions, et au premier doigt posé)
    const minuteries: number[] = [];
    const revoir = () => {
      voir();
      for (const d of [150, 500, 1200]) minuteries.push(window.setTimeout(voir, d));
    };
    // (25/12) pendant un match, l'écran se touche trois fois par seconde : rien à revoir tant que l'écran a gardé
    // son sens et la fenêtre ses dimensions
    const auDoigt = () => {
      if (vue !== vueDe()) voir();
    };
    const paysage = window.matchMedia?.("(orientation: landscape)");
    addEventListener("resize", voir);
    addEventListener("orientationchange", revoir);
    addEventListener("pageshow", revoir);
    addEventListener("touchstart", auDoigt, { passive: true });
    paysage?.addEventListener?.("change", revoir);
    window.visualViewport?.addEventListener("resize", voir);
    return () => {
      for (const t of minuteries) clearTimeout(t);
      removeEventListener("resize", voir);
      removeEventListener("orientationchange", revoir);
      removeEventListener("pageshow", revoir);
      removeEventListener("touchstart", auDoigt);
      paysage?.removeEventListener?.("change", revoir);
      window.visualViewport?.removeEventListener("resize", voir);
    };
  }, []);
  useEffect(() => {
    if (match.current && jeuTactile) match.current.tactile.actif = paysageTactile;
  }, [paysageTactile, jeuTactile]);
  // (25/12) Au doigt, le tableau du score est en haut à gauche, comme à la télé et dans FC Mobile. Au milieu, il passait devant l'aile
  // d'en face : sur un téléphone couché, la flèche du joueur qu'on tient était dessous une seconde sur huit, une sur sept quand il avait
  // la balle ; dans ce coin, une sur cent. Il reste au milieu quand le coin est pris : par le panneau des touches (clavier, manette),
  // par les boutons de la réalité augmentée. Le match ne dit l'appareil qu'en jeu : entre deux, on garde le dernier connu. Un téléphone
  // tenu droit a son panneau plus bas : à gauche aussi, la languette (« ARRÊT Adrien ») y tient, elle sortait de l'écran.
  const panneauAGauche = etat?.panneau?.length ? etat.panneau.some((i) => i.e === 0 && i.appareil !== "tactile") : null;
  const [coinPris, setCoinPris] = useState(false);
  if (panneauAGauche != null && panneauAGauche !== coinPris) setCoinPris(panneauAGauche);
  const scoreAGauche = (debout || (paysageTactile && !coinPris)) && !realite.etat.actif;
  const phaseVue = etat?.phase ?? "attente";
  // (17/12) la diffusion : les portraits des cartes (pris dans le match), le dernier but
  const portrait: Portrait = (P) => jeuCine?.portrait(P) ?? null;
  const dernierBut = etat?.buts?.length ? etat.buts[etat.buts.length - 1] : null;
  // (le bas de l'écran du but ne revient pas après le ralenti : il a été vu)
  const [ralentiFiniPour, setRalentiFiniPour] = useState(-1);
  const nbButs = etat?.buts?.length ?? 0;
  const ralentiAvant = useRef(false);
  useEffect(() => {
    const r = !!etat?.ralenti;
    if (ralentiAvant.current && !r) setRalentiFiniPour(nbButs);
    ralentiAvant.current = r;
  }, [etat?.ralenti, nbButs]);
  // (15/12) à deux en ligne : le salon, le panneau, le lancement des deux côtés
  const [jouees, setJouees] = useState<Equipes | null>(null); // les équipes du match chargé
  const reseauEquipes = useMemo(() => jouees && versReseau(jouees), [jouees]);
  const deux = useEnLigne({ match, terrain, choisirTerrain, phase: phaseVue, nom: me, equipes: reseauEquipes });
  const roleDeux = deux.etat?.role ?? (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("salon") ? "invite" : "hote");
  // (15/12) l'accueil en salon : ton joueur au milieu, ton pote à côté quand il est là
  const poteLa = deux.etat?.etat === "connecte" || deux.etat?.etat === "perdu";
  const campSalon = roleDeux === "invite" ? 1 : 0;
  useEffect(() => {
    match.current?.vitrine({ equipe: campSalon, pote: poteLa });
  }, [pret, campSalon, poteLa]);
  // (22/12) qui joue : la partie dit les deux équipes et les têtes ; le match les prend à son chargement, puis au salon
  const [tirage, setTirage] = useState(tirer);
  const { pote, equipesRecues } = deux;
  const partie = useMemo<Partie>(() => ({ graine: tirage, camp: campSalon, toi: { nom: me, avatar: monAvatar }, pote, recues: equipesRecues, mission }), [tirage, campSalon, me, monAvatar, pote, equipesRecues, mission]);
  const partieVue = useRef(partie);
  const demandee = useRef<Partie | null>(null); // la dernière partie demandée au match
  const enVol = useRef(false); // d'autres équipes se chargent : `jouees` ne dit plus celles qu'on aura
  useEffect(() => {
    partieVue.current = partie;
  }, [partie]);
  const deuxPret = useRef(deux.surPret);
  useEffect(() => {
    deuxPret.current = deux.surPret;
  });
  useEffect(() => {
    ouvrirSalon.current = () => {
      if (!match.current || (phaseVue !== "attente" && phaseVue !== "fin")) return;
      match.current.salon(true);
      setSalon(true);
    };
    lancer.current = () => {
      if (!match.current) return;
      setSalon(false);
      setTouches(null);
      match.current.demarrer();
    };
  }, [phaseVue]);

  // (22/12) d'autres équipes, au salon : les nouveaux corps se font pendant que les anciens restent. Après un match, on ne
  // défait pas le score affiché parce que ton pote est parti ; ton avatar ou d'autres équipes demandées, oui.
  const auSalon = phaseVue === "attente" || (phaseVue === "fin" && poteLa);
  useEffect(() => {
    const m = match.current, avant = demandee.current;
    if (!m || !jouees || !avant || avant === partie) return;
    if (!auSalon && (phaseVue !== "fin" || (avant.graine === partie.graine && avant.toi.avatar === partie.toi.avatar))) return;
    demandee.current = partie;
    const eq = equipesDe(partie);
    if (!enVol.current && cleDe(eq) === cleDe(jouees) && avant.toi.avatar === partie.toi.avatar && avant.pote?.avatar === partie.pote?.avatar) return;
    enVol.current = true;
    (async () => {
      setPret(false);
      setProgres(0);
      const fait = await m.equipes(eq, allureDe(partie));
      if (match.current !== m || demandee.current !== partie) return;
      enVol.current = false;
      if (fait) setJouees(eq);
      setPret(true);
      deuxPret.current();
    })();
  }, [partie, jouees, auSalon, phaseVue]);

  useEffect(() => {
    if (!monte || !boite.current || !terrain || (histoire && !mission)) return;
    let fini = false;
    (async () => {
      try {
        await rafraichirPhotos().catch(() => {});
        const photo = me ? photoPerso(me) : null;
        const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setReduit(reduit);
        const { creerMatch } = await import("@/lib/jeu/match.js");
        if (fini || !boite.current) return;
        // (15/12) deux équipes de têtes, la tienne et celle de ton pote ; (17/12, Sabri : « tu me les mets sur le terrain,
        // en jeu ») puis Sid Ali, Jouneid, Ilyes et Coucou Pops ; (22/12) maintenant les vrais joueurs de la ligue, chacun
        // avec sa tête ou son allure, ton avatar sur ton joueur, celui de ton pote sur le sien (./effectifs.ts)
        const p = partieVue.current, eq = sansEquipes() ? null : equipesDe(p);
        demandee.current = p;
        enVol.current = false;
        const allure = allureDe(p);
        const m = (await creerMatch(boite.current, {
          photo,
          equipes: eq,
          allure,
          // deux mi-temps d'une minute trente
          ...(eq && { miTemps: true, duree: 180 }),
          reduit,
          surEtat: (e: Etat) => setEtat(e),
          surProgres: (p: number) => setProgres(p),
          surSalon: () => ouvrirSalon.current(),
          surDemarrer: () => lancer.current(),
          surTouches: (marque: string) => setTouches((t) => (t ? null : marque === "playstation" ? "playstation" : "xbox")),
          surPanneau: () => setPanneauCache((c) => !c),
          terrain: mission?.terrain ?? terrain,
          mission: mission ? { ville: mission.ville, lat: mission.mission.lat, lon: mission.mission.lon, tenues: mission.tenues, force: mission.force, feminine: mission.feminine, camps: mission.noms.map((n) => n.toUpperCase()) } : null,
        } as unknown as Parameters<typeof creerMatch>[1])) as unknown as Match;
        if (fini) {
          m.detruire();
          return;
        }
        match.current = m;
        setMagasin(m.manettes);
        setJeuTactile(m); setJeuCine(m); setJeuCompo(m);
        setJeuAR(m);
        setJouees(eq);
        // banc de captures (?banc) : le match piloté depuis la console
        if (new URLSearchParams(window.location.search).has("banc")) (window as unknown as { __bolaJeu: Match }).__bolaJeu = m;
        setPret(true);
        // (15/12) un match à deux attendait que le jeu soit chargé (l'invité, après un changement de terrain)
        if (mission) m.demarrer();
        else deuxPret.current();
      } catch (e) {
        setErreur(e instanceof Error ? e.message : "Le jeu n'a pas pu se charger.");
      }
    })();
    return () => {
      fini = true;
      match.current?.detruire();
      match.current = null;
    };
  }, [monte, me, terrain, histoire, mission]);

  // (22/12) l'écran des compositions : du salon, de la pause ou de la mi-temps ; le jeu qui reprend le referme
  const [compos, setCompos] = useState(false);
  const composPossible = !!jouees && !!jeuCompo && (phaseVue === "attente" || phaseVue === "fin" || phaseVue === "mitemps" || !!etat?.pause);
  if (compos && !composPossible) setCompos(false);
  const fermerCompos = useCallback(() => setCompos(false), []);
  // (24/12) l'écran des dribbles : du salon ou de la pause ; pareil
  const [dribbles, setDribbles] = useState(false);
  const dribblesPossible = pret && !erreur && !salon && !compos && !realite.etat.actif && (phaseVue === "attente" || phaseVue === "fin" || !!etat?.pause);
  if (dribbles && !dribblesPossible) setDribbles(false);
  const fermerDribbles = useCallback(() => setDribbles(false), []);

  if (!monte) return null;
  const phase = etat?.phase ?? "attente";
 // (15/12, en ligne) l'équipe que jouent les commandes de cet appareil : les Blancs pour celui qui a rejoint
  const monCamp = etat?.enLigne?.equipe ?? 0;
  const enJeu = phase === "intro" || phase === "engagement" || phase === "jeu" || phase === "but" || phase === "sifflet";
  // (23/12) un joueur filmé de près, sans commandes à l'écran : le plan de coupe (sim/coupe.js), ceux de la fin (sim/final.js)
  const plan = !!etat?.coupe || phase === "sifflet";

  const affiche = mission ? afficheDe(mission) : AFFICHE;
  const page = (
    <LAffiche.Provider value={affiche}>
    <div
      ref={racine}
      className={cn("fixed inset-0 z-[60] select-none overflow-hidden text-white", realite.etat.actif ? "bg-transparent" : "bg-[#05070a]")}
      onPointerDown={() => setTouche(true)}
      style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
    >
      <div ref={boite} className="absolute inset-0" />

      {/* le tableau : Noirs, Blancs, le temps qui reste */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-4"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 10px)" }}
      >
        <div className={cn("pointer-events-auto transition-[opacity,visibility]", (enJeu || histoire || realite.etat.actif) && "pointer-events-none invisible opacity-0")}>
          <BoutonRetour parent="/" titre="Map" />
        </div>
      </div>

      {/* (17/12) le tableau de la télé : Noirs, Blancs, le temps, et sa languette (arrêt, poteau, dernière minute) ; il arrive au
          coup d'envoi (pas pendant l'habillage de l'avant-match). (25/12) Une seule colonne : le tableau, les crans de l'élan, le
          plan ; au doigt, dans le coin (scoreAGauche). Avant, chacun avait sa hauteur : sur un téléphone le plan couvrait les crans,
          sur un grand écran les crans mordaient le tableau */}
      {etat && enJeu && !etat.ralenti && !dribbles && !(phase === "intro" && !reduit) && (
        <div
          className={cn(
            "pointer-events-none absolute top-[calc(env(safe-area-inset-top)+10px)] flex flex-col items-center gap-1.5",
            scoreAGauche ? "left-[max(16px,env(safe-area-inset-left))]" : "left-1/2 -translate-x-1/2",
          )}
        >
          <BandeauScore noirs={etat.noirs} blancs={etat.blancs} reste={phase === "sifflet" ? "FIN" : chrono(etat.reste)} annonce={etat.coupe ? null : (etat.annonce ?? null)} P={jeuCine?.joueursProfils ?? []} />
          {/* l'élan : trois crans par équipe sous le tableau (Noirs à gauche, Blancs à droite), qui se remplissent vers
              l'extérieur ; un cran plein est blanc, deux crans pleins : la frappe surpuissante est prête */}
          {!plan && phase !== "but" && etat.elan && <Elan noirs={etat.elan[0]} blancs={etat.elan[1]} />}
          {/* (bola-app#32, lot B) le plan d'une équipe, un instant sous le score ; « IA contre IA » tant que l'IA joue seule */}
          {!plan && phase !== "but" && etat.demo && <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">IA contre IA</span>}
          {!plan && phase !== "but" && etat.tactique && (
            // (sans largeur : deux plans côte à côte débordent, sans pousser le tableau)
            <div key={etat.tactique.n} className={cn("jeu-tactique flex w-0 gap-1.5", scoreAGauche ? "self-start" : "justify-center")}>
              {etat.tactique.lignes.map((l) => (
                <span
                  key={l.e}
                  className={cn(
                    "whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold leading-none",
                    l.e === 0 ? "border border-white/70 bg-black text-white" : "bg-white text-black",
                  )}
                >
                  {affiche.equipes[l.e].nom} · {l.nom}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* le mot du résultat, en haut (correctifs #26 : au milieu, à 64 %, il couvrait le buteur qui célèbre au plan
          rapproché) */}
      {etat?.message && (
        // (25/12) sur le but, puis il part avec le plan large, d'un coup, comme l'image : de près, il couvrait le visage de celui qui accourt
        <div className={cn("pointer-events-none absolute inset-x-0 top-[17%] text-center", !!etat.fete && "opacity-0")}>
          <span
            key={`${etat.noirs}-${etat.blancs}`}
            className={cn("jeu-mot inline-block text-[84px] leading-none tracking-tight", CLASSE_SCORE)}
          >
            {etat.message}
          </span>
        </div>
      )}

      {/* l'avant-match : les deux équipes face à face, deux volets (noir, blanc) qui s'ouvrent sur le terrain */}
      {phase === "intro" && !reduit && etat?.terrain === "hippodrome" && <ArriveeCity match={jeuCine} photo={portrait} />}
      {phase === "intro" && !reduit && etat?.terrain !== "hippodrome" && jeuCine && <Habillage match={jeuCine} photo={portrait} monCamp={monCamp} />}
      {phase === "intro" && !reduit && etat?.terrain !== "hippodrome" && !jeuCine && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className={cn("jeu-volet-g absolute inset-y-0 left-0 flex w-1/2 items-center justify-end bg-black pr-[7%] text-[clamp(40px,9vw,96px)] leading-none tracking-tight text-white", CLASSE_SCORE)}>NOIRS</div>
          <div className={cn("jeu-volet-d absolute inset-y-0 right-0 flex w-1/2 items-center justify-start bg-white pl-[7%] text-[clamp(40px,9vw,96px)] leading-none tracking-tight text-black", CLASSE_SCORE)}>BLANCS</div>
        </div>
      )}

      {/* le ralenti du but (bola-app#26, lot 4) ; un toucher le passe. (15/12, Sabri : « enlève les deux barres de cinéma ») plein écran, sans bandes
          (23/12) la fête du but aussi se passe d'un toucher (sim/fete.js, passerFete), le plan de coupe (sim/coupe.js) et ceux de la fin (sim/final.js) */}
      {etat && (etat.ralenti || ((phase === "but" || plan) && !etat.pause && !etat.demo)) && (
        <div
          className="absolute inset-0"
          onPointerDown={(e) => {
            e.stopPropagation();
            match.current?.passer();
          }}
        >
        </div>
      )}

      {/* (lot C) le panneau des touches, sur un côté (au-dessus de la zone du pouce) ; sous le voile de la pause */}
      {etat && (phase === "jeu" || phase === "engagement") && !etat.ralenti && !etat.coupe && !etat.demo && !dribbles && (
        <div className="pointer-events-none absolute inset-0">
          <PanneauTouches infos={(etat.panneau ?? []).filter((i) => i.appareil !== "tactile") as InfoPanneau[]} cache={panneauCache} tactile={estTactile()} onBasculer={basculerPanneau} />
        </div>
      )}

      {/* (14/12) les commandes tactiles en paysage : le stick, les boutons, la mini-carte */}
      {etat && jeuTactile && paysageTactile && (phase === "jeu" || phase === "engagement") && !etat.ralenti && !etat.demo && !etat.pause && etat.panneau?.some((i) => i.e === monCamp && i.appareil === "tactile") && (
        <CommandesTactiles match={jeuTactile} phase={etat.panneau.find((i) => i.e === monCamp)?.phase ?? null} gardien={!!etat.panneau.find((i) => i.e === monCamp)?.gardien} cache={etat.coupe} />
      )}

      {/* le pouce fantôme : le geste, tant qu'on n'a pas touché */}
      {/* (lot C : pas quand on joue au clavier ou à la manette, le panneau dit alors les touches : un écran propre) */}
      {phase === "jeu" && !touche && !etat?.manettes && !etat?.coupe && !etat?.pause && !etat?.demo && !paysageTactile && !etat?.panneau?.some((i) => i.appareil !== "pouce") && (
        <div className="pointer-events-none absolute bottom-[14%] left-[38%] -translate-x-1/2">
          <div className="jeu-fantome h-10 w-10 rounded-full bg-white/80 shadow-[0_2px_14px_rgba(0,0,0,.4)]" />
        </div>
      )}

      {/* (15/12) les cinématiques (célébration et ralenti du but ; (23/12) le plan de coupe, la fin du match) : le nom et le niveau au-dessus du joueur filmé, les cartes des
          deux joueurs dans les coins, comme un duel ; rien de tout cela pendant le jeu */}
      {etat && jeuCine && (etat.ralenti || plan || phase === "but") && !etat.pause && <Cinematique match={jeuCine} />}
      {/* (17/12) la diffusion : la carte du buteur en bas pendant la célébration ; le ralenti habillé (volet, « Ralenti »,
          le duel buteur contre gardien) ; un volet quand le direct reprend ; l'homme du match à la fin.
          (23/12) Le bandeau et le volet sont voisins : leurs clés portent un nom. Avec le seul numéro, le premier but et le
          premier volet avaient la même (1), React en oubliait un, et la carte du buteur restait sur l'image jusqu'à la fin */}
      {etat && jeuCine && phase === "but" && !etat.ralenti && !etat.pause && dernierBut && !reduit && ralentiFiniPour !== etat.buts?.length && (
        <TiersBut key={`but-${etat.buts?.length}`} but={dernierBut} photo={portrait} monCamp={monCamp} sort={etat.fete === 2} />
      )}
      {etat && jeuCine && etat.ralenti && <Ralenti but={dernierBut} photo={portrait} seul={etat.angle > 0} />}
      {!!etat?.volet && !reduit && <Volet key={`volet-${etat.volet}`} />}
      {etat && jeuCine && phase === "fin" && !salon && !histoire && !dribbles && <FinDuMatch noirs={etat.noirs} blancs={etat.blancs} fiche={etat.fiche} buts={etat.buts ?? []} toi={jeuCine.joueursProfils[jeuCine.moi]} photo={portrait} />}
      {/* (22/12) la mi-temps : le score, les chiffres, les compositions, reprendre */}
      {/* (23/12 : d'abord, la télé filme deux partenaires de près, sim/pause.js) */}
      {etat && phase === "mitemps" && !etat.coupe && !compos && (
        <MiTemps
          noirs={etat.noirs}
          blancs={etat.blancs}
          fiche={etat.fiche}
          pret={!!etat.prets?.[monCamp]}
          attend={!!etat.enLigne}
          seul={etat.demo}
          onCompos={composPossible ? () => setCompos(true) : null}
          onReprendre={() => jeuCompo?.ordre({ pret: true })}
        />
      )}

      {/* la pause (Menu / Options) : deux barres, sans texte */}
      {etat?.pause && !dribbles && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-black/45"
          onPointerDown={(e) => {
            // le voile se touche : au doigt ou à la souris, le match reprend (sans manette, rien d'autre ne le pourrait)
            e.stopPropagation();
            match.current?.reprendre();
          }}
        >
          <div className="flex gap-3">
            <span className="h-14 w-4 rounded-sm bg-white" />
            <span className="h-14 w-4 rounded-sm bg-white" />
          </div>
          {/* (14/12 nuit) la qualité de l'image : elle suit la machine (Auto), ou on la fixe */}
          <div
            className="absolute inset-x-0 mx-auto flex w-full max-w-[320px] rounded-full border border-white/25 bg-black/40 p-1"
            style={{ bottom: "calc(env(safe-area-inset-bottom) + 84px)" }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {([["auto", "Auto"], ["leger", "Léger"], ["normal", "Normal"], ["eleve", "Élevé"]] as const).map(([cle, nom]) => (
              <button
                key={cle}
                onClick={(e) => {
                  e.stopPropagation();
                  match.current?.qualite(cle);
                }}
                className={`h-9 flex-1 rounded-full text-[13px] font-medium ${etat.qualite === cle ? "bg-white text-black" : "text-white/75"}`}
              >
                {nom}
              </button>
            ))}
          </div>
          {/* (lot B) l'IA prend les deux équipes, ou on reprend la main ; (22/12) les compositions */}
          <div className="absolute inset-x-0 mx-auto flex w-full max-w-[320px] gap-2" style={{ bottom: "calc(env(safe-area-inset-bottom) + 28px)" }} onPointerDown={(e) => e.stopPropagation()}>
            {composPossible && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setCompos(true);
                }}
                className="h-11 flex-1 rounded-full bg-white text-[14px] font-bold text-black"
              >
                Compos
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setDribbles(true);
              }}
              className="h-11 flex-1 rounded-full bg-white text-[14px] font-bold text-black"
            >
              Dribbles
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (etat.demo) match.current?.reprendreMain();
                else match.current?.demo();
              }}
              className="h-11 flex-1 whitespace-nowrap rounded-full border border-white/70 text-[14px] font-semibold text-white"
            >
              {etat.demo ? "Reprendre" : "IA contre IA"}
            </button>
          </div>
          {/* (22/12) une mission se quitte d'ici : retour dans la ville */}
          {mission && (
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                surMission(null);
              }}
              className="absolute right-[max(16px,env(safe-area-inset-right))] top-[calc(env(safe-area-inset-top)+14px)] h-11 rounded-full bg-white px-5 text-[14px] font-bold text-black"
            >
              Retour en ville
            </button>
          )}
        </div>
      )}

      {/* l'écran Manettes */}
      {salon && magasin && (phase === "attente" || phase === "fin") && (
        <EcranManettes
          magasin={magasin}
          reduit={reduit}
          onJouer={() => lancer.current()}
          onTouches={() => {
            const pads = magasin.instantane().pads.filter((p) => p.reconnue);
            setTouches(pads.length && pads.every((p) => p.marque === "playstation") ? "playstation" : "xbox");
          }}
        />
      )}
      {salon && touches && (phase === "attente" || phase === "fin") && <SchemaTouches depart={touches} onFermer={() => setTouches(null)} />}

      {/* (14/12) la réalité augmentée : fermer, replacer, la taille ; avec WebXR, la mire et « Poser » */}
      {jeuAR && <BarreRealite match={jeuAR} etat={realite.etat} />}
      {deux.visible && (phase === "attente" || phase === "fin") && <PanneauDeux L={deux} onFermer={deux.cacher} />}
      <BandeauLigne L={deux} />

      {/* (15/12) l'accueil en salon : la place de ton pote, un « + » qui l'invite ; arrivé, son nom sous ses pieds */}
      {pret && !erreur && !histoire && !salon && !dribbles && !deux.visible && etat?.plus && phase === "attente" && !realite.etat.actif && (
        poteLa ? (
          <div className="pointer-events-none absolute -translate-x-1/2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80" style={{ left: etat.plus.x, top: etat.plus.sol + 6 }}>
            Ton pote
          </div>
        ) : (
          <button
            aria-label="Ajouter un ami"
            onClick={(e) => {
              e.stopPropagation();
              if (!deux.etat) deux.ouvrir("hote");
              deux.setOuvert(true);
            }}
            className="absolute flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-dashed border-white/70 bg-black/35 text-[34px] font-light leading-none text-white active:scale-95"
            style={{ left: etat.plus.x, top: etat.plus.y }}
          >
            +
          </button>
        )
      )}

      {/* (22/12) le mode histoire : la ville, les missions, et la fin d'une mission par-dessus son match */}
      {histoire && <Histoire apparence={monAvatar} photo={me ? photoPerso(me) : null} nom={me ?? "Toi"} match={mission} charge={pret ? null : progres} erreur={erreur} score={etat && mission ? { phase, noirs: etat.noirs, blancs: etat.blancs } : null} onMatch={surMission} onQuitter={quitterHistoire} />}

      {/* avant, et après (avec WebXR, une fois la maquette posée) */}
      {!histoire && !salon && !dribbles && (phase === "attente" || phase === "fin") && !((realite.etat.mode === "webxr" || realite.etat.mode === "natif" || realite.etat.mode === "slam") && realite.etat.place !== "pose") && (
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 px-6",
            // (15/12, le salon) en largeur, les boutons à droite : ton joueur reste au milieu de ce qui reste ; (22/12) à la
            // fin aussi, le score et les chiffres à gauche (FinDuMatch)
            "landscape:left-auto landscape:w-[min(42vw,360px)] landscape:gap-3 landscape:pl-0 landscape:pr-[max(24px,env(safe-area-inset-right))]",
          )}
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 28px)" }}
        >
          {magasin && pret && !erreur && <ManettesVues magasin={magasin} />}
          {/* (14/12) les commandes à deux pouces sont en paysage : un téléphone tenu droit, on montre de le tourner */}
          {debout && pret && !erreur && (
            <div className="flex items-center gap-2.5 text-[13px] font-semibold text-white/75">
              <svg viewBox="0 0 32 24" className="h-6 w-8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="2.5" y="3" width="9" height="17" rx="2" opacity=".45" />
                <rect x="13" y="11.5" width="17" height="9" rx="2" />
                <path d="M15 3.5c4 0 7 1.8 8.200 5M23.500 4.800l-.3 3.700-3.600-.8" />
              </svg>
              Tourne ton téléphone
            </div>
          )}
          {/* (17/12, Sabri : « quand on clique sur la carte de l'hippodrome […] une page qui s'ouvre […] un aperçu de la
              map ») le terrain : deux cartes ; un toucher ouvre son aperçu, d'où on le choisit ou on y joue */}
          {phase === "attente" && !erreur && (
            <div className="grid w-full max-w-[320px] grid-cols-2 gap-2">
              {TERRAINS.map((T) => (
                <button
                  key={T.cle}
                  onClick={(e) => {
                    e.stopPropagation();
                    setApercuTerrain(T.cle);
                  }}
                  className={cn(
                    "relative h-[58px] overflow-hidden rounded-2xl text-left ring-1 transition-[box-shadow,transform] active:scale-[.97]",
                    terrain === T.cle ? "ring-2 ring-white" : "ring-white/25",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={T.images[0]} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                  <span className="absolute bottom-1.5 left-2.5 right-2 text-[11px] font-bold uppercase leading-tight tracking-[0.1em] text-white">{T.court}</span>
                  {terrain === T.cle && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-white" />}
                </button>
              ))}
            </div>
          )}
          {erreur ? (
            <p className="text-center text-[15px] text-white/70">{erreur}</p>
          ) : (
            <button
              disabled={!pret}
              onClick={(e) => {
                e.stopPropagation();
                // une manette visible : d'abord l'écran Manettes
                if (match.current && match.current.manettes.reconnues() > 0) ouvrirSalon.current();
                else lancer.current();
              }}
              className="h-14 w-full max-w-[320px] rounded-full bg-white text-[17px] font-bold text-black transition-opacity disabled:opacity-40"
            >
              {!pret ? `${Math.round(progres * 100)} %` : phase === "fin" ? "Rejouer" : "Jouer"}
            </button>
          )}
          {/* (22/12) le mode histoire */}
          {pret && !erreur && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                changerPartie(true, null);
              }}
              className="flex h-12 w-full max-w-[320px] items-center justify-center rounded-full bg-[#ff8a4c] text-[16px] font-bold text-black"
            >
              Histoire
            </button>
          )}
          {pret && !erreur && (
            <div className="grid w-full max-w-[320px] grid-cols-2 gap-2 [&>:last-child:nth-child(odd)]:col-span-2">
              {/* (15/12) à deux, chacun sur son appareil : un code, un lien */}
              <BoutonSalon
                onClick={() => {
                  setSalon(false);
                  setTouches(null);
                  deux.setOuvert(true);
                }}
              >
                {deux.etat?.etat === "connecte" ? `À deux · ${deux.etat.code}` : "À deux"}
              </BoutonSalon>
              {/* (bola-app#32, lot B) l'IA joue les deux équipes : pour montrer le jeu, et le regarder jouer */}
              <BoutonSalon
                onClick={() => {
                  setSalon(false);
                  setTouches(null);
                  match.current?.demo();
                }}
              >
                IA contre IA
              </BoutonSalon>
              <BoutonSalon onClick={() => setAvatarOuvert(true)}>Ton joueur</BoutonSalon>
              {/* (22/12) les deux équipes : qui joue, où, et contre qui */}
              {composPossible && <BoutonSalon onClick={() => setCompos(true)}>Compos</BoutonSalon>}
              {/* (24/12) tous les dribbles, et lesquels sont sous le pouce */}
              {dribblesPossible && <BoutonSalon onClick={() => setDribbles(true)}>Dribbles</BoutonSalon>}
              {/* (14/12) le match en maquette sur la table, vu par la caméra */}
              {jeuAR && realite.mode && !realite.etat.actif && <BoutonRealite match={jeuAR} mode={realite.mode} racine={racine} />}
            </div>
          )}
          {realite.etat.erreur && !realite.etat.actif && <p className="text-center text-[13px] text-white/70">{realite.etat.erreur}</p>}
          {isAdmin(me) && phase === "attente" && (
            <Link href="/jouer/studio" className="text-[13px] font-semibold uppercase tracking-[0.18em] text-white/50">
              Studio
            </Link>
          )}
        </div>
      )}

      {/* (22/12) l'écran des compositions, par-dessus le salon, la pause ou la mi-temps */}
      {compos && composPossible && jeuCompo && (
        <EcranCompos
          match={jeuCompo}
          camp={phase === "attente" || phase === "fin" ? campSalon : monCamp}
          charge={pret ? null : progres}
          onAutres={phase === "attente" && !mission && !(poteLa && campSalon === 1) ? () => setTirage(tirer()) : null}
          onFermer={fermerCompos}
        />
      )}

      {/* (24/12) l'écran des dribbles : ton joueur les montre sur le terrain du salon */}
      {dribbles && dribblesPossible && jeuCompo && (
        <EcranDribbles match={jeuCompo} vue={etat?.ecole ?? null} appareil={appareilDe(magasin)} onFermer={fermerDribbles} />
      )}

      <style>{STYLE_DIFFUSION}</style>
      <style>{`
        /* (25/12) les halos flous de l'app dérivent derrière chaque page, sans fin ; ici le jeu couvre tout l'écran */
        .orbs { display: none !important; }
        .jeu-mot { animation: jeu-mot .5s cubic-bezier(.2,.9,.3,1.2) both, jeu-mot-part .35s ease-in 2.4s forwards; text-shadow: 0 6px 30px rgba(0,0,0,.45); }
        @keyframes jeu-mot { from { transform: scale(.6); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes jeu-mot-part { to { opacity: 0 } }
        .jeu-fantome { animation: jeu-fantome 2.2s ease-in-out infinite; }
        .jeu-bande { animation: jeu-bande .35s ease-out both; }
        .jeu-volet-g { animation: jeu-volet-g 1.5s cubic-bezier(.7,0,.2,1) both; }
        .jeu-volet-d { animation: jeu-volet-d 1.5s cubic-bezier(.7,0,.2,1) both; }
        @keyframes jeu-volet-g { 0% { transform: translateX(-100%) } 18%, 62% { transform: none } 100% { transform: translateX(-101%) } }
        @keyframes jeu-volet-d { 0% { transform: translateX(100%) } 18%, 62% { transform: none } 100% { transform: translateX(101%) } }
        .jeu-ligne { animation: jeu-ligne .4s ease-out both; }
        @keyframes jeu-ligne { from { transform: translateY(8px); opacity: 0 } to { transform: none; opacity: 1 } }
        .jeu-elan-pret { box-shadow: 0 0 8px rgba(255,255,255,.75); }
        .jeu-tactique { animation: jeu-tactique 2.8s ease-out both; }
        @keyframes jeu-tactique { 0% { opacity: 0; transform: translateY(-4px) } 10% { opacity: 1; transform: none } 80% { opacity: 1 } 100% { opacity: 0 } }
        @keyframes jeu-bande { from { transform: scaleY(0) } to { transform: none } }
        @keyframes jeu-fantome {
          0% { transform: translate(0, 0); opacity: 0 }
          12% { opacity: .9 }
          55% { transform: translate(42px, 0); opacity: .9 }
          62% { transform: translate(110px, 0); opacity: 0 }
          100% { opacity: 0 }
        }
        @media (prefers-reduced-motion: reduce) { .jeu-mot, .jeu-fantome, .jeu-bande, .jeu-ligne { animation: none } .jeu-tactique { animation: jeu-tactique-r 2.8s step-end both } }
        @keyframes jeu-tactique-r { 0% { opacity: 1 } 100% { opacity: 0 } }
      `}</style>
    </div>
    </LAffiche.Provider>
  );
  return createPortal(
    <>
      {page}
      {apercuTerrain && (
        <ApercuTerrain
          cle={apercuTerrain}
          actuel={terrain}
          onFermer={() => setApercuTerrain(null)}
          onChoisir={() => {
            choisirTerrain(apercuTerrain);
            setApercuTerrain(null);
          }}
        />
      )}
      {avatarOuvert && (
        <EditeurAvatar
          onFermer={() => setAvatarOuvert(false)}
          onValider={() => {
            setAvatarOuvert(false);
            // ton joueur prend sa nouvelle tête, sans recharger le stade
            setMonAvatar(lireAvatar());
          }}
        />
      )}
    </>,
    document.body,
  );
}

/**
 * (15/12, Sabri : « le début, avec le coup d'envoi […] un truc qui ressemble bien à FC Mobile dans l'interface, mais sans
 * gaver ») L'arrivée au city de l'hippodrome, pendant que la caméra vient du parking (match.js, 7,5 s) : le lieu en
 * bas à gauche, puis les deux équipes face à face, puis « Coup d'envoi » au coup de sifflet. Des bandeaux penchés, noir
 * et blanc, la police du score ; rien d'autre.
 */
function ArriveeCity({ match, photo }: { match: MatchCine | null; photo: Portrait }) {
  const affiche = useContext(LAffiche), [A, B] = affiche.equipes, mission = affiche !== AFFICHE;
  // (Noirs à gauche, Blancs à droite ; ton joueur, où que tu l'aies mis, contre l'attaquant d'en face)
  const de = (e: number) => match!.joueursProfils[Math.floor(match!.moi / 5) === e ? match!.moi : e * 5 + 4];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="arr-lieu absolute left-[4%] bottom-[12%] landscape:bottom-[14%]">
        <div className="arr-penche bg-white px-3 py-[3px] text-[11px] font-bold uppercase tracking-[0.22em] text-black">{mission ? affiche.mention : "Dimanche · SFL"}</div>
        <div className={cn("arr-penche mt-1 bg-black/85 px-4 py-1.5 text-[clamp(26px,5.2vw,52px)] leading-none tracking-tight text-white", CLASSE_SCORE)}>{mission ? affiche.lieu.toUpperCase() : "HIPPODROME DE MARCQ"}</div>
        {!mission && <div className="arr-penche mt-1 inline-block bg-black/70 px-3 py-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-white/85">Terrain 1 · city</div>}
      </div>
      <div className="arr-face absolute inset-x-0 top-[40%] flex items-center justify-center gap-3">
        <div className={cn("arr-penche flex items-center gap-2 px-5 py-2 text-[clamp(28px,5vw,48px)] leading-none", mission && "!text-[clamp(18px,3.4vw,38px)]", CLASSE_SCORE)} style={{ background: A.fond, color: A.encre }}>
          <span className="h-3 w-3 rounded-full border border-white/80" style={{ background: A.fond }} />
          {A.nom.toUpperCase()}
        </div>
        {/* (17/12) les deux cartes de l'app, ta carte et celle d'en face, de chaque côté */}
        {match && <CarteJoueur P={de(0)} photo={photo(de(0))} largeur={92} delai={4.3} depart="gauche" />}
        <div className={cn("text-[clamp(18px,3vw,28px)] leading-none text-white/90", CLASSE_SCORE)}>VS</div>
        {match && <CarteJoueur P={de(1)} photo={photo(de(1))} largeur={92} delai={4.4} depart="droite" />}
        <div className={cn("arr-penche flex items-center gap-2 px-5 py-2 text-[clamp(28px,5vw,48px)] leading-none", mission && "!text-[clamp(18px,3.4vw,38px)]", CLASSE_SCORE)} style={{ background: B.fond, color: B.encre }}>
          {B.nom.toUpperCase()}
          <span className="h-3 w-3 rounded-full" style={{ background: B.encre }} />
        </div>
      </div>
      <div className="arr-envoi absolute inset-x-0 top-[38%] text-center">
        <span className={cn("arr-penche inline-block bg-white px-6 py-2 text-[clamp(34px,7vw,72px)] leading-none tracking-tight text-black", CLASSE_SCORE)}>COUP D&apos;ENVOI</span>
      </div>
      <div className="arr-lieu absolute bottom-[3%] right-[3%] text-[9px] text-white/45">Plan © OpenStreetMap · IGN</div>
      <style>{`
        .arr-penche { transform: skewX(-12deg); }
        .arr-lieu { animation: arr-lieu 7.5s cubic-bezier(.2,.8,.2,1) both; }
        .arr-face { animation: arr-face 7.5s cubic-bezier(.2,.8,.2,1) both; }
        .arr-envoi { animation: arr-envoi 7.5s cubic-bezier(.2,.9,.3,1.2) both; }
        @keyframes arr-lieu { 0%, 4% { opacity: 0; transform: translateX(-24px) } 10%, 52% { opacity: 1; transform: none } 58%, 100% { opacity: 0; transform: translateX(-12px) } }
        @keyframes arr-face { 0%, 56% { opacity: 0; transform: scale(.92) } 61%, 76% { opacity: 1; transform: none } 80%, 100% { opacity: 0; transform: scale(1.04) } }
        @keyframes arr-envoi { 0%, 80% { opacity: 0; transform: scale(.7) } 85%, 96% { opacity: 1; transform: none } 100% { opacity: 0 } }
      `}</style>
    </div>
  );
}
