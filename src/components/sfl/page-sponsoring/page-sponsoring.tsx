// La plaquette de sponsoring en ligne, getbola.app/sfl/sponsoring
// (17/12/2026) : la proposition de partenariat de la SFL, en page plutôt
// qu'en PDF, à envoyer par un lien. ?pour=<cle> l'adresse à un partenaire
// (lib/sfl/page-sponsoring.ts, PARTENAIRES).
//
// La direction artistique (21/12, Sabri) : « que ça reste simple », mais
// « parler des maillots et du sponsoring ». Donc :
//   · le papier de la ligue (#F3F3F1) et l'encre noire, le noir gardé pour
//     l'offre ;
//   · des titres en grand, centrés, une ou deux phrases qui expliquent, aucune
//     mention en petites capitales, pas de pied de page ;
//   · de vraies photos des journées et des signatures, « bien carrées » ; les
//     maillots : les deux ensembles (blanc, noir), le logo porté, et le
//     survêtement avec sa bulle « Bientôt » ;
//   · une ou deux colonnes de marbre seulement, en fondu (public/story/
//     colonne.png, l'image de la story du dimanche) : sur la couverture et
//     sur la fin ;
//   · le sigle SFL dans sa bulle chromée, la photo de profil Instagram de la
//     ligue (public/sfl/sponsoring/bulle-sfl.webp, variante D donnée par
//     Sabri le 21/12, détourée en rond).
//
// De haut en bas : la couverture, la ligue et ses chiffres, la saison, ce
// que le partenaire a (le maillot, nos visuels, un post par mois), l'offre,
// la fin et le bouton « Enregistrer en PDF ».
//
// Un composant serveur : le HTML servi porte tout le texte. Seul le bouton PDF
// est un composant client (imprimer.tsx). Ouverte à tous
// (routes-publiques.ts, estPageSponsoring), plein écran au-dessus de la barre
// d'onglets comme /sfl et /club : c'est le cadre qui défile (overflow-y-auto,
// exigé par ViewportLock). Il force le français de gauche à droite.

import type { ReactNode } from "react";
import {
  COUVERTURE_SPONSORING,
  EMPLACEMENTS_SPONSORING,
  FIN_SPONSORING,
  HABITS_SPONSORING,
  LIGUE_SPONSORING,
  PACK_SPONSORING,
  PHOTOS_SPONSORING,
  SAISON_SPONSORING,
  type PartenaireSponsoring,
} from "@/lib/sfl/page-sponsoring";
import { Imprimer } from "./imprimer";
import "./page-sponsoring.css";

const PAPIER = "#F3F3F1";
const ENCRE = "#0B0B0B";
const TITRE = "font-[family-name:var(--font-anton)] uppercase leading-[1.04] tracking-[0.005em]";

interface Photo {
  src: string;
  largeur: number;
  hauteur: number;
  alt: string;
}

/** Le sigle SFL dans sa bulle chromée, la photo de profil Instagram de la ligue. */
function Bulle({ taille }: { taille: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- image fixe de public/, déjà à sa taille
    <img
      src="/sfl/sponsoring/bulle-sfl.webp"
      alt="SFL"
      width={taille}
      height={taille}
      className="inline-block shrink-0 rounded-full"
      style={{ width: taille, height: taille, boxShadow: `0 ${Math.round(taille / 12)}px ${Math.round(taille / 5)}px -${Math.round(taille / 14)}px rgba(0,0,0,0.45)` }}
    />
  );
}

/** Une photo carrée. */
function Carre({ photo, eager = false, position = "center" }: { photo: Photo; eager?: boolean; position?: string }) {
  return (
    <div className="aspect-square overflow-hidden rounded-[6px] bg-black/5">
      {/* eslint-disable-next-line @next/next/no-img-element -- images fixes de public/, déjà à leur taille */}
      <img
        src={photo.src}
        alt={photo.alt}
        width={photo.largeur}
        height={photo.hauteur}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="block h-full w-full object-cover"
        style={{ objectPosition: position }}
      />
    </div>
  );
}

/** Une section : le contenu centré, de l'air autour. */
function Section({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`sp-section relative overflow-hidden px-5 py-20 sm:px-8 lg:py-32 ${className}`}>
      <div className="relative mx-auto max-w-[1100px]">{children}</div>
    </section>
  );
}

/** Le titre d'un emplacement : son numéro, puis son nom, puis une ligne. */
function Emplacement({ numero, nom, phrase }: { numero: string; nom: string; phrase: string }) {
  return (
    <div className="text-center">
      <p className={`${TITRE} text-[18px] text-black/30`}>{numero}</p>
      <h2 className={`${TITRE} mt-2 text-[52px] lg:text-[96px]`}>{nom}</h2>
      <p className="mx-auto mt-4 max-w-[46ch] text-[17px] leading-relaxed text-black/60 lg:text-[19px]">{phrase}</p>
    </div>
  );
}

/** Une image et sa légende dessous. */
function Legende({ titre, legende, children }: { titre: string; legende: string; children: ReactNode }) {
  return (
    <figure>
      {children}
      <figcaption className="mt-3 text-center">
        <span className="block text-[14px] font-semibold">{titre}</span>
        <span className="block text-[13px] text-black/50">{legende}</span>
      </figcaption>
    </figure>
  );
}

export function PageSponsoring({ partenaire }: { partenaire: PartenaireSponsoring | null }) {
  const nom = partenaire?.nom ?? null;
  const [maillot, visuels, post] = EMPLACEMENTS_SPONSORING.liste;
  const marque = (texte: string) => texte.replace("{marque}", nom ?? "votre marque");

  return (
    <div lang="fr" dir="ltr" className="sp-page fixed inset-0 z-[60] overflow-x-hidden overflow-y-auto overscroll-contain" style={{ background: PAPIER, color: ENCRE }}>
      {/* La couverture : la bulle, le titre, une photo. Une colonne en fondu à droite. */}
      <section className="sp-section relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-5 py-16 text-center sm:px-8">
        <span className="sp-pilier sp-pilier-d" aria-hidden />
        <div className="relative flex w-full max-w-[1100px] flex-col items-center">
          <Bulle taille={96} />
          <h1 className={`${TITRE} mt-8 text-[44px] sm:text-[80px] lg:text-[112px]`}>{COUVERTURE_SPONSORING.titre(nom)}</h1>
          <p className="mt-4 max-w-[40ch] text-[17px] leading-relaxed text-black/60 lg:text-[20px]">{COUVERTURE_SPONSORING.ligne(nom)}</p>
          <div className="mt-10 w-full max-w-[min(560px,46svh)]">
            <Carre photo={PHOTOS_SPONSORING.couverture} eager position="62% center" />
          </div>
        </div>
      </section>

      {/* La ligue */}
      <Section>
        <div className="text-center">
          <h2 className={`${TITRE} text-[52px] lg:text-[104px]`}>
            {LIGUE_SPONSORING.titre.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </h2>
          {LIGUE_SPONSORING.phrases.map((p) => (
            <p key={p} className="mx-auto mt-4 max-w-[50ch] text-[17px] leading-relaxed text-black/60 lg:text-[19px]">
              {p}
            </p>
          ))}
        </div>
        <div className="mt-12 grid grid-cols-3 gap-2 lg:gap-3">
          {PHOTOS_SPONSORING.ligue.map((p) => (
            <Carre key={p.src} photo={p} position="center 30%" />
          ))}
        </div>
        <dl className="mt-14 grid grid-cols-4 gap-y-8 text-center">
          {LIGUE_SPONSORING.chiffres.map((c) => (
            <div key={c.libelle}>
              <dt className="sr-only">{c.libelle}</dt>
              <dd>
                <span className={`${TITRE} block text-[40px] sm:text-[56px] lg:text-[80px]`}>{c.valeur}</span>
                <span className="mt-1 block text-[12px] text-black/50 sm:text-[14px]">{c.libelle}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-center text-[13px] text-black/40">{LIGUE_SPONSORING.depuis}</p>
      </Section>

      {/* La saison */}
      <Section>
        <h2 className={`${TITRE} text-center text-[60px] lg:text-[128px]`}>{SAISON_SPONSORING.titre}</h2>
        <dl className="mt-12 grid grid-cols-3 text-center">
          {SAISON_SPONSORING.lignes.map((c) => (
            <div key={c.libelle}>
              <dt className="sr-only">{c.libelle}</dt>
              <dd>
                <span className={`${TITRE} block text-[48px] lg:text-[80px]`}>{c.valeur}</span>
                <span className="mt-1 block text-[12px] text-black/50 sm:text-[14px]">{c.libelle}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mx-auto mt-10 max-w-[44ch] text-center text-[17px] leading-relaxed text-black/60 lg:text-[19px]">{SAISON_SPONSORING.phrase}</p>
      </Section>

      {/* 01 · Les maillots : les deux ensembles, le logo porté, le survêtement à venir */}
      <Section>
        <Emplacement numero={maillot.numero} nom={maillot.nom} phrase={marque(maillot.phrase)} />
        <div className="mx-auto mt-12 grid max-w-[900px] grid-cols-2 gap-2 lg:gap-3">
          {HABITS_SPONSORING.ensembles.map((v) => (
            <Legende key={v.src} titre={v.titre} legende={v.legende}>
              <Carre photo={v} />
            </Legende>
          ))}
        </div>
        <div className="mx-auto mt-10 max-w-[640px]">
          <Legende titre={HABITS_SPONSORING.trio.titre} legende={HABITS_SPONSORING.trio.legende}>
            <Carre photo={HABITS_SPONSORING.trio} position="center 80%" />
          </Legende>
        </div>
        <h3 className={`${TITRE} mt-16 text-center text-[32px] lg:text-[48px]`}>{HABITS_SPONSORING.porte}</h3>
        <div className="mx-auto mt-6 grid max-w-[900px] grid-cols-2 gap-2 lg:gap-3">
          {maillot.visuels.map((v, i) => (
            <Legende key={v.src} titre={v.titre} legende={v.legende}>
              <Carre photo={v} position={i === 0 ? "center 55%" : "center"} />
            </Legende>
          ))}
        </div>
        {nom ? null : <p className="mt-5 text-center text-[13px] text-black/40">{EMPLACEMENTS_SPONSORING.exemple}</p>}
        <div className="mx-auto mt-16 max-w-[440px]">
          <Legende titre={HABITS_SPONSORING.survetement.titre} legende={HABITS_SPONSORING.survetement.legende}>
            <div className="relative">
              <Carre photo={HABITS_SPONSORING.survetement.photo} position="center 35%" />
              <span className="absolute right-3 top-3 rounded-full bg-[#0B0B0B] px-4 py-2 text-[13px] font-semibold text-white shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)]">
                {HABITS_SPONSORING.survetement.bulle}
              </span>
            </div>
          </Legende>
        </div>
      </Section>

      {/* 02 · Nos visuels : les journées et les signatures */}
      <Section>
        <Emplacement numero={visuels.numero} nom={visuels.nom} phrase={marque(visuels.phrase)} />
        <div className="mt-12 grid grid-cols-3 gap-2 lg:gap-3">
          {PHOTOS_SPONSORING.visuels.map((p) => (
            <Carre key={p.src} photo={p} />
          ))}
          {PHOTOS_SPONSORING.signatures.map((p) => (
            <Carre key={p.src} photo={p} position="center 40%" />
          ))}
        </div>
      </Section>

      {/* 03 · Un post par mois : le post, tel qu'il paraît */}
      <Section>
        <Emplacement numero={post.numero} nom={post.nom} phrase={marque(post.phrase)} />
        <div className="mx-auto mt-12 w-full max-w-[420px] overflow-hidden rounded-[20px] bg-white shadow-[0_30px_80px_-40px_rgba(0,0,0,0.55)]">
          <div className="flex items-center gap-3 px-4 py-3">
            <Bulle taille={34} />
            <p className="text-[13px] font-semibold">sfl</p>
          </div>
          <Carre photo={PHOTOS_SPONSORING.ligue[0]} position="center 30%" />
          <p className="px-4 py-4 text-[13px] leading-snug">
            <span className="font-semibold">sfl</span> SFL joue avec {nom ?? "votre marque"}.
          </p>
        </div>
      </Section>

      {/* L'offre */}
      <section className="sp-section px-5 py-24 text-center text-white sm:px-8 lg:py-36" style={{ background: ENCRE }}>
        <h2 className={`${TITRE} text-[88px] lg:text-[180px]`}>{PACK_SPONSORING.titre}</h2>
        <p className={`${TITRE} mt-2 text-[24px] text-white/50 lg:text-[36px]`}>{PACK_SPONSORING.sous}</p>
        <ol className="mx-auto mt-12 grid max-w-[900px] gap-3 text-left sm:grid-cols-3">
          {EMPLACEMENTS_SPONSORING.liste.map((e) => (
            <li key={e.numero} className="rounded-[14px] bg-white/[0.07] p-5 ring-1 ring-white/10">
              <span className={`${TITRE} text-[15px] text-white/40`}>{e.numero}</span>
              <span className={`${TITRE} mt-2 block text-[26px]`}>{e.nom}</span>
              <span className="mt-2 block text-[13px] leading-snug text-white/60">{marque(e.phrase)}</span>
            </li>
          ))}
        </ol>
        <p className="mx-auto mt-8 max-w-[46ch] text-[16px] leading-relaxed text-white/70 lg:text-[18px]">{PACK_SPONSORING.ligne}</p>
      </section>

      {/* La fin. Une colonne en fondu à gauche. */}
      <section className="sp-section relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-5 py-20 text-center">
        <span className="sp-pilier sp-pilier-g" aria-hidden />
        <div className="relative flex flex-col items-center">
          <Bulle taille={120} />
          <h2 className={`${TITRE} mt-10 text-[64px] lg:text-[120px]`}>{FIN_SPONSORING.titre}</h2>
          <p className="mt-4 text-[17px] text-black/60 lg:text-[20px]">{FIN_SPONSORING.ligne}</p>
          <div className="sp-ecran mt-10">
            <Imprimer texte={FIN_SPONSORING.imprimer} />
          </div>
        </div>
      </section>
    </div>
  );
}
