"use client";

// Les commandes tactiles de Bola 27 en paysage (14/12, demande de Sabri) : un stick à gauche, des boutons ronds à
// droite qui changent selon qu'on a la balle ou non, une mini-carte en bas. Chaque bouton porte une icône et, dessous,
// son nom en un ou deux mots (sa demande : « des icônes qui montrent à quoi servent les touches, et en bas quelques
// mots »). La logique est dans src/lib/jeu/entrees/tactile.js : ici on ne fait que tenir ou lâcher des touches de
// manette. Noir et blanc, comme le reste du jeu ; le dessin des boutons et des icônes est le nôtre.
//
//   avec la balle   Passe (✕ ; glissé vers le haut : lobée)      Tir (○ ; vers le haut : piqué ; de côté : enroulée)
//                   Centre (□ : la passe en l'air, tenu : plus loin)
//                   Profondeur (△ ; vers le haut : lobée)         Sprint (R2) ; touché : un dribble que le jeu choisit ;
//                   glissé vers le haut, la droite, le bas ou la gauche : celui de cette direction (23/12, Bola : « à un moment
//                   donné, tu m'avais dit Sombrero, j'ai jamais vu comment faire »). Leurs noms sont écrits autour du bouton,
//                   sous le doigt et une demi-seconde après lui (Rose) ; on les choisit dans l'écran Dribbles (./dribbles.tsx)
//   sans la balle   Changer (L1)   Renfort (R1 tenu)   Glisser (□)   Sprint (R2 + ✕ tenus : il presse ; touché : ○)
//                   Gardien (R3), seulement quand l'autre équipe approche (23/12, Bola : « la possibilité aussi de contrôler
//                   le gardien »)
//   son gardien     Plonger, le gros bouton (touché : du côté du stick ; glissé vers le haut ou le bas : de ce côté)
//                   Sortir (△ tenu)   Changer (L1 : la main revient à un joueur de champ)

// (25/12, Bola : « les téléphones qui sont pas pro […] il y a du lag ») Ce que ces commandes coûtent au téléphone pendant qu'on joue :
//   - ce qui suit le doigt (le stick, l'arc, la flèche du tir) ne bouge que par transform et opacity, sur son propre calque : ni mise en page, ni
//     dégradé repeint à chaque mouvement du pouce ;
//   - une ombre par filtre ne va jamais sur l'élément qui bouge ou qui s'efface, mais dessous lui : dessinée une fois, elle ne se recalcule plus à
//     chaque image de l'animation ;
//   - la mini-carte se redessine trente fois par seconde (moins sur une machine lente, rendu/frugal.js), et seulement si quelqu'un y a bougé.

import { memo, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent as EvenementPointeur, type ReactNode, type Ref } from "react";
import { tenir, frapperBoutons, dribbler, pousser, relacher, viserTir } from "@/lib/jeu/entrees/tactile.js";
import { SENS, PRISES, courtDe, lirePrises, prisesADecouvrir, prisesMontrees, prisesSues, sensDe, suivrePrises } from "@/lib/jeu/entrees/prises.js";
import { BX, BZ } from "@/lib/jeu/sim/constantes.js";
import { frugal } from "@/lib/jeu/rendu/frugal.js";

export type EtatTactile = {
  actif: boolean;
  stick: { x: number; y: number };
};
export type CarteJeu = { n: number; x: Float32Array; z: Float32Array; e: Uint8Array; g: Uint8Array; moi: Uint8Array; bx: number; bz: number; cache?: boolean };
export type MatchTactile = {
  tactile: EtatTactile;
  carte: (o: CarteJeu) => CarteJeu;
  jaugeTactile: () => number;
  pause: () => void;
  /** (23/12) passe le plan de coupe à l'écran */
  passer?: () => void;
};

const PHI = 1.618; // le nombre d'or
// les boutons de la manette (entrees/commande.js, BOUTONS)
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, RT = 7, R3 = 11;
const ATTENTE = 60;    // ms : le temps laissé à un glissé pour se déclarer avant que la touche parte
const GLISSE = 16;     // px : au-delà, c'est un glissé
const COUP = 18;       // px : le coup de pouce qui demande un dribble, depuis l'endroit où il était posé
const REPOSE = 300;    // ms : posé ailleurs depuis tant, son point de départ l'a suivi (un pouce qui dérive en sprintant ne demande rien)
const BREF = 190;      // ms : en dessous, un toucher
// (14/12 au soir, Sabri : « réduire les boutons, ça gâche l'interface ») le petit bouton passe de 17 à 13.
// Les boutons au nombre d'or (en centièmes de la hauteur de l'écran) : le petit bouton P, le moyen P × √φ, le gros P × φ ;
// les trois boutons sont posés sur un arc autour du gros, à un gros bouton + un demi-petit de son centre.
// (15/12, Sabri : « encore plus petit, plus compact », « comme des petits joysticks », « des couleurs différentes », puis
// « des touches en mode manette : triangle la passe en profondeur, croix la passe, rond la frappe ») le petit bouton
// passe de 13 à 10,5 ; chaque bouton a sa couleur et son symbole, n'est qu'un anneau fin au repos et se remplit de sa
// couleur sous le doigt. Les symboles sont des formes simples dessinées ici, les couleurs sont les nôtres.
const P = 10.5, M = +(P * Math.sqrt(PHI)).toFixed(1), G = +(P * PHI).toFixed(1);
const COULEUR: Record<string, string> = { passe: "#63E6A6", centre: "#B79CFF", profondeur: "#FFD24A", tir: "#FF8A4C", sprint: "#FFFFFF", changer: "#6FC3FF", renfort: "#FFD24A", glisser: "#B79CFF", gardien: "#63E6A6", plonger: "#63E6A6", sortir: "#FFD24A" };
// (22/12) l'unité des boutons : un centième de la hauteur de l'écran ; le mode histoire, qui se joue aussi debout, la donne (--uj)
const cote = (n: number) => `calc(${n.toFixed(2)} * var(--uj, 1vh))`;
const u = (n: number) => `calc(env(safe-area-inset-right) + ${n.toFixed(2)} * var(--uj, 1vh))`;
const bas = (n: number) => `calc(env(safe-area-inset-bottom) + ${n.toFixed(2)} * var(--uj, 1vh))`;
const CX = 3.5 + G / 2, CY = 9 + G / 2, ARC = G + P / 2.6;
const surArc = (deg: number, d: number, r = ARC) => ({ right: u(CX - Math.cos((deg * Math.PI) / 180) * r - d / 2), bottom: bas(CY + Math.sin((deg * Math.PI) / 180) * r - d / 2) });
// (22/12, « comment pouvoir faire une passe en hauteur, comme un petit centre ») quatre boutons balle au pied : le carré, qui
// manquait au doigt, entre la passe et la profondeur. L'arc s'ouvre un peu pour que chacun garde son nom dessous.
const ARC4 = ARC + P * 0.72;
const PLACE = { gauche: surArc(180, P, ARC4), mi: surArc(152, P, ARC4), biais: surArc(122, P, ARC4), haut: surArc(90, M, ARC4) };
/** (25/12) Le temps entre deux dessins de la mini-carte (ms), selon ce que la machine peut calculer (rendu/frugal.js) ; un peu moins que deux, trois ou quatre images. */
const CARTE_MS = [30, 46, 62];
// le socle du stick au repos (son centre)
const REPOS = { left: "calc(env(safe-area-inset-left) + 19vh)", top: "72%" };

// ── les icônes (14/12, Sabri : « plus belles, utilise le nombre d'or ») ──
// Une grille de 34 unités, dont toutes les mesures sont des nombres de Fibonacci (3, 5, 8, 13, 21, 34 : chaque mesure
// est la précédente × φ) : le ballon a un rayon de 3, les têtes de 3 et de 5, les flèches portent sur 13 et 21, la marge
// est de 5. Le glyphe occupe le bouton ÷ φ ; le trait est plein et rond, les ballons sont pleins : la même main partout.
const trait = { fill: "none", stroke: "currentColor", strokeWidth: 2.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const plein = { fill: "currentColor" };
const FORMES = new Set(["passe", "centre", "profondeur", "tir", "glisser", "sortir"]);
function Icone({ nom }: { nom: string }) {
  const corps: Record<string, ReactNode> = {
    // (15/12) les formes d'une manette, tracées sur la grille de Fibonacci : la croix (passe), le triangle (profondeur),
    // le rond (tir), le carré (glisser)
    passe: <path d="M8 8l18 18M26 8 8 26" {...trait} strokeWidth={3} />,
    profondeur: <path d="M17 6.5 28.5 26.500h-23z" {...trait} strokeWidth={3} />,
    tir: <circle cx="17" cy="17" r="10.5" {...trait} strokeWidth={3} />,
    // deux chevrons : il accélère
    sprint: <path d="M8 8l9 9-9 9M18 8l9 9-9 9" {...trait} strokeWidth={3.4} />,
    // deux flèches qui tournent autour du joueur
    changer: (
      <>
        <path d="M6.5 13A11 11 0 0 1 26.5 11M27.5 21A11 11 0 0 1 7.5 23" {...trait} />
        <path d="M27 5v6.500h-6.500M7 29v-6.500h6.5" {...trait} />
        <circle cx="17" cy="17" r="3" {...plein} />
      </>
    ),
    // un coéquipier vient à côté de toi
    renfort: (
      <>
        <circle cx="12" cy="10" r="4" {...plein} />
        <path d="M4 28c0-6 3.5-9.5 8-9.5s8 3.5 8 9.5z" {...plein} />
        <circle cx="24" cy="12" r="3" {...trait} strokeWidth={2.1} />
        <path d="M24 19.5c3.5.3 5.7 3.2 6 8.5" {...trait} strokeWidth={2.1} />
      </>
    ),
    // (23/12) le gardien : un gant ouvert ; plonger : le corps couché en l'air, les bras vers la balle ; sortir : le triangle
    gardien: (
      <path
        d="M11.200 28.500c-2.300-1.700-3.700-4.300-4.700-7.700l-1.300-4.300a1.950 1.950 0 0 1 3.600-1.400l1.900 3.300V8.200a1.950 1.950 0 0 1 3.900 0v6.300V5.900a1.950 1.950 0 0 1 3.900 0v8.600V7.200a1.950 1.950 0 0 1 3.900 0v7.900v-4.200a1.950 1.950 0 0 1 3.900 0v9.500c0 5-3.300 8.100-8.300 8.100z"
        {...plein}
      />
    ),
    plonger: (
      <>
        <circle cx="28.4" cy="7" r="3.3" {...trait} strokeWidth={2.2} />
        <circle cx="17.4" cy="11.6" r="3.1" {...plein} />
        <path d="M18.6 17.4 9.8 22.6" {...trait} strokeWidth={5.4} />
        <path d="M19.4 16.9 25 11.6" {...trait} strokeWidth={2.9} />
        <path d="M9.6 22.2 3.4 22.8M10.4 23.6 8.6 28.6 3.8 30" {...trait} strokeWidth={3} />
      </>
    ),
    sortir: <path d="M17 6.5 28.5 26.500h-23z" {...trait} strokeWidth={3} />,
    glisser: <rect x="7.5" y="7.5" width="19" height="19" rx="2.5" {...trait} strokeWidth={3} />,
    centre: <rect x="7.5" y="7.5" width="19" height="19" rx="2.5" {...trait} strokeWidth={3} />,
    pause: <path d="M12 9v16M22 9v16" {...trait} strokeWidth={3.4} />,
  };
  return (
    <svg viewBox="0 0 34 34" style={{ width: FORMES.has(nom) ? "74%" : `${100 / PHI}%`, height: FORMES.has(nom) ? "74%" : `${100 / PHI}%` }} aria-hidden>
      {corps[nom]}
    </svg>
  );
}

// le symbole BOLA (public/jeu/plateau/symbole-blanc.svg), en creux sur la tête du stick
const SYMBOLE = "M451.133,255.531c0-108.009-87.559-195.567-195.567-195.567S60,147.522,60,255.531s87.558,195.566,195.566,195.566c8.771,0,17.407-.577,25.872-1.696-57.091-9.652-100.572-59.334-100.572-119.17,0-66.753,54.113-120.867,120.866-120.867s120.867,54.114,120.867,120.867c0,12.206-1.81,23.99-5.175,35.098,21.275-31.301,33.707-69.097,33.707-109.797Z";

export type Sens = "haut" | "droite" | "bas" | "gauche";
export type Prises = Record<Sens, string>;
/** Les quatre dribbles du moment (entrees/prises.js). */
export const usePrises = () => useSyncExternalStore(suivrePrises, lirePrises, () => PRISES) as Prises;

const ANGLE: Record<Sens, number> = { haut: -90, droite: 0, bas: 90, gauche: 180 };
/**
 * (23/12) Les quatre dribbles d'un bouton, écrits sur un cercle autour de lui, chacun de son côté, et une pointe au bord du bouton.
 * L'unité est le pixel (le texte garde sa taille de lecture, quel que soit le bouton) : le cercle se mesure sur lui.
 */
export function Rose({ prises, choix, refVue, className, toucher, surMontree }: { prises: Prises; /** la direction allumée */ choix?: Sens | null; refVue?: Ref<HTMLSpanElement>; className?: string; toucher?: (s: Sens) => void; /** (24/12) montrées d'elles-mêmes, jusqu'au bout */ surMontree?: () => void }) {
  const boite = useRef<HTMLSpanElement>(null);
  const [W, setW] = useState(0);
  const id = useId();
  useLayoutEffect(() => {
    const el = boite.current;
    if (!el) return;
    const o = new ResizeObserver(() => setW(el.clientWidth));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const c = W / 2, taille = Math.max(9, Math.min(toucher ? 17 : 13, W * 0.1 + 2.4)), bord = c + W * 0.055, dedans = c * 0.8, p = W * 0.034;
  return (
    <span ref={boite} className={`pointer-events-none absolute inset-0 ${className ?? ""}`}>
      {W > 0 && (
        // (25/12) l'ombre est sur le dessin, l'effacement sur ce qui le porte : dessinée une fois, elle ne se refait plus à chaque image du fondu
        <span ref={refVue} data-sens={choix ?? undefined} onAnimationEnd={surMontree && ((e) => { if (e.animationName === "jeu-decouvre") surMontree(); })} className={`${toucher ? "jeu-rose-fixe" : "jeu-rose"} absolute inset-0`}>
        <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`} className="absolute inset-0 overflow-visible [filter:drop-shadow(0_1px_2px_rgba(0,0,0,.85))]" aria-hidden>
          {(SENS as Sens[]).map((s) => {
            // (en bas, le texte se lit à l'endroit : il tourne dans l'autre sens, posé sur un cercle plus grand de sa hauteur)
            const R = s === "bas" ? bord + taille * 0.73 : bord, a = (ANGLE[s] * Math.PI) / 180, k = s === "bas" ? -1 : 1;
            const pt = (t: number) => `${(c + Math.cos(t) * R).toFixed(2)} ${(c + Math.sin(t) * R).toFixed(2)}`;
            return (
              <g key={s} data-s={s} className={toucher ? "pointer-events-auto cursor-pointer" : undefined} onPointerDown={toucher ? (e) => { e.stopPropagation(); toucher(s); } : undefined}>
                <path id={`${id}-${s}`} d={`M${pt(a - 1.35 * k)}A${R} ${R} 0 0 ${k > 0 ? 1 : 0} ${pt(a + 1.35 * k)}`} fill="none" stroke={toucher ? "transparent" : "none"} strokeWidth={taille * 2.4} />
                <text fill="#fff" fontSize={taille} fontWeight={600} letterSpacing="0.015em" textAnchor="middle">
                  <textPath href={`#${id}-${s}`} startOffset="50%">{courtDe(prises[s])}</textPath>
                </text>
                <path d={`M${dedans - p} ${-p * 1.25}L${dedans} 0L${dedans - p} ${p * 1.25}`} transform={`translate(${c} ${c}) rotate(${ANGLE[s]})`} fill="none" stroke="currentColor" className="jeu-pointe" strokeWidth={Math.max(1.5, W * 0.017)} strokeLinecap="round" strokeLinejoin="round" />
              </g>
            );
          })}
        </svg>
        </span>
      )}
    </span>
  );
}

// Le tour du bouton Sprint : sous le doigt, et une demi-seconde après lui (sur un téléphone, le pouce couvre le bouton) ; tenu, il
// s'efface au bout d'une seconde et demie : on sprinte sans rien autour. Un dribble demandé allume son nom. (25/12 : le nom du
// bouton ne revient qu'une fois « Râteau » éteint, à la même place ; les deux se lisaient l'un sur l'autre pendant le fondu)
export const STYLE_ROSE = `
/* (25/12) les boutons effacés pendant un plan de la télé : le doigt qui tombe dessus passe le plan, comme ailleurs sur l'écran */
.jeu-cache .jeu-bouton { pointer-events: none; }
.jeu-rose { opacity: 0; transition: opacity .3s ease .6s; }
.jeu-bouton[data-tenu] ~ .jeu-autour .jeu-rose { opacity: 1; transition: opacity .1s; animation: jeu-rose 2.1s linear both; }
.jeu-decouvre .jeu-rose { animation: jeu-decouvre 5.3s ease both; }
.jeu-autour ~ .jeu-nom { transition: opacity .2s ease .85s; }
.jeu-decouvre ~ .jeu-nom { animation: jeu-nom 5.3s linear both; }
.jeu-bouton[data-tenu] ~ .jeu-autour ~ .jeu-nom { opacity: 0; transition: opacity .08s; animation: jeu-nom 2.3s linear both; }
.jeu-autour .jeu-rose[data-sens] { opacity: 1; animation: none; transition: none; }
.jeu-autour:has([data-sens]) ~ .jeu-nom { opacity: 0; animation: none; transition: none; }
.jeu-rose g, .jeu-rose-fixe g { transition: opacity .12s; }
/* (le un contre un de rue écrit ses noms en blanc plein, histoire.tsx ; ici, le tour du bouton passe avant le nom) */
.his-duel .jeu-nom { color: #fff; }
.jeu-pointe { color: #fff; } .jeu-bouton[data-tenu] ~ span .jeu-pointe { color: #000; }
.jeu-rose[data-sens] g { opacity: .22; } .jeu-rose-fixe[data-sens] g { opacity: .5; }
${["haut", "droite", "bas", "gauche"].map((s) => `[data-sens="${s}"] g[data-s="${s}"]`).join(", ")} { opacity: 1; }
@keyframes jeu-rose { 0%, 72% { opacity: 1 } 100% { opacity: 0 } }
@keyframes jeu-decouvre { 0%, 94%, 100% { opacity: 0 } 8%, 83% { opacity: 1 } }
@keyframes jeu-nom { 0%, 94% { opacity: 0 } 100% { opacity: 1 } }
`;

type Glisse = "haut" | "cote" | null;

/**
 * Un bouton rond : son icône, son nom dessous. onBas reçoit le glissé qui s'est déclaré dans les 60 premières
 * millisecondes (ou null) ; onGlisse un glissé plus tardif, une fois ; onHaut la durée de l'appui et s'il a glissé.
 */
export function Bouton({
  nom, mot, touche, taille, style, attendre = false, anneau, autour, onBas, onGlisse, onCoup, onHaut, onVise,
}: {
  nom: string; mot: string; touche?: string; taille: string; style: React.CSSProperties; attendre?: boolean;
  anneau?: React.RefObject<HTMLSpanElement | null>;
  /** (23/12) ce qui est écrit autour du bouton (Rose) ; son nom s'efface le temps qu'on le lise */
  autour?: ReactNode;
  onBas: (g: Glisse) => void; onGlisse?: (dx: number, dy: number) => void; onHaut: (ms: number, glisse: boolean) => void;
  /** (23/12) un coup de pouce depuis l'endroit où il est posé, comme un petit joystick : un par aller, l'autre après être revenu */
  onCoup?: (dx: number, dy: number) => void;
  /** (15/12) le doigt glissé pendant que le bouton est tenu : la visée (x vers la droite, y vers le bas, de −1 à 1) */
  onVise?: (x: number, y: number, on: boolean) => void;
}) {
  const r = useRef({ id: -1, x: 0, y: 0, t: 0, parti: false, glisse: false, minuteur: 0 as unknown as ReturnType<typeof setTimeout>, cx: 0, cy: 0, px: 0, py: 0, tp: 0, arme: true, large: 60 });
  const el = useRef<HTMLDivElement>(null);
  const fleche = useRef<HTMLSpanElement>(null);
  const icone = useRef<HTMLSpanElement>(null);
  // la visée : la flèche tourne autour du bouton, la forme suit le doigt (un petit joystick)
  const montrerVisee = (x: number, y: number, on: boolean) => {
    const l = Math.hypot(x, y);
    if (fleche.current) {
      fleche.current.style.willChange = on ? "transform" : ""; // (un calque le temps de viser)
      fleche.current.style.opacity = on && l > 0.2 ? "1" : "0";
      if (l > 0.2) fleche.current.style.transform = `rotate(${(Math.atan2(y, x) * 180) / Math.PI}deg)`;
    }
    if (icone.current) icone.current.style.transform = on ? `translate(${x * 26}%, ${y * 26}%)` : "";
  };
  const fin = useRef(onHaut);
  useEffect(() => {
    fin.current = onHaut;
  });
  // le bouton qui disparaît sous le doigt (la balle change de camp) lâche sa touche
  useEffect(() => {
    const R = r.current;
    return () => {
      clearTimeout(R.minuteur);
      if (R.id !== -1 && R.parti) fin.current(1e9, true);
      R.id = -1;
    };
  }, []);
  const partir = (g: Glisse) => {
    const R = r.current;
    if (R.parti || R.id === -1) return;
    R.parti = true;
    if (g) R.glisse = true;
    onBas(g);
  };
  const bas = (e: EvenementPointeur<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const R = r.current;
    if (R.id !== -1) return;
    if (onVise) R.large = el.current?.offsetWidth ?? 60; // (lue une fois, avant que l'appui change le bouton : pas à chaque mouvement du doigt)
    el.current?.setPointerCapture(e.pointerId);
    R.id = e.pointerId; R.x = e.clientX; R.y = e.clientY; R.t = performance.now(); R.parti = false; R.glisse = false;
    R.cx = R.px = R.x; R.cy = R.py = R.y; R.tp = R.t; R.arme = true;
    el.current?.setAttribute("data-tenu", "1");
    if (attendre) R.minuteur = setTimeout(() => partir(null), ATTENTE);
    else partir(null);
  };
  const bouge = (e: EvenementPointeur<HTMLDivElement>) => {
    const R = r.current;
    if (e.pointerId !== R.id) return;
    if (onCoup) {
      // le centre suit lentement le pouce posé ; parti d'un coup, il demande, puis il faut revenir au centre pour redemander
      const t = performance.now(), k = R.arme ? 1 - Math.exp(-(t - R.tp) / REPOSE) : 0;
      R.cx += (R.px - R.cx) * k; R.cy += (R.py - R.cy) * k;
      R.px = e.clientX; R.py = e.clientY; R.tp = t;
      const x = R.px - R.cx, y = R.py - R.cy, l = Math.hypot(x, y);
      if (R.arme && l > COUP) { R.arme = false; R.glisse = true; onCoup(x, y); } else if (!R.arme && l < COUP * 0.5) R.arme = true;
      return;
    }
    if (R.glisse && !onVise) return;
    const dx = e.clientX - R.x, dy = e.clientY - R.y;
    if (onVise && R.parti) {
      // la course : le diamètre du bouton ; au-delà, la visée est à fond (le poteau)
      const c = R.large, l = Math.hypot(dx, dy), k = Math.min(1, l / c) / (l || 1);
      if (l > GLISSE * 0.5) R.glisse = true;
      onVise(dx * k, dy * k, true); montrerVisee(dx * k, dy * k, true);
      return;
    }
    if (Math.hypot(dx, dy) < GLISSE) return;
    if (!R.parti) {
      clearTimeout(R.minuteur);
      partir(-dy > Math.abs(dx) * 0.8 ? "haut" : "cote");
    } else if (onGlisse) {
      R.glisse = true;
      onGlisse(dx, dy);
    }
  };
  const haut = (e: EvenementPointeur<HTMLDivElement>) => {
    const R = r.current;
    if (e.pointerId !== R.id) return;
    clearTimeout(R.minuteur);
    if (!R.parti) partir(null);
    R.id = -1;
    el.current?.removeAttribute("data-tenu");
    onHaut(performance.now() - R.t, R.glisse);
    if (onVise) { montrerVisee(0, 0, false); setTimeout(() => { if (r.current.id === -1) onVise(0, 0, false); }, 90); }
  };
  // (14/12 au soir, Sabri : « fais pareil à droite, plus minimaliste ») le bouton reprend le stick : un disque sombre sans
  // bord au repos, la tête blanche bombée sous le doigt. (25/12 : son halo vient d'un coup ; en fondu, il se repeignait six fois par appui)
  return (
    <div className="absolute flex flex-col items-center" style={{ ...style, width: taille }}>
      <div
        ref={el}
        onPointerDown={bas}
        onPointerMove={bouge}
        onPointerUp={haut}
        onPointerCancel={haut}
        onLostPointerCapture={haut}
        style={{ ["--c" as string]: COULEUR[nom] ?? "#fff" }}
        className="jeu-bouton pointer-events-auto relative flex aspect-square w-full touch-none items-center justify-center rounded-full text-[var(--c)] [border:1.5px_solid_color-mix(in_srgb,var(--c)_58%,transparent)] [background:radial-gradient(circle_at_50%_38%,rgba(0,0,0,.10)_0%,rgba(0,0,0,.30)_100%)] [box-shadow:inset_0_1px_0_rgba(255,255,255,.10)] before:absolute before:-inset-[1.4vh] before:rounded-full before:content-[''] data-[tenu]:scale-[.92] data-[tenu]:text-black data-[tenu]:[background:radial-gradient(circle_at_40%_30%,color-mix(in_srgb,var(--c)_70%,#fff)_0%,var(--c)_60%,color-mix(in_srgb,var(--c)_78%,#000)_100%)] data-[tenu]:[box-shadow:0_0_3.2vh_color-mix(in_srgb,var(--c)_55%,transparent),inset_0_2px_3px_rgba(255,255,255,.55)]"
      >
        {anneau && <span ref={anneau} className="pointer-events-none absolute -inset-[3px] rounded-full" />}
        {onVise && (
          <span ref={fleche} className="pointer-events-none absolute -inset-[42%] opacity-0 transition-opacity duration-100">
            <svg viewBox="-50 -50 100 100" className="absolute inset-0 h-full w-full [filter:drop-shadow(0_1px_2px_rgba(0,0,0,.7))]" aria-hidden>
              <path d="M 37 -17 A 41 41 0 0 1 37 17" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.55} />
              <path d="M 42 -6.5 L 49.5 0 L 42 6.5 Z" fill="#fff" />
            </svg>
          </span>
        )}
        <span ref={icone} className="flex items-center justify-center transition-transform duration-75"><Icone nom={nom} /></span>
      </div>
      {autour}
      <span className="jeu-nom mt-[0.7vh] whitespace-nowrap text-[clamp(8px,2.3vh,11px)] font-medium leading-none tracking-[0.02em] text-white/70 [text-shadow:0_1px_3px_rgba(0,0,0,.8)]">
        {mot}
      </span>
      {touche && <kbd className="mt-1 whitespace-nowrap rounded-[4px] bg-white/90 px-1 py-px font-sans text-[9px] font-bold leading-tight text-black">{touche}</kbd>}
    </div>
  );
}

/**
 * seul (22/12, « le gameplay, il doit être unifié partout ») : le un contre un de rue du mode histoire. Les mêmes boutons que
 * dans un match, moins ceux qui demandent un coéquipier, la mini-carte et la pause ; touches : le clavier est en main, chaque
 * bouton porte sa touche et le stick s'efface.
 */
// (memo, 25/12 : le chrono et l'élan redessinent la page deux ou trois fois par seconde ; les commandes, seulement quand la phase change)
export const CommandesTactiles = memo(function CommandesTactiles({ match, phase, gardien = false, seul = null, cache = false }: { match: MatchTactile; phase: "attaque" | "libre" | "defense" | "gardien" | null; /** (23/12) l'autre équipe approche : son gardien peut se prendre */ gardien?: boolean; seul?: { touches: { dribble: string; tacle: string; tir: string; glisser: string } | null } | null; /** (23/12) pendant un plan de coupe : là, mais transparentes (un pouce posé sur le stick y reste) ; un toucher le passe */ cache?: boolean }) {
  const touches = seul?.touches ?? null;
  const T = match.tactile;
  const attaque = phase === "attaque", enMain = phase === "gardien";
  const zone = useRef<HTMLDivElement>(null);
  const socle = useRef<HTMLDivElement>(null);
  const tete = useRef<HTMLDivElement>(null);
  const arc = useRef<SVGSVGElement>(null);
  const carte = useRef<HTMLCanvasElement>(null);
  const anneauTir = useRef<HTMLSpanElement>(null);
  const anneauPasse = useRef<HTMLSpanElement>(null);
  const anneauProf = useRef<HTMLSpanElement>(null);
  const anneauCentre = useRef<HTMLSpanElement>(null);
  const charge = useRef<"tir" | "passe" | "prof" | "centre" | null>(null);
  // (23/12) les quatre dribbles autour du bouton Sprint ; celui qu'on vient de demander s'allume
  const prises = usePrises();
  const rose = useRef<HTMLSpanElement>(null);
  const allume = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(allume.current), []);
  // (24/12) jamais glissé dessus : elles se montrent d'elles-mêmes, cinq secondes, la première fois qu'on a la balle
  const [decouvrir, setDecouvrir] = useState(prisesADecouvrir);
  const demander = (dx: number, dy: number) => {
    const s = sensDe(dx, dy) as Sens;
    prisesSues();
    setDecouvrir(false);
    dribbler(T, dx, dy, prises[s]);
    rose.current?.setAttribute("data-sens", s);
    clearTimeout(allume.current);
    allume.current = setTimeout(() => rose.current?.removeAttribute("data-sens"), 800);
  };
  const enAttaque = useRef(attaque);
  useEffect(() => {
    enAttaque.current = attaque;
  }, [attaque]);

  useEffect(() => () => relacher(T), [T]);
  // la balle change de camp : les touches d'une phase ne passent pas dans l'autre (le sprint, lui, reste tenu)
  useEffect(() => {
    tenir(T, A, false);
  }, [T, attaque]);

  // ── le stick : il naît sous le pouce, dans la moitié gauche ──
  // (25/12) rx, ry : sa place au repos, d'où il se déplace par transform ; px, py : où on l'a posé (il ne se réécrit que s'il a bougé)
  const st = useRef({ id: -1, x0: 0, y0: 0, R: 50, rx: 0, ry: 0, px: 0, py: 0, tenu: false });
  const poserStick = (x: number, y: number, tenu: boolean) => {
    const S = st.current;
    const dx = tenu ? S.x0 - S.rx : 0, dy = tenu ? S.y0 - S.ry : 0;
    if (socle.current && (dx !== S.px || dy !== S.py || tenu !== S.tenu)) {
      // (un calque à la tête et à l'arc tant que le pouce les bouge, pas au repos : le socle y est pâle, et une transparence qui porte des calques se
      // dessine à part, à chaque image)
      if (tenu !== S.tenu) for (const e of [tete.current, arc.current]) if (e) e.style.willChange = tenu ? "transform" : "";
      S.px = dx; S.py = dy; S.tenu = tenu;
      socle.current.style.opacity = tenu ? "1" : "0.4";
      socle.current.style.transform = tenu ? `translate(${dx}px, ${dy}px)` : "";
    }
    // (la tête va jusqu'au bord du socle : sa course est le rayon du socle moins le sien)
    if (tete.current) tete.current.style.transform = `translate(${x * S.R}px, ${y * S.R}px)`;
    if (arc.current) {
      const l = Math.hypot(x, y);
      arc.current.style.opacity = tenu && l > 0.25 ? "1" : "0";
      if (l > 0.25) arc.current.style.transform = `rotate(${(Math.atan2(y, x) * 180) / Math.PI}deg)`;
    }
  };
  const stickBas = (e: EvenementPointeur<HTMLDivElement>) => {
    e.stopPropagation();
    const S = st.current;
    if (S.id !== -1) return;
    zone.current?.setPointerCapture(e.pointerId);
    const b = zone.current!.getBoundingClientRect();
    S.R = (socle.current?.offsetWidth ?? 120) * 0.5 * (1 - 1 / PHI) * 1.9;
    // (left et top disent toujours la place au repos : offsetLeft ne voit pas les transform)
    S.rx = socle.current?.offsetLeft ?? 0; S.ry = socle.current?.offsetTop ?? 0;
    S.id = e.pointerId;
    // (le socle reste dans l'écran : le pouce posé au bord garde toute sa course)
    S.x0 = Math.max(b.left + S.R + 6, e.clientX); S.y0 = Math.min(b.bottom - S.R - 6, Math.max(b.top + S.R + 6, e.clientY));
    const dx = (e.clientX - S.x0) / S.R, dy = (e.clientY - S.y0) / S.R;
    pousser(T, dx, dy); poserStick(dx, dy, true);
  };
  const stickBouge = (e: EvenementPointeur<HTMLDivElement>) => {
    const S = st.current;
    if (e.pointerId !== S.id) return;
    let dx = (e.clientX - S.x0) / S.R, dy = (e.clientY - S.y0) / S.R;
    const l = Math.hypot(dx, dy);
    // (le socle suit le pouce qui dépasse sa course : on ne perd jamais le stick)
    if (l > 1.25) { S.x0 += (dx / l) * (l - 1.25) * S.R; S.y0 += (dy / l) * (l - 1.25) * S.R; dx = (dx / l) * 1.25; dy = (dy / l) * 1.25; }
    const k = Math.min(1, l) / (l || 1);
    pousser(T, dx * k, dy * k); poserStick(dx * k, dy * k, true);
  };
  const stickHaut = (e: EvenementPointeur<HTMLDivElement>) => {
    const S = st.current;
    if (e.pointerId !== S.id) return;
    S.id = -1; pousser(T, 0, 0); poserStick(0, 0, false);
  };

  // ── la jauge à chaque image, la mini-carte une sur deux ──
  useEffect(() => {
    const o: CarteJeu = { n: 0, x: new Float32Array(12), z: new Float32Array(12), e: new Uint8Array(12), g: new Uint8Array(12), moi: new Uint8Array(12), bx: 0, bz: 0 };
    const vus = new Int32Array(38), demi = (v: number) => Math.round(v * dpr * 2);
    let raf = 0, vue = "", quand = -1e9, neuf = true;
    // (25/12) la taille n'est lue que quand elle change, le terrain n'est tracé qu'à ce moment-là, une fois
    const c = carte.current, g = c?.getContext("2d") ?? null, fond = document.createElement("canvas"), m = 5;
    let dpr = 1, W = 0, H = 0;
    const mesurer = () => {
      if (!c) return;
      dpr = Math.min(3, window.devicePixelRatio || 1); W = c.clientWidth; H = c.clientHeight; neuf = true;
      if (W < 40 || H < 20) return;
      c.width = fond.width = Math.round(W * dpr); c.height = fond.height = Math.round(H * dpr);
      const f = fond.getContext("2d");
      if (!f) return;
      const w = W - 2 * m, h = H - 2 * m;
      f.setTransform(dpr, 0, 0, dpr, 0, 0);
      f.fillStyle = "rgba(0,0,0,.42)";
      f.beginPath(); f.roundRect(0.5, 0.5, W - 1, H - 1, 7); f.fill();
      f.strokeStyle = "rgba(255,255,255,.5)"; f.lineWidth = 1;
      f.strokeRect(m, m, w, h);
      f.beginPath(); f.moveTo(m + w / 2, m); f.lineTo(m + w / 2, m + h); f.stroke();
      f.beginPath(); f.arc(m + w / 2, m + h / 2, h * 0.16, 0, Math.PI * 2); f.stroke();
    };
    const taille = new ResizeObserver(mesurer);
    if (c) taille.observe(c);
    const dessiner = (ms: number) => {
      raf = requestAnimationFrame(dessiner);
      const cible = charge.current === "tir" ? anneauTir.current : charge.current === "passe" ? anneauPasse.current : charge.current === "prof" ? anneauProf.current : charge.current === "centre" ? anneauCentre.current : null;
      const j = cible ? match.jaugeTactile() : 0, v = cible ? `${Math.round(j * 100)}` : "";
      if (v !== vue) {
        vue = v;
        for (const a of [anneauTir.current, anneauPasse.current, anneauProf.current, anneauCentre.current]) if (a) a.style.background = a === cible && j > 0.02 ? `conic-gradient(#fff ${j * 360}deg, transparent 0)` : "";
      }
      // (25/12) trente fois par seconde, vingt ou quinze sur une machine qui peine : le plus rapide y fait un pixel et demi d'une image à l'autre
      if (!g || !c || W < 40 || H < 20 || ms - quand < CARTE_MS[frugal.niveau]) return;
      quand = ms;
      match.carte(o);
      // l'écran vu de la tribune : la droite = vers −z, le haut = vers −x (match.js, ecranVersJeu)
      const w = W - 2 * m, h = H - 2 * m;
      const px = (z: number) => m + ((BZ - z) / (2 * BZ)) * w, py = (x: number) => m + ((x + BX) / (2 * BX)) * h;
      // (rien n'a bougé d'un demi-pixel : l'image d'avant est la bonne)
      let change = neuf;
      const noter = (k: number, v: number) => { if (vus[k] !== v) { vus[k] = v; change = true; } };
      noter(0, o.cache ? -1 : o.n); noter(1, demi(px(o.bz)) * 4096 + demi(py(o.bx)));
      for (let k = 0; k < o.n; k++) { noter(2 + 3 * k, demi(px(o.z[k]))); noter(3 + 3 * k, demi(py(o.x[k]))); noter(4 + 3 * k, o.e[k] * 2 + o.moi[k]); }
      if (!change) return;
      neuf = false;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      if (o.cache) return; // (25/12, vu de derrière le tireur : elle serait sur le ballon, ou sur ses pieds)
      g.drawImage(fond, 0, 0);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let k = 0; k < o.n; k++) {
        const x = px(o.z[k]), y = py(o.x[k]), noir = o.e[k] === 0;
        if (o.moi[k]) {
          g.beginPath(); g.moveTo(x, y - 5.4); g.lineTo(x + 4.8, y + 3.6); g.lineTo(x - 4.8, y + 3.6); g.closePath();
        } else { g.beginPath(); g.arc(x, y, 3.1, 0, Math.PI * 2); }
        g.fillStyle = noir ? "#000" : "#fff"; g.fill();
        g.strokeStyle = noir ? "#fff" : "rgba(0,0,0,.6)"; g.lineWidth = noir ? 1.3 : 0.8; g.stroke();
      }
      g.beginPath(); g.arc(px(o.bz), py(o.bx), 2, 0, Math.PI * 2);
      g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#000"; g.lineWidth = 1; g.stroke();
    };
    raf = requestAnimationFrame(dessiner);
    return () => { cancelAnimationFrame(raf); taille.disconnect(); };
  }, [match]);

  // ── les boutons ──
  // une touche chargée : la jauge autour du bouton tant qu'il est tenu
  const charger = (q: "tir" | "passe" | "prof" | "centre", ks: number[]) => {
    charge.current = q;
    for (const k of ks) tenir(T, k, true);
  };
  const lacher = (ks: number[]) => {
    charge.current = null;
    for (const k of ks) tenir(T, k, false);
  };

  return (
    <div className={`absolute inset-0 touch-none ${cache ? "jeu-cache opacity-0" : ""}`} onPointerDown={(e) => { e.stopPropagation(); if (cache) match.passer?.(); }}>
      <style>{STYLE_ROSE}</style>
      {/* le stick */}
      {!touches && <div ref={zone} className="pointer-events-auto absolute inset-y-0 left-0 w-[46%] touch-none" onPointerDown={stickBas} onPointerMove={stickBouge} onPointerUp={stickHaut} onPointerCancel={stickHaut} onLostPointerCapture={stickHaut}>
        {/* (14/12, Sabri : « l'analogue, sur l'exemple il était mieux fait ») un socle sombre sans bord, une tête blanche
            bombée (le socle ÷ φ) qui porte le symbole BOLA en creux, et un arc qui montre où tu pousses */}
        <div
          ref={socle}
          className="pointer-events-none absolute h-[20vh] max-h-[100px] min-h-[66px] w-[20vh] min-w-[66px] max-w-[100px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 transition-opacity duration-150 will-change-transform"
          style={{ ...REPOS, background: "radial-gradient(circle, rgba(0,0,0,.42) 0%, rgba(0,0,0,.34) 62%, rgba(0,0,0,.22) 100%)" }}
        >
          <svg ref={arc} viewBox="0 0 100 100" className="absolute -inset-[30%] opacity-0 transition-opacity duration-100" aria-hidden>
            <path d="M 82.5 17.5 A 46 46 0 0 1 82.5 82.5" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M100 50l-4.6-3.4v6.8z" fill="#fff" />
          </svg>
          <div
            ref={tete}
            className="absolute left-1/2 top-1/2 flex items-center justify-center rounded-full"
            style={{
              width: `${100 / PHI}%`, height: `${100 / PHI}%`, marginLeft: `${-50 / PHI}%`, marginTop: `${-50 / PHI}%`,
              background: "radial-gradient(circle at 38% 30%, #ffffff 0%, #f1f1ee 46%, #d6d6d2 100%)",
              boxShadow: "0 5px 14px rgba(0,0,0,.45), inset 0 -3px 5px rgba(0,0,0,.14), inset 0 2px 3px rgba(255,255,255,.9)",
            }}
          >
            {/* (le creux : le symbole trois fois, un reflet clair dessous, une ombre dessus, sans filtre) */}
            <svg viewBox="0 0 512 512" style={{ width: `${100 / PHI}%`, height: `${100 / PHI}%` }} aria-hidden>
              <path d={SYMBOLE} fill="#ffffff" fillRule="evenodd" transform="translate(0 9)" />
              <path d={SYMBOLE} fill="#b9b9b5" fillRule="evenodd" transform="translate(0 -7)" />
              <path d={SYMBOLE} fill="#d5d5d1" fillRule="evenodd" />
            </svg>
          </div>
        </div>
      </div>}

      {/* la mini-carte */}
      {!seul && <canvas ref={carte} className="pointer-events-none absolute left-1/2 h-[19vh] max-h-[92px] -translate-x-1/2" style={{ aspectRatio: `${BZ} / ${BX}`, bottom: bas(2.5) }} />}

      {/* la pause */}
      {!seul && <div
        className="pointer-events-auto absolute flex h-[10.5vh] max-h-[46px] min-h-[34px] w-[10.5vh] min-w-[34px] max-w-[46px] items-center justify-center rounded-full border border-white/40 bg-black/45 text-white"
        style={{ top: "calc(env(safe-area-inset-top) + 2.5vh)", right: u(3) }}
        onPointerDown={(e) => {
          e.stopPropagation();
          relacher(T);
          match.pause();
        }}
      >
        <Icone nom="pause" />
      </div>}

      {/* (23/12) son gardien en main : le gros bouton le fait plonger. L'appui part tout de suite, du côté du stick ; le doigt qui
          glisse ensuite vers le haut ou le bas de l'écran donne le côté */}
      {enMain && <Bouton key="plonger" nom="plonger" mot="Plonger" taille={cote(G)} style={{ right: u(3.5), bottom: bas(9) }} onBas={() => dribbler(T)} onGlisse={(dx, dy) => dribbler(T, dx, dy)} onHaut={() => {}} />}
      {/* le gros bouton, en bas à droite : le sprint, avec ou sans la balle */}
      {!enMain && <Bouton
        key="sprint" nom="sprint"
        mot={attaque ? "Sprint · dribble" : "Sprint · tacle"} touche={attaque ? touches?.dribble : touches?.tacle}
        taille={cote(G)}
        style={{ right: u(3.5), bottom: bas(9) }}
        onBas={() => {
          tenir(T, RT, true);
          if (!enAttaque.current) tenir(T, A, true);
        }}
        autour={attaque && !touches ? <Rose prises={prises} refVue={rose} className={decouvrir ? "jeu-autour jeu-decouvre" : "jeu-autour"} surMontree={() => { prisesMontrees(); setDecouvrir(false); }} /> : undefined}
        onCoup={attaque ? demander : undefined}
        onGlisse={() => {}}
        onHaut={(ms, glisse) => {
          tenir(T, RT, false);
          tenir(T, A, false);
          if (glisse || ms > BREF) return;
          if (!enAttaque.current) { frapperBoutons(T, [B]); return; }
          // (22/12, Sabri : « lorsqu'on clique sur dribble […] des dribbles choisis aléatoirement ») le jeu choisit (sim/dribbles.js)
          dribbler(T);
        }}
      />}
      {enMain ? (
        <>
          <Bouton key="changer" nom="changer" mot="Changer" taille={cote(P)} style={PLACE.gauche} onBas={() => frapperBoutons(T, [LB])} onHaut={() => {}} />
          <Bouton key="sortir" nom="sortir" mot="Sortir" taille={cote(M)} style={PLACE.haut} onBas={() => tenir(T, Y, true)} onHaut={() => tenir(T, Y, false)} />
        </>
      ) : attaque ? (
        <>
          {!seul && <><Bouton
            key="passe" nom="passe" mot="Passe" taille={cote(P)} attendre anneau={anneauPasse}
            style={PLACE.gauche}
            onBas={(g) => charger("passe", g === "haut" ? [X] : [A])}
            onHaut={() => lacher([A, X])}
          />
          <Bouton
            key="centre" nom="centre" mot="Centre" taille={cote(P)} anneau={anneauCentre}
            style={PLACE.mi}
            onBas={() => charger("centre", [X])}
            onHaut={() => lacher([X])}
          />
          <Bouton
            key="prof" nom="profondeur" mot="Profondeur" taille={cote(P)} attendre anneau={anneauProf}
            style={PLACE.biais}
            onBas={(g) => charger("prof", g === "haut" ? [LB, Y] : [Y])}
            onHaut={() => lacher([Y, LB])}
          /></>}
          <Bouton
            key="tir" nom="tir" mot="Tir" touche={touches?.tir} taille={cote(M)} anneau={anneauTir}
            style={PLACE.haut}
            // (15/12, Sabri : « au niveau du bouton, on voit les directions ») tenu, le doigt glissé vise : la flèche
            // autour du bouton montre où part la frappe, le jeu choisit le geste (enroulée, à ras de terre, en force)
            onBas={() => charger("tir", [B])}
            onVise={(x, y, on) => viserTir(T, x, y, on)}
            onHaut={() => lacher([B, LB, RB])}
          />
        </>
      ) : (
        <>
          {!seul && <><Bouton key="changer" nom="changer" mot="Changer" taille={cote(P)} style={PLACE.gauche} onBas={() => frapperBoutons(T, [LB])} onHaut={() => {}} />
          {/* (sa place ne bouge pas : celle du gardien, à côté, reste vide tant que l'autre équipe n'approche pas) */}
          <Bouton key="renfort" nom="renfort" mot="Renfort" taille={cote(P)} style={PLACE.mi} onBas={() => tenir(T, RB, true)} onHaut={() => tenir(T, RB, false)} />
          {gardien && <Bouton key="gardien" nom="gardien" mot="Gardien" taille={cote(P)} style={PLACE.biais} onBas={() => frapperBoutons(T, [R3])} onHaut={() => {}} />}</>}
          <Bouton key="glisser" nom="glisser" mot="Glisser" touche={touches?.glisser} taille={cote(M)} style={PLACE.haut} onBas={() => frapperBoutons(T, [X])} onHaut={() => {}} />
        </>
      )}
    </div>
  );
});
