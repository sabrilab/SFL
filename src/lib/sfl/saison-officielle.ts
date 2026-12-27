// La saison officielle, et le dimanche que le lundi matin ouvre tout seul.
//
// Bola, 27/12/2026 : « Le mois de janvier, pour la SFL, il n'y aura pas de
// match. […] À partir du 7 février, on reprend la SFL en ligue. […] Tu
// pourras, chaque semaine, préparer les dimanches, sans que l'admin ait à
// ouvrir. » Et le 10/12 : une saison, c'est 16 journées.
//
// L'ouverture automatique d'avant n'avait pas de fin : elle a créé une « J13 »
// après la J12, la dernière. Celle-ci s'arrête avec la saison. Pour la
// prochaine, changer SAISON_OFFICIELLE.
//
// Pur : aucune lecture de base, aucune horloge à lui. Appelé par
// api/convocation/cron ; vérifié par tools/convocation-check.ts.

import { CONVOCATION_VALABLE_MS, cleDimanche, dimanchePasse, labelDateFr, prochainDimanche } from "./convocation-temps";
import { memeDate, terrainDeJournee } from "./saisie/mutations";
import type { Saison } from "./saisie/types";

/** Le premier dimanche (AAAA-MM-JJ), et le nombre de journées : une par semaine. */
export const SAISON_OFFICIELLE = { du: "2027-02-07", journees: 16 } as const;

/** L'heure de la ligue quand aucune journée ne la dit. */
const HEURE_LIGUE = "12h30";

export interface LigneConvocation {
  date_label: string;
  statut: string;
  created_at: string | Date;
}

/** Le dernier dimanche de la saison (AAAA-MM-JJ). */
export function dernierDimanche(): string {
  const d = new Date(`${SAISON_OFFICIELLE.du}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7 * (SAISON_OFFICIELLE.journees - 1));
  return d.toISOString().slice(0, 10);
}

/**
 * Le dimanche à ouvrir ce matin (« 7 février »), ou null : hors saison ; déjà
 * ouvert, ou retiré par un admin (on ne revient pas dessus) ; ou un autre
 * dimanche à venir est ouvert (un admin l'a choisi, un seul à la fois).
 */
export function dimancheAOuvrir(lignes: LigneConvocation[], maintenant: Date): string | null {
  const dimanche = prochainDimanche(maintenant);
  const cle = cleDimanche(dimanche);
  if (cle < SAISON_OFFICIELLE.du || cle > dernierDimanche()) return null;
  const label = labelDateFr(dimanche);
  const recente = (l: LigneConvocation) => maintenant.getTime() - new Date(l.created_at).getTime() < CONVOCATION_VALABLE_MS;
  if (lignes.some((l) => l.date_label === label && recente(l))) return null;
  if (lignes.some((l) => l.statut === "ouverte" && !dimanchePasse(l.date_label, maintenant))) return null;
  return label;
}

/**
 * Son heure et son lieu : ceux de sa journée si l'admin l'a préparée ; sinon
 * l'heure de la dernière journée, sur le terrain habituel de la ligue (pas
 * celui de la dernière convocation : la finale s'est jouée à Péronne).
 */
export function rendezVousDuDimanche(saison: Saison | null, label: string): { heure: string; lieu: string } {
  const journees = [...(saison?.journees ?? [])].sort((a, b) => b.j - a.j);
  const propre = journees.find((m) => memeDate(m.date, label));
  return {
    heure: propre?.heure || journees[0]?.heure || HEURE_LIGUE,
    lieu: (saison && terrainDeJournee(saison, propre ?? {})?.nom) || "Hippodrome de Marcq",
  };
}
