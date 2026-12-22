"use client";

// L'écran des compositions de Bola 27 (22/12/2026). Bola, au téléphone : « la possibilité de voir la composition des gars,
// de l'équipe et tout », « un ou 2 joueurs sur le banc, avec lesquels on peut faire un changement », « on peut changer
// peut-être aussi des compositions ». On l'ouvre du salon, de la pause et de la mi-temps.
//
//   le terrain   les cinq cartes à leur place, l'équipe attaque vers la droite (vers le haut sur un écran tenu droit)
//   le banc      les deux remplaçants, à côté
//   à droite     le dispositif (quatre dessins) et le plan ; ou, une carte touchée, cette carte en grand
//
// Échanger deux joueurs : toucher l'un puis l'autre, ou faire glisser l'un sur l'autre. Un remplaçant entre, deux joueurs
// changent de poste, le gardien aussi. Sous chaque carte, le souffle qui lui reste. L'équipe d'en face se regarde, elle ne se
// touche pas. Les ordres partent au moteur (match.ordre, lib/jeu/sim/effectif.js) ; l'écran relit la composition à
// chaque fois (match.compo), rien n'est gardé ici. Pas de texte d'aide.

import { useContext, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as EvenementPointeur } from "react";
import { BolaCard } from "@/components/sfl/bola-card";
import { cn } from "@/lib/utils";
import { CLASSE_SCORE } from "@/lib/jeu/police.js";
import { DISPOSITIFS, ORDRE_DISPOSITIFS, ORDRE_PLANS, PLANS } from "@/lib/jeu/sim/tactique.js";
import { CarteJoueur, LAffiche, type FicheJoueur, type Portrait } from "./diffusion";

type Dispositif = keyof typeof DISPOSITIFS;
type Plan = keyof typeof PLANS;
export type Compo = { dispositif: Dispositif; plan: Plan; joueurs: (FicheJoueur & { i: number; souffle: number })[] };
export type Ordre = { changement: [number, number] } | { dispositif: Dispositif } | { plan: Plan } | { pret: true };
export type MatchCompo = { compo: (e: number) => Compo | null; ordre: (o: Ordre, e?: number) => void; portrait: Portrait };

/** Où se tiennent G D L R A dans chaque dispositif : l'avancée (0 : son but, 1 : devant) et la largeur (0 : sa gauche). */
const PLACES: Record<Dispositif, [number, number][]> = {
  losange: [[0, 0.5], [0.33, 0.5], [0.64, 0], [0.64, 1], [1, 0.5]],
  carre: [[0, 0.5], [0.42, 0], [0.96, 0], [0.42, 1], [0.96, 1]],
  trois: [[0, 0.5], [0.36, 0.5], [0.52, 0], [0.52, 1], [1, 0.5]],
  deux: [[0, 0.5], [0.34, 0.5], [0.98, 0], [0.67, 0.5], [0.98, 1]],
};

/** La carte de l'app est au nombre d'or ; sous 70 px de large, c'est sa pastille, carrée. */
const hauteur = (c: number) => (c < 70 ? c : c * 1.618);
/** Sous la carte : le nom et le souffle (à partir de 100 px, le nom est déjà sur la carte). */
const sous = (c: number) => (c < 100 ? 23 : 11);

/** Le plan de l'écran pour un tableau de L × H : la largeur des cartes, le terrain, et le centre des sept places. */
function plan(L: number, H: number, dispositif: Dispositif) {
  const large = L > H;
  let c = 150;
  // la plus grande carte qui laisse tenir deux rangs dans la largeur du terrain et quatre dans sa longueur, banc à part
  for (; c > 56; c -= 2) {
    const h = hauteur(c) + sous(c) + 6;
    if (large ? 2 * h <= H && 4.1 * (c + 8) <= L - c - 30 : 4.1 * h <= H - h - 20 && 3 * (c + 8) <= L) break;
  }
  const h = hauteur(c) + sous(c);
  const T = large ? { x: c + 30, y: 0, l: L - c - 30, h: H } : { x: 0, y: 0, l: L, h: H - h - 24 };
  const centres = PLACES[dispositif].map(([a, v]) => {
    const u = 6 + (large ? c : h) / 2, w = 4 + (large ? h : c) / 2;
    return large
      ? { x: T.x + u + a * (T.l - 2 * u), y: T.y + w + v * (T.h - 2 * w) }
      : { x: T.x + w + v * (T.l - 2 * w), y: T.y + T.h - u - a * (T.h - 2 * u) };
  });
  for (const s of [-0.5, 0.5]) centres.push(large ? { x: c / 2 + 4, y: H / 2 + s * (h + 10) } : { x: L / 2 + s * (c + 34), y: H - h / 2 });
  return { large, c, h, T, centres };
}

/** Le terrain, en traits fins. */
function Terrain({ x, y, l, h, large }: { x: number; y: number; l: number; h: number; large: boolean }) {
  const [a, b] = large ? [l, h] : [h, l];
  return (
    <svg className="pointer-events-none absolute" style={{ left: x, top: y }} width={l} height={h} viewBox={`0 0 ${l} ${h}`} fill="none" stroke="currentColor" strokeOpacity={0.3} strokeWidth={1.5} aria-hidden>
      <g transform={large ? undefined : `translate(0 ${h}) rotate(-90)`}>
        <rect x={0.75} y={0.75} width={a - 1.5} height={b - 1.5} rx={14} fill="currentColor" fillOpacity={0.05} />
        <path d={`M${a / 2} 0V${b}`} />
        <circle cx={a / 2} cy={b / 2} r={b * 0.16} />
        <path d={`M0 ${b * 0.2}A${b * 0.3} ${b * 0.3} 0 0 1 0 ${b * 0.8}M${a} ${b * 0.2}A${b * 0.3} ${b * 0.3} 0 0 0 ${a} ${b * 0.8}`} />
      </g>
    </svg>
  );
}

/** Un dispositif en petit : cinq points sur un terrain. */
function Dessin({ d }: { d: Dispositif }) {
  return (
    <svg viewBox="0 0 60 36" className="h-9 w-[60px] portrait:h-[30px] portrait:w-[50px]" fill="currentColor" aria-hidden>
      <rect x={0.75} y={0.75} width={58.5} height={34.5} rx={5} fill="none" stroke="currentColor" strokeOpacity={0.35} />
      <path d="M30 1v34" stroke="currentColor" strokeOpacity={0.35} />
      {PLACES[d].map(([a, v], k) => (
        <circle key={k} cx={7 + a * 46} cy={8 + v * 20} r={k ? 3.2 : 2.2} fillOpacity={k ? 1 : 0.55} />
      ))}
    </svg>
  );
}

const Souffle = ({ v, className }: { v: number; className?: string }) => (
  <span className={cn("block h-[3px] overflow-hidden rounded-full bg-white/25", className)}>
    <span className="block h-full rounded-full bg-white transition-[width] duration-500" style={{ width: `${Math.round(v * 100)}%` }} />
  </span>
);

export function EcranCompos({ match, camp, charge, onAutres, onFermer }: { match: MatchCompo; camp: number; /** les équipes changent : où en est le chargement (0 à 1) */ charge: number | null; onAutres: (() => void) | null; onFermer: () => void }) {
  const E = useContext(LAffiche).equipes;
  const [cote, setCote] = useState(camp);
  const [choisi, setChoisi] = useState<number | null>(null); // l'identité (0 à 6) de la carte touchée
  const [glisse, setGlisse] = useState<{ i: number; dx: number; dy: number } | null>(null);
  const depart = useRef<{ i: number; x: number; y: number; loin: boolean } | null>(null);
  const glissee = useRef(false); // (après un glissé, le navigateur envoie aussi un clic : il ne choisit pas la carte)
  const tableau = useRef<HTMLDivElement>(null);
  const [taille, setTaille] = useState<[number, number] | null>(null);
  useLayoutEffect(() => {
    const el = tableau.current;
    if (!el) return;
    const voir = () => setTaille([el.clientWidth, el.clientHeight]);
    const o = new ResizeObserver(voir);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  // Échap ferme cet écran, sans lever la pause du match
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onFermer();
    };
    addEventListener("keydown", touche, true);
    return () => removeEventListener("keydown", touche, true);
  }, [onFermer]);

  const C = match.compo(cote);
  if (!C) return null;
  const mienne = cote === camp && charge == null;
  const P = taille && plan(taille[0], taille[1], C.dispositif);
  const place = (i: number) => C.joueurs.findIndex((q) => q.i === i);
  const elu = choisi == null ? null : C.joueurs[place(choisi)] ?? null;
  const moyenne = (e: number) => {
    const c = match.compo(e);
    return c ? Math.round(c.joueurs.slice(0, 5).reduce((s, p) => s + p.note, 0) / 5) : null;
  };
  /** Les joueurs des places a et b échangent (pas deux remplaçants entre eux). */
  const echanger = (a: number, b: number) => {
    setChoisi(null);
    if (mienne && a !== b && (a < 5 || b < 5)) match.ordre({ changement: [a, b] }, camp);
  };
  const toucher = (i: number) => {
    if (choisi == null || !mienne) setChoisi(choisi === i ? null : i);
    else if (choisi === i) setChoisi(null);
    else if (place(choisi) > 4 && place(i) > 4) setChoisi(i);
    else echanger(place(choisi), place(i));
  };
  const poser = (e: EvenementPointeur<HTMLButtonElement>, i: number) => {
    if (!mienne) return;
    depart.current = { i, x: e.clientX, y: e.clientY, loin: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const bouger = (e: EvenementPointeur) => {
    const d = depart.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.loin && Math.hypot(dx, dy) < 9) return;
    d.loin = true;
    setGlisse({ i: d.i, dx, dy });
  };
  const lacher = (e: EvenementPointeur) => {
    const d = depart.current;
    depart.current = null;
    if (!d?.loin || !P) return;
    const a = place(d.i), x = P.centres[a].x + e.clientX - d.x, y = P.centres[a].y + e.clientY - d.y;
    const loin = P.centres.map((q) => Math.hypot(q.x - x, q.y - y)), b = loin.indexOf(Math.min(...loin));
    setGlisse(null);
    if (loin[b] < P.c * 0.85) echanger(a, b);
  };

  return (
    <div
      className="compo absolute inset-0 z-[5] flex flex-col gap-2.5 bg-[#05070a]/85 backdrop-blur-md"
      style={{ padding: "calc(env(safe-area-inset-top) + 12px) max(16px,env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 12px) max(16px,env(safe-area-inset-left))" }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex shrink-0 items-center gap-2">
        <div className="flex rounded-full bg-white/10 p-[3px]">
          {[camp, 1 - camp].map((e) => (
            <button
              key={e}
              aria-pressed={cote === e}
              onClick={() => {
                setCote(e);
                setChoisi(null);
              }}
              className={cn("flex h-9 items-center gap-2 rounded-full px-3.5 text-[14px] font-semibold", cote === e ? "bg-white text-black" : "text-white/75")}
            >
              <span className={cn("h-2.5 w-2.5 rounded-full border", cote === e ? "border-black/40" : "border-white/60")} style={{ background: E[e].fond }} />
              {E[e].nom}
              <span className={cn("text-[15px] leading-none tabular-nums", CLASSE_SCORE)}>{moyenne(e)}</span>
            </button>
          ))}
        </div>
        <span className="flex-1" />
        {onAutres && (
          <button disabled={charge != null} onClick={onAutres} aria-label="Autres équipes" className="flex h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-white/10 px-4 text-[14px] font-semibold tabular-nums text-white disabled:opacity-60 portrait:px-3">
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 7h3.200c1.600 0 3 .8 3.900 2.100l2.300 3.800A4.500 4.500 0 0 0 17.200 15H20M4 17h3.200c1.200 0 2.200-.4 3-1.200M13.800 8.200c.8-.8 1.900-1.200 3.100-1.200H20M17.500 4.500 20 7l-2.500 2.500M17.500 12.500 20 15l-2.500 2.500" />
            </svg>
            {charge != null ? `${Math.round(charge * 100)} %` : <span className="max-sm:portrait:hidden">Autres équipes</span>}
          </button>
        )}
        <button onClick={onFermer} aria-label="Fermer" className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-white/10">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row landscape:gap-5">
        <div ref={tableau} className={cn("relative min-h-0 min-w-0 flex-1 transition-opacity", charge != null && "opacity-40")}>
          {P && <Terrain {...P.T} large={P.large} />}
          {P &&
            C.joueurs.map((J, k) => {
              const { x, y } = P.centres[k], tire = glisse?.i === J.i ? glisse : null, vu = choisi === J.i;
              return (
                <button
                  key={`${cote}:${J.i}`}
                  aria-label={`${J.nom}, ${J.poste}, ${J.note}`}
                  aria-pressed={vu}
                  onPointerDown={(e) => poser(e, J.i)}
                  onPointerMove={bouger}
                  onPointerUp={(e) => {
                    glissee.current = !!depart.current?.loin;
                    lacher(e);
                  }}
                  onPointerCancel={() => {
                    depart.current = null;
                    setGlisse(null);
                  }}
                  onClick={() => {
                    if (!glissee.current) toucher(J.i);
                    glissee.current = false;
                  }}
                  className={cn("compo-carte absolute left-0 top-0 touch-none", tire ? "z-20" : cn("z-10", mienne && "compo-glisse"))}
                  style={{ width: P.c, transform: `translate(${x - P.c / 2 + (tire?.dx ?? 0)}px, ${y - P.h / 2 + (tire?.dy ?? 0)}px)${tire ? " scale(1.08)" : ""}` }}
                >
                  <span className={cn("block transition-shadow", vu && "[box-shadow:0_0_0_3px_#fff,0_10px_30px_rgba(0,0,0,.5)]")} style={{ borderRadius: P.c * 0.09 }}>
                    <BolaCard name={J.nom} username={J.nom} position={J.poste} overall={J.note} stats={J.stats} numero={J.numero} photo={match.portrait(J)} size={P.c / 254} />
                  </span>
                  {P.c < 100 && <span className="mt-1 block truncate text-center text-[11px] font-semibold leading-[13px]">{J.nom}</span>}
                  <Souffle v={J.souffle} className={cn("mx-auto w-3/4", P.c < 100 ? "mt-[3px]" : "mt-2")} />
                </button>
              );
            })}
        </div>

        <div className="flex shrink-0 flex-col items-stretch justify-center gap-3 portrait:h-[132px] portrait:flex-row portrait:items-center landscape:w-[178px] lg:landscape:w-[240px]">
          {elu ? (
            <Fiche key={`${cote}:${elu.i}`} J={elu} gardien={place(elu.i) === 0} photo={match.portrait(elu)} />
          ) : mienne ? (
            <>
              <div className="grid grid-cols-2 gap-2 portrait:flex-1">
                {(ORDRE_DISPOSITIFS as Dispositif[]).map((d) => (
                  <button
                    key={d}
                    aria-pressed={C.dispositif === d}
                    onClick={() => match.ordre({ dispositif: d }, camp)}
                    className={cn("flex flex-col items-center gap-1 rounded-2xl py-2 text-[13px] font-bold tabular-nums leading-none portrait:py-[7px] portrait:text-[12px]", C.dispositif === d ? "bg-white text-black" : "bg-white/10 text-white")}
                  >
                    <Dessin d={d} />
                    {DISPOSITIFS[d].nom}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-1.5 portrait:w-[112px]">
                {(ORDRE_PLANS as Plan[]).map((p) => (
                  <button
                    key={p}
                    aria-pressed={C.plan === p}
                    onClick={() => match.ordre({ plan: p }, camp)}
                    className={cn("h-9 rounded-full text-[13px] font-semibold", C.plan === p ? "bg-white text-black" : "bg-white/10 text-white")}
                  >
                    {PLANS[p].nom}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 text-center portrait:mx-auto">
              <Dessin d={C.dispositif} />
              <span className={cn("text-[34px] leading-none tabular-nums", CLASSE_SCORE)}>{DISPOSITIFS[C.dispositif].nom}</span>
              <span className="text-[13px] font-semibold text-white/70">{PLANS[C.plan].nom}</span>
            </div>
          )}
        </div>
      </div>
      <style>{`
        .compo { animation: compo-voile .25s ease-out both; }
        @keyframes compo-voile { from { opacity: 0 } to { opacity: 1 } }
        .compo-glisse { transition: transform .42s cubic-bezier(.2,.9,.3,1.08); }
        @media (prefers-reduced-motion: reduce) { .compo { animation: none } .compo-glisse { transition: none } }
      `}</style>
    </div>
  );
}

/**
 * La carte touchée, en grand : la vraie carte avec ses six chiffres, son tempérament, son souffle. Sur un écran tenu droit la
 * place manque pour elle : une petite carte, et les six chiffres écrits à côté.
 */
function Fiche({ J, gardien, photo }: { J: FicheJoueur & { souffle: number }; gardien: boolean; photo: string | null }) {
  const boite = useRef<HTMLDivElement>(null);
  const [l, setL] = useState(0);
  useLayoutEffect(() => {
    const el = boite.current;
    if (el) setL(Math.floor(Math.min(el.clientWidth, el.clientHeight < 200 ? el.clientHeight / 1.618 : (el.clientHeight - 26) / 1.618, 240)));
  }, []);
  const complete = l >= 160; // (en dessous, la carte n'écrit pas ses chiffres)
  return (
    <div ref={boite} className="flex h-full w-full flex-col items-center justify-center gap-2 portrait:flex-row portrait:gap-5">
      {l > 0 && <CarteJoueur P={J} photo={photo} largeur={l} depart="droite" />}
      <span className={cn("flex", complete ? "items-center gap-3" : "flex-col items-stretch gap-3")} style={{ width: l > 0 ? Math.max(l, complete ? 0 : 200) : undefined }}>
        <span className="text-[13px] font-bold leading-none">{gardien ? "Gardien" : J.temperament}</span>
        {!complete && (
          <span className="grid grid-cols-3 gap-x-4 gap-y-1.5 text-[13px] leading-none tabular-nums">
            {Object.entries(J.stats).map(([cle, v]) => (
              <span key={cle} className="flex justify-between"><span className="text-white/55">{cle.toLowerCase()}</span><b>{v}</b></span>
            ))}
          </span>
        )}
        <Souffle v={J.souffle} className={complete ? "flex-1" : undefined} />
      </span>
    </div>
  );
}
