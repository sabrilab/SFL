"use client";

// L'ouverture de la semaine de la finale (Bola, 21/12 : « dès qu'ils ouvrent
// l'appli, une petite animation […] elle disparaît et ça s'ouvre sur la Map
// avec Péronne bien doré » ; puis : la slide 1 du carrousel, « la première
// page qu'on voit dans l'app »). Après l'écran
// d'ouverture de l'app (app-splash.tsx, SPLASH_FINI), à chaque ouverture
// (une fois par session de l'onglet) d'un joueur SFL, du 21 au 27/12 au soir
// (lib/sfl/finale.ts) : la bulle chromée SFL de la photo de profil
// Instagram (public/sfl/bulle-sfl.webp), puis LA FINALE. et DIM 27.12 en
// capitales chromées, penchées comme le sigle, un reflet qui passe, puis le voile se lève sur la Map, déjà posée sur la
// finale (map/carte-map.tsx, ouvrirSur). Toucher l'écran le lève tout de suite.
// Avec « Réduire les animations », il paraît et s'efface sans mouvement.

import { useEffect, useState } from "react";
import { useSession } from "@/hooks/use-session";
import { useHorsSfl } from "@/hooks/use-hors-sfl";
import { useSupporter } from "@/lib/sfl/compte";
import { useJoueurBola } from "@/components/sfl/player-provider";
import { SPLASH_FINI } from "@/components/sfl/app-splash";
import { fenetreFinale } from "@/lib/sfl/finale";
import "@/components/sfl/finale-or.css";

/** Une fois par session de l'onglet : une navigation interne ne la rejoue pas. */
const VUE = "sfl-intro-finale";
const DUREE_MS = 2800;
const SORTIE_MS = 600;

export function IntroFinale() {
  const session = useSession();
  const horsSfl = useHorsSfl();
  const bola = useJoueurBola();
  const supporter = useSupporter();
  const [etat, setEtat] = useState<"rien" | "joue" | "sort">("rien");
  const sfl = !!session && !horsSfl && !bola && !supporter;

  useEffect(() => {
    if (!sfl) return;
    if (sessionStorage.getItem(VUE) || !fenetreFinale(new Date())) return;
    const minuteries: number[] = [];
    const lancer = () => {
      sessionStorage.setItem(VUE, "1");
      setEtat("joue");
      minuteries.push(window.setTimeout(() => setEtat("sort"), DUREE_MS));
      minuteries.push(window.setTimeout(() => setEtat("rien"), DUREE_MS + SORTIE_MS));
    };
    if (document.documentElement.dataset.splash === "fini") lancer();
    else window.addEventListener(SPLASH_FINI, lancer, { once: true });
    return () => {
      window.removeEventListener(SPLASH_FINI, lancer);
      minuteries.forEach((t) => window.clearTimeout(t));
    };
  }, [sfl]);

  if (etat === "rien") return null;
  return (
    <div
      role="dialog"
      aria-label="La finale de la SFL"
      className={`intro-finale${etat === "sort" ? " intro-finale--sort" : ""}`}
      onClick={() => setEtat("sort")}
    >
      <div className="intro-finale__centre">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="intro-finale__bulle" src="/sfl/bulle-sfl.webp" alt="SFL" width={402} height={402} />
        <TitreChrome />
      </div>
    </div>
  );
}

/** Une ligne chromée : la tranche (copies sombres décalées), la face au
 * dégradé du chrome du logo, puis le reflet. */
function Ligne({ texte, y, taille, ls }: { texte: string; y: number; taille: number; ls: number }) {
  const tranche = Array.from({ length: 10 }, (_, i) => 10 - i);
  return (
    <g
      fontFamily="var(--font-sans), Inter, system-ui, sans-serif"
      fontWeight={900}
      fontStyle="italic"
      fontSize={taille}
      letterSpacing={ls}
      textAnchor="middle"
      transform={`skewX(-14) translate(${Math.round(y * 0.25)} 0)`}
    >
      {tranche.map((k) => (
        <text key={k} x={300} y={y + k * 1.1} dx={k * 0.6} fill="#16181c">{texte}</text>
      ))}
      <text x={300} y={y} fill="url(#ifc-chrome)" stroke="url(#ifc-arete)" strokeWidth={2}>{texte}</text>
      <text className="intro-finale__reflet" x={300} y={y} fill="url(#ifc-brille)">{texte}</text>
    </g>
  );
}

function TitreChrome() {
  return (
    <svg className="intro-finale__titre" viewBox="0 0 600 360" role="img" aria-label="La finale. Dimanche 27 décembre">
      <defs>
        <linearGradient id="ifc-chrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".25" stopColor="#e4e7ec" />
          <stop offset=".47" stopColor="#8d939c" />
          <stop offset=".52" stopColor="#2e3238" />
          <stop offset=".6" stopColor="#9ca2ab" />
          <stop offset=".82" stopColor="#f4f6f8" />
          <stop offset="1" stopColor="#7b8189" />
        </linearGradient>
        <linearGradient id="ifc-arete" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#4a4f57" />
        </linearGradient>
        <linearGradient id="ifc-brille" x1="0" y1="0" x2="1" y2="0">
          <stop offset=".22" stopColor="#fff" stopOpacity="0" />
          <stop offset=".34" stopColor="#fff" stopOpacity=".5" />
          <stop offset=".42" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <Ligne texte="LA" y={96} taille={106} ls={-2} />
      <Ligne texte="FINALE." y={208} taille={106} ls={-3} />
      <Ligne texte="DIM 27.12" y={316} taille={52} ls={1} />
    </svg>
  );
}
