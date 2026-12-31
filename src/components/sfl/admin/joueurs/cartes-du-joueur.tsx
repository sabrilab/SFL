"use client";

// Les cartes d'un joueur, en tête de sa fiche (Bola, 31/12/2026 : « dans
// l'espace admin, côté joueur, lui attribuer une nouvelle carte qui débloquera
// coach. Pareil pour arbitre »). Sa carte au milieu ; de chaque côté, la place
// de la carte Coach et celle de la carte Arbitre (lib/sfl/cartes-role.ts) : la
// toucher la donne, la retoucher la reprend, après confirmation, et libère la
// place qu'elle ouvrait dans un match à venir. Un arbitre de la ligue a déjà
// la sienne : c'est elle qu'on voit au milieu.

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import type { Confirmation } from "@/components/sfl/admin/confirmer";
import { CarteArbitre } from "@/components/sfl/carte-arbitre";
import { CarteRole } from "@/components/sfl/carte-role";
import { FORMAT_CARTE } from "@/components/sfl/mini-carte";
import { useCartesRole } from "@/hooks/use-cartes-role";
import { NOM_DU_ROLE, poserCarteRole, rafraichirCartesRole, roleDeLaPlace, type RoleDeCarte } from "@/lib/sfl/cartes-role";
import { aVenir, changerFeuille, listerConcepts, quandDuConcept, type ConceptLu } from "@/lib/sfl/concepts";
import { haptique } from "@/lib/sfl/haptique";
import { isArbitre } from "@/lib/sfl/hidden";
import { aujourdhuiIso } from "@/lib/sfl/matchs";
import { placeDe, retirer, type Places } from "@/lib/sfl/onze";
import { Tete } from "../ui-admin";

const COTE = Math.round(254 * FORMAT_CARTE.moyenne);

export function CartesDuJoueur({
  nom,
  affiche,
  metier,
  donnable,
  onConfirmer,
}: {
  /** Son nom de saison. */
  nom: string;
  affiche: string;
  /** Sous sa carte : « Milieu », « Arbitre ». */
  metier: string;
  /** Il a un compte où recevoir une carte. */
  donnable: boolean;
  onConfirmer: (c: Confirmation) => void;
}) {
  const cartes = useCartesRole();
  const reduit = useReducedMotion();
  const [concepts, setConcepts] = useState<ConceptLu[]>([]);
  useEffect(() => {
    void rafraichirCartesRole();
    listerConcepts().then(setConcepts, () => {});
  }, [nom]);

  const poser = async (role: RoleDeCarte, donnee: boolean) => {
    const refus = await poserCarteRole(nom, role, donnee);
    if (!refus) return;
    haptique.refus();
    toast.error(refus);
  };
  const reprendre = (role: RoleDeCarte) => {
    const tient = (l: Places) => roleDeLaPlace(placeDe(l, nom)) === role;
    const tenus = aVenir(concepts, aujourdhuiIso(), true).filter((c) => tient(c.feuille?.places ?? {}));
    haptique.choix();
    onConfirmer({
      titre: `Retirer la carte ${NOM_DU_ROLE[role]} à ${affiche} ?`,
      detail: tenus.length ? `Sa place au match du ${tenus.map((c) => quandDuConcept({ ...c, heure: null }, true)).join(" et du ")} se libère.` : undefined,
      action: "Retirer",
      faire: async () => {
        for (const c of tenus) {
          const refus = await changerFeuille(c.id, (l) => (tient(l) ? retirer(l, nom) : l));
          if (refus) return void toast.error(refus);
        }
        haptique.retrait();
        await poser(role, false);
      },
    });
  };

  const colonne = (carte: React.ReactNode, mot: string) => (
    <div className="flex flex-col items-center gap-2" style={{ width: COTE }}>
      {carte}
      <span className="mono-label text-encre-3">{mot}</span>
    </div>
  );
  const place = (role: RoleDeCarte) => {
    const donnee = cartes.a(nom, role);
    return colonne(
      <button
        type="button"
        aria-pressed={donnee}
        aria-label={`${donnee ? "Retirer" : "Donner"} la carte ${NOM_DU_ROLE[role]}`}
        onClick={() => {
          if (donnee) return reprendre(role);
          haptique.sceau();
          void poser(role, true);
        }}
        className="relative grid w-full place-items-center rounded-[6px] border-[1.5px] border-dashed border-foreground/25 text-encre-3 transition-transform active:scale-95"
        style={{ aspectRatio: "1 / 1.617" }}
      >
        <Plus className="size-5" strokeWidth={1.75} aria-hidden />
        <AnimatePresence initial={false}>
          {donnee && (
            <motion.span
              key={nom}
              className="absolute -inset-[1.5px] flex"
              initial={reduit ? false : { opacity: 0, y: -14, rotate: role === "coach" ? -5 : 5, scale: 1.08 }}
              animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, y: reduit ? 0 : -14 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
            >
              <CarteRole nom={nom} role={role} size={FORMAT_CARTE.moyenne} />
            </motion.span>
          )}
        </AnimatePresence>
      </button>,
      NOM_DU_ROLE[role],
    );
  };

  const arbitre = isArbitre(nom);
  return (
    <div className="flex justify-center gap-4">
      {donnable && place("coach")}
      {colonne(arbitre ? <CarteArbitre nom={nom} size={FORMAT_CARTE.moyenne} /> : <Tete nom={nom} cote={COTE} />, metier)}
      {donnable && !arbitre && place("arbitre")}
    </div>
  );
}
