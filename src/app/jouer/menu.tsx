"use client";

// L'interface de Bola 27, avant et après le match (29/12/2026, Bola : « une belle refonte de l'interface […] d'abord on charge l'interface globale, et
// ensuite qu'on puisse choisir sa map […] comme un jeu triple A aurait fait. Et bien sûr, tu maintiens l'optimisation pour téléphone »).
//
// Trois moments, sans jamais attendre devant du noir :
//   1. l'accueil (Titre, Accueil) est là tout de suite, sur l'affiche de la dernière map : le stade et ton joueur se chargent derrière, un trait en
//      bas dit où ils en sont, puis l'affiche s'efface et ton joueur est là. Jouer, l'histoire et le match à deux n'attendent pas le stade ;
//   2. « Jouer » ouvre le choix de la map (EcranMap) : l'affiche plein écran, le nom, ce que le sol change, les quatre cartes. Au doigt (toucher une
//      carte, balayer l'affiche), au clavier (← → Entrée Échap) ou à la manette (croix ou stick, A / ✕, B / ○) ;
//   3. la map choisie se charge sur la même affiche, les cartes laissent la place au pourcentage, et le match part de lui-même.
//
// Les proportions suivent le nombre d'or : dans l'accueil, « Jouer », la rangée du milieu et la barre d'outils font 1,618, 1 et 0,618.
// Tout est image, texte et transform : pas de flou de fond ni de mélange (le téléphone relirait l'écran à chaque image), et pendant le choix et le
// chargement, le jeu ne dessine plus dessous (match.js, couvrir). Mouvement réduit : tout apparaît sans bouger.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CLASSE_SCORE } from "@/lib/jeu/police.js";
import { LIEUX, afficheDuLieu, lieuDe, type Lieu, type Terrain } from "./lieux";

/** Ce qu'on lance une fois la map choisie et chargée. */
export type Suite = "jouer" | "demo" | "deux";

/** L'interface est peinte (l'affiche décodée, ou une seconde et demie au plus) : le stade peut commencer à se charger. */
export const interfacePeinte = (t: Terrain) =>
  new Promise<void>((ok) => {
    const i = new Image();
    i.src = afficheDuLieu(t, window.innerHeight > window.innerWidth ? "-p" : "");
    const fin = () => requestAnimationFrame(() => setTimeout(ok, 0));
    i.decode().then(fin, fin);
    setTimeout(ok, 1500);
  });

/** Les vignettes des quatre cartes : demandées d'avance, elles sont là quand on ouvre le choix. */
export const preparerVignettes = () => {
  for (const l of LIEUX) new Image().src = afficheDuLieu(l.cle, "-v");
};

/** L'affiche d'une map, plein écran, tenue droite ou en largeur. */
function Affiche({ cle, className }: { cle: Terrain; className?: string }) {
  return (
    <picture>
      <source media="(orientation: portrait)" srcSet={afficheDuLieu(cle, "-p")} />
      <img src={afficheDuLieu(cle)} alt="" draggable={false} className={cn("absolute inset-0 h-full w-full object-cover object-[50%_72%] portrait:object-[50%_30%]", className)} />
    </picture>
  );
}

/** « BOLA 27 » : le logo, et le chiffre dans la police du score, à la même hauteur que les lettres. */
function Marque({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-end gap-[.22em] leading-none", className)} role="img" aria-label="Bola 27">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/jeu/plateau/logo-blanc.svg" alt="" draggable={false} className="block h-[1em] w-auto" />
      <span className={cn("mb-[.045em] block -skew-x-12 text-[1.02em] leading-[.86]", CLASSE_SCORE)}>27</span>
    </span>
  );
}

/**
 * Le fond de l'accueil tant que ton joueur n'est pas là : l'affiche de la map et le titre du jeu, en grand. Quand le stade est prêt, ils s'effacent
 * devant lui, et le titre reste en petit en haut à gauche.
 */
export function Titre({ lieu, pret, cache }: { lieu: Lieu; pret: boolean; /** le match est lancé, ou un autre écran a pris la place */ cache: boolean }) {
  // (l'affiche partie, ses images quittent la page : rien ne reste au-dessus du jeu)
  const [parti, setParti] = useState(false);
  if (parti && !pret) setParti(false);
  useEffect(() => {
    if (!pret) return;
    const id = setTimeout(() => setParti(true), 900);
    return () => clearTimeout(id);
  }, [pret]);
  return (
    <>
      {!parti && (
        <div className={cn("menu-fondu pointer-events-none absolute inset-0 overflow-hidden", pret && "opacity-0")} aria-hidden={pret}>
          <Affiche key={lieu.cle} cle={lieu.cle} className="menu-approche" />
          <span className="absolute inset-0 bg-[linear-gradient(100deg,rgba(0,0,0,.72)_0%,rgba(0,0,0,.2)_52%,rgba(0,0,0,.5)_100%)] portrait:bg-[linear-gradient(180deg,rgba(0,0,0,.78)_0%,rgba(0,0,0,.3)_24%,rgba(0,0,0,0)_40%,rgba(0,0,0,.65)_100%)]" />
          {/* l'enseigne BOLA du stade tombe derrière « BOLA 27 » (tenu droit) ou juste à côté, coupée par la tuile Jouer (couché) : le haut du mur s'éteint, un seul logo se lit */}
          {lieu.cle === "salle" && <span className="absolute inset-x-0 top-0 h-[24%] bg-[linear-gradient(180deg,rgba(9,11,16,.94)_0%,rgba(9,11,16,.94)_60%,rgba(9,11,16,0)_100%)] landscape:h-[44%] landscape:bg-[linear-gradient(180deg,rgba(9,11,16,.9)_0%,rgba(9,11,16,.9)_74%,rgba(9,11,16,0)_100%)]" />}
          <span className="absolute left-[max(28px,env(safe-area-inset-left))] top-[38.2%] landscape:xl:left-12 -translate-y-1/2 portrait:left-0 portrait:right-0 portrait:top-[calc(env(safe-area-inset-top)+13%)] portrait:flex portrait:justify-center">
            <Marque className="menu-arrive text-[clamp(44px,7.2vw,104px)] portrait:text-[clamp(44px,14vw,84px)]" />
          </span>
        </div>
      )}
      {!cache && (
        <div
          className={cn(
            "menu-fondu pointer-events-none absolute left-[calc(max(20px,env(safe-area-inset-left))+var(--retour,0px))] top-[calc(env(safe-area-inset-top)+18px)] xl:left-[calc(48px+var(--retour,0px))] xl:top-9",
            !pret && "opacity-0",
          )}
        >
          <Marque className="text-[24px] drop-shadow-[0_1px_6px_rgba(0,0,0,.45)] xl:text-[32px]" />
        </div>
      )}
    </>
  );
}

const trait = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/** Les icônes de la barre d'outils : 24 × 24, un trait de la même épaisseur. */
export const ICONES = {
  joueur: <path d="M8.4 3.6 3.6 6.2l1.700 4.3 2.5-.8v10.700h8.400V9.700l2.500.8 1.7-4.3-4.8-2.6c-.5 1.5-1.8 2.4-3.6 2.4s-3.1-.9-3.6-2.4Z" {...trait} />,
  compos: (
    <>
      <rect x="4.2" y="2.8" width="15.6" height="18.4" rx="2.6" {...trait} />
      <path d="M4.200 12h15.600" {...trait} strokeWidth={1.3} opacity={0.6} />
      <g fill="currentColor">
        <circle cx="12" cy="17.8" r="1.35" />
        <circle cx="8" cy="14.8" r="1.35" />
        <circle cx="16" cy="14.8" r="1.35" />
        <circle cx="12" cy="8.9" r="1.35" />
        <circle cx="12" cy="5.6" r="1.35" />
      </g>
    </>
  ),
  dribbles: (
    <>
      <circle cx="17.2" cy="17.2" r="3.6" {...trait} />
      <path d="M3.800 4.2c6.600-.8 10.3 1.2 9 4-1.4 3-8.2 2.4-8.4 5.6-.2 2.3 3.2 3 6.6 3" {...trait} />
    </>
  ),
  demo: (
    <>
      <rect x="4.6" y="8" width="14.8" height="11.6" rx="3.4" {...trait} />
      <path d="M12 8V4.600M2.400 12.6v3M21.600 12.6v3" {...trait} />
      <circle cx="12" cy="3.7" r="1.2" fill="currentColor" />
      <circle cx="9" cy="13.6" r="1.35" fill="currentColor" />
      <circle cx="15" cy="13.6" r="1.35" fill="currentColor" />
    </>
  ),
  table: (
    <>
      <path d="M3.600 14.6 12 10.2l8.400 4.4L12 19Z" {...trait} />
      <path d="M2.200 6.6V3.200h3.400M18.400 3.2h3.400v3.400" {...trait} />
    </>
  ),
  studio: (
    <>
      <path d="M3.400 8.2h3.900l1.500-2.5h6.400l1.500 2.5h3.900v11H3.400Z" {...trait} />
      <circle cx="12" cy="13.4" r="3.2" {...trait} />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type Outil = { cle: keyof typeof ICONES; nom: string; titre?: string; pret: boolean; onClick: () => void };

/** Une tuile de la rangée du milieu : une image du jeu, son nom. */
function Tuile({ image, cadre, nom, sous, onClick }: { image: string; cadre: string; nom: string; sous?: string; onClick: () => void }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="menu-presse relative min-w-0 overflow-hidden rounded-[18px] bg-[#101317] text-left"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" draggable={false} className={cn("absolute inset-0 h-full w-full object-cover", cadre)} />
      <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
      <span className="absolute inset-x-3 bottom-2.5 flex items-baseline justify-between gap-2">
        <span className={cn("whitespace-nowrap text-[clamp(20px,calc(var(--haut)*.075),34px)] uppercase leading-none", CLASSE_SCORE)}>{nom}</span>
        {sous && <span className="shrink-0 text-[12px] font-bold tracking-[0.12em]">{sous}</span>}
      </span>
    </button>
  );
}

/**
 * L'accueil : « Jouer » avec sa map, l'histoire et le match à deux, la barre d'outils. En largeur, à droite (ton joueur reste au milieu de ce qui reste) ;
 * tenu droit, en bas. Le même après le match : « Rejouer » repart tout de suite sur la même map, l'image à côté la change.
 */
export function Accueil({
  lieu,
  fin,
  nu,
  erreur,
  codeDeux,
  outils,
  dessus,
  onJouer,
  onMap,
  onHistoire,
  onDeux,
}: {
  lieu: Lieu;
  fin: boolean;
  /** en réalité augmentée : la maquette est sur la table, il n'y a plus qu'à jouer */
  nu: boolean;
  erreur: string | null;
  codeDeux: string | null;
  outils: Outil[];
  /** au-dessus des tuiles : les manettes vues, « Tourne ton téléphone » */
  dessus: ReactNode;
  onJouer: () => void;
  onMap: () => void;
  onHistoire: () => void;
  onDeux: () => void;
}) {
  return (
    <div className="menu-panneau absolute bottom-0 right-0 flex w-[var(--panneau)] flex-col justify-end gap-3 pb-[max(14px,env(safe-area-inset-bottom))] pr-[max(16px,env(safe-area-inset-right))] portrait:left-0 portrait:w-auto portrait:px-4 xl:pb-10 xl:pr-10">
      {dessus}
      {nu ? (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onJouer();
          }}
          className={cn("menu-presse h-16 w-full rounded-[18px] bg-white text-[34px] uppercase leading-none text-black", CLASSE_SCORE)}
        >
          {fin ? "Rejouer" : "Jouer"}
        </button>
      ) : (
        <div className="grid h-[var(--haut)] w-full grid-rows-[1.618fr_1fr_.618fr] gap-2">
          {erreur ? (
            <div className="flex flex-col items-start justify-between rounded-[22px] bg-white p-4 text-black">
              <p className="text-[14px] font-medium leading-snug">{erreur}</p>
              <button onClick={() => window.location.reload()} className={cn("text-[34px] uppercase leading-none", CLASSE_SCORE)}>
                Relancer
              </button>
            </div>
          ) : (
            <div className="menu-presse relative overflow-hidden rounded-[22px] bg-white text-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={lieu.cle}
                src={afficheDuLieu(lieu.cle, "-v")}
                alt=""
                draggable={false}
                className="absolute inset-y-0 right-0 h-full w-[59%] object-cover object-[44%_40%] [clip-path:polygon(26%_0,100%_0,100%_100%,0_100%)]"
              />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onJouer();
                }}
                data-menu="jouer"
                className="absolute inset-0 text-left"
              >
                <span className={cn("absolute bottom-[12%] left-[5.5%] uppercase leading-[.86]", fin ? "text-[calc(var(--jouer)*.74)]" : "text-[length:var(--jouer)]", CLASSE_SCORE)}>
                  {fin ? "Rejouer" : "Jouer"}
                </span>
                {!fin && <EtiquetteMap lieu={lieu} />}
              </button>
              {fin && (
                <button
                  aria-label={`Changer de map, ${lieu.nom}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMap();
                  }}
                  className="absolute inset-y-0 right-0 w-[46%]"
                >
                  <EtiquetteMap lieu={lieu} change />
                </button>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Tuile image="/jeu/menu/monde-nord.webp" cadre="object-[50%_38%]" nom="Histoire" onClick={onHistoire} />
            <Tuile image="/jeu/menu/deux.webp" cadre="object-[50%_24%]" nom="À deux" sous={codeDeux ?? undefined} onClick={onDeux} />
          </div>
          <div className="grid auto-cols-fr grid-flow-col rounded-[16px] bg-black/60">
            {outils.map((o) => (
              <button
                key={o.cle}
                disabled={!o.pret}
                aria-label={o.titre}
                onClick={(e) => {
                  e.stopPropagation();
                  o.onClick();
                }}
                className="menu-presse flex min-w-0 flex-col items-center justify-center gap-[3px] rounded-[16px] text-white transition-opacity duration-300 disabled:opacity-35"
              >
                <svg viewBox="0 0 24 24" className="h-[clamp(20px,calc(var(--haut)*.062),28px)] w-auto" aria-hidden>
                  {ICONES[o.cle]}
                </svg>
                <span className="max-w-full truncate px-0.5 text-[10px] font-semibold leading-[1.35] xl:text-[11px]">{o.nom}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Le nom de la map sur la tuile « Jouer », en bandeau penché comme ceux de la télé. */
function EtiquetteMap({ lieu, change = false }: { lieu: Lieu; change?: boolean }) {
  return (
    <span className="absolute bottom-2.5 right-3.5 flex -skew-x-12 items-center gap-1.5 bg-black px-2.5 py-[5px] text-[11px] font-bold uppercase leading-none tracking-[0.08em] text-white xl:text-[12px]">
      {lieu.nom}
      {change && (
        <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden>
          <path d="M2 5.5h11M10 2.5l3 3-3 3M14 10.5H3M6 7.5l-3 3 3 3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

/** Le stade se charge derrière l'accueil : un trait, tout en bas. */
export function TraitCharge({ part }: { part: number }) {
  return (
    <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-white/15" role="progressbar" aria-valuenow={Math.round(part * 100)} aria-label="Chargement">
      <span className="menu-trait absolute inset-0 origin-left bg-white" style={{ transform: `scaleX(${part})` }} />
    </span>
  );
}

/** La croix, le stick gauche, A / ✕ et B / ○ de n'importe quelle manette, tant que l'écran est ouvert. Un bouton déjà tenu à l'ouverture ne compte pas. */
function useMenuManette(actif: boolean, geste: (g: "gauche" | "droite" | "oui" | "non") => void) {
  const dernier = useRef(geste);
  useEffect(() => {
    dernier.current = geste;
  });
  useEffect(() => {
    if (!actif || !navigator.getGamepads) return;
    let raf = 0;
    const avant = new Map<number, boolean[]>();
    const lire = () => {
      raf = requestAnimationFrame(lire);
      for (const p of navigator.getGamepads()) {
        if (!p?.connected) continue;
        const b = (i: number) => !!p.buttons[i]?.pressed,
          x = p.axes[0] ?? 0;
        const ici = [b(14) || x < -0.6, b(15) || x > 0.6, b(0) || b(9), b(1)],
          la = avant.get(p.index);
        avant.set(p.index, ici);
        if (!la) continue;
        for (const [n, g] of (["gauche", "droite", "oui", "non"] as const).entries()) if (ici[n] && !la[n]) dernier.current(g);
      }
    };
    raf = requestAnimationFrame(lire);
    return () => cancelAnimationFrame(raf);
  }, [actif]);
}

/**
 * Le choix de la map, puis son chargement : un seul écran, la même affiche. `charge` (0 à 1) : la map est choisie, les cartes laissent la place au
 * pourcentage ; `visible` faux : le match part, l'affiche s'efface sur lui.
 */
export function EcranMap({ depart, charge, visible, onChoisir, onFermer }: { depart: Terrain; charge: number | null; visible: boolean; onChoisir: (t: Terrain) => void; onFermer: () => void }) {
  const [cle, setCle] = useState(depart);
  // les affiches déjà montrées restent posées l'une sur l'autre : le fondu n'attend pas l'image d'avant
  const [vues, setVues] = useState<Terrain[]>([depart]);
  const lieu = lieuDe(cle),
    choix = visible && charge === null;
  const aller = useCallback((t: Terrain) => {
    setCle(t);
    setVues((v) => (v.includes(t) ? v : [...v, t]));
  }, []);
  const voisin = (d: number) => aller(LIEUX[(LIEUX.findIndex((l) => l.cle === cle) + d + LIEUX.length) % LIEUX.length].cle);
  const geste = (g: "gauche" | "droite" | "oui" | "non") => {
    if (!choix) return;
    if (g === "gauche") voisin(-1);
    else if (g === "droite") voisin(1);
    else if (g === "oui") onChoisir(cle);
    else onFermer();
  };
  useMenuManette(choix, geste);
  const dernier = useRef(geste);
  useEffect(() => {
    dernier.current = geste;
  });
  useEffect(() => {
    const TOUCHES: Record<string, Parameters<typeof geste>[0]> = { ArrowLeft: "gauche", ArrowRight: "droite", Enter: "oui", " ": "oui", Escape: "non" };
    const touche = (e: KeyboardEvent) => {
      const g = TOUCHES[e.key];
      if (!g || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat || g === "gauche" || g === "droite") dernier.current(g);
    };
    if (!visible) return;
    addEventListener("keydown", touche, true);
    return () => removeEventListener("keydown", touche, true);
  }, [visible]);
  // les trois autres affiches, une fois la première à l'écran
  useEffect(() => {
    if (!choix) return;
    const id = setTimeout(() => {
      for (const l of LIEUX) new Image().src = afficheDuLieu(l.cle, window.innerHeight > window.innerWidth ? "-p" : "");
    }, 250);
    return () => clearTimeout(id);
  }, [choix]);
  const doigt = useRef<{ x: number; y: number } | null>(null);
  const part = charge ?? 0;
  return (
    <div
      className={cn("menu-ecran absolute inset-0 z-40 overflow-hidden bg-black text-white", !visible && "pointer-events-none opacity-0")}
      onPointerDown={(e) => {
        e.stopPropagation();
        doigt.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const d = doigt.current;
        doigt.current = null;
        if (!d || !choix) return;
        const dx = e.clientX - d.x;
        if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(e.clientY - d.y)) voisin(dx < 0 ? 1 : -1);
      }}
    >
      {vues.map((t) => (
        <div key={t} className={cn("menu-affiche absolute inset-0", t === cle ? "z-[1] opacity-100" : "opacity-0")}>
          <Affiche cle={t} className={cn("menu-pan", t === cle && "menu-pan-ici")} />
        </div>
      ))}
      <span className="absolute inset-0 z-[2] bg-[linear-gradient(0deg,rgba(0,0,0,.86)_0%,rgba(0,0,0,.34)_44%,rgba(0,0,0,0)_68%),linear-gradient(90deg,rgba(0,0,0,.5)_0%,rgba(0,0,0,0)_50%)] portrait:bg-[linear-gradient(0deg,rgba(0,0,0,.92)_0%,rgba(0,0,0,.62)_34%,rgba(0,0,0,0)_62%)]" />

      <button
        onClick={onFermer}
        aria-label="Retour"
        className={cn(
          "menu-presse absolute left-[max(16px,env(safe-area-inset-left))] top-[calc(env(safe-area-inset-top)+12px)] z-[4] xl:left-12 xl:top-8 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 transition-opacity duration-300",
          !choix && "pointer-events-none opacity-0",
        )}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path d="M14.500 5 8 12l6.500 7" {...trait} strokeWidth={2.2} />
        </svg>
      </button>

      <div className="absolute inset-x-0 bottom-0 z-[3] pb-[max(16px,env(safe-area-inset-bottom))] pl-[max(20px,env(safe-area-inset-left))] pr-[max(20px,env(safe-area-inset-right))] portrait:pb-[max(20px,env(safe-area-inset-bottom))] xl:px-12 xl:pb-10">
        {/* (les cartes parties, le nom descend se poser sur le trait du chargement) */}
        <div className={cn("menu-descend pointer-events-none mb-[clamp(12px,3.8vh,34px)]", charge !== null && "menu-descendu")}>
          <div key={cle} className="menu-nom">
            <h2 className={cn("text-[clamp(46px,17vh,150px)] uppercase leading-[.9] portrait:text-[clamp(46px,15.5vw,110px)]", CLASSE_SCORE)}>{lieu.nom}</h2>
            <div className="mt-[clamp(6px,1.6vh,14px)] flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="text-[clamp(13px,3.6vh,19px)] font-medium text-white/85 portrait:w-full portrait:text-[16px]">{lieu.lieu}</span>
              <span className="flex gap-1.5">
                {[lieu.sol, ...lieu.traits].map((t, n) => (
                  <span
                    key={t}
                    className={cn(
                      "-skew-x-12 whitespace-nowrap px-2.5 py-[5px] text-[11px] font-bold uppercase leading-none tracking-[0.06em] xl:text-[13px]",
                      n === 0 ? "bg-white text-black" : "bg-black/70 text-white",
                    )}
                  >
                    {t}
                  </span>
                ))}
              </span>
            </div>
          </div>
        </div>

        <div className="relative">
          {/* les quatre cartes, et « Jouer » */}
          <div className={cn("menu-cartes flex gap-3 portrait:flex-col xl:gap-4", charge !== null && "pointer-events-none translate-y-3 opacity-0")}>
            <div className="grid flex-1 grid-cols-4 gap-2 xl:gap-3" role="listbox" aria-label="La map">
              {LIEUX.map((l) => (
                <button
                  key={l.cle}
                  role="option"
                  data-map={l.cle}
                  aria-selected={l.cle === cle}
                  onClick={() => (l.cle === cle ? undefined : aller(l.cle))}
                  className={cn(
                    "menu-carte relative h-[clamp(68px,21.5vh,150px)] min-w-0 overflow-hidden rounded-[16px] bg-[#101317] text-left portrait:h-[clamp(92px,15vh,170px)]",
                    l.cle === cle && "menu-carte-ici",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={afficheDuLieu(l.cle, "-v")} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover object-[40%_40%]" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                  <span className="menu-ombre absolute inset-0 bg-black/40" />
                  <span className="absolute inset-x-2 bottom-2.5 text-[11.5px] font-bold leading-[1.05] tracking-[-0.01em] sm:text-[13px] landscape:inset-x-2.5 xl:inset-x-3 xl:bottom-3 xl:text-[15px]">
                    {l.nom}
                  </span>
                </button>
              ))}
            </div>
            <button
              data-menu="lancer"
              onClick={() => onChoisir(cle)}
              className={cn(
                "menu-presse shrink-0 rounded-[16px] bg-white uppercase leading-none text-black landscape:w-[min(25vw,280px)] landscape:text-[clamp(30px,10vh,58px)] portrait:h-16 portrait:text-[34px]",
                CLASSE_SCORE,
              )}
            >
              Jouer
            </button>
          </div>
          {/* le chargement, à la même place */}
          <div className={cn("menu-cartes pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-4", charge === null && "opacity-0")} aria-hidden={charge === null}>
            <span className="relative mb-[.4em] h-[4px] flex-1 overflow-hidden bg-white/25" role="progressbar" aria-valuenow={Math.round(part * 100)}>
              <span className="menu-trait absolute inset-0 origin-left bg-white" style={{ transform: `scaleX(${part})` }} />
            </span>
            <span className={cn("min-w-[2.1em] text-right text-[clamp(30px,10vh,58px)] leading-[.86] tabular-nums portrait:text-[40px]", CLASSE_SCORE)}>{Math.round(part * 100)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** La feuille des menus, posée une fois par la page. `--panneau` : la largeur de l'accueil, que la caméra du salon connaît aussi (match.js, cameraVitrine). */
export const STYLE_MENU = `
  .jeu-racine { --panneau: min(42vw, 360px); --haut: min(calc(100dvh - 28px), 356px); --jouer: calc(var(--panneau) * .152); }
  @media (orientation: portrait) { .jeu-racine { --haut: min(46dvh, 372px); --jouer: min(calc((100vw - 32px) * .158), calc(var(--haut) * .19)) } }
  @media (min-width: 1280px) and (orientation: landscape) { .jeu-racine { --panneau: 440px; --haut: min(calc(100dvh - 120px), 500px); --jouer: 62px } }
  /* (dans l'app, le retour vers la Map est en haut à gauche : le titre se range à côté) */
  .jeu-racine:has(.jeu-retour > *) { --retour: 56px; }
  .menu-fondu { transition: opacity .8s ease; }
  .menu-ecran { transition: opacity .45s ease; animation: menu-entre .32s ease-out both; }
  .menu-affiche { transition: opacity .55s ease; }
  .menu-pan { transform: scale(1); transition: transform 0s linear .6s; }
  .menu-pan-ici { transform: scale(1.07); transition: transform 9s cubic-bezier(.2,.6,.3,1) 0s; }
  .menu-approche { animation: menu-approche 9s cubic-bezier(.2,.6,.3,1) both; }
  .menu-arrive { animation: menu-arrive .7s cubic-bezier(.2,.8,.2,1) both; }
  .menu-nom { animation: menu-nom .42s cubic-bezier(.2,.8,.2,1) both; }
  .menu-panneau { animation: menu-monte .5s cubic-bezier(.2,.8,.2,1) both; }
  .menu-cartes { transition: opacity .3s ease, transform .3s ease; }
  .menu-descend { transition: transform .5s cubic-bezier(.3,.7,.2,1); }
  .menu-descendu { transform: translateY(calc(clamp(68px, 21.5vh, 150px) - clamp(40px, 11vh, 64px))); }
  @media (orientation: portrait) { .menu-descendu { transform: translateY(calc(clamp(92px, 15vh, 170px) + 28px)) } }
  .menu-trait { transition: transform .5s cubic-bezier(.3,.6,.3,1); }
  .menu-presse { transition: transform .16s ease, opacity .3s ease; }
  .menu-presse:active { transform: scale(.972); }
  .menu-carte { transition: transform .28s cubic-bezier(.2,.8,.2,1); }
  .menu-carte-ici { transform: translateY(-6px); }
  .menu-carte-ici::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 3px #fff; }
  @keyframes menu-entre { from { opacity: 0 } }
  @keyframes menu-approche { from { transform: scale(1) } to { transform: scale(1.06) } }
  @keyframes menu-arrive { from { opacity: 0; transform: translateX(-26px) } }
  @keyframes menu-nom { from { opacity: 0; transform: translateX(-22px) } }
  @keyframes menu-monte { from { opacity: 0; transform: translateY(18px) } }
  .menu-ombre { transition: opacity .28s ease; }
  .menu-carte-ici .menu-ombre { opacity: 0; }
  @media (hover: hover) { .menu-carte:not(.menu-carte-ici):hover { transform: translateY(-3px) } .menu-carte:hover .menu-ombre { opacity: .35 } }
  @media (prefers-reduced-motion: reduce) {
    .menu-ecran, .menu-approche, .menu-arrive, .menu-nom, .menu-panneau { animation: none }
    .menu-fondu, .menu-ecran, .menu-affiche, .menu-pan, .menu-pan-ici, .menu-cartes, .menu-descend, .menu-carte, .menu-ombre, .menu-presse, .menu-trait { transition: none }
    .menu-pan-ici, .menu-carte-ici, .menu-presse:active { transform: none }
  }
`;
