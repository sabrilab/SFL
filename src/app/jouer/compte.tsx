"use client";

// Le compte Bola dans le mode histoire (22/12/2026, Bola : « Oui, avec le compte Bola »). La pastille « Compte Bola », la
// feuille des vrais matchs, et ce qui s'affiche quand un vrai match arrive : la carte, le résultat, ce qu'il rapporte.
//
//   relié     la carte du jeu part de la vraie : son nom, sa photo, son poste, ses six stats, sa note (progression.js) ;
//   ensuite   la carte est relue à l'ouverture et quand on revient sur le jeu : le dimanche soir, le match du jour est là ;
//   sans app  pas de réponse, pas de bouton ; une panne laisse la dernière carte lue.
//
// Les échanges avec l'app sont dans lib/jeu/aventure/compte.js.

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { CLASSE_SCORE } from "@/lib/jeu/police.js";
import { avancee, noteDe, relier } from "@/lib/jeu/aventure/progression.js";
import * as lien from "@/lib/jeu/aventure/compte.js";
import { CarteJoueur, type FicheJoueur } from "./diffusion";
import { Feuille, Icone, Pieces, ficheDe } from "./histoire-commun";
import type { Progression } from "./histoire";

export type VraiMatch = { cle: string; date: string; buts: number; passes: number; resultat: "V" | "N" | "D" | null; mvp: boolean; titre: boolean; points: Record<string, number> };
/** Sa vraie carte, telle que l'app la donne (et ses derniers matchs, le plus récent d'abord). */
export type CarteBola = { nom: string; repere: string; poste: string; numero: number | null; photo: string | null; sfl: boolean; stats: FicheJoueur["stats"]; note: number; matchs: VraiMatch[] };
export type Arrivee = { avant: Progression; apres: Progression; neufs: VraiMatch[]; xp: number; pieces: number };
type Etat = "ferme" | "ouvert" | "lecture" | "panne" | "relie";
export type Compte = { etat: Etat; toucher: () => void; arrivee: Arrivee | null; vue: () => void; sortir: () => void };

/** Une carte lue il y a moins longtemps est à jour. */
const FRAICHE = 5 * 60_000;

/** Le lien avec le compte. partie : la partie en cours ; garder : range la nouvelle, et la donne à la ville. */
export function useCompte(partie: RefObject<Progression>, garder: (p: Progression) => void): Compte {
  const [etat, setEtat] = useState<Etat>("ferme");
  const [arrivee, setArrivee] = useState<Arrivee | null>(null);
  const code = useRef<string | null>(null), occupe = useRef(false), garderRef = useRef(garder), etatRef = useRef(etat);
  useEffect(() => { garderRef.current = garder; etatRef.current = etat; });

  /** Le code du retour s'il y en a un, sinon la carte à jour. */
  const lire = useCallback(async () => {
    if (occupe.current) return;
    occupe.current = true;
    const retour = code.current, r = (await (retour ? lien.echanger(retour) : lien.relire())) as { etat: "ok" | "refus" | "panne"; compte: CarteBola | null };
    occupe.current = false;
    if (r.compte) {
      const avant = partie.current, x = relier(avant as never, r.compte as never) as unknown as { p: Progression; premiere: boolean } & Omit<Arrivee, "avant" | "apres">;
      code.current = null;
      garderRef.current(x.p);
      if (x.premiere || x.neufs.length) setArrivee({ avant, apres: x.p, neufs: x.neufs, xp: x.xp, pieces: x.pieces });
      setEtat("relie");
    } else if (r.etat === "refus") {
      // un code trop vieux : il vient de revenir de l'app, on le lui dit ; un jeton qui ne vaut plus rien : à relier de nouveau
      code.current = null;
      setEtat(retour ? "panne" : "ouvert");
    } else setEtat(retour ? "panne" : "relie");
  }, [partie]);

  useEffect(() => {
    let fini = false;
    /** Relié sur cet appareil : la carte est-elle à relire ? */
    const vieille = () => { const r = lien.relie(); return !!r && (etatRef.current !== "relie" || Date.now() - r.lu > FRAICHE); };
    (async () => {
      code.current ??= lien.codeDuRetour();
      if (code.current) { setEtat("lecture"); return lire(); }
      if (lien.relie()) { etatRef.current = "relie"; setEtat("relie"); return vieille() ? lire() : undefined; }
      if ((await lien.ouvert()) && !fini) setEtat("ouvert");
    })();
    // de retour sur le jeu : le soir après le match, ou relié entre-temps (un autre onglet, le bouton « précédent »)
    const revoir = () => { if (!document.hidden && !code.current && vieille()) void lire(); };
    document.addEventListener("visibilitychange", revoir); window.addEventListener("pageshow", revoir);
    return () => { fini = true; document.removeEventListener("visibilitychange", revoir); window.removeEventListener("pageshow", revoir); };
  }, [lire]);

  return {
    etat,
    toucher: () => { if (code.current) { setEtat("lecture"); void lire(); } else if (!lien.partirRelier()) setEtat("panne"); },
    arrivee,
    vue: () => setArrivee(null),
    sortir: () => { lien.oublier(); setEtat("ouvert"); },
  };
}

const Rond = ({ photo, nom }: { photo: string | null; nom: string }) => (
  <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-black/10 text-[14px] font-bold">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {photo ? <img src={photo} alt="" className="h-full w-full object-cover object-top" /> : nom.slice(0, 1)}
  </span>
);

/** En haut de « Tu tombes où ? » : « Compte Bola », ou ta tête, ton nom et ta note. */
export function PastilleCompte({ compte, prog, onOuvrir }: { compte: Compte; prog: Progression; onOuvrir: () => void }) {
  const c = prog.carte;
  if (compte.etat === "ferme") return null;
  if (compte.etat === "relie" && c) return (
    <button onClick={onOuvrir} aria-label={`Compte Bola, ${c.nom}`} className="flex h-10 min-w-0 items-center gap-2 rounded-full bg-white pl-1 pr-3.5 portrait:order-last portrait:h-12 portrait:w-full portrait:pl-2 portrait:pr-5">
      <Rond photo={c.photo} nom={c.nom} />
      <span className="min-w-0 flex-1 truncate text-left text-[15px] font-bold">{c.nom}</span>
      <span className={cn("text-[19px] leading-none", CLASSE_SCORE)}>{noteDe(prog)}</span>
    </button>
  );
  return <BoutonCompte compte={compte} className="h-10 bg-black px-4 text-white portrait:order-last portrait:h-12 portrait:w-full" />;
}

/** « Compte Bola », qui mène à l'app ; pendant la lecture, il attend. */
export function BoutonCompte({ compte, className }: { compte: Compte; className?: string }) {
  const lit = compte.etat === "lecture";
  return (
    <button onClick={compte.toucher} disabled={lit} className={cn("flex shrink-0 items-center justify-center gap-2 rounded-full text-[15px] font-bold", className)}>
      <span className={cn("h-5 w-5", lit && "his-attend")}><Icone nom="bola" /></span>
      {compte.etat === "panne" ? "Réessayer" : "Compte Bola"}
    </button>
  );
}

const s = (n: number, mot: string, pluriel = `${mot}s`) => (n ? `${n} ${n > 1 ? pluriel : mot}` : null);
const faits = (m: VraiMatch) => [s(m.buts, "but"), s(m.passes, "passe")].filter(Boolean) as string[];
const monte = (m: VraiMatch) => Object.values(m.points).reduce((a, b) => a + b, 0);

/** Un vrai match : le résultat, la date, ce qu'il y a fait, et ce que sa carte a pris dans l'app. */
function LigneMatch({ m }: { m: VraiMatch }) {
  const plus = monte(m);
  return (
    <li className="flex h-11 items-center gap-2 rounded-2xl bg-white pl-2 pr-3 text-[14px] landscape:gap-2.5">
      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[15px] leading-none", CLASSE_SCORE, m.resultat === "V" ? "bg-black text-white" : m.resultat === "N" ? "bg-black/10" : "text-black/50 shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.2)]")}>{m.resultat ?? "–"}</span>
      <span className="w-[52px] shrink-0 whitespace-nowrap text-[13px] font-semibold text-black/50">{m.date}</span>
      <span className="min-w-0 flex-1 truncate font-bold">{faits(m).join(" · ")}</span>
      {(m.mvp || m.titre) && <span className="shrink-0 rounded-full bg-[#FFD24A] px-2 py-1 text-[12px] font-bold leading-none">{m.mvp ? "MVP" : "Titre"}</span>}
      {plus > 0 && <span className={cn("flex shrink-0 items-center gap-1 text-[19px] leading-none", CLASSE_SCORE)}><span className="h-[18px] w-[18px] text-black/40 portrait:hidden"><Icone nom="carte" /></span>+{plus}</span>}
    </li>
  );
}

const largeurCarte = (bas: number, haut: number) => (typeof window !== "undefined" && window.innerHeight < 460 ? bas : haut);
const JouerEnVrai = ({ className }: { className?: string }) => <a href="https://getbola.app/map" target="_blank" rel="noreferrer" className={cn("flex h-12 w-full items-center justify-center rounded-full bg-[#1f8f54] text-[16px] font-bold text-white", className)}>Trouver un match</a>;
const Note = ({ mot, n }: { mot: string; n: number }) => <div><div className="text-[13px] font-semibold text-black/50">{mot}</div><div className={cn("mt-1 text-[38px] leading-none", CLASSE_SCORE)}>{n}</div></div>;

/** Ta vraie carte et tes vrais matchs. */
export function FeuilleCompte({ prog, photo, onSortir, onFermer }: { prog: Progression; photo: string | null; onSortir: () => void; onFermer: () => void }) {
  const c = prog.carte;
  if (!c) return null;
  return (
    <Feuille large onFermer={onFermer}>
      <div className="flex gap-6 portrait:flex-col portrait:items-center landscape:items-start">
        <div className="shrink-0 landscape:sticky landscape:top-0"><CarteJoueur P={ficheDe(prog, c.nom)} photo={photo} largeur={largeurCarte(170, 210)} /></div>
        <div className="w-full min-w-0 flex-1">
          <div className="flex gap-8"><Note mot="En vrai" n={c.note} /><Note mot="Dans le jeu" n={noteDe(prog)} /></div>
          {c.matchs.length ? <ul className="mt-4 flex flex-col gap-1.5">{c.matchs.map((m) => <LigneMatch key={m.cle} m={m} />)}</ul> : <JouerEnVrai className="mt-5" />}
          <button onClick={onSortir} className="mt-2 h-10 w-full text-[13px] font-semibold text-black/50">Se déconnecter</button>
        </div>
      </div>
    </Feuille>
  );
}

const Puce = ({ children, ton }: { children: ReactNode; ton?: "noir" | "or" }) => <span className={cn("rounded-full px-3 py-1.5 leading-none", ton === "noir" ? "bg-black text-white" : ton === "or" ? "bg-[#FFD24A]" : "bg-white")}>{children}</span>;
const MOTS = { V: "Victoire", N: "Match nul", D: "Défaite" };

/** Un vrai match vient d'arriver (ou la carte, la première fois) : ce qu'il a fait, ce que ça rapporte, la note qui monte. */
export function ArriveeMatch({ x, photo, onSuite }: { x: Arrivee; photo: string | null; onSuite: () => void }) {
  const c = x.apres.carte!, n = x.neufs.length, m = n === 1 ? x.neufs[0] : null, avant = noteDe(x.avant), apres = noteDe(x.apres);
  return (
    <Feuille large>
      <div className="flex items-center gap-6 portrait:flex-col">
        <CarteJoueur P={ficheDe(x.apres, c.nom)} photo={photo} largeur={largeurCarte(170, 210)} />
        <div className="w-full min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-black/50">{m ? `Ton vrai match · ${m.date}` : n ? "Tes vrais matchs" : "Ta vraie carte"}</div>
          <div className={cn("mt-1 truncate text-[44px] leading-[0.98]", CLASSE_SCORE)}>{m ? (m.resultat ? MOTS[m.resultat] : "Joué") : n ? `${n} matchs` : c.nom}</div>
          {n > 1 && <ul className="mt-3 flex flex-col gap-1.5">{x.neufs.slice(0, 4).map((q) => <LigneMatch key={q.cle} m={q} />)}</ul>}
          <div className="mt-3 flex flex-wrap gap-2 text-[15px] font-bold">
            {m && faits(m).map((f) => <Puce key={f}>{f}</Puce>)}
            {m?.mvp && <Puce ton="or">MVP</Puce>}
            {x.xp > 0 && <Puce ton="noir">+{x.xp} XP</Puce>}
            {x.pieces > 0 && <Puce><Pieces n={`+${x.pieces}`} /></Puce>}
            {apres > avant && <Puce ton="or">Note {avant} → {apres}</Puce>}
          </div>
          {n > 0 && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/10"><span className="his-barre block h-full rounded-full bg-black" style={{ width: `${avancee(x.apres as never) * 100}%` }} /></div>}
          {!n && <JouerEnVrai className="mt-5" />}
          <button onClick={onSuite} className={cn("h-12 w-full rounded-full text-[16px] font-bold", n ? "mt-5 bg-black text-white" : "mt-1.5 text-black/55")}>Continuer</button>
        </div>
      </div>
    </Feuille>
  );
}
