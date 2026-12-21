// La plaquette de sponsoring en ligne, getbola.app/sfl/sponsoring
// (17/12/2026) : la proposition de partenariat de la SFL, en page plutôt
// qu'en PDF, à envoyer par un lien. ?pour=<cle> l'adresse à un partenaire
// (lib/sfl/page-sponsoring.ts, PARTENAIRES).
//
// La direction artistique (21/12, Sabri : « un design un peu plus stylé »,
// « intègre les piliers à la DA de toutes les slides », « les photos réelles
// des gars », « le logo SFL dans la même bulle que pour Instagram ») :
//   · le papier de la ligue (#F3F3F1) et l'encre noire, le noir gardé pour
//     le mur de presse et l'offre ;
//   · chaque section est une « slide » encadrée de deux colonnes de marbre
//     (public/story/colonne.png, l’image de la story du dimanche, coupée en
//     fût et base dans public/sfl/sponsoring/, fondue dans le papier par
//     multiply) : le stade de piliers de la marque ;
//   · les photos sont de vraies photos des journées et des signatures, dans
//     des arches (le haut en plein cintre, comme entre deux colonnes) ;
//   · le sigle SFL dans sa bulle noire, comme la photo de profil Instagram de
//     la ligue (tools/sigle-sfl-exports.ts : le sigle à 65 % du cercle).
//
// De haut en bas : la couverture, la ligue et ses chiffres, la saison, les
// emplacements (le maillot, nos visuels avec le mur de presse, un post par
// mois), l'offre, la fin et le bouton « Enregistrer en PDF ».
//
// Un composant serveur : le HTML servi porte tout le texte. Seul le bouton PDF
// est un composant client (imprimer.tsx). Ouverte à tous
// (routes-publiques.ts, estPageSponsoring), plein écran au-dessus de la barre
// d'onglets comme /sfl et /club : c'est le cadre qui défile (overflow-y-auto,
// exigé par ViewportLock). Il force le français de gauche à droite.

import type { CSSProperties, ReactNode } from "react";
import { SigleSfl } from "@/components/sfl/marques-carte";
import {
  COUVERTURE_SPONSORING,
  EMPLACEMENTS_SPONSORING,
  FIN_SPONSORING,
  LIGUE_SPONSORING,
  PACK_SPONSORING,
  PHOTOS_SPONSORING,
  SAISON_SPONSORING,
  SIGNATURES_SPONSORING,
  type PartenaireSponsoring,
  type VisuelSponsoring,
} from "@/lib/sfl/page-sponsoring";
import { Imprimer } from "./imprimer";
import "./page-sponsoring.css";

const PAPIER = "#F3F3F1";
const ENCRE = "#0B0B0B";
const TITRE = "font-[family-name:var(--font-anton)] uppercase leading-[1] tracking-[0.005em]";
const ETIQUETTE = "text-[11px] font-semibold uppercase tracking-[0.24em]";

interface Photo {
  src: string;
  largeur: number;
  hauteur: number;
  alt: string;
}

/** Le sigle SFL dans sa bulle, comme la photo de profil Instagram de la ligue : le sigle à 65 % du cercle. */
function Bulle({ taille }: { taille: number }) {
  // La bulle de la photo de profil Instagram, telle que l'annonce de la
  // finale l'a travaillée (annonce-finale-peronne/v3, slide 1) : un disque
  // d'encre bombé, éclairé en haut à gauche, cerclé d'or, le sigle à 66 %.
  const anneau = Math.max(2, Math.round(taille * 0.037));
  return (
    <span className="sp-bulle relative inline-block shrink-0" style={{ width: taille, height: taille, margin: anneau, fontSize: taille / 10 }}>
      <span className="sp-bulle-anneau" style={{ inset: -anneau }} />
      <span className="sp-bulle-disque">
        <SigleSfl hauteur={Math.round((taille * 0.66 * 237) / 735)} couleur={PAPIER} />
      </span>
    </span>
  );
}

/** Une photo dans une arche : le haut en plein cintre, comme entre deux colonnes. */
function Arche({ photo, className = "", style, eager = false }: { photo: Photo; className?: string; style?: CSSProperties; eager?: boolean }) {
  return (
    <div className={`sp-arche overflow-hidden bg-black/5 ${className}`} style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element -- images fixes de public/, déjà à leur taille */}
      <img
        src={photo.src}
        alt={photo.alt}
        width={photo.largeur}
        height={photo.hauteur}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="block h-full w-full object-cover"
      />
    </div>
  );
}

/** Une « slide » : le papier, deux colonnes de marbre sur les bords, le contenu au centre. */
function Slide({ children, className = "", id, plein = false }: { children: ReactNode; className?: string; id?: string; plein?: boolean }) {
  return (
    <section id={id} className={`sp-section sp-slide relative overflow-hidden ${plein ? "min-h-svh" : ""}`}>
      <span className="sp-colonne sp-colonne-g" aria-hidden />
      <span className="sp-colonne sp-colonne-d" aria-hidden />
      <div className={`sp-contenu relative mx-auto max-w-[1220px] ${plein ? "min-h-svh" : ""} ${className}`}>{children}</div>
    </section>
  );
}

function Etiquette({ children, clair = false }: { children: string; clair?: boolean }) {
  return <p className={`${ETIQUETTE} ${clair ? "text-white/50" : "text-black/45"}`}>{children}</p>;
}

function Visuel({ v }: { v: VisuelSponsoring }) {
  return (
    <figure>
      <div className="overflow-hidden rounded-[22px] bg-black/5 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.5)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- images fixes de public/ */}
        <img src={v.src} alt={v.alt} width={v.largeur} height={v.hauteur} loading="lazy" decoding="async" className="block h-auto w-full" />
      </div>
      <figcaption className="mt-3">
        <span className="block text-[14px] font-semibold">{v.titre}</span>
        <span className="block text-[13px] text-black/55">{v.legende}</span>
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
      {/* La couverture */}
      <Slide plein className="flex flex-col">
        <div className="flex items-center justify-between pt-[max(20px,env(safe-area-inset-top))]">
          <Bulle taille={52} />
          <span className={`${ETIQUETTE} text-black/45`}>{COUVERTURE_SPONSORING.etiquette}</span>
        </div>
        <div className="mt-8 grid flex-1 items-end gap-8 pb-[max(36px,env(safe-area-inset-bottom))] lg:mt-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pb-16">
          <div className="order-2 lg:order-1">
            {nom ? (
              <h1 className={`${TITRE} text-[56px] sm:text-[84px] lg:text-[112px]`}>
                {nom}
                <span className="mt-3 block font-[family-name:var(--font-inter)] text-[20px] font-semibold normal-case leading-tight tracking-[-0.01em] text-black/70 sm:text-[26px]">
                  {partenaire?.accroche}
                </span>
              </h1>
            ) : (
              <h1 className={`${TITRE} text-[60px] sm:text-[88px] lg:text-[120px]`}>
                {COUVERTURE_SPONSORING.titre.map((l) => (
                  <span key={l} className="block">
                    {l}
                  </span>
                ))}
              </h1>
            )}
            <p className="mt-6 max-w-[44ch] text-[16px] leading-relaxed text-black/70 lg:text-[18px]">
              {nom ? COUVERTURE_SPONSORING.lignePartenaire(nom) : COUVERTURE_SPONSORING.ligne}
            </p>
            <a href="#ligue" className={`sp-ecran mt-8 inline-flex items-center gap-2 ${ETIQUETTE} text-black/60`}>
              {COUVERTURE_SPONSORING.defiler} <span aria-hidden>↓</span>
            </a>
          </div>
          <Arche photo={PHOTOS_SPONSORING.couverture} eager className="order-1 aspect-[4/5] w-full lg:order-2 lg:aspect-[3/4]" />
        </div>
      </Slide>

      {/* La ligue */}
      <Slide id="ligue" className="py-20 lg:py-28">
        <Etiquette>{LIGUE_SPONSORING.etiquette}</Etiquette>
        <div className="mt-4 lg:grid lg:grid-cols-[1fr_1fr] lg:gap-14">
          <div>
            <h2 className={`${TITRE} text-[48px] lg:text-[80px]`}>
              {LIGUE_SPONSORING.titre.map((l) => (
                <span key={l} className="block">
                  {l}
                </span>
              ))}
            </h2>
            {LIGUE_SPONSORING.phrases.map((p) => (
              <p key={p} className="mt-5 max-w-[48ch] text-[16px] leading-relaxed text-black/70">
                {p}
              </p>
            ))}
          </div>
          <div className="mt-10 grid grid-cols-3 items-start gap-3 lg:mt-0">
            {PHOTOS_SPONSORING.ligue.map((p, i) => (
              <Arche key={p.src} photo={p} className="aspect-[9/16]" style={{ marginTop: i === 1 ? 0 : 28 }} />
            ))}
          </div>
        </div>
        <dl className="mt-14 grid grid-cols-2 border-t border-black/15 sm:grid-cols-4">
          {LIGUE_SPONSORING.chiffres.map((c) => (
            <div key={c.libelle} className="border-b border-black/15 py-5 pr-4">
              <dt className="sr-only">{c.libelle}</dt>
              <dd>
                <span className={`${TITRE} block text-[52px] lg:text-[68px]`}>{c.valeur}</span>
                <span className="mt-1 block text-[13px] leading-snug text-black/55">{c.libelle}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[12px] text-black/45">{LIGUE_SPONSORING.dateChiffres}</p>
      </Slide>

      {/* La saison */}
      <Slide className="py-20 lg:py-28">
        <div className="text-center">
          <Etiquette>{SAISON_SPONSORING.etiquette}</Etiquette>
          <h2 className={`${TITRE} mx-auto mt-4 text-[56px] lg:text-[120px]`}>{SAISON_SPONSORING.titre}</h2>
        </div>
        <dl className="mx-auto mt-12 grid max-w-[860px] gap-px overflow-hidden rounded-[28px] bg-black/10 sm:grid-cols-3">
          {SAISON_SPONSORING.lignes.map((c) => (
            <div key={c.libelle} className="p-6 text-center" style={{ background: PAPIER }}>
              <dt className="sr-only">{c.libelle}</dt>
              <dd>
                <span className={`${TITRE} block text-[64px]`}>{c.valeur}</span>
                <span className="mt-1 block text-[14px] text-black/55">{c.libelle}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mx-auto mt-10 max-w-[46ch] text-center text-[17px] leading-relaxed text-black/70">{SAISON_SPONSORING.phrase}</p>
      </Slide>

      {/* 01 · Le maillot */}
      <Slide className="py-20 lg:py-28">
        <Etiquette>{EMPLACEMENTS_SPONSORING.etiquette}</Etiquette>
        <h2 className={`${TITRE} mt-4 text-[48px] lg:text-[80px]`}>{EMPLACEMENTS_SPONSORING.titre}</h2>
        <div className="mt-12 lg:grid lg:grid-cols-[0.8fr_2fr] lg:gap-12">
          <div>
            <p className={`${TITRE} text-[20px] text-black/35`}>{maillot.numero}</p>
            <h3 className={`${TITRE} mt-2 text-[40px] lg:text-[52px]`}>{maillot.nom}</h3>
            <p className="mt-3 max-w-[34ch] text-[15px] leading-relaxed text-black/65">{marque(maillot.phrase)}</p>
          </div>
          <div className="sp-duo mt-8 grid gap-6 lg:mt-0">
            {maillot.visuels.map((v) => (
              <Visuel key={v.src} v={v} />
            ))}
          </div>
        </div>
        <p className="mt-8 text-[12px] text-black/45">{nom ? EMPLACEMENTS_SPONSORING.simulation : EMPLACEMENTS_SPONSORING.exemple}</p>
      </Slide>

      {/* 02 · Nos visuels, et le mur de presse */}
      <Slide className="py-20 lg:py-28">
        <div className="lg:grid lg:grid-cols-[0.8fr_2fr] lg:gap-12">
          <div>
            <p className={`${TITRE} text-[20px] text-black/35`}>{visuels.numero}</p>
            <h3 className={`${TITRE} mt-2 text-[40px] lg:text-[52px]`}>{visuels.nom}</h3>
            <p className="mt-3 max-w-[34ch] text-[15px] leading-relaxed text-black/65">{marque(visuels.phrase)}</p>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 lg:mt-0">
            <Arche photo={PHOTOS_SPONSORING.visuels[0]} className="sp-large col-span-2 aspect-[16/9]" />
            <Arche photo={PHOTOS_SPONSORING.visuels[1]} className="sp-large aspect-[4/3]" />
            <Arche photo={PHOTOS_SPONSORING.visuels[2]} className="sp-large aspect-[4/3]" />
          </div>
        </div>
        <div className="mt-16 rounded-[32px] p-6 text-white lg:p-10" style={{ background: ENCRE }}>
          <Etiquette clair>{SIGNATURES_SPONSORING.etiquette}</Etiquette>
          <div className="mt-3 lg:flex lg:items-end lg:justify-between lg:gap-10">
            <h4 className={`${TITRE} text-[36px] lg:text-[56px]`}>{SIGNATURES_SPONSORING.titre}</h4>
            <p className="mt-3 max-w-[40ch] text-[14px] leading-relaxed text-white/60 lg:mt-0">{SIGNATURES_SPONSORING.phrase}</p>
          </div>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {PHOTOS_SPONSORING.signatures.map((p) => (
              <Arche key={p.src} photo={p} className="aspect-[4/5]" />
            ))}
          </div>
        </div>
      </Slide>

      {/* 03 · Un post par mois */}
      <Slide className="py-20 lg:py-28">
        <div className="lg:grid lg:grid-cols-[0.8fr_2fr] lg:items-center lg:gap-12">
          <div>
            <p className={`${TITRE} text-[20px] text-black/35`}>{post.numero}</p>
            <h3 className={`${TITRE} mt-2 text-[40px] lg:text-[52px]`}>{post.nom}</h3>
            <p className="mt-3 max-w-[34ch] text-[15px] leading-relaxed text-black/65">{marque(post.phrase)}</p>
          </div>
          {/* Le post, tel qu'il paraît : la bulle du compte, la photo, la légende. */}
          <div className="mx-auto mt-10 w-full max-w-[420px] overflow-hidden rounded-[26px] bg-white shadow-[0_30px_80px_-40px_rgba(0,0,0,0.55)] lg:mt-0">
            <div className="flex items-center gap-3 px-4 py-3">
              <Bulle taille={34} />
              <div className="leading-tight">
                <p className="text-[13px] font-semibold">SFL</p>
                <p className="text-[11px] text-black/50">Lille</p>
              </div>
            </div>
            <Arche photo={PHOTOS_SPONSORING.ligue[1]} className="sp-carre aspect-square" />
            <p className="px-4 py-4 text-[13px] leading-snug">
              <span className="font-semibold">SFL</span> SFL joue avec {nom ?? "votre marque"}.
            </p>
          </div>
        </div>
      </Slide>

      {/* L'offre */}
      <section className="sp-section relative overflow-hidden text-white" style={{ background: ENCRE }}>
        <span className="sp-colonne sp-colonne-g sp-colonne-nuit" aria-hidden />
        <span className="sp-colonne sp-colonne-d sp-colonne-nuit" aria-hidden />
        <div className="sp-contenu relative mx-auto max-w-[1220px] py-20 text-center lg:py-28">
          <Etiquette clair>{PACK_SPONSORING.etiquette}</Etiquette>
          <h2 className={`${TITRE} mx-auto mt-5 max-w-[12ch] text-[64px] lg:text-[128px]`}>{PACK_SPONSORING.titre}</h2>
          <ol className="mx-auto mt-12 grid max-w-[900px] gap-3 text-left sm:grid-cols-3">
            {EMPLACEMENTS_SPONSORING.liste.map((e) => (
              <li key={e.numero} className="rounded-[22px] bg-white/[0.07] p-5 ring-1 ring-white/10">
                <span className={`${TITRE} text-[15px] text-white/40`}>{e.numero}</span>
                <span className={`${TITRE} mt-2 block text-[26px]`}>{e.nom}</span>
                <span className="mt-2 block text-[13px] leading-snug text-white/60">{marque(e.phrase)}</span>
              </li>
            ))}
          </ol>
          <p className="mx-auto mt-8 max-w-[52ch] text-[16px] leading-relaxed text-white/70">{PACK_SPONSORING.phrase}</p>
        </div>
      </section>

      {/* La fin */}
      <Slide plein className="flex flex-col items-center justify-center py-20 text-center">
        <Bulle taille={120} />
        <h2 className={`${TITRE} mt-10 text-[52px] sm:text-[72px] lg:text-[104px]`}>
          {FIN_SPONSORING.titre.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </h2>
        <div className="sp-ecran mt-10">
          <Imprimer texte={FIN_SPONSORING.imprimer} />
        </div>
        <p className="mt-12 text-[12px] text-black/45">{FIN_SPONSORING.bas}</p>
      </Slide>
    </div>
  );
}
