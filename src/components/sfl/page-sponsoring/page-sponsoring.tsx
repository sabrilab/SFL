// La plaquette de sponsoring en ligne, getbola.app/sfl/sponsoring
// (17/12/2026) : la proposition de partenariat de la SFL, en page plutôt
// qu'en PDF, à envoyer par un lien. ?pour=<cle> l'adresse à un partenaire
// (lib/sfl/page-sponsoring.ts, PARTENAIRES).
//
// La direction artistique, 21/12 à 4 h (Sabri) : « une DA un peu plus
// stylisée qui rejoint plus l'application », « j'aime beaucoup l'onglet Ma
// carte ». Donc les couleurs de Ma carte en mode sombre (le style 16 de
// l'app, styles-ui-2.css : la pelouse #0f2618, tondue en bandes de 55 px,
// le blanc vert #f3faf1, le vert pâle #a3c4a8, les cartes #163420 bordées
// de #3d6447, coins de 8 px), ses chiffres en Anton séparés par des traits
// fins sous leur libellé en capitales (« PÉPITE D'OR »), sa grille de photos
// serrée façon Instagram. Avant (21/12, Sabri) : « que ça reste simple », mais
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
// Des slides (21/12, Sabri : « le nombre exact de slides », « des slides
// clairs, précis », pas « calendrier », pas « découpé en deux ») : neuf
// écrans pleins, un par idée, qui s'arrêtent net au défilement (scroll-snap)
// et portent leur numéro « 3/9 ». Sur ordinateur, le texte à gauche et
// l'image à droite ; sur téléphone, l'un sous l'autre, dans un écran.
//   1 la couverture · 2 la ligue et ses chiffres · 3 les maillots (les deux
//   ensembles) · 4 votre logo, porté · 5 le survêtement, bientôt · 6 nos
//   visuels · 7 un post par mois · 8 l'offre · 9 la fin et « Enregistrer
//   en PDF ». Imprimée, une slide par page.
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
  type PartenaireSponsoring,
} from "@/lib/sfl/page-sponsoring";
import { Imprimer } from "./imprimer";
import "./page-sponsoring.css";

// Ma carte, mode sombre (style 16 de l'app).
const PELOUSE = "#0f2618";
const CRAIE = "#f3faf1";
const DOUX = "text-[#a3c4a8]";
const TITRE = "font-[family-name:var(--font-anton)] uppercase leading-[1.02] tracking-[0.005em]";
const TOTAL = 9;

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
    <div className="aspect-square overflow-hidden rounded-[8px] bg-[#163420]">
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

/**
 * « SFL × la marque » : la bulle, la croix, le logo du partenaire (21/12,
 * Sabri : « rappelle beaucoup le logo de la marque », « en haut à droite »).
 * Sans partenaire, la bulle seule.
 */
function Duo({ partenaire, taille }: { partenaire: PartenaireSponsoring | null; taille: number }) {
  const logo = partenaire?.logo;
  return (
    <span className="inline-flex items-center" style={{ gap: Math.round(taille * 0.28) }}>
      <Bulle taille={taille} />
      {logo ? (
        <>
          <span className={DOUX} style={{ fontSize: Math.round(taille * 0.42), lineHeight: 1 }}>
            ×
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element -- image fixe de public/, déjà à sa taille */}
          <img
            src={logo.blanc}
            alt={partenaire.nom}
            width={logo.largeur}
            height={logo.hauteur}
            style={{ height: Math.round(taille * 1.05), width: "auto" }}
          />
        </>
      ) : null}
    </span>
  );
}

/** Une slide : un écran plein, « SFL × la marque » en haut à droite, son numéro en bas à droite. */
function Slide({ n, pilier, marque, children }: { n: number; pilier?: "d" | "g"; marque?: PartenaireSponsoring | null; children: ReactNode }) {
  return (
    <section
      className="sp-section relative flex min-h-svh snap-start flex-col justify-center overflow-hidden px-6 py-14 sm:px-10 lg:px-20"
    >
      {pilier ? <span className={`sp-pilier sp-pilier-${pilier}`} aria-hidden /> : null}
      {marque !== undefined ? (
        <span className="absolute right-5 top-5 lg:right-10 lg:top-8" aria-hidden>
          <Duo partenaire={marque} taille={34} />
        </span>
      ) : null}
      <div className="relative mx-auto w-full max-w-[1180px]">{children}</div>
      <span className={`absolute bottom-5 right-6 text-[13px] tabular-nums lg:bottom-8 lg:right-10 ${DOUX}`}>
        {n}/{TOTAL}
      </span>
    </section>
  );
}

/** Le texte d'une slide (titre, phrase), à gauche sur ordinateur, l'image à droite. */
function Deux({ titre, accroche, phrase, children }: { titre: ReactNode; accroche?: string; phrase?: string; children: ReactNode }) {
  return (
    <div className="grid items-center gap-8 text-center lg:grid-cols-[0.8fr_1.3fr] lg:gap-16 lg:text-left">
      <div>
        <h2 className={`${TITRE} text-[46px] sm:text-[64px] lg:text-[76px]`}>{titre}</h2>
        {accroche ? <p className="mt-4 text-[21px] font-semibold leading-snug lg:mt-6 lg:text-[26px]">{accroche}</p> : null}
        {phrase ? (
          <p className={`mx-auto mt-4 max-w-[38ch] text-[16px] leading-relaxed lg:mx-0 lg:mt-6 lg:text-[19px] ${DOUX}`}>{phrase}</p>
        ) : null}
      </div>
      <div className="mx-auto w-full max-w-[min(100%,62svh)] lg:max-w-none">{children}</div>
    </div>
  );
}

/** Une image et sa légende dessous. */
function Legende({ titre, legende, children }: { titre: string; legende?: string; children: ReactNode }) {
  return (
    <figure>
      {children}
      <figcaption className="mt-2 text-center">
        <span className="block text-[14px] font-semibold">{titre}</span>
        {legende ? <span className="block text-[13px] text-[#a3c4a8]">{legende}</span> : null}
      </figcaption>
    </figure>
  );
}

export function PageSponsoring({ partenaire }: { partenaire: PartenaireSponsoring | null }) {
  const nom = partenaire?.nom ?? null;
  const [maillot, visuels, post] = EMPLACEMENTS_SPONSORING.liste;
  const marque = (texte: string) => texte.replace("{marque}", nom ?? "votre marque");
  const surv = HABITS_SPONSORING.survetement;

  return (
    <div
      lang="fr"
      dir="ltr"
      className="sp-page fixed inset-0 z-[60] snap-y snap-mandatory overflow-x-hidden overflow-y-auto overscroll-contain"
      style={{ background: PELOUSE, color: CRAIE }}
    >
      {/* 1 · La couverture */}
      <Slide n={1} pilier="d">
        <div className="grid items-center gap-8 text-center lg:grid-cols-[1fr_1fr] lg:gap-16 lg:text-left">
          <div className="flex flex-col items-center lg:items-start">
            <Duo partenaire={partenaire} taille={80} />
            <h1 className={`${TITRE} mt-7 text-[46px] sm:text-[72px] lg:text-[100px]`}>{COUVERTURE_SPONSORING.titre(nom)}</h1>
            <p className="mt-4 max-w-[36ch] text-[16px] leading-relaxed text-[#a3c4a8] lg:text-[19px]">{COUVERTURE_SPONSORING.ligne(nom)}</p>
          </div>
          <div className="mx-auto w-full max-w-[min(100%,38svh)] lg:max-w-[520px]">
            <Carre photo={PHOTOS_SPONSORING.couverture} eager position="62% center" />
          </div>
        </div>
      </Slide>

      {/* 2 · La ligue et ses chiffres */}
      <Slide n={2} marque={partenaire}>
        <Deux
          titre={LIGUE_SPONSORING.titre.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
          accroche={LIGUE_SPONSORING.accroche}
          phrase={LIGUE_SPONSORING.phrases[0]}
        >
          {/* Les chiffres comme ceux de Ma carte : en Anton, séparés d'un trait fin, le libellé en capitales dessous. */}
          <dl className="grid grid-cols-4 border-y border-[#3d6447] text-center">
            {LIGUE_SPONSORING.chiffres.map((c, i) => (
              <div key={c.libelle} className={`py-4 lg:py-6 ${i % 4 ? "border-l border-[#3d6447]" : ""} ${i >= 4 ? "border-t border-[#3d6447]" : ""}`}>
                <dt className="sr-only">{c.libelle}</dt>
                <dd>
                  <span className={`${TITRE} block text-[36px] sm:text-[50px] lg:text-[64px]`}>{c.valeur}</span>
                  <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a3c4a8] sm:text-[12px]">{c.libelle}</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-center text-[13px] text-[#a3c4a8]">{LIGUE_SPONSORING.depuis}</p>
        </Deux>
      </Slide>

      {/* 3 · Les maillots : les deux ensembles */}
      <Slide n={3} marque={partenaire}>
        <Deux titre={maillot.nom} phrase={marque(maillot.phrase)}>
          <div className="grid grid-cols-2 gap-2 lg:gap-3">
            {HABITS_SPONSORING.ensembles.map((v) => (
              <Legende key={v.src} titre={v.titre}>
                <Carre photo={v} />
              </Legende>
            ))}
          </div>
        </Deux>
      </Slide>

      {/* 4 · Votre logo, porté : les deux photos en grand, entières (sans recadrage), pour voir le logo. */}
      <Slide n={4} marque={partenaire}>
        <div className="text-center">
          <h2 className={`${TITRE} text-[40px] sm:text-[56px] lg:text-[64px]`}>{HABITS_SPONSORING.porte}</h2>
          <p className="mx-auto mt-2 max-w-[44ch] text-[15px] text-[#a3c4a8] lg:text-[17px]">{nom ? HABITS_SPONSORING.portePhrase : EMPLACEMENTS_SPONSORING.exemple}</p>
        </div>
        <div className="mt-6 flex flex-col items-center gap-3 lg:mt-8 lg:flex-row lg:items-stretch lg:justify-center">
          {[maillot.visuels[1], maillot.visuels[0]].map((v) => (
            // eslint-disable-next-line @next/next/no-img-element -- images fixes de public/, déjà à leur taille
            <img
              key={v.src}
              src={v.src}
              alt={v.alt}
              width={v.largeur}
              height={v.hauteur}
              loading="lazy"
              decoding="async"
              className={`block max-w-full rounded-[6px] object-contain ${v.largeur > v.hauteur ? "sp-grand-l" : "sp-grand-p"}`}
            />
          ))}
        </div>
      </Slide>

      {/* 5 · Le survêtement, bientôt */}
      <Slide n={5} marque={partenaire}>
        <Deux titre={surv.titre} phrase={surv.legende}>
          <div className="relative mx-auto max-w-[460px] lg:max-w-[min(560px,70svh)]">
            <Carre photo={surv.photo} position="center 35%" />
            <span className="absolute right-3 top-3 rounded-full bg-[#f3faf1] px-4 py-2 text-[14px] font-semibold text-[#0f2618] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)]">
              {surv.bulle}
            </span>
          </div>
        </Deux>
      </Slide>

      {/* 6 · Nos visuels */}
      <Slide n={6} marque={partenaire}>
        <Deux titre={visuels.nom} phrase={marque(visuels.phrase)}>
          <div className="sp-grille grid grid-cols-3 gap-[2px] overflow-hidden rounded-[8px]">
            {PHOTOS_SPONSORING.visuels.map((p) => (
              <Carre key={p.src} photo={p} position={p.position} />
            ))}
          </div>
        </Deux>
      </Slide>

      {/* 7 · Un post par mois */}
      <Slide n={7} marque={partenaire}>
        <Deux titre={post.nom} phrase={marque(post.phrase)}>
          <div className="mx-auto w-full max-w-[min(380px,40svh)] lg:max-w-[min(420px,62svh)] overflow-hidden rounded-[8px] border border-[#3d6447] bg-[#163420] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.7)]">
            <div className="flex items-center gap-3 px-4 py-3">
              <Bulle taille={30} />
              <p className="text-[13px] font-semibold">sfl</p>
            </div>
            <Carre photo={PHOTOS_SPONSORING.ligue[0]} position="center 30%" />
            <p className="px-4 py-3 text-[13px] leading-snug">
              <span className="font-semibold">sfl</span> SFL joue avec {nom ?? "votre marque"}.
            </p>
          </div>
        </Deux>
      </Slide>

      {/* 8 · L'offre */}
      <Slide n={8} marque={partenaire}>
        <div className="grid items-center gap-8 text-center lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:text-left">
          <div>
            <h2 className={`${TITRE} text-[80px] lg:text-[150px]`}>{PACK_SPONSORING.titre}</h2>
            <p className="mx-auto mt-3 max-w-[34ch] text-[16px] leading-relaxed text-[#a3c4a8] lg:mx-0 lg:text-[19px]">{PACK_SPONSORING.ligne}</p>
          </div>
          <ol className="grid gap-2 text-left lg:gap-3">
            {PACK_SPONSORING.inclus.map((ligne, i) => (
              <li key={ligne} className="flex items-baseline gap-4 rounded-[8px] border border-[#3d6447] bg-[#163420] px-5 py-4">
                <span className={`${TITRE} text-[18px] text-[#a3c4a8]`}>{i + 1}</span>
                <span className="text-[16px] lg:text-[18px]">{marque(ligne)}</span>
              </li>
            ))}
          </ol>
        </div>
      </Slide>

      {/* 9 · La fin */}
      <Slide n={9} pilier="g">
        <div className="flex flex-col items-center text-center">
          <Duo partenaire={partenaire} taille={104} />
          <h2 className={`${TITRE} mt-9 text-[60px] lg:text-[120px]`}>{FIN_SPONSORING.titre}</h2>
          <p className="mt-4 text-[17px] text-[#a3c4a8] lg:text-[20px]">{FIN_SPONSORING.ligne}</p>
          <div className="sp-ecran mt-9">
            <Imprimer texte={FIN_SPONSORING.imprimer} />
          </div>
        </div>
      </Slide>
    </div>
  );
}
