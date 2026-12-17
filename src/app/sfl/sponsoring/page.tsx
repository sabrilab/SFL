// La plaquette de sponsoring en ligne, getbola.app/sfl/sponsoring
// (17/12/2026) : la proposition de partenariat de la SFL, envoyée par un lien
// plutôt qu'en PDF. ?pour=<cle> l'adresse à un partenaire (PARTENAIRES, dans
// lib/sfl/page-sponsoring.ts) ; sans clé, la version générale.
//
// Un composant serveur : l'aperçu du lien et tout le texte sont dans le HTML
// servi. Ouverte à tous (lib/sfl/routes-publiques.ts, estPageSponsoring),
// hors des moteurs de recherche (noindex : la page s'envoie à la main). La
// page est dans components/sfl/page-sponsoring/page-sponsoring.tsx.

import type { Metadata } from "next";
import { PageSponsoring } from "@/components/sfl/page-sponsoring/page-sponsoring";
import { METADONNEES_SPONSORING, partenaireDe } from "@/lib/sfl/page-sponsoring";

export const metadata: Metadata = METADONNEES_SPONSORING;

export default async function PageSponsoringRoute({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { pour } = await searchParams;
  return <PageSponsoring partenaire={partenaireDe(pour)} />;
}
