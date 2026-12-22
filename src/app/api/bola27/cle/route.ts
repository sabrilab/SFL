// La clé PUBLIQUE du pass de Bola 27 (lib/sfl/pass-bola27.server.ts), en JWK : ce qu'on recopie dans le jeu
// (tools/bola27/acces.json, « cle ») pour qu'il vérifie les pass sans appeler l'app. Rien de secret ici.

import { NextResponse } from "next/server";
import { clesPass } from "@/lib/sfl/pass-bola27.server";

export const dynamic = "force-dynamic";

export function GET() {
  const c = clesPass();
  if (!c) return NextResponse.json({ error: "pas branché" }, { status: 503 });
  return NextResponse.json({ cle: c.publique });
}
