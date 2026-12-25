"use client";

// La fiche d'un joueur Bola dans l'onglet Joueurs de l'admin (25/12/2026) :
// quelqu'un qui a son compte sans être dans la SFL. De quoi le reconnaître
// (prénom et nom, pseudo, qui l'a fait venir), lui écrire, et le faire entrer
// dans la SFL avec le compte qu'il a déjà, son poste repris de sa fiche.
//
// Supprimer son compte sert aux doublons et aux comptes d'essai : il part pour
// de bon (/api/comptes/supprimer), après une confirmation qui le nomme.

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Feuille } from "@/components/sfl/admin/journee/ui";
import { Confirmer, type Confirmation } from "@/components/sfl/admin/confirmer";
import { useSaisieAdmin } from "@/hooks/use-saisie-admin";
import { famillePoste, libelleJour, libelleVu } from "@/lib/sfl/admin-joueurs";
import { nomComplet, pseudoDe, type JoueurBola } from "@/lib/sfl/joueurs-bola";
import { haptique } from "@/lib/sfl/haptique";
import { cn } from "@/lib/utils";
import { Ligne, Liste, SURFACE, Tete } from "../ui-admin";
import { appelAdmin, faireEntrer } from "./donnees";

function Donnee({ quoi, valeur, mono }: { quoi: string; valeur: string; mono?: boolean }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3 px-4">
      <span className="shrink-0 text-lecture text-encre-3">{quoi}</span>
      <span className={cn("min-w-0 truncate text-lecture", mono && "font-mono")}>{valeur}</span>
    </div>
  );
}

export function FicheBola({
  joueur,
  vu,
  onOpenChange,
  onFini,
  onChange,
}: {
  /** Le joueur Bola ouvert ; null ferme la feuille. */
  joueur: JoueurBola | null;
  vu?: string;
  onOpenChange: (o: boolean) => void;
  /** C'est fait pour ce joueur : sa fiche se ferme, pas celle qu'on a ouverte entre-temps. */
  onFini: (id: string) => void;
  /** Il est entré dans la SFL, ou son compte est parti : relire. */
  onChange: () => void;
}) {
  const { faire } = useSaisieAdmin();
  const [enCours, setEnCours] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  // La feuille garde son dernier joueur le temps de se refermer.
  const [dernier, setDernier] = useState<JoueurBola | null>(joueur);
  if (joueur && joueur !== dernier) {
    setDernier(joueur);
    setErreur(null);
  }
  const j = joueur ?? dernier;
  if (!j) return null;
  const nom = nomComplet(j);
  const occupe = enCours === j.id;
  const maintenant = new Date();

  async function entrer() {
    if (!j) return;
    setEnCours(j.id);
    setErreur(null);
    const raison = await faireEntrer(j, j.poste ?? "—", faire);
    setEnCours((c) => (c === j.id ? null : c));
    onChange();
    // Son nom dans l'effectif le sort de la liste, et la feuille se ferme : ce qui n'a pas marché se dit par-dessus.
    if (raison) {
      haptique.refus();
      toast.error(raison);
    } else {
      haptique.sceau();
      toast.success(`${nom} est dans la SFL.`);
    }
    onFini(j.id);
  }

  async function supprimer() {
    if (!j) return;
    setEnCours(j.id);
    setErreur(null);
    try {
      const { json } = await appelAdmin("/api/comptes/supprimer", { ids: [j.id] });
      if (!Array.isArray(json.supprimes) || !json.supprimes.includes(j.id)) {
        haptique.refus();
        setErreur(typeof json.error === "string" ? json.error : "Suppression impossible pour l'instant.");
      } else {
        toast.success("Compte supprimé.");
        onChange();
        onFini(j.id);
      }
    } catch {
      setErreur("Serveur injoignable.");
    }
    setEnCours((c) => (c === j.id ? null : c));
  }

  return (
    <>
      <Feuille
        open={!!joueur}
        onOpenChange={onOpenChange}
        titre={nom}
        bas={
          <button
            type="button"
            disabled={occupe}
            onClick={() => void entrer()}
            className="bouton-principal flex h-12 items-center justify-center gap-2 text-lecture font-semibold disabled:opacity-60"
          >
            {occupe && <Loader2 className="size-4 animate-spin" />}
            Faire entrer dans la SFL
          </button>
        }
      >
        <div className="flex flex-col items-center gap-2 pt-1">
          <Tete nom={j.name} cote={78} />
          <span className="text-corps text-encre-3">
            {[j.compte === "supporter" ? "supporter" : j.compte === "staff" ? "staff" : famillePoste(j.poste), vu ? libelleVu(new Date(vu), maintenant) : null].filter(Boolean).join(" · ")}
          </span>
        </div>
        <div className={cn(SURFACE, "divide-y divide-border/60 overflow-hidden")}>
          <Donnee quoi="Identifiant" valeur={pseudoDe(j).slice(1)} mono />
          {j.inscritLe && <Donnee quoi="Compte Bola" valeur={libelleJour("inscrit", new Date(j.inscritLe), maintenant)} />}
          {j.parrain && <Donnee quoi="Parrain" valeur={j.parrain} />}
        </div>
        <Liste>
          <Ligne titre="Lui écrire" href={`/messages/${j.id}`} />
          <Ligne
            titre="Supprimer son compte"
            onClick={() =>
              setConfirmation({
                titre: `Supprimer ${nom} (${pseudoDe(j)}) ?`,
                detail: "Son compte part pour de bon, sans corbeille.",
                action: "Supprimer",
                faire: () => void supprimer(),
              })
            }
          />
        </Liste>
        {erreur && <p className="px-1 text-corps font-medium text-foreground">{erreur}</p>}
      </Feuille>
      <Confirmer confirmation={confirmation} onFermer={() => setConfirmation(null)} />
    </>
  );
}
