// Le code du live (vote du public, lib/sfl/vote-public.ts) : quatre chiffres par journée, tirés
// de la clé secrète du serveur. L'admin le lit dans Admin → Journée et le pose sur le live Twitch ;
// le spectateur le tape pour voter « En live ». Personne d'autre ne peut le calculer.
//
// SERVEUR UNIQUEMENT.

import { createHmac } from "node:crypto";

const SECRET = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export function codeDuLive(saison: number, j: number): string | null {
  if (!SECRET) return null;
  const h = createHmac("sha256", SECRET).update(`live:${saison}:${j}`).digest();
  return String(h.readUInt32BE(0) % 10000).padStart(4, "0");
}
