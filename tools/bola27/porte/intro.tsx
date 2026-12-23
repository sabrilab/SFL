// L'intro de l'adhérent à sa première entrée dans Bola 27 (15/12/2026). Bola, vocal : « faudra leur faire une espèce
// d'introduction trop stylée où en mode on reprend la carte Bola et on dit : Voici ton avatar en 3D ».
//
// Sa vraie carte (photographiée par l'app, getbola.app/bola27) monte du noir ; un trait de lumière lit le portrait ;
// pendant ce temps, l'analyse de l'éditeur d'avatar (lib/jeu/avatar-photo.js, sur le téléphone, sans API) tire de sa
// photo la peau, les cheveux, la barbe… ; la carte pivote et laisse place à sa tête 3D (lib/jeu/avatar-apercu.js), qui
// tourne au doigt : « Voici ton avatar en 3D. » Puis « Jouer ». L'avatar est gardé comme celui de l'éditeur
// (localStorage bola27.avatar) : le jeu le pose sur son joueur, et « Ton avatar » le retouche.
//
// Pas de photo : le portrait est découpé dans la carte (carré de 942 à 41 du bord, repère 1024 × 1656 de bola-card.tsx).
// Pas de carte non plus : l'avatar seul. « Réduire les animations » : tout est posé d'un coup, sans balayage ni pivot.

import { useEffect, useRef, useState } from "react";
import { CLE_AVATAR } from "@/app/jouer/avatar";

type Apparence = Record<string, string | number | number[]>; // (23/12 : `portrait`, les mesures du visage, est une liste)
type Cadre = { x: number; y: number; taille: number };

// la carte : 1024 × 1656 ; le portrait, un carré de 942 à 41 du bord
const PORTRAIT = { x: 41 / 1024, y: 41 / 1656, l: 942 / 1024, h: 942 / 1656 };

function charger(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = ko;
    i.src = src;
  });
}

/** La photo du visage à analyser : la photo, sinon le portrait découpé dans la carte. */
async function sourceVisage(photo: string | null, carte: string | null): Promise<HTMLCanvasElement | HTMLImageElement | null> {
  if (photo) return charger(photo).catch(() => null);
  if (!carte) return null;
  const i = await charger(carte).catch(() => null);
  if (!i) return null;
  const c = document.createElement("canvas");
  const l = Math.round(i.naturalWidth * PORTRAIT.l);
  c.width = c.height = l;
  c.getContext("2d")!.drawImage(i, i.naturalWidth * PORTRAIT.x, i.naturalHeight * PORTRAIT.y, l, l, 0, 0, l, l);
  return c;
}

async function analyser(photo: string | null, carte: string | null): Promise<Apparence | null> {
  const [mp, tp] = await Promise.all([import("@/lib/jeu/avatar-photo.js"), import("@/lib/jeu/tete-pate.js")]);
  const src = await sourceVisage(photo, carte);
  if (!src) return null;
  const W = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const H = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  // le cadrage automatique de l'éditeur (une photo de la galerie), sur une copie réduite
  let cadre: Cadre = { x: 0, y: 0, taille: Math.min(W, H) };
  const k = Math.min(1, 160 / Math.max(W, H));
  const t = document.createElement("canvas");
  t.width = Math.max(1, Math.round(W * k));
  t.height = Math.max(1, Math.round(H * k));
  const g = t.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(src, 0, 0, t.width, t.height);
  const a = mp.cadrerAuto(g.getImageData(0, 0, t.width, t.height));
  if (a.taille > 0.05) cadre = { x: a.x * W, y: a.y * H, taille: a.taille * W };
  const r = mp.apparenceDepuisSource(src, cadre) as { apparence: Apparence };
  let avant: Apparence | null = null;
  try {
    avant = JSON.parse(localStorage.getItem(CLE_AVATAR) ?? "null") as Apparence | null;
  } catch {}
  return tp.normaliserApparence({ ...r.apparence, taille: avant?.taille ?? 0, carrure: avant?.carrure ?? 0 }) as Apparence;
}

export default function Intro({ carte, photo, nom, onFini }: { carte: string | null; photo: string | null; nom: string; onFini: () => void }) {
  const reduit = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // 0 noir · 1 la carte monte · 2 le portrait est lu · 3 la carte pivote, la tête arrive · 4 le titre · 5 « Jouer »
  const [temps, setTemps] = useState(reduit ? 5 : carte ? 0 : 3);
  const [apparence, setApparence] = useState<Apparence | null>(null);
  const scene = useRef<HTMLDivElement>(null);

  // l'analyse, dès l'arrivée (elle a le temps du balayage)
  useEffect(() => {
    let fini = false;
    analyser(photo, carte)
      .catch(() => null)
      .then(async (a) => {
        const tp = await import("@/lib/jeu/tete-pate.js");
        const ap = (a ?? tp.tirerApparence()) as Apparence;
        if (a) {
          try {
            localStorage.setItem(CLE_AVATAR, JSON.stringify(ap));
          } catch {}
        }
        if (!fini) setApparence(ap);
      });
    return () => {
      fini = true;
    };
  }, [photo, carte]);

  // la suite des temps
  useEffect(() => {
    if (reduit || temps >= 5) return;
    const durees = [120, 1300, 1700, 650, 900];
    // la tête attend son analyse avant d'arriver
    if (temps === 2 && !apparence) return;
    const t = setTimeout(() => setTemps((v) => v + 1), durees[temps]);
    return () => clearTimeout(t);
  }, [temps, apparence, reduit]);

  // la tête 3D
  useEffect(() => {
    if (!apparence || temps < 3 || !scene.current) return;
    let ap: { montrer: (a: Apparence) => void; detruire: () => void } | null = null;
    let vivant = true;
    const el = scene.current;
    import("@/lib/jeu/avatar-apercu.js").then(({ creerApercu }) => {
      if (!vivant) return;
      ap = creerApercu(el, { reduit }) as typeof ap;
      ap!.montrer(apparence);
    });
    return () => {
      vivant = false;
      ap?.detruire();
    };
  }, [apparence, temps >= 3, reduit]); // eslint-disable-line react-hooks/exhaustive-deps

  const anim = (ms: number, retard = 0) => (reduit ? "none" : `all ${ms}ms cubic-bezier(.2,.7,.1,1) ${retard}ms`);
  const prenom = nom.trim().split(/\s+/)[0] ?? "";

  return (
    <div className="fixed inset-0 overflow-hidden bg-black text-white" data-intro={temps}>
      {/* le halo, comme un projecteur */}
      <div
        className="pointer-events-none absolute left-1/2 top-[44%] h-[120vmin] w-[120vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: "radial-gradient(closest-side, rgba(255,255,255,.10), rgba(255,255,255,0))", opacity: temps >= 1 ? 1 : 0, transition: anim(1600) }}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3.2vh] px-6">
        <div className="relative" style={{ height: "min(61.8vh, 520px)", aspectRatio: "1024 / 1656", perspective: "1400px" }}>
          {/* la carte */}
          {carte && (
            <div
              className="absolute inset-0"
              style={{
                transformStyle: "preserve-3d",
                transform: temps === 0 ? "translateY(6%) scale(.94) rotateX(8deg)" : temps >= 3 ? "rotateY(-90deg) scale(.96)" : "none",
                opacity: temps === 0 || temps >= 3 ? 0 : 1,
                transition: temps >= 3 ? anim(650) : anim(1200),
                filter: "drop-shadow(0 24px 48px rgba(0,0,0,.6))",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={carte} alt="" className="block h-full w-full object-contain" draggable={false} />
              {/* le trait de lumière qui lit le portrait */}
              {!reduit && (
                <div
                  className="pointer-events-none absolute overflow-hidden"
                  style={{ left: `${PORTRAIT.x * 100}%`, top: `${PORTRAIT.y * 100}%`, width: `${PORTRAIT.l * 100}%`, height: `${PORTRAIT.h * 100}%`, borderRadius: "6%" }}
                >
                  <div
                    className="absolute inset-x-0 h-[2px]"
                    style={{
                      top: temps >= 2 ? "100%" : "0%",
                      opacity: temps === 2 ? 1 : 0,
                      background: "#fff",
                      boxShadow: "0 0 18px 6px rgba(255,255,255,.55), 0 -40px 60px rgba(255,255,255,.10)",
                      transition: temps === 2 ? "top 1500ms cubic-bezier(.45,0,.55,1), opacity 200ms" : "opacity 300ms",
                    }}
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      backgroundImage: "radial-gradient(rgba(255,255,255,.55) 1px, transparent 1.4px)",
                      backgroundSize: "7.7% 7.7%",
                      opacity: temps === 2 ? 0.35 : 0,
                      transition: "opacity 500ms",
                      mixBlendMode: "screen",
                    }}
                  />
                </div>
              )}
            </div>
          )}
          {/* la tête 3D, à la place de la carte */}
          <div
            ref={scene}
            className="absolute inset-[-12%]"
            style={{ opacity: temps >= 3 ? 1 : 0, transform: temps >= 3 ? "none" : "scale(.86)", transition: anim(900, 150) }}
          />
        </div>
        <div className="flex flex-col items-center gap-2 text-center" style={{ opacity: temps >= 4 ? 1 : 0, transform: temps >= 4 ? "none" : "translateY(10px)", transition: anim(800) }}>
          {prenom && <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/50">{prenom}</p>}
          <h1 className="text-[clamp(26px,4.6vh,40px)] font-bold leading-none tracking-[-0.035em]">Voici ton avatar en 3D.</h1>
        </div>
        <button
          onClick={onFini}
          className="h-12 w-full max-w-[260px] rounded-full bg-white text-[16px] font-bold text-black"
          style={{ opacity: temps >= 5 ? 1 : 0, pointerEvents: temps >= 5 ? "auto" : "none", transition: anim(600) }}
        >
          Jouer
        </button>
      </div>
    </div>
  );
}
