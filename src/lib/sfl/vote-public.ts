// Le vote du public (Bola, 21/12/2026) : « tu peux ajouter la fonctionnalité des votes pour
// quelqu'un du public qui était présent. Et aussi pour les gens […] qui veulent regarder le match via
// Twitch. Je sais pas comment on pourrait faire pour savoir vraiment qu'ils sont là et qu'ils ont vu. »
//
// Le coup de cœur du public : une voix par compte et par journée, pour un joueur de la journée. À
// part du vote des joueurs : il ne change ni les titres ni les points. Votent ceux qui ne jouent
// pas la journée (supporters, joueurs venus par un parrain, membres au repos), et une preuve :
//   · « Au stade » : le téléphone est à moins de PRES_DU_TERRAIN d'un terrain de la journée ;
//   · « En live » : le code affiché sur le live Twitch, que l'admin lit dans Admin → Journée
//     (tiré de la journée côté serveur, vote-public.server.ts) ; sans le live sous les yeux, on
//     ne le connaît pas.
// Ouvert comme le vote des joueurs (vote_ouvert en base). La route api/ligue/vote-public vérifie
// tout et écrit seule (table votes_public, supabase/schema.sql). Fonctions pures : partagées par
// la route et l'écran, jouées par tools/vote-public-check.ts.

import type { Saison, Terrain } from "@/lib/sfl/saisie/types";

/** La distance au terrain sous laquelle on est « au stade » : le terrain, ses abords, le parking. */
export const PRES_DU_TERRAIN = 600;

export type PreuvePublic = "stade" | "live";

/** Les joueurs de la journée : sur la feuille, dans une équipe, présents. */
export function joueursDeLaJournee(saison: Pick<Saison, "entries">, j: number): string[] {
  const noms = new Set<string>();
  for (const e of saison.entries) if (e.j === j && e.team && e.statut === "Présent") noms.add(e.player);
  return [...noms].sort((a, b) => a.localeCompare(b));
}

/** Les joueurs de la journée, équipe par équipe, dans l'ordre de la feuille. */
export function equipesDeLaJournee(saison: Pick<Saison, "entries">, j: number): { equipe: string; joueurs: string[] }[] {
  const par = new Map<string, string[]>();
  for (const e of saison.entries) {
    if (e.j !== j || !e.team || e.statut !== "Présent") continue;
    const l = par.get(e.team) ?? [];
    if (!l.includes(e.player)) l.push(e.player);
    par.set(e.team, l);
  }
  return [...par].map(([equipe, joueurs]) => ({ equipe, joueurs }));
}

/** Les terrains où se joue la journée : le sien, ceux de ses matchs, sinon le terrain habituel. */
export function terrainsDeLaJournee(saison: Pick<Saison, "journees" | "terrains">, j: number): Terrain[] {
  const tous = saison.terrains ?? [];
  const meta = saison.journees.find((m) => m.j === j);
  const ids = new Set<number>();
  if (meta?.terrainId != null) ids.add(meta.terrainId);
  for (const m of meta?.matchsDuJour ?? []) if (m.lieuId != null) ids.add(m.lieuId);
  const nommes = tous.filter((t) => ids.has(t.id));
  if (nommes.length) return nommes;
  const defaut = tous.find((t) => t.defaut) ?? tous[0];
  return defaut ? [defaut] : [];
}

/** La distance entre deux points, en mètres (haversine). */
export function metresEntre(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Est-on au stade ? À moins de PRES_DU_TERRAIN d'un des terrains de la journée. */
export function auStade(terrains: readonly Terrain[], ici: { lat: number; lng: number }): boolean {
  return terrains.some((t) => Number.isFinite(t.lat) && Number.isFinite(t.lng) && metresEntre(t, ici) <= PRES_DU_TERRAIN);
}

/** Le décompte du public, du plus voté au moins voté (à égalité, par nom). */
export function decompterPublic(votes: readonly { candidat: string }[]): { nom: string; voix: number }[] {
  const n = new Map<string, number>();
  for (const v of votes) n.set(v.candidat, (n.get(v.candidat) ?? 0) + 1);
  return [...n].map(([nom, voix]) => ({ nom, voix })).sort((a, b) => b.voix - a.voix || a.nom.localeCompare(b.nom));
}
