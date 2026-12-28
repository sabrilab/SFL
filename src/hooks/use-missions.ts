"use client";

// Les missions du dimanche côté écrans (lib/sfl/missions.ts) : le dimanche en
// cours, mes trois missions avec ma réponse et leur verdict, les missions
// acceptées de toute la ligue (les Contrats en jeu des Actus), les duels
// acceptés des deux côtés, et mon XP. Les réponses se chargent une fois et
// suivent la base en temps réel, quel que soit le nombre d'écrans qui les
// lisent.
//
// L'XP de toute la ligue se calcule une seule fois pour l'app
// (XpLigueProvider, xp-ligue.tsx) : mon XP, celui d'un profil et le rang de
// chacun (B, A, S) le lisent sans recalculer, autant de cartes qu'il y ait.
// Les XP S (lib/sfl/xp-s.ts) sortent du même calcul (journalCompletAvecS) :
// useXpS les lit, au plus haut avec le dernier bilan du serveur quand le
// calcul de l'appareil est incomplet.
// Une journée en suspens (saisie/suspens.ts) est en phase « a-rattraper »
// passé son coup d'envoi (phaseDeJournee, pronos.ts) : ni verdict ni XP.

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { useSeason } from "@/components/sfl/season-provider";
import { useFelicitations } from "@/hooks/use-felicitations";
import { useIsClient } from "@/hooks/use-is-client";
import { useSession } from "@/hooks/use-session";
import { useListePronos } from "@/hooks/use-liste-pronos";
import { useRecrues } from "@/hooks/use-recrues";
import { useVotes } from "@/hooks/use-votes";
import { HORLOGE_EVENT, maintenantMs } from "@/lib/sfl/horloge";
import { phaseDeJournee, type PhaseFlair } from "@/lib/sfl/pronos";
import {
  aJoue,
  bilanDe,
  classementNiveau,
  cranDe,
  CRANS,
  dimancheEnCours,
  engagementsDe,
  juger,
  paliersDe,
  rangsDesJoueurs,
  reponseDe,
  risqueDe,
  signesContre,
  verdictFinal,
  XP_DIMANCHE,
  XP_PARFAIT,
  type BilanXp,
  type Creneau,
  type DimancheMissions,
  type Duel,
  type Engagement,
  type LigneXp,
  type Mission,
  type RangJoueur,
  type Reponse,
  type Verdict,
} from "@/lib/sfl/missions";
import {
  APERCU_MISSIONS,
  chargerReponses,
  MISSIONS_EVENT,
  repondreMission,
  reponsesChargees,
  reponsesDemo,
  reponsesEnMemoire,
} from "@/lib/sfl/missions-reponses";
import { publicationEnAttente } from "@/lib/sfl/saisie/sync";
import { bilanAffiche, parNom, xpSAffiche } from "@/lib/sfl/xp-acquis";
import { useBilanServeur, usePaliersGardes } from "@/hooks/use-bilan-serveur";
import type { RecruesJoueur } from "@/lib/sfl/recrues";
import { journalCompletAvecS } from "@/lib/sfl/xp-calcul";
import { bilanXpS, type JournalXpS, type LigneXpS } from "@/lib/sfl/xp-s";
import { appliquerVotes } from "@/lib/sfl/votes";
import { supabase } from "@/lib/supabase";
import type { Saison } from "@/lib/sfl/saisie/types";
import { EPREUVES_BOLA, type Epreuve } from "@/lib/sfl/passe";
import { saisonsPasseOuvertes } from "@/lib/sfl/saisons-passe";

const AUCUNE: Reponse[] = [];
let abonnes = 0;
let arreter: (() => void) | null = null;
let seq = 0;

function abonner(onChange: () => void) {
  window.addEventListener(MISSIONS_EVENT, onChange);
  return () => window.removeEventListener(MISSIONS_EVENT, onChange);
}

/** Charge les réponses et suit la base : un seul abonnement pour tous les écrans. */
function suivre(depuisLaBase: boolean): () => void {
  abonnes++;
  if (abonnes === 1) {
    const charger = () =>
      chargerReponses(depuisLaBase).catch(() => {
        /* base injoignable : on garde ce qu'on a */
      });
    void charger();
    if (depuisLaBase) {
      const sb = supabase();
      try {
        const canal = sb
          .channel(`sfl-missions-${++seq}`)
          .on("postgres_changes", { event: "*", schema: "public", table: "missions_reponses" }, charger)
          .subscribe();
        arreter = () => void sb.removeChannel(canal);
      } catch {
        // Sans temps réel, les réponses se rechargent à la prochaine ouverture.
      }
    }
  }
  return () => {
    abonnes--;
    if (abonnes === 0) {
      arreter?.();
      arreter = null;
    }
  };
}

function useReponses(): Reponse[] {
  const session = useSession();
  const depuisLaBase = !!session?.server;
  useEffect(() => suivre(depuisLaBase), [depuisLaBase]);
  return useSyncExternalStore(abonner, reponsesEnMemoire, () => AUCUNE);
}

/** L'XP de saison que le compte vitrine reçoit en plus : de quoi passer le dernier palier du passe. */
const XP_VITRINE = 3600;

/**
 * Le compte vitrine (compte-vitrine.ts) a tout, sur son seul écran : à chaque
 * saison, les trois missions de rang S réussies et le trois sur trois de
 * chaque dimanche joué (toutes les épreuves du passe, tous les crans),
 * assez d'XP pour le dernier palier, et le rang S.
 */
function avecVitrineXp(lg: XpLigue, s: Saison, nom: string): XpLigue {
  const lignes: LigneXp[] = [];
  const saisons = [...(s.archives ?? []).map((a) => ({ numero: a.numero, lue: a })), { numero: s.numero ?? 0, lue: s }];
  for (const { numero, lue } of saisons) {
    const jouees = lue.journees.filter((m) => lue.entries.some((e) => e.j === m.j && e.result));
    const dimanches = jouees.length ? jouees : lue.journees.slice(0, 1);
    const part = Math.ceil(XP_VITRINE / Math.max(1, dimanches.length) / 4);
    for (const m of dimanches) {
      for (const creneau of ["contrat", "defi", "ligue"] as const)
        lignes.push({ saison: numero, j: m.j, date: m.date, quoi: `${creneau === "defi" ? "Défi" : creneau === "ligue" ? "Ligue" : "Contrat"} · rang S`, xp: part, mission: { creneau, rang: "S", reussie: true } });
      lignes.push({ saison: numero, j: m.j, date: m.date, quoi: "Trois sur trois", xp: part, parfait: true });
    }
  }
  // Chaque saison du Passe commencée (Givre…) : de quoi la finir aussi, au jour de son début.
  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  for (const sp of saisonsPasseOuvertes(lg.maintenant)) {
    if (!sp.debut) continue;
    const [, m, j] = sp.debut.split("-").map(Number);
    const date = `${j} ${MOIS[m - 1]}`;
    const numero = s.numero ?? 0;
    for (const creneau of ["contrat", "defi", "ligue"] as const)
      lignes.push({ saison: numero, j: 0, date, quoi: `${sp.nom} · rang S`, xp: XP_VITRINE / 4, mission: { creneau, rang: "S", reussie: true } });
    lignes.push({ saison: numero, j: 0, date, quoi: "Trois sur trois", xp: XP_VITRINE / 4, parfait: true });
  }
  const avant = lg.journal.get(nom) ?? { lignes: [], reussies: 0 };
  const journal = new Map(lg.journal);
  journal.set(nom, { lignes: [...avant.lignes, ...lignes], reussies: Math.max(avant.reussies, CRANS[CRANS.length - 1]) });
  const xp = journal.get(nom)!.lignes.reduce((a, l) => a + l.xp, 0);
  const rangs = new Map(lg.rangs);
  const sur = Math.max(1, ...[...lg.rangs.values()].map((r) => r.sur));
  rangs.set(nom, { rang: "S", place: 1, xp, sur, suivant: null });
  const surLesCartes = cartesDe(journal, rangs, lg.recrues, lg.bola, lg.maintenant);
  return { ...lg, journal, rangs, surLesCartes };
}

/**
 * Ce que l'XP pose sur les cartes, en JSON : [nom, rang, paliers atteints par
 * saison du Passe, cran, recrues actives, numéro de Fondateur][]
 * (use-habillage.ts, lireCartesXp).
 */
function cartesDe(
  journal: Map<string, { lignes: LigneXp[]; reussies: number }>,
  rangs: Map<string, RangJoueur>,
  recrues: ReadonlyMap<string, RecruesJoueur>,
  bola: string | null,
  maintenant: Date
): string {
  return JSON.stringify(
    [...journal].map(([n, x]) => {
      const r = recrues.get(n);
      return [n, rangs.get(n)?.rang ?? null, paliersDe(journal, n, maintenant, epreuvesDe(n, bola)), cranDe(x.reussies), r?.actives ?? 0, r?.fondateur ?? null];
    })
  );
}

/** Les épreuves du passe de ce joueur : celles d'un joueur Bola pour moi si je joue en Bola, sinon celles de la SFL. */
const epreuvesDe = (nom: string, bola: string | null): readonly Epreuve[] | undefined => (bola && nom === bola ? EPREUVES_BOLA : undefined);

/**
 * L'heure, à la minute : le coup d'envoi et la révélation se voient sans
 * recharger. Celle du serveur (horloge.ts), recalée dès qu'une mesure la
 * corrige, à chaque minute ronde (19 h se voit à 19 h 00), et au retour dans
 * l'app : en veille, les minuteurs dorment.
 */
export function useMaintenant(): Date {
  const [t, setT] = useState(() => maintenantMs());
  useEffect(() => {
    let id = 0;
    const tic = () => {
      setT(maintenantMs());
      window.clearTimeout(id);
      id = window.setTimeout(tic, 60_000 - (maintenantMs() % 60_000) + 50);
    };
    id = window.setTimeout(tic, 60_000 - (maintenantMs() % 60_000) + 50);
    const auRetour = () => document.visibilityState === "visible" && tic();
    window.addEventListener(HORLOGE_EVENT, tic);
    document.addEventListener("visibilitychange", auRetour);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener(HORLOGE_EVENT, tic);
      document.removeEventListener("visibilitychange", auRetour);
    };
  }, []);
  return useMemo(() => new Date(t), [t]);
}

/**
 * La saison telle qu'on la juge : les élus des votes fermés posés sur les
 * lignes. Les missions se TIRENT aussi sur elle (rivaux, « passe devant »,
 * record) : tirées sur la saison brute, elles ne visaient pas les joueurs du
 * classement affiché, et le journal d'XP, qui les retire sur la saison jugée,
 * pouvait rejeter un contrat montré réussi (27/10). Le provider pose déjà les
 * votes (useSeason().saison, la vue figée) ; ceci les rejuge à la minute, pour la révélation.
 */
export function useSaisonJugee(maintenant: Date) {
  const { saison, journees } = useSeason();
  const votes = useVotes();
  const jugee = useMemo(() => appliquerVotes(saison, journees, votes, maintenant), [saison, journees, votes, maintenant]);
  return { saison, jugee, votes };
}

/**
 * Avant le coup d'envoi, jusqu'à la révélation (finDuJour), puis fini ; une
 * journée en suspens, passé son coup d'envoi : « a-rattraper » (ni verdict
 * ni XP avant la reprise, saisie/suspens.ts).
 */
function phaseDe(d: DimancheMissions, maintenant: Date): Phase {
  return phaseDeJournee(d, maintenant.getTime());
}

/** Celui dont l'écran montre les missions : moi si je suis sur la feuille ; dans un aperçu, sinon, un joueur de la feuille. */
function vuPar(d: DimancheMissions, me: string): string | null {
  if (d.missions.has(me)) return me;
  return APERCU_MISSIONS ? joueurApercu(d) : null;
}

/**
 * Les réponses telles que les écrans de la ligue les lisent : celles de la
 * base et, dans un aperçu, la ligue simulée autour de celui qu'on regarde.
 * Jamais pour l'XP.
 */
function avecDemo(reponses: Reponse[], d: DimancheMissions, sauf: string | null): Reponse[] {
  const demo = reponsesDemo(d, sauf);
  if (!demo.length) return reponses;
  const meme = (a: Reponse, b: Reponse) =>
    a.saison === b.saison && a.j === b.j && a.mission === b.mission && a.joueur === b.joueur;
  return [...reponses, ...demo.filter((x) => !reponses.some((r) => meme(r, x)))];
}

export interface LigneMission {
  m: Mission;
  /** La réponse retenue : donnée avant le coup d'envoi, pour le même rival. */
  reponse: Reponse | null;
  /** Sur la feuille telle qu'elle est ; définitif une fois la journée finie. */
  verdict: Verdict;
}

export type Phase = PhaseFlair;

export interface MesMissions {
  d: DimancheMissions;
  joueur: string;
  /** Les missions d'un autre joueur, montrées dans un aperçu quand on n'est pas sur la feuille. */
  apercu: boolean;
  lignes: LigneMission[];
  /** Avant le coup d'envoi, jusqu'à la révélation, puis fini. */
  phase: Phase;
  /** Ceux qui ont signé un contrat contre toi, ton rival d'abord. */
  contreMoi: string[];
  /** L'XP de ce dimanche, comme dans le journal : le dimanche joué, les primes des missions réussies, les risques des ratées. */
  xp: number;
  repondre: (creneau: Creneau, reponse: Reponse["reponse"]) => Promise<void>;
}

/** Le joueur dont l'aperçu montre les missions : ?missions=Nom, sinon Bilal, sinon le premier de la feuille. */
function joueurApercu(d: DimancheMissions): string | null {
  let voulu: string | null = null;
  try {
    voulu = new URLSearchParams(window.location.search).get("missions");
  } catch {
    /* hors navigateur */
  }
  for (const n of [voulu, "Bilal"]) if (n && d.missions.has(n)) return n;
  return d.missions.keys().next().value ?? null;
}

/** Mes missions du dimanche en cours ; null sans feuille, ou si je n'y suis pas (hors aperçu). */
export function useMissions(): MesMissions | null {
  const isClient = useIsClient();
  const { me } = useMyPlayer();
  const maintenant = useMaintenant();
  const reponses = useReponses();
  const { jugee, votes } = useSaisonJugee(maintenant);

  const d = useMemo(() => (isClient ? dimancheEnCours(jugee, maintenant) : null), [isClient, jugee, maintenant]);

  return useMemo(() => {
    if (!d) return null;
    const apercu = !d.missions.has(me) && APERCU_MISSIONS;
    const joueur = vuPar(d, me);
    if (!joueur) return null;
    const phase = phaseDe(d, maintenant);
    const lignes = (d.missions.get(joueur) ?? []).map((m) => {
      const v = juger(m, joueur, d, jugee, votes);
      return { m, reponse: reponseDe(reponses, d, joueur, m), verdict: phase === "fini" ? verdictFinal(v, m) : v };
    });
    const contreMoi = signesContre(d, avecDemo(reponses, d, joueur), joueur);
    const acceptees = lignes.filter((l) => l.reponse?.reponse === "acceptee");
    const gagnees = acceptees.filter((l) => l.verdict.etat === "reussie");
    const xp =
      (d.joue && aJoue(jugee, d.j, joueur) ? XP_DIMANCHE : 0) +
      gagnees.reduce((a, l) => a + l.m.xp, 0) -
      acceptees.filter((l) => l.verdict.etat === "ratee").reduce((a, l) => a + risqueDe(l.m), 0) +
      (lignes.length === 3 && gagnees.length === 3 ? XP_PARFAIT : 0);
    const repondre = (creneau: Creneau, reponse: Reponse["reponse"]) => {
      const m = lignes.find((l) => l.m.creneau === creneau)?.m;
      return repondreMission({
        saison: d.saison,
        j: d.j,
        mission: creneau,
        joueur,
        reponse,
        cible: creneau === "contrat" ? (m?.cibles[0] ?? null) : null,
      });
    };
    return { d, joueur, apercu, lignes, phase, contreMoi, xp, repondre };
  }, [d, me, maintenant, jugee, votes, reponses]);
}

/** Un duel où les deux rivaux ont signé l'un contre l'autre. */
export interface FaceAFace {
  duel: Duel;
  noirs: Engagement;
  blancs: Engagement;
}

export interface MissionsDeLaLigue {
  d: DimancheMissions;
  phase: Phase;
  /** Celui que l'écran appelle « toi » (null pour qui n'est pas sur la feuille). */
  moi: string | null;
  /** Les duels signés des deux côtés, les plus grosses primes d'abord. */
  faceAFace: FaceAFace[];
  /** Les autres contrats signés, du rang S au rang B. */
  contrats: Engagement[];
  /** Le défi du dimanche et la ligue, signés. */
  defis: Engagement[];
  ligue: Engagement[];
  /** Toutes les missions signées. */
  total: number;
}

/** Les missions acceptées de toute la ligue, pour le dimanche en cours : les Contrats en jeu des Actus. */
export function useMissionsDeLaLigue(): MissionsDeLaLigue | null {
  const isClient = useIsClient();
  const { me } = useMyPlayer();
  const maintenant = useMaintenant();
  const reponses = useReponses();
  const { jugee, votes } = useSaisonJugee(maintenant);

  const d = useMemo(() => (isClient ? dimancheEnCours(jugee, maintenant) : null), [isClient, jugee, maintenant]);

  return useMemo(() => {
    if (!d) return null;
    const phase = phaseDe(d, maintenant);
    const moi = vuPar(d, me);
    const tout = engagementsDe(d, avecDemo(reponses, d, moi), jugee, votes, phase === "fini");
    const contratDe = new Map(tout.filter((e) => e.m.creneau === "contrat").map((e) => [e.joueur, e]));
    const faceAFace: FaceAFace[] = [];
    for (const duel of d.duels) {
      const noirs = contratDe.get(duel.noirs);
      const blancs = contratDe.get(duel.blancs);
      if (noirs?.m.cibles[0] !== duel.blancs || blancs?.m.cibles[0] !== duel.noirs) continue;
      faceAFace.push({ duel, noirs, blancs });
      contratDe.delete(duel.noirs);
      contratDe.delete(duel.blancs);
    }
    const avant = (n: string) => d.avant.get(n) ?? 0;
    faceAFace.sort((a, b) => b.noirs.m.xp + b.blancs.m.xp - (a.noirs.m.xp + a.blancs.m.xp) || a.duel.terrain - b.duel.terrain);
    const contrats = [...contratDe.values()].sort(
      (a, b) => b.m.xp - a.m.xp || avant(b.joueur) - avant(a.joueur) || a.joueur.localeCompare(b.joueur)
    );
    const parPoints = (a: Engagement, b: Engagement) => avant(b.joueur) - avant(a.joueur) || a.joueur.localeCompare(b.joueur);
    const defis = tout.filter((e) => e.m.creneau === "defi").sort(parPoints);
    const ligue = tout.filter((e) => e.m.creneau === "ligue").sort(parPoints);
    return { d, phase, moi, faceAFace, contrats, defis, ligue, total: tout.length };
  }, [d, me, maintenant, jugee, votes, reponses]);
}

/** Les duels d'une journée acceptés des deux côtés, avant le coup d'envoi. */
export function useDuelsAcceptes(j: number | null | undefined): Duel[] {
  const isClient = useIsClient();
  const { me } = useMyPlayer();
  const maintenant = useMaintenant();
  const reponses = useReponses();
  const { saison } = useSeason();
  return useMemo(() => {
    if (!isClient || j == null) return [];
    const d = dimancheEnCours(saison, maintenant);
    if (!d || d.j !== j) return [];
    const vues = avecDemo(reponses, d, vuPar(d, me));
    const accepte = (joueur: string, cible: string) =>
      vues.some(
        (r) =>
          r.saison === d.saison &&
          r.j === d.j &&
          r.mission === "contrat" &&
          r.joueur === joueur &&
          r.cible === cible &&
          r.reponse === "acceptee" &&
          new Date(r.le).getTime() <= d.coupEnvoi.getTime()
      );
    return d.duels.filter((x) => accepte(x.noirs, x.blancs) && accepte(x.blancs, x.noirs));
  }, [isClient, j, me, saison, maintenant, reponses]);
}

/** L'XP de toute la ligue, calculé une fois pour l'app (XpLigueProvider). */
export interface XpLigue {
  journal: Map<string, { lignes: LigneXp[]; reussies: number }>;
  /** Les XP S de chacun (lib/sfl/xp-s.ts), du même calcul. */
  journalS: JournalXpS;
  /** Le numéro de la saison SFL en cours. */
  saison: number;
  /** L'heure du calcul (à la minute) : elle dit la saison du Passe (saisons-passe.ts). */
  maintenant: Date;
  /** Le rang de chaque joueur classé : S, A ou B selon sa place dans l'XP à vie. */
  rangs: Map<string, RangJoueur>;
  /**
   * Ce que l'XP pose sur les cartes, joueur par joueur, en JSON : [nom, rang,
   * plus haut palier débloqué, cran du cadre][]. Une chaîne, qui ne change
   * que quand l'un d'eux change : les cartes la lisent (CartesXpContext,
   * use-habillage.ts) sans se redessiner à chaque minute de l'horloge. Puis,
   * depuis le 27/10, ses recrues actives et son numéro de Fondateur.
   */
  surLesCartes: string;
  /** Les recrues de chacun (lib/sfl/recrues.ts), par nom. */
  recrues: ReadonlyMap<string, RecruesJoueur>;
  /** Mon nom si je joue en Bola, hors de la SFL : mon passe suit les épreuves Bola (EPREUVES_BOLA). */
  bola: string | null;
  /** Le compte vitrine, s'il est allumé sur ce téléphone (compte-vitrine.ts) : un aperçu, jamais écrit. */
  vitrine?: string | null;
}

export const XpLigueContext = createContext<XpLigue | null>(null);

/**
 * Le calcul, pour XpLigueProvider seulement : le journal de chacun (les
 * dimanches joués, les missions jugées, les félicitations, toutes saisons),
 * puis les rangs. Les félicitations reçues et données y comptent (lib/sfl/
 * felicitations.ts), relues au lancement et au retour sur l'app, et les
 * pronos justes (lib/sfl/pronos.ts).
 */
export function useXpLigueCalcule(): XpLigue | null {
  const isClient = useIsClient();
  const tic = useMaintenant();
  const reponses = useReponses();
  const { allPlayers, vitrine, bola, bolaCarte, revelation } = useSeason();
  // L'heure du calcul : la minute de l'horloge, et l'instant où la vue de la ligue change (la
  // révélation de 19 h, un minuit : le SeasonProvider s'y règle). Contrôle visuel du 02/11 : l'app
  // ouverte à 19 h, la journée revenait tout de suite mais ses XP S (et le Flair, les missions)
  // attendaient le tic suivant de l'horloge, jusqu'à une minute plus tard, et s'annonçaient à part.
  // L'heure du serveur, comme le tic et la vue de la ligue (horloge.ts) : un téléphone à l'heure
  // fausse ne compte ni avant, ni après les autres.
  const maintenant = useMemo(() => {
    void revelation;
    const t = new Date(maintenantMs());
    return t.getTime() - tic.getTime() < 1000 ? tic : t;
  }, [tic, revelation]);
  const { toutes: felicitations } = useFelicitations();
  const pronos = useListePronos();
  const { saison, jugee, votes } = useSaisonJugee(maintenant);
  const { me } = useMyPlayer();
  const { ligue, miennes } = useRecrues();
  return useMemo(() => {
    if (!isClient) return null;
    const { journal, journalS } = journalCompletAvecS({
      jugee,
      reponses,
      votes,
      felicitations,
      pronos,
      ligueRecrues: ligue,
      moi: me ? { nom: me, recrues: miennes } : null,
      bolaCarte,
      maintenant,
    });
    const recrues = new Map(ligue.map((r) => [r.nom, r]));
    const rangs = rangsDesJoueurs(classementNiveau(journal, allPlayers, { pourLeRang: true }));
    const surLesCartes = cartesDe(journal, rangs, recrues, bola, maintenant);
    const lg = { journal, journalS, saison: saison.numero ?? 0, maintenant, rangs, surLesCartes, recrues, bola, vitrine: vitrine?.nom ?? null };
    return vitrine ? avecVitrineXp(lg, saison, vitrine.nom) : lg;
  }, [isClient, jugee, reponses, votes, maintenant, felicitations, pronos, saison, allPlayers, vitrine, ligue, miennes, me, bola, bolaCarte]);
}

/** L'XP de la ligue, tel que l'app l'a calculé (null avant le premier rendu côté client). */
export function useXpLigue(): XpLigue | null {
  return useContext(XpLigueContext);
}

/**
 * Mon XP (ou celui de `nom`) : le niveau à vie et le passe de la saison
 * (masqués compris : chacun voit le sien).
 */
export function useXp(nom?: string): BilanXp | null {
  const { me } = useMyPlayer();
  const lg = useXpLigue();
  const session = useSession();
  const qui = nom ?? me;
  const serveur = useBilanServeur(qui === me ? qui : null);
  const garde = parNom(usePaliersGardes(), qui);
  // Mes réponses aux missions arrivent un instant après l'ouverture : useReponses suit leur chargement.
  useReponses();
  const complet = !!session?.server && reponsesChargees() && !publicationEnAttente();
  return useMemo(() => {
    if (!lg || !qui) return null;
    const b = bilanDe(lg.journal, qui, lg.maintenant, epreuvesDe(qui, lg.bola));
    // Le compte vitrine garde son calcul (un aperçu voulu, sur son seul téléphone).
    if (lg.vitrine === qui) return b;
    // Le palier gardé par le serveur ; un calcul incomplet, au plus haut avec son dernier bilan (xp-acquis.ts).
    return bilanAffiche(b, { complet, serveur, garde });
  }, [lg, qui, complet, serveur, garde]);
}

/** Les XP S d'un joueur telles que l'écran les montre : gagnées à vie, et leurs lignes. */
export interface XpSAffichees {
  /** Gagnées, à vie : le calcul de l'appareil, au plus haut avec le serveur s'il est incomplet. */
  gagne: number;
  /** Le détail, de la plus récente à la plus ancienne (xp-s.ts, bilanXpS). */
  lignes: LigneXpS[];
  /** Le calcul de l'appareil a tout ce qu'il lui faut (session vérifiée, réponses chargées) : l'annonce l'attend. */
  complet: boolean;
}

/**
 * Mes XP S (ou celles de `nom`) : le même journal que le serveur (xp-s.ts),
 * pris au plus haut avec son dernier bilan tant que le calcul de l'appareil
 * est incomplet (xp-acquis.ts, xpSAffiche). Le serveur seul décide d'un
 * achat (ouvrir_pack_xp) ; ce chiffre ne fait que s'afficher.
 */
export function useXpS(nom?: string): XpSAffichees | null {
  const { me } = useMyPlayer();
  const lg = useXpLigue();
  const session = useSession();
  const qui = nom ?? me;
  const serveur = useBilanServeur(qui === me ? qui : null);
  useReponses();
  const complet = !!session?.server && reponsesChargees() && !publicationEnAttente();
  return useMemo(() => {
    if (!lg || !qui) return null;
    const b = bilanXpS(lg.journalS, qui);
    // Le compte vitrine garde son calcul (un aperçu, sur son seul téléphone).
    if (lg.vitrine === qui) return { gagne: b.gagne, lignes: b.lignes, complet: true };
    return { gagne: xpSAffiche(b.gagne, { complet, serveur }), lignes: b.lignes, complet };
  }, [lg, qui, complet, serveur]);
}

/** Le rang d'un joueur (B, A, S) ; null pour un joueur masqué ou inconnu. */
export function useRangXp(nom: string | null | undefined): RangJoueur | null {
  const lg = useXpLigue();
  return (nom && lg?.rangs.get(nom)) || null;
}
