// Les écussons des clubs de la page Bola Club (Bola, 30/11/2026 : « des logos
// qui soient le plus proches de ce qu'il y a en réalité… comme si on avait un
// groupe de logos moyens qu'on peut trouver dans ces divisions », R1 à
// National). Des clubs inventés, dessinés comme on en voit sur les mains
// courantes : l'anneau avec le nom du club et l'année de fondation autour
// d'un écu, l'écu à bandes avec le sigle en monogramme, le blason découpé,
// le rond plein avec un emblème de ville (tour, ancre, étoile, épis, vague).
// Tout est en SVG, sans image : nets à toutes les tailles.

import { useId } from "react";

type Style = "anneau" | "ecu" | "rond" | "decoupe" | "pointe";
type Embleme = "tour" | "ancre" | "etoile" | "epis" | "vague" | "ballon" | "chevron" | "couronne" | "aucun";

export interface ClubFictif {
  nom: string;
  /** Les lettres du monogramme (2 à 3). */
  sigle: string;
  /** Le nom écrit sur l'anneau ou le bandeau. */
  bandeau: string;
  fondation: number;
  style: Style;
  embleme: Embleme;
  /** Couleur principale, seconde, et trait (or, argent ou noir). */
  c1: string;
  c2: string;
  trait: string;
  /** Le motif de l'écu. */
  motif: "rayures" | "bandes" | "uni" | "parti" | "ecartele" | "barre" | "cerceaux";
}

export const CLUBS: Record<string, ClubFictif> = {
  FCD: { nom: "FC Démo", sigle: "FCD", bandeau: "FOOTBALL CLUB DÉMO", fondation: 1921, style: "anneau", embleme: "tour", c1: "#0f5132", c2: "#f4f3ef", trait: "#c9a24a", motif: "rayures" },
  OT: { nom: "Olympique Témoin", sigle: "OT", bandeau: "OLYMPIQUE TÉMOIN", fondation: 1946, style: "ecu", embleme: "ancre", c1: "#1d5fa8", c2: "#f4f3ef", trait: "#0d1b2e", motif: "bandes" },
  AE: { nom: "AS Exemple", sigle: "ASE", bandeau: "ASSOCIATION SPORTIVE", fondation: 1932, style: "rond", embleme: "etoile", c1: "#b3202a", c2: "#111214", trait: "#f4f3ef", motif: "parti" },
  UM: { nom: "US Modèle", sigle: "USM", bandeau: "UNION SPORTIVE MODÈLE", fondation: 1909, style: "decoupe", embleme: "epis", c1: "#f2c230", c2: "#1a2c5b", trait: "#1a2c5b", motif: "ecartele" },
  EF: { nom: "Étoile Factice", sigle: "EF", bandeau: "ÉTOILE FACTICE", fondation: 1958, style: "anneau", embleme: "etoile", c1: "#6d1a36", c2: "#f4f3ef", trait: "#d8d2c4", motif: "uni" },
  RE: { nom: "Racing Exemple", sigle: "RE", bandeau: "RACING CLUB", fondation: 1925, style: "pointe", embleme: "vague", c1: "#0b2545", c2: "#8ecae6", trait: "#f4f3ef", motif: "cerceaux" },
  UMQ: { nom: "Union Maquette", sigle: "UMQ", bandeau: "UNION MAQUETTE", fondation: 1971, style: "ecu", embleme: "chevron", c1: "#e86a1d", c2: "#151515", trait: "#151515", motif: "barre" },
  SC: { nom: "SC Gabarit", sigle: "SCG", bandeau: "SPORTING CLUB GABARIT", fondation: 1937, style: "rond", embleme: "couronne", c1: "#4a2a7a", c2: "#f4f3ef", trait: "#c9a24a", motif: "rayures" },
};

/** Le club d'après son nom (les adversaires de la Map). */
export function clubParNom(nom: string): ClubFictif {
  return Object.values(CLUBS).find((c) => c.nom === nom) ?? CLUBS.OT;
}

/** Une couleur claire ? (pour écrire dessus en foncé). */
function clair(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

/* Les formes, dessinées dans un carré de 100 × 112. */
const ECU = "M50 4 L92 12 L92 52 C92 80 72 98 50 108 C28 98 8 80 8 52 L8 12 Z";
const POINTE = "M10 6 H90 V58 C90 84 70 100 50 108 C30 100 10 84 10 58 Z";
const DECOUPE = "M8 8 H92 V60 C92 86 72 104 50 108 C28 104 8 86 8 60 Z";

function Motif({ m, c1, c2, clip }: { m: ClubFictif["motif"]; c1: string; c2: string; clip: string }) {
  return (
    <g clipPath={`url(#${clip})`}>
      <rect x="0" y="0" width="100" height="112" fill={c1} />
      {m === "rayures" && [18, 38, 58, 78].map((x) => <rect key={x} x={x} y="0" width="10" height="112" fill={c2} />)}
      {m === "bandes" && [22, 50, 78].map((x) => <rect key={x} x={x - 7} y="0" width="14" height="112" fill={c2} />)}
      {m === "parti" && <rect x="50" y="0" width="50" height="112" fill={c2} />}
      {m === "ecartele" && (
        <>
          <rect x="50" y="0" width="50" height="56" fill={c2} />
          <rect x="0" y="56" width="50" height="56" fill={c2} />
        </>
      )}
      {m === "barre" && <path d="M-10 92 L92 -10 L112 10 L10 112 Z" fill={c2} />}
      {m === "cerceaux" && [30, 54, 78].map((y) => <rect key={y} x="0" y={y} width="100" height="12" fill={c2} />)}
    </g>
  );
}

function Emblem({ e, couleur, x = 50, y = 56, s = 1 }: { e: Embleme; couleur: string; x?: number; y?: number; s?: number }) {
  const t = `translate(${x} ${y}) scale(${s})`;
  switch (e) {
    case "tour":
      return (
        <g transform={t} fill={couleur}>
          <path d="M-14 16 V-6 H-10 V-12 H-5 V-6 H-2 V-12 H2 V-6 H5 V-12 H10 V-6 H14 V16 Z" />
          <path d="M-4 16 V6 A4 4 0 0 1 4 6 V16 Z" fill="rgba(0,0,0,0.45)" />
        </g>
      );
    case "ancre":
      return (
        <g transform={t} fill="none" stroke={couleur} strokeWidth="3.4" strokeLinecap="round">
          <circle cx="0" cy="-13" r="3.5" />
          <path d="M0 -9 V15 M-8 -3 H8 M-13 6 C-11 13 -6 16 0 16 C6 16 11 13 13 6" />
          <path d="M-15 8 L-13 4 L-10 8 M10 8 L13 4 L15 8" strokeWidth="2.6" />
        </g>
      );
    case "etoile":
      return <path transform={t} fill={couleur} d="M0 -15 L4.4 -4.6 L15.6 -4.6 L6.6 2 L10 13 L0 6.4 L-10 13 L-6.6 2 L-15.6 -4.6 L-4.4 -4.6 Z" />;
    case "epis":
      return (
        <g transform={t} fill={couleur}>
          {[-6, 0, 6].map((dx, i) => (
            <g key={i} transform={`translate(${dx} 0) rotate(${dx * 3})`}>
              <rect x="-0.8" y="-2" width="1.6" height="18" />
              {[-12, -7, -2, 3].map((yy) => (
                <g key={yy}>
                  <ellipse cx="-2.6" cy={yy} rx="2.2" ry="3.6" transform={`rotate(-25 -2.6 ${yy})`} />
                  <ellipse cx="2.6" cy={yy} rx="2.2" ry="3.6" transform={`rotate(25 2.6 ${yy})`} />
                </g>
              ))}
            </g>
          ))}
        </g>
      );
    case "vague":
      return (
        <g transform={t} fill="none" stroke={couleur} strokeWidth="3.2" strokeLinecap="round">
          <path d="M-16 -4 C-11 -10 -5 -10 0 -4 C5 2 11 2 16 -4" />
          <path d="M-16 6 C-11 0 -5 0 0 6 C5 12 11 12 16 6" />
        </g>
      );
    case "ballon":
      return (
        <g transform={t}>
          <circle r="13" fill={couleur} />
          <path d="M0 -6 L5.7 -1.9 L3.5 4.9 H-3.5 L-5.7 -1.9 Z" fill="#111" />
        </g>
      );
    case "chevron":
      return <path transform={t} fill={couleur} d="M-17 10 L0 -10 L17 10 L11 10 L0 -3 L-11 10 Z" />;
    case "couronne":
      return <path transform={t} fill={couleur} d="M-15 10 L-15 -6 L-7.5 2 L0 -10 L7.5 2 L15 -6 L15 10 Z" />;
    default:
      return null;
  }
}

/** L'écusson d'un club fictif, `taille` en px de large. */
export function EcussonClub({ club, taille = 64, className }: { club: ClubFictif; taille?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const clip = `clip-${id}`;
  const arc = `arc-${id}`;
  const arcBas = `arcb-${id}`;
  const lettres = club.sigle.length > 2 ? 15 : 19;
  const commun = { width: taille, height: taille * 1.12, viewBox: "0 0 100 112", role: "img", "aria-label": club.nom, className } as const;

  if (club.style === "anneau" || club.style === "rond") {
    // L'anneau : le nom du club autour, l'année en bas, un écu ou un rond plein au centre.
    const anneau = club.style === "anneau";
    return (
      <svg {...commun}>
        <defs>
          <clipPath id={clip}>{anneau ? <path d="M50 30 L72 34 L72 58 C72 72 62 81 50 86 C38 81 28 72 28 58 L28 34 Z" /> : <circle cx="50" cy="56" r="27" />}</clipPath>
          <path id={arc} d="M14 56 A36 36 0 0 1 86 56" />
          <path id={arcBas} d="M10.5 56 A39.5 39.5 0 0 0 89.5 56" />
        </defs>
        <circle cx="50" cy="56" r="47" fill={club.trait} />
        <circle cx="50" cy="56" r="44.5" fill={club.c1} />
        <circle cx="50" cy="56" r="31.5" fill="none" stroke={club.trait} strokeWidth="1.6" />
        <text fill={club.c2} fontSize="8.6" fontWeight="800" letterSpacing="0.8" fontFamily="Archivo, Inter, Arial, sans-serif">
          <textPath href={`#${arc}`} startOffset="50%" textAnchor="middle" {...(club.bandeau.length > 14 ? { textLength: 100, lengthAdjust: "spacingAndGlyphs" } : {})}>
            {club.bandeau}
          </textPath>
        </text>
        <text fill={club.c2} fontSize="7" fontWeight="800" letterSpacing="1.6" fontFamily="Archivo, Inter, Arial, sans-serif">
          <textPath href={`#${arcBas}`} startOffset="50%" textAnchor="middle">
            {`· ${club.fondation} ·`}
          </textPath>
        </text>
        {anneau ? (
          <>
            <Motif m={club.motif} c1={club.c2} c2={club.c1} clip={clip} />
            <path d="M50 30 L72 34 L72 58 C72 72 62 81 50 86 C38 81 28 72 28 58 L28 34 Z" fill="none" stroke={club.trait} strokeWidth="1.8" />
            <rect x="27" y="40" width="46" height="13" fill={club.c1} stroke={club.trait} strokeWidth="1.2" />
            <text x="50" y="50.4" textAnchor="middle" fill={club.c2} fontSize="9.6" fontWeight="900" letterSpacing="1" fontFamily="Archivo, Inter, Arial, sans-serif">
              {club.sigle}
            </text>
            <Emblem e={club.embleme} couleur={club.trait} y={67} s={0.62} />
          </>
        ) : (
          <>
            <Motif m={club.motif} c1={club.c1} c2={club.c2} clip={clip} />
            <circle cx="50" cy="56" r="27" fill="none" stroke={club.trait} strokeWidth="1.6" />
            <circle cx="50" cy="56" r="15" fill={club.c1} stroke={club.trait} strokeWidth="1.4" />
            <Emblem e={club.embleme} couleur={club.trait} s={0.62} />
          </>
        )}
      </svg>
    );
  }

  // Les écus : bandeau du haut avec le sigle, motif, emblème, année.
  const forme = club.style === "pointe" ? POINTE : club.style === "decoupe" ? DECOUPE : ECU;
  return (
    <svg {...commun}>
      <defs>
        <clipPath id={clip}>
          <path d={forme} />
        </clipPath>
      </defs>
      <path d={forme} fill={club.trait} transform="translate(50 56) scale(1.07) translate(-50 -56)" />
      <Motif m={club.motif} c1={club.c1} c2={club.c2} clip={clip} />
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="0" width="100" height={club.style === "ecu" ? 32 : 30} fill={club.trait} />
        <text x="50" y={club.style === "ecu" ? 26 : 24} textAnchor="middle" fill={clair(club.trait) ? club.c1 : "#f4f3ef"} fontSize={lettres} fontWeight="900" letterSpacing="1.5" fontFamily="Archivo, Inter, Arial, sans-serif">
          {club.sigle}
        </text>
      </g>
      <circle cx="50" cy="64" r="17" fill={club.trait} opacity="0.92" />
      <Emblem e={club.embleme} couleur={clair(club.trait) ? club.c1 : club.c2 === club.trait ? club.c1 : club.c2} y={64} s={0.78} />
      <rect x="34" y="88" width="32" height="11" rx="2" fill={club.trait} />
      <text x="50" y="96.4" textAnchor="middle" fill={clair(club.trait) ? club.c1 : "#f4f3ef"} fontSize="7.6" fontWeight="800" letterSpacing="1.4" fontFamily="Archivo, Inter, Arial, sans-serif">
        {club.fondation}
      </text>
      <path d={forme} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
    </svg>
  );
}
