"use client";

// Guide d'installation, sur téléphone seulement, tant que Bola n'est pas
// ouverte depuis l'écran d'accueil.
//
// Le lien circule surtout sur Snapchat. Ouvert là, il tombe dans le
// navigateur intégré de l'app : on ne peut pas y installer Bola, et une
// session ouverte là reste coincée dans Snapchat. Le guide a donc deux temps :
//   1. dans une app (Snapchat, Instagram…) : sortir vers Safari ou Chrome,
//      avec un bouton direct et, s'il ne fait rien, les gestes à faire ;
//   2. dans Safari ou Chrome : ajouter Bola à l'écran d'accueil, avec les
//      étapes de ce navigateur-là (ou le vrai bouton « Installer » quand
//      Chrome Android le propose).
// Une fois Bola ouverte depuis son icône (mode standalone), il ne s'affiche
// plus jamais. « C'est fait » le range pour de bon dans ce navigateur,
// « Plus tard » jusqu'à la prochaine ouverture du lien.
//
// Il passe devant tout, écran de chargement et connexion compris : mieux
// vaut sortir de Snapchat avant de créer son compte que de devoir se
// reconnecter après. Sauf sur la politique de confidentialité : un lien
// vers elle (pour un parent, par exemple) s'ouvre sur le texte. Et sauf sur
// la page d'accueil (le site Bola, « / » sans session, landing-site.tsx) :
// depuis le 27/10 (Sabri : « l'installation, je le fais uniquement quand
// quelqu'un veut télécharger et qu'il veut se connecter »), le visiteur
// découvre Bola d'abord ; le guide vient quand il touche « Créer ma carte »
// ou « Se connecter » (/inscription, /connexion). La présentation de la ligue
// (/sfl, 12/11) suit la même règle : c'est le lien de la bio Instagram, il
// s'ouvre dans le navigateur d'Instagram, où le guide aurait couvert la page.
// Le bouton « Ouvrir dans Safari » et « Copier le lien » rouvrent la page
// affichée (l'inscription, pas la page d'où l'on vient) et portent la source
// d'arrivée du visiteur (lib/pwa/environnement.ts, adresseSortie) : dans
// Safari, il est un visiteur neuf, et l'entonnoir d'acquisition perdait
// qu'il venait d'Instagram.
//
// Depuis le 02/11/2026 (Sabri : la création du compte « la plus fluide
// possible depuis getbola.app »), dans un vrai navigateur, il ne coupe plus
// l'inscription : le compte se crée d'abord, d'un trait, et le guide vient
// quand l'accueil de l'app est fini (sa ville, sa carte, la révélation).
// Dans une app (Snapchat, Instagram…), il passe toujours devant : il faut en
// sortir avant de créer son compte.

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Copy, Ellipsis, EllipsisVertical, Share, SquarePlus } from "lucide-react";
import { useEtatAccueil } from "@/hooks/use-accueil";
import { useIsClient } from "@/hooks/use-is-client";
import { useSession } from "@/hooks/use-session";
import { adresseSortie, lienSortie, lireEnvironnement, type Environnement } from "@/lib/pwa/environnement";
import { codeGarde } from "@/lib/sfl/parrainage";
import { estPageClub, estPageSfl, estPageSflMalEcrite, estPageSponsoring } from "@/lib/sfl/routes-publiques";
import { sourceArrivee } from "@/lib/sfl/site-visites";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Les pages qu'on lit d'abord : jamais de guide dessus. La politique, et la
 * présentation de la ligue (/sfl, comparée en entier : estPageSfl ; écrite en
 * capitales, la porte y renvoie avant qu'on ait rien vu).
 */
const SANS_GUIDE = ["/confidentialite"];

const CLE_FAIT = "bola-guide-installation";
const CLE_PLUS_TARD = "bola-guide-plus-tard";

function lire(stockage: () => Storage, cle: string) {
  try {
    return stockage().getItem(cle);
  } catch {
    return null;
  }
}

function ecrire(stockage: () => Storage, cle: string, valeur: string) {
  try {
    stockage().setItem(cle, valeur);
  } catch {
    // Navigation privée ou stockage bloqué : le guide se ferme quand même.
  }
}

type Etape = { icone?: React.ReactNode; texte: React.ReactNode };

export function GuideInstallation() {
  const isClient = useIsClient();
  const pathname = usePathname();
  const session = useSession();
  const accueil = useEtatAccueil();
  const [invite, setInvite] = useState<BeforeInstallPromptEvent | null>(null);
  const [ferme, setFerme] = useState(false);
  const [copie, setCopie] = useState(false);

  useEffect(() => {
    const garder = (e: Event) => {
      e.preventDefault();
      setInvite(e as BeforeInstallPromptEvent);
    };
    const installee = () => {
      ecrire(() => localStorage, CLE_FAIT, "1");
      setFerme(true);
    };
    window.addEventListener("beforeinstallprompt", garder);
    window.addEventListener("appinstalled", installee);
    return () => {
      window.removeEventListener("beforeinstallprompt", garder);
      window.removeEventListener("appinstalled", installee);
    };
  }, []);

  if (estPageClub(pathname) || estPageSponsoring(pathname)) return null;
  if (!isClient || ferme || estPageSfl(pathname) || estPageSflMalEcrite(pathname) || SANS_GUIDE.some((r) => pathname?.startsWith(r))) return null;
  const env = lireEnvironnement();
  if (env.systeme === "autre" || env.installee) return null;
  // La page d'accueil (AuthGate : « / » sans session, hors de l'app installée)
  if (!session && pathname === "/") return null;
  // Le lien d'un parrain, et l'inscription qui en vient : ouverte depuis
  // l'écran d'accueil, Bola démarre sur « / », et sur iPhone avec un
  // stockage à part : le code du parrain serait perdu. Le compte se crée
  // d'abord ici, le guide revient ensuite sur l'app. Sortir d'une app
  // (Snapchat…) reste proposé : l'adresse garde le code.
  // Le code gardé sur le téléphone (posé par /p/) et pas l'adresse : venu de
  // /p/ par « Créer mon compte », la page change avant l'adresse, et
  // `?parrain=` n'était pas encore lisible (26/10 : le guide coupait
  // l'inscription, et le parrain se perdait dans l'app installée). Le code
  // est oublié une fois le compte créé.
  if (
    !env.appHote &&
    (pathname?.startsWith("/p/") ||
      pathname?.startsWith("/v/") ||
      pathname?.startsWith("/photo/") ||
      (pathname?.startsWith("/inscription") && (codeGarde() !== null || /[?&]parrain=/.test(window.location.search))))
  )
    return null;
  // Dans un vrai navigateur : l'inscription d'un trait, puis l'accueil de l'app, puis le guide.
  if (!env.appHote && pathname?.startsWith("/inscription")) return null;
  if (!env.appHote && session && accueil !== "fini") return null;
  if (lire(() => sessionStorage, CLE_PLUS_TARD)) return null;
  // « C'est fait » ne vaut que dans un vrai navigateur : depuis Snapchat,
  // on n'a rien pu installer.
  if (!env.appHote && lire(() => localStorage, CLE_FAIT)) return null;

  function plusTard() {
    ecrire(() => sessionStorage, CLE_PLUS_TARD, "1");
    setFerme(true);
  }

  function fait() {
    ecrire(() => localStorage, CLE_FAIT, "1");
    setFerme(true);
  }

  async function installer() {
    if (!invite) return;
    await invite.prompt();
    const { outcome } = await invite.userChoice;
    setInvite(null);
    if (outcome === "accepted") fait();
  }

  // L'adresse à rouvrir dans le navigateur : la page affichée, et d'où vient le visiteur.
  const sortie = adresseSortie(window.location.href, pathname, sourceArrivee());

  async function copier() {
    const lien = sortie.href;
    try {
      await navigator.clipboard.writeText(lien);
    } catch {
      // Certains navigateurs intégrés refusent l'API presse-papiers.
      const champ = document.createElement("textarea");
      champ.value = lien;
      champ.setAttribute("readonly", "");
      champ.style.position = "fixed";
      champ.style.opacity = "0";
      document.body.appendChild(champ);
      champ.select();
      document.execCommand("copy");
      champ.remove();
    }
    setCopie(true);
  }

  const ios = env.systeme === "ios";
  const navigateur = ios ? "Safari" : "Chrome";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-installation-titre"
      className="fixed inset-0 z-[250] overflow-y-auto bg-background text-foreground"
      style={{
        paddingTop: "max(env(safe-area-inset-top), 20px)",
        paddingBottom: "max(env(safe-area-inset-bottom), 20px)",
      }}
    >
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col px-6 py-6">
        <Image src="/bola/logo-blanc.svg" alt="Bola" width={101} height={24} className="self-start" priority />

        {env.appHote ? (
          <SortieApp
            env={env}
            sortie={sortie}
            navigateur={navigateur}
            copie={copie}
            onCopier={copier}
          />
        ) : (
          <Installation env={env} peutInstaller={invite !== null} onInstaller={installer} />
        )}

        <div className="mt-auto flex flex-col items-center gap-1 pt-8">
          {!env.appHote && (
            <button
              type="button"
              onClick={fait}
              className="bouton-discret bouton--vert w-full py-3 text-ligne font-semibold"
            >
              C&apos;est fait
            </button>
          )}
          <button
            type="button"
            onClick={plusTard}
            className="bouton-discret px-4 py-2 text-corps font-medium"
          >
            {env.appHote ? `Rester dans ${env.appHote === "une app" ? "cette app" : env.appHote}` : "Plus tard"}
          </button>
        </div>
      </div>
    </div>
  );
}

function SortieApp({
  env,
  sortie,
  navigateur,
  copie,
  onCopier,
}: {
  env: Environnement;
  /** L'adresse à rouvrir hors de l'app hôte (adresseSortie). */
  sortie: URL;
  navigateur: string;
  copie: boolean;
  onCopier: () => void;
}) {
  const ios = env.systeme === "ios";
  const lien = lienSortie(sortie, env.systeme);
  const dans = env.appHote === "une app" ? "cette app" : env.appHote;

  const etapes: Etape[] = ios
    ? [
        {
          icone: <Ellipsis className="size-4" />,
          texte: (
            <>
              Appuie sur <b>⋯</b> ou sur <Share className="inline size-3.5 align-[-2px]" /> dans {dans}
            </>
          ),
        },
        { texte: <>Choisis « Ouvrir dans Safari »</> },
      ]
    : [
        {
          icone: <EllipsisVertical className="size-4" />,
          texte: (
            <>
              Appuie sur <b>⋮</b> en haut à droite
            </>
          ),
        },
        { texte: <>Choisis « Ouvrir dans Chrome » ou « Ouvrir dans le navigateur »</> },
      ];

  return (
    <>
      <p className="mono-label mt-10 text-encre-3">Ouvert dans {dans}</p>
      <h1 id="guide-installation-titre" className="mt-2 text-nom leading-[1.05] font-extrabold tracking-tight">
        Ouvre Bola
        <br />
        dans {navigateur}.
      </h1>

      {lien && (
        <a
          href={lien}
          className="bouton-principal bouton--vert mt-8 flex items-center justify-center py-4 text-lecture font-bold"
        >
          Ouvrir dans {navigateur}
        </a>
      )}

      <p className="mono-label mt-8 text-encre-4">Si rien ne s&apos;ouvre</p>
      <Etapes etapes={etapes} />

      <button
        type="button"
        onClick={onCopier}
        className="bouton-secondaire mt-4 flex items-center justify-center gap-2 py-3.5 text-ligne font-semibold"
      >
        {copie ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copie ? `Lien copié, colle-le dans ${navigateur}` : "Copier le lien"}
      </button>
    </>
  );
}

function Installation({
  env,
  peutInstaller,
  onInstaller,
}: {
  env: Environnement;
  peutInstaller: boolean;
  onInstaller: () => void;
}) {
  const ajouter = (
    <>
      « <b>Sur l&apos;écran d&apos;accueil</b> »
    </>
  );

  let etapes: Etape[];
  if (env.systeme === "android") {
    etapes = [
      {
        icone: <EllipsisVertical className="size-4" />,
        texte: (
          <>
            Appuie sur <b>⋮</b> en haut à droite
          </>
        ),
      },
      {
        icone: <SquarePlus className="size-4" />,
        texte: (
          <>
            Choisis « <b>Installer l&apos;application</b> » ou « <b>Ajouter à l&apos;écran d&apos;accueil</b> »
          </>
        ),
      },
      { icone: <Check className="size-4" />, texte: <>Confirme avec « Installer »</> },
    ];
  } else if (env.navigateurIos === "safari") {
    etapes = [
      {
        icone: <Share className="size-4" />,
        texte: (
          <>
            Appuie sur <b>Partager</b>, en bas (ou sur <b>⋯</b> puis Partager)
          </>
        ),
      },
      { icone: <SquarePlus className="size-4" />, texte: <>Fais défiler, choisis {ajouter}</> },
      { icone: <Check className="size-4" />, texte: <>Appuie sur « Ajouter »</> },
    ];
  } else if (env.navigateurIos === "chrome" || env.navigateurIos === "edge") {
    etapes = [
      {
        icone: <Share className="size-4" />,
        texte: (
          <>
            Appuie sur <b>Partager</b>, dans la barre d&apos;adresse
          </>
        ),
      },
      {
        icone: <SquarePlus className="size-4" />,
        texte: (
          <>
            Choisis « <b>Ajouter à l&apos;écran d&apos;accueil</b> »
          </>
        ),
      },
      { icone: <Check className="size-4" />, texte: <>Appuie sur « Ajouter »</> },
    ];
  } else {
    // Firefox et les autres navigateurs de l'iPhone : passer par Safari.
    etapes = [
      { icone: <Copy className="size-4" />, texte: <>Copie le lien de cette page</> },
      { icone: <Share className="size-4" />, texte: <>Ouvre-le dans <b>Safari</b>, puis Partager</> },
      { icone: <SquarePlus className="size-4" />, texte: <>Choisis {ajouter}</> },
    ];
  }

  return (
    <>
      <p className="mono-label mt-10 text-encre-3">Installer Bola</p>
      <h1 id="guide-installation-titre" className="mt-2 text-nom leading-[1.05] font-extrabold tracking-tight">
        Bola sur ton
        <br />
        écran d&apos;accueil.
      </h1>

      {peutInstaller && (
        <button
          type="button"
          onClick={onInstaller}
          className="bouton-principal bouton--vert mt-8 flex items-center justify-center py-4 text-lecture font-bold"
        >
          Installer
        </button>
      )}

      {peutInstaller && <p className="mono-label mt-8 text-encre-4">Ou à la main</p>}
      <Etapes etapes={etapes} large={!peutInstaller} />
    </>
  );
}

function Etapes({ etapes, large = false }: { etapes: Etape[]; large?: boolean }) {
  return (
    <ol className={large ? "mt-8 flex flex-col gap-2.5" : "mt-3 flex flex-col gap-2.5"}>
      {etapes.map((etape, i) => (
        <li key={i} className="glass-soft flex items-center gap-3.5 rounded-[18px] px-4 py-3.5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-petit font-bold text-background">
            {i + 1}
          </span>
          <span className="flex-1 text-ligne leading-snug text-encre-2">{etape.texte}</span>
          {etape.icone && <span className="shrink-0 text-encre-3">{etape.icone}</span>}
        </li>
      ))}
    </ol>
  );
}
