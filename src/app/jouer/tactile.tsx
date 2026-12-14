"use client";

// Les commandes tactiles de Bola 27 en paysage (14/12, demande de Sabri) : un stick à gauche, des boutons ronds à
// droite qui changent selon qu'on a la balle ou non, une mini-carte en bas. Chaque bouton porte une icône et, dessous,
// son nom en un ou deux mots (sa demande : « des icônes qui montrent à quoi servent les touches, et en bas quelques
// mots »). La logique est dans src/lib/jeu/entrees/tactile.js : ici on ne fait que tenir ou lâcher des touches de
// manette. Noir et blanc, comme le reste du jeu ; le dessin des boutons et des icônes est le nôtre.
//
//   avec la balle   Passe (✕ ; glissé vers le haut : lobée)      Tir (○ ; vers le haut : piqué ; de côté : enroulée)
//                   Profondeur (△ ; vers le haut : lobée)         Sprint (R2 ; glissé : un dribble ; deux fois : roulette)
//   sans la balle   Changer (L1)   Renfort (R1 tenu)   Glisser (□)   Sprint (R2 + ✕ tenus : il presse ; touché : ○)

import { useEffect, useRef, type PointerEvent as EvenementPointeur, type ReactNode } from "react";
import { tenir, frapperBoutons, gesteVers, roulette, pousser, relacher } from "@/lib/jeu/entrees/tactile.js";
import { BX, BZ } from "@/lib/jeu/sim/constantes.js";

export type EtatTactile = {
  actif: boolean;
  stick: { x: number; y: number };
};
export type CarteJeu = { n: number; x: Float32Array; z: Float32Array; e: Uint8Array; g: Uint8Array; moi: Uint8Array; bx: number; bz: number };
export type MatchTactile = {
  tactile: EtatTactile;
  carte: (o: CarteJeu) => CarteJeu;
  jaugeTactile: () => number;
  pause: () => void;
};

// les boutons de la manette (entrees/commande.js, BOUTONS)
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, RT = 7;
const ATTENTE = 60;    // ms : le temps laissé à un glissé pour se déclarer avant que la touche parte
const GLISSE = 16;     // px : au-delà, c'est un glissé
const BREF = 190;      // ms : en dessous, un toucher
// le socle du stick au repos (son centre)
const REPOS = { left: "calc(env(safe-area-inset-left) + 22vh)", top: "70%" };
const DOUBLE = 340;    // ms : deux touchers font la roulette

// ── les icônes (traits blancs, 24 × 24) ──
const trait = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
function Icone({ nom }: { nom: string }) {
  const corps: Record<string, ReactNode> = {
    // un ballon et sa course droite vers un pied
    passe: (
      <>
        <circle cx="5.5" cy="16.5" r="2.6" {...trait} />
        <path d="M10 13.5 19.5 6.5M14.5 6h5.2v5.2" {...trait} />
      </>
    ),
    // la passe qui traverse la ligne des défenseurs
    profondeur: (
      <>
        <path d="M3.5 18.5 8 15.2M10.6 13.3l3-2.2M16.2 9.2l4.3-3.2" {...trait} />
        <path d="M15.3 5.5h5.2v5.2" {...trait} />
        <path d="M5 6.5l5 5M10 6.5l-5 5" {...trait} strokeWidth={1.5} />
      </>
    ),
    // le but et le ballon qui y entre
    tir: (
      <>
        <path d="M3 18.5V6.2h18v12.3" {...trait} />
        <path d="M7.5 6.2v3.3M12 6.2v3.3M16.5 6.2v3.3M3 9.5h18" {...trait} strokeWidth={1.1} opacity={0.6} />
        <circle cx="12" cy="15.3" r="3" {...trait} />
      </>
    ),
    // deux chevrons : il accélère
    sprint: <path d="M4.5 6l6 6-6 6M12.5 6l6 6-6 6" {...trait} strokeWidth={2.3} />,
    // deux flèches qui tournent autour d'un joueur
    changer: (
      <>
        <path d="M5 10.2A7.2 7.2 0 0 1 18.3 8M19 13.8A7.2 7.2 0 0 1 5.7 16" {...trait} />
        <path d="M18.8 4.3v3.9h-3.9M5.2 19.7v-3.9h3.9" {...trait} />
        <circle cx="12" cy="12" r="1.9" fill="currentColor" />
      </>
    ),
    // un coéquipier qui vient aider
    renfort: (
      <>
        <circle cx="8" cy="7.4" r="2.5" {...trait} />
        <path d="M3.5 18.5c0-3.4 2-5.6 4.5-5.6s4.5 2.2 4.5 5.6" {...trait} />
        <circle cx="16.8" cy="9" r="2" {...trait} opacity={0.75} />
        <path d="M14.6 18.5c.1-2.7 1-4.8 2.6-4.8 1.9 0 3.2 2 3.3 4.8" {...trait} opacity={0.75} />
      </>
    ),
    // le joueur couché, la jambe tendue vers le ballon
    glisser: (
      <>
        <circle cx="5.6" cy="8.2" r="2.2" {...trait} />
        <path d="M7.4 10.4l5 4.3h6.3M12.4 14.7l-3.2 3.6" {...trait} />
        <circle cx="20.3" cy="17.2" r="1.5" fill="currentColor" />
        <path d="M3 20.5h4M9.5 20.5h9" {...trait} strokeWidth={1.3} opacity={0.6} />
      </>
    ),
    pause: <path d="M8.5 5.5v13M15.5 5.5v13" {...trait} strokeWidth={2.6} />,
  };
  return (
    <svg viewBox="0 0 24 24" className="h-[46%] w-[46%]" aria-hidden>
      {corps[nom]}
    </svg>
  );
}

type Glisse = "haut" | "cote" | null;

/**
 * Un bouton rond : son icône, son nom dessous. onBas reçoit le glissé qui s'est déclaré dans les 60 premières
 * millisecondes (ou null) ; onGlisse un glissé plus tardif, une fois ; onHaut la durée de l'appui et s'il a glissé.
 */
function Bouton({
  nom, mot, taille, style, attendre = false, anneau, onBas, onGlisse, onHaut,
}: {
  nom: string; mot: string; taille: string; style: React.CSSProperties; attendre?: boolean;
  anneau?: React.RefObject<HTMLSpanElement | null>;
  onBas: (g: Glisse) => void; onGlisse?: (dx: number, dy: number) => void; onHaut: (ms: number, glisse: boolean) => void;
}) {
  const r = useRef({ id: -1, x: 0, y: 0, t: 0, parti: false, glisse: false, minuteur: 0 as unknown as ReturnType<typeof setTimeout> });
  const el = useRef<HTMLDivElement>(null);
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
    el.current?.setPointerCapture(e.pointerId);
    R.id = e.pointerId; R.x = e.clientX; R.y = e.clientY; R.t = performance.now(); R.parti = false; R.glisse = false;
    el.current?.setAttribute("data-tenu", "1");
    if (attendre) R.minuteur = setTimeout(() => partir(null), ATTENTE);
    else partir(null);
  };
  const bouge = (e: EvenementPointeur<HTMLDivElement>) => {
    const R = r.current;
    if (e.pointerId !== R.id || R.glisse) return;
    const dx = e.clientX - R.x, dy = e.clientY - R.y;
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
  };
  return (
    <div className="absolute flex flex-col items-center" style={{ ...style, width: taille }}>
      <div
        ref={el}
        onPointerDown={bas}
        onPointerMove={bouge}
        onPointerUp={haut}
        onPointerCancel={haut}
        onLostPointerCapture={haut}
        className="jeu-bouton pointer-events-auto relative flex aspect-square w-full touch-none items-center justify-center rounded-full border border-white/55 bg-black/50 text-white transition-transform duration-75 data-[tenu]:scale-[.93] data-[tenu]:border-white data-[tenu]:bg-white data-[tenu]:text-black"
      >
        {anneau && <span ref={anneau} className="pointer-events-none absolute -inset-[3px] rounded-full" />}
        <Icone nom={nom} />
      </div>
      <span className="mt-[0.9vh] whitespace-nowrap text-[clamp(9px,2.5vh,13px)] font-semibold leading-none tracking-[0.02em] text-white [text-shadow:0_1px_3px_rgba(0,0,0,.8)]">
        {mot}
      </span>
    </div>
  );
}

export function CommandesTactiles({ match, phase }: { match: MatchTactile; phase: "attaque" | "libre" | "defense" | null }) {
  const T = match.tactile;
  const attaque = phase === "attaque";
  const zone = useRef<HTMLDivElement>(null);
  const socle = useRef<HTMLDivElement>(null);
  const tete = useRef<HTMLDivElement>(null);
  const carte = useRef<HTMLCanvasElement>(null);
  const anneauTir = useRef<HTMLSpanElement>(null);
  const anneauPasse = useRef<HTMLSpanElement>(null);
  const anneauProf = useRef<HTMLSpanElement>(null);
  const charge = useRef<"tir" | "passe" | "prof" | null>(null);
  const dernierToucher = useRef(-1e9);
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
  const st = useRef({ id: -1, x0: 0, y0: 0, R: 50 });
  const poserStick = (x: number, y: number, tenu: boolean) => {
    if (socle.current) {
      socle.current.style.opacity = tenu ? "1" : "0.55";
      socle.current.style.left = tenu ? `${st.current.x0}px` : REPOS.left;
      socle.current.style.top = tenu ? `${st.current.y0}px` : REPOS.top;
    }
    if (tete.current) tete.current.style.transform = `translate(${x * st.current.R}px, ${y * st.current.R}px)`;
  };
  const stickBas = (e: EvenementPointeur<HTMLDivElement>) => {
    e.stopPropagation();
    const S = st.current;
    if (S.id !== -1) return;
    zone.current?.setPointerCapture(e.pointerId);
    const b = zone.current!.getBoundingClientRect();
    S.R = Math.max(40, Math.min(66, window.innerHeight * 0.13));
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

  // ── la mini-carte et la jauge, à chaque image ──
  useEffect(() => {
    const o: CarteJeu = { n: 0, x: new Float32Array(12), z: new Float32Array(12), e: new Uint8Array(12), g: new Uint8Array(12), moi: new Uint8Array(12), bx: 0, bz: 0 };
    let raf = 0, vue = "";
    const dessiner = () => {
      raf = requestAnimationFrame(dessiner);
      const j = match.jaugeTactile();
      const cible = charge.current === "tir" ? anneauTir.current : charge.current === "passe" ? anneauPasse.current : charge.current === "prof" ? anneauProf.current : null;
      const v = cible ? `${Math.round(j * 100)}` : "";
      if (v !== vue) {
        vue = v;
        for (const a of [anneauTir.current, anneauPasse.current, anneauProf.current]) if (a) a.style.background = a === cible && j > 0.02 ? `conic-gradient(#fff ${j * 360}deg, transparent 0)` : "";
      }
      const c = carte.current;
      if (!c) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight;
      if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const g = c.getContext("2d");
      if (!g) return;
      match.carte(o);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      // l'écran vu de la tribune : la droite = vers −z, le haut = vers −x (match.js, ecranVersJeu)
      const m = 5, w = W - 2 * m, h = H - 2 * m;
      const px = (z: number) => m + ((BZ - z) / (2 * BZ)) * w, py = (x: number) => m + ((x + BX) / (2 * BX)) * h;
      g.fillStyle = "rgba(0,0,0,.42)";
      g.beginPath(); g.roundRect(0.5, 0.5, W - 1, H - 1, 7); g.fill();
      g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1;
      g.strokeRect(m, m, w, h);
      g.beginPath(); g.moveTo(m + w / 2, m); g.lineTo(m + w / 2, m + h); g.stroke();
      g.beginPath(); g.arc(m + w / 2, m + h / 2, h * 0.16, 0, Math.PI * 2); g.stroke();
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
    return () => cancelAnimationFrame(raf);
  }, [match]);

  // ── les boutons ──
  const u = (n: number) => `calc(env(safe-area-inset-right) + ${n}vh)`;
  const bas = (n: number) => `calc(env(safe-area-inset-bottom) + ${n}vh)`;
  // une touche chargée : la jauge autour du bouton tant qu'il est tenu
  const charger = (q: "tir" | "passe" | "prof", ks: number[]) => {
    charge.current = q;
    for (const k of ks) tenir(T, k, true);
  };
  const lacher = (ks: number[]) => {
    charge.current = null;
    for (const k of ks) tenir(T, k, false);
  };

  return (
    <div className="absolute inset-0 touch-none" onPointerDown={(e) => e.stopPropagation()}>
      {/* le stick */}
      <div ref={zone} className="pointer-events-auto absolute inset-y-0 left-0 w-[46%] touch-none" onPointerDown={stickBas} onPointerMove={stickBouge} onPointerUp={stickHaut} onPointerCancel={stickHaut} onLostPointerCapture={stickHaut}>
        <div
          ref={socle}
          className="pointer-events-none absolute h-[26vh] max-h-[132px] min-h-[80px] w-[26vh] min-w-[80px] max-w-[132px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-black/30 opacity-55"
          style={REPOS}
        >
          <div ref={tete} className="absolute left-1/2 top-1/2 -ml-[24%] -mt-[24%] h-[48%] w-[48%] rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,.45)]" />
        </div>
      </div>

      {/* la mini-carte */}
      <canvas ref={carte} className="pointer-events-none absolute left-1/2 h-[19vh] max-h-[92px] -translate-x-1/2" style={{ aspectRatio: `${BZ} / ${BX}`, bottom: bas(2.5) }} />

      {/* la pause */}
      <div
        className="pointer-events-auto absolute flex h-[11vh] max-h-[46px] min-h-[34px] w-[11vh] min-w-[34px] max-w-[46px] items-center justify-center rounded-full border border-white/40 bg-black/40 text-white"
        style={{ top: "calc(env(safe-area-inset-top) + 2.5vh)", right: u(3) }}
        onPointerDown={(e) => {
          e.stopPropagation();
          relacher(T);
          match.pause();
        }}
      >
        <Icone nom="pause" />
      </div>

      {/* le gros bouton, en bas à droite : le sprint, avec ou sans la balle */}
      <Bouton
        nom="sprint"
        mot={attaque ? "Sprint · dribble" : "Sprint · tacle"}
        taille="26vh"
        style={{ right: u(5), bottom: bas(9) }}
        onBas={() => {
          tenir(T, RT, true);
          if (!enAttaque.current) tenir(T, A, true);
        }}
        onGlisse={(dx, dy) => {
          if (enAttaque.current) gesteVers(T, dx, dy);
        }}
        onHaut={(ms, glisse) => {
          tenir(T, RT, false);
          tenir(T, A, false);
          if (glisse || ms > BREF) return;
          if (!enAttaque.current) { frapperBoutons(T, [B]); return; }
          const t = performance.now();
          if (t - dernierToucher.current < DOUBLE) { roulette(T); dernierToucher.current = -1e9; } else dernierToucher.current = t;
        }}
      />
      {attaque ? (
        <>
          <Bouton
            key="passe" nom="passe" mot="Passe" taille="19vh" attendre anneau={anneauPasse}
            style={{ right: u(37), bottom: bas(7) }}
            onBas={(g) => charger("passe", g === "haut" ? [X] : [A])}
            onHaut={() => lacher([A, X])}
          />
          <Bouton
            key="prof" nom="profondeur" mot="Profondeur" taille="19vh" attendre anneau={anneauProf}
            style={{ right: u(29), bottom: bas(33) }}
            onBas={(g) => charger("prof", g === "haut" ? [LB, Y] : [Y])}
            onHaut={() => lacher([Y, LB])}
          />
          <Bouton
            key="tir" nom="tir" mot="Tir" taille="21vh" attendre anneau={anneauTir}
            style={{ right: u(6), bottom: bas(45) }}
            onBas={(g) => charger("tir", g === "haut" ? [LB, B] : g === "cote" ? [RB, B] : [B])}
            onHaut={() => lacher([B, LB, RB])}
          />
        </>
      ) : (
        <>
          <Bouton key="changer" nom="changer" mot="Changer" taille="19vh" style={{ right: u(37), bottom: bas(7) }} onBas={() => frapperBoutons(T, [LB])} onHaut={() => {}} />
          <Bouton key="renfort" nom="renfort" mot="Renfort" taille="19vh" style={{ right: u(29), bottom: bas(33) }} onBas={() => tenir(T, RB, true)} onHaut={() => tenir(T, RB, false)} />
          <Bouton key="glisser" nom="glisser" mot="Glisser" taille="21vh" style={{ right: u(6), bottom: bas(45) }} onBas={() => frapperBoutons(T, [X])} onHaut={() => {}} />
        </>
      )}
    </div>
  );
}
