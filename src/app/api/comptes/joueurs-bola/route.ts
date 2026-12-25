// Les joueurs Bola — SERVEUR, ADMIN SEUL.
//
// Ceux qui ont un compte sans être dans l'effectif de la SFL : inscrits seuls,
// par un parrain ou par un lien d'équipe. L'onglet Joueurs de l'admin les
// montre (25/12/2026), et « Créer un compte » les propose pendant la frappe :
// créer un second compte à quelqu'un qui en a un, ou donner le sien à un
// nouveau venu du même nom (28/10/2026), ne doit pas arriver sans le savoir.
// C'est aussi ainsi qu'un joueur Bola passe dans la SFL, avec son compte
// (« lier », /api/comptes/creer).
//
// Le prénom et le nom viennent de sa fiche, privée : l'admin seul les lit.

import { NextRequest, NextResponse } from "next/server";
import { appelant, estAdmin, listeJoueursBola, serveur } from "@/lib/sfl/serveur-ligue.server";

export async function POST(req: NextRequest) {
  const sb = serveur();
  if (!sb) return NextResponse.json({ error: "Fermé sur cet environnement." }, { status: 503 });
  const moi = await appelant(sb, req);
  if (!moi) return NextResponse.json({ error: "Session serveur requise." }, { status: 401 });
  if (!(await estAdmin(sb, moi.id))) return NextResponse.json({ error: "Réservé à l'admin." }, { status: 403 });
  try {
    return NextResponse.json({ joueurs: await listeJoueursBola(sb) });
  } catch {
    return NextResponse.json({ error: "Lecture impossible." }, { status: 500 });
  }
}
