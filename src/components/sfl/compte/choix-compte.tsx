"use client";

// Joueur ou supporter (Bola, 17/12/2026 ; lib/sfl/compte.ts) : les deux réponses à « Tu viens pour… »,
// en deux grandes pastilles comme « Homme ou femme ? » ; l'écran de l'accueil qui la pose aux
// comptes d'avant le 17/12 (EtapeCompte) ; et la ligne de Réglages qui permet d'en changer.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { useSession } from "@/hooks/use-session";
import { choisirCompte, useMonCompte, type Compte } from "@/lib/sfl/compte";
import { cn } from "@/lib/utils";
import { BoutonPrincipal, Corps, Titre, useContexteAccueil } from "@/components/sfl/accueil/cadre";

const CHOIX: { id: Compte; titre: string; ligne: string; trace: string }[] = [
  // Un ballon : jouer.
  { id: "joueur", titre: "Jouer", ligne: "Ta carte notée, tes matchs", trace: "M60 14a46 46 0 1 0 0.01 0M60 38l20 15-8 24H48l-8-24z" },
  // Un œil : suivre.
  { id: "supporter", titre: "Suivre", ligne: "Les Actus, tes joueurs", trace: "M10 60s19-32 50-32 50 32 50 32-19 32-50 32S10 60 10 60zM60 46a14 14 0 1 0 0.01 0" },
];

/** Les deux réponses, en grandes pastilles. */
export function DeuxComptes({ valeur, onChange }: { valeur: Compte | null; onChange: (c: Compte) => void }) {
  const reduit = useReducedMotion();
  return (
    <div className="flex items-start justify-center gap-[34px]">
      {CHOIX.map((c) => {
        const pris = valeur === c.id;
        return (
          <motion.button
            key={c.id}
            type="button"
            aria-pressed={pris}
            onClick={() => {
              if (pris) return;
              navigator.vibrate?.(10);
              onChange(c.id);
            }}
            initial={false}
            animate={pris ? { scale: 1, y: 0, opacity: 1 } : { scale: 0.94, y: 6, opacity: 0.75 }}
            whileTap={{ scale: 0.9 }}
            transition={reduit ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 16 }}
            className="flex w-[134px] flex-col items-center gap-[13px] outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <svg viewBox="0 0 120 120" width={134} height={134} aria-hidden className="overflow-visible">
              <circle
                cx={60}
                cy={60}
                r={58}
                fill={pris ? "#f4f5f2" : "rgba(255,255,255,0.05)"}
                stroke={pris ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.32)"}
                strokeWidth={1.4}
              />
              <path
                d={c.trace}
                transform="translate(60 60) scale(0.5) translate(-60 -60)"
                fill="none"
                stroke={pris ? "#1b1c20" : "rgba(255,255,255,0.45)"}
                strokeWidth={8}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            <span className={cn("text-lecture font-bold", pris ? "text-white" : "text-white/55")}>{c.titre}</span>
            <span className={cn("-mt-[8px] text-center text-corps leading-tight", pris ? "text-white/70" : "text-white/35")}>{c.ligne}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

/**
 * L'écran de l'accueil pour un compte d'avant le 17/12 qui n'a pas encore dit s'il joue (accueil.tsx).
 * `onFini(c)` : l'accueil retire, pour un supporter, ce qui ne regarde que les joueurs.
 */
export function EtapeCompte({ onFini }: { onFini: (c: Compte) => void }) {
  const { demo } = useContexteAccueil();
  const session = useSession();
  const { player } = useMyPlayer();
  const [c, setC] = useState<Compte | null>(null);
  const [envoi, setEnvoi] = useState(false);
  async function continuer() {
    if (!c) return;
    navigator.vibrate?.(12);
    if (!demo && session?.user) {
      setEnvoi(true);
      const ok = await choisirCompte(session.user, player.name, c);
      setEnvoi(false);
      if (!ok) toast.error("Pas enregistré. Tu pourras le changer dans Réglages.");
    }
    onFini(c);
  }
  return (
    <Corps pied={<BoutonPrincipal disabled={!c || envoi} eteint={!c} onClick={() => void continuer()}>Continuer</BoutonPrincipal>}>
      <Titre>Tu viens pour ?</Titre>
      <div className="mt-[34px]">
        <DeuxComptes valeur={c} onChange={setC} />
      </div>
    </Corps>
  );
}

/** Réglages : joueur ou supporter. Passer joueur rouvre l'app, et l'accueil demande la fiche de foot. */
export function ReglageCompte() {
  const compte = useMonCompte();
  const session = useSession();
  const { player } = useMyPlayer();
  const router = useRouter();
  const [envoi, setEnvoi] = useState(false);
  // Le Staff ne se choisit ni ne se quitte ici : l'admin le donne (Bola, 21/12).
  if (compte === undefined || compte === "staff" || session?.admin) return null;
  async function choisir(c: Compte) {
    if (c === compte || !session?.user || envoi) return;
    setEnvoi(true);
    const ok = await choisirCompte(session.user, player.name, c);
    setEnvoi(false);
    if (!ok) {
      toast.error("Pas de réseau. Réessaie dans un instant.");
      return;
    }
    // Joueur : l'accueil lui demande ce qui manque à sa fiche (gabarit, pied, poste).
    if (c === "joueur") window.location.assign("/");
    else router.replace("/ligue");
  }
  return (
    <div role="radiogroup" aria-label="Compte" className="glass flex rounded-2xl p-1">
      {CHOIX.map((x) => {
        const active = (compte ?? "joueur") === x.id;
        return (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={envoi}
            onClick={() => void choisir(x.id)}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 rounded-xl py-3 text-ligne font-semibold",
              active ? "bouton-principal" : "bouton-discret text-encre-3"
            )}
          >
            <span className="relative">{x.id === "joueur" ? "Joueur" : "Supporter"}</span>
            <span className={cn("relative text-legende font-medium", active ? "bouton-sous" : "text-encre-4")}>{x.ligne}</span>
          </button>
        );
      })}
    </div>
  );
}
