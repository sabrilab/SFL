"use client";

// Composer un 11 contre 11 (Bola, 30/12/2026 : « dans l'espace admin […] pour
// les équipes, permets-moi de faire un 11 contre 11 » ; le 31 : « bien pouvoir
// confectionner les compositions, les joueurs, un peu comme un FIFA »). Dans
// l'onglet Journée, à la place de la journée, quand son jour est choisi dans
// la frise.
//
// Une équipe par terrain (terrain-equipe.tsx), dans la formation qu'on lui
// choisit (choisir-formation.tsx), et la réserve (reserve-onze.tsx) : les
// « Je viens », puis tout l'effectif. Sur ordinateur, les deux terrains et la
// réserve au milieu ; plus étroit, une équipe à la fois, sous ses onglets.
//
// On glisse une carte sur une place d'un appui long (use-carte-tenue.ts), ou
// on touche l'un puis l'autre ; deux joueurs l'un sur l'autre s'échangent,
// et sur la réserve il sort. Le joueur choisi montre ses stats, reçoit le
// brassard ou des consignes (consignes-onze.tsx), ou sort (joueur-onze.tsx).
// « Ajouter », et le « + » au bout de chaque banc, vont chercher n'importe qui. « Compo auto » place les « Je viens »
// qui restent, chacun au plus près de son poste, sans déplacer personne
// (onze.ts, completer).
//
// Entre voisins, des liens rouges, orange ou verts (lib/sfl/liens.ts) ; leur
// note, au coin du terrain, ouvre le détail (liens-onze.tsx).
//
// « Rotations » montre le même terrain à un autre moment du match (lib/sfl/
// rotations-onze.ts, rotations-onze.tsx) : on touche une période, on échange
// deux joueurs comme dans la compo, et les minutes de chacun suivent.
//
// Tout s'enregistre au geste. Brouillon tant qu'on ne publie pas : la base ne
// le rend qu'aux admins ; ensuite, chaque geste se voit chez les joueurs, dès
// que la carte elle-même est sur la Map.
//
// Coach et arbitre demandent leur carte (lib/sfl/cartes-role.ts) : y asseoir un
// joueur qui ne l'a pas propose de la lui donner (Bola, 31/12/2026).

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { ChevronDown, Undo2, X } from "lucide-react";
import { ChoisirJoueurs } from "@/components/sfl/admin/choisir-joueurs";
import { Confirmer } from "@/components/sfl/admin/confirmer";
import { CarteALaPlace } from "@/components/sfl/carte-role";
import { CarteDe, FORMAT_CARTE } from "@/components/sfl/mini-carte";
import { useSeason } from "@/components/sfl/season-provider";
import { useCartesRole } from "@/hooks/use-cartes-role";
import { useIdentites } from "@/hooks/use-identites";
import { cartesManquantes, NOM_DU_ROLE, peutTenir, poserCarteRole, rafraichirCartesRole, roleDeLaPlace, type RoleDeCarte } from "@/lib/sfl/cartes-role";
import { cibleDe, nombreDeConsignes } from "@/lib/sfl/consignes";
import { changerFeuille, dureeDuConcept, publierFeuille, quandDuConcept, reglerConcept, miTempsDuConcept, titreDuConcept, venusDe, type ConceptLu } from "@/lib/sfl/concepts";
import { ovr } from "@/lib/sfl/engine";
import { nomDe, roleDe } from "@/lib/sfl/formations";
import { haptique } from "@/lib/sfl/haptique";
import { liensDe, traitsDe } from "@/lib/sfl/liens";
import type { Camp } from "@/lib/sfl/maillots";
import {
  ajouter,
  ARBITRE,
  assiseLibre,
  auBoutDuBanc,
  basculerRole,
  CAMPS,
  campDe,
  capitaineDe,
  choisirFormation,
  completer,
  direPlace,
  forceDe,
  formationDe,
  joueursDe,
  memesPlaces,
  placeDe,
  placesPrises,
  poser,
  rejouer,
  retirer,
  type Geste,
  type Places,
} from "@/lib/sfl/onze";
import { changementsDe, choisirDecoupe, decoupeDe, feuilleDuTour, garderTour, memeEquipe, planDe, rendreAuto, tempsDeJeu, type Plan } from "@/lib/sfl/rotations-onze";
import { effectifJouable } from "@/lib/sfl/saisie/effectif";
import type { Saison } from "@/lib/sfl/saisie/types";
import { cn } from "@/lib/utils";
import { ChoisirFormation } from "./choisir-formation";
import { ConsignesOnze } from "./consignes-onze";
import { DeuxEquipes, FicheDuChoisi, LigneDuChoisi } from "./joueur-onze";
import { LiensOnze } from "./liens-onze";
import { ReserveOnze, type EnReserve } from "./reserve-onze";
import { BoutonRythme, ChoisirRythme, DerouleRotations, FriseTours, TempsDeJeuOnze, type Rotations } from "./rotations-onze";
import { TerrainEquipe, type PendantLeTour } from "./terrain-equipe";
import { PastilleEtat } from "./ui";
import { useCarteTenue } from "./use-carte-tenue";

const AUCUNE: Places = {};
const prenom = (nom: string) => nom.split(" ")[0];

/** Au plus tard, la feuille qu'on vient d'écrire laisse la place à celle de la base. */
const RELECTURE_MS = 8000;

/**
 * La feuille à l'écran : celle de la base, et par-dessus mes gestes en route.
 * Chacun part seul, l'un après l'autre, refait sur la feuille relue à l'instant
 * (concepts.ts, changerFeuille) : deux admins composent ensemble, et « Annuler »
 * ne défait que mon geste. Refusé, il disparaît de l'écran. La feuille écrite
 * tient l'écran jusqu'à ce que la liste, relue de son côté, la rattrape.
 */
function useFeuille(c: ConceptLu) {
  const enBase = c.feuille?.places ?? AUCUNE;
  const [ecrite, setEcrite] = useState<Places | null>(null);
  const [enRoute, setEnRoute] = useState<Geste[]>([]);
  const [passe, setPasse] = useState<Geste[]>([]);
  const file = useRef<Promise<unknown>>(Promise.resolve());
  if (ecrite && memesPlaces(ecrite, enBase)) setEcrite(null);
  const places = useMemo(() => enRoute.reduce(rejouer, ecrite ?? enBase), [enRoute, ecrite, enBase]);

  const envoyer = (g: Geste) => {
    const sans = (l: Geste[]) => l.filter((x) => x !== g);
    setEnRoute((l) => [...l, g]);
    file.current = file.current.then(async () => {
      let suite = AUCUNE;
      const refus = await changerFeuille(c.id, (l) => (suite = rejouer(l, g)));
      setEnRoute(sans);
      if (refus) {
        toast.error(refus);
        return setPasse(sans);
      }
      setEcrite(suite);
      window.setTimeout(() => setEcrite((l) => (l === suite ? null : l)), RELECTURE_MS);
    });
  };
  const changer = (apres: Places) => {
    if (memesPlaces(apres, places)) return;
    const g = { avant: places, apres };
    setPasse((l) => [...l.slice(-30), g]);
    envoyer(g);
  };
  const annuler = () => {
    const g = passe[passe.length - 1];
    if (!g) return;
    setPasse((l) => l.slice(0, -1));
    envoyer({ avant: g.apres, apres: g.avant });
  };
  return { places, passe, changer, annuler };
}

export function ComposerOnze({ c, saison }: { c: ConceptLu; saison: Saison }) {
  const { allPlayers } = useSeason();
  const { places, passe, changer, annuler } = useFeuille(c);
  /** L'équipe à l'écran, quand il n'y a la place que pour une. */
  const [equipe, setEquipe] = useState<Camp>("Noirs");
  /** Ce qu'on a touché en premier : un joueur, ou une place libre. */
  const [choix, setChoix] = useState<{ nom: string } | { place: string } | null>(null);
  const [chercher, setChercher] = useState(false);
  /** L'équipe dont on choisit la formation ; elle reste la sienne pendant que le panneau se ferme. */
  const [formation, setFormation] = useState<{ camp: Camp; ouvert: boolean }>({ camp: "Noirs", ouvert: false });
  /** Le poste dont on règle les consignes ; il reste le sien pendant que le panneau se ferme. */
  const [consignes, setConsignes] = useState({ cle: "", ouvert: false });
  /** L'équipe dont on lit les liens. */
  const [liens, setLiens] = useState<{ camp: Camp; ouvert: boolean }>({ camp: "Noirs", ouvert: false });
  const [envoi, setEnvoi] = useState(false);
  /** La compo, ou ses rotations, à la période `tour`. */
  const [mode, setMode] = useState<"compo" | "rotations">("compo");
  const [tourVoulu, setTourVoulu] = useState(1);
  const [rythme, setRythme] = useState(false);
  useCartesRole(); // les cartes données relues : le bouton « Donner la carte » les suit
  const identite = useIdentites();
  useEffect(() => void rafraichirCartesRole(), []);
  /** Un geste qui attend des cartes : il se fait une fois données. */
  const [enAttente, setEnAttente] = useState<{ manquent: ReturnType<typeof cartesManquantes>; geste: Geste } | null>(null);
  // La place s'est vidée sous le panneau : il se ferme pour de bon.
  if (consignes.ouvert && !places[consignes.cle]) {
    setConsignes({ ...consignes, ouvert: false });
    setChoix(null);
  }
  const racine = useRef<HTMLDivElement>(null);
  const publiee = !!c.feuille?.publiee;

  const faire = (suite: Places) => {
    setChoix(null);
    const manquent = cartesManquantes(places, suite, peutTenir);
    if (manquent.length) return setEnAttente({ manquent, geste: { avant: places, apres: suite } });
    changer(suite);
  };
  const donnerCarte = async (nom: string, role: RoleDeCarte) => {
    const refus = await poserCarteRole(nom, role, true);
    if (refus) {
      haptique.refus();
      toast.error(refus);
    }
    return !refus;
  };
  const placer = (nom: string, cle: string) => {
    if (r) return tourner(r, nom, cle);
    haptique.ajout();
    // Le « + » au bout du banc : à la première place libre.
    faire(poser(places, nom, auBoutDuBanc(places, cle) ? assiseLibre(places, campDe(cle)!) : cle));
  };
  /** Pendant une période, deux joueurs de la même équipe s'échangent ; au départ, c'est la compo qui change. */
  const tourner = ({ plans, tour }: Rotations, nom: string, cle: string) => {
    const la = placeDe(vue, nom);
    const camp = la && memeEquipe(la, cle);
    if (!camp || la === cle) return haptique.refus();
    haptique.ajout();
    const autre = vue[cle];
    if (!tour) return faire(poser(places, nom, (autre && placeDe(places, autre)) || cle));
    // Deux remplaçants l'un sur l'autre : rien ne change.
    const bancs = [la, cle].every((x) => Number(x.slice(1)) > 11);
    faire(bancs ? places : garderTour(places, camp, plans[camp], tour, poser(vue, nom, cle)));
  };
  const sortir = (nom: string) => {
    if (r || !placeDe(places, nom)) return;
    haptique.retrait();
    faire(retirer(places, nom));
  };
  const defaire = () => {
    const g = passe[passe.length - 1];
    if (!g) return;
    // Un geste des rotations se défait sous ses yeux, pas derrière la compo.
    if (Object.keys({ ...g.avant, ...g.apres }).every((cle) => cle[0] === "R" || g.avant[cle] === g.apres[cle])) setMode("rotations");
    haptique.retrait();
    setChoix(null);
    annuler();
  };

  const parNom = useMemo(() => new Map(allPlayers.map((p) => [p.name, { poste: p.poste, note: ovr(p.stats), matchs: p.matchs }])), [allPlayers]);
  const note = (nom: string) => parNom.get(nom)?.note;

  // Quelqu'un au banc : les rotations ont un sens.
  const tournent = CAMPS.some((camp) => joueursDe(places, camp).some((nom) => Number(placeDe(places, nom)!.slice(1)) > 11));
  const enRotation = mode === "rotations" && tournent;
  // Le banc s'est vidé : retour à la compo, pour de bon.
  if (mode === "rotations" && !tournent) {
    setMode("compo");
    setRythme(false);
  }
  const miTemps = miTempsDuConcept(c);
  const calcul = useMemo(() => {
    if (!enRotation) return null;
    const poste = (nom: string) => parNom.get(nom)?.poste;
    const decoupe = decoupeDe(places, poste, miTemps);
    const plans = Object.fromEntries(CAMPS.map((camp) => [camp, planDe(places, camp, decoupe, poste)])) as Record<Camp, Plan>;
    return { places, plans, decoupe, miTemps, poste };
  }, [enRotation, places, parNom, miTemps]);
  const r: Rotations | null = calcul && { ...calcul, tour: Math.min(tourVoulu, calcul.decoupe - 1) };
  /** La feuille à l'écran : la compo, ou le onze de la période. */
  const vue = r ? feuilleDuTour(places, r.plans, r.tour) : places;
  const pendant = (camp: Camp): PendantLeTour | undefined => {
    if (!r) return undefined;
    const { changements } = changementsDe(r.plans[camp], r.tour);
    return {
      entrent: new Set(changements.flatMap((x) => x.entre ?? [])),
      sortent: new Set(changements.flatMap((x) => x.sort ?? [])),
      minutes: new Map(tempsDeJeu(places, camp, r.plans[camp], miTemps).map((x) => [x.nom, x.minutes])),
    };
  };
  const allerAu = (t: number) => {
    haptique.choix();
    setTourVoulu(t);
    setChoix(null);
  };
  const changerDeMode = (m: "compo" | "rotations") => {
    if (m === mode) return;
    haptique.choix();
    setMode(m);
    setChoix(null);
  };

  const tenue = useCarteTenue(racine, { onLacher: (nom, cle) => (cle ? placer(nom, cle) : sortir(nom)), onEquipe: setEquipe });

  const nomChoisi = choix && "nom" in choix ? choix.nom : null;
  const placeChoisie = choix && "place" in choix ? choix.place : nomChoisi && placeDe(vue, nomChoisi);

  const toucherPlace = (cle: string) => {
    const nom = vue[cle];
    // Pendant les rotations, on n'échange qu'entre coéquipiers : toucher quelqu'un d'en face, c'est le choisir.
    const enFace = !!r && !!nom && !(placeChoisie && memeEquipe(placeChoisie, cle));
    if (!enFace && nomChoisi && nomChoisi !== nom) return placer(nomChoisi, cle);
    if (!enFace && nom && placeChoisie && placeChoisie !== cle) return placer(nom, placeChoisie);
    haptique.choix();
    // Le « + » au bout du banc, un coach, un arbitre : personne à y poser, on va le chercher.
    const chercherLa = !r && !nom && (auBoutDuBanc(places, cle) || !!roleDeLaPlace(cle));
    if (chercherLa) setChercher(true);
    setChoix(placeChoisie === cle && !chercherLa ? null : nom ? { nom } : { place: cle });
  };
  const toucherJoueur = (nom: string) => {
    if (placeChoisie) return placer(nom, placeChoisie);
    haptique.choix();
    setChoix(nomChoisi === nom ? null : { nom });
  };

  const lire = useMemo(() => liensDe(saison), [saison]);
  const auto = (l: Places, noms: string[]) => completer(l, noms.map((nom) => ({ nom, ...parNom.get(nom) })), note);

  const venus = c.joueurs.filter((j) => j.reponse === "present").map((j) => j.name);
  // Ceux que la compo automatique peut prendre : ni un arbitre, ni un membre qui ne joue pas.
  const joueurs = venusDe(c);
  const resteAuto = joueurs.some((nom) => !placeDe(places, nom));
  // Placés, puis « Pas dispo » : à remplacer.
  const perdus = c.joueurs.filter((x) => x.reponse === "absent" && placeDe(places, x.name)).map((x) => x.name);

  // La réserve : les « Je viens », ceux qui ont joué cette saison (toute la ligue avant son premier
  // match), et un invité qu'on vient de sortir, pour le reposer ailleurs.
  const jouables = effectifJouable(saison).map((r) => r.name);
  const actifs = jouables.filter((nom) => parNom.get(nom)?.matchs);
  const sortis = passe.flatMap((g) => placesPrises(g.avant).map(([, nom]) => nom));
  const absents = new Set(c.joueurs.filter((x) => x.reponse === "absent").map((x) => x.name));
  const reserve: EnReserve[] = [...new Set([...venus, ...(actifs.length ? actifs : jouables).filter((nom) => !absents.has(nom)), ...sortis])]
    .filter((nom) => !placeDe(places, nom))
    .map((nom) => ({ nom, ...parNom.get(nom), vient: venus.includes(nom), sorti: sortis.includes(nom) }));

  const campChoisi = placeChoisie ? campDe(placeChoisie) : null;
  const numeroChoisi = placeChoisie ? Number(placeChoisie.slice(1)) : NaN;
  const role = campChoisi && numeroChoisi <= 11 ? roleDe(formationDe(places, campChoisi), numeroChoisi) : null;

  /** Quelqu'un trouvé en cherchant : à la place libre choisie, sinon à la première qui l'est. */
  const inviter = (nom: string) => {
    const la = choix && "place" in choix ? choix.place : null;
    if (la && !places[la]) return placer(nom, la);
    // Un autre admin l'a prise pendant qu'on cherchait : sur le banc, à côté.
    if (la && Number(la.slice(1)) > 11) return placer(nom, assiseLibre(places, campDe(la)!));
    haptique.ajout();
    const suite = ajouter(places, { nom, ...parNom.get(nom) }, note);
    const camp = campDe(placeDe(suite, nom) ?? "");
    if (camp) setEquipe(camp);
    faire(suite);
  };

  // Le geste du moment : les équipes, puis la carte si elle est encore cachée.
  const enLigne = publiee && c.ouvert;
  const publier = async () => {
    setEnvoi(true);
    const refus = publiee && !c.ouvert ? await reglerConcept(c.id, { ouvert: true }) : await publierFeuille(c.id, !publiee);
    setEnvoi(false);
    if (refus) {
      haptique.refus();
      return void toast.error(refus);
    }
    haptique.sceau();
    toast.success(enLigne ? "Équipes retirées, encore en brouillon." : publiee ? "La carte et ses équipes sont sur la Map." : c.ouvert ? "Équipes publiées." : "Équipes prêtes. La carte est encore cachée.");
  };

  // ⌘Z défait un geste d'ici, pas la saison qui écoute dessous (use-saisie-admin.ts).
  const auClavier = useRef(defaire);
  useEffect(() => {
    auClavier.current = defaire;
  });
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z" || (e.target as HTMLElement | null)?.closest?.("input, textarea")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.shiftKey) auClavier.current();
    };
    window.addEventListener("keydown", touche, true);
    return () => window.removeEventListener("keydown", touche, true);
  }, []);

  // Un toucher dans le vide lâche le choix ; pas dans un panneau, il est pour lui.
  const panneau = chercher || consignes.ouvert || liens.ouvert || rythme;
  useEffect(() => {
    if (!choix || panneau) return;
    const ailleurs = (e: PointerEvent) => !racine.current?.contains(e.target as Node) && setChoix(null);
    document.addEventListener("pointerdown", ailleurs);
    return () => document.removeEventListener("pointerdown", ailleurs);
  }, [choix, panneau]);

  // Assis coach ou arbitre avant que la carte n'existe : on peut encore la lui donner.
  const roleChoisi = nomChoisi ? roleDeLaPlace(placeChoisie) : null;
  const choisi = !r && nomChoisi && {
    nom: nomChoisi,
    capitaine: CAMPS.some((camp) => capitaineDe(places, camp) === nomChoisi),
    onCapitaine:
      placeChoisie && campChoisi && numeroChoisi
        ? () => {
            haptique.choix();
            changer(basculerRole(places, "capitaine", nomChoisi));
          }
        : undefined,
    consignes: placeChoisie ? nombreDeConsignes(places, placeChoisie) : 0,
    onConsignes:
      placeChoisie && campChoisi && numeroChoisi
        ? () => {
            haptique.choix();
            setConsignes({ cle: placeChoisie, ouvert: true });
          }
        : undefined,
    carte:
      roleChoisi && !peutTenir(nomChoisi, roleChoisi)
        ? {
            mot: `Donner la carte ${NOM_DU_ROLE[roleChoisi]}`,
            donner: () => {
              haptique.sceau();
              void donnerCarte(nomChoisi, roleChoisi);
            },
          }
        : undefined,
    onSortir: placeChoisie ? () => sortir(nomChoisi) : undefined,
  };

  const duree = dureeDuConcept(c)?.temps;
  const infos = [quandDuConcept(c), duree, c.ouvert ? (c.lieu ?? "Lieu à venir") : "Carte cachée"].filter((mot) => mot !== undefined);

  const boutonFormation = (camp: Camp, classe: string) => {
    const { titre, variante } = nomDe(formationDe(places, camp));
    return (
      <button
        type="button"
        aria-label={`Formation des ${camp} : ${[titre, variante].filter(Boolean).join(", ")}`}
        onClick={() => {
          haptique.choix();
          setFormation({ camp, ouvert: true });
        }}
        className={cn("bouton-secondaire items-center gap-1.5 px-4 font-semibold tabular-nums", classe)}
      >
        <span className="grid text-left leading-tight">
          {titre}
          {variante && <span className="text-[11px] leading-tight font-medium text-encre-3">{variante}</span>}
        </span>
        <ChevronDown className="size-4 text-encre-3" />
      </button>
    );
  };

  const ouvrirRythme = () => {
    haptique.choix();
    setRythme(true);
  };
  const modes = (classe: string) => (
    <div role="tablist" aria-label="Composition" className={cn("flex h-11 shrink-0 gap-1 rounded-full bg-secondary p-1", classe)}>
      {(["compo", "rotations"] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={m === (r ? "rotations" : "compo")}
          disabled={m === "rotations" && !tournent}
          onClick={() => changerDeMode(m)}
          className={cn("h-9 flex-1 rounded-full text-ligne font-semibold disabled:opacity-40", m === (r ? "rotations" : "compo") ? "bouton-principal" : "text-encre-3")}
        >
          {m === "compo" ? "Compo" : "Rotations"}
        </button>
      ))}
    </div>
  );
  /** Rendre à une équipe ses rotations calculées, une fois qu'il y a touché. */
  const boutonAuto = (camp: Camp, classe: string) =>
    r?.plans[camp].manuel && (
      <button
        type="button"
        onClick={() => {
          haptique.ajout();
          // Le nombre de rotations à l'écran reste, qu'il l'ait choisi ou non.
          const suite = rendreAuto(places, camp);
          faire(decoupeDe(suite, r.poste, miTemps) === r.decoupe ? suite : choisirDecoupe(suite, r.decoupe));
        }}
        className={cn("bouton-secondaire shrink-0 font-semibold", classe)}
      >
        Rotation auto
      </button>
    );

  return (
    // Pas de verre ici : la réserve y est posée au bas de l'écran (fixed), un filtre l'y retiendrait.
    <section
      ref={racine}
      className={cn(
        "rounded-[28px] border-[1.5px] p-2.5 pb-4 select-none lg:grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:gap-x-6 lg:p-5 lg:max-xl:grid-rows-[auto_auto_1fr] xl:grid-cols-[minmax(0,1fr)_236px_minmax(0,1fr)]",
        // Au téléphone, ce que la réserve posée en bas de l'écran recouvre, plus haute avec un joueur choisi.
        choisi ? "max-lg:mb-16" : r ? "max-lg:mb-0" : "max-lg:mb-7",
        enLigne ? "border-transparent bg-card" : "border-dashed border-foreground/30",
      )}
    >
      <div className="mb-3 flex items-center px-1.5 pt-1 lg:col-span-full lg:row-start-1 lg:h-11 lg:pt-0 lg:pr-[400px] lg:pl-0">
        <span className="flex min-w-0 flex-col max-lg:flex-1">
          <span className="flex items-center justify-between gap-3 lg:justify-start">
            <span className="truncate text-lecture font-semibold">{titreDuConcept(c)}</span>
            <PastilleEtat etat={enLigne ? "en-ligne" : "brouillon"} />
          </span>
          <Link href="/map" className="text-corps text-encre-3 lg:truncate">
            {infos.map((mot, i) => (
              <span key={mot} className={cn("inline-block whitespace-pre lg:inline", mot === duree && "lg:max-xl:hidden")}>
                {mot}
                {i < infos.length - 1 && " · "}
              </span>
            ))}
          </Link>
        </span>
      </div>

      {modes("mb-2.5 lg:hidden")}

      {/* Une équipe à la fois : ses onglets, sa formation. */}
      <div className="mb-2.5 flex gap-2 lg:col-start-1 lg:row-start-2 xl:hidden">
        <div role="tablist" aria-label="Équipe" className="flex min-w-0 flex-1 gap-1 rounded-full bg-secondary p-1">
          {CAMPS.map((camp) => (
            <button
              key={camp}
              type="button"
              role="tab"
              data-equipe={camp}
              aria-selected={equipe === camp}
              onClick={() => {
                if (equipe === camp) return;
                haptique.choix();
                setEquipe(camp);
                // Une place choisie ne se voit plus ; un joueur choisi, si : dans la compo, sa ligne reste sous le pouce.
                if (r || (choix && "place" in choix)) setChoix(null);
              }}
              className={cn("flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-ligne font-semibold", equipe === camp ? "bouton-principal" : "text-encre-3")}
            >
              {camp} <span className="tabular-nums opacity-70">{forceDe(vue, camp, note).note}</span>
            </button>
          ))}
        </div>
        {r ? <BoutonRythme r={r} onClick={ouvrirRythme} className="flex h-11" /> : boutonFormation(equipe, "flex h-11")}
      </div>

      {CAMPS.map((camp) => (
        <div
          key={camp}
          className={cn(
            "min-w-0 lg:col-start-1 lg:row-start-3 xl:row-start-2 xl:block",
            camp === "Blancs" && "xl:col-start-3",
            equipe !== camp && "hidden",
          )}
        >
          <div className="mb-2.5 hidden h-9 items-center justify-between xl:flex">
            <span className="flex items-center gap-2.5 text-titre-m font-bold tracking-tight">
              {camp}
              <span aria-label={`Note générale : ${forceDe(vue, camp, note).note ?? "aucune"}`} className="font-display text-[34px] leading-none font-normal tracking-normal tabular-nums">
                {forceDe(vue, camp, note).note ?? "–"}
              </span>
            </span>
            {r ? boutonAuto(camp, "h-9 px-4 text-corps") : boutonFormation(camp, "flex h-9 text-ligne")}
          </div>
          <TerrainEquipe
            places={vue}
            rotation={pendant(camp)}
            camp={camp}
            choisie={placeChoisie}
            survol={tenue?.place || null}
            pour={tenue?.nom ?? nomChoisi}
            tenu={tenue?.nom ?? null}
            cible={!r && nomChoisi && placeChoisie ? cibleDe(places, placeChoisie) : null}
            traits={r ? [] : traitsDe(places, camp, lire)}
            vient={(nom) => !r && venus.includes(nom)}
            note={note}
            onToucher={toucherPlace}
            onLiens={() => {
              haptique.choix();
              setLiens({ camp, ouvert: true });
            }}
          />
          {r && <TempsDeJeuOnze r={r} camp={camp} choisi={nomChoisi} className="mt-5 hidden lg:block" />}
        </div>
      ))}

      <div className={cn("flex flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-2 xl:row-span-1", !r && "lg:h-0 lg:min-h-full")}>
        {modes("hidden lg:flex")}

        {r && (
          <>
            <BoutonRythme r={r} onClick={ouvrirRythme} className="hidden h-12 shrink-0 xl:flex" />
            <DerouleRotations r={r} camps={CAMPS} onTour={allerAu} className="hidden xl:flex" />
            <DerouleRotations r={r} camps={[equipe]} onTour={allerAu} className="max-lg:mt-5 xl:hidden" />
            <TempsDeJeuOnze r={r} camp={equipe} choisi={nomChoisi} className="lg:hidden" />
            <div
              className="publier-admin z-[35] rounded-[24px] border border-border bg-card p-2 shadow-[0_10px_30px_rgba(0,0,0,0.18)] max-lg:fixed max-lg:inset-x-3 max-lg:mx-auto max-lg:max-w-[600px] lg:hidden"
              style={{ bottom: "calc(var(--admin-barre, 0px) + 8px)" }}
            >
              <FriseTours r={r} onTour={allerAu} />
            </div>
          </>
        )}

        <div className={cn("hidden h-[212px] shrink-0 flex-col justify-center lg:flex", r && "lg:hidden")}>{choisi ? <FicheDuChoisi {...choisi} /> : <DeuxEquipes places={places} note={note} />}</div>

        {!r && perdus.length > 0 && (
          <div className="flex shrink-0 flex-wrap gap-1.5 max-lg:pt-4">
            {perdus.map((nom) => (
              <button key={nom} type="button" aria-label={`Retirer ${nom}, pas dispo`} onClick={() => sortir(nom)} className="bouton-secondaire flex h-8 items-center gap-1.5 px-3.5 text-corps font-semibold">
                {prenom(nom)} · pas dispo <X className="size-3.5" />
              </button>
            ))}
          </div>
        )}

        {!r && <div
          data-reserve
          className="publier-admin z-[35] flex flex-col gap-2 max-lg:fixed max-lg:inset-x-3 max-lg:mx-auto max-lg:max-w-[600px] max-lg:rounded-[24px] max-lg:border max-lg:border-border max-lg:bg-card max-lg:p-2.5 max-lg:shadow-[0_10px_30px_rgba(0,0,0,0.18)] lg:min-h-0 lg:flex-1"
          style={{ bottom: "calc(var(--admin-barre, 0px) + 8px)" }}
        >
          {choisi && (
            <div className="lg:hidden">
              <LigneDuChoisi {...choisi} />
            </div>
          )}
          <div className={cn("contents", choisi && "max-lg:[&>[data-filtres]]:hidden")}>
            <ReserveOnze joueurs={reserve} role={role} choisi={nomChoisi} tenu={tenue?.nom ?? null} onToucher={toucherJoueur} onAjouter={() => setChercher(true)} />
          </div>
        </div>}

        <button
          type="button"
          data-place={ARBITRE}
          data-nom={places[ARBITRE]}
          data-choisie={placeChoisie === ARBITRE || undefined}
          data-survol={tenue?.place === ARBITRE || undefined}
          aria-label={["Arbitre", places[ARBITRE] ?? "libre"].join(", ")}
          onClick={() => toucherPlace(ARBITRE)}
          className={cn("te__arbitre hidden shrink-0 items-center gap-3", !r && "xl:flex")}
        >
          {places[ARBITRE] ? <CarteALaPlace cle={ARBITRE} nom={places[ARBITRE]} size={44 / 254} /> : <span className="font-display grid size-11 place-items-center rounded-[11px] bg-foreground text-titre-m text-background">A</span>}
          <span className="min-w-0 text-left">
            <span className="mono-label block text-encre-3">Arbitre</span>
            {places[ARBITRE] && <span className="block truncate text-corps font-semibold">{places[ARBITRE]}</span>}
          </span>
        </button>
      </div>

      <div className="mt-4 flex items-center gap-1.5 lg:col-span-full lg:row-start-1 lg:mt-0 lg:mb-3 lg:justify-self-end">
        {r && boutonAuto(equipe, "h-12 px-5 text-lecture lg:order-1 lg:h-11 xl:hidden")}
        {!r && resteAuto && (
          <button
            type="button"
            onClick={() => {
              haptique.ajout();
              faire(auto(places, joueurs));
            }}
            className="bouton-secondaire h-12 shrink-0 px-5 text-lecture font-semibold lg:order-1 lg:h-11"
          >
            Compo auto
          </button>
        )}
        <button
          type="button"
          disabled={envoi || (!publiee && !placesPrises(places).length)}
          onClick={() => void publier()}
          className={cn("h-12 min-w-0 flex-1 truncate px-4 text-lecture font-semibold disabled:opacity-40 lg:order-2 lg:h-11 lg:px-7", enLigne ? "bouton-secondaire" : "bouton-principal")}
        >
          {enLigne ? "Remettre en brouillon" : publiee ? "Publier la carte" : "Publier"}
        </button>
        <button
          type="button"
          aria-label="Annuler"
          disabled={!passe.length}
          onClick={defaire}
          className="bouton-discret grid size-11 shrink-0 place-items-center text-encre-2 disabled:opacity-30"
        >
          <Undo2 className="size-[18px]" strokeWidth={1.75} />
        </button>
      </div>

      <ChoisirFormation
        open={formation.ouvert}
        onOpenChange={(ouvert) => setFormation((f) => ({ ...f, ouvert }))}
        camp={formation.camp}
        actuelle={formationDe(places, formation.camp)}
        onChoisir={(f) => faire(choisirFormation(places, formation.camp, f))}
      />

      {r && (
        <ChoisirRythme
          open={rythme}
          onOpenChange={setRythme}
          r={r}
          onChoisir={(d) => {
            setTourVoulu(1);
            faire(choisirDecoupe(places, d));
          }}
        />
      )}

      <ConsignesOnze
        open={consignes.ouvert}
        onOpenChange={(ouvert) => {
          setConsignes((l) => ({ ...l, ouvert }));
          // Le joueur suivant qu'on touche se choisit, il ne prend pas sa place.
          if (!ouvert) setChoix(null);
        }}
        places={places}
        cle={consignes.cle}
        onChanger={changer}
      />

      <LiensOnze
        open={liens.ouvert}
        onOpenChange={(ouvert) => {
          setLiens((l) => ({ ...l, ouvert }));
          if (!ouvert) setChoix(null);
        }}
        camp={liens.camp}
        traits={traitsDe(places, liens.camp, lire)}
      />

      <ChoisirJoueurs
        open={chercher}
        onOpenChange={(ouvert) => {
          setChercher(ouvert);
          // Fermé sans choisir : la place ne reste pas armée.
          if (!ouvert) setChoix(null);
        }}
        saison={saison}
        titre={choix && "place" in choix ? direPlace(places, choix.place) : "Ajouter un joueur"}
        places={new Map(placesPrises(places).map(([cle, nom]) => [nom.trim().toLowerCase(), direPlace(places, cle)]))}
        viens={new Set(venus)}
        role={choix && "place" in choix ? roleDeLaPlace(choix.place) : null}
        onChoisir={inviter}
        horsLigue
      />

      <Confirmer
        confirmation={
          enAttente && {
            titre: `Donner ${enAttente.manquent.map(({ nom, role }) => `la carte ${NOM_DU_ROLE[role]} à ${identite.nom(nom)}`).join(" et ")} ?`,
            action: "Donner",
            donne: true,
            faire: async () => {
              haptique.sceau();
              for (const { nom, role } of enAttente.manquent) if (!(await donnerCarte(nom, role))) return;
              // Refait sur la feuille du moment : un autre admin a pu la changer.
              changer(rejouer(places, enAttente.geste));
            },
          }
        }
        onFermer={() => setEnAttente(null)}
      />

      {tenue &&
        createPortal(
          <div aria-hidden className="pointer-events-none fixed top-0 left-0 z-[200] will-change-transform" style={{ transform: `translate(${tenue.x}px, ${tenue.y}px) translate(-50%, -78%) scale(1.15)` }}>
            <span className="flex rounded-[13px] shadow-[0_14px_30px_rgba(0,0,0,0.45)]">
              <CarteDe name={tenue.nom} size={FORMAT_CARTE.petite} inerte />
            </span>
          </div>,
          document.body,
        )}
    </section>
  );
}
