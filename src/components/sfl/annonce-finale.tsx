"use client";

// L'annonce de la finale à l'ouverture de l'app (Bola, 20/12 : « il faut
// l'annoncer aux joueurs […] un truc dans l'app »). Une fois par joueur, tous
// appareils confondus (rangements.ts), du lundi 21/12 au soir de la finale
// (lib/sfl/finale.ts) : la date et le lieu, puis les trois matchs, chacun
// avec ses dix places du Pépite d'Or ; celui du joueur s'allume, avec sa place.
// Chaque match porte son coefficient, ×1,5, ×2, ×3 (FINALE_PEPITE, saisie/engine.ts).
// C'est aussi la convocation (Bola, 21/12 : « Je veux que ça soit la
// convocation et que le mec il mette je viens pour ça ») : sous les trois
// matchs, le même geste scellé que la convocation de la Map (presence-panel),
// avec les mêmes portes (suspendu, adhésion), et « Voir sur la Map » ouvre la
// fiche du dimanche, à l'adresse de Péronne.

import { useId, useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useSeason } from "@/components/sfl/season-provider";
import { FINALE, maFinale } from "@/lib/sfl/finale";
import { ranger } from "@/lib/sfl/rangements";
import { FINALE_PEPITE } from "@/lib/sfl/saisie/engine";
import { cn } from "@/lib/utils";
import { useHeuresFinale } from "@/hooks/use-heures-finale";
import { usePresence } from "@/hooks/use-presence";
import { useAbonnementRequis } from "@/hooks/use-abonnement-requis";
import { ReponseScellee } from "@/components/sfl/reponse-scellee";
import { Suspendu } from "@/components/sfl/cartons/mes-cartons";
import { AbonnementRequis } from "@/components/sfl/bola-plus-rappels";
import "@/components/sfl/finale-or.css";

const rang = (n: number) => (n === 1 ? "1er" : `${n}e`);

const VUE = (nom: string) => `sfl-annonce-finale-${nom}`;

export function annonceFinaleVue(nom: string): boolean {
  try {
    return localStorage.getItem(VUE(nom)) !== null;
  } catch {
    return false;
  }
}

export function AnnonceFinale({ nom, onFermer }: { nom: string; onFermer: () => void }) {
  const { players } = useSeason();
  const router = useRouter();
  const reduit = useReducedMotion();
  const titre = useId();
  const moi = useMemo(() => maFinale(players, nom), [players, nom]);
  const heures = useHeuresFinale();
  const p = usePresence();
  const requis = useAbonnementRequis() && !p.mine;
  const entre = (delai: number) => ({
    initial: reduit ? false : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: reduit ? 0 : delai },
  });

  function fermer() {
    ranger(VUE(nom), String(Date.now()));
    onFermer();
  }

  return (
    <motion.div
      key="annonce-finale"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titre}
      className="dark fixed inset-0 z-[55] flex flex-col items-center justify-center gap-7 overflow-y-auto bg-black/92 px-6 text-foreground backdrop-blur-sm"
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <motion.div {...entre(0.05)} className="flex w-full max-w-[340px] flex-col gap-2">
        <span className="mono-label text-etiquette text-white/50">
          J{FINALE.j} · {FINALE.jour}
        </span>
        <h2 id={titre} className="titre-lettrage text-[44px] leading-[0.95] text-white">
          La finale.
        </h2>
        <p className="text-ligne leading-snug text-white/60">{FINALE.adresse}. Un terrain, trois matchs, du monde autour.</p>
      </motion.div>

      {/* Les trois matchs, la finale en dernier ; le mien s'allume. */}
      <div className="flex w-full max-w-[340px] flex-col gap-2">
        {FINALE.matchs.map((m, i) => {
          const mien = moi?.match?.n === m.n;
          return (
            <motion.div
              key={m.n}
              initial={reduit ? false : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: reduit ? 0 : 0.2 + i * 0.08 }}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-4 py-3",
                mien ? "bg-white text-black shadow-[0_0_32px_rgba(255,255,255,0.3)]" : "bg-white/[0.07] text-white",
              )}
            >
              <span className={cn("mono-label w-[58px] text-etiquette", mien ? "text-black/50" : "text-white/40")}>{heures[i]}</span>
              <span className="flex flex-1 items-center gap-2 text-lecture font-bold">
                {m.nom}
                <span className={cn("rounded-md px-1.5 py-0.5 text-petit font-extrabold", mien ? "bg-black text-white" : "bg-white text-black")}>×{String(FINALE_PEPITE.coefs[i]).replace(".", ",")}</span>
              </span>
              <span className={cn("text-ligne font-semibold tabular-nums", mien ? "text-black" : "text-white/50")}>
                {mien && moi ? `Toi · ${rang(moi.place)}` : `${rang(m.de)} → ${rang(m.a)}`}
              </span>
            </motion.div>
          );
        })}
        {moi && !moi.match && (
          <motion.p {...entre(0.45)} className="pt-1 text-center text-ligne text-white/50">
            {`Toi · ${rang(moi.place)} au Pépite d'Or`}
          </motion.p>
        )}
      </div>

      <motion.p {...entre(0.45)} className="w-full max-w-[340px] text-ligne leading-snug text-white/60">
        Victoire +{FINALE_PEPITE.victoire}. Si tu gagnes, tes buts et passes D comptent triple en finale, double en petite finale, et une fois et demie au Bronze.
      </motion.p>

      {/* La convocation : le geste scellé, comme sur la Map. */}
      <motion.div {...entre(0.5)} className="flex w-full max-w-[340px] flex-col items-center gap-1">
        {p.suspendu ? (
          <Suspendu j={p.suspendu.j} className="w-full" />
        ) : requis ? (
          <AbonnementRequis j={p.journee} jour={p.jour} className="w-full" />
        ) : p.reponsesOuvertes ? (
          <>
            <ReponseScellee className="finale-or w-full" mine={p.mine} onRepondre={p.answer} />
            {!p.mine && <p className="mono-label mt-2 text-center text-white/40">Réponses jusqu&apos;à vendredi minuit</p>}
          </>
        ) : null}
        <div className="mt-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              fermer();
              router.push("/map?finale=1");
            }}
            className="bouton-discret px-5 py-3 text-ligne font-semibold"
          >
            Voir sur la Map
          </button>
          <button type="button" onClick={fermer} className="bouton-discret px-5 py-3 text-ligne font-semibold">
            Fermer
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
