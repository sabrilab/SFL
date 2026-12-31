"use client";

// Les rubriques de Ma carte, résumées (Sabri, 24/10 : que Ma carte soit
// « plus agréable à parcourir » ; « si on veut approfondir dans une rubrique,
// on puisse y aller » : une interface enfant). Sous moi (ma carte, mon nom,
// mes chiffres), Ma carte ne montre plus qu'une tuile par rubrique, chacune
// dans son ton (rubriques.css ; Sabri, 24/10 : la liste « pas ouf », « des
// cartes séparées », « un peu plus de couleurs ») : ma saison en large, puis
// deux par deux le Niveau XP, l'évolution (sa courbe), les badges et mes
// cartes, chacune sur son objet en relief (Tuile). La toucher ouvre sa
// page, enfant de Ma carte (lib/nav.ts) : /profil/saison, /profil/xp,
// /profil/evolution, /profil/badges, /profil/cartes. Chez qui entraîne (ou a
// entraîné) une équipe de Bola Team, une tuile « Entraîneur » à côté de mes
// cartes, le dos de sa carte d'entraîneur pour objet : /profil/entraineur
// (03/11/2026). Un joueur à qui l'admin a donné la carte Coach ou Arbitre
// (31/12/2026, lib/sfl/cartes-role.ts) a de même sa tuile, qui ouvre la carte
// en grand. Chaque page reprend tel
// quel le bloc qui était dans Ma carte (ma-saison.tsx, le mode Passe,
// carriere-joueur.tsx, vitrine.tsx), sous le retour de toute l'app
// (bouton-retour.tsx), qui ramène à Ma carte là où on l'avait laissée.
//
// Une rubrique vide ne se montre pas (pas encore de dimanche, pas d'XP, une
// seule journée pour la courbe). Les tuiles tiennent en clair comme en sombre.
// Les chiffres en Anton, les étiquettes en Inter capitales ; aucun rouge ni
// bleu (cartes Impact et Défensive), l'or reste aux badges.

import { useVueBolaEtat } from "@/hooks/use-vue-bola";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ANTON } from "@/components/sfl/actus/ecran";
import { BoutonRetour } from "@/components/layout/bouton-retour";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { useSeason } from "@/components/sfl/season-provider";
import type { RangDuJour } from "@/components/sfl/ma-saison";
import { useRangXp, useXp, useXpS, type XpSAffichees } from "@/hooks/use-missions";
import { ModePasse, retenirOrigineModePasse } from "@/components/sfl/mode-passe";
import { useMissionsASigner } from "@/components/sfl/mode-passe-missions";
import { NOM_CHOIX } from "@/components/sfl/flair/mon-flair";
import { FermeDans } from "@/components/sfl/matchs/flair";
import { useIdentites } from "@/hooks/use-identites";
import { useMonFlair } from "@/hooks/use-pronos";
import { useEstBlesse } from "@/hooks/use-blessures";
import { cartesDeCarriere, courbeDeCarriere, type CartesDeSaison, type PointCourbe } from "@/lib/sfl/carriere";
import { ovr } from "@/lib/sfl/engine";
import { saisonsBolaDe } from "@/lib/sfl/carte-bola";
import { actionsDuJour, dimanchesDe, ficheJoueur, resultatDuJour } from "@/lib/sfl/fiche-joueur";
import { ordinal } from "@/lib/sfl/fin-de-saison";
import { metal, NOM_METAL, prochain, vitrine } from "@/lib/sfl/trophees";
import { ligneCompteur, partDuNiveau, xpFr, xpSFr } from "@/lib/sfl/compteur-xp";
import { useSoldeXpS } from "@/hooks/use-achats-xp";
import { MontantXpS, PastilleS } from "@/components/sfl/xp-s";
import { annonceXpS, type VuXpS } from "@/lib/sfl/xp-s";
import { haptique } from "@/lib/sfl/haptique";
import { maintenantMs } from "@/lib/sfl/horloge";
import { ceremonieOuverte, useCeremonieOuverte } from "@/hooks/use-ceremonie";
import type { BilanXp } from "@/lib/sfl/missions";
import { palierAAnnoncer } from "@/lib/sfl/xp-acquis";
import { cn } from "@/lib/utils";
import { DosCarte } from "@/components/sfl/dos-carte";
import type { Matiere } from "@/components/sfl/finitions-carte";
import { useOuvrirCarteRole } from "@/components/sfl/carte-role";
import { MATIERE_ARBITRE } from "@/components/sfl/skins-arbitre";
import { MATIERE_ENTRAINEUR } from "@/components/sfl/skins-entraineur";
import { useCartesRole } from "@/hooks/use-cartes-role";
import { NOM_DU_ROLE, type RoleDeCarte } from "@/lib/sfl/cartes-role";
import { statsDe, useCarteEntraineur } from "@/hooks/use-carte-entraineur";
import { useEquipeDe } from "@/hooks/use-equipes";
import { noteEntraineur } from "@/lib/sfl/entraineur";
import "./rubriques.css";

const signe = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Ce que Ma carte et ses pages lisent de ma saison : calculé au même endroit. */
export function useMaCarte() {
  const { player } = useMyPlayer();
  // La saison où les élus des votes (Impact, Défensive) sont posés : sans
  // elle, leurs cartes et leurs points manquent à Ma carte (carriere.ts).
  const { allPlayers, saison: brute, saisonTitree, evolution, bolaCarte } = useSeason();
  const saison = saisonTitree ?? brute;
  const fiche = useMemo(() => ficheJoueur(saison, player, allPlayers), [saison, player, allPlayers]);
  const dimanches = useMemo(() => dimanchesDe(saison, player.name), [saison, player.name]);
  const joues = dimanches.filter((d) => !d.horsMatch).length;
  const courbe = useMemo(() => courbeDeCarriere(saison, player.name, evolution), [saison, player.name, evolution]);
  const mesCartes = useMemo(() => {
    const sfl = cartesDeCarriere(saison, player.name, evolution);
    // Ma carte de joueur Bola et ses cartes MVP (lib/sfl/carte-bola.ts) : en tête tant que je joue en
    // Bola ; après les saisons de la SFL si j'y suis entré depuis (elle reste, figée).
    if (!bolaCarte || bolaCarte.nom !== player.name || !bolaCarte.valides.length) return sfl;
    const enBola = sfl.length === 0;
    const carte = enBola ? player : bolaCarte.player;
    const entree: CartesDeSaison = {
      numero: -1,
      nom: "Bola",
      enCours: enBola,
      bola: true,
      player: carte,
      note: ovr(carte.stats),
      speciales: bolaCarte.cartesMvp
        .map((c) => ({ carte: c.carte, player: c.player, j: c.k, etiquette: c.libelle.split(" · ")[0] }))
        .sort((a, b) => b.carte.ovr - a.carte.ovr || b.j - a.j),
    };
    return enBola ? [entree] : [...sfl, entree];
  }, [saison, player, evolution, bolaCarte]);
  // Ma place au Pépite d'Or après chaque journée de la saison, et les places
  // gagnées ou perdues depuis la précédente : la courbe les a déjà.
  const rangs = useMemo(() => {
    const m = new Map<number, RangDuJour>();
    let avant: number | null = null;
    for (const p of courbe) {
      if (p.saison !== (saison.numero ?? 0)) continue;
      m.set(p.j, { rang: p.rang, ecart: avant != null && p.rang != null ? avant - p.rang : null });
      avant = p.rang;
    }
    return m;
  }, [courbe, saison.numero]);
  return { player, saison, fiche, dimanches, joues, courbe, mesCartes, rangs };
}

/* ------------------------------- Les tuiles ------------------------------- */

type Ton = "saison" | "xp" | "evolution" | "badges" | "cartes" | "flair" | "personnaliser" | "inviter" | "entraineur" | "arbitre";

/** L'objet en relief d'une tuile (public/objets/<ton>.webp), sous son texte. */
export function ObjetDeTuile({ ton }: { ton: Ton }) {
  // eslint-disable-next-line @next/next/no-img-element -- un fond décoratif, déjà à sa taille
  return <img src={`/objets/${ton}.webp`} alt="" aria-hidden className="tuile__objet" decoding="async" draggable={false} />;
}

/** Les classes d'une tuile à objet, pour un bouton d'ailleurs (Personnaliser, Inviter). */
export const classesTuile = (ton: Ton) => cn("tuile tuile--objet flex flex-col gap-2.5 p-4", `tuile--${ton}`);

/**
 * Une tuile : son ton, son étiquette, son contenu ; la toucher ouvre sa page.
 * Son fond est un objet en relief (Sabri, 31/10 : « des espèces d'objets […]
 * des images, mais on dirait des objets 3D », comme les boutons d'Higgsfield) :
 * le ballon Bola de ma saison, le jeton Bola de l'XP, les marches de l'évolution,
 * la coupe chrome des badges, mes cartes en pile, la boule du Flair
 * (public/objets, rendus GPT Image, fonds transparents). L'objet déborde du
 * coin, sous le texte, qui garde sa place.
 */
function Tuile({
  href,
  ton,
  nom,
  large,
  label,
  onClick,
  objet,
  children,
}: {
  href: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  ton: Ton;
  nom: string;
  large?: boolean;
  /** Ce que lit le lecteur d'écran. */
  label: string;
  /** L'objet de la tuile, quand ce n'est pas une image (la carte d'entraîneur elle-même). */
  objet?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      onClick={onClick}
      // Le Flair garde sa fiche noire dans les deux modes (matchs/flair.css) : une île sombre.
      className={cn(
        "tuile tuile--objet flex min-h-[156px] flex-col gap-2.5 p-4",
        `tuile--${ton}`,
        large && "tuile--large col-span-2 min-h-[148px]",
        ton === "flair" && "dark text-foreground"
      )}
    >
      {objet ?? <ObjetDeTuile ton={ton} />}
      <span className="tuile__etiquette mono-label text-[10px]">{nom}</span>
      {children}
    </Link>
  );
}

const NOMBRE = { fontFamily: ANTON, lineHeight: 0.9 } as const;

/** La courbe : mon rang (le 1er en haut) ou la note de ma carte. */
function Trace({ points, mode }: { points: PointCourbe[]; mode: "rang" | "note" }) {
  const vals = points.map((p) => (mode === "rang" ? p.rang : p.note)).filter((v): v is number => v != null);
  if (vals.length < 2) return null;
  const l = 140;
  const h = 46;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const y = (v: number) => {
    const t = max === min ? 0.5 : (v - min) / (max - min);
    return 5 + (mode === "rang" ? t : 1 - t) * (h - 10);
  };
  const x = (i: number) => (i / (vals.length - 1)) * (l - 10) + 5;
  const d = vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const fin = vals.length - 1;
  return (
    <svg viewBox={`0 0 ${l} ${h}`} className="tuile__courbe h-[46px] w-full" preserveAspectRatio="none" aria-hidden>
      <path d={`${d} L${x(fin)} ${h} L${x(0)} ${h} Z`} fill="currentColor" fillOpacity={0.1} />
      <path d={d} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={x(fin)} cy={y(vals[fin])} r={3.2} fill="currentColor" />
    </svg>
  );
}

const fleche = (n: number) => (n > 0 ? "▲" : "▼");
const places = (n: number) => `${Math.abs(n)} ${Math.abs(n) > 1 ? "places" : "place"}`;

/* ------------------------------ Les rubriques ------------------------------ */

export function RubriquesMaCarte() {
  const { player, saison, dimanches, joues, courbe, mesCartes, rangs } = useMaCarte();
  const { evolution, bolaCarte, bola } = useSeason();
  const bolaJoueur = bola !== null;
  // Ce qui est la ligue du dimanche (Ma saison, l'évolution au Pépite d'Or, le Flair) : pour un adhérent
  // seulement (Bola, 08/12 ; use-vue-bola.ts). Le joueur qui n'a pas adhéré voit Ma carte comme un joueur Bola.
  const vueBola = useVueBolaEtat();
  const ligue = !bolaJoueur && vueBola === false;
  const b = useXp(player.name);
  const r = useRangXp(player.name);
  const aSigner = useMissionsASigner();
  // Les XP S qui restent à dépenser (lib/sfl/xp-s.ts) : la seconde monnaie, celle des Packs.
  const soldeS = useSoldeXpS(player.name);
  const xpS = useXpS(player.name);
  useAnnonces(b, xpS, player.name);
  const flair = useMonFlair();
  const blesse = useEstBlesse(player.name);
  // Ma carte d'entraîneur (gardée par le serveur), ou ma place d'entraîneur aujourd'hui.
  const carteEntraineur = useCarteEntraineur({ nom: player.name });
  const entraine = useEquipeDe(player.name)?.membre.role === "entraineur";
  const { rolesDe } = useCartesRole();
  const identite = useIdentites();
  // Mes badges comptent aussi mes matchs Bola validés : MVP en Bola, la tuile le dit.
  const paliers = useMemo(
    () => vitrine(saison, player.name, new Date(), saisonsBolaDe(bolaCarte, player.name)),
    [saison, player.name, bolaCarte]
  );
  const numero = saison.numero ?? 0;
  const tuiles: React.ReactNode[] = [];
  const [passe, setPasse] = useState(false);

  // 1. Ma saison, en large : mon dernier dimanche en une phrase, ce qu'il m'a rapporté.
  const dernier = dimanches[0];
  if (ligue && dernier) {
    const rang = rangs.get(dernier.j);
    const phrase = dernier.horsMatch ?? majuscule([resultatDuJour(dernier), actionsDuJour(dernier.buts, dernier.passes)].filter(Boolean).join(", ") || "présent");
    tuiles.push(
      <Tuile
        key="saison"
        href="/profil/saison"
        ton="saison"
        nom={`Ma saison · J${dernier.j}`}
        large
        label={`Ma saison. Dernier dimanche, J${dernier.j} : ${phrase}, ${signe(dernier.points)} points Pépite`}
      >
        <span className="text-[19px] leading-[1.2] font-bold tracking-[-0.3px]">{phrase}</span>
        <span className="flex items-end gap-5">
          <span className="flex flex-col gap-1">
            <span style={{ ...NOMBRE, fontSize: 38 }} className="tabular-nums">
              {signe(dernier.points)}
            </span>
            <span className="mono-label text-[9px] text-foreground/45">Pts Pépite</span>
          </span>
          {rang?.ecart ? (
            <span className="flex flex-col gap-1">
              <span style={{ ...NOMBRE, fontSize: 38 }} className="tabular-nums">
                <span className="mr-1 align-[0.3em] text-[0.45em]">{fleche(rang.ecart)}</span>
                {Math.abs(rang.ecart)}
              </span>
              <span className="mono-label text-[9px] text-foreground/45">{Math.abs(rang.ecart) > 1 ? "Places" : "Place"}</span>
            </span>
          ) : null}
          <span className="ml-auto flex flex-col items-end gap-1">
            <span className="flex gap-1">
              {dernier.resultats.map((x, i) => (
                <span
                  key={i}
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-[11px] font-bold",
                    x === "V" ? "tuile__plein text-background" : "bg-foreground/10 text-foreground/60"
                  )}
                >
                  {x}
                </span>
              ))}
            </span>
            <span className="font-mono text-[11px] text-foreground/45 tabular-nums">
              {joues} {joues > 1 ? "dimanches" : "dimanche"}
            </span>
          </span>
        </span>
      </Tuile>
    );
  }

  // 2. Mon Niveau XP, et le Passe Bola de la saison en cours, un trait par palier.
  if (b) {
    const piste = b.saisonPasse.paliers;
    const PALIERS_PASSE = piste.length;
    // Le palier que le mode Passe montre : au moins celui que le serveur a
    // gardé (b.palier, lib/sfl/xp-acquis.ts). La tuile lisait le seul calcul de
    // l'appareil (b.passe.palier) : « Passe 4/16 » ici, 13/16 dans le Passe
    // (relecture du 02/11/2026).
    const palier = Math.max(b.palier, b.passe.palier);
    const fini = palier >= PALIERS_PASSE;
    const suivant = piste[Math.min(PALIERS_PASSE, palier + 1) - 1];
    tuiles.push(
      <Tuile
        key="xp"
        href="/profil/xp"
        ton="xp"
        onClick={(e) => {
          // Le mode Passe s'ouvre par-dessus Ma carte, depuis la tuile (mode-passe.tsx).
          e.preventDefault();
          retenirOrigineModePasse(e.currentTarget);
          setPasse(true);
        }}
        nom="Niveau XP"
        label={`Niveau XP ${b.niveau}${r && r.xp > 0 ? `, rang ${r.rang}` : ""}, ${ligneCompteur(b)}${soldeS != null ? `, ${xpSFr(soldeS)}` : ""}. Passe Bola : palier ${palier} sur ${PALIERS_PASSE}`}
      >
        <span className="flex items-baseline gap-2">
          <span style={{ ...NOMBRE, fontSize: 52 }} className="tabular-nums">
            {b.niveau}
          </span>
          {r && r.xp > 0 && <span className="tuile__etiquette font-mono text-[12px] font-bold">rang {r.rang}</span>}
        </span>
        <span className="flex flex-col gap-1">
          {/* L'XP gagnée, nette (c'est elle qu'Ilyes cherchait), puis les XP S qui restent : « 1 630 XP · ▣S 59 ».
              Trop étroit, les XP S passent dessous, entières, avec leur point (rien ne se casse au milieu). */}
          <span className="flex flex-wrap items-baseline gap-x-1.5 font-mono text-[11px] font-bold tabular-nums leading-tight">
            <span className="text-foreground">{xpFr(b.total)}</span>
            {soldeS != null && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-foreground/70">
                <span aria-hidden>·</span>
                <MontantXpS n={soldeS} />
              </span>
            )}
          </span>
          <span className="tuile__barre" aria-hidden>
            <span style={{ width: `${partDuNiveau(b) * 100}%` }} />
          </span>
        </span>
        <span className="mt-auto flex flex-col gap-1.5">
          <span className="flex gap-[2px]" aria-hidden>
            {Array.from({ length: PALIERS_PASSE }, (_, i) => (
              <span key={i} className={cn("h-[5px] flex-1 rounded-full", i < palier ? "tuile__plein" : "tuile__trait")} />
            ))}
          </span>
          <span className="truncate text-[12px] font-semibold">
            {aSigner > 0
              ? `${aSigner} mission${aSigner > 1 ? "s" : ""} à signer`
              : fini
                ? "Passe complet"
                : `Passe ${palier}/${PALIERS_PASSE} · ${suivant.nom}`}
          </span>
        </span>
      </Tuile>
    );
  }

  // 3. Mon évolution : la courbe, et où elle en est ; les points de note déjà
  // gagnés, pas encore officiels (ma-note.tsx), quand il y en a.
  const ev = evolution.actif ? evolution.joueurs.get(player.name) : undefined;
  const enAttente = ev ? Object.values(ev.enAttente).reduce((n, g) => n + (g ?? 0), 0) : 0;
  const mode = joues > 0 ? "rang" : "note";
  const lus = (mode === "rang" ? courbe.filter((p) => p.saison === numero && p.rang != null) : courbe);
  if (ligue && lus.length >= 2) {
    const premier = lus[0];
    const fin = lus[lus.length - 1];
    const ecart = mode === "rang" ? premier.rang! - fin.rang! : fin.note - premier.note;
    tuiles.push(
      <Tuile
        key="evolution"
        href="/profil/evolution"
        ton="evolution"
        nom="Évolution"
        label={`Évolution : ${mode === "rang" ? `${ordinal(fin.rang!)} au Pépite d'Or` : `note ${fin.note}`}`}
      >
        <span className="flex items-baseline gap-1.5">
          <span style={{ ...NOMBRE, fontSize: 34 }} className="tabular-nums">
            {mode === "rang" ? ordinal(fin.rang!) : fin.note}
          </span>
          {ecart !== 0 && (
            <span className="tuile__etiquette font-mono text-[12px] font-bold">
              {fleche(ecart)} {Math.abs(ecart)}
            </span>
          )}
        </span>
        <span className="mt-auto">
          <Trace points={lus} mode={mode} />
        </span>
        <span className="font-mono text-[11px] text-foreground/45">
          {enAttente > 0
            ? `+${enAttente} en stats, en attente`
            : mode === "rang"
              ? ecart
                ? `${places(ecart)} depuis J${premier.j}`
                : `depuis J${premier.j}`
              : "note de ma carte"}
        </span>
      </Tuile>
    );
  }

  // 3 bis. Joueur Bola : sa note, match après match (lib/sfl/carte-bola.ts), 75 au départ.
  if (bolaJoueur && bolaCarte && bolaCarte.notes.length > 0) {
    const points: PointCourbe[] = [{ note: 75, libelle: "" }, ...bolaCarte.notes].map((n, i) => ({
      saison: 0,
      nomSaison: "Bola",
      j: i,
      date: n.libelle,
      note: n.note,
      speciale: null,
      rang: null,
      sur: 0,
      joue: true,
    }));
    const fin = points[points.length - 1].note;
    const ecart = fin - 75;
    const n = bolaCarte.notes.length;
    tuiles.push(
      <Tuile key="evolution" href="/profil/evolution" ton="evolution" nom="Évolution" label={`Évolution : note ${fin}, ${n} ${n > 1 ? "matchs validés" : "match validé"}`}>
        <span className="flex items-baseline gap-1.5">
          <span style={{ ...NOMBRE, fontSize: 34 }} className="tabular-nums">
            {fin}
          </span>
          {ecart !== 0 && (
            <span className="tuile__etiquette font-mono text-[12px] font-bold">
              {fleche(ecart)} {Math.abs(ecart)}
            </span>
          )}
        </span>
        <span className="mt-auto">
          <Trace points={points} mode="note" />
        </span>
        <span className="font-mono text-[11px] text-foreground/45">
          {n} {n > 1 ? "matchs validés" : "match validé"}
        </span>
      </Tuile>
    );
  }

  // 4. Mes badges : combien de paliers, et le prochain ; la coupe en fond.
  const suivant = prochain(paliers);
  const gagnes = paliers.filter((e) => e.palier > 0).sort((x, y) => y.palier - x.palier);
  tuiles.push(
    <Tuile
      key="badges"
      href="/profil/badges"
      ton="badges"
      nom="Badges"
      label={`Badges : ${gagnes.length} paliers sur ${paliers.length}${suivant ? `, prochain ${suivant.def.nom}` : ""}`}
    >
      <span style={{ ...NOMBRE, fontSize: 34 }} className="tabular-nums">
        {gagnes.length}
      </span>
      <span className="mt-auto flex flex-col gap-0.5">
        <span className="text-[13px] font-semibold">
          sur {paliers.length} paliers
        </span>
        {suivant && (
          <span className="font-mono text-[11px] leading-snug text-foreground/45">
            prochain : {suivant.def.nom.toLowerCase()} {NOM_METAL[metal(suivant.palier + 1)!].toLowerCase()}
          </span>
        )}
      </span>
    </Tuile>
  );

  // 5. Mes cartes : combien j'en ai ; la pile en fond.
  if (mesCartes.length > 0) {
    const speciales = mesCartes.reduce((n, s) => n + s.speciales.length, 0);
    const total = mesCartes.length + speciales;
    tuiles.push(
      <Tuile key="cartes" href="/profil/cartes" ton="cartes" nom="Mes cartes" label={`Mes cartes : ${total}`}>
        <span className="mt-auto flex flex-col gap-1">
          <span style={{ ...NOMBRE, fontSize: 34 }} className="tabular-nums">
            {total}
          </span>
          <span className="text-[12px] leading-tight font-semibold">
            {speciales > 0 ? `dont ${speciales} ${speciales > 1 ? "spéciales" : "spéciale"}` : total > 1 ? "cartes" : "carte"}
          </span>
        </span>
      </Tuile>
    );
  }

  // 5 bis. Entraîneur (lot B2, 03/11/2026) : ma carte d'entraîneur, si j'entraîne ou si j'ai entraîné ;
  // sa note et ses trois, le dos de la carte pour objet (pas d'image). Ma carte de joueur reste en tête.
  const entraineur = !!carteEntraineur || entraine;
  if (entraineur) tuiles.push(<TuileEntraineur key="entraineur" nom={player.name} />);
  // Ma carte Coach (une seule par personne : celle d'entraîneur l'emporte), ma carte Arbitre.
  for (const role of rolesDe(player.name)) if (role !== "coach" || !entraineur) tuiles.push(<TuileRole key={role} nom={player.name} role={role} />);

  // 6. Le Flair (Sabri, 30/10) : ma dernière journée jugée, mes choix, l'XP ;
  // sinon la journée ouverte, pour aller choisir sur sa feuille de match.
  const ouverte = flair?.enCours?.phase === "ouvert" ? flair.enCours : null;
  const derniere = flair?.journees.find((f) => f.phase !== "ouvert");
  if (ligue && flair && (derniere || ouverte)) {
    tuiles.push(
      <Tuile
        key="flair"
        href="/profil/flair"
        ton="flair"
        nom={derniere ? `Le Flair · J${derniere.j}` : "Le Flair"}
        large
        label={
          derniere
            ? `Le Flair, J${derniere.j} : ${derniere.justes} sur ${derniere.choix.length}, +${derniere.xp} XP`
            : `Le Flair : J${ouverte!.p.j} ouverte`
        }
      >
        {derniere ? (
          <>
            <span className="flex items-end gap-5">
              <span className="flex flex-col gap-1">
                <span style={{ ...NOMBRE, fontSize: 38 }} className="tabular-nums">
                  +{derniere.xp}
                </span>
                <span className="mono-label text-[9px] text-foreground/45">{derniere.phase === "en-jeu" ? `XP · verdict ${derniere.verdict}` : "XP"}</span>
              </span>
              {derniere.juges > 0 && (
                <span className="flex flex-col gap-1">
                  <span style={{ ...NOMBRE, fontSize: 38 }} className="tabular-nums">
                    {derniere.justes}
                    <span className="text-foreground/35">/{derniere.choix.length}</span>
                  </span>
                  <span className="mono-label text-[9px] text-foreground/45">Vu juste</span>
                </span>
              )}
              <span className="ml-auto flex flex-col items-end gap-1">
                <span className="font-mono text-[11px] text-foreground/45 tabular-nums">+{flair.xpSaison} XP cette saison</span>
              </span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              {derniere.choix.map((c) => (
                <span
                  key={c.sujet}
                  className={cn(
                    "flex h-6 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold",
                    c.etat === "juste" ? "bg-[#9fe0a8] text-[#0b0a0e]" : "bg-foreground/10 text-foreground/70",
                    c.etat === "faux" && "line-through decoration-2 opacity-70"
                  )}
                >
                  {c.etat === "juste" && <span aria-hidden>✓</span>}
                  {NOM_CHOIX[c.choix] ?? identite.nom(c.choix).split(" ")[0]}
                </span>
              ))}
            </span>
          </>
        ) : (
          <span className="flex items-end justify-between gap-3">
            <span className="flex flex-col gap-1">
              <span className="text-[19px] leading-[1.2] font-bold tracking-[-0.3px]">J{ouverte!.p.j} ouverte</span>
              <span className="font-mono text-[11px] text-foreground/45 tabular-nums">
                {[...ouverte!.sujets.values()].filter((v) => v.choix).length}/{ouverte!.sujets.size} choix
              </span>
            </span>
            <FermeDans fin={ouverte!.p.coupEnvoi} />
          </span>
        )}
      </Tuile>
    );
  }

  // Blessé, le Flair est son dimanche (Sabri, 31/10 : « son gameplay […] soit
  // davantage sur le flair ») : sa tuile passe en tête tant qu'une journée est ouverte.
  if (ligue && blesse && ouverte) {
    const i = tuiles.findIndex((t) => (t as React.ReactElement | null)?.key === "flair");
    if (i > 0) tuiles.unshift(...tuiles.splice(i, 1));
  }

  return (
    <nav aria-label="Ma carte en détail" className="grid grid-cols-2 gap-2.5">
      {tuiles}
      {passe && <ModePasse player={player} saison={numero} onSortie={() => setPasse(false)} />}
    </nav>
  );
}

/* ------------------------- Un palier qui s'ouvre ------------------------- */

const CLE_VU = "sfl-passe-vu";
const CLE_XPS_VU = "sfl-xps-vu";

/**
 * Un palier qui s'ouvre se dit, une fois par téléphone (Ilyes, 01/11 : « je
 * sais même pas comment je les ai déverrouillés ») : « Palier 13 · Animée »,
 * avec l'haptique. D'où vient l'XP, la liste « Gagner de l'XP » le dit.
 *
 * Les XP S (lib/sfl/xp-s.ts, 02/11/2026) aussi, à la révélation : un toast
 * discret « +15 ▣S », d'où elles viennent (« MVP · Flair »), une haptique
 * légère ; seulement ce qui vient de tomber (annonceXpS), une fois le calcul
 * de l'appareil complet et posé (quatre secondes sans bouger : les réponses
 * aux missions arrivent un instant après l'ouverture). La première fois,
 * rien : le stock d'avant se lit sur la tuile. Un palier qui s'ouvre au même
 * moment passe dans la même annonce, sur sa propre ligne (« Passe Bola ·
 * Palier 14 · Animée », sous les sources : le nom du palier ne se lit pas
 * comme une source), avec l'haptique du palier. Aucun nombre ne s'anime.
 * Une cérémonie plein écran ouverte (Nouvelle carte, les divisions) tient
 * l'annonce jusqu'à sa fermeture (use-ceremonie.ts).
 */
const POSE_MS = 4000;

function useAnnonces(b: BilanXp | null, s: XpSAffichees | null, nom: string) {
  const sp = b?.saisonPasse;
  const palier = b ? Math.max(b.palier, b.passe.palier) : 0;
  const lignes = s?.complet ? s.lignes : null;
  const ceremonie = useCeremonieOuverte();
  useEffect(() => {
    if (ceremonie) return;
    const id = window.setTimeout(() => {
      // Ouverte pendant l'attente : l'effet reprend à sa fermeture.
      if (ceremonieOuverte()) return;
      let n: number | null = null;
      if (sp && palier > 0) {
        let vus: Record<string, number> = {};
        try {
          vus = JSON.parse(localStorage.getItem(CLE_VU) ?? "{}") as Record<string, number>;
        } catch {}
        n = palierAAnnoncer(palier, vus[sp.id] ?? null);
        if (n !== null)
          try {
            localStorage.setItem(CLE_VU, JSON.stringify({ ...vus, [sp.id]: n }));
          } catch {}
      }
      const p = n !== null ? sp?.paliers[n - 1] : undefined;
      let annonce: { plus: number; sources: string[] } | null = null;
      if (lignes) {
        let brut: string | null = null;
        let vu: VuXpS | null = null;
        try {
          brut = localStorage.getItem(CLE_XPS_VU);
          vu = JSON.parse(brut ?? "null") as VuXpS | null;
        } catch {}
        const r = annonceXpS(nom, lignes, vu, new Date(maintenantMs()));
        annonce = r.annonce;
        const garde = JSON.stringify(r.vu);
        if (garde !== brut)
          try {
            localStorage.setItem(CLE_XPS_VU, garde);
          } catch {}
      }
      if (annonce) {
        if (p) haptique.sceau();
        else haptique.choix();
        // D'où elles viennent ; le palier, s'il s'ouvre en même temps, sur sa propre ligne.
        const description =
          annonce.sources.length || p ? (
            <span className="flex flex-col">
              {annonce.sources.length > 0 && <span>{annonce.sources.join(" · ")}</span>}
              {p && <span>{`Passe Bola · Palier ${n} · ${p.nom}`}</span>}
            </span>
          ) : null;
        toast(
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <span className="sr-only">{`+${xpSFr(annonce.plus)}`}</span>
            <span aria-hidden>+{annonce.plus}</span>
            <PastilleS />
          </span>,
          description ? { description } : undefined
        );
        return;
      }
      if (!p || !sp) return;
      haptique.sceau();
      toast(`Palier ${n} · ${p.nom}`, { description: `Passe Bola · ${sp.nom}` });
    }, POSE_MS);
    return () => window.clearTimeout(id);
  }, [sp, palier, lignes, nom, ceremonie]);
}

/**
 * La tuile Entraîneur : la note de ma carte d'entraîneur et ses trois, le dos
 * de la carte pour objet ; elle ouvre /profil/entraineur. Dans les rubriques
 * de Ma carte, et sur la page d'un arbitre qui entraîne (profil-arbitre.tsx).
 * Rien si je n'entraîne pas et n'ai jamais entraîné.
 */
export function TuileEntraineur({ nom, seule }: { nom: string; seule?: boolean }) {
  const carteEntraineur = useCarteEntraineur({ nom });
  const entraine = useEquipeDe(nom)?.membre.role === "entraineur";
  if (!carteEntraineur && !entraine) return null;
  const st = statsDe(carteEntraineur);
  const note = noteEntraineur(st);
  const tuile = (
    <Tuile
      href="/profil/entraineur"
      ton="entraineur"
      nom="Entraîneur"
      label={`Entraîneur : note ${note}, rés ${st.RES}, pré ${st.PRES}, coh ${st.COH}`}
      objet={<CarteDeTuile nom={nom} />}
    >
      <span className="mt-auto flex flex-col gap-1">
        <span style={{ ...NOMBRE, fontSize: 34 }} className="tabular-nums">
          {note}
        </span>
        <span className="font-mono text-[11px] leading-tight text-foreground/55 tabular-nums">
          rés {st.RES} · pré {st.PRES} · coh {st.COH}
        </span>
      </span>
    </Tuile>
  );
  // Seule (la page d'un arbitre) : dans une grille de deux, comme dans les rubriques.
  return seule ? <div className="grid grid-cols-2 gap-[var(--fib-13)]">{tuile}</div> : tuile;
}

/** Ma carte Coach ou Arbitre : les matchs tenus, le dos de la carte dans le coin ; la toucher l'ouvre en grand. */
function TuileRole({ nom, role }: { nom: string; role: RoleDeCarte }) {
  const ouvrir = useOuvrirCarteRole();
  const n = useCartesRole().matchs(nom, role);
  const mot = n > 1 ? "matchs" : "match";
  return (
    <Tuile
      href="/profil/cartes"
      onClick={(e) => {
        e.preventDefault();
        ouvrir(nom, role);
      }}
      ton={role === "coach" ? "entraineur" : "arbitre"}
      nom={NOM_DU_ROLE[role]}
      label={`Ma carte ${NOM_DU_ROLE[role]}${n ? ` : ${n} ${mot}` : ""}`}
      objet={<CarteDeTuile nom={nom} matiere={role === "coach" ? MATIERE_ENTRAINEUR : MATIERE_ARBITRE} />}
    >
      <span className="mt-auto flex flex-col gap-1">
        {n > 0 && (
          <span style={{ ...NOMBRE, fontSize: 34 }} className="tabular-nums">
            {n}
          </span>
        )}
        <span className="text-[12px] leading-tight font-semibold">{n > 0 ? mot : "Match amical"}</span>
      </span>
    </Tuile>
  );
}

/** L'objet d'une tuile de carte : son dos (la lune et BOLA, dans sa matière), penché dans le coin. */
function CarteDeTuile({ nom, matiere = MATIERE_ENTRAINEUR }: { nom: string; matiere?: Matiere }) {
  return (
    <span aria-hidden className="tuile__carte">
      <DosCarte matiere={matiere} nom={nom} size={0.3} />
    </span>
  );
}

/* ----------------------------- La page enfant ----------------------------- */

/**
 * Une rubrique en grand : le retour vers Ma carte, son nom, son contenu. Le
 * nom du bloc repris (« Ma saison », « Niveau XP ») redirait le titre : il ne
 * reste que pour le lecteur d'écran, la ligne d'à côté (« Saison 1 · après
 * J2 ») reste à sa place.
 *
 * `large` : la rubrique se met à la largeur des autres onglets sur ordinateur
 * (celle de `.shell`) et ses blocs passent en deux colonnes au nombre d'or
 * dès que la place le permet (requêtes de conteneur `@4xl`, soit 896 px :
 * un iPad en largeur, un ordinateur). Au téléphone et sur iPad en hauteur,
 * rien ne change : une seule colonne.
 */
export function PageRubrique({ titre, large, children }: { titre: string; large?: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "@container mx-auto flex w-full max-w-xl flex-col gap-[var(--fib-21)] px-5 py-4 sm:py-8 [&>section>div:first-child>h2.mono-label]:sr-only",
        large ? "md:max-w-2xl lg:max-w-[1000px] xl:max-w-[1200px] lg:px-8" : "lg:max-w-2xl"
      )}
    >
      <div className="flex items-center gap-3">
        <BoutonRetour />
        <h1 className="text-[30px] font-bold tracking-tight">{titre}</h1>
      </div>
      {children}
    </div>
  );
}
