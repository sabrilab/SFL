"use client";

// La réalité augmentée de Bola 27 (14/12, Sabri : « j'ouvre la caméra et […] je le mets sur une table […] c'est les
// mêmes touches »). Le moteur est dans src/lib/jeu/rendu/ar.js ; ici, les boutons :
//   - « Sur la table », sous « Jouer » avant et après le match, si le navigateur sait ouvrir la caméra ;
//   - pendant la réalité augmentée, en haut à gauche : fermer, replacer, plus petit, plus grand ;
//   - avec WebXR (Android) ou dans l'app iPhone (ARKit), tant que la maquette n'est pas posée : une mire au centre, puis
//     « Poser ». Dans l'app iPhone, la réalité augmentée s'ouvre d'elle-même dès que le jeu est chargé.
// Les commandes du match (stick, boutons, manettes, clavier) ne changent pas. Noir et blanc, comme le reste du jeu.

import { useEffect, useState, type RefObject } from "react";

export type ModeAR = "natif" | "webxr" | "slam" | "camera";
export type EtatAR = { actif: boolean; mode: ModeAR | null; place: "cherche" | "vise" | "pose"; erreur: string | null };
export type MatchAR = {
  ar: {
    possible: () => Promise<ModeAR | null>;
    entrer: (racine: HTMLElement | null, mode: ModeAR) => Promise<void>;
    sortir: () => void;
    poser: () => void;
    replacer: () => void;
    zoom: (f: number) => void;
    abonner: (f: (e: EtatAR) => void) => () => void;
  };
};

const ETAT0: EtatAR = { actif: false, mode: null, place: "cherche", erreur: null };

/** ce que sait faire le navigateur, et l'état de la réalité augmentée */
export function useRealite(match: MatchAR | null) {
  const [mode, setMode] = useState<ModeAR | null>(null);
  const [etat, setEtat] = useState<EtatAR>(ETAT0);
  useEffect(() => {
    if (!match) return;
    let fini = false;
    match.ar.possible().then((m) => !fini && setMode(m));
    const stop = match.ar.abonner((e) => setEtat(e));
    // dans l'app iPhone, on est là pour ça : la caméra s'ouvre tout de suite
    match.ar.possible().then((m) => {
      if (!fini && m === "natif") void match.ar.entrer(null, "natif");
    });
    return () => {
      fini = true;
      stop();
    };
  }, [match]);
  return { mode, etat };
}

const trait = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/** le terrain posé sur une table, en perspective */
function IconeTable({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 34 34" className={className} aria-hidden>
      <path d="M5 21 17 15l12 6-12 6Z" {...trait} />
      <path d="M11 18l12 6M17 15v12" {...trait} strokeWidth={1.3} opacity={0.6} />
      <path d="M3 8V4h4M27 4h4v4M31 26v4h-4M7 30H3v-4" {...trait} />
    </svg>
  );
}

/** le bouton sous « Jouer » */
export function BoutonRealite({ match, mode, racine }: { match: MatchAR; mode: ModeAR; racine: RefObject<HTMLElement | null> }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        // dans le toucher même : iOS n'accorde le gyroscope que là
        void match.ar.entrer(racine.current, mode);
      }}
      className="flex h-11 w-full max-w-[320px] items-center justify-center gap-2 rounded-full border border-white/60 text-[15px] font-semibold text-white"
    >
      <IconeTable className="h-5 w-5" />
      Sur la table
    </button>
  );
}

function Rond({ onClick, children, titre }: { onClick: () => void; children: React.ReactNode; titre: string }) {
  return (
    <button
      aria-label={titre}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="pointer-events-auto flex h-[38px] w-[38px] items-center justify-center rounded-full border border-white/40 bg-black/45 text-white active:bg-white active:text-black"
    >
      <svg viewBox="0 0 34 34" className="h-[19px] w-[19px]" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

/** les boutons de la réalité augmentée, par-dessus le jeu */
export function BarreRealite({ match, etat }: { match: MatchAR; etat: EtatAR }) {
  if (!etat.actif) return null;
  const xr = etat.mode === "webxr" || etat.mode === "natif" || etat.mode === "slam";
  return (
    <>
      <div
        className="pointer-events-none absolute flex gap-2 portrait:flex-col"
        style={{ top: "calc(env(safe-area-inset-top) + 10px)", left: "calc(env(safe-area-inset-left) + 12px)" }}
      >
        <Rond titre="Fermer" onClick={() => match.ar.sortir()}>
          <path d="M10 10l14 14M24 10 10 24" {...trait} strokeWidth={2.6} />
        </Rond>
        <Rond titre="Replacer" onClick={() => match.ar.replacer()}>
          <circle cx="17" cy="17" r="8" {...trait} />
          <circle cx="17" cy="17" r="2.5" fill="currentColor" />
          <path d="M17 3v5M17 26v5M3 17h5M26 17h5" {...trait} />
        </Rond>
        <Rond titre="Plus petit" onClick={() => match.ar.zoom(1 / 1.25)}>
          <path d="M10 17h14" {...trait} strokeWidth={2.6} />
        </Rond>
        <Rond titre="Plus grand" onClick={() => match.ar.zoom(1.25)}>
          <path d="M10 17h14M17 10v14" {...trait} strokeWidth={2.6} />
        </Rond>
      </div>

      {/* WebXR : la mire, puis « Poser » dès qu'une table est trouvée */}
      {xr && etat.place !== "pose" && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-6">
          <span className={etat.place === "cherche" ? "ar-mire h-16 w-16 rounded-full border-2 border-white/80" : "h-3 w-3 rounded-full bg-white"} />
          {etat.place === "vise" && (
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                match.ar.poser();
              }}
              className="pointer-events-auto mt-[22vh] flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[16px] font-bold text-black"
            >
              <IconeTable className="h-5 w-5" />
              Poser
            </button>
          )}
        </div>
      )}
      <style>{`
        .ar-mire { animation: ar-mire 1.6s ease-in-out infinite; }
        @keyframes ar-mire { 0%, 100% { transform: scale(.8); opacity: .5 } 50% { transform: scale(1); opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { .ar-mire { animation: none } }
      `}</style>
    </>
  );
}
