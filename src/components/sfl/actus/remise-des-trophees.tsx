"use client";

// Les résultats finaux de la saison, tout en haut des Actus dès que la dernière
// journée est dévoilée (Bola, 28/12/2026 : « dans l'onglet Actu, tout en haut, tu
// mets le classement […] on va annoncer les podiums, comme dans la cérémonie […]
// on mettra le trophée et à côté celui qui l'a gagné, avec ses statistiques ») :
//   · le Pépite d'Or : son trophée, le premier et ses chiffres, puis le classement ;
//   · les cinq autres trophées, un par page qu'on fait glisser : le vainqueur, puis
//     le 2e et le 3e.
// Les trophées sont ceux du paywall (Bola, 28/12 : « inspire-toi des trophées qu'on
// avait mis sur le paywall »), détourés : le vainqueur se tient derrière le sien, en grand,
// et se fond dans le noir. Celui du Joueur Impact n'y était pas : « un joueur debout, en
// bronze », « qui fasse plus art abstrait ». Le 2e est sur une plaque d'argent, le 3e sur
// une plaque de bronze, et un liseré d'or fait le tour de tout. Les places et les tailles
// suivent le nombre d'or (remise-des-trophees.css).
// Rien ne s'affiche tant que la finale attend (finaleEnAttente, saisie/engine.ts) :
// aucun nom ni aucun chiffre ici, tout se lit dans la saison (podiums-finaux.ts).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Play } from "lucide-react";
import { Buste } from "@/components/sfl/matchs/affiches";
import { CarteDe, FORMAT_CARTE, MiniCarte } from "@/components/sfl/mini-carte";
import { Nom } from "@/components/sfl/nom";
import { useSeason } from "@/components/sfl/season-provider";
import { useIdentites } from "@/hooks/use-identites";
import { useVotes } from "@/hooks/use-votes";
import type { MetricRankedPlayer, Player } from "@/lib/sfl/engine";
import { haptique } from "@/lib/sfl/haptique";
import { chiffresDe, classementFinal, PEPITE_D_OR, podiumDe, PRIX, type Prix } from "@/lib/sfl/podiums-finaux";
import { FINALE_PEPITE, finaleEnAttente } from "@/lib/sfl/saisie/engine";
import { numeroSaison } from "@/lib/sfl/saisie/types";
import { cn } from "@/lib/utils";
import { CeremonieFinale } from "./ceremonie-finale";
import "./remise-des-trophees.css";

/** Le classement replié : les premiers, puis moi. */
const REPLIE = 10;

const accorde = ([un, des]: [string, string], n: number) => (n > 1 ? des : un);

/**
 * Les résultats finaux sont-ils à la une : la finale jouée, comptée et dévoilée, tant que sa
 * saison est en cours. Et les votes de la saison lus : un téléphone sans eux (session perdue,
 * réseau coupé) compterait les titres sans les élus et annoncerait un autre vainqueur.
 */
export function useResultatsFinaux(): boolean {
  const { saison, revelation } = useSeason();
  const votes = useVotes();
  const numero = numeroSaison(saison);
  return numero === FINALE_PEPITE.saison && votes.some((v) => v.saison === numero) && revelation.comptees.has(FINALE_PEPITE.j) && !finaleEnAttente(numero, FINALE_PEPITE.j);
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

/** Un trophée détouré, avec son reflet au sol. */
function Photo({ prix, sizes }: { prix: Prix; sizes: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`${prix.image}-600.webp`} srcSet={`${prix.image}-600.webp 600w, ${prix.image}-1200.webp 896w`} sizes={sizes} width={896} height={1120} alt="" draggable={false} decoding="async" />
  );
}

/** Les yeux au premier tiers d'or de la hauteur, le visage sur la grande part de la largeur ; le Pépite d'Or prend toute l'affiche. */
const PLACE = { x: 64, y: 47.2, f: 36 };
const PLACE_PEPITE = { x: 61.8, y: 56, f: 46 };

/** Le vainqueur en grand dans la lumière, son trophée devant lui, le nom du trophée en bas. Au Pépite d'Or, son nom et ses chiffres sont dans l'image. */
export function Scene({ prix, joueur, valeur, plein, seul }: { prix: Prix; joueur: Player; valeur: number; /** Dans la cérémonie : la scène descend du haut de l'écran. */ plein?: boolean; /** Le trophée seul au milieu, avant de révéler son vainqueur. */ seul?: boolean }) {
  const { ref, vu } = useVu<HTMLDivElement>();
  const pepite = prix.id === "pepite";
  return (
    <div ref={ref} data-prix={prix.id} className={cn("rt-scene", plein && "rt-scene--plein", seul && "rt-scene--seul", vu && "rt-vue")}>
      <span aria-hidden className="rt-lumiere" />
      {!seul && (
        <span aria-hidden className="rt-vainqueur">
          <Buste nom={joueur.name} camp="Blancs" grand place={pepite ? PLACE_PEPITE : PLACE} />
        </span>
      )}
      <span className="rt-trophee">
        <Photo prix={prix} sizes={plein ? "(min-width: 460px) 520px, 100vw" : "(min-width: 768px) 340px, 72vw"} />
      </span>
      {pepite && !seul ? (
        <div className="rt-affiche dark">
          <h3 className="rt-titre">{prix.titre}</h3>
          <Vainqueur prix={prix} joueur={joueur} valeur={valeur} />
        </div>
      ) : (
        <h3 className="rt-titre">
          {prix.titre.split(" ").map((mot) => (
            <span key={mot} className="block">
              {mot}
            </span>
          ))}
        </h3>
      )}
    </div>
  );
}

/** Le vainqueur : son nom, son chiffre, et ce qu'il a fait de la saison. Le Pépite d'Or l'écrit sur son affiche, en plus grand. */
export function Vainqueur({ prix, joueur, valeur }: { prix: Prix; joueur: Player; valeur: number }) {
  const { saison } = useSeason();
  const { nom } = useIdentites();
  const n = nom(joueur.name);
  const chiffres = chiffresDe(saison, prix, joueur);
  const pepite = prix.id === "pepite";
  return (
    <div className={cn("flex flex-col px-[18px]", pepite ? "gap-3" : "gap-4 pt-4")}>
      <div className="rt-ligne flex justify-between gap-3">
        <span className="titre-lettrage min-w-0 leading-[0.92] break-words [word-spacing:0.12em]" style={{ fontSize: pepite ? `${Math.min(17, 92 / n.length).toFixed(1)}cqw` : n.length > 8 ? 30 : 42 }}>
          {n}
        </span>
        <span className="flex shrink-0 items-baseline gap-1.5">
          <span className={cn("font-display leading-[0.86] tabular-nums", pepite ? "rt-or text-[20cqw]" : "text-[56px]")}>{valeur}</span>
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

/** Le 2e sur l'argent, le 3e sur le bronze : leur carte, leur chiffre, et ce qui départage les ex æquo : les matchs, puis aux titres, où ils sont nombreux, les buts et passes réunis. */
export function Marche({ prix, rang, joueur, valeur, moi, inerte }: { prix: Prix; rang: 2 | 3; joueur: Player; valeur: number; moi?: boolean; /** Dans la cérémonie : toucher la carte avance, sa fiche s'ouvrirait dessous. */ inerte?: boolean }) {
  const reunis = joueur.buts + joueur.passes;
  return (
    <li className={cn("rt-plaque flex items-center gap-3 rounded-[18px] py-1.5 pr-3.5", rang === 2 ? "rt-plaque--argent" : "rt-plaque--bronze", moi && "rt-plaque--moi")}>
      <span className="font-display w-[38px] shrink-0 text-center text-[30px] leading-none tabular-nums">{rang}</span>
      {inerte ? (
        <CarteDe name={joueur.name} size={FORMAT_CARTE.petite} inerte />
      ) : (
        <MiniCarte player={joueur} size={FORMAT_CARTE.petite} detail={`${rang}e, ${prix.titre} · ${valeur} ${accorde(prix.unite, valeur)}`} />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-lecture leading-tight font-semibold">
          <Nom n={joueur.name} />
        </span>
        <span className="truncate text-corps leading-none font-medium tabular-nums opacity-70">
          {joueur.matchs} {accorde(["match", "matchs"], joueur.matchs)}
          {prix.unite[0] === "titre" && ` · ${reunis} buts + passes`}
        </span>
      </span>
      <span className="font-display shrink-0 text-right text-[30px] leading-none tabular-nums">{valeur}</span>
    </li>
  );
}

const CARTE = "rt-cadre glass relative overflow-hidden rounded-[26px]";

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
        <Scene prix={PEPITE_D_OR} joueur={premier} valeur={premier.value} />
        <ol className="flex flex-col gap-1.5 px-2 pt-2">
          {podium.map((p, i) => (
            <Marche key={p.name} prix={PEPITE_D_OR} rang={i === 0 ? 2 : 3} joueur={p} valeur={p.value} moi={p.name === moi} />
          ))}
          {reste.map((p) => (
            <li key={p.name} className={cn("flex items-center gap-3 rounded-[18px] py-1.5 pr-3", p.name === moi && "bg-primary/10")}>
              <span className="font-display w-[38px] shrink-0 text-center text-titre-m leading-none tabular-nums">{p.rank}</span>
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
    <div className="flex min-w-0 flex-col gap-3 md:pt-[46px]">
      <div role="tablist" aria-label="Les trophées" className="mx-5 grid grid-cols-5 gap-2 md:hidden">
        {podiums.map(({ prix }, i) => (
          <button key={prix.id} type="button" role="tab" aria-selected={i === page} aria-label={prix.titre} onClick={() => aller(i)} className="rt-onglet">
            <Photo prix={prix} sizes="80px" />
          </button>
        ))}
      </div>
      <div
        ref={piste}
        onScroll={suivre}
        className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-5 pb-1 md:grid md:grid-cols-1 md:gap-[var(--fib-21)] md:overflow-visible md:px-0 xl:grid-cols-2"
      >
        {podiums.map(({ prix, podium: [premier, ...suite] }) => (
          <article key={prix.id} className={cn(CARTE, "w-full shrink-0 snap-center md:w-auto")}>
            <Scene prix={prix} joueur={premier.joueur} valeur={premier.valeur} />
            <Vainqueur prix={prix} joueur={premier.joueur} valeur={premier.valeur} />
            <ol className="flex flex-col gap-1.5 px-2 pt-4 pb-2">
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
