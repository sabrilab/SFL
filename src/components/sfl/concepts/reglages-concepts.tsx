"use client";

// Les concepts dans les réglages de la Map (admins) : en créer un, sa date,
// son heure, son lieu, le montrer, ouvrir « Je viens ». Chaque champ
// s'enregistre en le quittant, comme les journées au-dessus.

import { useState, type ReactNode } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Nom } from "@/components/sfl/nom";
import { CarteConcept } from "@/components/sfl/concepts/carte-concept";
import {
  creerConcept,
  dimancheSuivant,
  FACES,
  reglerConcept,
  retirerJoueur,
  supprimerConcept,
  type ConceptLu,
  type Face,
  type ReglagesConcept,
} from "@/lib/sfl/concepts";
import type { Terrain } from "@/lib/sfl/saisie/types";

type Lieu = Pick<ReglagesConcept, "lieu" | "adresse" | "lat" | "lng">;
const SANS_LIEU: Lieu = { lieu: null, adresse: null, lat: null, lng: null };
const lieuDe = (t: Pick<Terrain, "nom" | "adresse" | "lat" | "lng">): Lieu => ({ lieu: t.nom, adresse: t.adresse, lat: t.lat, lng: t.lng });

const dire = async (geste: Promise<string | null>, fait: string) => {
  const refus = await geste;
  if (refus) toast.error(refus);
  else toast.success(fait);
};

/** Une autre carte : le nom suit, tant que c'est celui de la carte d'avant. */
const changerDeFace = (c: ConceptLu, face: Face): Partial<ReglagesConcept> => ({ face, ...(face !== "mots" && c.nom === FACES[c.face] && { nom: FACES[face] }) });

export function ReglagesConcepts({
  concepts,
  premier,
  terrains,
  aujourdhui,
  chercher,
}: {
  concepts: ConceptLu[];
  /** Celui dont on vient : en tête. */
  premier?: number;
  terrains: Terrain[];
  /** « 2026-12-27 » : un nouveau concept se propose au dimanche qui vient. */
  aujourdhui: string;
  /** La recherche d'adresse de la Map (app/map/page.tsx, ChercheAdresse). */
  chercher: (bouton: string, onPlacer: (l: Lieu) => void) => ReactNode;
}) {
  // Un concept qu'on vient de créer passe devant ; sinon l'ordre des dates.
  const [cree, setCree] = useState(false);
  const rang = (c: ConceptLu) => (cree ? -c.id : c.id === premier ? 0 : 1);
  return (
    <section className="overflow-hidden rounded-[26px] bg-card">
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          <p className="mono-label text-muted-foreground">Admin · les concepts</p>
          <h2 className="mt-0.5 text-[17px] font-bold tracking-tight">1 contre 1 et autres</h2>
        </div>
        <button
          type="button"
          aria-label="Nouveau concept"
          onClick={() => {
            setCree(true);
            void dire(creerConcept({ face: "1c1", nom: FACES["1c1"], etape: null, jour: dimancheSuivant(aujourdhui), heure: null, ...SANS_LIEU, ouvert: false, reponses: true }), "Créé, encore caché.");
          }}
          className="bouton-principal grid size-9 shrink-0 place-items-center"
        >
          <Plus className="size-4" strokeWidth={3} />
        </button>
      </div>
      <ul>
        {[...concepts].sort((a, b) => rang(a) - rang(b)).map((c) => (
          <Reglage key={c.id} c={c} aujourdhui={aujourdhui} terrains={terrains} chercher={chercher} />
        ))}
      </ul>
    </section>
  );
}

function Reglage({ c, aujourdhui, terrains, chercher }: { c: ConceptLu; aujourdhui: string; terrains: Terrain[]; chercher: (bouton: string, onPlacer: (l: Lieu) => void) => ReactNode }) {
  const [adresse, setAdresse] = useState(false);
  const [retirer, setRetirer] = useState(false);
  const regler = (champs: Partial<ReglagesConcept>, fait: string) => void dire(reglerConcept(c.id, champs), fait);
  const terrain = terrains.find((t) => t.nom === c.lieu);

  const texte = (champ: "nom" | "etape", libelle: string, exemple: string) => (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[12px] text-muted-foreground">{libelle}</span>
      <Input
        key={`${champ}-${c[champ]}`}
        defaultValue={c[champ] ?? ""}
        placeholder={exemple}
        maxLength={24}
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v === (c[champ] ?? "")) return;
          // Le nom ne se vide pas : l'étape, si.
          if (champ === "nom" && !v) return void (e.target.value = c.nom);
          regler({ [champ]: v || null }, "Enregistré.");
        }}
      />
    </label>
  );

  return (
    <li className="flex flex-col gap-3 border-t border-border/60 px-5 py-4">
      <CarteConcept c={c} moi="" />
      <div className="grid grid-cols-2 gap-2">
        {texte("nom", "Nom", "1 contre 1")}
        {texte("etape", "Étape", "La finale")}
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-[12px] text-muted-foreground">Date</span>
          <Input
            key={c.jour}
            type="date"
            min={aujourdhui}
            defaultValue={c.jour}
            onBlur={(e) => {
              const v = e.target.value;
              if (!v || v === c.jour) return;
              // Passé (ou l'an 27, tapé en deux chiffres) : la carte quitterait la Map sans un mot.
              if (v < aujourdhui) {
                e.target.value = c.jour;
                return void toast.error("Choisis un jour à venir.");
              }
              regler({ jour: v }, "Date enregistrée.");
            }}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-[12px] text-muted-foreground">Heure</span>
          <Input
            key={c.heure}
            type="time"
            defaultValue={c.heure?.replace("h", ":") ?? ""}
            onBlur={(e) => {
              // À moitié tapée, le navigateur la rend vide : ne pas effacer l'heure d'avant.
              if (e.target.validity.badInput) return void toast.error("Heure incomplète.");
              const v = e.target.value.slice(0, 5).replace(":", "h") || null;
              if (v !== c.heure) regler({ heure: v }, "Heure enregistrée.");
            }}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-[12px] text-muted-foreground">Lieu</span>
        <select
          value={adresse ? "nouveau" : terrain ? String(terrain.id) : c.lieu ? "garde" : ""}
          onChange={(e) => {
            const v = e.target.value;
            setAdresse(v === "nouveau");
            if (v === "nouveau" || v === "garde") return;
            const t = terrains.find((x) => String(x.id) === v);
            regler(t ? lieuDe(t) : SANS_LIEU, t ? `Au ${t.nom}.` : "Lieu à venir.");
          }}
          className="h-10 rounded-xl border border-input bg-transparent px-3 text-[14px]"
        >
          <option value="">À venir</option>
          {c.lieu && !terrain && <option value="garde">{c.lieu}</option>}
          {terrains.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nom}
            </option>
          ))}
          <option value="nouveau">+ Nouvelle adresse…</option>
        </select>
      </label>
      {adresse &&
        chercher("Placer sur la Map", (l) => {
          setAdresse(false);
          regler(l, `Au ${l.lieu}.`);
        })}
      <label className="flex flex-col gap-1">
        <span className="text-[12px] text-muted-foreground">Carte</span>
        <select value={c.face} onChange={(e) => regler(changerDeFace(c, e.target.value as Face), "Carte changée.")} className="h-10 rounded-xl border border-input bg-transparent px-3 text-[14px]">
          {Object.entries(FACES).map(([face, nom]) => (
            <option key={face} value={face}>
              {nom}
            </option>
          ))}
        </select>
      </label>
      {(
        [
          ["ouvert", "Publié", "Publié pour tous.", "Caché aux joueurs."],
          ["reponses", "« Je viens » ouvert", "« Je viens » est ouvert.", "« Je viens » est fermé."],
        ] as const
      ).map(([champ, libelle, oui, non]) => (
        <label key={champ} className="flex items-center justify-between gap-3 text-[14px] font-semibold">
          {libelle}
          <Switch checked={c[champ]} onCheckedChange={(v) => regler({ [champ]: v }, v ? oui : non)} />
        </label>
      ))}
      {c.joueurs.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {c.joueurs.map((j) => (
            <button
              key={j.name}
              type="button"
              aria-label={`Effacer la réponse de ${j.name}`}
              onClick={() => void dire(retirerJoueur(c.id, j), "Réponse effacée, il peut répondre de nouveau.")}
              className={`flex h-7 items-center gap-1 rounded-full border border-border px-2.5 text-[12.5px] font-semibold ${j.reponse === "absent" ? "text-muted-foreground line-through" : ""}`}
            >
              <Nom n={j.name} /> <X className="size-3" strokeWidth={3} />
            </button>
          ))}
        </div>
      )}
      {/* Deux touchers pour supprimer : les réponses partent avec. */}
      <Button
        variant="ghost"
        onClick={() => (retirer ? void dire(supprimerConcept(c.id), `${c.nom} supprimé.`) : setRetirer(true))}
        onBlur={() => setRetirer(false)}
        className="h-10 gap-2 text-[13px] font-semibold text-destructive"
      >
        <Trash2 className="size-4" /> {retirer ? "Supprimer, réponses comprises" : "Supprimer"}
      </Button>
    </li>
  );
}
