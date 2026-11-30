"use client";

// La 3D vivante d'un badge (badge-3d.tsx en tête de fichier dit le reste) :
// l'objet qui tourne et se fait tourner au doigt, dans la feuille d'un badge
// seulement. À part, et chargé à la demande (Objet3DVivant de badge-3d.tsx),
// pour que three.js ne soit pas dans le premier chargement des pages.

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { EMBLEMES } from "@/components/sfl/emblemes";
import type { Objet } from "@/lib/sfl/badges-3d/objets";
import { camera, construire, eclat, environnement, liberer, regler, teinteStudio, type Matiere } from "@/lib/sfl/badges-3d/rendu";
import { Aura, Objet3D } from "./badge-3d";

function mouvementReduit() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * L'objet en vraie 3D : il tourne doucement sur lui-même, et se fait tourner
 * au doigt (avec un peu d'élan). Son propre moteur WebGL, créé à l'ouverture
 * de la feuille et libéré à sa fermeture. Tant qu'il n'a pas rendu sa
 * première image, ou sans WebGL, l'image fixe tient sa place.
 */
export function Objet3DVivant({
  objet,
  matiere,
  taille,
  embleme,
}: {
  objet: Objet;
  matiere: Matiere;
  taille: number;
  embleme: typeof EMBLEMES.buts;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    renderer.setSize(taille, taille, false);
    regler(renderer);
    const env = environnement(renderer, teinteStudio(objet, matiere));
    const scene = new THREE.Scene();
    scene.add(eclat());
    const cam = camera();
    const objet3d = construire(objet, matiere, env);
    const pivot = new THREE.Group();
    pivot.add(objet3d);
    scene.add(pivot);

    const reduit = mouvementReduit();
    let vitesse = 0; // rad/s, l'élan du doigt
    let tire: { x: number; t: number } | null = null;
    const bas = (e: PointerEvent) => {
      tire = { x: e.clientX, t: performance.now() };
      canvas.setPointerCapture(e.pointerId);
    };
    const bouge = (e: PointerEvent) => {
      if (!tire) return;
      const t = performance.now();
      const dx = e.clientX - tire.x;
      pivot.rotation.y += (dx / taille) * Math.PI;
      vitesse = ((dx / taille) * Math.PI) / Math.max(0.008, (t - tire.t) / 1000);
      tire = { x: e.clientX, t };
    };
    const haut = () => {
      tire = null;
    };
    canvas.addEventListener("pointerdown", bas);
    canvas.addEventListener("pointermove", bouge);
    canvas.addEventListener("pointerup", haut);
    canvas.addEventListener("pointercancel", haut);

    let raf = 0;
    let avant = performance.now();
    let premiere = true;
    const image = (t: number) => {
      const dt = Math.min(0.05, (t - avant) / 1000);
      avant = t;
      if (!tire) {
        // L'élan du doigt retombe, puis l'objet revient de face et se balance
        // autour de sa pose : un bouclier ou une étoile ne passe jamais par la
        // tranche, où leur face (verre, logo) disparaît dans le noir.
        vitesse *= Math.exp(-dt * 2.4);
        pivot.rotation.y += vitesse * dt;
        const tour = Math.PI * 2;
        const face = Math.round(pivot.rotation.y / tour) * tour;
        const cible = face + (reduit ? 0 : Math.sin(t / 1700) * 0.5);
        const rappel = Math.max(0, 1 - Math.abs(vitesse) / 1.5);
        pivot.rotation.y += (cible - pivot.rotation.y) * Math.min(1, dt * 1.8) * rappel;
      }
      // Il flotte, à peine : une respiration lente.
      if (!reduit) pivot.position.y = Math.sin(t / 900) * 0.05;
      renderer.render(scene, cam);
      if (premiere) {
        premiere = false;
        setPret(true);
      }
      raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", bas);
      canvas.removeEventListener("pointermove", bouge);
      canvas.removeEventListener("pointerup", haut);
      canvas.removeEventListener("pointercancel", haut);
      liberer(env);
      renderer.dispose();
      setPret(false);
    };
  }, [objet, matiere, taille]);

  return (
    <span className="relative block" style={{ width: taille, height: taille }}>
      <Aura matiere={matiere} taille={taille} />
      {!pret && (
        <span className="absolute inset-0">
          <Objet3D objet={objet} matiere={matiere} taille={taille} embleme={embleme} />
        </span>
      )}
      <canvas
        ref={ref}
        aria-hidden
        className="absolute inset-0 touch-pan-y"
        style={{
          width: taille,
          height: taille,
          opacity: pret ? 1 : 0,
          filter: `drop-shadow(0 ${taille * 0.05}px ${taille * 0.07}px rgba(0,0,0,0.45))`,
        }}
      />
    </span>
  );
}
