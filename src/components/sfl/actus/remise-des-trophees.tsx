"use client";

// Les résultats finaux de la saison, tout en haut des Actus dès que la dernière
// journée est dévoilée (Bola, 28/12/2026 : « dans l'onglet Actu, tout en haut, tu
// mets le classement […] on va annoncer les podiums, comme dans la cérémonie […]
// on mettra le trophée et à côté celui qui l'a gagné, avec ses statistiques ») :
//   · le Pépite d'Or : son trophée, le premier et ses chiffres, puis le classement ;
//   · les cinq autres trophées, un par page qu'on fait glisser : le vainqueur, puis
//     le 2e et le 3e avec leur trophée d'argent et de bronze.
// Rien ne s'affiche tant que la finale attend (finaleEnAttente, saisie/engine.ts) :
// aucun nom ni aucun chiffre ici, tout se lit dans la saison (podiums-finaux.ts).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Play } from "lucide-react";
import { Objet3D } from "@/components/sfl/badge-3d";
import { EMBLEMES, EMBLEMES_SAISON } from "@/components/sfl/emblemes";
import { Buste } from "@/components/sfl/matchs/affiches";
import { FORMAT_CARTE, MiniCarte } from "@/components/sfl/mini-carte";
import { Nom } from "@/components/sfl/nom";
import { useSeason } from "@/components/sfl/season-provider";
import { useIdentites } from "@/hooks/use-identites";
import { COTE_GRAND } from "@/lib/sfl/badges-3d/images";
import { pepite, type MetricRankedPlayer, type Player } from "@/lib/sfl/engine";
import { haptique } from "@/lib/sfl/haptique";
import type { Camp } from "@/lib/sfl/maillots";
import { chiffresDe, classementFinal, PEPITE_D_OR, podiumDe, PRIX, type Prix, type PrixId } from "@/lib/sfl/podiums-finaux";
import { FINALE_PEPITE, finaleEnAttente } from "@/lib/sfl/saisie/engine";
import { numeroSaison } from "@/lib/sfl/saisie/types";
import { cn } from "@/lib/utils";
import { CeremonieFinale } from "./ceremonie-finale";
import "./remise-des-trophees.css";

/** Le classement replié : les premiers, puis moi. */
const REPLIE = 10;

const embleme = (id: PrixId) => (id === "impact" ? EMBLEMES.impact : EMBLEMES_SAISON[id]);
const accorde = ([un, des]: [string, string], n: number) => (n > 1 ? des : un);

/** Les résultats finaux sont-ils à la une : la finale jouée, comptée et dévoilée, tant que sa saison est en cours. */
export function useResultatsFinaux(): boolean {
  const { saison, revelation } = useSeason();
  const numero = numeroSaison(saison);
  return numero === FINALE_PEPITE.saison && revelation.comptees.has(FINALE_PEPITE.j) && !finaleEnAttente(numero, FINALE_PEPITE.j);
}

export function RemiseDesTrophees({ moi, voirClassement }: { moi: string | null; voirClassement: () => void }) {
  const { players } = useSeason();
  const rangs = useMemo(() => classementFinal(players), [players]);
  const podiums = useMemo(() => PRIX.map((prix) => ({ prix, podium: podiumDe(players, prix) })).filter((x) => x.podium.length > 0), [players]);
  const [ceremonie, setCeremonie] = useState(false);
  const fermer = useCallback(() => setCeremonie(false), []);
  if (!rangs.length) return null;
  return (
    <section aria-label="Résultats finaux" className="flex flex-col gap-[var(--fib-34)] md:grid md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] md:items-start">
      <Classement rangs={rangs} moi={moi} voirClassement={voirClassement} revoir={() => setCeremonie(true)} />
      <Trophees podiums={podiums} />
      {ceremonie && <CeremonieFinale etapes={[...podiums, { prix: PEPITE_D_OR, podium: rangs.slice(0, 3).map((p) => ({ joueur: p, valeur: p.value })) }]} moi={moi} fermer={fermer} />}
    </section>
  );
}

/* ------------------------------- La scène ------------------------------- */

/** Vrai dès que l'élément est passé à l'écran : son entrée ne se joue qu'une fois. */
function useVu<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [vu, setVu] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || vu) return;
    const o = new IntersectionObserver(([e]) => e.isIntersecting && setVu(true), { threshold: 0.35 });
    o.observe(el);
    return () => o.disconnect();
  }, [vu]);
  return { ref, vu };
}

/** Le trophée d'or debout sur le papier, le vainqueur à côté, sur l'or : la coupe penchée du logo entre les deux. */
export function Scene({
  prix,
  nom,
  cote,
  grande,
  plein,
  seul,
  camp = cote === "droite" ? "Noirs" : "Blancs",
}: {
  prix: Prix;
  nom: string;
  cote: "gauche" | "droite";
  grande?: boolean;
  /** Dans la cérémonie : la scène descend du haut de l'écran. */
  plein?: boolean;
  /** Le trophée seul au milieu, avant de révéler son vainqueur. */
  seul?: boolean;
  /** Le maillot du vainqueur : il change d'un trophée au suivant. */
  camp?: Camp;
}) {
  const { ref, vu } = useVu<HTMLDivElement>();
  const droite = cote === "droite";
  const t = seul ? 150 : plein ? 104 : grande ? 112 : 94;
  const x = seul ? 50 : grande || plein ? 25 : 23;
  return (
    <div ref={ref} data-cote={cote} className={cn("rt-scene", grande && "rt-scene--grande", plein && "rt-scene--plein", seul && "rt-scene--seul", vu && "rt-vue")}>
      {!seul && (
        <>
          <span aria-hidden className="rt-or" />
          <span aria-hidden className="rt-vainqueur absolute inset-0">
            <Buste nom={nom} camp={camp} grand place={{ x: droite ? 69 : 31, y: plein ? 50 : grande ? 38 : 36, f: plein || grande ? 27 : 26 }} />
          </span>
        </>
      )}
      <span className="rt-trophee" style={{ ["--t" as string]: t, ["--x" as string]: droite ? x : 100 - x }}>
        <Objet3D objet={prix.objet} matiere="or" taille={360} embleme={embleme(prix.id)} cote={COTE_GRAND} />
      </span>
      <h3 className="rt-titre">
        {prix.titre.split(" ").map((mot, i) => (
          <span key={i} className="block">
            {mot}
          </span>
        ))}
      </h3>
    </div>
  );
}

/** Le vainqueur : son nom, son chiffre, et ce qu'il a fait de la saison. */
export function Vainqueur({ prix, joueur, valeur }: { prix: Prix; joueur: Player; valeur: number }) {
  const { saison } = useSeason();
  const { nom } = useIdentites();
  const n = nom(joueur.name);
  const chiffres = chiffresDe(saison, prix, joueur);
  return (
    <div className="flex flex-col gap-4 px-[18px] pt-4">
      <div className="flex items-end justify-between gap-3">
        <span className="titre-lettrage min-w-0 pb-0.5 leading-[0.92] break-words [word-spacing:0.12em]" style={{ fontSize: n.length > 8 ? 30 : 42 }}>
          {n}
        </span>
        <span className="flex shrink-0 items-baseline gap-1.5">
          <span className="font-display text-[56px] leading-[0.86] tabular-nums">{valeur}</span>
          <span className="text-corps font-semibold text-encre-2">{accorde(prix.unite, valeur)}</span>
        </span>
      </div>
      <dl className="flex justify-between gap-2 border-t border-contraste/10 pt-3">
        {chiffres.map((c) => (
          <div key={c.mot} className="flex flex-col-reverse gap-1">
            <dt className="mono-label text-encre-3">{c.mot}</dt>
            <dd className="text-titre leading-none [word-spacing:0.15em] font-extrabold tracking-tight tabular-nums">{c.n}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Le 2e et le 3e : leur trophée, leur carte, leur chiffre. */
export function Marche({ prix, rang, joueur, valeur, moi }: { prix: Prix; rang: 2 | 3; joueur: Player; valeur: number; moi?: boolean }) {
  return (
    <li className={cn("flex items-center gap-3 rounded-[18px] py-1.5 pr-3", moi && "bg-primary/10")}>
      <span className="relative block h-[58px] w-[46px] shrink-0">
        <span className="rt-petit -top-[13px]" style={{ width: 84 }}>
          <Objet3D objet={prix.objet} matiere={rang === 2 ? "argent" : "bronze"} taille={84} embleme={embleme(prix.id)} />
        </span>
      </span>
      <MiniCarte player={joueur} size={FORMAT_CARTE.petite} detail={`${rang}e, ${prix.titre} · ${valeur} ${accorde(prix.unite, valeur)}`} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-lecture leading-tight font-semibold">
          <Nom n={joueur.name} />
        </span>
        <span className="text-corps leading-none text-encre-3 tabular-nums">
          {/* À égalité, les points Pépite départagent (podiums-finaux.ts) : on les lit ici. */}
          {prix.id === "pepite" ? `${joueur.matchs} ${accorde(["match", "matchs"], joueur.matchs)}` : `${pepite(joueur)} pts`}
        </span>
      </span>
      <span className="font-display shrink-0 text-right text-[30px] leading-none tabular-nums">{valeur}</span>
    </li>
  );
}

const CARTE = "glass overflow-hidden rounded-[26px]";

/* ------------------------------ Le Pépite d'Or ------------------------------ */

function Classement({ rangs, moi, voirClassement, revoir }: { rangs: MetricRankedPlayer[]; moi: string | null; voirClassement: () => void; revoir: () => void }) {
  const [premier, ...suite] = rangs;
  const podium = suite.slice(0, 2);
  const reste = suite.slice(2).filter((p, i) => i < REPLIE - 3 || p.name === moi);
  return (
    <div className="flex flex-col gap-3 px-5 md:px-0">
      <div className="flex items-center justify-between gap-3">
        <h2 className="titre-lettrage text-[26px] leading-none">Résultats finaux</h2>
        <button type="button" onClick={revoir} className="bouton-secondaire flex items-center gap-1.5 rounded-full py-2 pr-3.5 pl-3 text-corps font-semibold">
          <Play aria-hidden className="size-3 fill-current" />
          La cérémonie
        </button>
      </div>
      <article className={CARTE}>
        <Scene prix={PEPITE_D_OR} nom={premier.name} cote="droite" grande />
        <Vainqueur prix={PEPITE_D_OR} joueur={premier} valeur={premier.value} />
        <ol className="flex flex-col gap-0.5 px-2 pt-3">
          {podium.map((p, i) => (
            <Marche key={p.name} prix={PEPITE_D_OR} rang={i === 0 ? 2 : 3} joueur={p} valeur={p.value} moi={p.name === moi} />
          ))}
          {reste.map((p) => (
            <li key={p.name} className={cn("flex items-center gap-3 rounded-[18px] py-1.5 pr-3", p.name === moi && "bg-primary/10")}>
              <span className="font-display w-[46px] shrink-0 text-center text-titre-m leading-none tabular-nums">{p.rank}</span>
              <MiniCarte player={p} size={FORMAT_CARTE.petite} detail={`Pépite d'Or · ${p.value} pts`} />
              <span className="min-w-0 flex-1 truncate text-lecture font-semibold">
                <Nom n={p.name} />
              </span>
              <span className="font-display shrink-0 text-right text-titre-g leading-none tabular-nums">{p.value}</span>
            </li>
          ))}
        </ol>
        <div className="p-[18px] pt-3">
          <button type="button" onClick={voirClassement} className="w-full rounded-full bg-foreground py-3.5 text-center text-lecture font-bold text-background active:scale-[0.99]">
            Tout le classement
          </button>
        </div>
      </article>
    </div>
  );
}

/* --------------------------- Les cinq autres trophées --------------------------- */

function Trophees({ podiums }: { podiums: { prix: Prix; podium: { joueur: Player; valeur: number }[] }[] }) {
  const piste = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const suivre = () => {
    const el = piste.current;
    if (!el?.firstElementChild) return;
    const pas = el.firstElementChild.clientWidth + 10;
    setPage(Math.min(podiums.length - 1, Math.round(el.scrollLeft / pas)));
  };
  const aller = (i: number) => {
    const el = piste.current;
    const cible = el?.children[i] as HTMLElement | undefined;
    if (!el || !cible) return;
    haptique.choix();
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: cible.offsetLeft - (el.clientWidth - cible.clientWidth) / 2, behavior: calme ? "auto" : "smooth" });
  };
  return (
    <div className="flex min-w-0 flex-col gap-3 md:pt-[50px]">
      <div role="tablist" aria-label="Les trophées" className="mx-5 grid grid-cols-5 md:hidden">
        {podiums.map(({ prix }, i) => (
          <button key={prix.id} type="button" role="tab" aria-selected={i === page} aria-label={prix.titre} onClick={() => aller(i)} className="rt-onglet relative h-[76px]">
            <span className="rt-petit -top-[15px]" style={{ width: 104 }}>
              <Objet3D objet={prix.objet} matiere="or" taille={104} embleme={embleme(prix.id)} />
            </span>
          </button>
        ))}
      </div>
      <div
        ref={piste}
        onScroll={suivre}
        className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-5 pb-1 md:grid md:grid-cols-1 md:gap-[var(--fib-21)] md:overflow-visible md:px-0 xl:grid-cols-2"
      >
        {podiums.map(({ prix, podium: [premier, ...suite] }, i) => (
          <article key={prix.id} className={cn(CARTE, "w-full shrink-0 snap-center md:w-auto")}>
            <Scene prix={prix} nom={premier.joueur.name} cote={i % 2 ? "droite" : "gauche"} />
            <Vainqueur prix={prix} joueur={premier.joueur} valeur={premier.valeur} />
            <ol className="flex flex-col gap-0.5 px-2 pt-3 pb-3">
              {suite.map((p, n) => (
                <Marche key={p.joueur.name} prix={prix} rang={n === 0 ? 2 : 3} joueur={p.joueur} valeur={p.valeur} />
              ))}
            </ol>
          </article>
        ))}
      </div>
    </div>
  );
}
