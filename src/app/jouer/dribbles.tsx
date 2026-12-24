"use client";

// L'écran « Dribbles » de Bola 27 (24/12/2026). Bola, au téléphone : « les dribbles, tu peux en rajouter d'autres […] À un moment
// donné, tu m'avais dit Sombrero, j'ai jamais vu comment faire ». On l'ouvre du salon et de la pause.
//
//   au milieu   le terrain : ton joueur fait le dribble devant un défenseur, en boucle, une fois sur deux au ralenti (rendu/ecole-vue.js)
//   à droite    le bouton Sprint du match, en grand (tactile.tsx), et les quatre dribbles de ses quatre directions, écrits autour ; un
//               pouce y fait le geste au moment où ton joueur le reçoit. Le tien aussi : glisser montre celui de cette direction,
//               toucher en montre un que le jeu choisit, comme en match. Au clavier et à la manette, les touches sont dessous
//   à gauche    tous les dribbles, par famille ; en toucher un le met dans la direction allumée (entrees/prises.js)
//
// Debout : le terrain en haut, le bouton dessous, la liste en bas. Un match en pause reste à l'écran, sans démonstration : le pouce
// recommence alors tout seul. Pas de texte d'aide.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { CLASSE_SCORE } from "@/lib/jeu/police.js";
import { DRIBBLES, SENS, poserPrise, prisesSues, sensDe, titreDe } from "@/lib/jeu/entrees/prises.js";
import { Bouton, Rose, STYLE_ROSE, usePrises, type Sens } from "./tactile";
import { Boutons, type Appareil } from "./touches";

type Zone = { x: number; y: number; l: number; h: number };
export type VueEcole = { nom: string; n: number; coup: boolean; noir: boolean } | null;
/** (rendu/ecole-vue.js) montre ce dribble dans la part libre de l'écran ; null : le salon revient ; faux : un match est là, pas de démonstration */
export type MatchDribbles = { ecole: (nom: string | null, zone?: Zone) => boolean };

const VERS: Record<Sens, { x: number; y: number; deg: number; stick: string; touche: string }> = {
  haut: { x: 0, y: -1, deg: -90, stick: "↑", touche: "I" },
  droite: { x: 1, y: 0, deg: 0, stick: "→", touche: "L" },
  bas: { x: 0, y: 1, deg: 90, stick: "↓", touche: "K" },
  gauche: { x: -1, y: 0, deg: 180, stick: "←", touche: "J" },
};
const CODES: Record<string, Sens> = { KeyI: "haut", KeyL: "droite", KeyK: "bas", KeyJ: "gauche", ArrowUp: "haut", ArrowRight: "droite", ArrowDown: "bas", ArrowLeft: "gauche" };
const TOUCHER = 240; // ms : au-delà, le bouton était tenu (en match : un sprint), pas touché

const Pointe = ({ sens }: { sens: Sens }) => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(${VERS[sens].deg}deg)` }} aria-label={sens}>
    <path d="M9 5.500l6.500 6.500L9 18.500" />
  </svg>
);

export function EcranDribbles({ match, vue, appareil, onFermer }: { match: MatchDribbles; vue: VueEcole; /** null : au doigt */ appareil: Appareil | null; onFermer: () => void }) {
  const prises = usePrises();
  // ce qu'on regarde : un dribble, et la direction qui le porte ; aucune : celui que le jeu a choisi (hasard), ou un autre de la liste
  const [vu, setVu] = useState<{ nom: string; sens: Sens | null; hasard: boolean }>(() => ({ nom: prises.haut, sens: "haut", hasard: false }));
  const racine = useRef<HTMLDivElement>(null), libre = useRef<HTMLDivElement>(null), liste = useRef<HTMLUListElement>(null);
  const [zone, setZone] = useState<Zone | null>(null);
  useLayoutEffect(() => {
    const R = racine.current, F = libre.current;
    if (!R || !F) return;
    const mesurer = () => {
      const r = R.getBoundingClientRect(), f = F.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setZone({ x: (f.left - r.left) / r.width, y: (f.top - r.top) / r.height, l: f.width / r.width, h: f.height / r.height });
    };
    const o = new ResizeObserver(mesurer);
    o.observe(R);
    o.observe(F);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (zone) match.ecole(vu.nom, zone);
  }, [match, vu.nom, zone]);
  useEffect(() => () => void match.ecole(null), [match]);

  const vers = useCallback((s: Sens) => { prisesSues(); setVu({ nom: prises[s], sens: s, hasard: false }); }, [prises]);
  const choisir = (nom: string) => {
    if (vu.sens) poserPrise(vu.sens, nom);
    setVu({ nom, sens: vu.sens, hasard: false });
  };
  const hasard = useCallback(() => {
    const autres = DRIBBLES.filter((d) => d.nom !== vu.nom);
    setVu({ nom: autres[Math.floor(Math.random() * autres.length)].nom, sens: null, hasard: true });
  }, [vu.nom]);
  // Échap ferme cet écran, sans lever la pause du match ; I J K L et les flèches donnent les directions ; U, touché seul, comme en match :
  // le hasard (les touches relâchées vont aussi au jeu : une flèche tenue en ouvrant cet écran n'y reste pas enfoncée)
  const seul = useRef(false);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const u = e.code === "KeyU";
      if (e.key !== "Escape" && !u && !CODES[e.code]) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (u) { if (!e.repeat) seul.current = true; return; }
      seul.current = false;
      if (e.key === "Escape") onFermer();
      else vers(CODES[e.code]);
    };
    const lache = (e: KeyboardEvent) => {
      if (e.code !== "KeyU" || !seul.current) return;
      seul.current = false;
      hasard();
    };
    addEventListener("keydown", touche, true);
    addEventListener("keyup", lache, true);
    return () => { removeEventListener("keydown", touche, true); removeEventListener("keyup", lache, true); };
  }, [onFermer, vers, hasard]);
  // la ligne allumée reste en vue
  useEffect(() => {
    const L = liste.current, li = L?.querySelector<HTMLElement>("[data-vu]");
    if (!L || !li) return;
    const y = li.offsetTop, h = li.offsetHeight, marge = 34;
    if (y < L.scrollTop + marge) L.scrollTo({ top: y - marge, behavior: "smooth" });
    else if (y + h > L.scrollTop + L.clientHeight - marge) L.scrollTo({ top: y + h - L.clientHeight + marge, behavior: "smooth" });
  }, [vu.nom]);

  const sens = vu.sens ? VERS[vu.sens] : null;
  const coup = !!vue?.coup && vue.nom === vu.nom && (!!sens || vu.hasard);
  return (
    <div
      ref={racine}
      className="drib absolute inset-0 z-[5] flex portrait:flex-col"
      style={{ padding: "calc(env(safe-area-inset-top) + 12px) max(16px,env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 12px) max(16px,env(safe-area-inset-left))" }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <style>{STYLE_ROSE + STYLE}</style>
      <div className="pointer-events-none absolute inset-0 bg-[#05070a] transition-opacity duration-150" style={{ opacity: vue ? (vue.noir ? 1 : 0) : 0.55 }} />
      <div className="drib-voile pointer-events-none absolute inset-0" />

      <ul ref={liste} className="drib-liste relative min-h-0 overflow-y-auto overscroll-contain landscape:-my-3 landscape:w-[clamp(172px,21vw,248px)] landscape:shrink-0 landscape:py-6 portrait:order-3 portrait:grid portrait:flex-1 portrait:grid-cols-2 portrait:content-start portrait:gap-x-2 portrait:py-4 sm:portrait:grid-cols-3">
        {DRIBBLES.map((d, k) => {
          const s = (SENS as Sens[]).find((x) => prises[x] === d.nom), ici = d.nom === vu.nom;
          return (
            <li key={d.nom} data-vu={ici ? "" : undefined} className={cn(k > 0 && DRIBBLES[k - 1].famille !== d.famille && "landscape:mt-3")}>
              <button aria-pressed={ici} onClick={() => choisir(d.nom)} className={cn("flex h-10 w-full items-center justify-between gap-2 whitespace-nowrap rounded-full pl-4 pr-3 text-left text-[14px] font-semibold lg:text-[15.5px]", ici ? "bg-white text-black" : s ? "text-white" : "text-white/70")}>
                {d.titre}
                {s && <Pointe sens={s} />}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="relative flex min-w-0 flex-1 flex-col items-center portrait:order-1 portrait:flex-none portrait:basis-[46%]">
        <h2 key={vu.nom} className={cn("drib-nom shrink-0 text-center uppercase leading-[0.95] text-white landscape:text-[clamp(26px,8.4vh,62px)] portrait:max-w-[78%] portrait:text-[clamp(30px,4.6vh,54px)]", CLASSE_SCORE)}>{titreDe(vu.nom)}</h2>
        <div ref={libre} className="min-h-0 w-full flex-1" />
      </div>

      <div className="drib-tour relative flex shrink-0 flex-col items-center justify-center portrait:order-2 portrait:self-center">
        <div className="relative aspect-square w-[var(--b)]">
          <Bouton
            nom="sprint"
            mot=""
            taille="100%"
            style={{ left: 0, top: 0 }}
            autour={<Rose prises={prises} choix={vu.sens} toucher={vers} />}
            onBas={() => {}}
            onCoup={(dx, dy) => vers(sensDe(dx, dy) as Sens)}
            onHaut={(ms, glisse) => {
              if (!glisse && ms < TOUCHER) hasard();
            }}
          />
          {(sens || vu.hasard) && (
            <span
              key={`${vu.nom}:${vu.sens}`}
              className="drib-pouce pointer-events-none absolute"
              data-coup={coup ? "" : undefined}
              data-seul={vue ? undefined : ""}
              style={{ ["--dx" as string]: `${(sens?.x ?? 0) * 92}%`, ["--dy" as string]: `${(sens?.y ?? 0) * 92}%` }}
            />
          )}
        </div>
        <span className="mt-[calc(var(--b)*.055+26px)] flex h-[30px] items-center gap-1.5 text-[13px] font-semibold leading-none text-white">
          {!appareil ? "Sprint" : <Boutons texte={appareil === "clavier" ? (sens ? `U + ${sens.touche}` : "U") : sens ? `R3 + RS ${sens.stick}` : "R3"} appareil={appareil} />}
        </span>
      </div>

      <button onClick={onFermer} aria-label="Fermer" className="absolute z-[1] right-[max(16px,env(safe-area-inset-right))] top-[calc(env(safe-area-inset-top)+12px)] flex h-[42px] w-[42px] items-center justify-center rounded-full bg-black/45">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}

// Le bouton est au tiers de la hauteur ; les noms autour débordent de 26 px au plus. Le pouce : il se pose, il pousse, il attend, il s'en va.
const STYLE = `
.drib { --b: min(34vh, 17vw, 210px); animation: drib .25s ease-out both; }
.drib-tour { width: calc(var(--b) + 76px); }
.drib-voile { background: linear-gradient(90deg, rgba(5,7,10,.93) 0%, rgba(5,7,10,.8) 17%, rgba(5,7,10,0) 38%, rgba(5,7,10,0) 62%, rgba(5,7,10,.72) 80%, rgba(5,7,10,.86) 100%), linear-gradient(180deg, rgba(5,7,10,.62) 0%, rgba(5,7,10,0) 30%); }
.drib-liste { scrollbar-width: none; -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 26px, #000 calc(100% - 34px), transparent 100%); mask-image: linear-gradient(180deg, transparent 0, #000 26px, #000 calc(100% - 34px), transparent 100%); }
.drib-liste::-webkit-scrollbar { display: none; }
.drib-nom { text-shadow: 0 2px 14px rgba(0,0,0,.55); animation: drib-nom .28s cubic-bezier(.2,.8,.3,1) both; }
.drib-pouce { left: 31%; top: 31%; width: 38%; height: 38%; border-radius: 50%; opacity: 0; background: radial-gradient(circle at 50% 36%, #fff 0%, rgba(255,255,255,.86) 52%, rgba(255,255,255,.62) 100%); box-shadow: 0 5px 18px rgba(0,0,0,.5); transition: opacity .3s ease; }
.drib-pouce[data-coup] { opacity: 1; animation: drib-pouce .36s cubic-bezier(.3,0,.2,1) both; }
.drib-pouce[data-seul] { animation: drib-seul 2.2s cubic-bezier(.3,0,.2,1) infinite; }
@media (orientation: portrait) {
  .drib { --b: min(33vw, 16.5vh, 210px); }
  .drib-tour { padding-top: 26px; }
  .drib-voile { background: linear-gradient(0deg, rgba(5,7,10,.96) 0%, rgba(5,7,10,.88) 40%, rgba(5,7,10,0) 60%), linear-gradient(180deg, rgba(5,7,10,.62) 0%, rgba(5,7,10,0) 24%); }
}
@keyframes drib { from { opacity: 0 } to { opacity: 1 } }
@keyframes drib-nom { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
@keyframes drib-pouce { 0% { opacity: 0; transform: scale(1.35) } 34%, 46% { opacity: 1; transform: scale(1) } 100% { opacity: 1; transform: translate(var(--dx), var(--dy)) } }
@keyframes drib-seul { 0%, 20% { opacity: 0; transform: scale(1.35) } 28%, 32% { opacity: 1; transform: scale(1) } 40%, 62% { opacity: 1; transform: translate(var(--dx), var(--dy)) } 76%, 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) } }
@media (prefers-reduced-motion: reduce) { .drib, .drib-nom { animation: none } .drib-pouce[data-coup], .drib-pouce[data-seul] { animation: none; opacity: 1; transform: translate(var(--dx), var(--dy)); } }
`;
