// Les photos de signature (Bola, 10/12 et 17/12) : chaque nouveau joueur
// pose devant le mur de presse SFL / BOLA, entre Ilyes et Sabri, et tient son
// maillot de dos (NOM + NUMÉRO). Dans les Actus, elles passent en story
// « Signatures » (actus/signatures.tsx), la plus récente d'abord.
//
// Ajouter une signature : poser la photo dans public/signatures/ (1080 px de
// large) et ajouter une ligne EN TÊTE de la liste. `joueur` = le nom du compte
// dans l'app (comme dans photos-journees.ts) ; sans lui, la story n'offre pas
// « Voir sa carte ».

export type Signature = {
  /** Identifiant stable (sert aussi à retenir ce qui a été vu). */
  id: string;
  /** Le nom floqué sur le maillot, tel qu'il est écrit. */
  flocage: string;
  numero: number;
  src: string;
  /** Le compte du joueur dans l'app, quand on le connaît. */
  joueur?: string;
};

export const SIGNATURES: Signature[] = [
  { id: "kratos-6", flocage: "KRATOS", numero: 6, src: "/signatures/kratos.jpg", joueur: "Zakaria" },
  { id: "dahmani-96", flocage: "DAHMANI", numero: 96, src: "/signatures/dahmani.jpg", joueur: "Naim" },
  { id: "ayman-11", flocage: "AYMAN", numero: 11, src: "/signatures/ayman.jpg", joueur: "Ayman" },
  { id: "abdi-21", flocage: "ABDI", numero: 21, src: "/signatures/abdi.jpg", joueur: "Yamin" },
  { id: "lewandowski-9", flocage: "LEWANDOWSKI", numero: 9, src: "/signatures/lewandowski.jpg", joueur: "Adrien" },
  { id: "anis-10", flocage: "ANIS", numero: 10, src: "/signatures/anis.jpg", joueur: "Yanis" },
];
