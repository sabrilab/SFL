"use client";

// L'admin, d'un coup d'œil (Sabri, 29/10/2026 : « beaucoup plus visuel, dans
// la même démarche que ce qu'on a fait pour les utilisateurs »).
//
// Une seule page : la prochaine journée, dessinée avec les objets des
// joueurs. En haut, la frise des journées (J1 J2 J3 (J4) ┄J5┄) ; puis la
// journée elle-même, en pointillé tant qu'elle est en brouillon, pleine
// ensuite, avec sa pastille d'état (○ BROUILLON, ● EN LIGNE, ◉ EN DIRECT,
// ✓ TERMINÉE) et le segmenté ADMIN · JOUEURS (« Joueurs » : ce que voit la
// ligue en ce moment, par la même fonction que les téléphones). Dedans : la
// convocation (la vraie, en cartes ; « Il manque N » en braise ; tant qu'elle
// n'est pas ouverte, « Ouvrir les Je viens »), les matchs
// un par un sur leur terrain, les remplaçants. En bas, sous le pouce, le
// geste du moment — il n'y en a jamais qu'un (etat-journee.ts) — et ↶ ↷,
// sur une rangée posée au-dessus de la barre admin (refonte du 24/11/2026,
// components/sfl/admin/coquille.tsx ; la page n'a plus ni retour ni ≡).
// Sous les matchs, les outils de la journée, à toute heure (31/10/2026 :
// Sabri ne les trouvait plus derrière ≡) : la Feuille à consulter (lignes,
// points décomposés, alertes) et la Saisie (le direct de toujours), puis
// derrière « Outils » les Votes, les Points d'un joueur et le Carton rouge
// direct (13/11/2026, feuille-carton-rouge.tsx). Sur ordinateur, deux
// colonnes : la journée à gauche ; à droite le geste du moment et la liste
// des outils, Grille comprise. Les « Je viens » de la convocation
// se posent sur les terrains d'un geste (venus-sur-la-feuille.ts) ; sous les
// terrains, ils sont rangés par match et se glissent un par un dans un camp,
// d'un appui long (20/11/2026, bloc-venus.tsx).
// La feuille en direct d'un match tenue par un de ses joueurs (01/11/2026,
// components/sfl/direct) se voit sur son terrain : qui la tient, son score ;
// la toucher l'ouvre, pour la reprendre, la libérer ou la rouvrir.
// Tout le reste de la ligue est dans les onglets Joueurs et Plus, rien n'est perdu.
//
// Le brouillon se compose seul (20/11/2026) : chaque nouveau « Je viens »
// entre sur un terrain sans rien déplacer, et la journée se met en ligne
// d'elle-même le vendredi à 19 h (sa pastille le dit : « en ligne ven. 19:00 »).
// Sur ses terrains, la carte d'un joueur qui a lui-même dit « Je viens » porte
// une pastille verte cochée ; celle d'un joueur posé sans réponse, rien (24/11/2026).
//
// La journée en suspens (Ilyes, 12/11/2026, saisie/suspens.ts) : une fois le
// coup d'envoi passé, « Suspendre » se tient à côté du geste du moment (avant,
// dans Quand et Où, au-dessus de « Supprimer la journée ») ; suspendue, la
// journée porte « ‖ À RATTRAPER » et son motif, son signe ‖ dans la frise, et le
// geste devient « Reprendre la J5 ». Sa grille reste ouverte : rien n'y
// compte tant qu'elle est en suspens.
//
// Un 11 contre 11 à venir (Bola, 30/12/2026, un concept de la Map) a sa case
// jaune et noire au bout de la frise : la choisir met son grand terrain à la
// place de la journée (composer-onze.tsx). Il n'est pas une journée : rien
// d'ici ne le range dans la saison. La page s'ouvre sur lui s'il vient avant la
// journée, sauf si elle est bloquée ; et sur celui de ?onze=, depuis la Map.
//
// Aucune phrase d'aide : la pastille, le pointillé et le libellé de chaque
// bouton (qui dit son résultat) suffisent. Noir et blanc ; la braise ne sert
// qu'à « Il manque N ».

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Ellipsis, Lock, Redo2, Undo2 } from "lucide-react";
import { CarteJournee } from "@/components/sfl/carte-journee";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { useSeason } from "@/components/sfl/season-provider";
import { ChoisirJoueurs } from "@/components/sfl/admin/choisir-joueurs";
import { Confirmer, type Confirmation } from "@/components/sfl/admin/confirmer";
import { AvisReprise, PastilleSynchro, Synchro } from "@/components/sfl/admin/synchro";
import { ResultatsVotes } from "@/components/sfl/admin/resultats-votes";
import { GestesVote } from "@/components/sfl/admin/gestes-vote";
import { VotePublicAdmin } from "@/components/sfl/admin/vote-public-admin";
import { DetailPoints } from "@/components/sfl/admin/detail-points";
import { usePresence } from "@/hooks/use-presence";
import { useSaisieAdmin } from "@/hooks/use-saisie-admin";
import { useFeuillesDirect } from "@/hooks/use-feuilles-direct";
import { useChronosDirect } from "@/hooks/use-chronos-direct";
import { useConcepts } from "@/hooks/use-concepts";
import { useMaintenant } from "@/hooks/use-missions";
import { FeuilleDuMatch } from "@/components/sfl/direct/feuille-du-match";
import { scoreDeLaFeuille } from "@/lib/sfl/feuille-direct";
import { isAdmin } from "@/lib/sfl/admin";
import { aVenir, quandDuConcept } from "@/lib/sfl/concepts";
import { TERRAINS_MAX } from "@/lib/sfl/equipes-division";
import { haptique } from "@/lib/sfl/haptique";
import { fermerDimanche, ouvrirDimanche } from "@/lib/sfl/convocation-ouverte";
import { cleDimanche, dimanchePasse, joursAvantDimanche, reponsesOuvertesPour } from "@/lib/sfl/convocation-temps";
import { dejaPubliee, estBrouillon, jeterBrouillon } from "@/lib/sfl/saisie/brouillon";
import { estEnSuspens, SIGNE_SUSPENS } from "@/lib/sfl/saisie/suspens";
import { computeJournees } from "@/lib/sfl/saisie/engine";
import { choixDEquipe } from "@/lib/sfl/saisie/equipes";
import { placementsDeLaJournee } from "@/lib/sfl/saisie/effectif";
import { etatJournee, gesteDuMoment, prochaineJournee } from "@/lib/sfl/saisie/etat-journee";
import { aLHeure, libelleFinDuVote, libelleRevelation } from "@/lib/sfl/revelation";
import { maintenant as heureDeLaLigue } from "@/lib/sfl/horloge";
import { verifierFeuille } from "@/lib/sfl/saisie/integrite";
import { mvpAutomatique } from "@/lib/sfl/saisie/mvp";
import { addEntry, ajouterMatch, changerEquipeAt, ligneNeuve, matchsDeclares, memeDate, poserEquipes, retirerMatchVide } from "@/lib/sfl/saisie/mutations";
import { appliquerEntreesAuto, entreesAuto, equipesDesVenus, joueursPoses, posesAuto, venusAPlacer, type VenuAPlacer } from "@/lib/sfl/saisie/venus-sur-la-feuille";
import { publicationEnAttente, pullSaison } from "@/lib/sfl/saisie/sync";
import type { Camp } from "@/lib/sfl/saisie/equipes";
import { saisieStore } from "@/lib/sfl/saisie/store";
import type { MatchDuJour } from "@/lib/sfl/saisie/types";
import { cn } from "@/lib/utils";
import { BlocConvocation, FeuilleConvocation, OuvrirConvocation } from "./bloc-convocation";
import { BlocMatchs, matchsVus } from "./bloc-matchs";
import { BlocVenus } from "./bloc-venus";
import { ComposerOnze } from "./composer-onze";
import "@/components/sfl/concepts/concepts.css";
import { FeuilleArbitre } from "./feuille-arbitre";
import { FeuilleCartonRouge } from "./feuille-carton-rouge";
import { FeuilleConsulter } from "./feuille-consulter";
import { FeuilleDirect } from "./feuille-direct";
import { SiffletsDuDirect } from "./chrono-du-match";
import { FeuilleLigne } from "./feuille-ligne";
import { FeuillePreparer } from "./feuille-preparer";
import { compteursEnMots, FeuillePublier, FeuilleRemettre, FeuilleReprendre, FeuilleSuspendre } from "./feuille-publier";
import { FeuilleQuandOu } from "./feuille-quand-ou";
import { Etiquette, Feuille, Pastille, PastilleEtat, Segmente } from "./ui";
import { leverSuspension, suspendusPour } from "@/lib/sfl/cartons";
import { Entete, Ligne, Liste } from "../ui-admin";

/** « ven. 19:00 » : la mise en ligne d'office d'un brouillon (brouillon.ts). */
const aLaMiseEnLigne = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const heureDe = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : null);

export function PageJournee() {
  const { me } = useMyPlayer();
  const admin = useSaisieAdmin();
  const { saison, faire, commit, supprimer, undo, redo, history, future, isClient } = admin;
  const { journees: vuesLigue, divisions } = useSeason();
  const presence = usePresence();
  // L'heure du serveur, à la minute (horloge.ts) : 18 h, 19 h et la journée
  // bloquée se voient sans rouvrir la page.
  const tic = useMaintenant();
  // Relue aussi à chaque changement de la saison : un geste daté de l'instant
  // (« Fermer les votes ») se voit tout de suite, pas à la minute suivante.
  const maintenant = useMemo(() => {
    void tic;
    void saison;
    return heureDeLaLigue();
  }, [tic, saison]);

  const [choix, setChoix] = useState<number | null | undefined>(undefined);
  const j = choix === undefined ? prochaineJournee(saison, maintenant) : choix;
  const meta = j != null ? saison.journees.find((m) => m.j === j) : undefined;
  const [vue, setVue] = useState<"admin" | "joueurs">("admin");
  const [matchCourant, setMatchCourant] = useState(1);

  const [preparer, setPreparer] = useState(false);
  const [quandOu, setQuandOu] = useState<number | null | false>(false);
  const [ligne, setLigne] = useState<number | null>(null);
  /** La partie de la fiche à montrer d'abord (une alerte SFL Time : les honneurs). */
  const [versLigne, setVersLigne] = useState<"honneurs" | null>(null);
  const [publier, setPublier] = useState(false);
  const [remettre, setRemettre] = useState(false);
  const [suspendre, setSuspendre] = useState(false);
  const [reprendre, setReprendre] = useState(false);
  const [enDirect, setEnDirect] = useState(false);
  const [convocation, setConvocation] = useState(false);
  const [arbitre, setArbitre] = useState<number | null>(null);
  const [synchro, setSynchro] = useState(false);
  const [votes, setVotes] = useState(false);
  const [consulter, setConsulter] = useState(false);
  const [points, setPoints] = useState(false);
  const [cartonRouge, setCartonRouge] = useState(false);
  // Sur téléphone, Votes, Points et Carton rouge sont derrière « Outils » (24/11/2026).
  const [outils, setOutils] = useState(false);
  // Une ligne ouverte depuis la Feuille y ramène en se fermant.
  const [retourFeuille, setRetourFeuille] = useState(false);
  const [ajouterA, setAjouterA] = useState<string | null | false>(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [feuilleOuverte, setFeuilleOuverte] = useState<number | null>(null);

  const declares = useMemo<MatchDuJour[]>(() => (j != null && meta ? matchsDeclares(saison, j) : []), [saison, j, meta]);
  const matchs = useMemo(() => (j != null ? matchsVus(saison, j, declares) : []), [saison, j, declares]);
  const ecarts = useMemo(() => (j != null && meta ? verifierFeuille(saison, j) : []), [saison, j, meta]);
  const places = useMemo(() => (j != null ? placementsDeLaJournee(saison, j, declares) : new Map<string, string>()), [saison, j, declares]);
  const equipes = useMemo(() => {
    if (j == null) return [];
    const noms = [...new Set(saison.entries.filter((e) => e.j === j && e.team).map((e) => e.team as string))];
    return choixDEquipe(computeJournees(saison).find((x) => x.j === j), noms, declares);
  }, [saison, j, declares]);
  // Les feuilles en direct tenues par les joueurs (01/11/2026) : une feuille
  // prise, c'est le coup d'envoi, la journée en ligne passe « en direct ».
  const direct = useFeuillesDirect(j ?? null);
  // Le chrono de chaque match (23/11/2026) : ses coups de sifflet partent d'ici, Direct ouvert ou non.
  const chronos = useChronosDirect(j ?? null);
  const matchsSiffles = useMemo(
    () =>
      j == null
        ? []
        : matchs.map((m) => {
            const f = direct.feuilleDe(m.m.equipes);
            return {
              n: m.n,
              equipes: m.m.equipes,
              fini: f ? !!f.fin : saison.entries.some((e) => e.j === j && e.team === m.m.equipes[0] && e.result),
            };
          }),
    [j, matchs, direct, saison.entries]
  );
  const etatSaisi = j != null && meta ? etatJournee(saison, j, maintenant) : "brouillon";
  const etat = etatSaisi === "en-ligne" && direct.feuilles.size > 0 ? "en-direct" : etatSaisi;
  const geste = gesteDuMoment(saison, meta ? j : null, maintenant);
  const par = me ?? "admin";
  // La main sur le vote (15/11/2026) : le jour même, les feuilles finies, avant la révélation.
  const mainVote = useMemo(() => ({ saison, commit, confirmer: setConfirmation }), [saison, commit]);
  // « Suspendre » : une journée publiée dont le coup d'envoi est passé (avant, il est dans Quand et Où).
  const peutSuspendre = !!meta && !estBrouillon(meta) && !estEnSuspens(meta) && etat !== "brouillon" && etat !== "en-ligne";
  // La convocation n'est celle de la journée ouverte que si c'est son dimanche :
  // sinon ses « Je viens » et son « Il manque N » parleraient d'un autre jour.
  const convocationDuJour = !!meta && presence.dimancheOuvert && memeDate(presence.jour.replace(/^\D+/, ""), meta.date);
  // Un dimanche ouvert que la saison n'a pas (sa journée supprimée, suspendue, ou jamais préparée) : il se voit, et se retire, quelle que soit la journée affichée.
  const convocationSeule = presence.dimancheOuvert && !saison.journees.some((m) => !estEnSuspens(m) && memeDate(presence.jour.replace(/^\D+/, ""), m.date));
  // Aucun dimanche ne s'ouvre tout seul (27/12/2026) : la journée à venir attend ce geste, jusqu'à son dimanche (après vendredi minuit, il montre le match et les équipes, les réponses restent closes).
  const aOuvrir = !!meta && presence.shared && presence.lu && !convocationDuJour && !estEnSuspens(meta) && (joursAvantDimanche(meta.date, maintenant) ?? -1) >= 0;
  const [ouverture, setOuverture] = useState(false);
  const viens = useMemo(
    () => (convocationDuJour ? new Set([...presence.presents, ...presence.remplacants]) : new Set<string>()),
    [convocationDuJour, presence.presents, presence.remplacants]
  );

  // Brouillon : ceux qui ont eux-mêmes dit « Je viens » (pas ceux qu'on a posés
  // pour soi) portent une pastille verte sur leur carte du terrain (24/11/2026).
  const vient = useMemo(() => {
    if (etat !== "brouillon" || !convocationDuJour) return undefined;
    const oui = new Set(presence.jeViens.map((n) => n.trim().toLowerCase()));
    return (nom: string) => oui.has(nom.trim().toLowerCase());
  }, [etat, convocationDuJour, presence.jeViens]);

  // Les « Je viens » de ce dimanche qui ne sont pas encore sur les terrains, posés d'un geste.
  const proposition = useMemo(
    () => (j != null && convocationDuJour ? equipesDesVenus(saison, j, presence.ordreDesVenus, presence.teams, divisions) : null),
    [saison, j, convocationDuJour, presence.ordreDesVenus, presence.teams, divisions]
  );

  // Hors des camps : les lignes sans équipe (remplaçants), puis les « Je viens » pas encore sur la feuille.
  const camps = new Set(declares.flatMap((m) => m.equipes));
  const horsCamps = j != null ? saison.entries.map((e, i) => ({ e, i })).filter((x) => x.e.j === j && !x.e.extraTime && (!x.e.team || !camps.has(x.e.team) || x.e.statut !== "Présent")) : [];
  const sansPlace = [...viens].filter((n) => !places.has(n.trim().toLowerCase()));
  // Sous les terrains : à placer, rangés par match ; les lignes d'un autre statut restent à part.
  const aPlacer = useMemo(
    () => (j != null ? venusAPlacer(saison, j, declares, sansPlace, proposition, divisions) : { matchs: [], remplacants: [] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sansPlace : recalculé à chaque rendu, il suit viens et places
    [saison, j, declares, viens, places, proposition, divisions]
  );
  const autresStatuts = horsCamps.filter((x) => x.e.statut !== "Présent");
  // Le terrain affiché, où lâcher une carte tenue, et le camp qu'elle survole.
  const zoneTerrain = useRef<HTMLDivElement>(null);
  const [survol, setSurvol] = useState<Camp | null | undefined>(undefined);

  // La compo automatique du brouillon (20/11/2026, venus-sur-la-feuille.ts) :
  // à l'ouverture et à chaque nouvelle réponse, les nouveaux « Je viens »
  // entrent d'eux-mêmes, sans rien déplacer. Seulement sur la réponse du
  // serveur (pas une liste locale), après avoir relu la base, et jamais par-
  // dessus une écriture qui n'est pas encore partie. Le geste s'annule (↶).
  const autoEnCours = useRef(false);
  const venusDuServeur = presence.shared ? presence.ordreDesVenus : null;
  const brouillonDuJour = j != null && !!meta && estBrouillon(meta) && convocationDuJour;
  useEffect(() => {
    if (!brouillonDuJour || j == null || !venusDuServeur || autoEnCours.current) return;
    if (!entreesAuto(saison, j, venusDuServeur, presence.teams, divisions)) return;
    autoEnCours.current = true;
    void (async () => {
      try {
        await pullSaison();
        if (publicationEnAttente()) return;
        const r = entreesAuto(saisieStore.load(), j, venusDuServeur, presence.teams, divisions);
        if (!r) return;
        const n = posesAuto(r);
        faire((s) => appliquerEntreesAuto(s, j, r), n ? `Compo auto · ${n} Je viens` : "Je viens vus");
      } finally {
        autoEnCours.current = false;
      }
    })();
  }, [brouillonDuJour, j, venusDuServeur, presence.teams, divisions, saison, faire]);

  // Le 11 contre 11 choisi dans la frise ; undefined : celui qui vient, si aucune journée ne le précède.
  const onzes = aVenir(useConcepts(), cleDimanche(maintenant), true).filter((c) => c.face === "11c11");
  const demande = Number(useSearchParams().get("onze")) || undefined;
  const [onzeChoisi, setOnzeChoisi] = useState<number | null | undefined>(demande);
  const joursAvantOnze = onzes[0] ? (Date.parse(onzes[0].jour) - Date.parse(cleDimanche(maintenant))) / 86_400_000 : 0;
  const joursAvantJournee = (meta && joursAvantDimanche(meta.date, maintenant)) ?? -1;
  const journeeDAbord = etatSaisi === "bloquee" || (joursAvantJournee >= 0 && joursAvantJournee <= joursAvantOnze);
  const onze = onzeChoisi === undefined ? (choix === undefined && !journeeDAbord ? onzes[0] : undefined) : onzes.find((c) => c.id === onzeChoisi);

  // La frise : la journée ouverte reste en vue.
  const frise = useRef<HTMLDivElement>(null);
  useEffect(() => {
    frise.current?.querySelector<HTMLElement>("[aria-current='true']")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [j, onze?.id, isClient]);

  if (!isClient) return null;
  if (!isAdmin(me)) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-5 py-24 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-card">
          <Lock className="size-6 text-muted-foreground" />
        </span>
        <h1 className="text-xl font-bold tracking-tight">Espace réservé</h1>
      </div>
    );
  }

  const triees = [...saison.journees].sort((a, b) => a.j - b.j);
  const aPreparer = triees.reduce((m, x) => Math.max(m, x.j), 0) + 1;
  const terrainDe = (id?: number) => (saison.terrains ?? []).find((t) => (id != null ? t.id === id : t.defaut))?.nom ?? null;
  const lieuJournee = meta ? terrainDe(meta.terrainId) : null;
  const vueLigue = j != null ? vuesLigue.find((x) => x.j === j) : undefined;
  const derniereVue = [...vuesLigue].sort((a, b) => b.j - a.j)[0];
  const ligneOuverte = ligne != null ? saison.entries[ligne] : undefined;
  const dernierPas = history[history.length - 1];

  function ajouter(nom: string, equipe: string | null) {
    if (j == null) return;
    if (faire((s) => addEntry(s, ligneNeuve(s, j, nom, equipe)), `${nom} sur la J${j}`)) haptique.ajout();
  }

  function placerSansPlace(nom: string) {
    if (j == null) return;
    faire((s) => addEntry(s, ligneNeuve(s, j, nom, null)), `${nom} sur la J${j}`);
    const i = saisieStore.load().entries.findIndex((e) => e.j === j && e.player === nom && !e.extraTime);
    if (i >= 0) setLigne(i);
  }

  /** Une carte lâchée sur le terrain affiché : dans ce camp, de ce match. */
  function poserSurLeTerrain(v: VenuAPlacer, camp: Camp) {
    const m = matchs.find((x) => x.n === matchCourant) ?? matchs[0];
    if (j == null || !m) return;
    const equipe = m.m.equipes[camp === "Noirs" ? 0 : 1];
    const libelle = `${v.nom} · ${equipe}`;
    const { ligne } = v;
    const fait = ligne != null ? faire((s) => changerEquipeAt(s, ligne, equipe), libelle) : faire((s) => addEntry(s, ligneNeuve(s, j, v.nom, equipe)), libelle);
    if (fait) haptique.ajout();
    else haptique.refus();
  }

  function placerLesVenus() {
    if (j == null || !proposition) return;
    if (faire((s) => poserEquipes(s, j, proposition, meta?.date), `Je viens posés sur la J${j}`)) {
      haptique.ajout();
      setMatchCourant(1);
    }
  }

  function ajouterUnMatch() {
    if (j == null) return;
    const fait = ajouterMatch(saisieStore.load(), j, {}, TERRAINS_MAX);
    if (commit(fait.saison, `Match ${fait.n} ajouté`)) {
      haptique.ajout();
      setMatchCourant(fait.n);
    }
  }

  /** La journée affichée, telle que sa convocation la dit. */
  const rendezVousDeLaJournee = () => ({ date: meta?.date ?? "", heure: meta?.heure ?? presence.heure, lieu: lieuJournee ?? presence.lieu });

  /** Publier une journée à venir ouvre aussi son dimanche, si aucun ne l'est : on y répond, et chacun voit son match. */
  function ouvrirEnPubliant() {
    if (!meta || !presence.lu || presence.dimancheOuvert || dimanchePasse(meta.date, maintenant)) return;
    void ouvrirDimanche({ ...rendezVousDeLaJournee(), siAucun: true }).then((erreur) => {
      if (erreur) toast(erreur);
    });
  }

  /** Ouvrir ce dimanche aux « Je viens » : toute la ligue le voit, celui d'avant se ferme. */
  function ouvrirLaConvocation() {
    if (!meta) return;
    const { date, heure, lieu } = rendezVousDeLaJournee();
    setConfirmation({
      titre: `Ouvrir la J${meta.j} aux joueurs ?`,
      detail: [
        `Dim ${date} · ${heure} · ${lieu}`,
        !reponsesOuvertesPour(date, maintenant) && "Réponses closes",
        presence.dimancheOuvert && `Remplace ${presence.jour.toLowerCase()}`,
      ]
        .filter(Boolean)
        .join(". "),
      action: "Ouvrir",
      faire: () => {
        setOuverture(true);
        void ouvrirDimanche({ date, heure, lieu }).then((erreur) => {
          setOuverture(false);
          if (erreur) {
            haptique.refus();
            toast(erreur);
          } else haptique.sceau();
        });
      },
    });
  }

  /** Retirer ce dimanche : plus personne ne le voit ; ses réponses reviennent s'il est rouvert. */
  function retirerLaConvocation() {
    if (presence.convocationId == null) return;
    const n = presence.jeViens.length;
    setConfirmation({
      titre: `Retirer le ${presence.jour.toLowerCase()} ?`,
      detail: n ? `${n} Je viens` : undefined,
      action: "Retirer",
      faire: () => {
        void fermerDimanche().then((erreur) => {
          if (erreur) {
            haptique.refus();
            toast(erreur);
          } else {
            haptique.sceau();
            setConvocation(false);
          }
        });
      },
    });
  }

  /** Un outil touché : un petit retour au doigt, puis sa feuille. */
  function toucherOutil(ouvrir: (o: boolean) => void) {
    haptique.choix();
    ouvrir(true);
  }

  /** Depuis la feuille Outils : elle se ferme, l'outil s'ouvre à sa place. */
  function depuisOutils(ouvrir: (o: boolean) => void) {
    haptique.choix();
    setOutils(false);
    ouvrir(true);
  }

  /**
   * Le geste du moment (il n'y en a jamais qu'un, etat-journee.ts), puis ↶ ↷
   * sur la même rangée (24/11/2026). L'état lui-même (● en ligne, ‖ à
   * rattraper) est dit par la pastille de la journée. `court` : la colonne
   * de droite de l'ordinateur.
   */
  function gesteDuMomentUI(court: boolean) {
    const plein = "bouton-principal flex h-12 min-w-0 flex-1 items-center justify-center px-4 text-lecture font-semibold";
    const second = "bouton-secondaire flex h-12 min-w-0 flex-1 items-center justify-center px-4 text-lecture font-semibold";
    const texte = (t: string) => <span className="truncate">{t}</span>;
    const bouton =
      geste.t === "preparer" || geste.t === "apres" ? (
        <button type="button" onClick={() => setPreparer(true)} className={plein}>
          {texte(
            `Préparer la J${geste.t === "apres" ? geste.suivante.j : geste.j}${court ? "" : ` · dim ${geste.t === "apres" ? geste.suivante.date : geste.date}`}`
          )}
        </button>
      ) : geste.t === "corriger" ? (
        <button type="button" onClick={() => setPublier(true)} className={second}>
          {texte(`${geste.ecarts.length} à corriger`)}
        </button>
      ) : geste.t === "publier" ? (
        <button type="button" onClick={() => setPublier(true)} className={plein}>
          {texte(court ? "Publier" : "Publier pour tout le monde")}
        </button>
      ) : geste.t === "revelation" ? (
        <span className="mono-label flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-foreground px-3 text-background">
          {texte(`◐ Révélation ${aLHeure(geste.heure)}`)}
        </span>
      ) : geste.t === "bloquee" ? (
        <button type="button" onClick={() => setEnDirect(true)} className={plein}>
          {texte(`${geste.equipes.join(" · ")} sans résultat`)}
        </button>
      ) : geste.t === "a-rattraper" ? (
        <button type="button" onClick={() => setReprendre(true)} className={plein}>
          {texte(`Reprendre la J${geste.j}`)}
        </button>
      ) : geste.t === "en-ligne" ? (
        <button type="button" onClick={() => setRemettre(true)} className={second}>
          {texte("Remettre en brouillon")}
        </button>
      ) : (
        <button type="button" onClick={() => setEnDirect(true)} className={plein}>
          {texte(`Direct · Match ${geste.match}${geste.heure ? ` · ${geste.heure}` : ""}`)}
        </button>
      );
    const annuler = dernierPas ? `Annuler : ${dernierPas.label}` : "Annuler";
    return (
      <div className="flex items-center gap-1">
        {bouton}
        {peutSuspendre && (
          <button type="button" onClick={() => setSuspendre(true)} className="bouton-discret h-12 shrink-0 px-3 text-ligne font-semibold">
            Suspendre
          </button>
        )}
        <button
          type="button"
          onClick={undo}
          disabled={!history.length}
          aria-label={annuler}
          title={annuler}
          className="bouton-discret grid size-11 shrink-0 place-items-center text-encre-2 disabled:opacity-30"
        >
          <Undo2 className="size-[18px]" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!future.length}
          aria-label="Rétablir"
          title="Rétablir"
          className="bouton-discret grid size-11 shrink-0 place-items-center text-encre-2 disabled:opacity-30"
        >
          <Redo2 className="size-[18px]" strokeWidth={1.75} />
        </button>
      </div>
    );
  }

  return (
    // Sur téléphone, une colonne, et le geste du moment posé au-dessus de la
    // barre admin (--admin-barre, coquille.tsx). Sur ordinateur, deux : la
    // journée à gauche, le geste et les outils à droite (24/11/2026).
    <div className="mx-auto w-full max-w-[600px] px-5 pt-3 pb-[calc(var(--admin-barre,0px)+12px)] lg:max-w-[1176px] lg:px-12 lg:pt-5 lg:pb-0">
    <div className={cn(!onze && "lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10")}>
    <div className="flex min-w-0 flex-col gap-4">
      {/* En-tête : le titre de l'onglet et la synchro (la barre admin remplace le retour et ≡). */}
      <Entete titre="Journée" droite={<PastilleSynchro onClick={() => setSynchro(true)} />} />
      <AvisReprise />

      {/* La frise des journées. */}
      <div ref={frise} className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Journées">
        {triees.map((m) => {
          const actif = m.j === j && !onze;
          // « ! » : un défaut de la feuille, ou une journée bloquée (une équipe sans résultat, la nuit passée).
          const defaut = verifierFeuille(saison, m.j).some((e) => e.r !== "I5" || estBrouillon(m)) || etatJournee(saison, m.j, maintenant) === "bloquee";
          // « ‖ » : la journée en suspens, à rattraper.
          const signe = estBrouillon(m) ? "○" : estEnSuspens(m) ? SIGNE_SUSPENS : defaut ? "!" : "";
          return (
            <button
              key={m.j}
              type="button"
              role="tab"
              aria-selected={actif}
              aria-current={actif}
              onClick={() => {
                haptique.choix();
                setChoix(m.j);
                setOnzeChoisi(null);
                setMatchCourant(1);
              }}
              className={cn(
                "relative flex h-14 min-w-12 shrink-0 flex-col items-center justify-center rounded-[18px] px-2.5",
                actif ? "bg-foreground text-background" : "text-encre-3",
                estBrouillon(m) && !actif && "border border-dashed border-foreground/35"
              )}
            >
              <span className="font-display text-titre-m leading-none">J{m.j}</span>
              <span className="mono-label h-3 text-micro leading-3">{signe}</span>
            </button>
          );
        })}
        {onzes.map((c) => (
          <button
            key={`c${c.id}`}
            type="button"
            role="tab"
            aria-selected={c.id === onze?.id}
            aria-current={c.id === onze?.id}
            aria-label={`${c.nom}, ${quandDuConcept(c)}`}
            onClick={() => {
              haptique.choix();
              setOnzeChoisi(c.id);
            }}
            className={cn("case-onze flex h-14 shrink-0 flex-col items-center justify-center rounded-[18px] px-3", c.id === onze?.id && "case-onze--choisie")}
          >
            <span className="font-display flex gap-2 text-titre-m leading-none">
              <span>11</span>
              <span>11</span>
            </span>
            {onzes.length > 1 && <span className="mt-1 rounded-full bg-background px-1.5 text-micro leading-tight font-semibold text-foreground">{quandDuConcept({ jour: c.jour, heure: null }, true)}</span>}
          </button>
        ))}
        <button
          type="button"
          aria-current={j == null && !onze}
          onClick={() => {
            haptique.choix();
            setOnzeChoisi(null);
            setChoix(null);
            setPreparer(true);
          }}
          className={cn(
            "flex h-14 min-w-12 shrink-0 flex-col items-center justify-center rounded-[18px] border-[1.5px] border-dashed px-2.5",
            j == null && !onze ? "border-foreground text-foreground" : "border-foreground/30 text-encre-3"
          )}
          aria-label={`Préparer la J${aPreparer}`}
        >
          <span className="font-display text-titre-m leading-none">J{aPreparer}</span>
          <span className="mono-label h-3 text-micro leading-3">+</span>
        </button>
      </div>

      {convocationSeule && (
        <div className="glass rounded-[28px] p-4">
          <BlocConvocation presence={presence} matchs={1} onOuvrir={() => setConvocation(true)} />
        </div>
      )}

      {/* La journée, ou le 11 contre 11 choisi dans la frise. */}
      {onze ? (
        <ComposerOnze key={onze.id} c={onze} saison={saison} />
      ) : meta && j != null ? (
        <section
          className={cn(
            "flex flex-col gap-5 rounded-[28px] p-4 transition-[border-color,background-color] duration-200",
            etat === "brouillon" ? "border-[1.5px] border-dashed border-foreground/30" : "glass"
          )}
        >
          {/* Une pastille trop longue pour la ligne (« brouillon · en ligne
              ven. 19:00 ») envoie le choix Admin / Joueurs à la ligne. */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <PastilleEtat
              etat={etat}
              suffixe={
                etat === "brouillon" && meta.brouillon?.jusqua
                  ? `en ligne ${aLaMiseEnLigne(meta.brouillon.jusqua)}`
                  : etat === "brouillon" && meta.publiee
                  ? `en ligne à ${heureDe(meta.publiee.le)}`
                  : etat === "en-ligne"
                    ? heureDe(meta.publiee?.le)
                    : etat === "vote"
                      ? libelleFinDuVote(saison, meta.j, maintenant)
                      : etat === "attente"
                        ? libelleRevelation(saison, meta.j, maintenant)
                        : null
              }
            />
            <Segmente
              taille="sm"
              label="Vue"
              options={[
                { id: "admin" as const, libelle: "Admin" },
                { id: "joueurs" as const, libelle: "Joueurs" },
              ]}
              valeur={vue}
              onChange={setVue}
              className="ml-auto w-[168px]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-display mr-1 text-affiche leading-[0.9]">J{j}</span>
            <Pastille onClick={() => setQuandOu(null)}>Dim {meta.date}</Pastille>
            <Pastille onClick={() => setQuandOu(null)} pointille={!meta.heure}>
              {meta.heure ?? "Heure"}
            </Pastille>
            <Pastille onClick={() => setQuandOu(null)} pointille={!lieuJournee}>
              {lieuJournee ?? "Lieu"}
            </Pastille>
            {meta.sflTime && <Pastille onClick={() => setQuandOu(null)}>SFL Time</Pastille>}
          </div>
          {/* La main sur le vote : le garder ouvert, le fermer, le rouvrir, choisir son heure de fin. */}
          {j != null && meta && <GestesVote j={j} t={maintenant} main={mainVote} className="-mt-2" />}
          {/* Le vote du public (Bola, 21/12) : le code à poser sur le live, et le décompte. */}
          {j != null && meta && <VotePublicAdmin j={j} />}
          {/* Le motif de la suspension, tel que les joueurs le lisent. */}
          {etat === "a-rattraper" && meta.suspens?.motif && <p className="mono-label -mt-2 text-encre-2">{meta.suspens.motif}</p>}

          {vue === "joueurs" ? (
            vueLigue ? (
              <CarteJournee journee={vueLigue} />
            ) : (
              <div className="flex flex-col gap-3">
                <Etiquette>La ligue voit{derniereVue ? ` · J${derniereVue.j}` : ""}</Etiquette>
                {derniereVue ? <CarteJournee journee={derniereVue} /> : <p className="mono-label py-8 text-center text-encre-3">Rien</p>}
              </div>
            )
          ) : (
            <>
              {convocationDuJour && (etat === "brouillon" || etat === "en-ligne") && (
                <BlocConvocation presence={presence} matchs={Math.max(1, matchs.length)} onOuvrir={() => setConvocation(true)} />
              )}
              {aOuvrir && (etat === "brouillon" || etat === "en-ligne") && (
                <OuvrirConvocation date={meta.date} enCours={ouverture} onOuvrir={ouvrirLaConvocation} />
              )}

              <BlocMatchs
                saison={saison}
                j={j}
                matchs={matchs}
                courant={matchCourant}
                onCourant={setMatchCourant}
                onPlus={(equipe) => setAjouterA(equipe)}
                onCarte={(i, vers) => {
                  setVersLigne(vers ?? null);
                  setLigne(i);
                }}
                // Pas de match de plus une fois le coup d'envoi passé : c'est ainsi
                // qu'étaient nés les matchs 5 et 6 de la J3, déjà jouée (28/10).
                onAjouterMatch={etat === "brouillon" || etat === "en-ligne" ? ajouterUnMatch : undefined}
                onReglerMatch={(n) => setQuandOu(n)}
                onArbitre={(n) => setArbitre(n)}
                arbitre={(n) => declares[n - 1]?.arbitre ?? null}
                ecarts={ecarts}
                direct={etat !== "brouillon" && etat !== "en-ligne"}
                heureJournee={meta.heure}
                lieu={(m) => terrainDe(m.lieuId ?? meta.terrainId)}
                feuille={(n) => {
                  const m = declares[n - 1];
                  const f = m ? direct.feuilleDe(m.equipes) : null;
                  return m && f
                    ? { libelle: `Feuille · ${f.preneur_nom ?? "libre"}`, ouverte: !f.fin, score: scoreDeLaFeuille(saison, j, m.equipes, f.compteurs) }
                    : null;
                }}
                onFeuille={setFeuilleOuverte}
                zone={zoneTerrain}
                survol={etat === "brouillon" || etat === "en-ligne" ? survol : undefined}
                vient={vient}
              />
              {matchs.length > 0 && matchs.every((m) => !m.noirs.length && !m.blancs.length) === false && (
                <p className="mono-label text-encre-3">{compteursEnMots(saison, j)}</p>
              )}
              {matchs[matchCourant - 1] && !matchs[matchCourant - 1].noirs.length && !matchs[matchCourant - 1].blancs.length && (
                <button
                  type="button"
                  onClick={() => {
                    const m = matchs[matchCourant - 1];
                    if (faire((s) => retirerMatchVide(s, j, m.m.equipes), `Match ${m.n} retiré`)) setMatchCourant(1);
                  }}
                  className="bouton-discret mono-label self-center px-3 py-2"
                >
                  Retirer le match {matchCourant}
                </button>
              )}

              {proposition && (etat === "brouillon" || etat === "en-ligne") && (
                <button type="button" onClick={placerLesVenus} className="bouton-secondaire h-11 self-center px-5 text-ligne font-semibold">
                  Placer les {sansPlace.length || joueursPoses(proposition)} Je viens
                </button>
              )}

              {(horsCamps.length > 0 || sansPlace.length > 0) && (
                <BlocVenus
                  matchs={aPlacer.matchs}
                  remplacants={aPlacer.remplacants}
                  autres={autresStatuts}
                  courant={matchCourant}
                  onCourant={setMatchCourant}
                  zone={zoneTerrain}
                  onSurvol={setSurvol}
                  onPoser={poserSurLeTerrain}
                  onToucher={(v) => (v.ligne != null ? setLigne(v.ligne) : placerSansPlace(v.nom))}
                  onLigne={setLigne}
                />
              )}

              {/* Les outils de la journée, sur téléphone : les deux de tous
                  les dimanches, le reste derrière « Outils » (sur ordinateur,
                  la liste de droite). */}
              <div className="flex items-center gap-2 lg:hidden">
                <button type="button" onClick={() => toucherOutil(setConsulter)} className="bouton-secondaire h-9 px-4 text-corps font-semibold">
                  Feuille{ecarts.length ? ` · ${ecarts.length} !` : ""}
                </button>
                <button type="button" onClick={() => toucherOutil(setEnDirect)} className="bouton-secondaire h-9 px-4 text-corps font-semibold">
                  Saisie
                </button>
                <Link href={`/admin/rotation?j=${j}`} className="bouton-secondaire flex h-9 items-center px-4 text-corps font-semibold">
                  Rotation
                </Link>
                <button
                  type="button"
                  onClick={() => toucherOutil(setOutils)}
                  className="bouton-discret ml-auto flex h-9 items-center gap-1.5 px-3 text-corps font-medium text-encre-2"
                >
                  Outils <Ellipsis className="size-4" aria-hidden />
                </button>
              </div>
            </>
          )}
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setPreparer(true)}
          className="flex min-h-[280px] flex-col items-center justify-center gap-2 rounded-[28px] border-[1.5px] border-dashed border-foreground/30"
        >
          <span className="font-display text-[64px] leading-none text-encre-3">J{aPreparer}</span>
          <span className="mono-label text-encre-3">À préparer</span>
        </button>
      )}
      {/* Sans journée ouverte, le carton rouge reste à portée (13/11/2026). */}
      {!onze && !(meta && j != null) && (
        <div className="flex lg:hidden">
          <Pastille onClick={() => setCartonRouge(true)}>Carton rouge</Pastille>
        </div>
      )}
    </div>

      {/* Sur ordinateur, la colonne de droite : le geste du moment, puis les outils. */}
      <aside className={cn("hidden flex-col gap-6 pt-[120px]", !onze && "lg:flex")}>
        {gesteDuMomentUI(true)}
        <Liste titre="Outils de la journée">
          {meta && j != null && (
            <>
              <Ligne titre="Feuille" droite={ecarts.length ? `${ecarts.length} !` : undefined} onClick={() => toucherOutil(setConsulter)} />
              <Ligne titre="Saisie" onClick={() => toucherOutil(setEnDirect)} />
              <Ligne titre="Rotation à 3 équipes" href={`/admin/rotation?j=${j}`} />
            </>
          )}
          <Ligne titre="Votes" onClick={() => toucherOutil(setVotes)} />
          <Ligne titre="Points" onClick={() => toucherOutil(setPoints)} />
          <Ligne titre="Carton rouge" onClick={() => toucherOutil(setCartonRouge)} />
          <Ligne titre="Grille" href="/admin/tableau?onglet=grille" />
        </Liste>
      </aside>
    </div>

      {/* Le geste du moment, sous le pouce, au-dessus de la barre admin. */}
      {!onze && (
        <div className="publier-admin fixed inset-x-0 z-[35] lg:hidden" style={{ bottom: "calc(var(--admin-barre, 0px) + 12px)" }}>
          <div className="mx-auto max-w-[600px] px-5">{gesteDuMomentUI(false)}</div>
        </div>
      )}

      {/* Les feuilles. */}
      <FeuillePreparer
        key={`prep-${preparer}`}
        open={preparer}
        onOpenChange={setPreparer}
        saison={saison}
        viennent={presence.presents.length}
        equipesConvocation={presence.teams}
        convocation={{ jour: presence.jour, venus: presence.ordreDesVenus }}
        par={par}
        faire={faire}
        onOuverte={(n) => {
          setChoix(n);
          setOnzeChoisi(null);
          setMatchCourant(1);
          setVue("admin");
        }}
      />
      {meta && j != null && (
        <>
          <FeuilleQuandOu
            key={`qo-${j}-${quandOu}`}
            open={quandOu !== false}
            onOpenChange={(o) => !o && setQuandOu(false)}
            saison={saison}
            j={j}
            matchs={declares}
            focus={quandOu === false ? null : quandOu}
            faire={faire}
            onSuspendre={
              etat === "en-ligne"
                ? () => {
                    setQuandOu(false);
                    setSuspendre(true);
                  }
                : undefined
            }
            onJeter={() =>
              setConfirmation({
                titre: `Jeter le brouillon de la J${j} ?`,
                action: "Jeter",
                faire: () => {
                  if (!dejaPubliee(meta) && commit(jeterBrouillon(saisieStore.load(), j), `J${j} jetée`, { jeter: j })) {
                    setQuandOu(false);
                    setChoix(undefined);
                  }
                },
              })
            }
            onSupprimer={() =>
              setConfirmation({
                titre: `Supprimer la J${j} ?`,
                action: "Supprimer",
                faire: () => {
                  supprimer({ genre: "journee", j }, `J${j} supprimée`, { jeter: j });
                  setQuandOu(false);
                  setChoix(undefined);
                },
              })
            }
          />
          <FeuilleLigne
            saison={saison}
            index={ligneOuverte && ligneOuverte.j === j ? ligne : null}
            vers={versLigne}
            equipes={equipes}
            mvpAuto={mvpAutomatique(saison, j)}
            places={places}
            onClose={() => {
              setLigne(null);
              setVersLigne(null);
              if (retourFeuille) {
                setRetourFeuille(false);
                setConsulter(true);
              }
            }}
            faire={faire}
            onRetirer={(index, l) =>
              setConfirmation({
                titre: `Retirer ${l.player} de la J${j} ?`,
                action: "Retirer",
                faire: () => {
                  supprimer({ genre: "ligne", ligne: l, index }, `${l.player} retiré de la J${j}`);
                  setLigne(null);
                },
              })
            }
          />
          <FeuilleConsulter
            open={consulter}
            onOpenChange={setConsulter}
            saison={saison}
            j={j}
            matchs={matchs}
            onLigne={(i) => {
              setConsulter(false);
              setRetourFeuille(true);
              setLigne(i);
            }}
          />
          <FeuillePublier key={`pub-${publier}`} open={publier} onOpenChange={setPublier} saison={saison} j={j} par={par} faire={faire} onPubliee={ouvrirEnPubliant} />
          <FeuilleRemettre key={`rem-${remettre}`} open={remettre} onOpenChange={setRemettre} saison={saison} j={j} par={par} faire={faire} />
          <FeuilleSuspendre key={`sus-${j}-${suspendre}`} open={suspendre} onOpenChange={setSuspendre} saison={saison} j={j} par={par} faire={faire} />
          <FeuilleReprendre
            key={`rep-${j}-${reprendre}`}
            open={reprendre}
            onOpenChange={setReprendre}
            saison={saison}
            j={j}
            par={par}
            faire={faire}
            onDate={() => {
              setReprendre(false);
              setQuandOu(null);
            }}
          />
          <FeuilleDirect open={enDirect} onOpenChange={setEnDirect} saison={saison} j={j} matchs={matchs} commit={commit} faire={faire} direct={direct} chronos={chronos} />
          <SiffletsDuDirect chronos={chronos} matchs={matchsSiffles} />
          {feuilleOuverte != null && declares[feuilleOuverte - 1] && (
            <FeuilleDuMatch
              open
              onOpenChange={(o) => !o && setFeuilleOuverte(null)}
              saison={saison}
              j={j}
              equipes={declares[feuilleOuverte - 1].equipes}
              label={`Match ${feuilleOuverte}`}
              direct={direct}
              mode="admin"
            />
          )}
          <FeuilleArbitre
            open={arbitre != null}
            onOpenChange={(o) => !o && setArbitre(null)}
            saison={saison}
            j={j}
            n={arbitre ?? 1}
            match={arbitre != null ? declares[arbitre - 1] : undefined}
            brouillon={estBrouillon(meta)}
            faire={faire}
          />
          <ChoisirJoueurs
            open={ajouterA !== false}
            onOpenChange={(o) => !o && setAjouterA(false)}
            saison={saison}
            titre={ajouterA ? `${ajouterA.replace(/ (\d+)$/, " · Match $1")}` : `Ajouter à la J${j}`}
            places={places}
            viens={viens}
            suspendus={suspendusPour(saison, j)}
            onLever={(nom) =>
              setConfirmation({
                titre: `Lever la suspension de ${nom} pour la J${j} ?`,
                action: "Lever",
                faire: () => {
                  if (faire((s) => leverSuspension(s, nom, j, par, new Date()), `Suspension de ${nom} levée`)) haptique.sceau();
                },
              })
            }
            onChoisir={(nom) => ajouter(nom, ajouterA || null)}
          />
        </>
      )}
      <FeuilleConvocation open={convocation} onOpenChange={setConvocation} presence={presence} onRetirer={retirerLaConvocation} />
      <Feuille open={synchro} onOpenChange={setSynchro} titre="Synchro">
        <Synchro saison={saison} nu />
      </Feuille>
      <Feuille open={outils} onOpenChange={setOutils} titre="Outils">
        <Liste>
          <Ligne titre="Votes" onClick={() => depuisOutils(setVotes)} />
          <Ligne titre="Points" onClick={() => depuisOutils(setPoints)} />
          <Ligne titre="Carton rouge" onClick={() => depuisOutils(setCartonRouge)} />
        </Liste>
      </Feuille>
      <Feuille open={votes} onOpenChange={setVotes} titre="Votes" haute>
        <ResultatsVotes key={j ?? 0} j={j ?? undefined} main={mainVote} />
      </Feuille>
      <Feuille open={points} onOpenChange={setPoints} titre="Points" haute>
        <DetailPoints saison={saison} />
      </Feuille>
      <FeuilleCartonRouge open={cartonRouge} onOpenChange={setCartonRouge} saison={saison} par={par} faire={faire} confirmer={setConfirmation} />
      <Confirmer confirmation={confirmation} onFermer={() => setConfirmation(null)} />
    </div>
  );
}
