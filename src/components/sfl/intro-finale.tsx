"use client";

// L'ouverture de la semaine de la finale (Bola, 21/12 : « dès qu'ils ouvrent
// l'appli, une petite animation […] elle disparaît et ça s'ouvre sur la Map
// avec Péronne bien doré » ; puis : la slide 1 du carrousel, « la première
// page qu'on voit dans l'app »). Après l'écran
// d'ouverture de l'app (app-splash.tsx, SPLASH_FINI), à chaque ouverture
// (une fois par session de l'onglet) d'un joueur SFL, du 21 au 27/12 au soir
// (lib/sfl/finale.ts) : la bulle chromée SFL de la photo de profil
// Instagram, puis LA FINALE. et DIM 27.12 en capitales chromées, penchées
// comme le sigle. 21/12 2 h 38 : « une
// animation de 5 secondes où la boule SFL puisse tourner, un petit effet sur
// la police, un son » : la boule fait deux tours sur elle-même en arrivant,
// les lignes se posent l'une après l'autre, deux reflets passent, et un son
// (public/sfl/finale-ouverture.m4a, synthétisé : souffle, impact, deux
// tintements calés sur la pose du titre et de la date) joue quand le
// navigateur le permet (sans geste, Safari peut le taire), puis le voile se lève sur la Map, déjà posée sur la
// finale (map/carte-map.tsx, ouvrirSur). Toucher l'écran le lève tout de suite.
// Avec « Réduire les animations », il paraît et s'efface sans mouvement.

import { useEffect, useRef, useState } from "react";
import { useSession } from "@/hooks/use-session";
import { useHorsSfl } from "@/hooks/use-hors-sfl";
import { useSupporter } from "@/lib/sfl/compte";
import { useJoueurBola } from "@/components/sfl/player-provider";
import { SPLASH_FINI } from "@/components/sfl/app-splash";
import { fenetreFinale } from "@/lib/sfl/finale";
import "@/components/sfl/finale-or.css";

/** Une fois par session de l'onglet : une navigation interne ne la rejoue pas. */
const VUE = "sfl-intro-finale";
/** Filet de sécurité si la vidéo ne finit jamais (réseau, lecture refusée). */
const SECOURS_MS = 7000;
const IMMOBILE_MS = 2000;
const SORTIE_MS = 400;

export function IntroFinale() {
  const session = useSession();
  const horsSfl = useHorsSfl();
  const bola = useJoueurBola();
  const supporter = useSupporter();
  const [etat, setEtat] = useState<"rien" | "joue" | "sort">("rien");
  const video = useRef<HTMLVideoElement>(null);
  const sfl = !!session && !horsSfl && !bola && !supporter;

  useEffect(() => {
    if (!sfl) return;
    if (sessionStorage.getItem(VUE) || !fenetreFinale(new Date())) return;
    const lancer = () => {
      sessionStorage.setItem(VUE, "1");
      setEtat("joue");
    };
    if (document.documentElement.dataset.splash === "fini") lancer();
    else window.addEventListener(SPLASH_FINI, lancer, { once: true });
    return () => window.removeEventListener(SPLASH_FINI, lancer);
  }, [sfl]);

  useEffect(() => {
    if (etat === "sort") {
      const t = window.setTimeout(() => setEtat("rien"), SORTIE_MS);
      return () => window.clearTimeout(t);
    }
    if (etat !== "joue") return;
    const v = video.current;
    const immobile = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => setEtat("sort"), immobile ? IMMOBILE_MS : SECOURS_MS);
    if (v && !immobile) {
      v.muted = false;
      v.play().catch(() => {
        v.muted = true;
        v.play().catch(() => setEtat("sort"));
      });
    }
    return () => window.clearTimeout(t);
  }, [etat]);

  if (etat === "rien") return null;
  return (
    <div
      role="dialog"
      aria-label="La finale de la SFL, dimanche 27 décembre"
      className={`intro-finale${etat === "sort" ? " intro-finale--sort" : ""}`}
      onClick={() => setEtat("sort")}
    >
      <video
        ref={video}
        className="intro-finale__video"
        src="/sfl/finale-ouverture.mp4"
        poster="/sfl/finale-ouverture.webp"
        playsInline
        preload="auto"
        onEnded={() => setEtat("sort")}
      />
    </div>
  );
}
