// Création du compte d'un joueur ajouté en cours de saison — SERVEUR, ADMIN.
//
// La table des comptes embarquée dans l'app est figée à la compilation : un
// joueur ajouté à l'effectif depuis l'espace admin n'y figure pas, et n'a donc
// aucun moyen de se connecter. Cette route lui fabrique ses accès et crée son
// compte Supabase, pour que l'admin n'ait rien à faire d'autre que l'ajouter.
//
// Le mot de passe est PROVISOIRE et tiré au hasard (derive.server.ts) : la
// route le rend une seule fois, à l'admin qui le transmet, et la base oblige
// le joueur à en choisir un à lui dès sa connexion (mot_de_passe_a_changer).
// Jusqu'au 22/10/2026 il se déduisait du nom, par l'algorithme que le dépôt
// public montrait à tout le monde.
//
// La création passe par la clé secrète (lib/sfl/serveur-ligue.server.ts),
// comme l'inscription autonome : « Allow new users to sign up » peut rester
// fermé dans Supabase. L'appelant prouve qu'il est admin par son jeton de
// session (« Authorization: Bearer … »).
//
// Un nom déjà porté par un joueur Bola (venu par un parrain, hors de
// l'effectif) est refusé (409) : ce compte n'est peut-être pas celui du
// nouveau joueur. Sauf si l'admin a confirmé que c'est bien lui (`lier`) :
// son compte est alors rattaché (deja), et il passe dans la SFL.

import { NextRequest, NextResponse } from "next/server";
import { identifiantPour, motDePasseProvisoire } from "@/lib/sfl/auth/derive.server";
import { appelant, estAdmin, nomsJoueursBola, serveur } from "@/lib/sfl/serveur-ligue.server";

const email = (user: string) => `${user}@sfl.local`;

export async function POST(req: NextRequest) {
  const sb = serveur();
  if (!sb) return NextResponse.json({ error: "Fermé sur cet environnement." }, { status: 503 });
  const moi = await appelant(sb, req);
  if (!moi) return NextResponse.json({ error: "Session serveur requise." }, { status: 401 });
  if (!(await estAdmin(sb, moi.id))) return NextResponse.json({ error: "Réservé à l'admin." }, { status: 403 });

  const { name, lier } = (await req.json().catch(() => ({}))) as { name?: string; lier?: boolean };
  if (!name?.trim()) return NextResponse.json({ error: "Nom manquant." }, { status: 400 });
  const joueur = name.trim();

  // 1 · Ce joueur a-t-il déjà un compte ? Son mot de passe ne se redonne
  //     plus (personne ne le connaît) : l'admin peut lui en donner un
  //     provisoire, depuis Les accès.
  const { data: existant } = await sb
    .from("profiles")
    .select("id, username")
    .eq("name", joueur)
    .maybeSingle();
  if (existant) {
    // Le compte d'un joueur Bola, hors de l'effectif : sans confirmation de
    // l'admin, ce n'est pas le sien. Répondre « déjà inscrit » donnait son
    // compte, et la SFL, au nouveau venu de l'effectif (28/10/2026).
    if (lier !== true) {
      const bola = await nomsJoueursBola(sb).catch(() => null);
      if (!bola) return NextResponse.json({ error: "Lecture des comptes impossible. Réessaie." }, { status: 500 });
      if ([...bola.values()].includes((existant as { id: string }).id)) {
        return NextResponse.json({ error: "Ce nom est celui d'un joueur Bola. Choisis-en un autre." }, { status: 409 });
      }
    }
    // Un supporter que l'admin fait entrer dans la SFL vient jouer : sans cela,
    // « Je viens » lui resterait fermé. L'accueil lui demande alors sa fiche
    // (lib/sfl/compte.ts). Une base sans la colonne (aperçus) ne bloque rien.
    if (lier === true) {
      await sb.from("profiles").update({ compte: "joueur" }).eq("id", (existant as { id: string }).id).eq("compte", "supporter").then(() => {}, () => {});
    }
    const user = (existant as { username: string }).username.replace(/^@/, "");
    return NextResponse.json({ user, deja: true });
  }

  // 2 · Un identifiant libre : deux joueurs ne peuvent pas partager le leur.
  const { data: tous } = await sb.from("profiles").select("username");
  const pris = new Set(
    ((tous ?? []) as { username: string }[]).map((p) => p.username.replace(/^@/, ""))
  );
  const user = identifiantPour(joueur, pris);
  const password = motDePasseProvisoire();

  // 3 · Création du compte. Le profil naît du trigger (handle_new_user), en
  //     attente comme tout compte neuf : c'est l'admin qui le crée, il est
  //     accepté d'office, et son mot de passe est à changer.
  const { data: cree, error } = await sb.auth.admin.createUser({
    email: email(user),
    password,
    email_confirm: true,
    user_metadata: { name: joueur, username: `@${user}` },
  });
  if (error || !cree.user) {
    return NextResponse.json({ error: error?.message ?? "Création impossible." }, { status: 400 });
  }
  const id = cree.user.id;
  const { error: errValide } = await sb.from("profiles").update({ valide: true }).eq("id", id);
  const { error: errAChanger } = await sb
    .from("mot_de_passe_a_changer")
    .upsert({ user_id: id, motif: "provisoire", depuis: new Date().toISOString() });
  if (errValide || errAChanger) {
    // Un compte à moitié posé ne doit pas rester : on l'efface, l'admin réessaie.
    await sb.auth.admin.deleteUser(id).catch(() => {});
    return NextResponse.json({ error: "Création interrompue. Réessaie." }, { status: 500 });
  }

  return NextResponse.json({ user, password });
}
