"use client";

// Bola Plus, pour que personne ne passe à côté (Sabri, 16/11/2026 : « propose
// comment rendre ça bien visible sur l'app pour que chaque user ne passe pas à
// côté »). Trois rappels, tous avec le compte à rebours du prix premiers
// joueurs (lib/sfl/compte-a-rebours.ts), tous réservés pour l'instant aux
// comptes qui voient Bola Plus (voitBolaPlus : Ilyes et Sabri) :
//
//   1. CompteARebours : sur la page (l'ouverture et « Ton prix »), en grand,
//      et en une ligne dans la tuile de Ma carte ;
//   2. BandeauBolaPlus : une petite capsule de verre sombre au-dessus de la
//      barre d'onglets (la lune, « Bola Plus », le temps qui reste), sur
//      toutes les pages (sauf Bola Plus, l'admin et les pages sans barre). La
//      croix la range jusqu'au lendemain ;
//   3. OuvertureBolaPlus : à la première ouverture de l'app du jour, une
//      feuille qui monte du bas, comme une feuille d'iOS, l'app visible
//      derrière (« Bola Plus », le prix, le temps qui reste, « Voir
//      l'offre »), une fois par jour et par compte. Elle passe après l'accueil
//      et les annonces (layout.tsx, ApresAccueil).
//
// La forme (Bola, 07/12, sur trois directions : « ça fait un peu trop […]
// j'aime beaucoup […] la feuille ») : une police, deux couleurs, le lime pour
// le seul point du temps. Le maillot collector n'est jamais floqué au nom du
// joueur (« il ne sera pas personnalisé »).
//
// Le temps écoulé, la feuille ne vient plus ; la capsule, elle, compte alors
// jusqu'à la clôture des réponses (vendredi minuit) pour ceux à qui « Je
// viens » demande l'adhésion (Bola, 08/12 ; lib/sfl/relance-bola-plus.ts),
// comme la carte « Bola Plus · J… » de la convocation. Les notifications de
// relance partent du serveur (/api/bola-plus/relance). Ce qui est rangé (la
// croix, « Plus tard ») l'est sur tous les appareils du compte depuis le
// 12/12 (lib/sfl/rangements.ts).

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type CSSProperties } from "react";
import { ChevronRight, X } from "lucide-react";
import { useSession } from "@/hooks/use-session";
import { useClotureDesReponses, useCompteARebours } from "@/hooks/use-compte-a-rebours";
import { useAbonnementRequis, useJourneeOfferte } from "@/hooks/use-abonnement-requis";
import { usePresence } from "@/hooks/use-presence";
import { casesDe, resteCourt, type Reste } from "@/lib/sfl/compte-a-rebours";
import { estMembre, useAbonne } from "@/hooks/use-abonne";
import { JOURNEE_OFFERTE } from "@/lib/sfl/sfl-payant";
import { CADEAU_ANNUEL, PALETTE, PRIX_FORMULE, RESERVATION_SAISON, STATUT_FONDATEUR, VARIABLES_PLUS, fichierVisuel, voitBolaPlus } from "@/lib/sfl/bola-plus";
import { tic } from "@/lib/sfl/haptique";
import { partirDe } from "@/lib/sfl/bola-plus-parcours-store";
import { noterVue } from "@/lib/sfl/bola-plus-vues";
import { ANTON } from "@/components/sfl/actus/ecran";
import { ranger } from "@/lib/sfl/rangements";
import "./bola-plus-rappels.css";

const COULEURS = { ...VARIABLES_PLUS, "--bp-prix": PALETTE.prix, "--bp-nuit": PALETTE.nuit } as CSSProperties;

/** Le jour du téléphone, « 2026-11-16 » : ce qui est rangé l'est jusqu'au lendemain. */
function aujourdhui(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function lu(cle: string): string | null {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}
const EVENEMENT = "bola-plus-rappels";
/** Rangé sur ce téléphone et sur les autres appareils du compte (rangements.ts, 12/12). */
function ecrit(cle: string, valeur: string) {
  ranger(cle, valeur);
  window.dispatchEvent(new Event(EVENEMENT));
}
function abonner(onChange: () => void) {
  window.addEventListener(EVENEMENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENEMENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
/** Rangé aujourd'hui sur ce téléphone ? Avant l'hydratation : oui (rien ne s'affiche avant de savoir). */
function useRangeAujourdhui(cle: string): boolean {
  return useSyncExternalStore(
    abonner,
    () => lu(cle) === aujourdhui(),
    () => true
  );
}

/** Le compte à rebours : en grand (quatre cases) ou en une ligne. */
export function CompteARebours({ reste, variante, className }: { reste: Reste; variante: "grand" | "ligne"; className?: string }) {
  if (reste.fini) return null;
  if (variante === "ligne") {
    return (
      <span className={`bpr-ligne tabular-nums ${className ?? ""}`} aria-label={`Prix premiers joueurs : encore ${resteCourt(reste)}`}>
        <span aria-hidden className="bpr-point" />
        {resteCourt(reste)}
      </span>
    );
  }
  return (
    <div className={`bpr-grand ${className ?? ""}`} role="timer" aria-label={`Prix premiers joueurs : encore ${resteCourt(reste)}`}>
      {casesDe(reste).map((c) => (
        <span key={c.unite} className="bpr-case">
          <span className="bpr-chiffre tabular-nums" style={{ fontFamily: ANTON }}>
            {c.valeur}
          </span>
          <span className="bpr-unite">{c.unite}</span>
        </span>
      ))}
    </div>
  );
}

/** Le compte à rebours de la page Bola Plus, branché sur l'horloge. */
export function CompteAReboursBolaPlus({ variante, className }: { variante: "grand" | "ligne"; className?: string }) {
  const reste = useCompteARebours();
  if (!reste) return null;
  return <CompteARebours reste={reste} variante={variante} className={className} />;
}

/** Les pages où ni le bandeau ni l'écran d'ouverture ne viennent. */
function horsRappel(pathname: string): boolean {
  return pathname.startsWith("/profil/bola-plus") || pathname.startsWith("/admin") || pathname.startsWith("/connexion") || pathname.startsWith("/inscription");
}

/** 2 · La capsule au-dessus de la barre d'onglets. */
export function BandeauBolaPlus() {
  const session = useSession();
  const nom = session?.name ?? null;
  const pathname = usePathname();
  const reste = useCompteARebours();
  const cle = `bola-plus-bandeau-${nom}`;
  const range = useRangeAujourdhui(cle);
  // Abonné : plus de capsule (Bola, 08/12) ; rien non plus tant que Stripe n'a pas répondu.
  const abo = useAbonne(!!nom && voitBolaPlus(nom));
  // Après le prix premiers joueurs (Bola, 08/12, « afficher des chronos ») : pour qui « Je viens » demande
  // l'adhésion, la capsule compte jusqu'à la clôture des réponses, vendredi minuit (CapsuleCloture).
  const requis = useAbonnementRequis();
  if (!nom || !voitBolaPlus(nom) || !reste || horsRappel(pathname) || range || abo === "chargement" || estMembre(abo)) return null;
  if (!reste.fini) return <Capsule temps={reste} cle={cle} />;
  return requis ? <CapsuleCloture cle={cle} /> : null;
}

/** La capsule après le 13/12 : seulement tant que le joueur n'a pas répondu (sa réponse est scellée). */
function CapsuleCloture({ cle }: { cle: string }) {
  const { mine, jour } = usePresence();
  const cloture = useClotureDesReponses(mine ? null : jour);
  if (mine || !cloture || cloture.fini) return null;
  return <Capsule temps={cloture} cle={cle} label={`Réponses à la convocation : encore ${resteCourt(cloture)}`} />;
}

function Capsule({ temps, cle, label }: { temps: Reste; cle: string; label?: string }) {
  // Pour les stats des admins (bola-plus-vues.ts) : montrée une fois par jour, touchée, rangée.
  useEffect(() => noterVue("capsule"), []);
  return (
    <div className="bpr-bandeau" style={COULEURS}>
      <Link href="/profil/bola-plus" className="bpr-bandeau__lien" onClick={() => (tic(), partirDe("bandeau"), noterVue("capsule-touchee"))}>
        {/* eslint-disable-next-line @next/next/no-img-element -- le symbole officiel, en SVG */}
        <img src={LUNE} alt="" width={18} height={18} draggable={false} />
        <span className="bpr-bandeau__nom">Bola Plus</span>
        <span className="bpr-bandeau__temps tabular-nums" aria-label={label}>
          {resteCourt(temps)}
        </span>
        <ChevronRight className="size-4 bpr-bandeau__chevron" aria-hidden />
      </Link>
      <button type="button" aria-label="Ranger jusqu'à demain" className="bpr-bandeau__fermer" onClick={() => (noterVue("capsule-rangee"), ecrit(cle, aujourdhui()))}>
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

const LUNE = "/bola/symbole-blanc.svg";

/** Le maillot collector, sans nom (la tuile de Ma carte). */
export function MaillotCollector({ className }: { className?: string }) {
  return (
    <span className={`bpr-maillot ${className ?? ""}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- déjà à sa taille (public/bola-plus) */}
      <img src={fichierVisuel(CADEAU_ANNUEL.image, 480)} alt="" decoding="async" draggable={false} className="bpr-maillot__image" />
    </span>
  );
}

/** 3 · La feuille Bola Plus, à la première ouverture du jour. */
export function OuvertureBolaPlus() {
  const session = useSession();
  const nom = session?.name ?? null;
  const pathname = usePathname();
  const router = useRouter();
  const reste = useCompteARebours();
  const cle = `bola-plus-ouverture-${nom}`;
  const vu = useRangeAujourdhui(cle);
  // Abonné : plus de feuille (Bola, 08/12) ; elle attend la réponse de Stripe pour ne pas s'ouvrir à un membre.
  const abo = useAbonne(!!nom && voitBolaPlus(nom));
  const offerte = useJourneeOfferte();
  const ouvert = !!nom && voitBolaPlus(nom) && !!reste && !reste.fini && !horsRappel(pathname) && !vu && abo !== "chargement" && !estMembre(abo);

  // Pour les stats des admins (bola-plus-vues.ts) : la feuille montrée.
  useEffect(() => {
    if (ouvert) noterVue("feuille");
  }, [ouvert]);

  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") plusTard();
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  });

  function fermer() {
    ecrit(cle, aujourdhui());
  }
  function plusTard() {
    noterVue("feuille-plus-tard");
    fermer();
  }

  if (!ouvert || !reste || reste.fini) return null;
  // L'annuel, comme la page (Sabri, 23/11 : « par défaut, il est en mode annuel »).
  const p = PRIX_FORMULE.annuel;
  return (
    <div className="bpr-feuille" style={COULEURS} role="dialog" aria-modal="true" aria-labelledby="bpr-feuille-titre">
      <button type="button" className="bpr-feuille__voile" aria-label="Plus tard" onClick={plusTard} />
      <div className="bpr-feuille__corps">
        <div className="bpr-feuille__tete">
          <span className="bpr-feuille__marque">
            {/* eslint-disable-next-line @next/next/no-img-element -- le symbole officiel, en SVG */}
            <img src={LUNE} alt="" width={20} height={20} draggable={false} />
            Bola Plus
          </span>
          <button type="button" className="bpr-feuille__fermer" aria-label="Plus tard" onClick={plusTard}>
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {/* Un paragraphe, pas un titre : les styles d'affiche de l'app (styles-ui.css) passent les titres en Anton. */}
        <p id="bpr-feuille-titre" className="bpr-feuille__titre">
          Prix premiers joueurs
        </p>
        <p className="bpr-feuille__prix tabular-nums">
          {p.mois}&nbsp;€ <span>/ mois</span>
        </p>
        <p className="bpr-feuille__sous tabular-nums">{p.facture}</p>
        {/* Ce qui compte, en jaune (Bola, 08/12 : « quelques infos au jaune pour montrer l'offre ») : ce que la page dit déjà. */}
        <p className="bpr-feuille__atouts">
          Avec l&apos;annuel : <b>statut {STATUT_FONDATEUR}</b> et <b>maillot collector</b>
        </p>
        {/* Bola, 10/12 : payer réserve la Saison officielle 1 ; les dimanches de la saison en cours restent gratuits. */}
        <p className="bpr-feuille__saison">{RESERVATION_SAISON}</p>
        {offerte && <p className="bpr-feuille__saison">{JOURNEE_OFFERTE}</p>}
        <p className="bpr-feuille__temps tabular-nums">
          <span aria-hidden className="bpr-point" />
          Encore {resteCourt(reste)}
        </p>
        <button
          type="button"
          className="bpr-feuille__voir"
          onClick={() => {
            tic();
            noterVue("feuille-ouverte");
            fermer();
            partirDe("ecran-du-jour");
            router.push("/profil/bola-plus");
          }}
        >
          Voir l&apos;offre
        </button>
      </div>
    </div>
  );
}

/**
 * À la place de « Je viens », quand la journée demande un abonnement
 * (lib/sfl/sfl-payant.ts, Sabri 16/11) : « Bola Plus · J8 », et la pastille
 * « S'abonner » qui ouvre la page. Même place, même forme que « Suspendu ».
 */
export function AbonnementRequis({ j, jour, taille = "md", className }: { j: number; jour: string; taille?: "md" | "sm"; className?: string }) {
  // Le temps qui reste pour répondre, vendredi minuit (Bola, 08/12) ; rien quand les réponses sont closes.
  const cloture = useClotureDesReponses(jour);
  const temps = cloture && !cloture.fini ? resteCourt(cloture) : null;
  // Pour les stats des admins (bola-plus-vues.ts) : la carte montrée à la place de « Je viens », touchée.
  useEffect(() => noterVue("requis"), []);
  return (
    <Link
      href="/profil/bola-plus"
      onClick={() => (tic(), partirDe("convocation"), noterVue("requis-touche"))}
      style={COULEURS}
      className={["bpr-requis", taille === "sm" ? "bpr-requis--sm" : "", className].filter(Boolean).join(" ")}
    >
      <span className="bpr-requis__texte">
        <span className="bpr-requis__nom">Bola Plus · J{j}</span>
        <span className="mono-label bpr-requis__sous">
          Pour jouer
          {temps && (
            <span className="tabular-nums" aria-label={`Réponses encore ${temps}`}>
              {" · "}
              {temps}
            </span>
          )}
        </span>
      </span>
      <span className="bpr-requis__action">S&apos;abonner</span>
    </Link>
  );
}

/**
 * La porte de la SFL pour qui n'a pas adhéré (Bola, 08/12 : « renforcer le côté privilégié d'être adhérent
 * SFL » ; use-vue-bola.ts) : en tête des Actus Bola, ce qu'il retrouve en adhérant, et la page Bola Plus.
 */
export function AdhesionSfl({ className }: { className?: string }) {
  return (
    <Link href="/profil/bola-plus" onClick={() => tic()} style={COULEURS} className={["bpr-requis", className].filter(Boolean).join(" ")}>
      <span className="bpr-requis__texte">
        <span className="bpr-requis__nom">La SFL · adhérents</span>
        <span className="mono-label bpr-requis__sous">Classement, missions, Ma saison</span>
      </span>
      <span className="bpr-requis__action">Adhérer</span>
    </Link>
  );
}
