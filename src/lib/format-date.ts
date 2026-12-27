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

/**
 * Le jour qu'il est à Paris, « 2026-12-27 ». Assemblé morceau par morceau :
 * l'ordre dans lequel une langue écrit sa date change d'un navigateur à
 * l'autre. L'app lisait l'« en-CA » tel quel, et certains Chrome 110 l'écrivent
 * « 12/27/2026 » : l'admin plantait sur ce Mac-là (27/12/2026).
 */
export function jourIsoDeParis(instant: Date | number): string {
  const parts = formatDeDate("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instant);
  const lire = (type: string, taille: number) => (parts.find((p) => p.type === type)?.value ?? "").padStart(taille, "0");
  return `${lire("year", 4)}-${lire("month", 2)}-${lire("day", 2)}`;
}
