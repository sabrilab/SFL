// Les formateurs de dates, construits une seule fois.
//
// `new Intl.DateTimeFormat(…)` coûte cher (quelques dizaines de microsecondes,
// bien plus avec un fuseau), et l'app en construisait un à chaque appel : le
// jour de Paris d'une ligne, l'heure d'un match, le décalage d'un instant…
// Sur Ma carte et les Actus, ces fonctions tournent des dizaines de milliers
// de fois à l'ouverture : plus d'une seconde et demie d'écran figé sur un
// téléphone (mesure du 07/12). Ici, un formateur par couple (langue, options),
// gardé pour toute la session. Le résultat est le même au caractère près.

const formateurs = new Map<string, Intl.DateTimeFormat>();

/** Le formateur de ce couple (langue, options) : le même objet à chaque appel. */
export function formatDeDate(langue?: string | string[], options?: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const cle = `${langue === undefined ? "" : String(langue)}|${options ? JSON.stringify(options) : ""}`;
  let f = formateurs.get(cle);
  if (!f) {
    f = new Intl.DateTimeFormat(langue, options);
    formateurs.set(cle, f);
  }
  return f;
}
