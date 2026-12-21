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
}

/** Les liens personnalisés : getbola.app/sfl/sponsoring?pour=<cle>. */
export const PARTENAIRES: Record<string, PartenaireSponsoring> = {
  "five-drink": { nom: "FIVE Drink" },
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
  titre: ["Cinq contre cinq.", "Chaque dimanche."],
  phrases: [
    "La Sunday Five League (SFL) est une ligue de foot à cinq à Roubaix, portée par l’association Five League. Deux maillots, noir et blanc, un classement, des divisions et son application.",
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

export const SAISON_SPONSORING = {
  titre: "32 dimanches par an.",
  lignes: [
    { valeur: "16", libelle: "journées par saison" },
    { valeur: "2", libelle: "saisons par an" },
    { valeur: "2", libelle: "maillots" },
  ] satisfies ChiffreSponsoring[],
  phrase: "Chaque dimanche, le logo du partenaire est porté sur le terrain, photographié et partagé.",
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
      phrase: "La SFL joue en deux ensembles, le blanc et le noir. Nous cherchons un partenaire pour les deux : votre logo sur le maillot blanc et sur le maillot noir, porté chaque dimanche. Sur le maillot uniquement, pas sur les manches.",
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
      phrase: "Chaque journée est photographiée et filmée : votre logo est dans les photos, les vidéos et les publications de la ligue, jusqu’aux photos de signature des recrues.",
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
  sous: "par partenaire",
  ligne: "Les maillots blanc et noir, nos visuels et un post par mois. Versés à l’association Five League.",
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
  visuels: [
    { src: `${V}/vraie-match.webp`, largeur: 1350, hauteur: 763, alt: "Un match de la SFL, journée 9." },
    { src: `${V}/vraie-echauffement.webp`, largeur: 1350, hauteur: 763, alt: "L'échauffement avant un match de la SFL." },
    { src: `${V}/vraie-numero10.webp`, largeur: 1350, hauteur: 763, alt: "Le numéro 10 de la SFL, de dos." },
  ],
  signatures: [
    { src: `${V}/vraie-sig-anis.webp`, largeur: 1080, hauteur: 1350, alt: "Une recrue présente son maillot devant le mur de presse." },
    { src: `${V}/vraie-sig-kratos.webp`, largeur: 1080, hauteur: 1350, alt: "Une recrue présente son maillot noir devant le mur de presse." },
    { src: `${V}/vraie-sig-dahmani.webp`, largeur: 1080, hauteur: 1350, alt: "Une recrue présente son maillot blanc devant le mur de presse." },
  ],
} as const;

/**
 * Les habits de la SFL (21/12, Sabri : « mets déjà les maillots blancs et les
 * maillots noirs », « sponsoring pour l'ensemble blanc et l'ensemble noir »,
 * et sur le survêtement « une petite bulle […] bientôt »). Les photos des
 * ensembles sont celles des fiches Bola Plus (public/bola-plus-fiches) ; le
 * trio vient des visuels Bola Plus du 28/11 ; le survêtement est une vraie
 * photo de la journée 9.
 */
export const HABITS_SPONSORING = {
  ensembles: [
    { src: "/bola-plus-fiches/kit-blanc-1200.webp", largeur: 896, hauteur: 1120, titre: "L’ensemble blanc", legende: "Maillot, short et chaussettes.", alt: "L'ensemble blanc de la SFL : maillot, short et chaussettes." },
    { src: "/bola-plus-fiches/kit-noir-1200.webp", largeur: 896, hauteur: 1120, titre: "L’ensemble noir", legende: "Maillot, short et chaussettes.", alt: "L'ensemble noir de la SFL : maillot, short et chaussettes." },
  ],
  /** Les gars en maillot, dont le blanc (21/12, Sabri : « une photo qu'on a faite des gars avec le maillot […] blanc »). */
  trio: { src: `${V}/vraie-trio-blanc.webp`, largeur: 1200, hauteur: 1500, titre: "Noirs et Blancs", legende: "Yamin, Jouneid et Zakary.", alt: "Trois joueurs de la SFL, deux en maillot noir, un en maillot blanc, bras croisés sur le terrain." },
  porte: "Votre logo, porté",
  survetement: {
    photo: { src: `${V}/vraie-duo.webp`, largeur: 763, hauteur: 1350, alt: "Deux joueurs de la SFL en survêtement, journée 9." },
    bulle: "Bientôt",
    titre: "Le survêtement",
    legende: "Son sponsoring ouvre bientôt.",
  },
} as const;
