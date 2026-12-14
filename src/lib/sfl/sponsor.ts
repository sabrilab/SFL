// Le partenaire de la ligue, en APERÇU seulement (14/12/2026, fil « Créer le
// dossier sponsoring en PDF »). Sabri vend la SFL à des sponsors : le dossier
// montre les vraies captures de l'app avec le logo du sponsor posé là où il
// apparaîtrait (« présenté par » sous l'homme du dimanche, la rubrique des
// Actus et la carte-journée des Matchs).
//
// Rien n'apparaît pour personne tant qu'aucun sponsor n'est signé : le logo
// ne se montre que sur un téléphone qui porte la clé `bola-sponsor-apercu`
// (localStorage) avec l'identifiant d'un sponsor de la liste, ou après une
// ouverture avec `?sponsor=<id>` (qui pose la clé ; `?sponsor=` l'enlève).
// Le jour où un partenaire signe : l'ajouter ici et le désigner dans
// SPONSOR_DE_LA_SAISON, après le « ok » de Sabri.
//
// Les logos sont dans public/sponsors/<id>-noir.png et -blanc.png (le blanc
// sur le mode sombre) : en noir et blanc, comme le reste de l'app.

export type Sponsor = { id: string; nom: string };

export const SPONSORS: Record<string, Sponsor> = {
  "votre-logo": { id: "votre-logo", nom: "Votre logo" },
  // Logo de test dessiné pour le dossier : à remplacer par le vrai.
  "five-drink": { id: "five-drink", nom: "Five Drink" },
};

/** Le sponsor signé de la saison, vu de tous. Aucun pour l'instant. */
export const SPONSOR_DE_LA_SAISON: string | null = null;

export const CLE_APERCU = "bola-sponsor-apercu";

export const logoSponsor = (s: Sponsor, ton: "noir" | "blanc") => `/sponsors/${s.id}-${ton}.png`;

/** Le sponsor à montrer sur ce téléphone, ou null. Côté client seulement. */
export function sponsorAffiche(): Sponsor | null {
  if (typeof window === "undefined") return null;
  try {
    const q = new URLSearchParams(window.location.search);
    if (q.has("sponsor")) {
      const v = q.get("sponsor") ?? "";
      if (SPONSORS[v]) localStorage.setItem(CLE_APERCU, v);
      else localStorage.removeItem(CLE_APERCU);
    }
    const id = localStorage.getItem(CLE_APERCU) ?? SPONSOR_DE_LA_SAISON;
    return (id && SPONSORS[id]) || null;
  } catch {
    return SPONSOR_DE_LA_SAISON ? SPONSORS[SPONSOR_DE_LA_SAISON] ?? null : null;
  }
}
