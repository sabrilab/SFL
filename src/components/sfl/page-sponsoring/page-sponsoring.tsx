// La plaquette de sponsoring en ligne, getbola.app/sfl/sponsoring
// (17/12/2026) : la proposition de partenariat de la SFL, en page plutôt
// qu'en PDF, à envoyer par un lien. Elle reprend le PDF fait pour FIVE Drink
// le 08/12, rendu général ; ?pour=<cle> l'adresse à un partenaire
// (lib/sfl/page-sponsoring.ts, PARTENAIRES).
//
// De haut en bas, comme les pages du PDF : la couverture (la photo de
// l'équipe, « Votre marque. Chaque dimanche. » ou le nom du partenaire), la
// ligue et ses chiffres, la saison, les cinq emplacements avec leurs visuels,
// le pack, la fin (« On en parle autour d'un dimanche au terrain ? ») et le
// bouton qui l'enregistre en PDF.
//
// Un composant serveur : le HTML servi porte tout le texte, rien n'attend le
// navigateur. Seul le bouton PDF est un composant client (imprimer.tsx).
// Fond noir fixe, le même en clair et en sombre (une plaquette, pas un écran
// de l'app). Ouverte à tous (routes-publiques.ts, estPageSponsoring), plein
// écran au-dessus de la barre d'onglets comme /sfl et /club : c'est le cadre
// qui défile (overflow-y-auto, exigé par ViewportLock). Il force le français
// de gauche à droite.
//
// Deux mises en page : une colonne sur téléphone (20 px de marge), puis dès
// 960 px les sections en deux colonnes. À l'impression (« Enregistrer en
// PDF »), le cadre redevient une page qui coule, une section par page
// (page-sponsoring.css).

import { SigleSfl } from "@/components/sfl/marques-carte";
import {
  COUVERTURE_SPONSORING,
  EMPLACEMENTS_SPONSORING,
  FIN_SPONSORING,
  LIGUE_SPONSORING,
  PACK_SPONSORING,
  SAISON_SPONSORING,
  type ChiffreSponsoring,
  type PartenaireSponsoring,
  type VisuelSponsoring,
} from "@/lib/sfl/page-sponsoring";
import { Imprimer } from "./imprimer";
import "./page-sponsoring.css";

const TITRE = "font-[family-name:var(--font-archivo)] font-extrabold uppercase leading-[0.92] tracking-[-0.02em]";
const ETIQUETTE = "text-[11px] font-semibold uppercase tracking-[0.22em] text-white/50";

function Etiquette({ children }: { children: string }) {
  return <p className={ETIQUETTE}>{children}</p>;
}

function Chiffres({ liste }: { liste: readonly ChiffreSponsoring[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-4 lg:grid-cols-2">
      {liste.map((c) => (
        <div key={c.libelle} className="bg-[#0a0a0a] p-5">
          <dt className="sr-only">{c.libelle}</dt>
          <dd>
            <span className={`${TITRE} block text-[44px] lg:text-[56px]`}>{c.valeur}</span>
            <span className="mt-2 block text-[13px] leading-snug text-white/60">{c.libelle}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Visuel({ v, grand }: { v: VisuelSponsoring; grand: boolean }) {
  const portrait = v.hauteur > v.largeur;
  return (
    <figure className={portrait && !grand ? "sp-portrait" : undefined}>
      <div className="overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10">
        {/* eslint-disable-next-line @next/next/no-img-element -- images fixes de public/, déjà à leur taille */}
        <img
          src={v.src}
          alt={v.alt}
          width={v.largeur}
          height={v.hauteur}
          loading="lazy"
          decoding="async"
          className="block h-auto w-full"
        />
      </div>
      <figcaption className="mt-3">
        <span className="block text-[15px] font-semibold">{v.titre}</span>
        <span className="block text-[13px] text-white/60">{v.legende}</span>
      </figcaption>
    </figure>
  );
}

export function PageSponsoring({ partenaire }: { partenaire: PartenaireSponsoring | null }) {
  const nom = partenaire?.nom ?? null;
  return (
    <div
      lang="fr"
      dir="ltr"
      className="sp-page fixed inset-0 z-[60] overflow-x-hidden overflow-y-auto overscroll-contain bg-[#0a0a0a] text-[#f3f3ef]"
    >
      {/* La couverture */}
      <section className="sp-section sp-couverture relative flex min-h-svh flex-col">
        <picture className="absolute inset-0">
          <source media="(min-width: 960px)" srcSet="/sfl/couverture/d-ordinateur.webp" />
          { }
          <img src="/sfl/couverture/d-1029.webp" alt="" className="h-full w-full object-cover object-top" />
        </picture>
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(10,10,10,0.35)_0%,rgba(10,10,10,0.2)_30%,rgba(10,10,10,0.92)_68%,#0a0a0a_100%)]" aria-hidden />
        <div className="relative flex items-center justify-between px-5 pt-[max(20px,env(safe-area-inset-top))] lg:px-12">
          <SigleSfl hauteur={18} couleur="#f3f3ef" />
          <span className={ETIQUETTE}>{COUVERTURE_SPONSORING.etiquette}</span>
        </div>
        <div className="relative mt-auto px-5 pb-[max(40px,env(safe-area-inset-bottom))] lg:px-12 lg:pb-16">
          {nom ? (
            <h1 className={`${TITRE} max-w-[14ch] text-[48px] sm:text-[72px] lg:text-[104px]`}>
              {nom},
              <span className="mt-2 block text-[0.42em] leading-[1.05] text-white/80 normal-case tracking-[-0.01em]">
                {partenaire?.accroche}
              </span>
            </h1>
          ) : (
            <h1 className={`${TITRE} text-[52px] sm:text-[80px] lg:text-[120px]`}>
              {COUVERTURE_SPONSORING.titre.map((l) => (
                <span key={l} className="block">
                  {l}
                </span>
              ))}
            </h1>
          )}
          <p className="mt-6 max-w-[46ch] text-[16px] leading-relaxed text-white/75 lg:text-[18px]">
            {nom ? COUVERTURE_SPONSORING.lignePartenaire(nom) : COUVERTURE_SPONSORING.ligne}
          </p>
          <a href="#ligue" className="sp-ecran mt-8 inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.18em] text-white/70">
            {COUVERTURE_SPONSORING.defiler} <span aria-hidden>↓</span>
          </a>
        </div>
      </section>

      {/* La ligue */}
      <section id="ligue" className="sp-section mx-auto max-w-[1200px] px-5 py-20 lg:grid lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:px-12 lg:py-32">
        <div>
          <Etiquette>{LIGUE_SPONSORING.etiquette}</Etiquette>
          <h2 className={`${TITRE} mt-4 text-[40px] lg:text-[64px]`}>
            {LIGUE_SPONSORING.titre.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </h2>
          {LIGUE_SPONSORING.phrases.map((p) => (
            <p key={p} className="mt-5 max-w-[48ch] text-[16px] leading-relaxed text-white/75">
              {p}
            </p>
          ))}
        </div>
        <div className="mt-10 lg:mt-2">
          <Chiffres liste={LIGUE_SPONSORING.chiffres} />
          <p className="mt-3 text-[12px] text-white/40">{LIGUE_SPONSORING.dateChiffres}</p>
        </div>
      </section>

      {/* La saison */}
      <section className="sp-section border-y border-white/10 bg-[#f3f3ef] text-[#0a0a0a]">
        <div className="mx-auto max-w-[1200px] px-5 py-20 lg:px-12 lg:py-28">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-black/50">{SAISON_SPONSORING.etiquette}</p>
          <h2 className={`${TITRE} mt-4 text-[44px] lg:text-[88px]`}>{SAISON_SPONSORING.titre}</h2>
          <dl className="mt-10 grid gap-8 sm:grid-cols-3">
            {SAISON_SPONSORING.lignes.map((c) => (
              <div key={c.libelle} className="border-t border-black/15 pt-4">
                <dt className="sr-only">{c.libelle}</dt>
                <dd>
                  <span className={`${TITRE} block text-[56px]`}>{c.valeur}</span>
                  <span className="mt-1 block text-[14px] text-black/60">{c.libelle}</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 max-w-[52ch] text-[17px] leading-relaxed text-black/75">{SAISON_SPONSORING.phrase}</p>
        </div>
      </section>

      {/* Les emplacements */}
      <section className="sp-section mx-auto max-w-[1200px] px-5 pt-20 lg:px-12 lg:pt-32">
        <Etiquette>{EMPLACEMENTS_SPONSORING.etiquette}</Etiquette>
        <h2 className={`${TITRE} mt-4 text-[40px] lg:text-[64px]`}>{EMPLACEMENTS_SPONSORING.titre}</h2>
      </section>
      {EMPLACEMENTS_SPONSORING.liste.map((e) => (
        <section key={e.numero} className="sp-section sp-emplacement mx-auto max-w-[1200px] px-5 py-14 lg:px-12 lg:py-20">
          <div className="border-t border-white/15 pt-6 lg:grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)] lg:gap-12">
            <div>
              <p className={`${TITRE} text-[15px] text-white/40`}>{e.numero}</p>
              <h3 className={`${TITRE} mt-2 text-[32px] tracking-normal lg:text-[44px]`}>{e.nom}</h3>
              <p className="mt-3 max-w-[36ch] text-[15px] leading-relaxed text-white/70">{e.phrase.replace("{marque}", nom ?? "votre marque")}</p>
            </div>
            {e.visuels.length > 0 && (
              <div className={`mt-8 grid gap-6 lg:mt-0 ${e.visuels.length > 1 ? "sp-duo" : ""}`}>
                {e.visuels.map((v) => (
                  <Visuel key={v.src} v={v} grand={e.visuels.length === 1} />
                ))}
              </div>
            )}
          </div>
        </section>
      ))}
      <p className="mx-auto max-w-[1200px] px-5 pb-16 text-[12px] text-white/40 lg:px-12">
        {nom ? EMPLACEMENTS_SPONSORING.simulation : EMPLACEMENTS_SPONSORING.exemple}
      </p>

      {/* Le pack */}
      <section className="sp-section mx-auto max-w-[1200px] px-5 pb-20 lg:px-12 lg:pb-28">
        <div className="rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10 lg:p-12">
          <Etiquette>{PACK_SPONSORING.etiquette}</Etiquette>
          <h2 className={`${TITRE} mt-4 text-[36px] lg:text-[56px]`}>{PACK_SPONSORING.titre}</h2>
          <ol className="mt-8 grid gap-px overflow-hidden rounded-2xl bg-white/10">
            {EMPLACEMENTS_SPONSORING.liste.map((e) => (
              <li key={e.numero} className="grid grid-cols-[44px_1fr] gap-x-3 bg-[#141414] px-4 py-4 sm:grid-cols-[56px_180px_1fr]">
                <span className={`${TITRE} text-[15px] text-white/40`}>{e.numero}</span>
                <span className="font-semibold">{e.nom}</span>
                <span className="col-start-2 mt-1 text-[14px] text-white/60 sm:col-start-3 sm:mt-0">{e.phrase.replace("{marque}", nom ?? "votre marque")}</span>
              </li>
            ))}
          </ol>
          <p className="mt-6 max-w-[56ch] text-[16px] leading-relaxed text-white/75">{PACK_SPONSORING.phrase}</p>
        </div>
      </section>

      {/* La fin */}
      <section className="sp-section sp-fin relative flex min-h-[80svh] items-end overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- photo fixe de public/ */}
        <img src="/sfl/sponsoring/five-drink-baches-terrain.webp" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,#0a0a0a_0%,rgba(10,10,10,0.4)_40%,#0a0a0a_100%)]" aria-hidden />
        <div className="relative mx-auto w-full max-w-[1200px] px-5 pb-[max(48px,env(safe-area-inset-bottom))] lg:px-12 lg:pb-20">
          <SigleSfl hauteur={22} couleur="#f3f3ef" />
          <h2 className={`${TITRE} mt-6 text-[40px] sm:text-[56px] lg:text-[80px]`}>
            {FIN_SPONSORING.titre.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </h2>
          <div className="sp-ecran mt-10">
            <Imprimer texte={FIN_SPONSORING.imprimer} />
          </div>
          <p className="mt-12 text-[12px] text-white/40">{FIN_SPONSORING.bas}</p>
        </div>
      </section>
    </div>
  );
}
