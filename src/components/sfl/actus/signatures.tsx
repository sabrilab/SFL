"use client";

// Les signatures en story (Bola, 17/12 : « celle-ci », la maquette 6). Dans la
// rangée « Photos et vidéos » des Actus, une première vignette « Signatures »
// montre la plus récente ; la toucher ouvre les photos de signature en plein
// écran, une par recrue, comme une story : la photo en grand, l'étiquette
// OFFICIEL, NOM · NUMÉRO en Anton, « 2 sur 6 ». Toucher à droite avance, à
// gauche revient, appuyer longtemps met en pause, la croix ou Échap ferment.
// La vignette porte « Nouveau » tant que la plus récente n'a pas été vue
// (retenue dans le navigateur). Les photos : src/lib/sfl/signatures.ts.

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { SIGNATURES, type Signature } from "@/lib/sfl/signatures";
import { cn } from "@/lib/utils";
import { ANTON } from "./ecran";
import "./actus.css";

const DUREE = 6;
const CLE_VUE = "sfl-signature-vue";

/* ---------------------------- La dernière vue ---------------------------- */

const ecouteurs = new Set<() => void>();
function lireVue(): string {
  try {
    return localStorage.getItem(CLE_VUE) ?? "";
  } catch {
    return "";
  }
}
function marquerVue(id: string) {
  try {
    localStorage.setItem(CLE_VUE, id);
  } catch {}
  ecouteurs.forEach((f) => f());
}
function useDerniereVue(): string | null {
  return useSyncExternalStore(
    (f) => {
      ecouteurs.add(f);
      return () => ecouteurs.delete(f);
    },
    lireVue,
    () => null
  );
}

/* ------------------------------- La vignette ------------------------------ */

/** La première vignette de la rangée « Photos et vidéos ». */
export function VignetteSignatures() {
  const [ouvert, setOuvert] = useState(false);
  const vue = useDerniereVue();
  const tete = SIGNATURES[0];
  if (!tete) return null;
  const neuve = vue !== null && vue !== tete.id;
  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="dark relative isolate h-[220px] w-[124px] shrink-0 snap-start overflow-hidden rounded-[16px] bg-black text-left text-white active:scale-[0.98] transition-transform"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tete.src} alt="" draggable={false} className="absolute inset-0 -z-10 size-full object-cover object-[50%_20%]" />
        <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
        <span className={cn("absolute top-2 left-2 rounded-[4px] px-1.5 py-[3px] text-[9.5px] font-extrabold tracking-[0.2em] uppercase", neuve ? "bg-white text-black" : "bg-black/50 text-white backdrop-blur")}>
          {neuve ? "Nouveau" : "Officiel"}
        </span>
        <span className="absolute right-2 bottom-2 left-2 leading-[0.95]">
          <span className="block text-[11px] font-semibold text-white/70">Signatures · {SIGNATURES.length}</span>
          <span className="mt-1 block truncate text-[21px] uppercase" style={{ fontFamily: ANTON }}>
            {tete.flocage} · {tete.numero}
          </span>
        </span>
      </button>
      {ouvert && <StorySignatures onFermer={() => setOuvert(false)} />}
    </>
  );
}

/* -------------------------------- La story -------------------------------- */

export function StorySignatures({ depart = 0, onFermer }: { depart?: number; onFermer: () => void }) {
  const [i, setI] = useState(depart);
  const [pause, setPause] = useState(false);
  const appui = useRef<number | null>(null);
  const long = useRef(false);
  const s = SIGNATURES[i];

  // La plus récente est vue dès qu'on ouvre la story.
  useEffect(() => {
    if (SIGNATURES[0]) marquerVue(SIGNATURES[0].id);
  }, []);

  const suivant = useCallback(() => setI((x) => (x + 1 < SIGNATURES.length ? x + 1 : (onFermer(), x))), [onFermer]);
  const precedent = useCallback(() => setI((x) => Math.max(0, x - 1)), []);

  useEffect(() => {
    if (pause) return;
    const id = window.setTimeout(suivant, DUREE * 1000);
    return () => window.clearTimeout(id);
  }, [i, pause, suivant]);

  // La photo suivante est chargée d'avance : pas de blanc au passage.
  useEffect(() => {
    const n = SIGNATURES[i + 1];
    if (n) new Image().src = n.src;
  }, [i]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFermer();
      if (e.key === "ArrowRight") suivant();
      if (e.key === "ArrowLeft") precedent();
    };
    window.addEventListener("keydown", touche);
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", touche);
      document.body.style.overflow = avant;
    };
  }, [onFermer, suivant, precedent]);

  if (typeof document === "undefined" || !s) return null;
  return createPortal(
    <div
      role="dialog"
      aria-label={`Signature ${s.flocage} ${s.numero}`}
      className="dark fixed inset-0 z-[60] bg-black text-white select-none"
      onPointerDown={() => {
        long.current = false;
        appui.current = window.setTimeout(() => {
          long.current = true;
          setPause(true);
        }, 220);
      }}
      onPointerUp={(e) => {
        if (appui.current) window.clearTimeout(appui.current);
        setPause(false);
        if (long.current || (e.target as HTMLElement).closest("a,button")) return;
        const x = e.clientX / window.innerWidth;
        if (x < 0.3) precedent();
        else suivant();
      }}
      onPointerCancel={() => {
        if (appui.current) window.clearTimeout(appui.current);
        setPause(false);
      }}
    >
      <div className="relative mx-auto h-full max-w-[520px] overflow-hidden">
        <Diapo key={s.id} s={s} rang={i + 1} />
        {/* Le haut : les barres, puis « SFL · Signatures » et la croix. */}
        <div className="absolute inset-x-0 top-0" style={{ paddingTop: "max(env(safe-area-inset-top), 10px)" }}>
          <div className="flex gap-1 px-3">
            {SIGNATURES.map((x, k) => (
              <span key={x.id} className="h-[2.5px] flex-1 overflow-hidden rounded-full bg-white/30">
                {k < i && <span className="block h-full bg-white" />}
                {k === i && <span key={i} className="story-barre block h-full bg-white" data-pause={pause ? "" : undefined} style={{ ["--duree" as string]: `${DUREE}s` }} />}
              </span>
            ))}
          </div>
          <div className="flex items-center justify-between px-3.5 pt-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-[34px] place-items-center rounded-full bg-white text-[10.5px] font-black text-black italic">SFL</span>
              <span className="text-[14.5px] font-bold">Signatures</span>
            </div>
            <button
              type="button"
              aria-label="Fermer"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => {
                e.stopPropagation();
                onFermer();
              }}
              className="grid size-10 place-items-center rounded-full bg-black/35 backdrop-blur"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function Diapo({ s, rang }: { s: Signature; rang: number }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={s.src} alt="" draggable={false} className="signature-photo absolute inset-x-0 top-0 h-[86%] w-full object-cover object-[50%_12%]" />
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.72)_0%,rgba(0,0,0,0)_20%,rgba(0,0,0,0)_50%,rgba(0,0,0,.92)_78%,#000_100%)]" />
      <div className="absolute inset-x-[18px]" style={{ bottom: "max(calc(env(safe-area-inset-bottom) + 22px), 30px)" }}>
        <span className="signature-monte inline-block rounded-[4px] bg-white px-2.5 py-1.5 text-[11px] font-extrabold tracking-[0.3em] text-black" style={{ animationDelay: "0.1s" }}>
          OFFICIEL
        </span>
        <h2 className="signature-monte mt-3 text-[clamp(40px,14.5vw,62px)] leading-none uppercase" style={{ fontFamily: ANTON, animationDelay: "0.22s" }}>
          {s.flocage} · {s.numero}
        </h2>
        <p className="signature-monte mt-2 text-[14.5px] font-medium text-white/75" style={{ animationDelay: "0.34s" }}>
          {rang} sur {SIGNATURES.length} · rejoint la SFL
        </p>
        {s.joueur && (
          <Link
            href={`/recherche?joueur=${encodeURIComponent(s.joueur)}`}
            onPointerDown={(e) => e.stopPropagation()}
            className="signature-monte mt-5 flex h-12 items-center justify-center rounded-full bg-white text-[15px] font-bold text-black"
            style={{ animationDelay: "0.46s" }}
          >
            Voir sa carte
          </Link>
        )}
      </div>
    </>
  );
}
