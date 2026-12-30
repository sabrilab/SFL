"use client";

// Prendre la carte d'un joueur et la lâcher sur une place : le geste des
// « Je viens » sous les terrains (bloc-venus.tsx, Sabri, 20/11/2026 : « prendre,
// rester appuyé sur l'image du gars et venir le placer sur le terrain »), pour
// une feuille où chaque place compte (composer-onze.tsx).
//
// Un appui long décroche la carte ; à la souris, tirer suffit. Dans `racine`,
// tout ce qui porte data-nom se prend, tout ce qui porte data-place reçoit.
// Entre deux places, ou sur les barres du bas, la carte revient d'où elle
// vient ; hors du terrain (data-terrain), elle le quitte.
//
// iOS : le touchmove est refusé tant qu'une carte est tenue (écouteur non
// passif, posé d'avance), le menu de l'image aussi. Près des bords, la page
// défile sous la carte, sauf au-dessus d'une place : elle ne se dérobe pas.

import { useEffect, useRef, useState, type RefObject } from "react";
import { haptique } from "@/lib/sfl/haptique";

const APPUI_MS = 240;
/** Au-delà, avant l'appui long : c'est un défilement. */
const JEU_PX = 9;
const BORD_HAUT_PX = 110;
const BORD_BAS_PX = 190;

export interface CarteTenue {
  nom: string;
  x: number;
  y: number;
  /** La place dessous ; null entre deux, "" hors du terrain. */
  place: string | null;
}

function placeSous(x: number, y: number): string | null {
  // Le geste du moment et la barre admin flottent au-dessus du terrain.
  const barres = document.querySelector(".publier-admin")?.getBoundingClientRect();
  if (barres?.height && y > barres.top) return null;
  const dessous = document.elementFromPoint(x, y);
  return dessous?.closest<HTMLElement>("[data-place]")?.dataset.place ?? (dessous?.closest("[data-terrain]") ? null : "");
}

export function useCarteTenue(racine: RefObject<HTMLElement | null>, onLacher: (nom: string, place: string) => void): CarteTenue | null {
  const [tenue, setTenue] = useState<CarteTenue | null>(null);
  const geste = useRef(onLacher);
  useEffect(() => {
    geste.current = onLacher;
  });

  useEffect(() => {
    const el = racine.current;
    if (!el) return;
    let attente: { nom: string; x: number; y: number; id: number; minuteur?: number } | null = null;
    let carte: CarteTenue | null = null;
    let defile = 0;
    let glisse = false;

    const suivre = (x: number, y: number) => {
      if (!carte) return;
      const place = placeSous(x, y);
      if (place && place !== carte.place) haptique.choix();
      carte = { ...carte, x, y, place };
      setTenue(carte);
    };
    const prendre = () => {
      if (!attente) return;
      const { nom, x, y } = attente;
      carte = { nom, x, y, place: null };
      haptique.ajout();
      suivre(x, y);
      const pas = () => {
        if (!carte) return;
        const bas = window.innerHeight - BORD_BAS_PX;
        const trop = carte.place ? 0 : carte.y < BORD_HAUT_PX ? carte.y - BORD_HAUT_PX : Math.max(0, carte.y - bas);
        if (trop) {
          document.getElementById("app-scroll")?.scrollBy(0, Math.sign(trop) * Math.min(10, 2 + Math.abs(trop) / 8));
          suivre(carte.x, carte.y);
        }
        defile = requestAnimationFrame(pas);
      };
      defile = requestAnimationFrame(pas);
    };
    const finir = (poser: boolean) => {
      window.clearTimeout(attente?.minuteur);
      attente = null;
      cancelAnimationFrame(defile);
      if (!carte) return;
      const { nom, place } = carte;
      carte = null;
      setTenue(null);
      // Le clic qui suit le lâcher n'est pas un toucher.
      glisse = true;
      window.setTimeout(() => (glisse = false), 60);
      if (poser && place != null) geste.current(nom, place);
    };

    const appuyer = (e: PointerEvent) => {
      const nom = (e.target as Element).closest<HTMLElement>("[data-nom]")?.dataset.nom;
      if (!nom || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
      window.clearTimeout(attente?.minuteur);
      attente = { nom, x: e.clientX, y: e.clientY, id: e.pointerId };
      if (e.pointerType !== "mouse") attente.minuteur = window.setTimeout(prendre, APPUI_MS);
    };
    const bouger = (e: PointerEvent) => {
      if (!attente || e.pointerId !== attente.id) return;
      if (carte) return suivre(e.clientX, e.clientY);
      if (Math.hypot(e.clientX - attente.x, e.clientY - attente.y) <= JEU_PX) return;
      if (e.pointerType === "mouse") prendre();
      else finir(false);
    };
    const lever = (e: PointerEvent) => e.pointerId === attente?.id && finir(true);
    const annuler = (e: PointerEvent) => e.pointerId === attente?.id && finir(false);
    const taire = (e: Event) => {
      if (attente || carte) e.preventDefault();
    };
    const retenir = (e: TouchEvent) => {
      if (carte && e.cancelable) e.preventDefault();
    };
    const clic = (e: MouseEvent) => {
      if (!glisse) return;
      e.preventDefault();
      e.stopPropagation();
    };

    el.addEventListener("pointerdown", appuyer);
    el.addEventListener("dragstart", taire);
    el.addEventListener("touchmove", retenir, { passive: false });
    el.addEventListener("click", clic, true);
    document.addEventListener("pointermove", bouger);
    document.addEventListener("pointerup", lever);
    document.addEventListener("pointercancel", annuler);
    document.addEventListener("contextmenu", taire);
    return () => {
      finir(false);
      el.removeEventListener("pointerdown", appuyer);
      el.removeEventListener("dragstart", taire);
      el.removeEventListener("touchmove", retenir);
      el.removeEventListener("click", clic, true);
      document.removeEventListener("pointermove", bouger);
      document.removeEventListener("pointerup", lever);
      document.removeEventListener("pointercancel", annuler);
      document.removeEventListener("contextmenu", taire);
    };
  }, [racine]);

  return tenue;
}
