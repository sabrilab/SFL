"use client";

// L'écran de la finale : ce que montre la J12 quand on l'ouvre. Le 27/12, il tenait
// tout l'onglet Actus (Bola, 25/12/2026) ; les matchs finis, « remets-moi l'interface
// qu'on avait avant […] mais quand on ouvre la J12, c'est ce truc-là qu'on a » (Bola,
// 27/12) : il vit dans la J12 du fil (course.tsx, à la place de son terrain) et en tête
// de son récap (/ligue/journee?j=12), ce jour-là et après :
//   · les trois matchs et leur score : on en touche un pour le voir ;
//   · son terrain, chaque joueur avec ses buts, ses passes D et les points gagnés, sur
//     le métal du match pour les vainqueurs (leurs buts et passes D y comptent ×3, ×2
//     ou ×1,5, sauf tant que la finale attend, finaleEnAttente) ;
//   · le Pépite d'Or d'après la J12 : les dix premiers et moi, puis tout d'une touche.
// Les chiffres : lib/sfl/direct-finale.ts, en direct tant que la journée ne compte pas,
// ceux de l'app ensuite.

import { useMemo, useState, useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "motion/react";
import { FORMAT_CARTE, MiniCarte } from "@/components/sfl/mini-carte";
import { Nom } from "@/components/sfl/nom";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { PastilleMaillot, PointMaillot } from "@/components/sfl/point-maillot";
import { useSaisonClose, useSeason } from "@/components/sfl/season-provider";
import { VoteDuJourMap } from "@/components/sfl/vote-du-jour";
import { VotePublicDuJour } from "@/components/sfl/vote-public";
import { useChronosDirect, type ChronosDirect } from "@/hooks/use-chronos-direct";
import { useFeuillesDirect } from "@/hooks/use-feuilles-direct";
import { useIsClient } from "@/hooks/use-is-client";
import { useMaintenant } from "@/hooks/use-missions";
import { etatDuChrono, formatChrono } from "@/lib/sfl/chrono-match";
import { chronoDuJour, directFinale, estLaFinale, type DirectFinale, type JoueurDirect, type MatchDirect, type PlaceDirecte } from "@/lib/sfl/direct-finale";
import { FINALE } from "@/lib/sfl/finale";
import { haptique } from "@/lib/sfl/haptique";
import { titresTombes, verdictDeJournee } from "@/lib/sfl/revelation";
import { cn } from "@/lib/utils";
import { TerrainDirect } from "./terrain-direct";

/** Les métaux mats des trois matchs, dans l'ordre de MATCHS_DE_LA_FINALE : bronze, argent, or. */
const METAUX = [
  { fond: "linear-gradient(160deg, #c98d62, #a9683d)", encre: "#fff" },
  { fond: "linear-gradient(160deg, #d3d7dc, #a9afb8)", encre: "#15171a" },
  { fond: "linear-gradient(160deg, #e6c36d, #c69a3a)", encre: "#2b1d02" },
] as const;

const fois = (coef: number) => `×${String(coef).replace(".", ",")}`;
const signe = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** Le classement replié : les premiers, puis moi. */
const REPLIE = 10;

/** La journée j est-elle celle de la finale, dans la saison en cours (une archive garde son terrain) ? */
export function useEstLaFinale(j: number): boolean {
  const { saison } = useSeason();
  const close = useSaisonClose();
  return !close && estLaFinale(saison, j);
}

/** L'écran de la finale ; `sinon` tant que ses équipes ne sont pas en ligne. `dansLeFil` : les votes et l'accès au récap sont ceux du fil. */
export function EcranFinale({ sinon = null, dansLeFil }: { sinon?: React.ReactNode; dansLeFil?: { ouvrirRecap?: () => void } }) {
  const isClient = useIsClient();
  return isClient ? <Direct sinon={sinon} dansLeFil={dansLeFil} /> : sinon;
}

function Direct({ sinon, dansLeFil }: { sinon: React.ReactNode; dansLeFil?: { ouvrirRecap?: () => void } }) {
  const { saison, saisonLue, players, revelation } = useSeason();
  const { feuilleDe } = useFeuillesDirect(FINALE.j);
  const chronos = useChronosDirect(FINALE.j);
  const maintenant = useMaintenant();
  const revele = revelation.comptees.has(FINALE.j);
  const { chronoDe, maintenant: heureDuChrono } = chronos;
  const d = useMemo(
    () =>
      directFinale({
        saisonLue,
        vue: saison,
        players,
        revele,
        feuilleDe,
        phaseDe: (e) => etatDuChrono(chronoDuJour(chronoDe(e)), Math.max(heureDuChrono(), maintenant.getTime())).phase,
        maintenant,
      }),
    [saisonLue, saison, players, revele, feuilleDe, chronoDe, heureDuChrono, maintenant],
  );
  // Les équipes pas encore en ligne, ou la journée suspendue : la journée comme les autres.
  return d ? <Ecran d={d} chronos={chronos} dansLeFil={dansLeFil} /> : sinon;
}

function Ecran({ d, chronos, dansLeFil }: { d: DirectFinale; chronos: ChronosDirect; dansLeFil?: { ouvrirRecap?: () => void } }) {
  const { me } = useMyPlayer();
  const { saisonLue } = useSeason();
  const maintenant = useMaintenant();
  // Un match choisi à la main tient tant que le direct n'a pas changé de match, et tant qu'il existe.
  const [choix, setChoix] = useState<{ rang: number; courant: number } | null>(null);
  const choisi = choix && choix.courant === d.courant ? d.matchs.findIndex((m) => m.rang === choix.rang) : -1;
  const i = choisi < 0 ? d.courant : choisi;
  const match = d.matchs[i];
  const fini = d.matchs.every((m) => m.phase === "fini");
  const [tout, setTout] = useState(false);
  const lignes = tout ? d.classement : d.classement.filter((p, n) => n < REPLIE || p.joueur.name === me);
  const auMatch = new Map(match.joueurs.flatMap((camp, c) => camp.map((x) => [x.nom, { ...x, camp: c as 0 | 1 }] as const)));
  return (
    <div className="flex flex-col gap-5 md:grid md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] md:items-start md:gap-[var(--fib-34)]">
      <div className="flex flex-col gap-3 md:sticky md:top-[var(--fib-21)]">
        <LesMatchs d={d} i={i} choisir={(n) => setChoix({ rang: d.matchs[n].rang, courant: d.courant })} />
        <Tableau match={match} chronos={chronos} />
        <div className="px-3 md:px-0">
          <TerrainDirect
            match={match}
            points={(x, camp) => match.phase !== "avant" && <Points n={x.points} metal={mene(match, camp) ? METAUX[match.rang] : undefined} className="absolute -top-2 -right-3 z-[1]" />}
          />
        </div>
      </div>
      <section aria-label="Classement" className="flex flex-col gap-3 px-4 md:px-0">
        <div className="flex items-center justify-between gap-3 px-1">
          <h2 className="text-titre-m font-bold tracking-tight">Classement</h2>
          {fini && match.coef !== null && !titresTombes(saisonLue, FINALE.j, maintenant) && <span className="mono-label text-encre-3">Titres {verdictDeJournee(saisonLue, FINALE.j, maintenant)}</span>}
        </div>
        {!dansLeFil && (
          <>
            <VoteDuJourMap me={me} />
            <VotePublicDuJour />
          </>
        )}
        <ol className="flex flex-col gap-1.5">
          {lignes.map((p) => (
            <Ligne key={p.joueur.name} p={p} moi={p.joueur.name === me} jeu={match.phase === "avant" ? undefined : auMatch.get(p.joueur.name)} metal={METAUX[match.rang]} mene={mene(match, auMatch.get(p.joueur.name)?.camp)} />
          ))}
        </ol>
        <div className="flex gap-2">
          {d.classement.length > REPLIE && (
            <button type="button" aria-expanded={tout} onClick={() => setTout((v) => !v)} className="bouton-secondaire flex-1 rounded-full px-4 py-2.5 text-ligne font-semibold">
              {tout ? "Replier" : "Tout le classement"}
            </button>
          )}
          {dansLeFil?.ouvrirRecap && (
            <button type="button" onClick={dansLeFil.ouvrirRecap} className="bouton-secondaire flex-1 rounded-full px-4 py-2.5 text-ligne font-semibold">
              Le récap
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

const mene = (m: MatchDirect, camp: 0 | 1 | undefined) => camp !== undefined && m.devant === camp;

/** Les trois matchs, dans l'ordre où ils se jouent : le point rouge sur celui qui se joue. */
function LesMatchs({ d, i, choisir }: { d: DirectFinale; i: number; choisir: (i: number) => void }) {
  return (
    <div role="tablist" aria-label="Matchs" className="glass mx-4 grid grid-cols-3 gap-1 rounded-[22px] p-1 md:mx-0">
      {d.matchs.map((m, n) => (
        <button
          key={m.rang}
          type="button"
          role="tab"
          aria-selected={n === i}
          onClick={() => {
            haptique.choix();
            choisir(n);
          }}
          className={cn("flex min-w-0 flex-col items-center gap-1 rounded-[18px] px-1 py-2", n === i ? "bouton-principal" : "bouton-discret text-muted-foreground")}
        >
          <span className="flex max-w-full items-center gap-1.5 text-petit leading-none font-semibold">
            <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: METAUX[m.rang].fond }} />
            <span className="truncate">{m.nom.replace(/^L[ea] /, "").replace(/^./, (c) => c.toUpperCase())}</span>
          </span>
          <span className="flex items-center gap-1.5 text-lecture leading-none font-bold tabular-nums">
            {m.phase === "en-cours" && <PointRouge />}
            {m.phase === "avant" ? m.heure : `${m.score[0]} – ${m.score[1]}`}
          </span>
        </button>
      ))}
    </div>
  );
}

function PointRouge() {
  return (
    <span className="relative flex size-2 shrink-0">
      <span className="absolute inset-0 animate-ping rounded-full bg-red-500 opacity-70 motion-reduce:animate-none" />
      <span className="relative size-2 rounded-full bg-red-500" />
    </span>
  );
}

/** Une seconde qui passe, tant qu'un chrono tourne. */
function abonnerSeconde(prevenir: () => void) {
  const id = window.setInterval(prevenir, 500);
  return () => window.clearInterval(id);
}

/** Le chrono de la tablette ; la mi-temps, la fin ; sinon l'heure du match. */
function Chrono({ match, chronos }: { match: MatchDirect; chronos: ChronosDirect }) {
  const seconde = useSyncExternalStore(abonnerSeconde, () => Math.floor(chronos.maintenant() / 1000), () => 0);
  const c = etatDuChrono(chronoDuJour(chronos.chronoDe(match.equipes)), seconde * 1000);
  if (match.phase === "fini") return <>Terminé</>;
  if (match.phase === "avant") return <>{match.heure}</>;
  if (c.phase === "avant") return <>En direct</>;
  if (c.phase === "pause") return <>Mi-temps</>;
  return <span className="tabular-nums">{formatChrono(c.affiche)}</span>;
}

function Tableau({ match, chronos }: { match: MatchDirect; chronos: ChronosDirect }) {
  const metal = METAUX[match.rang];
  return (
    <div className="flex flex-col items-center gap-2 px-4 md:px-0">
      <div className="flex items-center gap-2 text-ligne font-semibold text-encre-2">
        {match.phase === "en-cours" && <PointRouge />}
        <Chrono match={match} chronos={chronos} />
        {match.coef !== null && (
          <span className="rounded-full px-2 py-0.5 text-corps leading-[1.3] font-extrabold" style={{ background: metal.fond, color: metal.encre }}>
            {fois(match.coef)}
          </span>
        )}
      </div>
      <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-4">
        <PastilleMaillot camp="Noirs" className="justify-self-end text-corps" />
        <span className="font-display flex items-center gap-2 text-[56px] leading-none tabular-nums" aria-label={`Noirs ${match.score[0]}, Blancs ${match.score[1]}`}>
          <Chiffre n={match.score[0]} />
          <span aria-hidden className="text-titre-l text-encre-4">–</span>
          <Chiffre n={match.score[1]} />
        </span>
        <PastilleMaillot camp="Blancs" className="justify-self-start text-corps" />
      </div>
    </div>
  );
}

/** Un chiffre qui vient de changer se pose d'un petit bond. */
function Chiffre({ n }: { n: number }) {
  const calme = useReducedMotion();
  return (
    <motion.span key={n} initial={calme ? false : { scale: 1.35 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 22 }}>
      {n}
    </motion.span>
  );
}

/** Ce qu'un joueur gagne en ce moment : « +14 », sur le métal du match quand son équipe mène. */
function Points({ n, metal, className }: { n: number; metal?: { fond: string; encre: string }; className?: string }) {
  const calme = useReducedMotion();
  return (
    <motion.span
      key={n}
      initial={calme ? false : { scale: 1.3 }}
      animate={{ scale: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 22 }}
      className={cn("rounded-full px-[7px] py-[3px] text-corps leading-none font-extrabold tabular-nums shadow-[0_1px_4px_rgba(0,0,0,0.25)]", !metal && "bg-foreground text-background", className)}
      style={metal && { background: metal.fond, color: metal.encre }}
    >
      {signe(n)}
    </motion.span>
  );
}

function Ligne({
  p,
  moi,
  jeu,
  metal,
  mene: devant,
}: {
  p: PlaceDirecte;
  moi: boolean;
  /** Ses chiffres dans le match montré ; absent : il n'y joue pas. */
  jeu?: JoueurDirect & { camp: 0 | 1 };
  metal: { fond: string; encre: string };
  mene: boolean;
}) {
  const calme = useReducedMotion();
  const places = p.avant - p.rang;
  return (
    <motion.li
      layout={calme ? false : "position"}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className={cn("flex items-center gap-3 rounded-[18px] px-3 py-2", jeu ? "glass" : "glass-soft", moi && "bg-primary/10")}
    >
      <span className="flex w-8 shrink-0 flex-col items-center gap-1">
        <span className="font-display text-titre-m leading-none tabular-nums">{p.rang}</span>
        {places !== 0 && (
          <span className={cn("text-petit leading-none font-bold tabular-nums", places > 0 ? "text-foreground" : "text-encre-4")} aria-label={places > 0 ? `${places} places gagnées` : `${-places} places perdues`}>
            {places > 0 ? "▲" : "▼"}
            {Math.abs(places)}
          </span>
        )}
      </span>
      <MiniCarte player={p.joueur} size={FORMAT_CARTE.petite} detail={`Pépite d'Or · ${p.total} pts`} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-lecture leading-tight font-semibold">
          <Nom n={p.joueur.name} />
        </span>
        {jeu && (
          <span className="flex items-center gap-1.5 text-corps leading-none text-encre-2 tabular-nums">
            <PointMaillot camp={jeu.camp ? "Blancs" : "Noirs"} />
            {jeu.buts} B · {jeu.passes} P
          </span>
        )}
      </span>
      {p.gagnes !== 0 && <Points n={p.gagnes} metal={devant ? metal : undefined} className={jeu ? "" : "bg-transparent text-encre-3 shadow-none"} />}
      <span className="font-display w-11 shrink-0 text-right text-titre-g leading-none tabular-nums" aria-label={`${p.total} points`}>
        {p.total}
      </span>
    </motion.li>
  );
}
