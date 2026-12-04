"use client";

// Bola Plus, pour que personne ne passe à côté (Sabri, 16/11/2026 : « propose
// comment rendre ça bien visible sur l'app pour que chaque user ne passe pas à
// côté »). Trois rappels, tous avec le compte à rebours du prix premiers
// joueurs (lib/sfl/compte-a-rebours.ts), tous réservés pour l'instant aux
// comptes qui voient Bola Plus (voitBolaPlus : Ilyes et Sabri) :
//
//   1. CompteARebours : sur la page (l'ouverture et « Ton prix »), en grand,
//      et en une ligne dans la tuile de Ma carte ;
//   2. BandeauBolaPlus : une pilule violette posée au-dessus de la barre
//      d'onglets, sur toutes les pages (sauf Bola Plus, l'admin et les pages
//      sans barre). La croix la range jusqu'au lendemain ;
//   3. OuvertureBolaPlus : à la première ouverture de l'app du jour, un écran
//      Bola Plus (le compte à rebours, le prix, « Voir l'offre », « Plus
//      tard »), une fois par jour et par compte. Il passe après l'accueil et
//      les annonces (layout.tsx, ApresAccueil).
//
// Le temps écoulé, plus rien ne s'affiche. Aucune notification, aucun appel
// réseau, aucun paiement : ce qui est rangé (la croix, « Plus tard ») reste
// sur le téléphone.

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type CSSProperties } from "react";
import { X } from "lucide-react";
import { useSession } from "@/hooks/use-session";
import { useCompteARebours } from "@/hooks/use-compte-a-rebours";
import { casesDe, resteCourt, type Reste } from "@/lib/sfl/compte-a-rebours";
import { AFFICHE, CADEAU_ANNUEL, COLLECTOR_TOTAL, PALETTE, PRIX_FORMULE, VARIABLES_PLUS, fichierVisuel, flocage, libelleCollector, voitBolaPlus } from "@/lib/sfl/bola-plus";
import { useCollector } from "@/hooks/use-collector";
import { tic } from "@/lib/sfl/haptique";
import { partirDe } from "@/lib/sfl/bola-plus-parcours-store";
import { ANTON } from "@/components/sfl/actus/ecran";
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
function ecrit(cle: string, valeur: string) {
  try {
    localStorage.setItem(cle, valeur);
  } catch {
    /* stockage interdit : le rappel revient à la prochaine ouverture */
  }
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

/** 2 · Le bandeau au-dessus de la barre d'onglets. */
export function BandeauBolaPlus() {
  const session = useSession();
  const nom = session?.name ?? null;
  const pathname = usePathname();
  const reste = useCompteARebours();
  const cle = `bola-plus-bandeau-${nom}`;
  const range = useRangeAujourdhui(cle);
  if (!nom || !voitBolaPlus(nom) || !reste || reste.fini || horsRappel(pathname) || range) return null;
  const f = flocage(nom);
  return (
    <div className="bpr-bandeau" style={COULEURS}>
      {/* 04/12 (Bola : « le visuel est pas ouf ») : ton maillot floqué, ce qu'il t'apporte, le temps qui reste ; plus de texte coupé. */}
      <Link href="/profil/bola-plus" className="bpr-bandeau__lien" onClick={() => (tic(), partirDe("bandeau"))}>
        <MaillotFloque nom={f} className="bpr-bandeau__maillot" />
        <span className="bpr-bandeau__texte">
          <span className="bpr-bandeau__nom">Prix premiers joueurs</span>
          {f && <span className="bpr-bandeau__offre">Maillot floqué {f} offert</span>}
        </span>
        <CompteARebours reste={reste} variante="ligne" className="bpr-bandeau__temps" />
      </Link>
      <button
        type="button"
        aria-label="Ranger jusqu'à demain"
        className="bpr-bandeau__fermer"
        onClick={() => ecrit(cle, aujourdhui())}
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** Le maillot collector, floqué au nom du joueur (comme sur « Ton prix »). */
export function MaillotFloque({ nom, className }: { nom: string | null; className?: string }) {
  return (
    <span className={`bpr-maillot ${className ?? ""}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- déjà à sa taille (public/bola-plus) */}
      <img src={fichierVisuel(CADEAU_ANNUEL.image, 480)} alt="" decoding="async" draggable={false} className="bpr-maillot__image" />
      {nom && <span className="bpr-maillot__nom">{nom}</span>}
    </span>
  );
}

/** 3 · L'écran Bola Plus, à la première ouverture du jour. */
export function OuvertureBolaPlus() {
  const session = useSession();
  const nom = session?.name ?? null;
  const pathname = usePathname();
  const router = useRouter();
  const reste = useCompteARebours();
  const cle = `bola-plus-ouverture-${nom}`;
  const vu = useRangeAujourdhui(cle);
  const ouvert = !!nom && voitBolaPlus(nom) && !!reste && !reste.fini && !horsRappel(pathname) && !vu;

  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermer();
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  });

  function fermer() {
    ecrit(cle, aujourdhui());
  }

  if (!ouvert || !reste || reste.fini) return null;
  // L'annuel, comme la page (Sabri, 23/11 : « par défaut, il est en mode annuel ») : son prix au mois, ce qu'il fait économiser.
  const p = PRIX_FORMULE.annuel;
  const f = flocage(nom);
  return (
    <div className="bpr-ouverture dark" style={COULEURS} role="dialog" aria-modal="true" aria-labelledby="bpr-ouverture-titre">
      {/* 04/12 (Bola : « le visuel est pas ouf ») : plein écran, le stade de la page, les deux logos, ton maillot floqué, le prix annuel. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- déjà à ses tailles (public/bola-plus) */}
      <img src={fichierVisuel(AFFICHE.image, 780)} alt="" decoding="async" draggable={false} className="bpr-ouverture__photo" aria-hidden />
      <div className="bpr-ouverture__fiche">
        <div className="bpr-ouverture__logos" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element -- le logo officiel, en SVG */}
          <img src="/bola/logo-blanc.svg" alt="" width={1000} height={237} draggable={false} className="bpr-ouverture__bola" />
          <span className="bpr-ouverture__sfl" />
        </div>
        <div className="bpr-ouverture__cadeau">
          <MaillotFloque nom={f} className="bpr-ouverture__maillot" />
          <span className="bpr-ouverture__cadeau-titre">{CADEAU_ANNUEL.titre}</span>
          <Collector />
        </div>
        <div className="bpr-ouverture__bas">
          <h2 id="bpr-ouverture-titre" className="bpr-ouverture__titre">
            Prix premiers joueurs
          </h2>
          <p className="bpr-ouverture__prix">
            <span className="tabular-nums" style={{ fontFamily: ANTON }}>
              {p.mois}&nbsp;€
            </span>
            <span className="bpr-ouverture__par">/ mois</span>
          </p>
          <p className="bpr-ouverture__facture tabular-nums">{p.facture}</p>
          <CompteARebours reste={reste} variante="grand" className="bpr-ouverture__temps" />
          <button
            type="button"
            className="bpr-ouverture__voir"
            onClick={() => {
              tic();
              fermer();
              partirDe("ecran-du-jour");
              router.push("/profil/bola-plus");
            }}
          >
            Voir l&apos;offre
          </button>
          <button type="button" className="bpr-ouverture__tard" onClick={fermer}>
            Plus tard
          </button>
        </div>
      </div>
    </div>
  );
}

/** Ce qui reste des 100 maillots, lu côté serveur ; rien sans le vrai nombre. */
function Collector() {
  const restants = useCollector();
  if (restants === null) return null;
  return (
    <span className="bpr-collector tabular-nums">
      <span className="bpr-collector__jauge" aria-hidden>
        <span style={{ width: `${(restants / COLLECTOR_TOTAL) * 100}%` }} />
      </span>
      {libelleCollector(restants)}
    </span>
  );
}

/**
 * À la place de « Je viens », quand la journée demande un abonnement
 * (lib/sfl/sfl-payant.ts, Sabri 16/11) : « Bola Plus · J8 », et la pastille
 * « S'abonner » qui ouvre la page. Même place, même forme que « Suspendu ».
 */
export function AbonnementRequis({ j, taille = "md", className }: { j: number; taille?: "md" | "sm"; className?: string }) {
  return (
    <Link
      href="/profil/bola-plus"
      onClick={() => (tic(), partirDe("convocation"))}
      style={COULEURS}
      className={["bpr-requis", taille === "sm" ? "bpr-requis--sm" : "", className].filter(Boolean).join(" ")}
    >
      <span className="bpr-requis__texte">
        <span className="bpr-requis__nom">Bola Plus · J{j}</span>
        <span className="mono-label bpr-requis__sous">Pour jouer</span>
      </span>
      <span className="bpr-requis__action">S&apos;abonner</span>
    </Link>
  );
}
