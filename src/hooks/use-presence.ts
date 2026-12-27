"use client";

// Présence à la prochaine journée — la version branchée.
//
// Deux modes, choisis automatiquement :
//   · session vérifiée par le serveur → liste PARTAGÉE : lectures/écritures en
//     base, rafraîchie en temps réel (postgres_changes sur presence et
//     convocations) ;
//   · sinon → repli local (localStorage), comme avant le branchement.
//
// Les écrans ne connaissent que ce hook : la bascule est invisible pour eux.
//
// Aucun dimanche ouvert (Bola, 27/12/2026) : `dimancheOuvert` est faux, tout
// est vide, et les écrans ne montrent ni date ni « Je viens ». Ce hook n'en
// ouvre plus de lui-même : c'est un geste d'admin (convocation-ouverte.ts).
//
// Une réponse donnée est figée (Sabri, 27/10/2026) : le joueur répond une
// fois, « Je viens » ou « Pas dispo », et ne la change plus ni ne la retire
// (components/sfl/reponse-scellee.tsx ; la base le refuse aussi, voir
// supabase/schema.sql, presence). L'admin la corrige, et la feuille de la
// journée passe devant elle.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSeason } from "@/components/sfl/season-provider";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { useSession } from "@/hooks/use-session";
import { listPresence, setPresence, type Reponse } from "@/lib/sfl/presence";
import { activeConvocation, setConvocationTeams } from "@/lib/sfl/saisie/mutations";
import { saisieStore } from "@/lib/sfl/saisie/store";
import { SAISIE_EVENT } from "@/components/sfl/season-provider";
import type { ConvocationTeam } from "@/lib/sfl/saisie/types";
import { CONVOCATION_EVENT } from "@/lib/sfl/convocation-ouverte";
import { ajusterEquipes } from "@/lib/sfl/divisions-equipes";
import { clotureEnMots, dimanchePasse, equipesVisibles, equipesVisiblesPour, joursAvantDimanche, reponsesOuvertes, reponsesOuvertesPour } from "@/lib/sfl/convocation-temps";
import { rewardConvocationReply } from "@/lib/sfl/ballons";
import { NEXT_MATCH } from "@/lib/sfl/data";
import { supabase } from "@/lib/supabase";
import { logActivity } from "@/lib/sfl/activity";
import { isHidden, publicOnly } from "@/lib/sfl/hidden";
import { avecLaFeuille, equipesDeLaFeuille, joueursDeLaFeuille, jourMois, journeeDuJour, remplacantsDe } from "@/lib/sfl/presence-feuille";
import { ordreDArrivee } from "@/lib/sfl/equipes-division";
import { terrainDeJournee } from "@/lib/sfl/saisie/mutations";
import { matchsDeJournee, rendezVousDe, type RendezVous } from "@/lib/sfl/matchs-du-jour";
import { sansSuspendus, suspensionPour } from "@/lib/sfl/cartons";

interface ServerConvocation {
  id: number;
  journee: number;
  jour: string;
  date_label: string;
  heure: string;
  lieu: string;
  effectif: number;
  teams: ConvocationTeam[] | null;
  statut: "ouverte" | "cloturee";
}

interface ServerState {
  /** Le dimanche ouvert ; sinon le dernier fermé, pour son heure et son lieu. */
  convocation: ServerConvocation;
  reponses: Record<string, Reponse>;
  /** L'heure de chaque réponse (ISO) : l'ordre d'arrivée des « Je viens ». */
  quand: Record<string, string>;
}

// Compteur de noms de canaux : chaque abonné temps réel reçoit le sien.
let presenceSeq = 0;

export interface PresenceView {
  /** true = tout le monde voit la même liste (Supabase branché). */
  shared: boolean;
  /** Un admin a ouvert un dimanche, et il n'est pas passé. Faux : rien à montrer, ni date ni réponse. */
  dimancheOuvert: boolean;
  /** La base a répondu : `dimancheOuvert` faux veut bien dire « aucun », pas « pas encore lu ». */
  lu: boolean;
  /** Combien de jours avant ce dimanche (0 = aujourd'hui) ; null sans dimanche ouvert. */
  joursAvant: number | null;
  /** Jusqu'à quand on répond, dit aux joueurs : « vendredi minuit ». */
  cloture: string;
  /** Sa journée ; 0 sans dimanche ouvert. */
  journee: number;
  jour: string;
  heure: string;
  lieu: string;
  effectif: number;
  /**
   * Où et à quelle heure je joue ce dimanche : l'heure, le lieu et le
   * terrain de mon match dès que l'admin a fait les équipes, sinon le
   * premier coup d'envoi et le lieu de la journée ; sans journée ouverte,
   * ceux de la convocation. `heure` et `lieu` restent ceux de la
   * convocation, pour tous.
   */
  rendezVous: RendezVous;
  mine: Reponse | null;
  presents: string[];
  /**
   * Ceux qui ont répondu eux-mêmes « Je viens », sans les joueurs que l'admin
   * a posés sur la feuille (que `presents` compte avec eux) : la pastille
   * verte de leur carte sur le terrain d'un brouillon (24/11/2026).
   */
  jeViens: string[];
  /**
   * Ceux qui ont dit « Je viens » sans être dans une équipe (celles de la
   * feuille, ou celles de la convocation une fois visibles, vendredi 19 h) :
   * les remplaçants. Ils ne sont pas dans `presents` dès que la feuille a ses
   * équipes, mais ne disparaissent plus de la liste.
   */
  remplacants: string[];
  /** `presents` dans l'ordre où les places leur reviennent (equipes-division.ts, ordreDArrivee). */
  ordreDesVenus: string[];
  absents: string[];
  sansReponse: string[];
  /** Vrai de l'ouverture du dimanche au vendredi minuit d'avant — après, la conversation est expirée. */
  reponsesOuvertes: boolean;
  /** Vrai à partir du vendredi 19h d'avant ce dimanche : les équipes composées sont révélées. */
  equipesVisibles: boolean;
  /** Les équipes composées par l'admin (null tant qu'il n'a rien validé). */
  teams: ConvocationTeam[] | null;
  /**
   * Les équipes à montrer aux joueurs : celles de la feuille du dimanche dès
   * que l'admin y a posé des équipes (un ajout à la main y entre, un retiré
   * en sort, lib/sfl/presence-feuille.ts, equipesDeLaFeuille) ; sinon `teams`.
   */
  equipesDuDimanche: ConvocationTeam[] | null;
  /** La convocation en base (public.convocations.id) ; null en local. L'admin y corrige une réponse. */
  convocationId: number | null;
  /**
   * Suspendu pour cette journée (carton rouge, lib/sfl/cartons.ts) : il ne
   * répond pas « Je viens », et l'écran le dit. null sinon, ou levée.
   */
  suspendu: { j: number } | null;
  /**
   * Répondre, une seule fois : « figee » si une réponse existe déjà (ici ou
   * en base), « erreur » si rien n'a pu partir.
   */
  answer: (r: Reponse) => Promise<"ok" | "figee" | "erreur">;
  /** Enregistre les équipes composées (admin seulement, sinon null). */
  saveTeams: ((teams: ConvocationTeam[] | null) => Promise<boolean>) | null;
}

export function usePresence(): PresenceView {
  // Le document stocké : setPresence et les équipes l'écrivent.
  const { saisonLue: saison, journees } = useSeason();
  const { player } = useMyPlayer();
  const session = useSession();
  const serverActive = !!session?.server;

  const [server, setServer] = useState<ServerState | null>(null);
  const [lu, setLu] = useState(false);
  // Recharger la liste à la demande (une réponse refusée par la base).
  const recharger = useRef<() => void>(() => {});

  // L'horloge du rythme hebdomadaire. Nulle au premier rendu (le serveur ne
  // doit pas figer une heure), posée en micro-tâche puis retenue à la minute.
  const [maintenant, setMaintenant] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setMaintenant(new Date());
    Promise.resolve().then(tick);
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, []);
  // Le dimanche ouvert par un admin, tant qu'il n'est pas passé.
  const label = server?.convocation.date_label ?? "";
  const dimancheOuvert = serverActive && server?.convocation.statut === "ouverte" && !(maintenant && dimanchePasse(label, maintenant));
  // Avant la première mesure : réponses ouvertes, équipes cachées — l'état le
  // plus fréquent de la semaine, corrigé à la microseconde où l'horloge tombe.
  const ouvert = maintenant ? (serverActive ? dimancheOuvert && reponsesOuvertesPour(label, maintenant) : reponsesOuvertes(maintenant)) : true;
  const revele = maintenant ? (serverActive ? dimancheOuvert && equipesVisiblesPour(label, maintenant) : equipesVisibles(maintenant)) : false;

  useEffect(() => {
    // Pas de session serveur : rien à charger. L'éventuel `server` d'une
    // session précédente reste en mémoire mais n'est jamais rendu (la vue
    // exige serverActive) — pas besoin d'un setState de nettoyage.
    if (!serverActive) return;
    let cancelled = false;
    const sb = supabase();

    async function load() {
      try {
        // Le dimanche ouvert d'abord (« ouverte » après « cloturee ») ; sans
        // lui, le dernier fermé, pour l'heure et le lieu habituels.
        const { data: convs, error } = await sb
          .from("convocations")
          .select("id, journee, jour, date_label, heure, lieu, effectif, teams, statut")
          .order("statut", { ascending: false })
          .order("id", { ascending: false })
          .limit(1);
        // Une coupure ne retire pas le dimanche de l'écran.
        if (error) return;
        const convocation = (convs?.[0] as ServerConvocation | undefined) ?? null;
        if (convocation?.statut !== "ouverte") {
          if (!cancelled) {
            setServer(convocation && { convocation, reponses: {}, quand: {} });
            setLu(true);
          }
          return;
        }
        const { data: rows, error: refus } = await sb
          .from("presence")
          .select("reponse, updated_at, profiles ( name )")
          .eq("convocation_id", convocation.id);
        // Ni les réponses déjà affichées.
        if (refus) return;
        const reponses: Record<string, Reponse> = {};
        const quand: Record<string, string> = {};
        // Selon l'inférence de la relation, PostgREST renvoie `profiles` comme
        // objet ou comme tableau à un élément : on accepte les deux.
        type Row = { reponse: Reponse; updated_at?: string; profiles: { name: string } | { name: string }[] | null };
        for (const r of (rows ?? []) as unknown as Row[]) {
          const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
          if (prof?.name) reponses[prof.name] = r.reponse;
          if (prof?.name && r.updated_at) quand[prof.name] = r.updated_at;
        }
        if (!cancelled) {
          setServer({ convocation, reponses, quand });
          setLu(true);
        }
      } catch {
        // Base injoignable : l'écran garde ce qu'il savait.
      }
    }

    recharger.current = () => void load();
    load();
    // Un admin vient d'ouvrir ou de retirer un dimanche sur cet appareil.
    window.addEventListener(CONVOCATION_EVENT, load);
    // L'app rouverte, le réseau revenu : un dimanche a pu s'ouvrir ou se
    // retirer entre-temps, et le temps réel ne rejoue pas ce qu'il a manqué.
    const auRetour = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("online", auRetour);
    document.addEventListener("visibilitychange", auRetour);
    // Nom de canal UNIQUE par abonné. supabase-js renvoie le canal existant
    // quand on redemande un nom déjà pris : le deuxième écran qui montait ce
    // hook (l'accueil affiche l'annonce ET le panneau de présence) récupérait
    // un canal déjà souscrit, et son `.on()` levait — tout l'écran tombait.
    let channel: ReturnType<typeof sb.channel> | null = null;
    try {
      channel = sb
        .channel(`sfl-presence-${++presenceSeq}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "presence" }, load)
        .on("postgres_changes", { event: "*", schema: "public", table: "convocations" }, load)
        .subscribe();
    } catch {
      // Sans temps réel, la liste reste juste : elle se recharge à l'ouverture.
    }
    return () => {
      cancelled = true;
      window.removeEventListener(CONVOCATION_EVENT, load);
      window.removeEventListener("online", auRetour);
      document.removeEventListener("visibilitychange", auRetour);
      if (channel) sb.removeChannel(channel);
    };
  }, [serverActive]);

  // Le carton rouge : suspendu pour la journée de cette convocation (levée par l'admin : il joue).
  // Sans la base (session non vérifiée), pareil : un dimanche ouvert, et pas passé.
  const dateLocale = activeConvocation(saison)?.date ?? "";
  const localOuvert = !serverActive && !!dateLocale && !!maintenant && !dimanchePasse(dateLocale, maintenant);
  const dateDeLaConvocation = serverActive ? (dimancheOuvert ? label : "") : localOuvert ? dateLocale : "";
  const jDeLaConvocation = useMemo(() => (dateDeLaConvocation ? numeroDuDimanche(saison, dateDeLaConvocation) : 0), [saison, dateDeLaConvocation]);
  const jSuspendu = useMemo(() => {
    const s = suspensionPour(saison, player.name, jDeLaConvocation);
    return s && !s.levee ? s.j : null;
  }, [saison, player.name, jDeLaConvocation]);

  /* ------------------------------ Repli local ------------------------------ */

  const local = useMemo(
    () => listPresence(saison, publicOnly(saison.roster).map((r) => ({ name: r.name, profil: r.profil }))),
    [saison]
  );
  const localConv = activeConvocation(saison);

  /* ------------------------------- Réponses ------------------------------- */

  const answer = useCallback(
    async (r: Reponse): Promise<"ok" | "figee" | "erreur"> => {
      // Conversation expirée (vendredi minuit) : plus rien ne bouge —
      // sans réponse = non-participation. Sans dimanche ouvert, rien à quoi répondre.
      if (!ouvert || !(serverActive ? dimancheOuvert : localOuvert)) return "erreur";
      // Suspendu (carton rouge) : pas de « Je viens » (l'écran ne le propose pas).
      if (jSuspendu != null && r === "present") return "erreur";
      // +2 Ballons pour avoir répondu — oui ou non — une fois par convocation.
      const convocId = serverActive && server ? server.convocation.id : (activeConvocation(saison)?.id ?? null);
      const recompense = () => {
        if (convocId === null) return;
        // Les Ballons ne s'affichent plus : on garde le compte, sans toast.
        rewardConvocationReply(player.name, `${serverActive ? "s" : "l"}${convocId}`);
      };
      if (serverActive && server) {
        // Déjà répondu (ou posé sur la feuille par l'admin) : figé.
        if (server.reponses[player.name]) return "figee";
        try {
          const sb = supabase();
          const { data: auth } = await sb.auth.getUser();
          const uid = auth.user?.id;
          if (!uid) return "erreur";
          // Une insertion, jamais un upsert : une réponse déjà en base (un
          // autre téléphone, un double toucher) est refusée (23505), pas
          // remplacée.
          const { error } = await sb
            .from("presence")
            .insert({ convocation_id: server.convocation.id, player_id: uid, reponse: r });
          if (error) {
            // Seule la clé en double dit « déjà répondu » : un refus RLS
            // (pas membre) n'est pas une réponse figée.
            if (error.code === "23505" || /duplicate key/i.test(error.message)) {
              recharger.current();
              return "figee";
            }
            return "erreur";
          }
          // Tout de suite à l'écran, sans attendre le temps réel.
          setServer((s) =>
            s && s.convocation.id === server.convocation.id ? { ...s, reponses: { ...s.reponses, [player.name]: r } } : s
          );
          logActivity("presence");
          recompense();
          void ajusterEquipes("reponse", server.convocation.heure);
          return "ok";
        } catch {
          return "erreur";
        }
      }
      const conv = activeConvocation(saison);
      if (conv?.reponses[player.name]) return "figee";
      const ok = setPresence(saison, player.name, r);
      if (ok) recompense();
      return ok ? "ok" : "erreur";
    },
    [serverActive, server, dimancheOuvert, localOuvert, saison, player.name, ouvert, jSuspendu]
  );

  const saveTeams = useCallback(
    async (teams: ConvocationTeam[] | null): Promise<boolean> => {
      // En mode partagé, la vérité vit en base ; en local, dans la saison.
      if (serverActive && server) {
        try {
          const { error } = await supabase()
            .from("convocations")
            .update({ teams })
            .eq("id", server.convocation.id);
          if (error) return false;
        } catch {
          return false;
        }
      }
      // L'écriture part du document entier, jamais de la saison lue (sans brouillons).
      const doc = saisieStore.load();
      const localId = activeConvocation(doc)?.id;
      if (localId !== undefined) {
        saisieStore.save(setConvocationTeams(doc, localId, teams));
        window.dispatchEvent(new Event(SAISIE_EVENT));
      }
      return true;
    },
    [serverActive, server]
  );

  /* -------------------------------- La vue -------------------------------- */

  // Les joueurs que l'admin a posés sur la feuille de ce dimanche viennent :
  // ils comptent avec ceux qui ont dit « Je viens » (lib/sfl/presence-feuille).
  const jDuJour = journeeDuJour(saison, dateDeLaConvocation);
  const feuille = joueursDeLaFeuille(saison, jDuJour);
  const surLaFeuille = feuille.noms.includes(player.name);

  // L'heure, le lieu et le terrain de mon match, quand la journée de ce
  // dimanche est ouverte (lib/sfl/matchs-du-jour) ; sinon ceux de la convocation.
  const rendezVousDuDimanche = (heure: string, lieu: string): RendezVous => {
    const meta = saison.journees.find((m) => m.j === jDuJour);
    if (!meta) return { heure, lieu, match: null, terrain: null };
    const repli = { heure: meta.heure || heure, lieu: terrainDeJournee(saison, meta, lieu) };
    const matchs = matchsDeJournee(journees.find((x) => x.j === jDuJour), saison.terrains ?? [], repli);
    return rendezVousDe(matchs, player.name, repli, lieu);
  };

  // Aucun dimanche ouvert (ou pas encore lu) : rien à montrer. L'heure et le
  // lieu du dernier restent, pour les journées de la Map qui n'ont pas les leurs.
  if (serverActive ? !(server && dimancheOuvert) : !localOuvert) {
    const derniere = serverActive ? server?.convocation : localConv;
    const heure = derniere?.heure ?? NEXT_MATCH.heure;
    const lieu = derniere?.lieu ?? NEXT_MATCH.lieu;
    return {
      shared: serverActive,
      dimancheOuvert: false,
      lu: lu || !serverActive,
      joursAvant: null,
      cloture: "vendredi minuit",
      journee: 0,
      jour: "",
      heure,
      lieu,
      effectif: (serverActive && server?.convocation.effectif) || 10,
      rendezVous: { heure, lieu, match: null, terrain: null },
      mine: null,
      presents: [],
      absents: [],
      sansReponse: [],
      jeViens: [],
      remplacants: [],
      ordreDesVenus: [],
      reponsesOuvertes: false,
      equipesVisibles: false,
      teams: null,
      equipesDuDimanche: null,
      convocationId: null,
      suspendu: null,
      answer,
      saveTeams: null,
    };
  }

  if (serverActive && server) {
    const names = publicOnly(saison.roster).map((r) => ({ name: r.name, actif: r.profil === "Actif" }));
    const rep = server.reponses;
    // Un suspendu (carton rouge) ne vient pas, même s'il l'a dit avant son rouge.
    const jeViens = sansSuspendus(saison, jDeLaConvocation, names.filter((n) => rep[n.name] === "present").map((n) => n.name));
    const reponses = avecLaFeuille(
      {
        presents: jeViens,
        absents: names.filter((n) => rep[n.name] === "absent").map((n) => n.name),
        sansReponse: names.filter((n) => !rep[n.name] && n.actif).map((n) => n.name),
      },
      feuille,
      isHidden
    );
    return {
      shared: true,
      dimancheOuvert: true,
      lu: true,
      joursAvant: maintenant ? joursAvantDimanche(label, maintenant) : null,
      cloture: maintenant ? clotureEnMots(label, maintenant) : "vendredi minuit",
      journee: jDeLaConvocation,
      jour: `${server.convocation.jour} ${server.convocation.date_label}`,
      heure: server.convocation.heure,
      lieu: server.convocation.lieu,
      effectif: server.convocation.effectif,
      rendezVous: rendezVousDuDimanche(server.convocation.heure, server.convocation.lieu),
      mine: surLaFeuille ? "present" : (rep[player.name] ?? null),
      ...reponses,
      jeViens,
      // Un retiré passe remplaçant ; un suspendu (carton rouge) jamais.
      remplacants: sansSuspendus(saison, jDeLaConvocation, remplacantsDe(jeViens, saison, jDuJour, revele ? server.convocation.teams : null, isHidden)),
      ordreDesVenus: ordreDArrivee(reponses.presents, feuille.noms, (n) => server.quand[n]).filter((n) => reponses.presents.includes(n)),
      reponsesOuvertes: ouvert,
      equipesVisibles: revele,
      teams: server.convocation.teams ?? null,
      equipesDuDimanche: equipesDeLaFeuille(saison, jDuJour) ?? server.convocation.teams ?? null,
      convocationId: server.convocation.id,
      suspendu: jSuspendu != null ? { j: jSuspendu } : null,
      answer,
      saveTeams: session?.admin ? saveTeams : null,
    };
  }

  const reponsesLocales = avecLaFeuille(
    { presents: sansSuspendus(saison, jDeLaConvocation, local.presents), absents: local.absents, sansReponse: local.sansReponse },
    feuille,
    isHidden
  );
  return {
    shared: false,
    dimancheOuvert: true,
    lu: true,
    joursAvant: maintenant ? joursAvantDimanche(dateDeLaConvocation, maintenant) : null,
    cloture: maintenant ? clotureEnMots(dateDeLaConvocation, maintenant) : "vendredi minuit",
    journee: jDeLaConvocation,
    jour: localConv ? `${localConv.jour} ${localConv.date}` : `${NEXT_MATCH.jour} ${NEXT_MATCH.date}`,
    heure: localConv?.heure ?? NEXT_MATCH.heure,
    lieu: localConv?.lieu ?? NEXT_MATCH.lieu,
    effectif: 10,
    rendezVous: rendezVousDuDimanche(localConv?.heure ?? NEXT_MATCH.heure, localConv?.lieu ?? NEXT_MATCH.lieu),
    mine: surLaFeuille ? "present" : localConv ? ((localConv.reponses[player.name] as Reponse | undefined) ?? null) : null,
    ...reponsesLocales,
    jeViens: sansSuspendus(saison, jDeLaConvocation, local.presents),
    remplacants: sansSuspendus(saison, jDeLaConvocation, remplacantsDe(local.presents, saison, jDuJour, revele ? (localConv?.teams ?? null) : null, isHidden)),
    ordreDesVenus: ordreDArrivee(reponsesLocales.presents, feuille.noms, () => null).filter((n) => reponsesLocales.presents.includes(n)),
    reponsesOuvertes: ouvert,
    equipesVisibles: revele,
    teams: localConv?.teams ?? null,
    equipesDuDimanche: equipesDeLaFeuille(saison, jDuJour) ?? localConv?.teams ?? null,
    convocationId: null,
    suspendu: jSuspendu != null ? { j: jSuspendu } : null,
    answer,
    saveTeams: session?.admin ? saveTeams : null,
  };
}

/**
 * Le numéro de journée d'une convocation, lu dans la saison : la journée du
 * même dimanche si l'admin l'a déjà ouverte, sinon la suivante. Le numéro
 * stocké en base suit les convocations d'une saison à l'autre (J18 pour la
 * deuxième journée de la saison 1) — il ne sert plus à l'affichage.
 */
function numeroDuDimanche(saison: { journees: { j: number; date: string }[] }, dateLabel: string): number {
  const cle = jourMois(dateLabel);
  const meme = cle ? saison.journees.find((m) => jourMois(m.date) === cle) : undefined;
  return meme?.j ?? Math.max(0, ...saison.journees.map((m) => m.j)) + 1;
}
