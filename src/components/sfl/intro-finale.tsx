"use client";

// L'ouverture de la semaine de la finale (Bola, 21/12 : « dès qu'ils ouvrent
// l'appli, une petite animation en doré, marqué finale SFL, elle disparaît
// et ça s'ouvre sur la Map avec Péronne bien doré »). Après l'écran
// d'ouverture de l'app (app-splash.tsx, SPLASH_FINI), à chaque ouverture
// (une fois par session de l'onglet) d'un joueur SFL, du 21 au 27/12 au soir
// (lib/sfl/finale.ts) : le sigle SFL et « La finale. » en or sur le noir,
// un reflet qui passe, puis le voile se lève sur la Map, déjà posée sur la
// finale (map/carte-map.tsx, ouvrirSur). Toucher l'écran le lève tout de suite.
// Avec « Réduire les animations », il paraît et s'efface sans mouvement.

import { useEffect, useState } from "react";
import { useSession } from "@/hooks/use-session";
import { useHorsSfl } from "@/hooks/use-hors-sfl";
import { useSupporter } from "@/lib/sfl/compte";
import { useJoueurBola } from "@/components/sfl/player-provider";
import { SigleLigue } from "@/components/sfl/choix-ligue";
import { SPLASH_FINI } from "@/components/sfl/app-splash";
import { FINALE, fenetreFinale } from "@/lib/sfl/finale";
import "@/components/sfl/finale-or.css";

/** Une fois par session de l'onglet : une navigation interne ne la rejoue pas. */
const VUE = "sfl-intro-finale";
const DUREE_MS = 2400;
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
      <div className="intro-finale__rayons" aria-hidden />
      <div className="intro-finale__centre">
        <span className="intro-finale__sigle">
          <SigleLigue ligue="sfl" hauteur={26} />
        </span>
        <p className="intro-finale__titre">La finale.</p>
        <p className="intro-finale__date">{FINALE.jour} · {FINALE.lieu}</p>
      </div>
    </div>
  );
}
