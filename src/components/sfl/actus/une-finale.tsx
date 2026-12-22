"use client";

// La finale à la une des Actus (Bola, 21/12 : « une annonce bien en haut pour dire que la
// finale se joue »). Les trois visuels du carrousel de l'annonce (réseaux et Actus, rendus
// hors de l'app : /mnt/project-files/annonce-finale-peronne/v3), en tête du fil, sous la
// rangée de la Pépite d'Or, tant que dure la semaine de la finale (fenetreFinale,
// lib/sfl/finale.ts) : on les fait glisser, on touche « Voir sur la Map » pour la fiche en or.
// Pour tout le monde, joueurs ou non : un supporter peut venir regarder.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { fenetreFinale } from "@/lib/sfl/finale";
import { cn } from "@/lib/utils";

const VISUELS = [
  { src: "/sfl/finale/une-1.webp", alt: "La finale. Dimanche 27 décembre." },
  {
    src: "/sfl/finale/une-2.webp",
    alt: "Trois matchs, trois médailles : le Bronze à 12 h, points ×1,5 ; la petite finale à 13 h 30, points ×2 ; la finale à 15 h, points ×3.",
  },
  {
    src: "/sfl/finale/une-3.webp",
    alt: "On finit ensemble. Dis « Je viens » dans l'app.",
  },
] as const;

export function UneFinale({ className }: { className?: string }) {
  const router = useRouter();
  const rail = useRef<HTMLDivElement>(null);
  const [actif, setActif] = useState(0);
  const [visible, setVisible] = useState(false);

  // L'heure du téléphone, lue une fois montée (pas au rendu serveur).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lu une fois, côté client
    setVisible(fenetreFinale(new Date()));
  }, []);

  if (!visible) return null;

  // Toucher un visuel, ou « Je viens » : la Map sur la finale, son sticker en or choisi (Bola, 21/12).
  const allerALaFinale = () => router.push("/map?finale=1");

  const suivre = () => {
    const r = rail.current;
    if (!r) return;
    setActif(Math.round(r.scrollLeft / Math.max(1, r.clientWidth)));
  };
  const aller = (i: number) => {
    const r = rail.current;
    if (r) r.scrollTo({ left: i * r.clientWidth, behavior: "smooth" });
  };

  return (
    <section
      aria-label="La finale à la une"
      className={cn(
        "px-5 md:col-span-full md:mx-auto md:w-full md:max-w-[420px] md:px-0",
        className,
      )}
    >
      <div className="relative overflow-hidden rounded-[28px] bg-black shadow-[0_18px_50px_-20px_rgba(0,0,0,0.6)]">
        <div
          ref={rail}
          onScroll={suivre}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {VISUELS.map((v, i) => (
            <div key={v.src} className="relative w-full shrink-0 snap-center">
              <button
                type="button"
                onClick={allerALaFinale}
                aria-label={`${v.alt} Voir la finale sur la Map.`}
                className="block w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- visuels déjà à la bonne taille */}
                <img
                  src={v.src}
                  alt=""
                  loading={i === 0 ? "eager" : "lazy"}
                  draggable={false}
                  className="aspect-[9/16] w-full select-none object-cover"
                />
              </button>
              {/* Sur le dernier visuel, « Je viens » est un vrai bouton, là où le carrousel l'écrit. */}
              {i === VISUELS.length - 1 && (
                <button
                  type="button"
                  onClick={allerALaFinale}
                  className="absolute left-[5.6%] top-[80%] rounded-full bg-[linear-gradient(120deg,#b99449_0%,#d6b878_50%,#b8914a_100%)] px-7 py-3.5 text-lecture font-extrabold text-[#0A0A12] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.5)] active:scale-[0.97]"
                >
                  Je viens
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <div className="flex gap-1.5">
          {VISUELS.map((v, i) => (
            <button
              key={v.src}
              type="button"
              aria-label={`Visuel ${i + 1}`}
              onClick={() => aller(i)}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i === actif ? "w-5 bg-foreground" : "w-1.5 bg-foreground/30",
              )}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={allerALaFinale}
          className="flex-1 rounded-full bg-foreground py-3.5 text-lecture font-bold text-background active:scale-[0.98]"
        >
          Voir sur la Map
        </button>
      </div>
    </section>
  );
}
