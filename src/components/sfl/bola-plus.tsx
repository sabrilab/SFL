"use client";

// Bola Plus, la précommande (Sabri, 12/11/2026 ; lib/sfl/bola-plus.ts) : ce
// que le joueur en voit.
//
//   · TuileBolaPlus : l'entrée sur Ma carte, sous « Personnaliser ma carte » et
//     « Inviter », sur toute la largeur. Son nom, et « C'est noté » une fois
//     l'intérêt enregistré. Elle ouvre /profil/bola-plus. Noir et blanc, comme
//     Ma carte : la couleur ne sort pas de la page ;
//   · PageBolaPlus : un carrousel horizontal (retours de Sabri du 14/11, 20:34
//     → 20:47 : « en mode carrousel », « de belles couleurs »), une carte à la
//     fois, qu'on fait glisser au doigt, comme la présentation d'un passe de
//     jeu. Six cartes depuis le 27/11 (« ça va tenir en 4 pages […] on a 5
//     ou 6 cartes ») : l'ouverture (le stade teint en violet, le logo BOLA et
//     le grand sigle SFL, le bouton Mensuel / Annuel et le prix) ; la SFL, le
//     dessin de « Bola Plus » en noir et chrome : ses lignes (LIGNES_SFL :
//     maillots, ta carte, matchs filmés, cadeaux, cérémonies, « Ramène 5 »)
//     ouvrent chacune sa fiche, et la rosace porte le sigle SFL ; « Bola
//     Plus » et ses fonctions ; « Ton studio » (Bola Studio, bola-app#22 :
//     trois templates en éventail qui ouvrent le panneau des douze, « 300 ⚽ /
//     mois ») et, dessous, les matchs filmés (PiedStudio) ; « Bola 27 » ; et
//     « Ton prix » : le bundle, les deux formules (sous chacune, ses ballons
//     de Bola Studio, lus dans lib/sfl/studio.ts) et « Je suis intéressé ».
//     Chaque carte porte l'étiquette de sa part : la pilule violette de Bola
//     Plus (la lune Bola) ou l'étiquette verte de la SFL (son vrai sigle).
//
// Le carrousel : le défilement natif et son aimantation (scroll-snap), rien
// ne suit le doigt. On voit le bord de la carte voisine : le geste s'annonce
// sans un mot. Sous le rail, un segment par carte, touchable, qui dit où l'on
// est (aria-current). Au clavier : ← et →, Début et Fin. Sur ordinateur, deux
// boutons ‹ › (pointeur fin seulement) ; la molette verticale n'est pas
// détournée. Avec « Réduire les animations », les sauts sont immédiats. La page ne défile pas en
// vertical : elle tient dans l'écran, au-dessus de la barre d'onglets.
//
// « Je suis intéressé » : collé au-dessus de la barre d'onglets
// (BarreInteret, portée dans <body> : sur iPhone, ce qui est collé dans
// #app-scroll passe sous la barre d'onglets) sur toutes les cartes sauf
// « Ton prix », où le bouton est dans la carte : jamais deux boutons à
// l'écran, jamais aucun. Une fois noté, la barre dit « C'est noté » et mène à
// « Ton prix » (formules, « Annuler »).
//
// Aucun paiement, aucun formulaire, aucun texte d'aide. Les montants sont
// écrits et calculés dans lib/sfl/bola-plus.ts, jamais ici ; les couleurs
// aussi (PALETTE, posée en variables CSS sur la page). Les titres de la page
// sont en Archivo Expanded 900 (POLICE_TITRES, choix de Sabri le 23/11 sur la
// planche des six polices ; chargée par layout.tsx) ; la feuille retombe sur
// Barlow Condensed tant qu'elle n'est pas chargée. Un avantage de plus s'ajoute dans AVANTAGES et, s'il dessine son
// visuel, dans COMPOSANTS (et sa ligne sous le titre dans PIEDS) : rien
// d'autre à toucher ici. Bola Studio est entré ainsi.
//
// L'emblème de la tuile n'est pas une image : la rosace guillochée du dos de
// la carte et la lune Bola en son centre (motif-carte.tsx, finitions-carte.ts),
// dessinées à l'encre de la page.

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Camera, ChartNoAxesColumn, Check, ChevronLeft, ChevronRight, IdCard, MessageCircle, Shirt, Sparkles, Target, Trophy, Users, Video, Warehouse } from "lucide-react";
import { ANTON } from "@/components/sfl/actus/ecran";
import { noterArrivee, noterCarte, noterTemps, partirDe } from "@/lib/sfl/bola-plus-parcours-store";
import { noterVue } from "@/lib/sfl/bola-plus-vues";
import { isAdmin } from "@/lib/sfl/admin";
import { BolaCard } from "@/components/sfl/bola-card";
import { PlayerCard } from "@/components/sfl/player-card";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { SigleLigue } from "@/components/sfl/choix-ligue";
import { LOGO_BOLA } from "@/components/sfl/finitions-carte";
import { RosaceBola } from "@/components/sfl/motif-carte";
import { BoutonRetour } from "@/components/layout/bouton-retour";
import { useBolaPlus, type BolaPlus } from "@/hooks/use-bola-plus";
import { useSession } from "@/hooks/use-session";
import { ovr } from "@/lib/sfl/engine";
import {
  AFFICHE,
  BUNDLE,
  CADEAU_ANNUEL,
  STUDIO_VISIBLE,
  STATUT_FONDATEUR,
  LIBELLE_REJOINDRE,
  CARTE_TOI,
  FONCTIONS_BOLA_PLUS,
  FORMULES,
  LARGEURS,
  NOM_BUNDLE,
  NOM_FORMULE,
  LIGNES_SFL,
  SAISON_SFL,
  RESERVATION_SAISON,
  NOM_PART,
  PALETTE,
  JAQUETTE,
  type MiseJaquette,
  PRIX_FORMULE,
  VARIABLES_PLUS,
  diapos,
  VISUELS_SFL,
  voitBolaPlus,
  fichierVisuel,
  sourcesVisuel,
  type Avantage,
  type ComposantAvantage,
  type Diapo,
  type Formule,
  type LigneSfl,
  type Part,
  type Visuel,
} from "@/lib/sfl/bola-plus";
import { BALLONS_FORMULE } from "@/lib/sfl/studio";
import { cn } from "@/lib/utils";
import { MentionStudio, VisuelStudio } from "@/components/sfl/studio-bola";
import { CompteAReboursBolaPlus, MaillotCollector } from "@/components/sfl/bola-plus-rappels";
import { BoutonSAbonner, PAIEMENT_ACTIF } from "@/components/sfl/bola-plus-paiement";
import { estMembre, useAbonne } from "@/hooks/use-abonne";
import { useJourneeOfferte } from "@/hooks/use-abonnement-requis";
import { JOURNEE_OFFERTE } from "@/lib/sfl/sfl-payant";
import { TenueAuRetour } from "@/components/sfl/ma-tenue";
import { useCompteARebours } from "@/hooks/use-compte-a-rebours";
import "@/components/sfl/ma-carte/rubriques.css";
import "./bola-plus.css";

// La rosace dans un carré de 340 (le repère du contrat à la une), la lune au
// centre dans les proportions du dos de la carte (dos-carte.tsx : une lune de
// 300 dans une rosace de rayon intérieur 236).
const ROSACE = { r1: 74, r2: 128 };
const LUNE = (300 / 236) * ROSACE.r1;
// La boîte du symbole dans le repère du logo (finitions-carte.ts).
const SYMBOLE = { x: 17, y: 103.485, c: 112.373 };

/** La rosace guillochée et la lune Bola, à l'encre (currentColor). */
export function EmblemeBolaPlus({ className, trait = 0.7, fond = 0.5 }: { className?: string; trait?: number; fond?: number }) {
  const s = LUNE / SYMBOLE.c;
  return (
    <svg aria-hidden viewBox="-158 -158 316 316" className={className}>
      <g opacity={fond}>
        <RosaceBola cx={0} cy={0} r1={ROSACE.r1} r2={ROSACE.r2} couleur="currentColor" epaisseur={trait} />
      </g>
      <path
        d={LOGO_BOLA.symbole}
        fill="currentColor"
        fillRule="evenodd"
        transform={`translate(${-(SYMBOLE.x + SYMBOLE.c / 2) * s} ${-(SYMBOLE.y + SYMBOLE.c / 2) * s}) scale(${s})`}
      />
    </svg>
  );
}

/** « C'est noté » : la coche dans son rond plein, et les mots. */
function CestNote({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-foreground text-background">
        <Check className="size-3" strokeWidth={3.5} aria-hidden />
      </span>
      C&apos;est noté
    </span>
  );
}

/** L'entrée de Bola Plus sur Ma carte (profil/page.tsx). */
export function TuileBolaPlus() {
  const { interet } = useBolaPlus();
  const session = useSession();
  // Tout compte connecté depuis le 07/12 (voitBolaPlus, lib/sfl/bola-plus.ts).
  const abo = useAbonne(voitBolaPlus(session?.name));
  const membre = estMembre(abo);
  if (!voitBolaPlus(session?.name)) return null;
  return (
    <Link
      href="/profil/bola-plus"
      onClick={() => partirDe("tuile")}
      aria-label={interet ? "Bola Plus, c'est noté" : "Bola Plus"}
      className="tuile tuile--plus col-span-2 flex min-h-[76px] items-center justify-between gap-3 px-4"
    >
      {/* Le cadeau lui-même : le maillot collector, sans nom (blanc, col noir : la tuile reste en noir et blanc). */}
      <MaillotCollector className="tuile__maillot" />
      <span className="flex flex-col items-start gap-1">
        <span className="text-[16px] leading-[1.15] font-bold tracking-[-0.2px] whitespace-nowrap">Bola Plus</span>
        {/* Le compte à rebours du prix premiers joueurs (bola-plus-rappels.tsx) */}
        {/* Membre : plus de compte à rebours ni de pastille, l'offre est prise (Bola, 08/12). */}
        {membre ? <span className="mono-label tuile__rebours">Membre</span> : <CompteAReboursBolaPlus variante="ligne" className="tuile__rebours" />}
      </span>
      {membre || !interet ? null : <CestNote className="mono-label tuile__note" />}
    </Link>
  );
}

/* --------------------------- Les petites pièces --------------------------- */

/** La lune Bola seule (finitions-carte.ts), à l'encre. */
function LuneBola({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox={`${SYMBOLE.x} ${SYMBOLE.y} ${SYMBOLE.c} ${SYMBOLE.c}`} className={className}>
      <path d={LOGO_BOLA.symbole} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/**
 * L'étiquette d'une part : la pilule violette de Bola Plus (la lune et son
 * nom), ou l'étiquette verte de la SFL (son vrai sigle, coins de 6 px, comme
 * le badge du maillot).
 */
function EtiquettePart({ part, className }: { part: Part; className?: string }) {
  if (part === "plus")
    return (
      <span className={cn("bp-part bp-part--plus", className)}>
        <LuneBola className="size-[13px]" />
        {NOM_PART.plus}
      </span>
    );
  return (
    <span className={cn("bp-part bp-part--sfl", className)}>
      <SigleLigue ligue="sfl" hauteur={11} />
    </span>
  );
}

/** Un titre de la page, dans la police des titres. */
function Titre({ niveau = 2, children, className }: { niveau?: 1 | 2; children: ReactNode; className?: string }) {
  const Balise = niveau === 1 ? "h1" : "h2";
  return <Balise className={cn("bp-titre", className)}>{children}</Balise>;
}

/**
 * Un prix qui roule (stratégie du 03/12, « les chiffres qui roulent ») : chaque chiffre est une colonne de
 * chiffres qui glisse jusqu’au sien quand on bascule Mensuel / Annuel. Le texte entier est
 * donné aux lecteurs d'écran ; « Réduire les animations » le pose sans glisser (bola-plus.css).
 */
function PrixRoulant({ texte, className, style }: { texte: string; className?: string; style?: CSSProperties }) {
  return (
    <span className={cn("bp-roule", className)} style={style} role="img" aria-label={`${texte} €`}>
      {[...texte].map((c, i) =>
        /\d/.test(c) ? (
          <span key={i} className="bp-roule__case" aria-hidden>
            {/* Le chiffre affiché, invisible : il donne sa largeur à la case (un 1 ne prend pas la place d'un 0). */}
            <span className="bp-roule__fantome">{c}</span>
            <span className="bp-roule__pile" style={{ transform: `translateY(${-Number(c)}em)` }}>
              {CHIFFRES.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} aria-hidden>
            {c}
          </span>
        )
      )}
      <span aria-hidden>&nbsp;€</span>
    </span>
  );
}
const CHIFFRES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/* ------------------------------ L'offre ------------------------------ */

/**
 * Le bouton Mensuel / Annuel (Sabri, 23/11 : « comme dans Wispr Flow »), sur
 * l'annuel au départ : celui de « Ton prix » et celui de l'ouverture, qui
 * partagent le même choix.
 */
function BasculeFormule({ affichee, occupe, onChoisir }: { affichee: Formule; occupe?: boolean; onChoisir: (f: Formule) => void }) {
  // Les flèches passent d'une formule à l'autre, comme dans tout groupe de choix ; elles ne font pas tourner le carrousel.
  function fleches(e: KeyboardEvent<HTMLDivElement>) {
    const pas = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!pas) return;
    e.preventDefault();
    e.stopPropagation();
    const boutons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    const i = (Math.max(0, boutons.indexOf(document.activeElement as HTMLButtonElement)) + pas + FORMULES.length) % FORMULES.length;
    boutons[i]?.focus();
    onChoisir(FORMULES[i]);
  }

  return (
    <div role="radiogroup" aria-label="Formule" onKeyDown={fleches} className="bp-bascule">
      {FORMULES.map((f) => (
        <button
          key={f}
          type="button"
          role="radio"
          aria-checked={affichee === f}
          tabIndex={affichee === f ? 0 : -1}
          disabled={occupe}
          onClick={(e) => (e.stopPropagation(), onChoisir(f))}
          className={cn("bp-bascule__choix", affichee === f && "bp-bascule__choix--choisi")}
        >
          {NOM_FORMULE[f]}
        </button>
      ))}
    </div>
  );
}

/** L'offre de « Ton prix » : les deux formules à toucher, puis « Je suis intéressé ». */
export function OffreBolaPlus({
  plus,
  choix,
  onChoix,
  actionRef,
}: {
  plus: BolaPlus;
  /** Le bloc du bouton (ou de « C'est noté ») : le focus y revient quand le bouton laisse sa place. */
  actionRef?: RefObject<HTMLDivElement | null>;
  /** La formule touchée avant « Je suis intéressé » ; une fois noté, celle de l'intérêt fait foi. */
  choix: Formule | null;
  onChoix: (f: Formule | null) => void;
}) {
  const { interet, noter, annuler, occupe } = plus;
  const formule = interet ? interet.formule : choix;
  // Sans formule choisie (un intérêt noté sans formule), le bouton montre l'annuel.
  const affichee: Formule = formule ?? "annuel";
  const interneRef = useRef<HTMLDivElement | null>(null);
  const blocRef = actionRef ?? interneRef;
  // Le bouton touché ici vient de laisser sa place : le focus va à ce qui le remplace.
  const suivre = useRef(false);
  const note = !!interet;
  const offerte = useJourneeOfferte();
  // Le statut Fondateur se montre tant que court le prix premiers joueurs (compte-a-rebours.ts).
  const reste = useCompteARebours();
  const fondateur = !!reste && !reste.fini;

  useEffect(() => {
    if (!suivre.current) return;
    suivre.current = false;
    blocRef.current?.focus({ preventScroll: true });
  }, [note, blocRef]);

  function interesser() {
    suivre.current = true;
    noter(choix);
  }

  function choisir(f: Formule) {
    if (!interet) onChoix(f);
    else if (interet.formule !== f) noter(f);
  }

  // Après « Annuler », rien ne reste coché : ni la formule notée, ni celle d'avant.
  function defaire() {
    suivre.current = true;
    onChoix(null);
    annuler();
  }


  return (
    <div className="flex flex-col gap-3">
      {/* Le bouton Mensuel / Annuel (Sabri, 23/11 : « comme dans Wispr Flow »), sur l'annuel au départ. */}
      <BasculeFormule affichee={affichee} occupe={occupe} onChoisir={choisir} />
      {/* Les deux faces au même endroit : la carte garde sa hauteur quand on bascule. */}
      <div className="bp-offre">
        {FORMULES.map((f) => {
          const p = PRIX_FORMULE[f];
          const off = affichee !== f;
          return (
            <div key={f} className="bp-offre__face" data-off={off ? "" : undefined} aria-hidden={off || undefined}>
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="bp-formule__economie tabular-nums">{p.economie}</span>
                {/* Le statut Fondateur (Bola, 02/12 20:32) : l'annuel seulement, tant que court le prix premiers joueurs. */}
                {f === "annuel" && fondateur && <span className="bp-formule__fondateur">{STATUT_FONDATEUR}</span>}
              </span>
              <span className="flex items-baseline gap-2 whitespace-nowrap">
                {/* Le prix de la formule affichée, sur les deux faces : il roule quand on bascule (03/12). */}
                <PrixRoulant texte={PRIX_FORMULE[affichee].mois} className="bp-formule__prix tabular-nums" style={{ fontFamily: ANTON }} />
                <span className="bp-formule__par">/ mois</span>
              </span>
              <span className="bp-formule__mois tabular-nums">{p.facture}</span>
              <span className="bp-formule__sous tabular-nums">{p.sous}</span>
              {STUDIO_VISIBLE && <span className="bp-formule__ballons tabular-nums">{BALLONS_FORMULE[f]}</span>}
              {f === "annuel" && <CadeauAnnuel />}
            </div>
          );
        })}
      </div>

      <div ref={blocRef} tabIndex={-1} className="bp-action">
        {interet ? (
          <div className="flex items-center justify-between gap-2" role="status">
            <CestNote className="py-3 text-lecture font-bold" />
            <button
              type="button"
              onClick={defaire}
              disabled={occupe}
              className="bouton-discret bouton--rouge min-h-11 px-4 py-2 text-corps font-semibold disabled:opacity-50"
            >
              Annuler
            </button>
          </div>
        ) : PAIEMENT_ACTIF ? (
          // Le paiement branché (bola-plus-paiement.tsx) : on s'abonne pour de bon, la formule choisie ou l'annuel.
          <>
            <BoutonSAbonner formule={choix ?? "annuel"} libelle={LIBELLE_REJOINDRE[choix ?? "annuel"]} />
            {/* Bola, 10/12 : le paiement réserve la Saison officielle 1 ; les J11 et J12 restent gratuites. */}
            <p className="bp-formule__sous mt-2 text-center">{RESERVATION_SAISON}</p>
            {offerte && <p className="bp-formule__sous text-center">{JOURNEE_OFFERTE}</p>}
          </>
        ) : (
          <button type="button" onClick={interesser} disabled={occupe} className="bouton-principal h-[52px] w-full text-lecture font-bold disabled:opacity-40">
            Je suis intéressé
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ Les cartes ------------------------------ */

/** Les visuels de public/bola-plus/ : la largeur d'une carte du carrousel. */
const TAILLES = "(min-width: 430px) 390px, calc(100vw - 40px)";
const LARGEUR = LARGEURS[1];
const hauteurDe = (v: Visuel) => Math.round(LARGEUR * v.rapport);

/** La hauteur d'un bloc, suivie (la vraie carte se règle sur la place qu'elle a). */
function useHauteur(ref: RefObject<HTMLElement | null>) {
  const [h, setH] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => setH(e.contentRect.height));
    o.observe(el);
    return () => o.disconnect();
  }, [ref]);
  return h;
}

/** 1 · L'ouverture : le stade teint, le gros logo BOLA et le sigle SFL dessous, les deux parts, le prix premiers joueurs. */
function DiapoOuverture({ plus, choix, onChoix }: { plus: BolaPlus; choix: Formule | null; onChoix: (f: Formule | null) => void }) {
  // Le même choix que « Ton prix » (Sabri, 23/11 : l'ouverture « ressemble à la dernière ») : l'annuel coché au départ.
  const affichee: Formule = (plus.interet ? plus.interet.formule : choix) ?? "annuel";
  const p = PRIX_FORMULE[affichee];
  function choisir(f: Formule) {
    if (!plus.interet) onChoix(f);
    else if (plus.interet.formule !== f) plus.noter(f);
  }
  return (
    <div className="bp-ouverture dark" style={{ ["--teinte" as string]: AFFICHE.teinte }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- déjà à ses trois tailles (public/bola-plus) */}
      <img
        src={fichierVisuel(AFFICHE.image, LARGEUR)}
        srcSet={sourcesVisuel(AFFICHE.image)}
        sizes={TAILLES}
        width={LARGEUR}
        height={hauteurDe(AFFICHE)}
        alt={AFFICHE.alt}
        fetchPriority="high"
        decoding="async"
        draggable={false}
        className="bp-photo"
      />
      <div className="bp-ouverture__marque">
        <Titre niveau={1} className="bp-ouverture__logo">
          <LogoBola />
        </Titre>
        {/* Sabri, 23/11 : BOLA plus petit, la SFL en grand dessous. */}
        <span role="img" aria-label={NOM_PART.sfl} className="bp-ouverture__sfl" />
        {/* Ta carte en tête (stratégie du 03/12) : la carte du compte ouvert, dans le stade, sous la SFL. */}
        <CarteOuverture />
      </div>
      <div className="bp-ouverture__bas">
        <div role="group" className="flex items-center gap-2" aria-label={`${NOM_PART.plus} et ${NOM_PART.sfl}`}>
          <EtiquettePart part="plus" />
          <span aria-hidden className="bp-plus-signe">
            +
          </span>
          <EtiquettePart part="sfl" />
        </div>
        <span className="bp-etiquette-prix">Prix premiers joueurs</span>
        <BasculeFormule affichee={affichee} occupe={plus.occupe} onChoisir={choisir} />
        <p className="flex items-baseline gap-2 whitespace-nowrap">
          <PrixRoulant texte={p.mois} className="bp-ouverture__prix tabular-nums" style={{ fontFamily: ANTON }} />
          <span className="bp-ouverture__par">/ mois</span>
        </p>
        <p className="bp-ouverture__facture tabular-nums">{p.facture}</p>
        <CompteAReboursBolaPlus variante="grand" />
      </div>
    </div>
  );
}

/** La carte à taille 1 : 254 px de large, 1656/1024 de haut (bola-card.tsx). */
const HAUTEUR_CARTE = 254 * (1656 / 1024);

/**
 * « Ta carte » : la carte du compte ouvert, telle qu'elle est sur Ma carte
 * (sa photo, son skin, ses notes : PlayerCard), pour que ce soit la sienne
 * (Sabri, 16/11 : « mettre la carte du user en fonction de son compte pour
 * que ce soit plus perso »). Sans joueur à soi (compte hors de la saison),
 * la carte « Toi » anonyme.
 */
function VisuelCarte({ min = 0.5, max = 0.92, className }: { min?: number; max?: number; className?: string } = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const h = useHauteur(ref);
  const { me, player } = useMyPlayer();
  const taille = h > 0 ? Math.max(min, Math.min(max, (h - 8) / HAUTEUR_CARTE)) : Math.min(0.8, max);
  return (
    <div ref={ref} className={cn("bp-visuel-carte", className)} aria-hidden>
      {player && player.name === me ? (
        <PlayerCard player={player} size={taille} />
      ) : (
        <BolaCard name={CARTE_TOI.name} position={CARTE_TOI.position} overall={ovr(CARTE_TOI.stats)} stats={CARTE_TOI.stats} highlightStats={["DRI"]} size={taille} />
      )}
    </div>
  );
}

/** En dessous, la carte n'est plus lisible : rien plutôt qu'une carte écrasée. */
const TAILLE_MIN_OUVERTURE = 0.45;

/**
 * Ta carte sous la SFL, sur l'ouverture (03/12) : ta vraie carte, entière, ou rien
 * (Bola, 03/12 : « soit on met la vraie carte »). Ni carte « Toi » de remplacement,
 * ni carte rognée : sans joueur à soi, ou sans la place, la SFL reste seule.
 */
function CarteOuverture() {
  const ref = useRef<HTMLDivElement>(null);
  const place = usePlaceLibre(ref);
  const { me, player } = useMyPlayer();
  const taille = Math.min(0.6, (place - 8) / HAUTEUR_CARTE);
  return (
    <div ref={ref} className="bp-ouverture__carte" aria-hidden>
      {player && player.name === me && taille >= TAILLE_MIN_OUVERTURE && <PlayerCard player={player} size={taille} />}
    </div>
  );
}

/** La hauteur que laisse le parent à cet élément : la sienne, moins ses marges, ses écarts et ses autres enfants (la carte ne compte pas sa propre taille). */
function usePlaceLibre(ref: RefObject<HTMLElement | null>) {
  const [place, setPlace] = useState(0);
  useEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const mesurer = () => {
      const st = getComputedStyle(parent);
      const freres = [...parent.children].filter((c) => c !== el);
      const pris = freres.reduce((t, c) => t + (c as HTMLElement).offsetHeight, 0);
      const ecarts = (parseFloat(st.rowGap) || 0) * freres.length;
      setPlace(parent.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) - pris - ecarts);
    };
    const o = new ResizeObserver(mesurer);
    o.observe(parent);
    for (const c of parent.children) if (c !== el) o.observe(c);
    return () => o.disconnect();
  }, [ref]);
  return place;
}

const ICONES: Record<(typeof FONCTIONS_BOLA_PLUS)[number]["id"], typeof Users> = { equipe: Users, "trash-talk": MessageCircle, skins: Sparkles, quetes: Target, studio: Camera };

/**
 * « Bola Plus » (Bola, 02/12 : « le truc de liste, c'est cool, mais pas en abuser ») : ses quatre
 * fonctions en tuiles, deux par deux, puis « Ton studio » en large, qui ouvre sa carte ; « Offert » dessous.
 */
function VisuelBolaPlus() {
  const tuiles = FONCTIONS_BOLA_PLUS.filter((f) => f.id !== "studio");
  const studio = FONCTIONS_BOLA_PLUS.find((f) => f.id === "studio");
  return (
    <div className="bp-visuel-plus">
      <ul className="bp-tuiles">
        {tuiles.map((f) => {
          const Icone = ICONES[f.id];
          return (
            <li key={f.id} className="bp-tuile">
              <span className="bp-tuile__icone" aria-hidden>
                <Icone className="size-[20px]" strokeWidth={2.2} />
              </span>
              <span className="bp-tuile__nom">
                {f.nom}
                {f.id === "equipe" && <SigleLigue ligue="team" hauteur={10} className="bp-tuile__sigle" />}
              </span>
            </li>
          );
        })}
      </ul>
      {STUDIO_VISIBLE && studio && (
        // « Ton studio » : sa photo dans la tuile large, plus de fenêtre (Bola, 02/12 : « pas des modales […] les images dans les cards »).
        <div className="bp-studio-large bp-studio-large--image">
          <span className="bp-studio-large__images" aria-hidden>
            {VIGNETTES_STUDIO.map((v) => (
              // eslint-disable-next-line @next/next/no-img-element -- les vignettes de Bola Studio, déjà à leur taille
              <img key={v} src={`/bola-plus/studio/${v}-660.webp`} alt="" loading="lazy" decoding="async" draggable={false} />
            ))}
          </span>
          <span className="bp-tuile__icone" aria-hidden>
            <Camera className="size-[20px]" strokeWidth={2.2} />
          </span>
          <span className="bp-studio-large__nom">{studio.nom}</span>
        </div>
      )}
      <EmblemeBolaPlus className="bp-visuel-plus__embleme" trait={0.8} fond={0.6} />
      <p className="bp-offert">
        <span className="bp-offert__mot">Offert</span>
      </p>
    </div>
  );
}

/**
 * Le cadeau de l'annuel : le maillot collector, sous le prix (Bola, 02/12). Sans nom : Bola, 07/12,
 * « je ne veux pas floquer leur nom : il ne sera pas personnalisé ». Sans compteur des 100 maillots :
 * Bola, 08/12, « Enlève le compteur de maillots » (ni sous le maillot, ni sur la tuile de Ma carte).
 */
function CadeauAnnuel() {
  const c = CADEAU_ANNUEL;
  return (
    <span className="bp-cadeau">
      <span className="bp-cadeau__maillot">
        {/* eslint-disable-next-line @next/next/no-img-element -- déjà à ses deux tailles (public/bola-plus) */}
        <img
          src={`/bola-plus/${c.image}-480.webp`}
          srcSet={c.largeurs.map((l) => `/bola-plus/${c.image}-${l}.webp ${l}w`).join(", ")}
          sizes="96px"
          width={480}
          height={Math.round(480 * c.rapport)}
          alt="Le maillot collector : blanc, col polo noir, BOLA sur la poitrine"
          loading="lazy"
          decoding="async"
          draggable={false}
          className="bp-cadeau__image"
        />
      </span>
      <span className="bp-cadeau__texte">
        <span className="bp-cadeau__titre">{c.titre}</span>
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element -- déjà à ses deux tailles (public/bola-plus) */}
      <img
        src={`/bola-plus/${c.porte}-480.webp`}
        srcSet={c.largeurs.map((l) => `/bola-plus/${c.porte}-${l}.webp ${l}w`).join(", ")}
        sizes="72px"
        width={480}
        height={Math.round(480 * c.rapportPorte)}
        alt={c.altPorte}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="bp-cadeau__porte"
      />
    </span>
  );
}

/** « Ton studio » dans sa tuile : trois de ses vignettes (public/bola-plus/studio), côte à côte. */
const VIGNETTES_STUDIO = ["01-ma-carte-en-vrai", "04-l-affiche-du-match", "05-la-celebration"] as const;

/** Le « + » de Bola Plus, à côté du logo. */
const SIGNE_PLUS = "+";

/**
 * Le petit carrousel de la carte SFL (04/12) : les maillots choisis par Bola (« la 6 et la 4 » :
 * le gros plan du blanc, puis le noir et le blanc sur cintres), puis les matchs filmés et les cérémonies.
 */
const PHOTOS_SFL: readonly { src: string; ligne?: LigneSfl }[] = [
  { src: "/bola-plus-fiches/kit-gros-plan-600.webp", ligne: "maillots" },
  { src: "/bola-plus-fiches/kit-duo-600.webp" },
  { src: fichierVisuel(VISUELS_SFL["matchs-filmes"].image, 480), ligne: "matchs-filmes" },
  { src: fichierVisuel(VISUELS_SFL.ceremonies.image, 480), ligne: "ceremonies" },
];

const ICONES_SFL: Record<LigneSfl, typeof Users> = { futsal: Warehouse, maillots: Shirt, carte: IdCard, "matchs-filmes": Video, ceremonies: Trophy };

/**
 * La carte SFL (Sabri, 27/11) : le même dessin que « Bola Plus », en noir et
 * chrome ; ses lignes sont les anciennes cartes de la SFL, chacune ouvre sa
 * fiche quand elle en a une.
 */
function VisuelSfl() {
  return (
    <div className="bp-visuel-plus bp-visuel-sfl">
      <div className="bp-saison-sfl">
        <span className="bp-saison-sfl__texte">
          <span className="bp-saison-sfl__titre">{SAISON_SFL.titre}</span>
          <span className="bp-saison-sfl__ligne">{SAISON_SFL.ligne}</span>
          <span className="bp-saison-sfl__ligne">{SAISON_SFL.but}</span>
        </span>
      </div>
      <ul className="bp-fonctions bp-fonctions--sfl">
        {LIGNES_SFL.map((l) => {
          const Icone = ICONES_SFL[l.id];
          return (
            <li key={l.id}>
              <span className="bp-fonctions__ligne">
                <span className="bp-fonctions__icone" aria-hidden>
                  <Icone className="size-[17px]" strokeWidth={2.2} />
                </span>
                {l.nom}
              </span>
            </li>
          );
        })}
      </ul>
      {/* En bas, dans la carte (Bola, 04/12) : un petit carrousel qui montre en images ce que la SFL donne ; la liste reste sans photo. */}
      <ul className="bp-sfl-photos" aria-label="En images">
        {PHOTOS_SFL.map((ph) => (
          <li key={ph.src} className="bp-sfl-photos__item">
            {/* eslint-disable-next-line @next/next/no-img-element -- déjà à leur taille (public/bola-plus, public/bola-plus-fiches) */}
            <img src={ph.src} alt="" loading="lazy" decoding="async" draggable={false} aria-hidden className="bp-sfl-photos__image" />
            {ph.ligne && <span className="bp-sfl-photos__nom">{LIGNES_SFL.find((l) => l.id === ph.ligne)?.nom}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Le logo BOLA officiel, en blanc : l'ouverture et Bola 27. */
function LogoBola({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- le logo officiel, en SVG
  return <img src="/bola/logo-blanc.svg" alt="Bola" width={1000} height={237} draggable={false} className={className} />;
}

/** La mise en page de la jaquette, essayée dans l'aperçu par ?jaquette=derriere|haut|bas (02/12). */
function useMiseJaquette(): MiseJaquette {
  return useSyncExternalStore(sansAbonnement, miseDemandee, () => "derriere");
}
function miseDemandee(): MiseJaquette {
  const demandee = new URLSearchParams(window.location.search).get("jaquette");
  return JAQUETTE.mises.find((m) => m === demandee) ?? "derriere";
}

/** Le titre de la jaquette : le logo BOLA officiel et un 27 en Anton, posés par le code (jamais dans l'image). */
function TitreJaquette() {
  return (
    <span className="bp-jaquette__titre" aria-hidden>
      <LogoBola className="bp-jaquette__logo" />
      <span className="bp-jaquette__annee" style={{ fontFamily: ANTON }}>
        27
      </span>
    </span>
  );
}

/**
 * « Bola 27 » (02/12) : la jaquette. Trois couches : la scène, le titre, puis les joueurs détourés, au même
 * cadre, par-dessus : en « derriere », le 27 géant passe derrière eux.
 */
function VisuelBola27() {
  const mise = useMiseJaquette();
  const image = (nom: string, alt: string, className: string) => (
    // eslint-disable-next-line @next/next/no-img-element -- déjà à ses trois tailles (public/bola-plus)
    <img
      src={fichierVisuel(nom, LARGEUR)}
      srcSet={sourcesVisuel(nom)}
      sizes={TAILLES}
      width={LARGEUR}
      height={Math.round(LARGEUR * JAQUETTE.rapport)}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={className}
    />
  );
  return (
    <div className="bp-jaquette" data-mise={mise}>
      {image(JAQUETTE.fond, JAQUETTE.alt, "bp-jaquette__couche")}
      <TitreJaquette />
      {mise === "derriere" && image(JAQUETTE.joueurs, "", "bp-jaquette__couche bp-jaquette__joueurs")}
    </div>
  );
}

/** Les visuels dessinés par le code. */
const COMPOSANTS: Record<ComposantAvantage, () => ReactNode> = {
  carte: VisuelCarte,
  sfl: VisuelSfl,
  "bola-plus": VisuelBolaPlus,
  studio: VisuelStudio,
  "bola-27": VisuelBola27,
};

/** Ce qu'un visuel dessiné ajoute sous son titre : les ballons du mois de « Ton studio ». */
const PIEDS: Partial<Record<ComposantAvantage, () => ReactNode>> = { studio: MentionStudio };

/** Un avantage dessiné par le code : son étiquette, son visuel, son titre et sa ligne. */
function DiapoComposant({ avantage, composant }: { avantage: Avantage; composant: ComposantAvantage }) {
  const Dessin = COMPOSANTS[composant];
  const Pied = PIEDS[composant];
  const titreEnHaut = composant === "bola-plus" || composant === "sfl";
  // Bola 27 : la jaquette porte son titre ; la carte garde son nom pour les lecteurs d'écran, et sa ligne.
  if (composant === "bola-27")
    return (
      <div className="bp-photo-carte bp-photo-carte--jaquette dark" style={{ ["--teinte" as string]: "var(--bp-nuit)" }}>
        <Dessin />
        <EtiquettePart part={avantage.part} className="bp-photo-carte__part" />
        <div className="bp-photo-carte__bas">
          <Titre className="sr-only">{avantage.titre}</Titre>
          {avantage.sous && <p className="bp-photo-carte__sous">{avantage.sous}</p>}
        </div>
      </div>
    );
  return (
    <div className={cn("bp-texte", `bp-texte--${avantage.part}`, `bp-texte--${composant}`)}>
      <EtiquettePart part={avantage.part} className="self-start" />
      {titreEnHaut &&
        (composant === "sfl" ? (
          <Titre className="bp-texte__titre bp-titre-sfl">
            <span role="img" aria-label={avantage.titre} className="bp-titre-sfl__sigle" />
          </Titre>
        ) : composant === "bola-plus" ? (
          // Le vrai logo BOLA (Bola, 02/12 : « met le vrai logo bola »), puis un « + ».
          <Titre className="bp-texte__titre bp-titre-plus">
            <span role="img" aria-label="Bola" className="bp-titre-plus__logo" />
            {/* « Le plus de Bola Plus, écrit en +, en plus petit » (Bola, 02/12 19:38). */}
            <span role="img" aria-label="Plus" className="bp-titre-plus__signe">
              {SIGNE_PLUS}
            </span>
          </Titre>
        ) : (
          <Titre className="bp-texte__titre">{avantage.titre}</Titre>
        ))}
      <Dessin />
      {!titreEnHaut && (
        <div>
          <Titre className="bp-texte__titre">{avantage.titre}</Titre>
          {avantage.sous && <p className="bp-texte__sous">{avantage.sous}</p>}
          {Pied && <Pied />}
        </div>
      )}
    </div>
  );
}

/** Un avantage en photo : le visuel plein cadre sous le voile de sa part, son étiquette, son titre. */
function DiapoPhoto({ avantage, visuel }: { avantage: Avantage; visuel: Visuel }) {
  return (
    <div
      className={cn("bp-photo-carte dark", `bp-photo-carte--${avantage.part}`)}
      data-teindre={visuel.teindre ? "" : undefined}
      data-voile-court={visuel.voileCourt ? "" : undefined}
      style={{ ["--teinte" as string]: visuel.teinte }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- déjà à ses trois tailles (public/bola-plus) */}
      <img
        src={fichierVisuel(visuel.image, LARGEUR)}
        srcSet={sourcesVisuel(visuel.image)}
        sizes={TAILLES}
        width={LARGEUR}
        height={hauteurDe(visuel)}
        alt={visuel.alt}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="bp-photo"
      />
      <EtiquettePart part={avantage.part} className="bp-photo-carte__part" />
      <div className="bp-photo-carte__bas">
        <Titre className="bp-photo-carte__titre">{avantage.titre}</Titre>
        {avantage.sous && <p className="bp-photo-carte__sous">{avantage.sous}</p>}
      </div>
    </div>
  );
}

/** « Ton prix » : le bundle, la grille officielle barrée, le prix premiers joueurs, l'offre. */
function DiapoPrix({ plus, choix, onChoix, actionRef }: { plus: BolaPlus; choix: Formule | null; onChoix: (f: Formule | null) => void; actionRef: RefObject<HTMLDivElement | null> }) {
  return (
    <div className="bp-prix">
      <div className="bp-prix__haut">
      <ul className="bp-bundle" aria-label="Ce que tu reçois">
        {BUNDLE.map((b, i) => (
          <li key={b}>
            {i > 0 && (
              <span aria-hidden className="bp-plus-signe">
                +
              </span>
            )}
            {b === "bola-plus" ? <EtiquettePart part="plus" /> : b === "sfl" ? <EtiquettePart part="sfl" /> : <span className="bp-bundle__piece">{NOM_BUNDLE[b]}</span>}
          </li>
        ))}
      </ul>
      </div>
      {/* Le bas : 1,618 fois le haut (nombre d'or, 23/11). */}
      <div className="bp-prix__bas">
        <div className="flex items-center justify-between gap-2">
          <Titre className="bp-etiquette-prix bp-prix__etiquette">Prix premiers joueurs</Titre>
          <CompteAReboursBolaPlus variante="ligne" className="bp-prix__rebours" />
        </div>
        <OffreBolaPlus plus={plus} choix={choix} onChoix={onChoix} actionRef={actionRef} />
      </div>
    </div>
  );
}

/**
 * « Je suis intéressé », collé au-dessus de la barre d'onglets sur toutes les
 * cartes sauf « Ton prix » ; une fois noté, « C'est noté », qui mène à
 * « Ton prix ». Dans <body> (voir l'en-tête).
 */
function BarreInteret({ note, occupe, cachee, formule, onNoter, onVoirOffre }: { note: boolean; occupe: boolean; cachee: boolean; formule: Formule; onNoter: () => void; onVoirOffre: () => void }) {
  return createPortal(
    <div className="bp-barre" data-cachee={cachee ? "" : undefined} inert={cachee}>
      {/* Paiement branché : « Rejoindre la SFL » sur toutes les cartes, un clic et on est sur la page de paiement (02/12, Bola). */}
      {PAIEMENT_ACTIF ? (
        <BoutonSAbonner formule={formule} libelle={LIBELLE_REJOINDRE[formule]} />
      ) : (
        <>
          {/* Un seul bouton, dont le contenu change : jamais désactivé (aria-disabled), il garde le focus quand « Je suis intéressé » devient « C'est noté ». */}
          <button
            type="button"
            aria-disabled={!note && occupe ? true : undefined}
            onClick={() => (note ? onVoirOffre() : !occupe && onNoter())}
            className={note ? "bp-barre__note text-lecture font-bold" : "bouton-principal h-[52px] w-full text-lecture font-bold aria-disabled:opacity-40"}
          >
            {note ? <CestNote /> : "Je suis intéressé"}
          </button>
        </>
      )}
    </div>,
    document.body
  );
}

/* ------------------------------ La page ------------------------------ */

/** La police des titres de la page : Archivo Expanded 900 (choix de Sabri, 23/11) ; « barlow », l'ancienne. */
export const POLICE_TITRES: "barlow" | "archivo" = "archivo";

const sansAbonnement = () => () => {};
/** La piste B, en développement seulement : « ?police=b ». */
const policeDemandee = (): "barlow" | "archivo" =>
  process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).get("police") === "b" ? "archivo" : POLICE_TITRES;

/** La part d'une carte, pour son segment : la sienne, ou les deux (l'ouverture, le prix). */
const partDe = (d: Diapo): Part | "deux" => ("avantage" in d ? d.avantage.part : "deux");

/** Les couleurs de la page (lib/sfl/bola-plus.ts, PALETTE), en variables CSS. */
const COULEURS = {
  ...VARIABLES_PLUS,
  "--bp-sfl-fond": PALETTE.sfl.fond,
  "--bp-sfl-vif": PALETTE.sfl.vif,
  "--bp-sfl-clair": PALETTE.sfl.clair,
  "--bp-sfl-encre": PALETTE.sfl.encre,
  "--bp-prix": PALETTE.prix,
  "--bp-nuit": PALETTE.nuit,
} as CSSProperties;

/** La page Bola Plus : le carrousel, ses segments, et le bouton toujours sous le pouce. */
export function PageBolaPlus() {
  const plus = useBolaPlus();
  // Membre : sa tenue de match s'ouvre seule tant qu'il n'a pas de numéro (ma-tenue.tsx, Bola 08/12).
  const membre = estMembre(useAbonne(PAIEMENT_ACTIF));
  // L'annuel est choisi au départ (Sabri, 23/11 : « par défaut, il est en mode annuel »).
  const [choix, setChoix] = useState<Formule | null>("annuel");
  const actionRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement>(null);
  // La carte visée par le dernier saut (flèches, segments) : plusieurs ← → rapides avancent d'autant, sans attendre la fin du défilement doux.
  const vise = useRef<number | null>(null);
  const liste = diapos();
  const n = liste.length;
  const iPrix = liste.findIndex((d) => d.id === "prix");
  const [actif, setActif] = useState(0);
  // « Ton prix » atteint, une fois par visite (stats des admins).
  const prixVu = useRef(false);
  useEffect(() => {
    if (actif !== iPrix || prixVu.current) return;
    prixVu.current = true;
    noterVue("prix");
  }, [actif, iPrix]);
  const admin = isAdmin(useSession()?.name);
  // La barre n'arrive qu'une fois la page en marche (elle est portée dans <body>).
  const pret = useSyncExternalStore(sansAbonnement, () => true, () => false);
  const police = useSyncExternalStore(sansAbonnement, policeDemandee, () => POLICE_TITRES);
  // Le parcours avant l'achat (bola-plus-parcours.ts) : l'arrivée, puis le temps passé, par quarts de minute visibles.
  useEffect(() => {
    // Pour les stats des admins (bola-plus-vues.ts) : la page ouverte et d'où, le retour du paiement.
    noterVue("page", { source: noterArrivee() });
    try {
      const retour = new URLSearchParams(window.location.search).get("paiement");
      if (retour === "ok") noterVue("retour-ok");
      else if (retour === "annule") noterVue("retour-annule");
    } catch {}
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") noterTemps(15);
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  // La carte active : celle qui occupe le rail aux trois cinquièmes au moins.
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const o = new IntersectionObserver(
      (entrees) => {
        for (const e of entrees) {
          if (!e.isIntersecting) continue;
          const i = Number((e.target as HTMLElement).dataset.index);
          if (vise.current === i) vise.current = null;
          setActif(i);
          noterCarte(i);
        }
      },
      { root: rail, threshold: 0.6 }
    );
    for (const li of rail.children) o.observe(li);
    return () => o.disconnect();
  }, [n]);

  function aller(i: number) {
    const rail = railRef.current;
    const j = Math.max(0, Math.min(n - 1, i));
    const li = rail?.children[j] as HTMLElement | undefined;
    if (!rail || !li) return;
    vise.current = j;
    const doux = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollTo({ left: li.offsetLeft - parseFloat(getComputedStyle(rail).scrollPaddingLeft || "0"), behavior: doux ? "smooth" : "auto" });
  }

  /** D'où partent ← et → : la carte visée par un saut en cours, sinon celle à l'écran. */
  const depart = () => vise.current ?? actif;

  function clavier(e: KeyboardEvent<HTMLDivElement>) {
    const cible = e.key === "ArrowRight" ? depart() + 1 : e.key === "ArrowLeft" ? depart() - 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (cible === null) return;
    e.preventDefault();
    aller(cible);
  }

  function rendu(d: Diapo) {
    if (d.id === "ouverture") return <DiapoOuverture plus={plus} choix={choix} onChoix={setChoix} />;
    if (d.id === "prix") return <DiapoPrix plus={plus} choix={choix} onChoix={setChoix} actionRef={actionRef} />;
    if (!("avantage" in d)) return null;
    const v = d.avantage.visuel;
    return v.genre === "image" ? <DiapoPhoto avantage={d.avantage} visuel={v} /> : <DiapoComposant avantage={d.avantage} composant={v.composant} />;
  }

  return (
    <section className="bp" style={COULEURS} aria-roledescription="carrousel" aria-label="Bola Plus" data-police={police}>
      <div className="bp-tete">
        <BoutonRetour />
        {/* Les stats du paywall : Sabri et Ilyes seulement (Bola, 08/12). */}
        {admin && (
          <Link href="/profil/bola-plus/stats" className="bp-stats glass-soft text-encre-2" aria-label="Stats du paywall">
            <ChartNoAxesColumn className="size-4" strokeWidth={2.4} aria-hidden />
            Stats
          </Link>
        )}
      </div>
      <div className="bp-scene">
        {/* Le rail (role group des diapositives : le motif « carrousel » de l'APG) ; il prend le focus, avec son nom. */}
        <div ref={railRef} className="bp-rail" tabIndex={0} aria-label="Cartes" onKeyDown={clavier} onPointerDown={() => (vise.current = null)}>
          {liste.map((d, i) => (
            <div key={d.id} role="group" data-index={i} data-part={partDe(d)} className="bp-diapo" aria-roledescription="diapositive" aria-label={`${i + 1} sur ${n} : ${d.nom}`}>
              {rendu(d)}
            </div>
          ))}
        </div>
        <button type="button" className="bp-fleche bp-fleche--avant" aria-label="Carte précédente" disabled={actif === 0} onClick={() => aller(depart() - 1)}>
          <ChevronLeft className="size-5" strokeWidth={2.4} aria-hidden />
        </button>
        <button type="button" className="bp-fleche bp-fleche--apres" aria-label="Carte suivante" disabled={actif === n - 1} onClick={() => aller(depart() + 1)}>
          <ChevronRight className="size-5" strokeWidth={2.4} aria-hidden />
        </button>
      </div>
      <div className="bp-segments">
        {liste.map((d, i) => (
          <button
            key={d.id}
            type="button"
            className="bp-segment"
            data-part={partDe(d)}
            aria-label={`Aller à ${i + 1} sur ${n} : ${d.nom}`}
            aria-current={i === actif ? "true" : undefined}
            onClick={() => aller(i)}
          >
            <span aria-hidden />
          </button>
        ))}
      </div>
      <div className="bp-pied" aria-hidden />
      <TenueAuRetour membre={membre} />
      {pret && (
        <BarreInteret
          note={!!plus.interet}
          occupe={plus.occupe}
          cachee={actif === iPrix}
          formule={choix ?? "annuel"}
          onNoter={() => plus.noter(choix)}
          onVoirOffre={() => {
            aller(iPrix);
            actionRef.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </section>
  );
}
