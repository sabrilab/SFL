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
// vers le haut ou le bas = roulette ; sans la balle, coup sec vers le porteur = tacle glissé ; un second doigt = le stick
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
// paysage, le score et le temps sont plus grands (lisibles pour un spectateur en 16:9).
// (14/12) « Sur la table » (./realite.tsx) : la réalité augmentée, le match en maquette sur la table, mêmes commandes.
// (15/12) « À deux » (./en-ligne.tsx) : un match contre un pote, chacun sur son appareil (un code, un lien).
// (15/12) « Ton avatar » (./avatar.tsx) : ta tête, de zéro ou d'après une photo, gardée sur l'appareil ; elle va à
// l'attaquant des Noirs (ton équipe). Valider relance le chargement du match avec elle.
// (22/12) « Histoire » (./histoire.tsx) : on tombe du ciel sur une ville, on y marche, on y prend ses missions ; une grosse
// mission revient ici, en cinq contre cinq, avec ses tenues, sa force et la ville autour du terrain.
// (17/12) L'habillage de la diffusion (./diffusion.tsx), comme à la télé : les vraies cartes de l'app (BolaCard) avec
// le portrait de chaque joueur pris dans le match, qui arrivent en se retournant ; au plateau, l'avant-match (le lieu, les
// compositions, le duel, le coup d'envoi) ; le tableau de la télé et sa languette (arrêt, poteau, dernière minute) ; au
// but, la carte du buteur en bas, puis le ralenti habillé (volet, « Ralenti », buteur contre gardien) ; l'homme du match.

import { useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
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
import { AFFICHE, LAffiche, BandeauScore, CarteJoueur, Habillage, HommeDuMatch, Ralenti, STYLE_DIFFUSION, TiersBut, Volet, usePortraits, type Annonce, type But, type MatchDiffusion } from "./diffusion";
import { Histoire, afficheDe, type MatchHistoire } from "./histoire";
// la police du score et de « BUT » : un mot à changer dans lib/jeu/police.js pour passer à Inter 800 (décision 1 de #25)
import { CLASSE_SCORE } from "@/lib/jeu/police.js";

type Etat = {
  terrain?: "salle" | "hippodrome";
  plus?: { x: number; y: number; sol: number } | null;
  enLigne?: { equipe: number } | null;
  phase: "attente" | "intro" | "engagement" | "jeu" | "but" | "fin";
  noirs: number;
  blancs: number;
  reste: number;
  message: string | null;
  buteur: "moi" | "noirs" | "blancs" | null;
  pause: boolean;
  manettes: boolean;
  ralenti: boolean;
  elan: [number, number];
  fiche: null | { possession: [number, number]; frappes: [number, number]; reprises: [number, number]; arrets: [number, number] };
  demo: boolean;
  qualite: "auto" | "leger" | "normal" | "eleve";
  tactique: { n: number; lignes: { e: number; plan: string; nom: string; style: string }[] } | null;
  panneau: InfoJeu[];
  // (17/12) la diffusion : la dernière annonce (but, arrêt, poteau, dernière minute) et les buts du match
  annonce?: Annonce | null;
  buts?: But[];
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
  MatchDiffusion;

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

/**
 * (15/12) Les dix apparences du match (Noirs G D L R A, puis Blancs) : la tienne sur les cinq de ton camp, celle de ton
 * pote sur les cinq autres, chacun un peu plus grand, plus petit, plus costaud ou plus fin, pour qu'on les distingue.
 */
const ECARTS: [number, number][] = [[0.25, 0.3], [-0.35, -0.15], [0.1, 0.35], [-0.15, -0.3], [0, 0]];
const borne1 = (v: number) => Math.max(-1, Math.min(1, v));
function apparencesEquipes(moi: Apparence | null, pote: Apparence | null, monCamp: number) {
  if (!moi && !pote) return null;
  const cinq = (a: Apparence | null) => ECARTS.map(([t, c]) => (a ? { ...a, taille: borne1(Number(a.taille ?? 0) + t), carrure: borne1(Number(a.carrure ?? 0) + c) } : null));
  return monCamp === 0 ? [...cinq(moi), ...cinq(pote)] : [...cinq(pote), ...cinq(moi)];
}

type Profil = { nom: string; niveau: number; grade: string; note: number };
type MatchCine = MatchDiffusion & { profils: Profil[]; etiquette: (o: { on: boolean; x: number; y: number; e: number; j: number }) => { on: boolean; x: number; y: number; e: number; j: number } };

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
    const o = { on: false, x: 0, y: 0, e: 0, j: -1 };
    let raf = 0, vu = -1;
    const image = () => {
      match.etiquette(o);
      const el = etiq.current;
      if (el) {
        el.style.opacity = o.on ? "1" : "0";
        if (o.on) {
          el.style.left = `${Math.max(9, Math.min(91, o.x * 100))}%`;
          el.style.top = `${Math.max(9, Math.min(92, o.y * 100))}%`;
          if (vu !== o.j) {
            vu = o.j;
            // (17/12) le nom du joueur filmé (sa fiche de carte), plus celui de son camp
            const P = match.joueursProfils[o.j] ?? match.profils[o.e];
            if (nom.current) nom.current.textContent = `@${P.nom}`;
            if (niv.current) niv.current.textContent = `Niv. ${P.niveau} · ${P.grade}`;
            el.dataset.camp = o.e === 0 ? "noir" : "blanc";
          }
        }
      }
      raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);
    return () => cancelAnimationFrame(raf);
  }, [match]);
  return (
    <div className="pointer-events-none absolute inset-0">
      <div
        ref={etiq}
        className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center gap-[3px] opacity-0 transition-opacity duration-150 data-[camp=blanc]:[--f:#fff] data-[camp=blanc]:[--t:#000] [--f:#000] [--t:#fff]"
      >
        <span ref={nom} className="rounded-full bg-[var(--f)] px-[10px] py-[4px] text-[clamp(11px,1.7vw,15px)] font-semibold leading-none text-[var(--t)] [box-shadow:0_2px_10px_rgba(0,0,0,.35)]" />
        <span ref={niv} className="rounded-full bg-black/55 px-[8px] py-[3px] text-[clamp(8px,1.15vw,11px)] font-medium uppercase leading-none tracking-[0.1em] text-white" />
      </div>
    </div>
  );
}

export default function JouerPage() {
  const { me } = useMyPlayer();
  const monte = useSyncExternalStore(rien, () => true, () => false);
  const [etat, setEtat] = useState<Etat | null>(null);
  const [pret, setPret] = useState(false);
  const [avatarOuvert, setAvatarOuvert] = useState(false);
  const [apercuTerrain, setApercuTerrain] = useState<Terrain | null>(null);
  const [versionAvatar, setVersionAvatar] = useState(0);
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
  const [monAvatar, setMonAvatar] = useState<Apparence | null>(null);
  const changerPartie = useCallback((h: boolean, m: MatchHistoire | null) => {
    setPret(false);
    setProgres(0);
    setEtat(null);
    setErreur(null);
    setMonAvatar(h ? lireAvatar() : null);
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
    const voir = () => {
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
    const paysage = window.matchMedia?.("(orientation: landscape)");
    addEventListener("resize", voir);
    addEventListener("orientationchange", revoir);
    addEventListener("pageshow", revoir);
    addEventListener("touchstart", voir, { passive: true });
    paysage?.addEventListener?.("change", revoir);
    window.visualViewport?.addEventListener("resize", voir);
    return () => {
      for (const t of minuteries) clearTimeout(t);
      removeEventListener("resize", voir);
      removeEventListener("orientationchange", revoir);
      removeEventListener("pageshow", revoir);
      removeEventListener("touchstart", voir);
      paysage?.removeEventListener?.("change", revoir);
      window.visualViewport?.removeEventListener("resize", voir);
    };
  }, []);
  useEffect(() => {
    if (match.current && jeuTactile) match.current.tactile.actif = paysageTactile;
  }, [paysageTactile, jeuTactile]);
  const phaseVue = etat?.phase ?? "attente";
  // (17/12) la diffusion : les portraits des cartes (pris dans le match au coup d'envoi), le dernier but, et le volet
  // qui ferme le ralenti quand le direct reprend
  const photos = usePortraits(jeuCine, phaseVue);
  const dernierBut = etat?.buts?.length ? etat.buts[etat.buts.length - 1] : null;
  const [voletRetour, setVoletRetour] = useState(0);
  // (le bas de l'écran du but ne revient pas après le ralenti : il a été vu)
  const [ralentiFiniPour, setRalentiFiniPour] = useState(-1);
  const nbButs = etat?.buts?.length ?? 0;
  const ralentiAvant = useRef(false);
  useEffect(() => {
    const r = !!etat?.ralenti;
    if (ralentiAvant.current && !r) {
      setVoletRetour((n) => n + 1);
      setRalentiFiniPour(nbButs);
      const id = window.setTimeout(() => setVoletRetour(0), 800);
      ralentiAvant.current = r;
      return () => clearTimeout(id);
    }
    ralentiAvant.current = r;
  }, [etat?.ralenti, nbButs]);
  // (15/12) à deux en ligne : le salon, le panneau, le lancement des deux côtés
  const deux = useEnLigne({ match, terrain, choisirTerrain, phase: phaseVue });
  // l'avatar de ton pote (reçu à la connexion) et ton camp : le match se recharge avec leurs têtes
  const avatarPote = deux.avatarPote;
  const roleDeux = deux.etat?.role ?? (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("salon") ? "invite" : "hote");
  // (15/12) l'accueil en salon : ton joueur au milieu, ton pote à côté quand il est là
  const poteLa = deux.etat?.etat === "connecte" || deux.etat?.etat === "perdu";
  useEffect(() => {
    match.current?.vitrine({ equipe: roleDeux === "invite" ? 1 : 0, pote: poteLa });
  }, [pret, roleDeux, poteLa]);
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
        // (15/12, Sabri : « mes 5 joueurs de mon équipe, ils ont ma tête et lui, ses 5 joueurs de son équipe, ils ont sa
        // tête ») ton avatar (./avatar.tsx) sur les cinq joueurs de ton équipe (les Noirs ; les Blancs pour celui qui
        // rejoint un match à deux), celui de ton pote sur les cinq autres ; contre l'IA, les autres sont tirés au hasard
        const invite = roleDeux === "invite";
        // (15/12) ta tête 3D (Tripo, ou « maison » depuis le 22/12), gardée sur l'appareil : préparée avant le match (sinon la tête à composants)
        const tonAvatar = lireAvatar();
        if (typeof tonAvatar?.tete3d === "string") {
          try {
            const T = await import("@/lib/jeu/tete-tripo.js");
            const octets = await T.lireGlb(tonAvatar.tete3d);
            if (octets) await T.poserTete(tonAvatar.tete3d, octets, tonAvatar);
          } catch {}
        }
        // (17/12, Sabri : « tu me les mets sur le terrain, en jeu, pour voir ce que ça fait ») Sid Ali, Jouneid, Ilyes et
        // Coucou Pops sur les Noirs (défenseur, latéral, relayeur, attaquant), même si tu as ton propre avatar (le gardien
        // et l'autre camp gardent les avatars). (22/12) leurs têtes « maison » (tete-maison.js), d'après les deux portraits
        // de public/jeu/tetes/essai/. ?tetes=tripo remet celles de Tripo, pour comparer ; ?tetes=non les retire.
        // (22/12) dans une mission du mode histoire, ta tête est sur ton joueur seulement ; les autres sont tirées au hasard
        let apparences = mission ? (tonAvatar ? [null, null, null, null, tonAvatar, null, null, null, null, null] : null) : apparencesEquipes(tonAvatar, avatarPote, invite ? 1 : 0);
        const tetes = new URLSearchParams(window.location.search).get("tetes");
        if (!mission && tetes !== "non") {
          try {
            const T = await import("@/lib/jeu/tete-tripo.js");
            const essai: [string, number][] = [["sidali", 2], ["jouneid", 3], ["ilyes", 2], ["zak", 2]];
            const faites = await Promise.all(essai.map(async ([n, peau]) => {
              const id = `essai-${n}`;
              const lire = async (f: string) => {
                const r = await fetch(`/jeu/tetes/essai/${f}`);
                if (!r.ok) throw new Error(f);
                return r;
              };
              try {
                if (tetes === "tripo") await T.poserTete(id, await (await lire(`${n}.glb`)).arrayBuffer(), { peau }, { propre: true });
                else await T.poserTete(id, { face: await (await lire(`${n}-face.webp`)).blob(), profil: await (await lire(`${n}-profil.webp`)).blob() });
              } catch {
                return null;
              }
              return { peau, tete3d: id } as unknown as Apparence;
            }));
            const base = (apparences ?? Array(10).fill(null)) as unknown as (Apparence | null)[];
            apparences = [base[0], ...faites.map((a, k) => a ?? base[1 + k]), ...base.slice(5)] as unknown as typeof apparences;
          } catch {}
        }
        if (fini || !boite.current) return;
        const m = (await creerMatch(boite.current, {
          photo,
          apparences,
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
        setJeuTactile(m); setJeuCine(m);
        setJeuAR(m);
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
  }, [monte, me, terrain, versionAvatar, avatarPote, roleDeux, histoire, mission]);

  if (!monte) return null;
  const phase = etat?.phase ?? "attente";
 // (15/12, en ligne) l'équipe que jouent les commandes de cet appareil : les Blancs pour celui qui a rejoint
  const monCamp = etat?.enLigne?.equipe ?? 0;
  const enJeu = phase === "intro" || phase === "engagement" || phase === "jeu" || phase === "but";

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
        <div className={cn("pointer-events-auto transition-opacity", (enJeu || histoire || realite.etat.actif) && "pointer-events-none opacity-0")}>
          <BoutonRetour parent="/" titre="Map" />
        </div>
        {/* (17/12) le tableau de la télé : Noirs, Blancs, le temps, et sa languette (arrêt, poteau, dernière minute) ; il
            arrive au coup d'envoi (pas pendant l'habillage de l'avant-match) */}
        {etat && enJeu && !etat.ralenti && !(phase === "intro" && !reduit) && (
          <div className="absolute left-1/2 top-[calc(env(safe-area-inset-top)+10px)] -translate-x-1/2">
            <BandeauScore noirs={etat.noirs} blancs={etat.blancs} reste={chrono(etat.reste)} annonce={etat.annonce ?? null} P={jeuCine?.joueursProfils ?? []} />
          </div>
        )}
        {/* l'élan : trois crans par équipe sous le tableau (Noirs à gauche, Blancs à droite), qui se remplissent vers
            l'extérieur ; un cran plein est blanc, deux crans pleins : la frappe surpuissante est prête */}
        {etat && enJeu && !etat.ralenti && phase !== "but" && !(phase === "intro" && !reduit) && etat.elan && (
          <div className="absolute left-1/2 top-[calc(env(safe-area-inset-top)+52px)] flex -translate-x-1/2 items-center gap-3">
            {[0, 1].map((e) => (
              <div key={e} className={cn("flex gap-[3px]", e === 0 && "flex-row-reverse")}>
                {[0, 1, 2].map((n) => {
                  const f = Math.max(0, Math.min(1, etat.elan[e] * 3 - n));
                  return (
                    <span key={n} className={cn("relative h-[5px] w-[22px] overflow-hidden rounded-full bg-black/55", etat.elan[e] * 3 >= 2 && n < 2 && "jeu-elan-pret")}>
                      <span
                        className={cn("absolute inset-y-0 bg-white transition-[width] duration-150", e === 0 ? "right-0" : "left-0", f < 1 && "opacity-45")}
                        style={{ width: `${f * 100}%` }}
                      />
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* (bola-app#32, lot B) le plan d'une équipe, un instant sous le score ; « IA contre IA » tant que l'IA joue seule */}
      {etat && enJeu && !etat.ralenti && phase !== "but" && !(phase === "intro" && !reduit) && (etat.tactique || etat.demo) && (
        <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+52px)] flex flex-col items-center gap-1.5 landscape:top-[calc(env(safe-area-inset-top)+max(52px,6.6vh+16px))]">
          {etat.demo && <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">IA contre IA</span>}
          {etat.tactique && (
            <div key={etat.tactique.n} className="jeu-tactique flex gap-1.5">
              {etat.tactique.lignes.map((l) => (
                <span
                  key={l.e}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[12px] font-semibold leading-none",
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
        <div className="pointer-events-none absolute inset-x-0 top-[17%] text-center">
          <span
            key={`${etat.noirs}-${etat.blancs}`}
            className={cn("jeu-mot inline-block text-[84px] leading-none tracking-tight", CLASSE_SCORE)}
          >
            {etat.message}
          </span>
        </div>
      )}

      {/* l'avant-match : les deux équipes face à face, deux volets (noir, blanc) qui s'ouvrent sur le terrain */}
      {phase === "intro" && !reduit && etat?.terrain === "hippodrome" && <ArriveeCity match={jeuCine} photos={photos} />}
      {phase === "intro" && !reduit && etat?.terrain !== "hippodrome" && jeuCine && <Habillage match={jeuCine} photos={photos} monCamp={monCamp} />}
      {phase === "intro" && !reduit && etat?.terrain !== "hippodrome" && !jeuCine && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className={cn("jeu-volet-g absolute inset-y-0 left-0 flex w-1/2 items-center justify-end bg-black pr-[7%] text-[clamp(40px,9vw,96px)] leading-none tracking-tight text-white", CLASSE_SCORE)}>NOIRS</div>
          <div className={cn("jeu-volet-d absolute inset-y-0 right-0 flex w-1/2 items-center justify-start bg-white pl-[7%] text-[clamp(40px,9vw,96px)] leading-none tracking-tight text-black", CLASSE_SCORE)}>BLANCS</div>
        </div>
      )}

      {/* le ralenti du but (bola-app#26, lot 4) ; un toucher le passe. (15/12, Sabri : « enlève les deux barres de cinéma ») plein écran, sans bandes */}
      {etat?.ralenti && (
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
      {etat && (phase === "jeu" || phase === "engagement") && !etat.ralenti && !etat.demo && (
        <div className="pointer-events-none absolute inset-0">
          <PanneauTouches infos={(etat.panneau ?? []).filter((i) => i.appareil !== "tactile") as InfoPanneau[]} cache={panneauCache} tactile={estTactile()} onBasculer={basculerPanneau} />
        </div>
      )}

      {/* (14/12) les commandes tactiles en paysage : le stick, les boutons, la mini-carte */}
      {etat && jeuTactile && paysageTactile && (phase === "jeu" || phase === "engagement") && !etat.ralenti && !etat.demo && !etat.pause && etat.panneau?.some((i) => i.e === monCamp && i.appareil === "tactile") && (
        <CommandesTactiles match={jeuTactile} phase={etat.panneau.find((i) => i.e === monCamp)?.phase ?? null} />
      )}

      {/* le pouce fantôme : le geste, tant qu'on n'a pas touché */}
      {/* (lot C : pas quand on joue au clavier ou à la manette, le panneau dit alors les touches : un écran propre) */}
      {phase === "jeu" && !touche && !etat?.manettes && !etat?.pause && !etat?.demo && !paysageTactile && !etat?.panneau?.some((i) => i.appareil !== "pouce") && (
        <div className="pointer-events-none absolute bottom-[14%] left-[38%] -translate-x-1/2">
          <div className="jeu-fantome h-10 w-10 rounded-full bg-white/80 shadow-[0_2px_14px_rgba(0,0,0,.4)]" />
        </div>
      )}

      {/* (15/12) les cinématiques (célébration et ralenti du but) : le nom et le niveau au-dessus du buteur, les cartes des
          deux joueurs dans les coins, comme un duel ; rien de tout cela pendant le jeu */}
      {etat && jeuCine && (etat.ralenti || phase === "but") && !etat.pause && <Cinematique match={jeuCine} />}
      {/* (17/12) la diffusion : la carte du buteur en bas pendant la célébration ; le ralenti habillé (volet, « Ralenti »,
          le duel buteur contre gardien) ; un volet quand le direct reprend ; l'homme du match à la fin */}
      {etat && jeuCine && phase === "but" && !etat.ralenti && !etat.pause && dernierBut && !reduit && ralentiFiniPour !== etat.buts?.length && (
        <TiersBut key={etat.buts?.length} but={dernierBut} P={jeuCine.joueursProfils} photos={photos} monCamp={monCamp} />
      )}
      {etat && jeuCine && etat.ralenti && <Ralenti but={dernierBut} P={jeuCine.joueursProfils} photos={photos} />}
      {voletRetour > 0 && !reduit && <Volet key={voletRetour} />}
      {etat && jeuCine && phase === "fin" && !salon && !histoire && <HommeDuMatch buts={etat.buts ?? []} P={jeuCine.joueursProfils} photos={photos} moi={jeuCine.moi} />}

      {/* la pause (Menu / Options) : deux barres, sans texte */}
      {etat?.pause && (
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
          {/* (lot B) l'IA prend les deux équipes, ou on reprend la main */}
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (etat.demo) match.current?.reprendreMain();
              else match.current?.demo();
            }}
            className="absolute inset-x-0 mx-auto h-11 w-full max-w-[240px] rounded-full border border-white/70 text-[15px] font-semibold text-white"
            style={{ bottom: "calc(env(safe-area-inset-bottom) + 28px)" }}
          >
            {etat.demo ? "Reprendre la main" : "IA contre IA"}
          </button>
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
      {pret && !erreur && !histoire && !salon && !deux.visible && etat?.plus && (phase === "attente" || phase === "fin") && !realite.etat.actif && (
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
            className="absolute flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-dashed border-white/70 bg-black/30 text-[34px] font-light leading-none text-white backdrop-blur-sm active:scale-95"
            style={{ left: etat.plus.x, top: etat.plus.y }}
          >
            +
          </button>
        )
      )}

      {/* (22/12) le mode histoire : la ville, les missions, et la fin d'une mission par-dessus son match */}
      {histoire && <Histoire apparence={monAvatar} photo={me ? photoPerso(me) : null} nom={me ?? "Toi"} match={mission} charge={pret ? null : progres} erreur={erreur} score={etat && mission ? { phase, noirs: etat.noirs, blancs: etat.blancs } : null} onMatch={surMission} onQuitter={quitterHistoire} />}

      {/* avant, et après (avec WebXR, une fois la maquette posée) */}
      {!histoire && !salon && (phase === "attente" || phase === "fin") && !((realite.etat.mode === "webxr" || realite.etat.mode === "natif" || realite.etat.mode === "slam") && realite.etat.place !== "pose") && (
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 px-6",
            // (15/12, le salon) en largeur, les boutons à droite : ton joueur reste au milieu de ce qui reste
            phase === "attente" && "landscape:left-auto landscape:w-[min(42vw,360px)] landscape:gap-3 landscape:pl-0 landscape:pr-[max(24px,env(safe-area-inset-right))]",
          )}
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 28px)" }}
        >
          {phase === "fin" && etat && (
            <div className={cn("flex items-center gap-5 text-[88px] leading-none tabular-nums", CLASSE_SCORE)}>
              <span className={cn(etat.noirs < etat.blancs && "text-white/40")}>{etat.noirs}</span>
              <span className="text-[40px] text-white/40">–</span>
              <span className={cn(etat.blancs < etat.noirs && "text-white/40")}>{etat.blancs}</span>
            </div>
          )}
          {/* la fiche de fin : les Noirs à gauche, les Blancs à droite, une ligne par chiffre */}
          {phase === "fin" && etat?.fiche && (
            <div className="w-full max-w-[320px] overflow-hidden rounded-2xl bg-black/55 px-5 py-3 backdrop-blur">
              {(
                [
                  ["Possession", etat.fiche.possession, "%"],
                  ["Frappes", etat.fiche.frappes, ""],
                  ["Balles reprises", etat.fiche.reprises, ""],
                  ["Arrêts", etat.fiche.arrets, ""],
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
          )}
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
          {/* (15/12) à deux, chacun sur son appareil : un code, un lien */}
          {pret && !erreur && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSalon(false);
                setTouches(null);
                deux.setOuvert(true);
              }}
              className="h-11 w-full max-w-[320px] rounded-full border border-white/60 text-[15px] font-semibold text-white"
            >
              {deux.etat?.etat === "connecte" ? `À deux · ${deux.etat.code}` : "À deux"}
            </button>
          )}
          {/* (bola-app#32, lot B) l'IA joue les deux équipes : pour montrer le jeu, et le regarder jouer */}
          {pret && !erreur && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSalon(false);
                setTouches(null);
                match.current?.demo();
              }}
              className="h-11 w-full max-w-[320px] rounded-full border border-white/60 text-[15px] font-semibold text-white"
            >
              IA contre IA
            </button>
          )}
          {pret && !erreur && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setAvatarOuvert(true);
              }}
              className="flex h-11 w-full max-w-[320px] items-center justify-center gap-2.5 rounded-full bg-white/[.12] text-[15px] font-semibold text-white ring-1 ring-white/25 backdrop-blur"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
                <circle cx="12" cy="10.5" r="2.6" />
                <path d="M7.8 17c.8-2 2.3-3 4.2-3s3.4 1 4.2 3" />
              </svg>
              Crée ton joueur
            </button>
          )}
          {/* (14/12) le match en maquette sur la table, vu par la caméra */}
          {pret && !erreur && jeuAR && realite.mode && !realite.etat.actif && <BoutonRealite match={jeuAR} mode={realite.mode} racine={racine} />}
          {realite.etat.erreur && !realite.etat.actif && <p className="text-center text-[13px] text-white/70">{realite.etat.erreur}</p>}
          {isAdmin(me) && phase === "attente" && (
            <Link href="/jouer/studio" className="text-[13px] font-semibold uppercase tracking-[0.18em] text-white/50">
              Studio
            </Link>
          )}
        </div>
      )}

      <style>{STYLE_DIFFUSION}</style>
      <style>{`
        .jeu-mot { animation: jeu-mot .5s cubic-bezier(.2,.9,.3,1.2) both; text-shadow: 0 6px 30px rgba(0,0,0,.45); }
        @keyframes jeu-mot { from { transform: scale(.6); opacity: 0 } to { transform: none; opacity: 1 } }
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
            // le match se recharge avec ta tête
            setPret(false);
            setProgres(0);
            setVersionAvatar((v) => v + 1);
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
function ArriveeCity({ match, photos }: { match: MatchCine | null; photos: (string | null)[] }) {
  const affiche = useContext(LAffiche), [A, B] = affiche.equipes, mission = affiche !== AFFICHE;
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
        {match && <CarteJoueur P={match.joueursProfils[4]} photo={photos[4]} largeur={92} delai={4.3} depart="gauche" />}
        <div className={cn("text-[clamp(18px,3vw,28px)] leading-none text-white/90", CLASSE_SCORE)}>VS</div>
        {match && <CarteJoueur P={match.joueursProfils[9]} photo={photos[9]} largeur={92} delai={4.4} depart="droite" />}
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
