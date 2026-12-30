"use client";

// Composer un 11 contre 11 (Bola, 30/12/2026 : « dans l'espace admin […] pour
// les équipes, permets-moi de faire un 11 contre 11 »). Dans l'onglet Journée,
// à la place de la journée, quand son jour est choisi dans la frise.
//
// Le grand terrain (concepts/terrain-onze.tsx), et dessous ceux qui ont dit
// « Je viens » et n'ont pas encore de place. On glisse une carte sur une place
// d'un appui long (use-carte-tenue.ts), ou on touche l'un puis l'autre ; deux
// joueurs l'un sur l'autre s'échangent. « + » va chercher quelqu'un qui n'a
// pas répondu, ou un nom hors de la ligue (un arbitre). « Compo auto » remplit
// ce qui reste, sans déplacer personne (onze.ts, completer).
//
// Tout s'enregistre au geste. Brouillon tant qu'on ne publie pas : la base ne
// le rend qu'aux admins ; ensuite, chaque geste se voit chez les joueurs.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Plus, Undo2 } from "lucide-react";
import { ChoisirJoueurs } from "@/components/sfl/admin/choisir-joueurs";
import { TerrainOnze } from "@/components/sfl/concepts/terrain-onze";
import { CarteDe, FORMAT_CARTE } from "@/components/sfl/mini-carte";
import { useSeason } from "@/components/sfl/season-provider";
import { ecrireFeuille, quandDuConcept, titreDuConcept, type ConceptLu } from "@/lib/sfl/concepts";
import { ovr } from "@/lib/sfl/engine";
import { haptique } from "@/lib/sfl/haptique";
import { completer, direPlace, memesPlaces, placeDe, poser, retirer, type Places } from "@/lib/sfl/onze";
import type { Saison } from "@/lib/sfl/saisie/types";
import { cn } from "@/lib/utils";
import { Etiquette, PastilleEtat } from "./ui";
import { useCarteTenue } from "./use-carte-tenue";

const AUCUNE: Places = {};
const prenom = (nom: string) => nom.split(" ")[0];

/**
 * Les places à l'écran : tout de suite les miennes, puis celles de la base. Les
 * écritures partent l'une après l'autre ; une fois la dernière reçue (ou
 * refusée), la base reprend la main, avec les gestes d'un autre admin.
 */
function usePlaces(c: ConceptLu) {
  const enBase = c.feuille?.places ?? AUCUNE;
  const [miennes, setMiennes] = useState<Places | null>(null);
  const file = useRef<Promise<unknown>>(Promise.resolve());
  const attente = useRef(0);
  const places = miennes ?? enBase;
  const ecrire = (suite: Places) => {
    setMiennes(suite);
    const n = ++attente.current;
    file.current = file.current.then(async () => {
      const refus = await ecrireFeuille(c.id, { places: suite });
      if (refus) toast.error(refus);
      // Le temps que la liste relue arrive : sinon l'ancienne feuille repasserait un instant.
      window.setTimeout(() => n === attente.current && setMiennes(null), refus ? 0 : 1500);
    });
  };
  return { places, ecrire };
}

export function ComposerOnze({ c, saison }: { c: ConceptLu; saison: Pick<Saison, "roster"> }) {
  const { allPlayers } = useSeason();
  const { places, ecrire } = usePlaces(c);
  const [passe, setPasse] = useState<Places[]>([]);
  /** Ce qu'on a touché en premier : un joueur, ou une place libre. */
  const [choix, setChoix] = useState<{ nom: string } | { place: string } | null>(null);
  const [ajouter, setAjouter] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const publiee = !!c.feuille?.publiee;

  const changer = (suite: Places) => {
    setChoix(null);
    if (memesPlaces(suite, places)) return;
    setPasse((l) => [...l.slice(-30), places]);
    ecrire(suite);
  };
  const placer = (nom: string, cle: string) => {
    haptique.ajout();
    changer(poser(places, nom, cle));
  };
  const sortir = (nom: string) => {
    if (!placeDe(places, nom)) return;
    haptique.retrait();
    changer(retirer(places, nom));
  };

  const tenue = useCarteTenue(racine, (nom, cle) => (cle ? placer(nom, cle) : sortir(nom)));

  const nomChoisi = choix && "nom" in choix ? choix.nom : null;
  const placeChoisie = choix && "place" in choix ? choix.place : nomChoisi && placeDe(places, nomChoisi);

  const toucherPlace = (cle: string) => {
    const nom = places[cle];
    if (nomChoisi && nomChoisi !== nom) return placer(nomChoisi, cle);
    if (nom && placeChoisie && placeChoisie !== cle) return placer(nom, placeChoisie);
    haptique.choix();
    setChoix(placeChoisie === cle ? null : nom ? { nom } : { place: cle });
  };
  const toucherJoueur = (nom: string) => {
    if (placeChoisie) return placer(nom, placeChoisie);
    haptique.choix();
    setChoix(nomChoisi === nom ? null : { nom });
  };

  const fiches = useMemo(() => new Map(saison.roster.map((r) => [r.name, r.poste])), [saison.roster]);
  const notes = useMemo(() => new Map(allPlayers.map((p) => [p.name, ovr(p.stats)])), [allPlayers]);
  const auto = (l: Places, noms: string[]) => completer(l, noms.map((nom) => ({ nom, note: notes.get(nom), poste: fiches.get(nom) })));
  const venus = c.joueurs.filter((j) => j.reponse === "present").map((j) => j.name);
  const aPlacer = venus.filter((nom) => !placeDe(places, nom));
  const pris = useMemo(() => new Map(Object.entries(places).map(([cle, nom]) => [nom.trim().toLowerCase(), direPlace(cle)])), [places]);

  /** Quelqu'un qui n'a pas répondu : à la place choisie, sinon à la première libre. */
  const inviter = (nom: string) => {
    if (placeChoisie) return placer(nom, placeChoisie);
    haptique.ajout();
    changer(auto(places, [nom]));
  };

  const publier = async (oui: boolean) => {
    setEnvoi(true);
    const refus = await ecrireFeuille(c.id, { publiee: oui });
    setEnvoi(false);
    if (refus) {
      haptique.refus();
      return void toast.error(refus);
    }
    haptique.sceau();
    toast.success(oui ? "Équipes publiées." : "Équipes retirées, encore en brouillon.");
  };

  // Un toucher dans le vide lâche le choix.
  useEffect(() => {
    if (!choix || ajouter) return;
    const ailleurs = (e: PointerEvent) => !racine.current?.contains(e.target as Node) && setChoix(null);
    document.addEventListener("pointerdown", ailleurs);
    return () => document.removeEventListener("pointerdown", ailleurs);
  }, [choix, ajouter]);

  const gestes = (
    <div className="flex items-center gap-1">
      {aPlacer.length > 0 && (
        <button
          type="button"
          onClick={() => {
            haptique.ajout();
            changer(auto(places, venus));
          }}
          className="bouton-secondaire h-12 shrink-0 px-5 text-lecture font-semibold"
        >
          Compo auto
        </button>
      )}
      <button
        type="button"
        disabled={envoi || (!publiee && !Object.keys(places).length)}
        onClick={() => void publier(!publiee)}
        className={cn("h-12 min-w-0 flex-1 truncate px-4 text-lecture font-semibold disabled:opacity-40", publiee ? "bouton-secondaire" : "bouton-principal")}
      >
        {publiee ? "Remettre en brouillon" : aPlacer.length ? "Publier" : "Publier les équipes"}
      </button>
      <button
        type="button"
        aria-label="Annuler"
        disabled={!passe.length}
        onClick={() => {
          haptique.retrait();
          setChoix(null);
          ecrire(passe[passe.length - 1]);
          setPasse((l) => l.slice(0, -1));
        }}
        className="bouton-discret grid size-11 shrink-0 place-items-center text-encre-2 disabled:opacity-30"
      >
        <Undo2 className="size-[18px]" strokeWidth={1.75} />
      </button>
    </div>
  );

  return (
    <>
      <section ref={racine} className={cn("rounded-[28px] p-4 select-none lg:grid lg:grid-cols-[440px_minmax(0,1fr)] lg:gap-x-10 lg:p-6", publiee ? "glass" : "border-[1.5px] border-dashed border-foreground/30")}>
        <div className="mb-4 flex items-center gap-3 lg:col-span-2">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-lecture font-semibold">{titreDuConcept(c)}</span>
            <Link href="/map" className="truncate text-corps text-encre-3">
              {[quandDuConcept(c), c.lieu ?? "Lieu à venir"].join(" · ")}
            </Link>
          </span>
          <PastilleEtat etat={publiee ? "en-ligne" : "brouillon"} />
        </div>

        <TerrainOnze places={places} composer={{ onToucher: toucherPlace, choisie: placeChoisie, survol: tenue?.place || null }} />

        <div className="mt-4 flex min-h-[132px] flex-col gap-3 lg:mt-0">
          <div className="flex h-8 items-center justify-between gap-3">
            <Etiquette>Je viens · {aPlacer.length ? `${aPlacer.length} à placer` : venus.length}</Etiquette>
            {nomChoisi && placeDe(places, nomChoisi) && (
              <button type="button" onClick={() => sortir(nomChoisi)} className="bouton-secondaire h-8 px-3.5 text-corps font-semibold">
                Retirer {prenom(nomChoisi)}
              </button>
            )}
          </div>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:flex-wrap lg:gap-3 [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              aria-label="Ajouter quelqu'un"
              onClick={() => {
                haptique.choix();
                setAjouter(true);
              }}
              className="mx-0.5 mt-0.5 flex size-[49px] shrink-0 items-center justify-center rounded-[13px] border-[1.5px] border-dashed border-foreground/35 text-encre-2"
            >
              <Plus className="size-5" />
            </button>
            {aPlacer.map((nom) => (
              <button
                key={nom}
                type="button"
                draggable={false}
                data-nom={nom}
                aria-pressed={nomChoisi === nom}
                onClick={() => toucherJoueur(nom)}
                className={cn("flex shrink-0 flex-col items-center gap-1 [-webkit-touch-callout:none] [&_img]:pointer-events-none", tenue?.nom === nom && "opacity-25")}
              >
                <span className={cn("rounded-[13px] p-[2px]", nomChoisi === nom && "ring-2 ring-foreground")}>
                  <CarteDe name={nom} size={FORMAT_CARTE.petite} inerte />
                </span>
                <span className="mono-label max-w-[60px] truncate text-micro text-encre-2">{prenom(nom)}</span>
              </button>
            ))}
          </div>
          <div className="mt-auto hidden max-w-[440px] lg:block">{gestes}</div>
        </div>
      </section>

      <div className="publier-admin fixed inset-x-0 z-[35] lg:hidden" style={{ bottom: "calc(var(--admin-barre, 0px) + 12px)" }}>
        <div className="mx-auto max-w-[600px] px-5">{gestes}</div>
      </div>

      <ChoisirJoueurs
        open={ajouter}
        onOpenChange={setAjouter}
        saison={saison}
        titre={choix && "place" in choix ? direPlace(choix.place) : "Ajouter quelqu'un"}
        places={pris}
        viens={new Set(venus)}
        onChoisir={inviter}
        horsLigue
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
    </>
  );
}
