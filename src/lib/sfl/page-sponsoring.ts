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
// Les chiffres (CHIFFRES_SPONSORING) ont été lus dans la base le 17/12/2026 :
// à relire avant d'envoyer la page à un nouveau partenaire.
//
// Le ton : vouvoiement (on écrit à une marque), phrases courtes, aucun prix
// (« on construit le pack ensemble », comme dans le PDF).
//
// Pur : ni React, ni horloge, ni base.

import type { Metadata } from "next";

/** Un partenaire à qui l'on envoie la page. */
export interface PartenaireSponsoring {
  /** Son nom, tel qu'il s'écrit. */
  nom: string;
  /** La phrase qui suit son nom en couverture. */
  accroche: string;
}

/** Les liens personnalisés : getbola.app/sfl/sponsoring?pour=<cle>. */
export const PARTENAIRES: Record<string, PartenaireSponsoring> = {
  "five-drink": { nom: "FIVE Drink", accroche: "la boisson de la Sunday Five League." },
};

/** Le partenaire d'une adresse, ou null (la version générale). */
export function partenaireDe(pour: string | string[] | undefined | null): PartenaireSponsoring | null {
  const cle = (Array.isArray(pour) ? pour[0] : pour)?.trim().toLowerCase();
  if (!cle) return null;
  return Object.prototype.hasOwnProperty.call(PARTENAIRES, cle) ? PARTENAIRES[cle] : null;
}

export const META_SPONSORING = {
  titre: "SFL · Devenir partenaire",
  description: "La Sunday Five League, foot à cinq chaque dimanche à Lille. Maillots, bâches, app : les emplacements partenaires.",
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

export const COUVERTURE_SPONSORING = {
  etiquette: "Proposition de partenariat",
  /** La version générale. */
  titre: ["Votre marque.", "Chaque dimanche."],
  ligne: "Maillots, bâches au bord du terrain, app et réseaux : voici où votre marque vit dans la ligue, chaque semaine.",
  /** La version d'un partenaire : la ligne sous son nom. */
  lignePartenaire: (nom: string) =>
    `Maillots, manches, dos et bâches au bord du terrain : voici à quoi ressemblerait ${nom} sur nos joueurs et sur notre terrain, chaque dimanche.`,
  defiler: "Découvrir",
} as const;

/** Un chiffre de la ligue : la valeur, puis ce qu'elle compte. */
export interface ChiffreSponsoring {
  valeur: string;
  libelle: string;
}

export const LIGUE_SPONSORING = {
  etiquette: "La ligue",
  titre: ["Cinq contre cinq.", "Chaque dimanche."],
  phrases: [
    "La Sunday Five League (SFL) est une ligue de foot à cinq, à Lille. Deux maillots, noir et blanc, un classement, des divisions, et son application.",
    "Chaque journée est filmée et photographiée, puis publiée dans l’app et sur nos réseaux. Le partenaire est dans chaque image.",
  ],
  /** Lus dans la base le 17/12/2026. */
  chiffres: [
    { valeur: "67", libelle: "joueurs sur le terrain" },
    { valeur: "11", libelle: "dimanches joués" },
    { valeur: "539", libelle: "buts marqués" },
    { valeur: "118", libelle: "comptes dans l’app" },
  ] satisfies ChiffreSponsoring[],
  dateChiffres: "Chiffres au 17\u00a0décembre 2026, première saison.",
} as const;

export const SAISON_SPONSORING = {
  etiquette: "La saison",
  titre: "32 dimanches par an.",
  lignes: [
    { valeur: "16", libelle: "journées par saison, sur 4\u00a0mois" },
    { valeur: "2", libelle: "saisons par an, avec trophées et cérémonies" },
    { valeur: "2", libelle: "maillots : les Noirs et les Blancs" },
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
  etiquette: "Les emplacements",
  titre: "Où votre marque se voit.",
  /** Sous les visuels de la version générale. */
  exemple: "Exemple : simulations réalisées pour FIVE Drink sur des photos de la SFL (journée 7).",
  /** Sous les visuels de la version d'un partenaire. */
  simulation: "Simulations réalisées sur des photos de la SFL (journée 7).",
  liste: [
    {
      numero: "01",
      nom: "Poitrine",
      phrase: "Le sponsor principal du maillot, noir et blanc. Le logo le plus vu.",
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
      nom: "Manche",
      phrase: "Un patch sur le haut du bras, sur chaque maillot. En complément ou seul.",
      visuels: [
        {
          src: `${V}/five-drink-manche.webp`,
          largeur: 1600,
          hauteur: 905,
          titre: "Manche",
          legende: "Un patch sur le haut du bras.",
          alt: "Le logo du partenaire en patch sur la manche d'un maillot de la SFL.",
        },
      ],
    },
    {
      numero: "03",
      nom: "Dos",
      phrase: "Sous le numéro, sur chaque joueur. Vu à chaque photo de dos et à chaque célébration.",
      visuels: [
        {
          src: `${V}/five-drink-dos.webp`,
          largeur: 1600,
          hauteur: 905,
          titre: "Dos, sous le numéro",
          legende: "Et les bâches derrière l’action.",
          alt: "Un joueur de dos, le logo du partenaire sous son numéro, des bâches au bord du terrain.",
        },
      ],
    },
    {
      numero: "04",
      nom: "Bâches",
      phrase: "Au bord du terrain, chaque dimanche, dans toutes les photos et les vidéos.",
      visuels: [
        {
          src: `${V}/five-drink-baches-terrain.webp`,
          largeur: 1600,
          hauteur: 905,
          titre: "Bâches modulaires",
          legende: "Posées et retirées chaque dimanche.",
          alt: "Le terrain de la SFL bordé de bâches au logo du partenaire.",
        },
        {
          src: `${V}/five-drink-baches-grillage.webp`,
          largeur: 1600,
          hauteur: 905,
          titre: "Bâche en continu",
          legende: "Tout le long du grillage.",
          alt: "Une bâche continue au logo du partenaire le long du grillage du terrain.",
        },
      ],
    },
    {
      numero: "05",
      nom: "App et réseaux",
      phrase: "Le partenaire dans les publications de chaque journée : photos, vidéos, résultats, dans l’app et sur nos réseaux.",
      visuels: [],
    },
  ] satisfies EmplacementSponsoring[],
} as const;

export const PACK_SPONSORING = {
  etiquette: "Le pack",
  titre: "On le construit ensemble.",
  phrase: "Les emplacements se combinent. Le pack et le tarif se décident avec vous, pour une saison ou pour l’année.",
} as const;

export const FIN_SPONSORING = {
  sigle: "Sunday Five League",
  titre: ["On en parle", "autour d’un dimanche", "au terrain\u00a0?"],
  imprimer: "Enregistrer en PDF",
  bas: "Sunday Five League · Lille",
} as const;
