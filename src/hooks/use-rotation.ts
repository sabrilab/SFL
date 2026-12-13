"use client";

// Le document de la rotation à trois équipes d'une journée (lib/sfl/rotation.ts,
// 13/12/2026) : gardé sur l'appareil à chaque geste (localStorage, il tient
// au rechargement et hors réseau), puis envoyé à la base (public.rotation_direct,
// l'admin seul) une demi-seconde après le dernier geste. À l'ouverture, la
// version la plus récente gagne, celle de la base ou celle de l'appareil :
// un autre admin reprend la rotation là où elle en est.

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/hooks/use-session";
import { lireRotation, type EtatRotation } from "@/lib/sfl/rotation";

export type EtatEnvoi = "appareil" | "envoi" | "base" | "refus";

const cleLocale = (j: number) => `sfl-rotation-j${j}`;
const absente = (code?: string) => code === "PGRST202" || code === "42883" || code === "42P01" || code === "PGRST205";

function lireLocal(j: number): EtatRotation | null {
  try {
    return lireRotation(JSON.parse(window.localStorage.getItem(cleLocale(j)) ?? "null"));
  } catch {
    return null;
  }
}
function ecrireLocal(s: EtatRotation) {
  try {
    window.localStorage.setItem(cleLocale(s.j), JSON.stringify(s));
  } catch {
    /* stockage indisponible */
  }
}

export function useRotation(j: number | null, neuve: () => EtatRotation) {
  const session = useSession();
  const serveur = !!session?.server;
  const [etat, setEtat] = useState<EtatRotation | null>(null);
  const [envoi, setEnvoi] = useState<EtatEnvoi>("appareil");
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const neuveRef = useRef(neuve);
  useEffect(() => {
    neuveRef.current = neuve;
  }, [neuve]);

  // L'ouverture : l'appareil, puis la base si elle est plus récente.
  useEffect(() => {
    if (j == null) return;
    let fini = false;
    const local = lireLocal(j);
    Promise.resolve().then(() => {
      if (!fini) setEtat(local ?? neuveRef.current());
    });
    if (!serveur) return;
    void (async () => {
      try {
        const { data, error } = await supabase().rpc("rotation_du_jour", { p_j: j });
        if (fini) return;
        if (error) {
          if (!absente(error.code)) setEnvoi("refus");
          return;
        }
        const base = lireRotation(data);
        if (base && (base.majLe ?? 0) > (local?.majLe ?? 0)) {
          ecrireLocal(base);
          setEtat(base);
        }
        setEnvoi("base");
      } catch {
        /* hors ligne : l'appareil fait foi */
      }
    })();
    return () => {
      fini = true;
    };
  }, [j, serveur]);

  const envoyer = useCallback(
    (s: EtatRotation) => {
      if (!serveur) return;
      if (minuteur.current) clearTimeout(minuteur.current);
      setEnvoi("envoi");
      minuteur.current = setTimeout(async () => {
        try {
          const { data, error } = await supabase().rpc("rotation_direct", { p_j: s.j, p_data: s });
          setEnvoi(error || !(data as { ok?: boolean } | null)?.ok ? (error && absente(error.code) ? "appareil" : "refus") : "base");
        } catch {
          setEnvoi("refus");
        }
      }, 500);
    },
    [serveur]
  );

  /** Un geste : l'écran, l'appareil, puis la base. */
  const poser = useCallback(
    (s: EtatRotation) => {
      const n = { ...s, majLe: Date.now() };
      setEtat(n);
      ecrireLocal(n);
      envoyer(n);
    },
    [envoyer]
  );

  // Revenu en ligne, ou l'app rouverte : renvoyer la dernière version.
  useEffect(() => {
    const relancer = () => {
      if (document.visibilityState === "visible" && etat && envoi === "refus") envoyer(etat);
    };
    window.addEventListener("online", relancer);
    document.addEventListener("visibilitychange", relancer);
    return () => {
      window.removeEventListener("online", relancer);
      document.removeEventListener("visibilitychange", relancer);
    };
  }, [etat, envoi, envoyer]);

  return { etat, poser, envoi };
}
