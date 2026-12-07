// Les notifications du mode Team sur le téléphone — appelée par l'app juste
// après le geste (lib/sfl/equipes.ts, notifierEquipe) :
//   · invitation : chaque invité pas encore prévenu reçoit « Ilyes t'invite
//     · Sunday Five », une seule fois (equipe_membres.notifie_le). Le doc 13
//     §1.4 (I1) le veut : une invitation, c'est une notification. Jusqu'au
//     23/10, l'invité n'apprenait rien et l'équipe restait bloquée ;
//   · relance : le capitaine (ou le vice) relance un invité, une fois par
//     tranche de 12 h ;
//   · signature : je viens de signer le Règlement ; le capitaine et le vice
//     l'apprennent (« Adil a signé · 3 / 5 »), et toute l'équipe quand la
//     cinquième signature la rend active. Une seule fois par signature.
//   · resultat (24/10) : mon équipe vient de remplir la feuille d'un match ;
//     le capitaine et le vice de l'autre équipe l'apprennent, avec le score,
//     pour confirmer (sans réponse, il vaut 24 h plus tard). Une fois par
//     saisie (equipe_resultats.notifie_le). Depuis le 03/11/2026, les
//     présents des deux équipes doivent coller aussi (le 5 contre 4).
// Depuis le 03/11/2026, l'entraîneur (Ilyes : 7 joueurs + 1 entraîneur) :
// son invitation s'annonce « Ilyes t'invite à entraîner · Sunday Five », le
// capitaine et le vice apprennent sa signature, et les comptes (« 3 / 5 »,
// le cinquième qui rend l'équipe active) ne comptent que les joueurs. Les
// droits suivent la base, geste par geste (peut, lib/sfl/equipes-droits.ts) :
// l'entraîneur invite et relance des joueurs, mais ne saisit ni ne confirme
// jamais une feuille de match. Et un type de plus :
//   · feuille : je viens de déposer la feuille d'avant-match de mon équipe ;
//     les joueurs qui viennent d'y entrer l'apprennent (« Lucien t'a mis sur
//     la feuille · sam. 20:00 »), une fois tant qu'ils y restent
//     (equipe_feuille_joueurs.notifie_le).
// Toucher une invitation ouvre la signature (/bola-team?invitation=id) ;
// sur Android, elle porte aussi ses deux réponses, Oui et Non (Sabri,
// 24/10 : « qu'ils soient quand même contraints de répondre à cette notif :
// oui ou non »). Une feuille ouvre la feuille (/bola-team?feuille=id), le
// reste la page Team. Chaque notification part avec son motif
// (equipe-invitation, equipe-relance, equipe-signature, equipe-active,
// equipe-resultat ; lib/sfl/motifs-notif.ts), rattachée à l'équipe ou au
// match : la base reconnaît seule la réponse attendue (push_effet_equipe,
// push_effet_resultat, supabase/schema.sql).
//
// La route agit avec la clé secrète, donc elle ne croit pas l'appelant sur
// parole : son rôle dans l'équipe et l'état de chaque ligne sont relus ici.
//
// Depuis le 08/11/2026, une session ouverte avec un mot de passe d'origine
// ou provisoire (mot_de_passe_a_changer) ne compte pas : motDePasseChoisi
// (serveur-ligue.server.ts), le verrou seul, sans exiger profiles.valide (un
// joueur Bola garde son droit). Même refus que sans session, avant tout
// envoi, écriture ou appel payant.

import { formatDeDate } from "@/lib/format-date";
import { NextRequest, NextResponse } from "next/server";
import { cleVapid } from "@/lib/server/web-push";
import { prevenir, type Envoi } from "@/lib/server/push-envoi";
import { appelant, motDePasseChoisi, serveur } from "@/lib/sfl/serveur-ligue.server";
import { finInvitation, quandTombe } from "@/lib/sfl/equipes-temps";
import { joue, peut, type Role } from "@/lib/sfl/equipes-droits";
import { coupDEnvoiTeam } from "@/lib/sfl/championnat-team";

export const maxDuration = 30;

type Type = "invitation" | "relance" | "signature" | "resultat" | "feuille";

/** Une relance au plus par tranche de 12 h, pour un même invité. */
const RELANCE = 12 * 3600_000;
/** Une signature ne s'annonce que dans les dix minutes. */
const FRAIS = 10 * 60_000;
/** L'équipe joue à partir de 5 signataires (doc 04 §3). */
const ACTIVE = 5;

interface Ligne {
  joueur: string;
  statut: "invite" | "membre";
  role: Role;
  invite_par: string | null;
  created_at: string;
  signe_le: string | null;
  depart_le?: string | null;
  notifie_le?: string | null;
}

/** Ses droits : son rôle, et rien pendant un préavis d'exclusion (comme equipe_droit). */
const droit = (l: Pick<Ligne, "statut" | "role" | "depart_le"> | undefined, geste: Parameters<typeof peut>[1]) =>
  !!l && l.statut === "membre" && !l.depart_le && peut(l.role, geste);

const couper = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export async function POST(req: NextRequest) {
  const sb = serveur();
  if (!sb) return NextResponse.json({ envoyes: 0, raison: "pas branché" });
  const moi = await appelant(sb, req);
  // Une session ouverte avec un mot de passe d'origine ou provisoire ne compte pas (motDePasseChoisi, 08/11/2026).
  if (!moi || !(await motDePasseChoisi(sb, moi.id))) return NextResponse.json({ error: "Session requise." }, { status: 401 });

  const corps = (await req.json().catch(() => ({}))) as { equipe?: unknown; type?: unknown; joueur?: unknown; defi?: unknown };
  const type = corps.type as Type;
  if (type === "resultat") return resultat(sb, moi.id, Number(corps.defi));
  if (type === "feuille") return feuille(sb, moi.id, Number(corps.defi));
  const id = Number(corps.equipe);
  if (!Number.isInteger(id) || !["invitation", "relance", "signature"].includes(type))
    return NextResponse.json({ error: "Demande inconnue." }, { status: 400 });

  const { data: equipe } = await sb.from("equipes").select("id, nom").eq("id", id).is("dissoute_le", null).maybeSingle();
  if (!equipe) return NextResponse.json({ error: "Équipe inconnue." }, { status: 404 });
  const { data: brutes } = await sb.from("equipe_membres").select("*").eq("equipe_id", id);
  const lignes = (brutes ?? []) as Ligne[];
  // Avant la migration, notifie_le n'existe pas : rien ne se marque.
  const avecColonne = lignes.length === 0 || "notifie_le" in lignes[0];
  const maintenant = Date.now();
  const ici = lignes.find((l) => l.joueur === moi.id);
  const membres = lignes.filter((l) => l.statut === "membre");
  // Les joueurs seuls font l'effectif : l'entraîneur n'y compte pas.
  const joueurs = membres.filter((l) => joue(l.role));

  const { data: profils } = await sb
    .from("profiles")
    .select("id, name, nom_affiche")
    .in("id", [...new Set([moi.id, ...lignes.map((l) => l.joueur), ...lignes.map((l) => l.invite_par).filter((x): x is string => !!x)])]);
  const prenom = (uid: string | null) => {
    const p = ((profils ?? []) as { id: string; name: string; nom_affiche: string | null }[]).find((x) => x.id === uid);
    return (p?.nom_affiche ?? p?.name ?? "Ton capitaine").split(" ")[0];
  };

  const ref = `equipe:${id}`;
  const envois = new Map<string, Envoi>();
  /** Les lignes dont l'avertissement part : notifie_le, pour ne pas le redire. */
  let marquer: string[] = [];

  if (type === "invitation" || type === "relance") {
    if (!droit(ici, "inviter")) return NextResponse.json({ error: "Réservé au capitaine." }, { status: 403 });
    // L'invitation de l'entraîneur est au capitaine seul : la relancer aussi.
    const vivantes = lignes.filter(
      (l) => l.statut === "invite" && finInvitation(l.created_at).getTime() > maintenant && (joue(l.role) || droit(ici, "direction"))
    );
    let cibles: Ligne[];
    if (type === "invitation") {
      cibles = vivantes.filter((l) =>
        avecColonne ? !l.notifie_le : maintenant - new Date(l.created_at).getTime() < 5 * 60_000
      );
    } else {
      const l = vivantes.find((x) => x.joueur === corps.joueur);
      if (!l) return NextResponse.json({ error: "Invitation introuvable ou expirée." }, { status: 404 });
      if (l.notifie_le && maintenant - new Date(l.notifie_le).getTime() < RELANCE)
        return NextResponse.json({ envoyes: 0, tropTot: true });
      cibles = [l];
    }
    const effectif = `${joueurs.length} joueur${joueurs.length > 1 ? "s" : ""}`;
    for (const l of cibles) {
      const qui = prenom(l.invite_par ?? moi.id);
      const coach = l.role === "entraineur";
      envois.set(l.joueur, {
        notif: {
          titre: couper(`${qui} ${type === "relance" ? "t'attend" : coach ? "t'invite à entraîner" : "t'invite"} · ${equipe.nom}`, 60),
          texte: couper(`Bola Team · ${effectif} · jusqu'à ${quandTombe(finInvitation(l.created_at), new Date(maintenant))}`, 180),
          url: `/bola-team?invitation=${id}`,
          tag: `equipe-invitation-${id}`,
          actions: [
            { action: "oui", titre: "Oui", url: `/bola-team?invitation=${id}&reponse=oui` },
            { action: "non", titre: "Non", url: `/bola-team?invitation=${id}&reponse=non` },
          ],
        },
        motif: type === "relance" ? "equipe-relance" : "equipe-invitation",
        ref,
        // Celui que la notification nomme, qui n'est pas toujours le capitaine qui l'envoie.
        de: l.invite_par ?? moi.id,
      });
    }
    marquer = cibles.map((l) => l.joueur);
  } else {
    if (!ici || ici.statut !== "membre" || !ici.signe_le || maintenant - new Date(ici.signe_le).getTime() > FRAIS)
      return NextResponse.json({ error: "Aucune signature récente." }, { status: 403 });
    if (ici.notifie_le && new Date(ici.notifie_le).getTime() >= new Date(ici.signe_le).getTime())
      return NextResponse.json({ envoyes: 0 });
    const qui = prenom(moi.id);
    // Mon rang parmi les joueurs signataires : le cinquième rend l'équipe active. L'entraîneur n'a pas de rang.
    const rang = joue(ici.role) ? joueurs.filter((l) => l.signe_le && l.signe_le <= ici.signe_le!).length : 0;
    const tag = `equipe-${id}-effectif`;
    if (rang === ACTIVE) {
      for (const l of membres)
        if (l.joueur !== moi.id)
          envois.set(l.joueur, {
            notif: {
              titre: couper(`${equipe.nom} est active`, 60),
              texte: `${qui} a signé le Règlement Team. ${ACTIVE} joueurs.`,
              url: "/bola-team",
              tag,
            },
            motif: "equipe-active",
            ref,
          });
    } else {
      const n = joueurs.length;
      // Prévenus : qui invite (le capitaine, le vice, l'entraîneur).
      for (const l of membres)
        if (l.joueur !== moi.id && droit(l, "inviter"))
          envois.set(l.joueur, {
            notif: {
              titre: couper(`${qui} a signé · ${equipe.nom}`, 60),
              texte: !joue(ici.role) ? "Entraîneur" : n < ACTIVE ? `${n} / ${ACTIVE} · Il manque ${ACTIVE - n}` : `${n} / 7`,
              url: "/bola-team",
              tag,
            },
            motif: "equipe-signature",
            ref,
          });
    }
    marquer = [moi.id];
  }

  // Marqué avant l'envoi : un deuxième appel ne prévient personne deux fois.
  if (marquer.length > 0 && avecColonne)
    await sb
      .from("equipe_membres")
      .update({ notifie_le: new Date(maintenant).toISOString() })
      .eq("equipe_id", id)
      .in("joueur", marquer);

  const cle = cleVapid();
  if (!cle || envois.size === 0) return NextResponse.json({ envoyes: 0, prevenus: envois.size });

  const { recus } = await prevenir(sb, cle, envois, { de: moi.id });
  return NextResponse.json({ envoyes: recus.size, prevenus: envois.size });
}

/**
 * La feuille d'un match vient d'être remplie par mon équipe : le capitaine
 * et le vice de l'autre équipe confirment (ou corrigent). Relu ici : mon
 * rôle, ma saisie (fraîche, pas encore annoncée), l'autre équipe.
 */
async function resultat(sb: NonNullable<ReturnType<typeof serveur>>, moi: string, d: number) {
  if (!Number.isInteger(d)) return NextResponse.json({ error: "Demande inconnue." }, { status: 400 });
  const { data: defi } = await sb.from("equipe_defis").select("id, de, a, statut").eq("id", d).maybeSingle();
  if (!defi || defi.statut !== "accepte") return NextResponse.json({ error: "Match inconnu." }, { status: 404 });
  const { data: roles } = await sb
    .from("equipe_membres")
    .select("equipe_id, joueur, statut, role, depart_le")
    .in("equipe_id", [defi.de, defi.a])
    .eq("statut", "membre");
  const lignes = (roles ?? []) as (Pick<Ligne, "joueur" | "statut" | "role" | "depart_le"> & { equipe_id: number })[];
  // La feuille de match : le capitaine et le vice, jamais l'entraîneur.
  const ici = lignes.find((l) => l.joueur === moi && droit(l, "score"));
  if (!ici) return NextResponse.json({ error: "Réservé aux capitaines." }, { status: 403 });
  const mienne = ici.equipe_id;
  const autre = mienne === defi.de ? defi.a : defi.de;
  // Les présents (le 5 contre 4) : sur la base d'avant (une préversion), sans eux.
  type Saisie = { pour: number; contre: number; saisi_le: string; notifie_le: string | null; presents?: number | null; presents_adverses?: number | null };
  const lire = async (equipe: number) => {
    const r = await sb.from("equipe_resultats").select("pour, contre, saisi_le, notifie_le, presents, presents_adverses").eq("defi_id", d).eq("equipe_id", equipe).maybeSingle();
    if (r.error?.code !== "42703") return r.data as Saisie | null;
    return (await sb.from("equipe_resultats").select("pour, contre, saisi_le, notifie_le").eq("defi_id", d).eq("equipe_id", equipe).maybeSingle()).data as Saisie | null;
  };
  const saisie = await lire(mienne);
  if (!saisie || Date.now() - new Date(saisie.saisi_le).getTime() > FRAIS)
    return NextResponse.json({ error: "Aucune saisie récente." }, { status: 403 });
  if (saisie.notifie_le) return NextResponse.json({ envoyes: 0 });
  // L'autre a déjà saisi le même score et les mêmes présents : le match est validé, rien à confirmer.
  const leur = await lire(autre);
  await sb.from("equipe_resultats").update({ notifie_le: new Date().toISOString() }).eq("defi_id", d).eq("equipe_id", mienne);
  const p = (x: number | null | undefined) => x ?? 5;
  if (
    leur &&
    leur.pour === saisie.contre &&
    leur.contre === saisie.pour &&
    p(leur.presents) === p(saisie.presents_adverses) &&
    p(leur.presents_adverses) === p(saisie.presents)
  )
    return NextResponse.json({ envoyes: 0 });

  const { data: noms } = await sb.from("equipes").select("id, nom").in("id", [mienne, autre]);
  const nom = (id: number) => ((noms ?? []) as { id: number; nom: string }[]).find((x) => x.id === id)?.nom ?? "";
  const envois = new Map<string, Envoi>();
  for (const l of lignes)
    if (l.equipe_id === autre && droit(l, "score"))
      envois.set(l.joueur, {
        notif: {
          titre: couper(`${nom(mienne)} ${saisie.pour} – ${saisie.contre} ${nom(autre)}`, 60),
          texte: leur ? "Ta feuille dit un autre score : corrige-la ou garde-la." : "Confirme le score et tes buteurs. Sans réponse, il vaut dans 24 h.",
          url: `/bola-team?feuille=${d}`,
          tag: `equipe-resultat-${d}`,
        },
        motif: "equipe-resultat",
        ref: `defi:${d}`,
      });
  const cle = cleVapid();
  if (!cle || envois.size === 0) return NextResponse.json({ envoyes: 0, prevenus: envois.size });
  const { recus } = await prevenir(sb, cle, envois);
  return NextResponse.json({ envoyes: recus.size, prevenus: envois.size });
}

/**
 * La feuille d'avant-match que je viens de déposer : ceux qui viennent d'y
 * entrer l'apprennent, une fois tant qu'ils y restent. Relu ici : la feuille
 * est la mienne (déposée par moi, à l'instant), le match est programmé.
 */
async function feuille(sb: NonNullable<ReturnType<typeof serveur>>, moi: string, d: number) {
  if (!Number.isInteger(d)) return NextResponse.json({ error: "Demande inconnue." }, { status: 400 });
  const { data: f } = await sb.from("equipe_feuilles").select("equipe_id, deposee_le").eq("defi_id", d).eq("deposee_par", moi).maybeSingle();
  if (!f || Date.now() - new Date(f.deposee_le).getTime() > FRAIS) return NextResponse.json({ error: "Aucune feuille récente." }, { status: 403 });
  const { data: defi } = await sb.from("equipe_defis").select("id, de, a, jour, heure, lieu, statut").eq("id", d).maybeSingle();
  if (!defi || defi.statut !== "accepte") return NextResponse.json({ error: "Match inconnu." }, { status: 404 });
  const { data: lignes } = await sb
    .from("equipe_feuille_joueurs")
    .select("joueur")
    .eq("defi_id", d)
    .eq("equipe_id", f.equipe_id)
    .is("notifie_le", null);
  const nouveaux = ((lignes ?? []) as { joueur: string }[]).map((l) => l.joueur);
  if (nouveaux.length === 0) return NextResponse.json({ envoyes: 0 });
  // Marqué avant l'envoi : un deuxième appel ne prévient personne deux fois.
  await sb.from("equipe_feuille_joueurs").update({ notifie_le: new Date().toISOString() }).eq("defi_id", d).in("joueur", nouveaux);

  const autre = f.equipe_id === defi.de ? defi.a : defi.de;
  const [{ data: noms }, { data: profil }] = await Promise.all([
    sb.from("equipes").select("id, nom").in("id", [f.equipe_id, autre]),
    sb.from("profiles").select("name, nom_affiche").eq("id", moi).maybeSingle(),
  ]);
  const nom = (id: number) => ((noms ?? []) as { id: number; nom: string }[]).find((x) => x.id === id)?.nom ?? "";
  const qui = ((profil?.nom_affiche as string | null) ?? (profil?.name as string | undefined) ?? "Ton entraîneur").split(" ")[0];
  const coup = coupDEnvoiTeam({ jour: defi.jour, heure: String(defi.heure).slice(0, 5) });
  const jour = formatDeDate("fr-FR", { weekday: "short", timeZone: "Europe/Paris" }).format(coup);
  const envois = new Map<string, Envoi>();
  for (const j of nouveaux)
    if (j !== moi)
      envois.set(j, {
        notif: {
          titre: couper(`${qui} t'a mis sur la feuille · ${jour} ${String(defi.heure).slice(0, 5)}`, 60),
          texte: couper(`${nom(f.equipe_id)} – ${nom(autre)} · ${defi.lieu}`, 180),
          url: "/bola-team",
          tag: `equipe-feuille-${d}`,
        },
        motif: "equipe-feuille",
        ref: `defi:${d}`,
      });
  const cle = cleVapid();
  if (!cle || envois.size === 0) return NextResponse.json({ envoyes: 0, prevenus: envois.size });
  const { recus } = await prevenir(sb, cle, envois, { de: moi });
  return NextResponse.json({ envoyes: recus.size, prevenus: envois.size });
}
