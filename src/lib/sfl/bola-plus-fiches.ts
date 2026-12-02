// Les fiches de Bola Plus (Sabri, 16/11/2026, 19:33) : « quand on clique sur
// la section en question, on [a] tout le détail de ce que ça inclut ». Une
// carte du carrousel (maillots, matchs filmés, cadeaux, cérémonies, « Ramène 5
// abonnés ») s'ouvre sur sa fiche.
//
// Depuis 20:54 (sa capture de Bola Studio : « c'est comme ça que je voulais
// le design des carrousels sous-jacents »), une fiche a la forme du panneau
// Bola Studio (studio-bola.tsx) : une feuille du bas, son titre, une phrase,
// puis un rail de vignettes en 4:5 (l'image, son nom et un détail sur le tiers
// bas ; dessous, une ligne et parfois une mention). Toucher une vignette
// l'ouvre en grand, dans la même feuille.
//
// D'où viennent les images (public/bola-plus-fiches/, deux largeurs) :
//   - les maillots : photos produit générées (Higgsfield, 16/11 20:55, à la
//     demande de Sabri : « de belles images e-commerce Pinterest style »)
//     d'après les rendus 3D du vrai patron (bola-site, /sponsoring) ; depuis
//     le 23/11, aussi portés par nos joueurs (GPT Image 2.6, joueurs qui ont
//     accepté que leur carte sorte de l'app) ;
//   - les matchs filmés : le kit Twitch, YouTube et Instagram de la SFL
//     (sfl-content, reseaux/kit-chrome, décision D5 : le direct sur Twitch et
//     YouTube en même temps) ;
//   - les pépites et les trophées : générés (Higgsfield, 16/11), sans joueur ;
//   - Bola 27 : l'image du jeu (générée, Higgsfield, 17/11) et deux captures
//     du prototype ;
//   - Bola Plus : quatre images d'Ilyes (Seedream 5.0, son accord du 15/11).
// Rien de payant, rien d'envoyé : de la lecture.

/** Une vignette d'une fiche. */
export interface CarteFiche {
  /** Son nom dans public/bola-plus-fiches/ (sans image : une étape de « Ramène 5 »). */
  image?: string;
  alt: string;
  /** Largeur × hauteur de l'original. */
  largeur: number;
  hauteur: number;
  /** Une image plus large que 4:5 (bandeau, 16:9) : montrée entière sur le noir, jamais recadrée. */
  entiere?: boolean;
  /** Sur la vignette : le nom, et un détail en Anton (« 3 g · 2 g · 1 g »). */
  nom: string;
  detail?: string;
  /** Sous la vignette : une ligne, et une mention courte (« YouTube »). */
  texte: string;
  mention?: string;
  /** « Ramène 5 » : combien des cinq ronds sont pleins. */
  pleins?: number;
}

export interface Fiche {
  id: string;
  titre: string;
  phrase: string;
  cartes: readonly CarteFiche[];
}

const CARRE = { largeur: 896, hauteur: 1120 };
const kit = (image: string, alt: string, nom: string, texte: string): CarteFiche => ({ image, alt, nom, texte, ...CARRE });
const ilyes = (image: string, alt: string, nom: string, texte: string): CarteFiche => ({ image, alt, nom, texte, largeur: 1320, hauteur: 1650 });
const trophee = (image: string, alt: string, nom: string, texte: string): CarteFiche => ({ image, alt, nom, texte, mention: "Trophée", ...CARRE });
const etape = (n: number, nom: string, texte: string, pleins: number): CarteFiche => ({ alt: "", nom, detail: String(n).padStart(2, "0"), texte, pleins, largeur: 4, hauteur: 5 });

export const FICHES: Record<string, Fiche> = {
  // Bola Plus (Sabri, 23/11 : « il n'y a pas de badge à cliquer […] Le délire de ton équipe, le trash talk,
  // on ne sait pas c'est quoi. Il faut montrer des choses ») : ses quatre fonctions, en images d'Ilyes
  // (Seedream 5.0, Higgsfield, 16/11 ; son accord du 15/11), recadrées en 4:5.
  "bola-plus": {
    id: "bola-plus",
    titre: "Bola Plus",
    phrase: "Ton équipe, ta voix, ton style.",
    cartes: [
      ilyes("bp-equipe", "Image générée : Ilyes, bras croisés, devant les quatre joueurs de son équipe", "Ton équipe", "Tu montes ton équipe et tu la convoques."),
      ilyes("bp-trash-talk", "Image générée : Ilyes rit et pointe l'adversaire du doigt", "Trash talk", "Tu provoques l'adversaire avant le match."),
      ilyes("bp-skins", "Image générée : Ilyes sort de sa carte de joueur, ballon au pied", "Skins et aspects", "Ta carte change de peau."),
      ilyes("bp-quetes", "Image générée : Ilyes assis sur le ballon, ses matchs de la saison dans le ciel", "Quêtes et missions", "Des missions, et ta saison qui avance."),
    ],
  },
  // Bola 27 (23/11 : « la première image, le jeu, elle est bien », le reste « trop AI slop ») : l'image du
  // jeu gardée, nos joueurs (GPT Image 2.6, 23/11, d'après leurs photos ; tous ont accepté que leur carte
  // sorte de l'app), puis de vraies captures du prototype (dépôt SFL, /jouer, 18/11).
  "bola-27": {
    id: "bola-27",
    titre: "Bola 27",
    phrase: "Le jeu, avant tout le monde.",
    cartes: [
      kit("b27-terrain", "Image générée : un match à cinq contre cinq dans l'arène de Bola 27, maillots noirs contre maillots blancs", "Le jeu", "Le five de la SFL, en jeu vidéo."),
      { image: "b27-ilyes", alt: "Image générée : Ilyes en maillot noir SFL, dans la salle de five", largeur: 1792, hauteur: 2240, nom: "À ton image", texte: "Ton joueur, avec ta tête." },
      { image: "b27-face-a-face", alt: "Image générée : Ilyes en noir face à Abdel en blanc, le ballon entre eux", largeur: 1792, hauteur: 2240, nom: "Noirs contre Blancs", texte: "Tes coéquipiers et tes adversaires du dimanche." },
      { image: "b27-but-souley", alt: "Image générée : Souley célèbre un but devant le filet, ses coéquipiers arrivent", largeur: 1792, hauteur: 2240, nom: "Le but", texte: "Le dimanche, rejoué." },
      { image: "b27-selection", alt: "Image générée : cinq joueurs de la SFL alignés en maillot noir", largeur: 1792, hauteur: 2240, nom: "Ton cinq", texte: "Tes cinq, prêts à jouer." },
      { image: "b27-match", alt: "Capture du jeu : Noirs contre Blancs dans l'arène, vue de haut", largeur: 2560, hauteur: 1440, entiere: true, nom: "En vrai", texte: "Le prototype, Noirs contre Blancs.", mention: "Capture" },
      { image: "b27-fin", alt: "Capture du jeu : la fiche de fin, 2 à 2, possession, frappes, balles reprises, arrêts", largeur: 780, hauteur: 1688, nom: "La fiche de fin", texte: "Le score et les stats du match.", mention: "Capture" },
    ],
  },
  maillots: {
    id: "maillots",
    titre: "Tes maillots",
    phrase: "Deux jeux complets, à ton nom.",
    cartes: [
      { image: "kit-trio", alt: "Image générée : Yamin, Jouneid et Zakary, bras croisés, deux en noir et un en blanc, sur le terrain le soir", largeur: 1792, hauteur: 2240, nom: "Portés", texte: "Le noir et le blanc, sur le terrain." },
      kit("kit-noir", "Image générée : le jeu noir plié, maillot, short et chaussettes", "Le noir", "Maillot, short et chaussettes."),
      kit("kit-blanc", "Image générée : le jeu blanc plié, maillot, short et chaussettes", "Le blanc", "Le même jeu, en blanc."),
      { image: "kit-vestiaire", alt: "Image générée : Ilyes de dos au vestiaire, ILYES et le 10 sur son maillot noir", largeur: 1792, hauteur: 2240, nom: "À ton nom", texte: "Ton nom et ton numéro au dos." },
      { image: "kit-gros-plan", alt: "Image générée : la poitrine du maillot blanc, SFL et BOLA brodés", largeur: 1792, hauteur: 2240, nom: "Les écussons", texte: "SFL sur le cœur, BOLA en face." },
      kit("kit-duo", "Image générée : les maillots noir et blanc sur deux cintres", "Noirs contre Blancs", "Un jeu par équipe, chaque dimanche."),
      kit("kit-chaussettes", "Image générée : chaussettes rayées noires et blanches, short noir numéroté, crampons", "Jusqu'aux chaussettes", "Chaussettes rayées, short numéroté."),
    ],
  },
  "matchs-filmes": {
    id: "matchs-filmes",
    titre: "Tes matchs filmés",
    phrase: "Twitch, YouTube, TikTok, Instagram.",
    cartes: [
      { image: "direct-live", alt: "Le direct de la SFL, le dimanche", largeur: 1200, hauteur: 480, entiere: true, nom: "En direct", texte: "En même temps sur les deux, chaque dimanche.", mention: "Twitch · YouTube" },
      { image: "resume", alt: "Le résumé d'une journée sur YouTube : Noirs 5, Blancs 4", largeur: 1280, hauteur: 720, entiere: true, nom: "Les résumés", texte: "Le résumé de la journée et les meilleurs moments.", mention: "YouTube" },
      { image: "story", alt: "Une story Instagram de la SFL : « Dimanche. »", largeur: 1080, hauteur: 1920, nom: "Tout mélangé", texte: "Le direct, les buts, les résumés.", mention: "TikTok · Instagram" },
    ],
  },
  cadeaux: {
    id: "cadeaux",
    titre: "Des cadeaux",
    phrase: "De l'or, du vrai, pour le podium.",
    cartes: [
      { image: "pepites", alt: "Image générée : trois pépites d'or de tailles différentes, chacune dans son écrin noir", ...CARRE, nom: "Le podium", detail: "3 g · 2 g · 1 g", texte: "Une pépite d'or pour les trois premiers de la Pépite d'Or.", mention: "1er · 2e · 3e" },
      { image: "pepite-ecrin", alt: "Image générée : une pépite d'or dans son écrin noir", ...CARRE, nom: "Dans son écrin", texte: "Remise à la cérémonie de fin de saison." },
    ],
  },
  ceremonies: {
    id: "ceremonies",
    // Bola, 02/12 : les cadeaux et les cérémonies en une fiche (les pépites d'abord, puis les trophées).
    titre: "Cadeaux et cérémonies",
    phrase: "De l'or et cinq trophées, à chaque fin de saison.",
    cartes: [
      { image: "pepites", alt: "Image générée : trois pépites d'or de tailles différentes, chacune dans son écrin noir", ...CARRE, nom: "Le podium", detail: "3 g · 2 g · 1 g", texte: "Une pépite d'or pour les trois premiers de la Pépite d'Or.", mention: "1er · 2e · 3e" },
      { image: "trophees", alt: "Image générée : cinq trophées sur un podium de marbre, dans le stade de piliers", largeur: 1024, hauteur: 688, entiere: true, nom: "Les trophées", texte: "Les cinq remis sur scène, en fin de saison." },
      trophee("trophee-pepite", "Image générée : le trophée de la Pépite d'Or, une pépite d'or sur un socle de marbre noir", "La Pépite d'Or", "Le premier du classement."),
      trophee("trophee-buteur", "Image générée : le trophée du meilleur buteur, un crampon chromé qui frappe le ballon", "Meilleur buteur", "Le plus de buts de la saison."),
      trophee("trophee-passeur", "Image générée : le trophée du meilleur passeur, un arc chromé qui suit le ballon", "Meilleur passeur", "Le plus de passes décisives."),
      trophee("trophee-defenseur", "Image générée : le trophée du meilleur défenseur, un mur de marbre blanc", "Meilleur défenseur", "Le Mur de la saison."),
      trophee("trophee-mvp", "Image générée : le trophée du MVP, un ballon de verre noir sur une colonne de marbre", "MVP", "Le plus de fois meilleur joueur du match."),
    ],
  },
  parrainage: {
    id: "parrainage",
    titre: "Ramène 5 abonnés",
    phrase: "5 abonnés = ton abonnement offert.",
    cartes: [
      etape(1, "Partage ton lien", "Ma carte, puis Inviter : ton lien, à qui tu veux.", 0),
      etape(2, "Ils s'inscrivent", "Avec ton lien, ils arrivent chez toi.", 2),
      etape(3, "Ils s'abonnent", "Chaque abonné compte. Il en faut cinq.", 4),
      etape(4, "Le tien est offert", "Tant qu'ils restent abonnés, ton abonnement ne te coûte rien.", 5),
    ],
  },
};

/** Le chemin d'une image de fiche, à 600 ou 1200 px de large. */
export const fichierFiche = (image: string, l: 600 | 1200) => `/bola-plus-fiches/${image}-${l}.webp`;
/** Le srcset d'une image de fiche (la grande ne dépasse pas l'original). */
export const sourcesFiche = (c: CarteFiche) => (c.image ? `${fichierFiche(c.image, 600)} 600w, ${fichierFiche(c.image, 1200)} ${Math.min(1200, c.largeur)}w` : "");
