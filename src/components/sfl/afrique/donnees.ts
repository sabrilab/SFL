// FICHIER GÉNÉRÉ par tools/afrique-donnees.ts : ne pas modifier à la main.
// Les données des nations du Pack Afrique, sans leurs dessins (registre-dessins.ts,
// chargé à la demande par dessins.ts). Changer le fichier de la nation, puis :
//   npx tsx tools/afrique-donnees.ts

import type { CodeNation } from "@/lib/sfl/pack-afrique";
import type { SkinDonnees, TotemDonnees } from "./types";

export const SKINS_DONNEES: Record<CodeNation, SkinDonnees> = {
  "ke": {
    "nation": "ke",
    "nom": "Lamu",
    "quoi": "Le chambranle sculpté des portes de Lamu, le kikoi tissé de la côte et la spirale du kiondo.",
    "sources": [
      {
        "titre": "UNESCO, Vieille ville de Lamu (patrimoine mondial, 2001)",
        "url": "https://whc.unesco.org/en/list/1055"
      },
      {
        "titre": "A. Komba, les styles de portes de la côte swahilie, Sanaa Journal (Dar es Salaam)",
        "url": "https://sanaajournal.ac.tz/index.php/sanaa/article/download/33/10/"
      },
      {
        "titre": "To Engrave Beauty (Kutia Nakshi) : une porte sculptée de Lamu, CSMC, université de Hambourg",
        "url": "https://www.csmc.uni-hamburg.de/publications/aom/030-en.html"
      },
      {
        "titre": "Paukwa, le kikoi de la côte kényane",
        "url": "https://www.paukwa.or.ke/?p=17954"
      },
      {
        "titre": "Musées nationaux du Kenya, panier tressé (kiondo), via Google Arts & Culture",
        "url": "https://artsandculture.google.com/asset/basket/oQHLkcKcbPVl4g?hl=en"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "lamu",
      "encre": "240,232,218",
      "sombre": true,
      "papier": "linear-gradient(112deg, rgba(255,236,200,0) 30%, rgba(255,236,200,0.05) 42%, rgba(255,236,200,0) 54%), radial-gradient(95% 60% at 50% 28%, rgba(120,80,48,0.28) 0%, rgba(120,80,48,0) 70%), linear-gradient(170deg, #2d2018 0%, #1e150f 52%, #130d09 100%)",
      "motif": {
        "clair": "rgba(216,200,164,0.05)",
        "fonce": "rgba(0,0,0,0.28)"
      },
      "fond": "#1a120d",
      "lueur": "rgba(240,224,196,0.08)",
      "rayures": 0.04,
      "micro": 0.05,
      "reflet": 0.12,
      "coins": 0.6,
      "etiquette": {
        "fond": "#120c08",
        "bord": "rgba(240,232,218,0.45)",
        "texte": "rgba(240,232,218,0.92)"
      },
      "symbole": "/bola/symbole-blanc.svg",
      "rebord": {
        "lumiere": "rgba(255,232,196,0.3)",
        "ombre": "rgba(0,0,0,0.75)"
      },
      "puce": "linear-gradient(135deg, #e6d7b8, #8f7650 45%, #d2bf98 70%, #5d4a30)",
      "cadre": "linear-gradient(152deg, #3a2a1f 0%, #130d09 40%, #2a1d15 64%, #0c0806 100%)",
      "voile": "rgba(10,6,4,0.82)",
      "onglet": {
        "fond": "#efe7da",
        "encre": "#1a120c"
      },
      "vive": "#d4c6a6",
      "dos": {
        "micro": 0
      },
      "tranche": {
        "couleur": "#22170f",
        "metal": 0.08,
        "rugosite": 0.62
      },
      "holo": {
        "force": 0.22,
        "teinte": [
          1,
          0.9,
          0.76
        ]
      }
    }
  },
  "ug": {
    "nation": "ug",
    "nom": "Écorce",
    "quoi": "Le tissu d'écorce des Baganda, battu au maillet et cousu de fibre claire, et la vannerie spiralée de l'Ouganda.",
    "sources": [
      {
        "titre": "UNESCO, La fabrication du tissu d'écorce en Ouganda (patrimoine immatériel, 2008)",
        "url": "https://ich.unesco.org/en/RL/barkcloth-making-in-uganda-00139"
      },
      {
        "titre": "Museum of Archaeology and Anthropology, Cambridge : étoffes d'écorce cousues et rapiécées de fibre de plantain",
        "url": "https://collections.maa.cam.ac.uk/objects/568015"
      },
      {
        "titre": "Smarthistory, le tissu d'écorce du Buganda",
        "url": "https://smarthistory.org/?p=76461"
      },
      {
        "titre": "Penn Museum, vannerie spiralée d'Ouganda (spires enroulées de raphia)",
        "url": "https://penn.museum/collections/object/237415"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "écorce",
      "encre": "244,232,208",
      "sombre": true,
      "papier": "radial-gradient(90% 55% at 50% 30%, rgba(214,140,84,0.28) 0%, rgba(214,140,84,0) 70%), linear-gradient(118deg, rgba(255,226,190,0) 34%, rgba(255,226,190,0.06) 46%, rgba(255,226,190,0) 58%), linear-gradient(172deg, #9b5532 0%, #83432a 50%, #62311c 100%)",
      "motif": {
        "clair": "rgba(196,128,70,0.16)",
        "fonce": "rgba(52,22,10,0.2)"
      },
      "fond": "#7c3f25",
      "lueur": "rgba(255,224,186,0.12)",
      "rayures": 0.04,
      "micro": 0.032,
      "reflet": 0.1,
      "coins": 0.6,
      "etiquette": {
        "fond": "#4a2413",
        "bord": "rgba(244,232,208,0.5)",
        "texte": "rgba(244,232,208,0.92)"
      },
      "symbole": "/bola/symbole-blanc.svg",
      "rebord": {
        "lumiere": "rgba(255,222,186,0.32)",
        "ombre": "rgba(30,10,4,0.6)"
      },
      "puce": "linear-gradient(135deg, #f1e3c8, #a8825f 45%, #e2cfaf 70%, #6e4a30)",
      "cadre": "linear-gradient(152deg, #a15c36 0%, #62311c 42%, #8a4a2c 66%, #4a2414 100%)",
      "voile": "rgba(40,16,8,0.8)",
      "onglet": {
        "fond": "#f3e8d4",
        "encre": "#3a1a0c"
      },
      "vive": "#efe2c8",
      "tranche": {
        "couleur": "#6e3a20",
        "metal": 0.02,
        "rugosite": 0.86
      },
      "holo": {
        "force": 0.14,
        "teinte": [
          1,
          0.86,
          0.7
        ]
      }
    }
  },
  "tz": {
    "nation": "tz",
    "nom": "Kanga",
    "quoi": "Le kanga de la côte swahilie, sa bordure et son cartouche, peint à la manière tingatinga, et les clous des portes de Zanzibar.",
    "sources": [
      {
        "titre": "Swahili Proverbs, université de l'Illinois : les kangas (pindo, mji, jina)",
        "url": "https://swahiliproverbs.afrst.illinois.edu/kangas.htm"
      },
      {
        "titre": "Google Arts & Culture, Kanga : une étoffe qui rassemble",
        "url": "https://artsandculture.google.com/story/UQXRRgiEQNcJLA"
      },
      {
        "titre": "UNESCO, Ville de pierre de Zanzibar (patrimoine mondial, 2000)",
        "url": "https://whc.unesco.org/en/list/173"
      },
      {
        "titre": "The Citizen (Tanzanie), les portes de Stone Town et leurs clous d'origine indienne",
        "url": "https://www.thecitizen.co.tz/tanzania/zanzibar/round-topped-zanzibari-doors-the-indian-legacy-carved-into-stone-town-s-heart-5034980"
      },
      {
        "titre": "Indigo Arts, Tinga Tinga Today : la peinture populaire tanzanienne",
        "url": "https://indigoarts.com/exhibitions/tinga-tinga-today-tanzanian-popular-art-transition?page=1"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "kanga",
      "encre": "244,236,214",
      "sombre": true,
      "papier": "radial-gradient(90% 55% at 50% 30%, rgba(80,150,110,0.22) 0%, rgba(80,150,110,0) 70%), linear-gradient(118deg, rgba(255,255,255,0) 34%, rgba(255,255,255,0.05) 44%, rgba(255,255,255,0) 54%), linear-gradient(170deg, #18442f 0%, #0f3123 52%, #092117 100%)",
      "motif": {
        "clair": "rgba(244,236,214,0.13)",
        "fonce": "rgba(0,0,0,0.35)"
      },
      "fond": "#0f3123",
      "lueur": "rgba(220,240,226,0.1)",
      "rayures": 0.04,
      "micro": 0.05,
      "reflet": 0.16,
      "coins": 0.6,
      "etiquette": {
        "fond": "#0a0e0b",
        "bord": "rgba(244,236,214,0.5)",
        "texte": "rgba(244,236,214,0.92)"
      },
      "symbole": "/bola/symbole-blanc.svg",
      "rebord": {
        "lumiere": "rgba(226,244,232,0.3)",
        "ombre": "rgba(0,0,0,0.7)"
      },
      "puce": "linear-gradient(135deg, #a9b2ad, #2a302c 45%, #8a938e 70%, #0d100e)",
      "cadre": "linear-gradient(152deg, #1e4d37 0%, #092117 42%, #143c2a 66%, #04120b 100%)",
      "voile": "rgba(4,14,9,0.82)",
      "onglet": {
        "fond": "#f4ecd6",
        "encre": "#0a0e0b"
      },
      "vive": "#8f5131",
      "dos": {
        "micro": 0.02
      },
      "tranche": {
        "couleur": "#141a16",
        "metal": 0.55,
        "rugosite": 0.38
      },
      "holo": {
        "force": 0.24,
        "teinte": [
          0.86,
          1,
          0.9
        ]
      }
    }
  },
  "ma": {
    "nation": "ma",
    "nom": "Zellige",
    "quoi": "Les tesselles d'émail taillées à la main dans les ateliers de Fès, le tadelakt poli à la chaux, la rosace d'un plafond de cèdre.",
    "sources": [
      {
        "titre": "UNESCO, Médina de Fès (patrimoine mondial, 1981)",
        "url": "https://whc.unesco.org/fr/list/170"
      },
      {
        "titre": "Zellij : tesselles taillées une à une, posées face contre terre puis prises au mortier",
        "url": "https://en.wikipedia.org/wiki/Zellij"
      },
      {
        "titre": "APMEP, Le Petit Vert n° 139 (2019) : l'étoile à huit branches et les pièces du zellige",
        "url": "https://bibnum.publimath.fr/ALO/ALO19020.pdf"
      },
      {
        "titre": "Futura Sciences : le tadelakt, enduit de chaux de Marrakech poli au galet et au savon noir",
        "url": "https://www.futura-sciences.com/maison/definitions/maison-tadelakt-8533/"
      },
      {
        "titre": "Médersa Bou Inania de Fès (1350-1355) : vestibule au plafond de cèdre sculpté",
        "url": "https://en.wikipedia.org/wiki/Bou_Inania_Madrasa_(Fez)"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "zellige",
      "encre": "24,26,25",
      "sombre": false,
      "papier": "radial-gradient(70% 38% at 22% 12%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0) 70%), radial-gradient(55% 30% at 78% 46%, rgba(214,204,186,0.45) 0%, rgba(214,204,186,0) 70%), radial-gradient(60% 34% at 30% 78%, rgba(255,252,246,0.55) 0%, rgba(255,252,246,0) 70%), radial-gradient(40% 22% at 84% 88%, rgba(206,196,178,0.4) 0%, rgba(206,196,178,0) 70%), linear-gradient(118deg, rgba(255,255,255,0) 34%, rgba(255,255,255,0.32) 46%, rgba(255,255,255,0) 58%), linear-gradient(165deg, #f3eee5 0%, #ebe4d7 44%, #e2d9c9 78%, #d8cebc 100%)",
      "motif": {
        "clair": "rgba(255,255,255,0.7)",
        "fonce": "rgba(70,62,48,0.2)"
      },
      "fond": "rgba(240,234,223,0.9)",
      "lueur": "rgba(255,255,255,0.9)",
      "rayures": 0.012,
      "micro": 0.04,
      "reflet": 0.42,
      "coins": 0.55,
      "etiquette": {
        "fond": "transparent",
        "bord": "rgba(24,26,25,0.5)",
        "texte": "rgba(24,26,25,0.78)"
      },
      "symbole": "/bola/symbole-noir.svg",
      "rebord": {
        "lumiere": "rgba(255,255,255,0.95)",
        "ombre": "rgba(60,52,40,0.24)"
      },
      "puce": "linear-gradient(135deg, #ffffff, #c9c3b6 45%, #f1ede5 70%, #a39d90)",
      "cadre": "linear-gradient(118deg, rgba(255,255,255,0) 36%, rgba(255,255,255,0.28) 46%, rgba(255,255,255,0) 56%), conic-gradient(from 45deg at 50% 50%, #2c5847 0 25%, #17191a 0 50%, #2c5847 0 75%, #17191a 0) 0 0 / 9px 9px, #cfc8b9",
      "voile": "rgba(18,20,19,0.55)",
      "onglet": {
        "fond": "#ece6da",
        "encre": "#17191a"
      },
      "vive": "#2c5847",
      "dos": {
        "micro": 0.018
      },
      "tranche": {
        "couleur": "#24493a",
        "metal": 0.12,
        "rugosite": 0.22
      },
      "holo": {
        "force": 0.5,
        "teinte": [
          0.9,
          1,
          0.94
        ]
      }
    }
  },
  "sn": {
    "nation": "sn",
    "nom": "Manjak",
    "quoi": "Le pagne tissé manjak, ses bandes cousues bord à bord et ses flottés, bordé comme un sous-verre de Dakar.",
    "sources": [
      {
        "titre": "The Met, Wrapper (Seru Njaago) : bandes étroites de coton, motifs géométriques en trame",
        "url": "https://www.metmuseum.org/art/collection/search/687565"
      },
      {
        "titre": "Au Sénégal, « Pagnes, panos » : l'histoire du tissage mandjak, exposition de Maï Diop (Ateliers Tësss)",
        "url": "https://au-senegal.com/pagnes-panos-les-etoffes-magnetiques-des-mandjak,1622.html"
      },
      {
        "titre": "Le Petit Journal Dakar : les tisserands manjak, familles venues de Guinée-Bissau",
        "url": "https://lepetitjournal.com/dakar/a-voir-a-faire/tisserand-dakar-met-en-valeur-lexcellence-de-lartisanat-africain-247991"
      },
      {
        "titre": "Au Sénégal : les peintures sous verre, art populaire, peintes à l'envers à partir du contour noir",
        "url": "https://au-senegal.com/les-peintures-sous-verre-art-populaire-du-senegal,066.html"
      },
      {
        "titre": "Vitromusée Romont : exposition du sous-verre sénégalais (dossier de presse, 2022)",
        "url": "https://vitromusee.ch/wp-content/uploads/2024/02/DossierDePresse_Expo_Senegal_20220222.pdf"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "manjak",
      "encre": "236,229,214",
      "sombre": true,
      "papier": "radial-gradient(90% 52% at 26% 14%, rgba(236,229,214,0.08) 0%, rgba(236,229,214,0) 70%), linear-gradient(118deg, rgba(255,255,255,0) 34%, rgba(255,255,255,0.05) 46%, rgba(255,255,255,0) 58%), repeating-linear-gradient(0deg, rgba(236,229,214,0.035) 0 1px, rgba(0,0,0,0) 1px 3px), linear-gradient(168deg, #1d1c1a 0%, #141412 55%, #0c0c0b 100%)",
      "motif": {
        "clair": "rgba(236,229,214,0.6)",
        "fonce": "rgba(0,0,0,0.5)"
      },
      "fond": "rgba(20,20,18,0.94)",
      "lueur": "rgba(236,229,214,0.14)",
      "rayures": 0.012,
      "micro": 0.045,
      "reflet": 0.1,
      "coins": 0.7,
      "etiquette": {
        "fond": "transparent",
        "bord": "rgba(236,229,214,0.55)",
        "texte": "rgba(236,229,214,0.88)"
      },
      "symbole": "/bola/symbole-blanc.svg",
      "rebord": {
        "lumiere": "rgba(236,229,214,0.3)",
        "ombre": "rgba(0,0,0,0.7)"
      },
      "puce": "linear-gradient(135deg, #f1efe9, #9e9c95 45%, #dcdad3 70%, #6f6d67)",
      "cadre": "repeating-linear-gradient(0deg, rgba(230,220,198,0.16) 0 2px, rgba(0,0,0,0) 2px 5px), repeating-linear-gradient(90deg, rgba(0,0,0,0) 0 22px, rgba(0,0,0,0.6) 22px 23px), linear-gradient(160deg, #1d1c1a 0%, #121211 70%)",
      "voile": "rgba(8,8,7,0.82)",
      "onglet": {
        "fond": "#e6dcc6",
        "encre": "#121211"
      },
      "vive": "#cfc4ad",
      "dos": {
        "micro": 0.02
      },
      "tranche": {
        "couleur": "#171614",
        "metal": 0.05,
        "rugosite": 0.82
      },
      "holo": {
        "force": 0.32,
        "teinte": [
          0.94,
          0.94,
          0.92
        ]
      }
    }
  },
  "ci": {
    "nation": "ci",
    "nom": "Korhogo",
    "quoi": "La toile de Korhogo, peinte à main levée d'une boue brune sur le coton écru, et les bandes tissées du pagne baoulé.",
    "sources": [
      {
        "titre": "Korhogo cloth : coton tissé en bandes, peint d'une boue fermentée qui fonce avec le temps ; né du fila",
        "url": "https://en.wikipedia.org/wiki/Korhogo_cloth"
      },
      {
        "titre": "The Textile Museum (GWU), manteau baoulé : ikat de chaîne à l'indigo, bandes étroites cousues",
        "url": "https://collectionstories.museum.gwu.edu/?p=354"
      },
      {
        "titre": "Whitworth University Art Collection : toile de Korhogo, traits tracés au couteau puis peints",
        "url": "https://publicforms.whitworth.edu/art/collection/collection/artwork/1627"
      },
      {
        "titre": "Brown University, Off the Roll : textile de Korhogo (Sénoufo)",
        "url": "https://engagingtheamericas.digitalscholarship.brown.edu/off-the-roll-highlights-of-a-global-textiles-project/korhogo-textile-senufo"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "korhogo",
      "encre": "40,29,21",
      "sombre": false,
      "papier": "radial-gradient(80% 46% at 30% 18%, rgba(255,252,244,0.7) 0%, rgba(255,252,244,0) 70%), radial-gradient(60% 40% at 80% 86%, rgba(176,150,112,0.22) 0%, rgba(176,150,112,0) 70%), repeating-linear-gradient(90deg, rgba(122,91,62,0.05) 0 1px, rgba(0,0,0,0) 1px 4px), repeating-linear-gradient(0deg, rgba(122,91,62,0.045) 0 1px, rgba(0,0,0,0) 1px 3px), linear-gradient(165deg, #f1e9d8 0%, #e7ddc8 50%, #d9ccb1 100%)",
      "motif": {
        "clair": "rgba(255,252,244,0.6)",
        "fonce": "rgba(90,67,48,0.28)"
      },
      "fond": "rgba(238,230,214,0.94)",
      "lueur": "rgba(255,252,244,0.85)",
      "rayures": 0.012,
      "micro": 0.035,
      "reflet": 0.22,
      "coins": 0.6,
      "etiquette": {
        "fond": "transparent",
        "bord": "rgba(40,29,21,0.5)",
        "texte": "rgba(40,29,21,0.8)"
      },
      "symbole": "/bola/symbole-noir.svg",
      "rebord": {
        "lumiere": "rgba(255,252,244,0.9)",
        "ombre": "rgba(70,52,36,0.26)"
      },
      "puce": "linear-gradient(135deg, #fbf8f1, #c3b8a3 45%, #ece5d6 70%, #9c907a)",
      "cadre": "repeating-linear-gradient(45deg, rgba(47,34,25,0.55) 0 1.5px, rgba(0,0,0,0) 1.5px 5px), linear-gradient(160deg, #ece3cf 0%, #d9ccb1 100%)",
      "voile": "rgba(30,22,16,0.55)",
      "onglet": {
        "fond": "#ebe2cf",
        "encre": "#2f2219"
      },
      "vive": "#7a5b3e",
      "dos": {
        "micro": 0.018
      },
      "tranche": {
        "couleur": "#cbbd9f",
        "metal": 0,
        "rugosite": 0.9
      },
      "holo": {
        "force": 0.18,
        "teinte": [
          1,
          0.96,
          0.9
        ]
      }
    }
  },
  "ng": {
    "nation": "ng",
    "nom": "Adire",
    "quoi": "L'adire eleko d'Abeokuta et d'Ibadan peint à l'amidon sur l'indigo, l'aso-oke tissé en bandes, les reliefs des façades de Zaria.",
    "sources": [
      {
        "titre": "Horniman Museum, Nigeria60 : les archives de l'adire (lafun, alun, Ibadan et Abeokuta)",
        "url": "https://www.horniman.ac.uk/story/nigeria60-adire-archives/"
      },
      {
        "titre": "Smarthistory, pagne Ibadandun, artiste yoruba non nommée (adire eleko peint à main levée)",
        "url": "https://smarthistory.org/ibadandun-womans-wrapper-unrecorded-yoruba-artist/"
      },
      {
        "titre": "Victoria and Albert Museum, adire eleko (pâte au pochoir, cercles peignés)",
        "url": "https://api.vam.ac.uk/v2/object/O147379"
      },
      {
        "titre": "The Guardian Nigeria, les couleurs de l'aso-oke (etu, sanyan, alaari)",
        "url": "https://guardian.ng/life/the-rich-colours-of-aso-oke/"
      },
      {
        "titre": "F. Schwerdtfeger, Hausa Urban Art and its Social Background (LIT Verlag), compte rendu, Africa 78.3",
        "url": "https://muse.jhu.edu/article/250411/pdf"
      },
      {
        "titre": "African History Extra, l'architecture urbaine hausa (zayyana, zankwaye)",
        "url": "https://www.africanhistoryextra.com/p/hausa-urban-architecture-construction"
      },
      {
        "titre": "The Bright Continent, la porte du palais de l'émir de Zaria (nœuds dagi)",
        "url": "https://access.thebrightcontinent.org/items/show/20"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "adire",
      "encre": "236,234,226",
      "sombre": true,
      "papier": "radial-gradient(70% 45% at 30% 22%, rgba(60,78,120,0.22) 0%, rgba(60,78,120,0) 70%), radial-gradient(80% 50% at 75% 82%, rgba(40,52,88,0.18) 0%, rgba(40,52,88,0) 70%), linear-gradient(168deg, #1b2236 0%, #121828 50%, #0a0d18 100%)",
      "motif": {
        "clair": "rgba(208,218,232,0.025)",
        "fonce": "rgba(0,0,0,0.3)"
      },
      "fond": "#111626",
      "lueur": "rgba(208,218,232,0.08)",
      "rayures": 0.04,
      "micro": 0.05,
      "dos": {
        "micro": 0.022
      },
      "reflet": 0.14,
      "coins": 0.6,
      "etiquette": {
        "fond": "#0b0f1b",
        "bord": "rgba(236,234,226,0.45)",
        "texte": "rgba(236,234,226,0.92)"
      },
      "symbole": "/bola/symbole-blanc.svg",
      "rebord": {
        "lumiere": "rgba(208,218,240,0.26)",
        "ombre": "rgba(0,0,0,0.75)"
      },
      "puce": "linear-gradient(135deg, #e6e8ec, #8d93a3 45%, #d3d6de 70%, #5b6172)",
      "cadre": "linear-gradient(152deg, #263049 0%, #0a0d18 42%, #1a2134 66%, #070911 100%)",
      "voile": "rgba(6,8,16,0.82)",
      "onglet": {
        "fond": "#ecebe4",
        "encre": "#0f1422"
      },
      "vive": "#c4ae84",
      "tranche": {
        "couleur": "#a8916a",
        "metal": 0.05,
        "rugosite": 0.72
      },
      "holo": {
        "force": 0.2,
        "teinte": [
          0.82,
          0.88,
          1
        ]
      }
    }
  },
  "eg": {
    "nation": "eg",
    "nom": "Telli",
    "quoi": "Le tulle bi telli d'Assiout, ses lamelles d'argent nouées sur le filet noir, au travers d'un moucharabieh du Caire.",
    "sources": [
      {
        "titre": "Egyptian Streets, le tulle bi telli d'Assiout (2022)",
        "url": "https://egyptianstreets.com/2022/03/01/the-assiut-heritage-tulle-bi-telli-embroidery/"
      },
      {
        "titre": "Textile Research Centre (Leyde), TRC Needles : tulle bi telli",
        "url": "https://trc-leiden.nl/trc-needles/regional-traditions/middle-east-and-north-africa/pre-modern-middle-east-and-north-africa/tulle-bi-telli"
      },
      {
        "titre": "UNESCO, le tissage à la main en Haute-Égypte (Sa'eed), patrimoine immatériel à sauvegarder d'urgence, 2020",
        "url": "https://ich.unesco.org/fr/RL/handmade-weaving-in-upper-egypt-sa-eed-01605"
      },
      {
        "titre": "Ahram Online, l'art du tissage ferka et kabaty (Naqada, Akhmim)",
        "url": "https://english.ahram.org.eg/NewsContent/32/98/397387/Folk/Folk-Arts/The-art-of-ferka-and-kabaty-weaving.aspx"
      },
      {
        "titre": "UNESCO, Le Caire historique (patrimoine mondial, 1979)",
        "url": "https://whc.unesco.org/fr/list/89"
      },
      {
        "titre": "The Met, les moucharabiehs de bois tourné du Caire",
        "url": "https://www.metmuseum.org/art/collection/search/456288"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "telli",
      "encre": "222,224,228",
      "sombre": true,
      "papier": "linear-gradient(118deg, rgba(255,255,255,0) 34%, rgba(255,255,255,0.045) 46%, rgba(255,255,255,0) 58%), radial-gradient(90% 55% at 50% 30%, rgba(70,72,80,0.25) 0%, rgba(70,72,80,0) 70%), linear-gradient(170deg, #18181b 0%, #0f0f11 52%, #08080a 100%)",
      "motif": {
        "clair": "rgba(200,204,212,0.07)",
        "fonce": "rgba(0,0,0,0.3)"
      },
      "fond": "#111113",
      "lueur": "rgba(222,224,228,0.1)",
      "rayures": 0.04,
      "micro": 0.05,
      "reflet": 0.2,
      "coins": 0.6,
      "etiquette": {
        "fond": "#0a0a0c",
        "bord": "rgba(222,224,228,0.5)",
        "texte": "rgba(222,224,228,0.94)"
      },
      "symbole": "/bola/symbole-blanc.svg",
      "rebord": {
        "lumiere": "rgba(230,232,238,0.32)",
        "ombre": "rgba(0,0,0,0.8)"
      },
      "puce": "linear-gradient(135deg, #f0f1f3, #9a9ea6 45%, #dfe1e5 70%, #6d7178)",
      "cadre": "linear-gradient(152deg, #2a2a2e 0%, #08080a 42%, #1c1c1f 66%, #040405 100%)",
      "voile": "rgba(6,6,8,0.82)",
      "onglet": {
        "fond": "#e6e7ea",
        "encre": "#0d0d10"
      },
      "vive": "#c9ccd2",
      "tranche": {
        "couleur": "#1a1a1d",
        "metal": 0.45,
        "rugosite": 0.4
      },
      "holo": {
        "force": 0.38,
        "teinte": [
          0.96,
          0.97,
          1
        ]
      },
      "dos": {
        "micro": 0.018
      }
    }
  },
  "dz": {
    "nation": "dz",
    "nom": "Aït Yenni",
    "quoi": "L'argent, l'émail et le corail des bijoux d'Aït Yenni, la chaux des maisons du M'zab et la frise des potières kabyles.",
    "sources": [
      {
        "titre": "Smarthistory, les fibules kabyles d'Aït Yenni (émail vert, jaune et bleu, corail rouge)",
        "url": "https://smarthistory.org/?p=80936"
      },
      {
        "titre": "Michael Backman Ltd, collier berbère d'argent émaillé serti de corail (Grande Kabylie)",
        "url": "https://www.michaelbackmanltd.com/object/berber-enamelled-silver-necklace-set-with-coral/"
      },
      {
        "titre": "UNESCO, Vallée du M'Zab (patrimoine mondial, 1982)",
        "url": "https://whc.unesco.org/fr/list/188"
      },
      {
        "titre": "The Met, plats de Grande Kabylie peints de triangles, noir et beige, touches de rouge",
        "url": "https://www.metmuseum.org/art/collection/search/635686"
      },
      {
        "titre": "The Met, plat de Grande Kabylie : les potières combinent à leur manière des motifs convenus",
        "url": "https://www.metmuseum.org/art/collection/search/635685"
      },
      {
        "titre": "R. Randall-MacIver, la poterie kabyle classée par son décor, Journal of the Anthropological Institute (1902) ; J. L. Myres, sur l'absence du cercle et de la spirale"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "aït yenni",
      "encre": "46,36,30",
      "sombre": false,
      "papier": "radial-gradient(70% 40% at 24% 18%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 70%), radial-gradient(60% 40% at 80% 70%, rgba(214,190,150,0.22) 0%, rgba(214,190,150,0) 70%), linear-gradient(166deg, #f4efe5 0%, #ece4d5 55%, #e2d7c3 100%)",
      "motif": {
        "clair": "rgba(255,255,255,0.28)",
        "fonce": "rgba(170,140,100,0.05)"
      },
      "fond": "#f3eee4",
      "lueur": "rgba(255,255,255,0.9)",
      "rayures": 0.05,
      "micro": 0.04,
      "dos": {
        "micro": 0
      },
      "reflet": 0.3,
      "coins": 0.55,
      "etiquette": {
        "fond": "transparent",
        "bord": "rgba(46,36,30,0.5)",
        "texte": "rgba(46,36,30,0.8)"
      },
      "symbole": "/bola/symbole-noir.svg",
      "rebord": {
        "lumiere": "rgba(255,255,255,0.9)",
        "ombre": "rgba(70,52,38,0.16)"
      },
      "puce": "linear-gradient(135deg, #f6f6f5, #a9acaf 45%, #e2e3e4 70%, #80838a)",
      "cadre": "linear-gradient(152deg, #f4efe5 0%, #e2d7c3 50%, #d3c4a8 100%)",
      "voile": "rgba(46,36,30,0.55)",
      "onglet": {
        "fond": "#2e241e",
        "encre": "#f4efe5"
      },
      "vive": "#245a45",
      "tranche": {
        "couleur": "#e4dac7",
        "metal": 0.08,
        "rugosite": 0.7
      },
      "holo": {
        "force": 0.28,
        "teinte": [
          1,
          0.97,
          0.9
        ]
      }
    }
  },
  "cm": {
    "nation": "cm",
    "nom": "Teleuk",
    "quoi": "L'argile modelée des cases obus musgum, et le velours noir brodé du toghu des Grassfields.",
    "sources": [
      {
        "titre": "S. Nelson, From Cameroon to Paris : Mousgoum Architecture in and out of Africa (University of Chicago Press, 2007)"
      },
      {
        "titre": "Compte rendu du livre de S. Nelson (LMU München) : le teleuk, son histoire, son renouveau depuis les années 1990",
        "url": "https://epub.ub.uni-muenchen.de/15921/1/from_cameroon_to_paris.pdf"
      },
      {
        "titre": "Earth Architecture : les reliefs en V, échafaudage pour remonter l'enduit",
        "url": "https://eartharchitecture.org/?cat=143"
      },
      {
        "titre": "The Met : vêtement de prestige brodé, Grassfields (Big Babanki), XXe siècle",
        "url": "https://metmuseum.org/art/collection/search/85593"
      },
      {
        "titre": "Journal du Cameroun : la protection du toghu (atoghu) comme savoir-faire",
        "url": "https://en.journalducameroun.com/?p=330889"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "teleuk",
      "encre": "44,30,20",
      "sombre": false,
      "papier": "radial-gradient(80% 46% at 32% 16%, rgba(250,240,222,0.65) 0%, rgba(250,240,222,0) 70%), radial-gradient(70% 40% at 76% 92%, rgba(150,112,72,0.22) 0%, rgba(150,112,72,0) 70%), linear-gradient(165deg, #dfccad 0%, #d4bc98 50%, #c6a983 100%)",
      "motif": {
        "clair": "rgba(255,247,232,0.6)",
        "fonce": "rgba(78,52,30,0.3)"
      },
      "fond": "rgba(226,212,186,0.94)",
      "lueur": "rgba(250,242,226,0.85)",
      "rayures": 0.012,
      "micro": 0.03,
      "reflet": 0.2,
      "coins": 0.6,
      "etiquette": {
        "fond": "rgba(22,17,14,0.88)",
        "bord": "rgba(239,229,207,0.5)",
        "texte": "#efe5cf"
      },
      "symbole": "/bola/symbole-noir.svg",
      "rebord": {
        "lumiere": "rgba(255,247,232,0.85)",
        "ombre": "rgba(78,52,30,0.3)"
      },
      "puce": "linear-gradient(135deg, #f7efe0, #c9b18e 45%, #ecdfc8 70%, #a68b66)",
      "cadre": "repeating-linear-gradient(90deg, rgba(239,229,207,0.55) 0 2px, rgba(0,0,0,0) 2px 5px), linear-gradient(160deg, #2a221d 0%, #16110e 55%, #0c0907 100%)",
      "voile": "rgba(22,17,14,0.6)",
      "onglet": {
        "fond": "#efe5cf",
        "encre": "#16110e"
      },
      "vive": "#9a7148",
      "dos": {
        "micro": 0.016
      },
      "tranche": {
        "couleur": "#c4a77f",
        "metal": 0,
        "rugosite": 0.95
      },
      "holo": {
        "force": 0.16,
        "teinte": [
          1,
          0.95,
          0.88
        ]
      }
    }
  },
  "ml": {
    "nation": "ml",
    "nom": "Bogolan",
    "quoi": "Le coton peint à la boue des Bamana, la laine tissée des Peuls et la terre des murs de Djenné.",
    "sources": [
      {
        "titre": "Smarthistory : le bògòlanfini, coton tissé en bandes, bain de n'gallama, boue fermentée",
        "url": "https://smarthistory.org/?p=72599"
      },
      {
        "titre": "Bowers Museum : mud cloth (bogolanfini), Bamana, Mali",
        "url": "https://collections.bowers.org/objects/144805/mud-cloth-bogolanfini"
      },
      {
        "titre": "UNESCO, patrimoine mondial : villes anciennes de Djenné (1988)",
        "url": "https://whc.unesco.org/en/list/116"
      },
      {
        "titre": "CyArk : Djenné, le crépissage annuel au banco et les toron",
        "url": "https://tapestry.cyark.org/content/djenne/about"
      },
      {
        "titre": "British Museum : couverture kaasa des Peuls, bandes cousues, lisière tressée (sembiyaji)",
        "url": "https://www.britishmuseum.org/collection/object/E_Af1990-12-1"
      },
      {
        "titre": "Cleveland Museum of Art : couverture (kaasa), six bandes cousues",
        "url": "https://www.clevelandart.org/art/2024.72"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "bogolan",
      "encre": "236,226,204",
      "sombre": true,
      "papier": "radial-gradient(80% 44% at 30% 16%, rgba(120,88,58,0.38) 0%, rgba(120,88,58,0) 70%), repeating-linear-gradient(90deg, rgba(234,223,198,0.022) 0 1px, rgba(0,0,0,0) 1px 4px), repeating-linear-gradient(0deg, rgba(0,0,0,0.08) 0 1px, rgba(0,0,0,0) 1px 3px), linear-gradient(165deg, #33271c 0%, #271e16 52%, #1b140f 100%)",
      "motif": {
        "clair": "rgba(234,223,198,0.3)",
        "fonce": "rgba(234,223,198,0.16)"
      },
      "fond": "rgba(38,29,21,0.94)",
      "lueur": "rgba(234,223,198,0.35)",
      "rayures": 0.04,
      "micro": 0.05,
      "reflet": 0.2,
      "coins": 0.6,
      "etiquette": {
        "fond": "rgba(234,223,198,0.08)",
        "bord": "rgba(234,223,198,0.55)",
        "texte": "#eadfc6"
      },
      "symbole": "/bola/symbole-blanc.svg",
      "rebord": {
        "lumiere": "rgba(234,223,198,0.3)",
        "ombre": "rgba(0,0,0,0.55)"
      },
      "puce": "linear-gradient(135deg, #f2ebdc, #b9a684 45%, #e4d8bf 70%, #8f7a58)",
      "cadre": "repeating-linear-gradient(90deg, rgba(234,223,198,0.6) 0 2px, rgba(0,0,0,0) 2px 7px), linear-gradient(160deg, #33271c 0%, #1b140f 100%)",
      "voile": "rgba(20,15,11,0.62)",
      "onglet": {
        "fond": "#eadfc6",
        "encre": "#231a13"
      },
      "vive": "#b88d4c",
      "dos": {
        "micro": 0.03
      },
      "tranche": {
        "couleur": "#8f6740",
        "metal": 0,
        "rugosite": 0.95
      },
      "holo": {
        "force": 0.14,
        "teinte": [
          1,
          0.93,
          0.84
        ]
      }
    }
  },
  "za": {
    "nation": "za",
    "nom": "Ndebele",
    "quoi": "Les murs peints par les femmes ndebele, la vannerie zouloue en palmier ilala et le brun du shweshwe.",
    "sources": [
      {
        "titre": "Ndebele house painting : tradition des femmes, tracé noir d'abord, palette de terres, de suie et de chaux avant les années 1940",
        "url": "https://en.wikipedia.org/wiki/Ndebele_house_painting"
      },
      {
        "titre": "Botero Medina, la fonction symbolique de la peinture ndebele, Cuadernos de Arte e Iconografía (Grenade)",
        "url": "https://revistaseug.ugr.es/index.php/caug/article/download/5426/5086/11912"
      },
      {
        "titre": "The Met : panier à couvercle en palmier ilala, Beauty Ngxongo, Hlabisa (vers 1990)",
        "url": "https://www.metmuseum.org/art/collection/search/318684"
      },
      {
        "titre": "Constitutional Court Art Collection : paniers de Hlabisa",
        "url": "https://ccac.concourttrust.org.za/artworks/hlabisa-basket"
      },
      {
        "titre": "Brand South Africa : le shweshwe, coton imprimé par enlevage, le bleu puis le brun et le rouge",
        "url": "https://www.brandsouthafrica.com/stay-updated/quick-facts/2013/shweshwe-the-denim-of-south-africa/"
      }
    ],
    "dessine": true,
    "matiere": {
      "titre": "ndebele",
      "encre": "23,21,19",
      "sombre": false,
      "papier": "radial-gradient(80% 46% at 30% 16%, rgba(255,253,247,0.8) 0%, rgba(255,253,247,0) 70%), radial-gradient(70% 40% at 78% 92%, rgba(170,150,120,0.16) 0%, rgba(170,150,120,0) 70%), repeating-linear-gradient(100deg, rgba(140,120,96,0.025) 0 2px, rgba(0,0,0,0) 2px 9px), linear-gradient(165deg, #f6f2ea 0%, #eee9de 52%, #e3ddcf 100%)",
      "motif": {
        "clair": "rgba(255,253,247,0.6)",
        "fonce": "rgba(23,21,19,0.3)"
      },
      "fond": "rgba(244,240,232,0.95)",
      "lueur": "rgba(255,253,247,0.9)",
      "rayures": 0.012,
      "micro": 0.03,
      "reflet": 0.24,
      "coins": 0.6,
      "etiquette": {
        "fond": "#171513",
        "bord": "#171513",
        "texte": "#f2eee4"
      },
      "symbole": "/bola/symbole-noir.svg",
      "rebord": {
        "lumiere": "rgba(255,253,247,0.9)",
        "ombre": "rgba(60,50,40,0.24)"
      },
      "puce": "linear-gradient(135deg, #fbfaf6, #c9c2b3 45%, #efebe2 70%, #a39b8a)",
      "cadre": "repeating-linear-gradient(90deg, #171513 0 7px, #f2eee4 7px 9px, #c39143 9px 16px, #f2eee4 16px 18px, #171513 18px 25px, #f2eee4 25px 27px, #6a7a5c 27px 34px, #f2eee4 34px 36px)",
      "voile": "rgba(23,21,19,0.58)",
      "onglet": {
        "fond": "#f2eee4",
        "encre": "#171513"
      },
      "vive": "#c39143",
      "dos": {
        "micro": 0.016
      },
      "tranche": {
        "couleur": "#1d1a17",
        "metal": 0.05,
        "rugosite": 0.85
      },
      "holo": {
        "force": 0.2,
        "teinte": [
          1,
          0.97,
          0.92
        ]
      }
    }
  }
};

export const TOTEMS_DONNEES: Record<CodeNation, TotemDonnees> = {
  "ke": {
    "nation": "ke",
    "dessine": true,
    "boite": {
      "w": 1000,
      "h": 640
    },
    "pose": {
      "dos": {
        "x": 40,
        "y": 566,
        "echelle": 0.94,
        "devant": true,
        "lune": {
          "cx": 512,
          "cy": 464,
          "d": 240
        },
        "rosace": false
      },
      "face": {
        "portrait": {
          "x": 99,
          "y": 826,
          "echelle": 0.2
        }
      }
    }
  },
  "ug": {
    "nation": "ug",
    "dessine": true,
    "boite": {
      "w": 800,
      "h": 970
    },
    "pose": {
      "dos": {
        "x": -110,
        "y": -4,
        "echelle": 1.2,
        "devant": true,
        "lune": {
          "cx": 786,
          "cy": 300,
          "d": 150
        }
      },
      "face": {
        "portrait": {
          "x": 126,
          "y": 740,
          "echelle": 0.3
        }
      }
    }
  },
  "tz": {
    "nation": "tz",
    "dessine": true,
    "boite": {
      "w": 1000,
      "h": 1000
    },
    "pose": {
      "dos": {
        "x": -84,
        "y": 262,
        "echelle": 0.9,
        "devant": true,
        "lune": {
          "cx": 716,
          "cy": 318,
          "d": 176
        }
      },
      "face": {
        "portrait": {
          "x": 132,
          "y": 760,
          "echelle": 0.3
        }
      }
    }
  },
  "ma": {
    "nation": "ma",
    "dessine": true,
    "boite": {
      "w": 760,
      "h": 470
    },
    "pose": {
      "dos": {
        "x": 101,
        "y": 637,
        "echelle": 1.08,
        "devant": true,
        "lune": {
          "cx": 512,
          "cy": 326,
          "d": 200
        }
      },
      "face": {
        "portrait": {
          "x": 70,
          "y": 780,
          "echelle": 0.3,
          "miroir": true
        }
      }
    }
  },
  "sn": {
    "nation": "sn",
    "dessine": true,
    "boite": {
      "w": 1000,
      "h": 1000
    },
    "pose": {
      "dos": {
        "x": 0,
        "y": 40,
        "echelle": 1.12,
        "devant": true,
        "lune": {
          "cx": 734,
          "cy": 330,
          "d": 150
        }
      },
      "face": {
        "portrait": {
          "x": 96,
          "y": 738,
          "echelle": 0.24
        }
      }
    }
  },
  "ci": {
    "nation": "ci",
    "dessine": true,
    "boite": {
      "w": 776,
      "h": 512
    },
    "pose": {
      "dos": {
        "x": 143.40000000000003,
        "y": 635.4000000000001,
        "echelle": 0.95,
        "devant": true,
        "lune": {
          "cx": 512,
          "cy": 392,
          "d": 240
        }
      },
      "face": {
        "portrait": {
          "x": 124,
          "y": 783.6,
          "echelle": 0.3,
          "miroir": true
        }
      }
    }
  },
  "ng": {
    "nation": "ng",
    "dessine": true,
    "boite": {
      "w": 1032,
      "h": 950
    },
    "pose": {
      "dos": {
        "x": 39.85999999999996,
        "y": 178,
        "echelle": 0.915,
        "devant": true,
        "lune": {
          "cx": 215,
          "cy": 212,
          "d": 120
        }
      },
      "face": {
        "portrait": {
          "x": 116,
          "y": 746,
          "echelle": 0.25
        }
      }
    }
  },
  "eg": {
    "nation": "eg",
    "dessine": true,
    "boite": {
      "w": 520,
      "h": 760
    },
    "pose": {
      "dos": {
        "x": 36,
        "y": 230,
        "echelle": 1.2,
        "devant": true,
        "lune": {
          "cx": 748,
          "cy": 292,
          "d": 120
        }
      },
      "face": {
        "portrait": {
          "x": 104,
          "y": 723,
          "echelle": 0.3
        }
      }
    }
  },
  "dz": {
    "nation": "dz",
    "dessine": true,
    "boite": {
      "w": 880,
      "h": 880
    },
    "pose": {
      "dos": {
        "x": 72,
        "y": 226,
        "echelle": 1,
        "devant": true,
        "lune": {
          "cx": 512,
          "cy": 366,
          "d": 110
        },
        "rosace": false
      },
      "face": {
        "portrait": {
          "x": 124,
          "y": 826,
          "echelle": 0.148
        }
      }
    }
  },
  "cm": {
    "nation": "cm",
    "dessine": true,
    "boite": {
      "w": 700,
      "h": 760
    },
    "pose": {
      "dos": {
        "x": -10,
        "y": 290,
        "echelle": 1.1,
        "devant": true,
        "lune": {
          "cx": 768,
          "cy": 292,
          "d": 162
        }
      },
      "face": {
        "portrait": {
          "x": 84,
          "y": 748,
          "echelle": 0.215
        }
      }
    }
  },
  "ml": {
    "nation": "ml",
    "dessine": true,
    "boite": {
      "w": 1000,
      "h": 400
    },
    "pose": {
      "dos": {
        "x": 27,
        "y": 626,
        "echelle": 0.97,
        "rotation": 12,
        "devant": true,
        "lune": {
          "cx": 742,
          "cy": 332,
          "d": 190
        }
      },
      "face": {
        "portrait": {
          "x": 122,
          "y": 868,
          "echelle": 0.25
        }
      }
    }
  },
  "za": {
    "nation": "za",
    "dessine": true,
    "boite": {
      "w": 420,
      "h": 410
    },
    "pose": {
      "dos": {
        "x": 186,
        "y": 511,
        "echelle": 1.55,
        "devant": true,
        "lune": {
          "cx": 512,
          "cy": 318,
          "d": 140
        }
      },
      "face": {
        "portrait": {
          "x": 116,
          "y": 794,
          "echelle": 0.44
        }
      }
    }
  }
};
