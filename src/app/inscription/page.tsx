"use client";

// Créer son compte — l'inscription autonome, de bout en bout.
//
// Le parcours court (Sabri, 02/11/2026 : « il faut que ce soit simple, qu'on
// ait tous les éléments […] et que la création du compte soit la plus fluide
// possible depuis getbola.app ») : quatre écrans après « Crée ta carte. » —
// Toi (prénom, nom, homme ou femme), Ton jeu (date de naissance, poste, pied
// fort), Ton gabarit, Ton compte (pseudo, email, un seul mot de passe qu'on
// peut afficher, l'accord) — puis l'app s'ouvre directement : sa ville, sa
// carte au studio et la révélation (accueil.tsx), qui ne redemande rien.
// Le sexe se demande ici, l'accueil n'a plus à le faire. Les quatre photos
// en pied sortent du parcours (ANGLES_A_L_INSCRIPTION), et un compte venu
// seul entre aussitôt dans Bola (ENTREE_DIRECTE).
//
// Avant, seul l'admin fabriquait les comptes et distribuait les accès. Ici le
// joueur crée le sien, une question par écran, et voit sa carte se remplir à
// chaque réponse : son nom, son pseudo, son poste. Viennent ensuite les quatre
// photos en pied imposées (face, droite, gauche, dos), le personnage de
// référence des futurs skins, et le mot de passe.
//
// Pas de photo de carte ici : elle ne vient que du studio (photo-studio.tsx,
// Sabri, 22/10/2026 : pas de photo de pellicule sur les cartes), qui demande
// un compte accepté. L'invitation de l'ouverture (invitation-carte.tsx) la
// propose dès que l'admin a dit oui.
//
// Proportions : tout suit le nombre d'or. La carte occupe le petit segment de
// l'écran (0,382), la question le grand (0,618) ; espacements 8 · 13 · 21 ·
// 34 · 55, titres en 34 px, texte en 13 et 21.
//
// La politique de confidentialité s'accepte à l'étape qui crée le compte :
// les cases sont sous le pouce, au-dessus du bouton (consentement.tsx), le
// texte entier s'ouvre sans quitter la page. L'accord est enregistré sous la
// session du joueur AVANT que ses quatre photos ne partent.
//
// Le compte naît en attente (voir lib/sfl/inscription.ts) : la fin du parcours
// le dit, et l'app montre l'écran d'attente jusqu'à l'accord de l'admin.
// Sauf venu par le lien d'une équipe (?equipe=jeton, mode Team) : le
// capitaine s'en porte garant, le compte entre aussitôt et l'équipe l'attend.
// De même par le lien d'un joueur (?parrain=code, ou le code gardé 30 jours
// par la page /p/code, ou tapé ici : lib/sfl/parrainage.ts) : le parrain
// s'en porte garant et le compte entre aussitôt dans Bola. Ces deux parcours
// sont plus courts (pas les quatre photos en pied). Si le code n'a pas pu
// être lu (réseau), il part quand même, brut, avec l'inscription, qui le
// revérifie : le filleul ne naît pas en attente, hors de Bola, pour une
// lecture manquée (28/10/2026).
//
// Joueur ou supporter (Bola, 17/12/2026, lib/sfl/compte.ts) : sous « Crée ta carte. », « Tu viens
// pour jouer ou pour suivre ? ». Qui vient pour suivre saute son jeu et son gabarit : son nom, sa
// date de naissance (l'accord d'un parent avant 15 ans), son compte. Sa carte n'a pas de note.
// Un lien d'équipe, c'est pour jouer : pas de question.
//
// Page publique (hors de la porte de connexion, voir AuthGate).

import { useCallback, useEffect, useMemo, useState } from "react";
import { noterSite } from "@/lib/sfl/site-visites";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, Eye, EyeOff, Loader2, Minus, Plus, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { BolaCard } from "@/components/sfl/bola-card";
import { PriseReference } from "@/components/sfl/inscription/prise-reference";
import { ovr, type Stats } from "@/lib/sfl/engine";
import {
  bootstrapServerSession,
  inscriptionSocialeEnCours,
  jetonServeur,
  oublierSessionServeur,
  refusAuRetour,
  signIn,
  type Fournisseur,
} from "@/lib/sfl/auth/session";
import { BoutonsSociaux } from "@/components/sfl/auth/boutons-sociaux";
import { envoyerReferences } from "@/lib/sfl/references";
import { CaseAccord, LecturePolitique, PHRASE_PARENT, PhraseAccord } from "@/components/sfl/confidentialite/consentement";
import { AGE_ACCORD_PARENT } from "@/lib/sfl/confidentialite";
import { donnerAccord } from "@/lib/sfl/consentement";
import { useSession } from "@/hooks/use-session";
import {
  codeGarde,
  codeValide,
  garderCode,
  lireParrain,
  lireParrainTenace,
  normaliserCode,
  noterVisite,
  oublierCode,
  type Canal,
  type Parrain,
} from "@/lib/sfl/parrainage";
import {
  ANGLES,
  ANGLES_A_L_INSCRIPTION,
  BORNES,
  MAILLOTS,
  PIEDS,
  POSTES,
  SEXES,
  age,
  capitaliser,
  emailValide,
  erreurPseudo,
  nettoyerNom,
  normaliserPseudo,
  type Angle,
  type Inscription,
  type Sexe,
} from "@/lib/sfl/inscription";
import { marquerArriveeParInscription } from "@/lib/sfl/accueil";
import { useT } from "@/lib/i18n/langue";
import { ChoixLangue } from "@/components/sfl/langue/choix-langue";

const ETAPES = ["accueil", "identite", "jeu", "gabarit", "angles", "compte", "fini"] as const;
type Etape = (typeof ETAPES)[number];

const NOM_FOURNISSEUR: Record<Fournisseur, string> = { google: "Google", apple: "Apple" };

/** La carte d'un joueur qui arrive : base 75 partout, comme newRosterPlayer. */
const STATS_DEPART: Stats = { VIT: 75, TIR: 75, PAS: 75, DRI: 75, DEF: 75, PHY: 75 };

const BROUILLON = "sfl-inscription";

type Formulaire = Omit<Inscription, "motDePasse" | "sexe" | "compte"> & { sexe: Sexe | null; compte: "joueur" | "supporter" };

const VIDE: Formulaire = {
  prenom: "",
  nom: "",
  pseudo: "",
  naissance: "",
  email: "",
  taille: BORNES.taille.defaut,
  poids: BORNES.poids.defaut,
  pointure: BORNES.pointure.defaut,
  maillot: "M",
  pied: "droit",
  poste: "MC",
  sexe: null,
  compte: "joueur",
};

/* ───────────────────────────── Briques ───────────────────────────── */

function Champ({
  label,
  children,
  note,
}: {
  label: string;
  children: React.ReactNode;
  note?: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="glass-soft flex flex-col gap-[8px] rounded-[21px] px-[21px] py-[13px]">
        <span className="mono-label text-encre-3">{label}</span>
        {children}
      </span>
      {note && <span className="mt-[8px] block px-[13px] text-corps font-medium">{note}</span>}
    </label>
  );
}

const SAISIE =
  "w-full bg-transparent text-titre-m font-bold tracking-tight outline-none placeholder:text-foreground/20";

function Puces<T extends string>({
  options,
  valeur,
  onChange,
  colonnes = 3,
}: {
  options: readonly { id: T; label: string; detail?: string }[];
  valeur: T;
  onChange: (v: T) => void;
  colonnes?: number;
}) {
  return (
    <div className="grid gap-[8px]" style={{ gridTemplateColumns: `repeat(${colonnes}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => {
            navigator.vibrate?.(6);
            onChange(o.id);
          }}
          className={cn(
            "bouton--or flex min-h-[55px] flex-col items-center justify-center rounded-[13px] px-[8px] py-[8px]",
            valeur === o.id ? "bouton-principal" : "bouton-secondaire text-encre-2"
          )}
        >
          <span className="text-lecture font-extrabold tracking-tight">{o.label}</span>
          {o.detail && (
            <span className={cn("mt-0.5 text-legende leading-tight", valeur === o.id ? "bouton-sous" : "text-encre-4")}>
              {o.detail}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Un nombre qu'on règle au pouce : − / + et glissière. */
function Reglage({
  label,
  unite,
  valeur,
  min,
  max,
  pas = 1,
  onChange,
}: {
  label: string;
  unite: string;
  valeur: number;
  min: number;
  max: number;
  pas?: number;
  onChange: (v: number) => void;
}) {
  const t = useT();
  const borne = (v: number) => Math.min(max, Math.max(min, Math.round(v / pas) * pas));
  return (
    <div className="glass-soft rounded-[21px] px-[21px] pt-[13px] pb-[21px]">
      <div className="flex items-center justify-between">
        <span className="mono-label text-encre-3">{label}</span>
        <div className="flex items-center gap-[13px]">
          <button
            type="button"
            onClick={() => onChange(borne(valeur - pas))}
            aria-label={t("{label} moins", { label })}
            className="bouton-secondaire bouton--or grid size-[34px] place-items-center"
          >
            <Minus className="size-4" />
          </button>
          <span className="min-w-[89px] text-center text-nom leading-none font-black tracking-tight tabular-nums">
            {String(valeur).replace(".", ",")}
            <span className="ms-1 text-corps font-bold text-encre-3">{unite}</span>
          </span>
          <button
            type="button"
            onClick={() => onChange(borne(valeur + pas))}
            aria-label={t("{label} plus", { label })}
            className="bouton-secondaire bouton--or grid size-[34px] place-items-center"
          >
            <Plus className="size-4" />
          </button>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={pas}
        value={valeur}
        onChange={(e) => onChange(borne(Number(e.target.value)))}
        aria-label={label}
        className="mt-[13px] w-full accent-foreground"
      />
    </div>
  );
}

/* ───────────────────────────── La page ───────────────────────────── */

export default function InscriptionPage() {
  const router = useRouter();
  const session = useSession();
  const t = useT();
  const [etape, setEtape] = useState<Etape>("accueil");
  const [f, setF] = useState<Formulaire>(VIDE);
  const [motDePasse, setMotDePasse] = useState("");
  const [voir, setVoir] = useState(false);
  const [piege, setPiege] = useState("");
  const [refs, setRefs] = useState<Partial<Record<Angle, string>>>({});
  const [prise, setPrise] = useState<Angle | null>(null);
  const [pseudoEtat, setPseudoEtat] = useState<"?" | "libre" | "pris" | "verif">("?");
  const [ouvert, setOuvert] = useState<boolean | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [nomFinal, setNomFinal] = useState<string | null>(null);
  const [avertissement, setAvertissement] = useState<string | null>(null);
  const [aRenvoyer, setARenvoyer] = useState(false);
  // La politique de confidentialité : la case obligatoire, celle d'un parent
  // avant 15 ans, la carte hors de l'app (facultative), et sa lecture.
  const [accord, setAccord] = useState(false);
  const [accordParent, setAccordParent] = useState(false);
  const [horsApp, setHorsApp] = useState(false);
  const [lecture, setLecture] = useState(false);
  // Revenu de Google ou Apple : le compte existe déjà, provisoire.
  const [sociale, setSociale] = useState<Fournisseur | null>(null);
  // Venu par le lien d'une équipe (mode Team, /equipe/[jeton]) : le compte
  // entre dans Bola sans attendre l'admin et l'équipe l'attend ; le parcours
  // est plus court (pas les quatre photos en pied).
  const [equipe, setEquipe] = useState<string | null>(null);
  // Venu par le lien d'un joueur, ou avec son code : son parrain (parrainage).
  const [parrain, setParrain] = useState<{ p: Parrain; canal: Canal } | null>(null);
  // Un code que le réseau n'a pas laissé lire : envoyé brut à l'inscription.
  const [codeNonLu, setCodeNonLu] = useState<{ code: string; canal: Canal } | null>(null);
  const parrainEnvoye = parrain
    ? { parrain: parrain.p.code, canal: parrain.canal }
    : codeNonLu
      ? { parrain: codeNonLu.code, canal: codeNonLu.canal }
      : null;
  const [codeOuvert, setCodeOuvert] = useState(false);
  const [codeSaisi, setCodeSaisi] = useState("");
  const [codeEtat, setCodeEtat] = useState<"?" | "verif" | "inconnu">("?");
  // Le compte créé entre-t-il aussitôt (lien d'équipe ou parrain) ?
  const [entre, setEntre] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const j = q.get("equipe");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique de l'URL au montage
    if (j) setEquipe(j);
    if (j) return;
    const lien = normaliserCode(q.get("parrain") ?? "");
    const garde = codeValide(lien) ? { code: lien, canal: "lien" as const } : codeGarde();
    if (!garde) return;
    let annule = false;
    lireParrainTenace(garde.code)
      .then((p) => {
        if (annule || !p) return;
        setCodeNonLu(null);
        garderCode(p.code, garde.canal);
        setParrain({ p, canal: garde.canal });
        // Un code tapé avant un détour par Google ou Apple se retrouve dans son champ.
        if (garde.canal === "code") {
          setCodeSaisi(p.code);
          setCodeOuvert(true);
        }
      })
      .catch(() => {
        if (!annule) setCodeNonLu(garde);
      });
    return () => {
      annule = true;
    };
  }, []);
  // Le compte ouvert, la page Team ouvre aussitôt la signature de l'équipe.
  const apres = equipe ? `/bola-team?lien=${encodeURIComponent(equipe)}` : "/";
  const fini = etape === "fini";
  // Par Google ou Apple : ni email (le fournisseur le donne), ni mot de passe.
  // Venu par un lien (équipe, parrain) : pas les quatre photos en pied.
  const court = !!equipe || !!parrain || !ANGLES_A_L_INSCRIPTION;
  // Venu pour suivre : ni gabarit ni photos en pied (lib/sfl/compte.ts).
  const supporter = f.compte === "supporter" && !equipe;
  const etapes: readonly Etape[] = ETAPES.filter((e) => !((court || supporter) && e === "angles") && !(supporter && e === "gabarit"));
  /** Les étapes comptées par la barre de progression (ni l'accueil, ni la fin). */
  const parcours = etapes.slice(1, -1);
  /** L'étape qui crée le compte. */
  const derniere = etapes[etapes.length - 2];

  // L'entonnoir de getbola.app : chaque écran atteint, puis le compte créé
  // (lib/sfl/site-visites.ts ; Admin → Analytics → Acquisition).
  useEffect(() => {
    if (etape !== "fini") noterSite(etape === "accueil" ? "inscription" : etape);
  }, [etape]);
  useEffect(() => {
    if (nomFinal) noterSite("cree");
  }, [nomFinal]);

  // Un membre déjà connecté n'a rien à faire ici. Pas pendant la création :
  // un compte qui entre aussitôt est connecté avant d'avoir fini.
  useEffect(() => {
    if (session && !session.enAttente && !envoi && (!fini || equipe)) router.replace(apres);
  }, [session, envoi, fini, equipe, apres, router]);

  // Un code tapé : vérifié en tapant, comme le pseudo.
  const codeNormalise = normaliserCode(codeSaisi);
  useEffect(() => {
    if (!codeOuvert || !codeValide(codeNormalise)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- réinitialise l'état d'une requête réseau
      setCodeEtat("?");
      return;
    }
    if (parrain?.p.code === codeNormalise) return;
    setCodeEtat("verif");
    let annule = false;
    const t = setTimeout(() => {
      lireParrain(codeNormalise)
        .then((p) => {
          if (annule) return;
          setCodeNonLu(null);
          if (p) {
            garderCode(p.code, "code");
            setParrain({ p, canal: "code" });
            setCodeEtat("?");
          } else {
            setParrain(null);
            setCodeEtat("inconnu");
          }
        })
        .catch(() => {
          if (annule) return;
          setCodeEtat("?");
          setCodeNonLu({ code: codeNormalise, canal: "code" });
        });
    }, 420);
    return () => {
      annule = true;
      clearTimeout(t);
    };
  }, [codeOuvert, codeNormalise, parrain]);

  // Brouillon : une page rechargée ne fait pas tout recommencer (le mot de
  // passe et les photos ne sont jamais gardés).
  useEffect(() => {
    try {
      const brut = sessionStorage.getItem(BROUILLON);
      if (!brut) return;
      const b = JSON.parse(brut) as { f: Formulaire; etape: Etape };
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique d'un stockage externe au montage
      setF({ ...VIDE, ...b.f });
      if (ETAPES.indexOf(b.etape) > 0 && ETAPES.indexOf(b.etape) <= ETAPES.indexOf("gabarit")) setEtape(b.etape);
    } catch {}
  }, []);
  useEffect(() => {
    if (fini) return;
    try {
      sessionStorage.setItem(BROUILLON, JSON.stringify({ f, etape }));
    } catch {}
  }, [f, etape, fini]);

  // Retour de Google ou Apple : un refus à dire, ou un compte provisoire à
  // finir. Un membre qui s'est trompé de bouton (même email qu'un compte de
  // la ligue) est renvoyé à sa connexion, et le compte provisoire supprimé.
  useEffect(() => {
    const refus = refusAuRetour();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique de l'adresse au retour du fournisseur
    if (refus) setErreur(refus);
    let annule = false;
    void (async () => {
      const fournisseur = await inscriptionSocialeEnCours();
      const jeton = fournisseur && (await jetonServeur());
      if (!fournisseur || !jeton || annule) return;
      const r = await fetch("/api/inscription/sociale", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${jeton}` },
        body: JSON.stringify({ action: "verifier" }),
      }).catch(() => null);
      const d = (await r?.json().catch(() => null)) as
        | { ok?: boolean; dejaMembre?: boolean; email?: string | null; prenom?: string; nom?: string; error?: string }
        | null;
      if (annule) return;
      if (!r?.ok || !d?.ok) {
        setErreur(d?.error ?? "Serveur de la ligue injoignable.");
        return;
      }
      if (d.dejaMembre) {
        await oublierSessionServeur();
        setErreur(
          // Traduite à l'affichage (la phrase française reste la clé).
          `Tu as déjà un compte avec cet email. Connecte-toi avec ton pseudo, puis lie ${NOM_FOURNISSEUR[fournisseur]} dans Réglages.`
        );
        return;
      }
      setSociale(fournisseur);
      const garde = codeGarde();
      if (garde) noterVisite(garde.code, "commence");
      setF((x) => ({
        ...x,
        prenom: x.prenom || d.prenom || "",
        nom: x.nom || d.nom || "",
        email: d.email ?? x.email,
      }));
      setEtape((e) => (e === "accueil" ? "identite" : e));
    })();
    return () => {
      annule = true;
    };
  }, []);

  // Les inscriptions sont-elles ouvertes (clé serveur posée) ?
  useEffect(() => {
    fetch("/api/inscription?pseudo=___")
      .then((r) => setOuvert(r.status !== 503))
      .catch(() => setOuvert(true));
  }, []);

  // Le pseudo est-il libre ? Vérifié en tapant, sans attendre la fin.
  const pseudo = normaliserPseudo(f.pseudo);
  useEffect(() => {
    if (erreurPseudo(pseudo)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- réinitialise l'état d'une requête réseau
      setPseudoEtat("?");
      return;
    }
    setPseudoEtat("verif");
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/inscription?pseudo=${encodeURIComponent(pseudo)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d: { libre?: boolean }) => setPseudoEtat(d.libre === false ? "pris" : d.libre ? "libre" : "?"))
        .catch(() => {});
    }, 420);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [pseudo]);

  const maj = useCallback(<K extends keyof Formulaire>(k: K, v: Formulaire[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setErreur(null);
  }, []);

  const nomCarte = nomFinal ?? (capitaliser(nettoyerNom(f.prenom)) || t("Toi"));
  const ans = age(f.naissance);
  const carte = useMemo(
    () => ({
      name: nomCarte,
      username: pseudo ? `@${pseudo}` : undefined,
      position: f.poste,
      overall: ovr(STATS_DEPART),
      stats: STATS_DEPART,
      supporter,
    }),
    [nomCarte, pseudo, f.poste, supporter]
  );

  /** L'étape peut-elle être quittée ? Renvoie la raison sinon. */
  function bloquant(e: Etape): string | null {
    switch (e) {
      case "identite":
        if (!nettoyerNom(f.prenom)) return t("Ton prénom.");
        if (!nettoyerNom(f.nom)) return t("Ton nom.");
        if (!f.sexe) return t("Homme ou femme ?");
        return null;
      case "jeu":
        if (ans === null) return t("Ta date de naissance.");
        if (ans < BORNES.ageMin || ans > 90) return t("Vérifie ta date de naissance.");
        return null;
      case "angles":
        return ANGLES.every((a) => refs[a.id]) ? null : t("Les quatre photos.");
      case "compte": {
        const ep = erreurPseudo(pseudo);
        if (ep) return `${t("Pseudo")} : ${t(ep)}`;
        if (pseudoEtat === "pris") return t("Ce pseudo est déjà pris.");
        if (sociale) return null;
        if (!emailValide(f.email)) return t("Ton email.");
        if (motDePasse.length < BORNES.motDePasse) return t("Mot de passe : {n} caractères au moins.", { n: BORNES.motDePasse });
        return null;
      }
      default:
        return null;
    }
  }

  const mineur = ans !== null && ans < AGE_ACCORD_PARENT;
  /** Les cases de la politique, à l'étape qui crée le compte. */
  function bloquantAccord(): string | null {
    if (!accord) return t("Coche la case de la politique de confidentialité.");
    if (mineur && !accordParent) return t("L'accord d'un de tes parents.");
    return null;
  }
  /** L'accord, sous la session qui vient de naître ; il attend la prochaine ouverture s'il ne peut pas partir. */
  const enregistrerAccord = (nom: string) =>
    donnerAccord(nom, { horsApp, parent: mineur && accordParent, ou: "inscription" });

  function aller(sens: 1 | -1) {
    const i = etapes.indexOf(etape);
    if (sens === 1) {
      const b = bloquant(etape);
      if (b) {
        setErreur(b);
        navigator.vibrate?.([10, 40, 10]);
        return;
      }
    }
    setErreur(null);
    if (etape === "accueil" && sens === 1 && parrain) noterVisite(parrain.p.code, "commence");
    const suivante = etapes[Math.min(etapes.length - 1, Math.max(0, i + sens))];
    setEtape(suivante);
    document.getElementById("inscription-scroll")?.scrollTo({ top: 0 });
  }

  async function creer() {
    const b = bloquant("compte") ?? bloquantAccord();
    if (b) {
      setErreur(b);
      return;
    }
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await fetch("/api/inscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...f,
          compte: supporter ? "supporter" : "joueur",
          sexe: f.sexe ?? undefined,
          pseudo,
          motDePasse,
          site: piege,
          ...(equipe ? { equipe } : (parrainEnvoye ?? {})),
        }),
      });
      const d = (await r.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        champ?: string;
        name?: string;
        entre?: boolean;
      };
      if (!r.ok || !d.ok || !d.name) {
        setErreur(t(d.error ?? "Création impossible pour l'instant."));
        if (d.champ === "pseudo" || d.champ === "email") {
          if (d.champ === "pseudo") setPseudoEtat("pris");
          setEtape("compte");
        }
        return;
      }
      const nom = d.name;
      setEntre(!!d.entre);
      if (d.entre && parrainEnvoye) oublierCode();
      // Connexion immédiate, puis les quatre prises, envoyées sous sa
      // propre session.
      const connexion = await signIn(pseudo, motDePasse);
      await enregistrerAccord(nom);
      const photosOk = connexion.ok ? await envoyerPhotos() : false;
      if (!connexion.ok) setAvertissement(t("Ton compte est créé. Connecte-toi avec @{pseudo} pour entrer.", { pseudo }));
      try {
        sessionStorage.removeItem(BROUILLON);
      } catch {}
      setNomFinal(nom);
      navigator.vibrate?.([12, 60, 24]);
      // Il entre : l'app s'ouvre aussitôt sur la suite (ville, carte, révélation).
      if (d.entre && connexion.ok && photosOk) return entrer(nom);
      setEtape("fini");
    } catch {
      setErreur(t("Pas de réseau. Réessaie dans un instant."));
    } finally {
      setEnvoi(false);
    }
  }

  /** Par Google ou Apple : la route pose le nom, le pseudo et la fiche. */
  async function finirSociale() {
    const b = bloquant(derniere) ?? bloquantAccord();
    if (b) {
      setErreur(b);
      return;
    }
    setEnvoi(true);
    setErreur(null);
    try {
      const jeton = await jetonServeur();
      if (!jeton) {
        setSociale(null);
        setEtape("accueil");
        setErreur(t("La connexion a expiré. Recommence avec Google."));
        return;
      }
      const { email: _email, sexe, ...fiche } = f;
      void _email;
      const r = await fetch("/api/inscription/sociale", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${jeton}` },
        body: JSON.stringify({
          action: "finir",
          ...fiche,
          compte: supporter ? "supporter" : "joueur",
          sexe: sexe ?? undefined,
          pseudo,
          site: piege,
          ...(parrainEnvoye ?? {}),
        }),
      });
      const d = (await r.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        champ?: string;
        name?: string;
        entre?: boolean;
      };
      if (!r.ok || !d.ok || !d.name) {
        setErreur(t(d.error ?? "Création impossible pour l'instant."));
        if (d.champ === "pseudo") {
          setPseudoEtat("pris");
          setEtape("compte");
        }
        return;
      }
      const nom = d.name;
      setEntre(!!d.entre);
      if (d.entre && parrainEnvoye) oublierCode();
      // La session Supabase est déjà là : elle devient la session de ligue
      // (en attente, sauf venu par un parrain), puis les photos partent sous elle.
      await bootstrapServerSession();
      await enregistrerAccord(nom);
      const photosOk = await envoyerPhotos();
      try {
        sessionStorage.removeItem(BROUILLON);
      } catch {}
      setNomFinal(nom);
      navigator.vibrate?.([12, 60, 24]);
      if (d.entre && photosOk) return entrer(nom);
      setEtape("fini");
    } catch {
      setErreur(t("Pas de réseau. Réessaie dans un instant."));
    } finally {
      setEnvoi(false);
    }
  }

  /** Demi-tour d'un compte provisoire : il est supprimé. */
  async function annulerSociale() {
    const jeton = await jetonServeur();
    if (jeton) {
      await fetch("/api/inscription/sociale", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${jeton}` },
        body: JSON.stringify({ action: "annuler" }),
      }).catch(() => {});
    }
    await oublierSessionServeur();
    router.replace("/");
  }

  /** Les quatre prises, sous la session du joueur (rien à envoyer sans elles). */
  async function envoyerPhotos(): Promise<boolean> {
    if (Object.keys(refs).length === 0) return true;
    const ok = (await envoyerReferences(refs)).length === 0;
    setARenvoyer(!ok);
    setAvertissement(ok ? null : t("Certaines photos ne sont pas parties."));
    return ok;
  }

  /** Le compte est ouvert : droit dans l'app, que l'accueil prend en main sans bienvenue. */
  function entrer(nom: string) {
    marquerArriveeParInscription(nom);
    router.replace(apres);
  }

  /* ─────────────── Le contenu de chaque étape ─────────────── */

  const titres: Record<Etape, [string, string?]> = {
    accueil: [t("Crée ta carte.")],
    identite: [t("Qui es-tu ?")],
    jeu: [t(supporter ? "Ta date de naissance." : "Ton jeu.")],
    gabarit: [t("Ton gabarit.")],
    angles: [t("Tes quatre angles."), t("Même cadre pour toute la ligue : tes skins naîtront de ces quatre photos.")],
    compte: [t(sociale ? "Ton nom de joueur." : "Ton compte.")],
    fini: [t("Bienvenue, {nom}.", { nom: nomCarte })],
  };

  const etapeIndex = parcours.indexOf(etape);
  const avecCarte = etape !== "angles";
  // Les étapes longues (jeu, gabarit) passent la carte au segment suivant de
  // la suite d'or : 0,236 de l'écran, carte à 0,382 ; « Ton compte », avec
  // l'accord sous le pouce, encore au suivant (0,146, carte à 0,236).
  const compacte = etape === "gabarit" || etape === "jeu" || etape === "compte";
  const [titre, sousTitre] = titres[etape];

  let corps: React.ReactNode = null;
  switch (etape) {
    case "accueil": {
      // « Tu viens pour jouer ou pour suivre ? » (lib/sfl/compte.ts) ; un lien d'équipe, c'est pour jouer.
      const choix = equipe ? null : (
        <div className="mb-[13px]">
          <p className="mono-label mb-[8px] px-[13px] text-encre-3">{t("Tu viens pour")}</p>
          <Puces
            options={[
              { id: "joueur" as const, label: t("Jouer"), detail: t("Ta carte notée, tes matchs") },
              { id: "supporter" as const, label: t("Suivre"), detail: t("Les Actus, tes joueurs") },
            ]}
            valeur={f.compte}
            onChange={(v) => maj("compte", v)}
            colonnes={2}
          />
        </div>
      );
      // Un code de parrain se tape ici (on peut l'avoir reçu de vive voix).
      if (equipe || sociale || parrain?.canal === "lien") {
        corps = choix;
        break;
      }
      const code = codeOuvert ? (
        <Champ
          label={t("Code")}
          note={
            codeEtat === "inconnu" ? (
              <span className="text-[#c8352b] dark:text-[#FF6B5E]">{t("Code inconnu.")}</span>
            ) : parrain ? (
              <span className="text-encre-3">
                <Check className="me-1 inline size-3.5" />
                {parrain.p.affiche}
              </span>
            ) : null
          }
        >
          <span className="flex items-center">
            <input
              autoFocus
              value={codeSaisi}
              onChange={(e) => {
                setCodeSaisi(e.target.value);
                if (parrain) {
                  setParrain(null);
                  oublierCode();
                }
                setErreur(null);
              }}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={21}
              dir="ltr"
              placeholder={t("code")}
              className={SAISIE}
            />
            {codeEtat === "verif" && <Loader2 className="size-4 shrink-0 animate-spin text-encre-4" />}
          </span>
        </Champ>
      ) : (
        <button
          type="button"
          onClick={() => setCodeOuvert(true)}
          className="bouton-discret -ms-[8px] px-[8px] py-[8px] text-corps font-semibold"
        >
          {t("J'ai un code")}
        </button>
      );
      corps = (
        <>
          {choix}
          {code}
        </>
      );
      break;
    }
    case "identite":
      corps = (
        <div className="flex flex-col gap-[13px]">
          <Champ label={t("Prénom")}>
            <input
              autoFocus
              value={f.prenom}
              onChange={(e) => maj("prenom", e.target.value)}
              autoComplete="given-name"
              placeholder={t("Prénom")}
              dir="auto"
              className={SAISIE}
            />
          </Champ>
          <Champ label={t("Nom")}>
            <input
              value={f.nom}
              onChange={(e) => maj("nom", e.target.value)}
              autoComplete="family-name"
              placeholder={t("Nom")}
              dir="auto"
              className={SAISIE}
            />
          </Champ>
          <Puces
            options={SEXES.map((x) => ({ id: x, label: t(x === "homme" ? "Homme" : "Femme") }))}
            valeur={f.sexe as Sexe}
            onChange={(v) => maj("sexe", v)}
            colonnes={2}
          />
        </div>
      );
      break;
    case "gabarit":
      corps = (
        <div className="flex flex-col gap-[13px]">
          <Reglage label={t("Taille")} unite={t("cm")} valeur={f.taille} min={BORNES.taille.min} max={BORNES.taille.max} onChange={(v) => maj("taille", v)} />
          <Reglage label={t("Poids")} unite={t("kg")} valeur={f.poids} min={BORNES.poids.min} max={BORNES.poids.max} onChange={(v) => maj("poids", v)} />
          <Reglage label={t("Pointure")} unite="EU" valeur={f.pointure} min={BORNES.pointure.min} max={BORNES.pointure.max} pas={0.5} onChange={(v) => maj("pointure", v)} />
          <div>
            <p className="mono-label mb-[8px] px-[13px] text-encre-3">{t("Maillot")}</p>
            <Puces
              options={MAILLOTS.map((m) => ({ id: m, label: m }))}
              valeur={f.maillot}
              onChange={(v) => maj("maillot", v)}
              colonnes={6}
            />
          </div>
        </div>
      );
      break;
    case "jeu":
      corps = (
        <div className="flex flex-col gap-[21px]">
          <Champ
            label={t("Né le")}
            note={ans !== null && ans >= 0 ? <span className="text-encre-3">{t("{n} ans", { n: ans })}</span> : null}
          >
            <input
              type="date"
              value={f.naissance}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => maj("naissance", e.target.value)}
              autoComplete="bday"
              className={cn(SAISIE, "[color-scheme:dark]")}
            />
          </Champ>
          {!supporter && (<>
          <div>
            <p className="mono-label mb-[8px] px-[13px] text-encre-3">{t("Poste")}</p>
            <Puces
              options={POSTES.map((p) => ({ id: p.id, label: p.id, detail: t(p.label) }))}
              valeur={f.poste}
              onChange={(v) => maj("poste", v)}
            />
          </div>
          <div>
            <p className="mono-label mb-[8px] px-[13px] text-encre-3">{t("Pied fort")}</p>
            <Puces
              options={PIEDS.map((p) => ({ id: p, label: t(p.charAt(0).toUpperCase() + p.slice(1)) }))}
              valeur={f.pied}
              onChange={(v) => maj("pied", v)}
            />
          </div>
          </>)}
        </div>
      );
      break;
    case "angles":
      corps = (
        <div className="grid grid-cols-2 gap-[13px]">
          {ANGLES.map((a, i) => {
            const src = refs[a.id];
            const prochaine = !src && ANGLES.findIndex((x) => !refs[x.id]) === i;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setPrise(a.id)}
                className={cn(
                  "relative aspect-[3/4] overflow-hidden rounded-[21px] text-start transition-all active:scale-[0.98]",
                  src ? "bg-black" : "glass-soft",
                  prochaine && "ring-2 ring-foreground"
                )}
              >
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element -- data URL locale
                  <img src={src} alt={t(a.label)} className="absolute inset-0 size-full object-cover" />
                ) : (
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="text-[55px] leading-none font-black text-foreground/10 tabular-nums">{i + 1}</span>
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-[13px] pt-[21px] pb-[13px]">
                  <span className="text-corps font-bold text-white">{t(a.label)}</span>
                  {src ? <RotateCcw className="size-3.5 text-white/70" /> : null}
                </span>
              </button>
            );
          })}
        </div>
      );
      break;
    case "compte":
      corps = (
        <div className="flex flex-col gap-[13px]">
          <Champ
            label={t("Pseudo")}
            note={
              pseudoEtat === "pris" ? (
                <span className="text-[#c8352b] dark:text-[#FF6B5E]">{t("Déjà pris.")}</span>
              ) : pseudoEtat === "libre" ? (
                <span className="text-encre-3">
                  <Check className="me-1 inline size-3.5" />
                  {t(sociale ? "Libre." : "Libre. C\u2019est aussi ton identifiant.")}
                </span>
              ) : null
            }
          >
            <span dir="ltr" className="flex items-center">
              <span className="text-titre-m font-bold text-encre-4">@</span>
              <input
                autoFocus
                value={f.pseudo}
                onChange={(e) => maj("pseudo", normaliserPseudo(e.target.value))}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="username"
                maxLength={20}
                placeholder={t("pseudo")}
                className={SAISIE}
              />
              {pseudoEtat === "verif" && <Loader2 className="size-4 shrink-0 animate-spin text-encre-4" />}
            </span>
          </Champ>
          {!sociale && (
            <Champ label={t("Email")}>
              <input
                type="email"
                inputMode="email"
                value={f.email}
                onChange={(e) => maj("email", e.target.value.trim())}
                autoCapitalize="none"
                autoComplete="email"
                dir="ltr"
                placeholder="toi@exemple.fr"
                className={SAISIE}
              />
            </Champ>
          )}
          {!sociale && (
            <Champ label={t("Mot de passe")}>
              <span dir="ltr" className="flex items-center gap-2">
                <input
                  type={voir ? "text" : "password"}
                  value={motDePasse}
                  onChange={(e) => {
                    setMotDePasse(e.target.value);
                    setErreur(null);
                  }}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  className={SAISIE}
                />
                <button type="button" onClick={() => setVoir((v) => !v)} aria-label={t(voir ? "Masquer" : "Afficher")} className="text-encre-3">
                  {voir ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </span>
            </Champ>
          )}
          {/* Champ piège : invisible pour un humain, rempli par les robots. */}
          <input
            tabIndex={-1}
            aria-hidden
            autoComplete="off"
            value={piege}
            onChange={(e) => setPiege(e.target.value)}
            className="absolute -left-[9999px] h-0 w-0 opacity-0"
          />
        </div>
      );
      break;
    case "fini":
      corps = (
        <div className="flex flex-col gap-[13px]">
          {!entre && <div className="glass-soft rounded-[21px] px-[21px] py-[13px]">
            <p className="mono-label text-encre-3">{t("En attente")}</p>
            <p className="mt-[8px] text-lecture leading-snug font-semibold">
              {t("La ligue valide ton entrée. Ta carte s'ouvre dès que c'est fait.")}
            </p>
          </div>}
          {avertissement && <p className="px-[13px] text-corps text-[#c8352b] dark:text-[#FF6B5E]">{avertissement}</p>}
          {aRenvoyer && nomFinal && (
            <button
              type="button"
              disabled={envoi}
              onClick={async () => {
                setEnvoi(true);
                await envoyerPhotos();
                setEnvoi(false);
              }}
              className="bouton-secondaire bouton--or py-[13px] text-ligne font-semibold"
            >
              {t("Renvoyer les photos")}
            </button>
          )}
        </div>
      );
      break;
  }

  /* ─────────────── La mise en page ─────────────── */

  const accueil = etape === "accueil";
  const action = t(accueil ? "Commencer" : etape === derniere ? "Créer mon compte" : fini ? "Entrer" : "Continuer");

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-background" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="orbs" aria-hidden>
        <i />
        <i />
        <i />
      </div>

      {/* Barre du haut : retour + progression */}
      {!accueil && !fini && (
        <div className="relative z-10 mx-auto flex w-full max-w-[420px] items-center gap-[13px] px-[21px] pt-[8px] pb-[8px]">
          <button
            type="button"
            onClick={() => aller(-1)}
            aria-label={t("Retour")}
            className="bouton-discret -ms-2 grid size-[34px] shrink-0 place-items-center"
          >
            <ChevronLeft className="size-5 rtl:-scale-x-100" />
          </button>
          <div className="flex flex-1 gap-[5px]">
            {parcours.map((p, i) => (
              <span
                key={p}
                className={cn(
                  "h-[3px] flex-1 rounded-full transition-colors duration-500",
                  i <= etapeIndex ? "bg-foreground" : "bg-foreground/15"
                )}
              />
            ))}
          </div>
        </div>
      )}

      <div id="inscription-scroll" className="relative z-10 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex min-h-full w-full max-w-[420px] flex-col px-[21px]">
          {/* Le petit segment (0,382) : la carte qui se remplit */}
          {avecCarte && (
            <div
              className={cn(
                "flex items-end justify-center transition-[height] duration-500",
                accueil || fini
                  ? "h-[52dvh] min-h-[340px]"
                  : etape === "compte"
                    ? "h-[14.6dvh] min-h-[96px]"
                    : compacte
                      ? "h-[23.6dvh] min-h-[150px]"
                      : "h-[38.2dvh] min-h-[230px]"
              )}
            >
              <div
                key={fini ? "fini" : "carte"}
                className={cn(fini && "animate-in zoom-in-90 fade-in duration-700")}
                style={{ filter: "drop-shadow(0 21px 34px rgba(0,0,0,.55))" }}
              >
                <BolaCard {...carte} size={accueil || fini ? 1 : etape === "compte" ? 0.236 : compacte ? 0.382 : 0.618} />
              </div>
            </div>
          )}

          {/* Le grand segment (0,618) : la question */}
          <div className="flex flex-1 flex-col pt-[34px]">
            {accueil && (
              <div className="flex items-center justify-between gap-[13px]">
                <p className="mono-label text-encre-3">
                  {parrain
                    ? `${t("Invité par {nom}", { nom: parrain.p.affiche })}${parrain.p.sfl ? ` · ${t("Bola Team offert un mois")}` : ""}`
                    : "Bola"}
                </p>
                {!sociale && <ChoixLangue />}
              </div>
            )}
            {/* La taille AVANT l'interligne : tailwind-merge retire un leading-*
                placé avant un text-[…], qui peut porter le sien. */}
            <h1 className={cn("font-extrabold tracking-tight", accueil || fini ? "mt-[8px] text-affiche" : "text-nom", "leading-[1.05]")}>
              {titre}
            </h1>
            {sousTitre && <p className="mt-[8px] text-corps leading-snug text-encre-3">{sousTitre}</p>}
            <div className="mt-[21px]">{corps}</div>
            {accueil && ouvert === false && (
              <p className="mt-[13px] text-corps text-encre-3">
                {t("Les inscriptions ouvrent bientôt. En attendant, l'admin te donne ton accès.")}
              </p>
            )}
            {erreur && <p role="alert" className="mt-[13px] px-[13px] text-corps font-medium text-[#c8352b] dark:text-[#FF6B5E]">{t(erreur)}</p>}
            <div className="min-h-[34px] flex-1" />
          </div>
        </div>
      </div>

      {/* L'action, toujours sous le pouce */}
      <div
        className="relative z-10 mx-auto w-full max-w-[420px] px-[21px] pt-[13px]"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 21px)" }}
      >
        {etape === derniere && (
          <div className="mb-[8px]">
            <CaseAccord
              coche={accord}
              onChange={(v) => {
                setAccord(v);
                setErreur(null);
              }}
            >
              <PhraseAccord onLire={() => setLecture(true)} />
            </CaseAccord>
            {mineur && (
              <CaseAccord coche={accordParent} onChange={setAccordParent}>
                {t(PHRASE_PARENT)}
              </CaseAccord>
            )}
            <CaseAccord coche={horsApp} onChange={setHorsApp} note={t("Facultatif")}>
              {t("Bola peut aussi montrer ma carte dans ses vidéos et ses posts, hors de l'app.")}
            </CaseAccord>
          </div>
        )}
        <button
          type="button"
          disabled={envoi || (accueil && ouvert === false) || (etape === derniere && !!bloquantAccord())}
          onClick={() => {
            if (fini) router.replace(apres);
            else if (etape === derniere) void (sociale ? finirSociale() : creer());
            else aller(1);
          }}
          className={cn(
            "bouton-principal bouton--vert flex w-full items-center justify-center gap-2 py-[17px] text-lecture font-bold",
            (envoi || (accueil && ouvert === false) || (etape === derniere && !!bloquantAccord())) && "opacity-40"
          )}
        >
          {envoi && <Loader2 className="size-4 animate-spin" />}
          {action}
        </button>
        {accueil && !sociale && !equipe && ouvert !== false && (
          <BoutonsSociaux retour="/inscription" inscription enLigne onErreur={setErreur} className="mt-[8px]" />
        )}
        {accueil &&
          (sociale ? (
            <button
              type="button"
              onClick={() => void annulerSociale()}
              className="bouton-discret mt-[13px] block w-full py-[8px] text-center text-corps font-semibold"
            >
              {t("Annuler")}
            </button>
          ) : (
            <Link href="/" className="bouton-discret mt-[13px] block py-[8px] text-center text-corps font-semibold">
              {t("J'ai déjà un compte")}
            </Link>
          ))}
      </div>

      {lecture && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-background" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <LecturePolitique onRetour={() => setLecture(false)} />
        </div>
      )}

      {prise && (
        <PriseReference
          angle={prise}
          onFermer={() => setPrise(null)}
          onPrise={(dataUrl) => {
            const nouvelles = { ...refs, [prise]: dataUrl };
            setRefs(nouvelles);
            setErreur(null);
            // Enchaîne sur l'angle suivant qui manque : on ne quitte la caméra
            // qu'une fois les quatre faites.
            const suivant = ANGLES.find((a) => !nouvelles[a.id]);
            setPrise(suivant ? suivant.id : null);
          }}
        />
      )}
    </div>
  );
}
