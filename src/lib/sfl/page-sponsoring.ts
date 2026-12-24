// Les textes de la plaquette de sponsoring en ligne, getbola.app/sfl/sponsoring
// (17/12/2026, demande de Sabri : « la plaquette de sponsoring en mode
// digital […] plus pratique » qu'un PDF à envoyer). Elle reprend la
// proposition faite à FIVE Drink le 08/12 (PDF de 6 pages), rendue générale :
// une seule page, un lien par partenaire.
//
// Un lien par partenaire : ?pour=<cle> (PARTENAIRES) met son nom dans le
// titre et dans les légendes. Sans clé, ou avec une clé inconnue, la page est
// la version générale (« Votre marque »). Ajouter un partenaire, c'est ajouter
// une ligne à PARTENAIRES.
//
// Les visuels sont les simulations du 08/12 (Magnific, sur des photos de la
// journée 7) : ils portent le logo FIVE Drink. Ils sont donc présentés comme
// un exemple dans la version générale.
//
// Les chiffres (LIGUE_SPONSORING.chiffres) sont ceux du 21/12/2026 : à
// relire avant d'envoyer la page à un nouveau partenaire.
//
// L'offre (Sabri, 17/12 au soir) : 2 500 € par partenaire, versés à
// l'association Five League ; le logo sur le maillot uniquement (pas sur les
// manches), l'exposition dans nos visuels et un post par mois « SFL joue avec
// <marque> ». Les manches et les bâches du PDF ne sont plus proposées.
// Le ton : vouvoiement (on écrit à une marque), phrases courtes.
//
// Pur : ni React, ni horloge, ni base.

import type { Metadata } from "next";

/** Un partenaire à qui l'on envoie la page. */
export interface PartenaireSponsoring {
  /** Son nom, tel qu'il s'écrit. */
  nom: string;
  /** Son logo (noir pour le papier, blanc pour le noir), rappelé en haut à droite de chaque slide. */
  logo?: { noir: string; blanc: string; largeur: number; hauteur: number };
}

/** Les liens personnalisés : getbola.app/sfl/sponsoring?pour=<cle>. */
export const PARTENAIRES: Record<string, PartenaireSponsoring> = {
  // Le logo, tiré du PDF du 08/12 (page 6, vectoriel, rendu à 400 dpi puis détouré).
  "five-drink": {
    nom: "FIVE Drink",
    logo: { noir: "/sfl/sponsoring/five-drink-logo-noir.png", blanc: "/sfl/sponsoring/five-drink-logo-blanc.png", largeur: 360, hauteur: 329 },
  },
};

/** Le partenaire d'une adresse, ou null (la version générale). */
export function partenaireDe(pour: string | string[] | undefined | null): PartenaireSponsoring | null {
  const cle = (Array.isArray(pour) ? pour[0] : pour)?.trim().toLowerCase();
  if (!cle) return null;
  return Object.prototype.hasOwnProperty.call(PARTENAIRES, cle) ? PARTENAIRES[cle] : null;
}

export const META_SPONSORING = {
  titre: "SFL · Devenir partenaire",
  description: "La Sunday Five League, foot à cinq chaque dimanche à Roubaix. Devenir partenaire de la ligue.",
} as const;

/** Une page envoyée à la main : ni moteur de recherche, ni aperçu ailleurs que dans le lien. */
export const METADONNEES_SPONSORING: Metadata = {
  title: { absolute: META_SPONSORING.titre },
  description: META_SPONSORING.description,
  robots: { index: false, follow: false },
  openGraph: {
    title: META_SPONSORING.titre,
    description: META_SPONSORING.description,
    siteName: "Bola",
    locale: "fr_FR",
    type: "website",
  },
};

// Le ton (21/12, Sabri) : pas de mentions en petites capitales ni de pied de
// page, des titres courts ; mais « il faut quand même parler des maillots et
// du sponsoring » : une ou deux phrases qui expliquent, sous chaque titre.
export const COUVERTURE_SPONSORING = {
  /** Le titre : « SFL × <partenaire> », ou « SFL × votre marque ». */
  titre: (nom: string | null) => `SFL × ${nom ?? "votre marque"}`,
  ligne: (nom: string | null) =>
    `${nom ?? "Votre marque"} sur le maillot de nos joueurs, dans nos visuels, et un post par mois : «\u00a0SFL joue avec ${nom ?? "votre marque"}\u00a0».`,
} as const;

/** Un chiffre de la ligue : la valeur, puis ce qu'elle compte. */
export interface ChiffreSponsoring {
  valeur: string;
  libelle: string;
}

export const LIGUE_SPONSORING = {
  titre: ["5 vs 5.", "Chaque dimanche."],
  /** Sous le titre (21/12, Sabri : « nouvelle ère du football »). */
  accroche: "La nouvelle ère du football.",
  phrases: [
    "La Sunday Five League est une ligue de foot à cinq à Roubaix, portée par l’association Five League : un classement, des divisions, son application, et 32 dimanches par an.",
    "Votre partenariat soutient directement l’association et ses joueurs.",
  ],
  /**
   * Depuis la première journée (juin 2026). Les dimanches : 19 joués au 17/12
   * (Sabri), plus les 20 et 27 décembre qu'il a demandé de compter. Le reste
   * est lu dans la base le 21/12 (saison archivée + saison en cours ; les
   * matchs = les équipes d'une journée, par deux).
   */
  chiffres: [
    { valeur: "2", libelle: "saisons" },
    { valeur: "21", libelle: "journées" },
    { valeur: "51", libelle: "matchs" },
    { valeur: "118", libelle: "inscrits" },
    { valeur: "95", libelle: "joueurs" },
    { valeur: "971", libelle: "buts" },
    { valeur: "787", libelle: "passes déc." },
    { valeur: "45", libelle: "MVP" },
  ] satisfies ChiffreSponsoring[],
  depuis: "Depuis juin 2026",
} as const;

/** Un visuel d'emplacement : l'image, sa légende, ce qu'en dit un lecteur d'écran. */
export interface VisuelSponsoring {
  src: string;
  largeur: number;
  hauteur: number;
  titre: string;
  legende: string;
  alt: string;
}

/** Un emplacement proposé, avec ses visuels. */
export interface EmplacementSponsoring {
  numero: string;
  nom: string;
  phrase: string;
  visuels: VisuelSponsoring[];
}

const V = "/sfl/sponsoring";

export const EMPLACEMENTS_SPONSORING = {
  /** Sous les visuels de la version générale. */
  exemple: "Exemple réalisé pour FIVE Drink.",
  /** {marque} : le nom du partenaire, ou « votre marque ». */
  liste: [
    {
      numero: "01",
      nom: "Les maillots",
      phrase: "La SFL joue en deux ensembles, le blanc et le noir. Nous cherchons un partenaire pour les deux : votre logo sur les deux maillots, porté chaque dimanche. Sur le maillot uniquement, pas sur les manches.",
      visuels: [
        {
          src: `${V}/five-drink-poitrine.webp`,
          largeur: 800,
          hauteur: 1360,
          titre: "Logo blanc",
          legende: "Au centre, sous le badge SFL et BOLA.",
          alt: "Un joueur de la SFL en maillot noir, le logo du partenaire en blanc sur la poitrine.",
        },
        {
          src: `${V}/five-drink-poitrine-lisere.webp`,
          largeur: 1600,
          hauteur: 905,
          titre: "Logo aux couleurs de la marque",
          legende: "La couleur du partenaire, lisible sur le maillot noir.",
          alt: "Des joueurs de la SFL en maillot noir, le logo du partenaire en couleur sur la poitrine.",
        },
      ],
    },
    {
      numero: "02",
      nom: "Nos visuels",
      phrase: "Chaque journée est photographiée et filmée. Votre logo est dans nos photos, nos vidéos et les signatures des recrues.",
      visuels: [],
    },
    {
      numero: "03",
      nom: "Un post par mois",
      phrase: "Chaque mois, une publication dédiée sur nos réseaux : «\u00a0SFL joue avec {marque}\u00a0».",
      visuels: [],
    },
  ] satisfies EmplacementSponsoring[],
} as const;

export const PACK_SPONSORING = {
  titre: "2\u00a0500\u00a0€",
  ligne: "Par partenaire, versés à l’association Five League.",
  /** Ce que le partenaire a, une ligne par point ({marque} : son nom). */
  inclus: [
    "Votre logo sur les maillots blanc et noir",
    "Dans nos photos et nos vidéos",
    "Un post par mois : «\u00a0SFL joue avec {marque}\u00a0»",
  ],
} as const;

export const FIN_SPONSORING = {
  titre: "On en parle\u00a0?",
  ligne: "Venez nous voir un dimanche au terrain.",
  imprimer: "Enregistrer en PDF",
} as const;

/**
 * Les vraies photos des joueurs (21/12, Sabri : « les photos réelles qu'on a
 * faites des gars », plus les photos génériques). Tirées des photos des
 * journées (public/photos-journees, J7 et J9) et des photos de signature
 * (public/signatures), réduites dans public/sfl/sponsoring/vraie-*.webp.
 */
export const PHOTOS_SPONSORING = {
  couverture: { src: `${V}/vraie-couronne.webp`, largeur: 1350, hauteur: 763, alt: "Un joueur de la SFL couronné au bord du terrain, journée 7." },
  ligue: [
    { src: `${V}/vraie-gardien.webp`, largeur: 763, hauteur: 1350, alt: "Le gardien de la SFL, le pouce levé." },
    { src: `${V}/vraie-duo.webp`, largeur: 763, hauteur: 1350, alt: "Deux joueurs de la SFL en survêtement, journée 9." },
    { src: `${V}/vraie-boucles.webp`, largeur: 763, hauteur: 1350, alt: "Un joueur de la SFL en survêtement noir, journée 7." },
  ],
  /**
   * Nos visuels (21/12, Sabri) : une seule photo de signature (Dahmani 96),
   * le n° 10 et Jouneid gardés, d'autres vraies photos des journées 7 et 9,
   * recadrées en carré sur les joueurs (public/photos-journees).
   */
  visuels: [
    { src: `${V}/vraie-numero10.webp`, largeur: 1350, hauteur: 763, position: "center", alt: "Le numéro 10 de la SFL, de dos, et Jouneid." },
    { src: `${V}/vraie-carre-action.webp`, largeur: 900, hauteur: 900, position: "center", alt: "Un duel pendant un match de la SFL, journée 9." },
    { src: `${V}/vraie-carre-duo-j9.webp`, largeur: 900, hauteur: 900, position: "center", alt: "Deux joueurs de la SFL en survêtement blanc et noir, journée 9." },
    { src: `${V}/vraie-carre-dix.webp`, largeur: 900, hauteur: 900, position: "center", alt: "Le numéro 10 de la SFL et un coéquipier, journée 7." },
    { src: `${V}/vraie-carre-portrait-j9.webp`, largeur: 900, hauteur: 900, position: "center", alt: "Un joueur de la SFL en survêtement blanc, journée 9." },
    { src: `${V}/vraie-sig-dahmani.webp`, largeur: 1080, hauteur: 1350, position: "center 40%", alt: "Dahmani présente son maillot n° 96 devant le mur de presse." },
  ],
} as const;

/**
 * Les habits de la SFL (21/12, Sabri : « mets déjà les maillots blancs et les
 * maillots noirs », « sponsoring pour l'ensemble blanc et l'ensemble noir »,
 * et sur le survêtement « une petite bulle […] bientôt »). Les photos des
 * ensembles sont celles des fiches Bola Plus (public/bola-plus-fiches) ; le
 * survêtement est une vraie photo de la journée 9. Ne jamais reprendre la
 * photo du trio Yamin, Jouneid, Zakary (bolaplus2-maillot-1-trio) : refusée
 * par Sabri le 21/12, corps mal faits.
 */
export const HABITS_SPONSORING = {
  ensembles: [
    { src: "/bola-plus-fiches/kit-blanc-1200.webp", largeur: 896, hauteur: 1120, titre: "L’ensemble blanc", legende: "Maillot, short et chaussettes.", alt: "L'ensemble blanc de la SFL : maillot, short et chaussettes." },
    { src: "/bola-plus-fiches/kit-noir-1200.webp", largeur: 896, hauteur: 1120, titre: "L’ensemble noir", legende: "Maillot, short et chaussettes.", alt: "L'ensemble noir de la SFL : maillot, short et chaussettes." },
  ],
  porte: "Votre logo, porté",
  portePhrase: "Au centre du maillot, sous les badges SFL et BOLA.",
  survetement: {
    photo: { src: `${V}/vraie-duo.webp`, largeur: 763, hauteur: 1350, alt: "Deux joueurs de la SFL en survêtement, journée 9." },
    bulle: "Bientôt",
    titre: "Le survêtement",
    legende: "Le prochain habit de la SFL. Son sponsoring ouvre bientôt.",
  },
} as const;
