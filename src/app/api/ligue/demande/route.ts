// « Je veux jouer » : un joueur qui n'est pas dans la SFL (venu par un
// parrain, inscrit seul, ou supporter) demande à y entrer. Bola, 17/12 :
// « il peut voir la SFL et tout ça, mais il peut pas dire je viens. Ou alors
// il peut dire je veux jouer […] et ça envoie une notif à l'admin, comme quoi
// quelqu'un veut rentrer dans la SFL. »
//
// La route prévient chaque admin (profiles.is_admin) sur son téléphone ; la
// notification ouvre la conversation privée avec le joueur. L'entrée en SFL
// reste le geste de l'admin (son nom dans l'effectif), rien ne change ici.
//
// Une demande par joueur et par 24 h : la trace de la notification
// (push_envois, motif « demande-sfl », de = le joueur) sert de mémoire, sans
// table de plus. Un joueur déjà dans la SFL, ou un admin, ne prévient personne.
//
// Clé secrète : la route ne croit l'appelant que sur son jeton, et une
// session au mot de passe d'origine ou provisoire ne compte pas
// (motDePasseChoisi, comme les autres routes qui préviennent).

import { NextRequest, NextResponse } from "next/server";
import { cleVapid } from "@/lib/server/web-push";
import { prevenir, type Envoi } from "@/lib/server/push-envoi";
import { appelant, estAdmin, motDePasseChoisi, serveur } from "@/lib/sfl/serveur-ligue.server";
import { joueurSfl } from "@/lib/sfl/parrainage.server";

export const maxDuration = 30;

/** Une demande par joueur sur ce délai. */
const DELAI = 24 * 3600_000;

export async function POST(req: NextRequest) {
  const sb = serveur();
  const cle = cleVapid();
  if (!sb || !cle) return NextResponse.json({ envoyes: 0, raison: "pas branché" });

  const moi = await appelant(sb, req);
  if (!moi || !(await motDePasseChoisi(sb, moi.id))) return NextResponse.json({ error: "Session requise." }, { status: 401 });

  const { data: profil } = await sb.from("profiles").select("name").eq("id", moi.id).maybeSingle();
  const nom = (profil as { name?: string | null } | null)?.name ?? null;
  if (!nom) return NextResponse.json({ envoyes: 0, raison: "sans nom" });
  if (await estAdmin(sb, moi.id)) return NextResponse.json({ envoyes: 0, raison: "admin" });
  if (await joueurSfl(sb, moi.id)) return NextResponse.json({ envoyes: 0, raison: "deja-sfl" });

  const depuis = new Date(Date.now() - DELAI).toISOString();
  const { data: avant } = await sb
    .from("push_envois")
    .select("id")
    .eq("motif", "demande-sfl")
    .eq("de", moi.id)
    .gte("envoyee_le", depuis)
    .limit(1);
  if (avant && avant.length > 0) return NextResponse.json({ envoyes: 0, deja: true });

  const { data: admins } = await sb.from("profiles").select("id").eq("is_admin", true);
  const envois = new Map<string, Envoi>();
  for (const a of (admins ?? []) as { id: string }[]) {
    if (a.id === moi.id) continue;
    envois.set(a.id, {
      motif: "demande-sfl",
      ref: `joueur:${moi.id}`,
      notif: {
        titre: `${nom} veut jouer`,
        texte: `${nom} demande à entrer dans la Sunday Five League.`,
        url: `/messages/${moi.id}`,
        tag: `demande-sfl-${moi.id}`,
      },
    });
  }
  const { recus } = await prevenir(sb, cle, envois, { de: moi.id });
  return NextResponse.json({ envoyes: recus.size });
}
