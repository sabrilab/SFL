// Où getbola.app/bola27 (app/bola27/page.tsx) a le droit de renvoyer le pass de Bola 27 : le jeu en ligne, ses
// aperçus Vercel (équipe downing) et un essai sur la machine. Toute autre adresse est refusée : le pass n'y part pas.
// Pur : ni React, ni navigateur.

const PERMISES = [
  /^https:\/\/bola27\.vercel\.app$/,
  /^https:\/\/bola27-[a-z0-9-]+-downing\.vercel\.app$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];

/** L'adresse de retour si elle mène au jeu, sinon null. */
export function retourBola27(brut: string | null | undefined): URL | null {
  if (!brut) return null;
  try {
    const u = new URL(brut);
    return PERMISES.some((p) => p.test(u.origin)) ? u : null;
  } catch {
    return null;
  }
}

/** Le jeu en ligne, quand aucune adresse de retour n'est donnée. */
export const BOLA27 = "https://bola27.vercel.app/";
