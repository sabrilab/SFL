"use client";

// Le bouton « Je veux jouer » (Bola, 17/12) : à la place de « Je viens » pour
// qui n'est pas dans la SFL (joueur venu par un parrain, supporter). Il
// prévient les admins (lib/sfl/demande-sfl.ts) ; une fois parti, il devient
// « Demande envoyée ». Il dit que la première journée est offerte à qui n'a
// jamais joué (Bola, 25/12) : dessous, ou dans le bouton sur la Map (`offre`).

import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { useJourneeOfferte } from "@/hooks/use-abonnement-requis";
import { useSession } from "@/hooks/use-session";
import { demanderSfl, useDemandeSfl } from "@/lib/sfl/demande-sfl";
import { useStaff } from "@/lib/sfl/compte";
import { JOURNEE_OFFERTE } from "@/lib/sfl/sfl-payant";
import { cn } from "@/lib/utils";

export function JeVeuxJouer({ className, style, offre = "dessous" }: { className?: string; style?: React.CSSProperties; offre?: "dessous" | "dedans" }) {
  const nom = useSession()?.name ?? null;
  const envoyee = useDemandeSfl();
  const [enCours, setEnCours] = useState(false);
  // Le Staff (coach, média, organisation) ne demande pas à jouer : il est déjà de la ligue.
  const staff = useStaff();
  const offerte = useJourneeOfferte();
  if (staff) return null;

  const bouton = envoyee ? (
    <span className={cn(className, "pointer-events-none opacity-80")} style={style}>
      <Check className="size-[1em]" strokeWidth={3} /> Demande envoyée
    </span>
  ) : (
    <button
      type="button"
      disabled={enCours}
      onClick={async () => {
        navigator.vibrate?.(10);
        setEnCours(true);
        const ok = await demanderSfl(nom);
        setEnCours(false);
        if (ok) toast.success("C'est envoyé à l'admin.");
        else toast.error("Envoi impossible. Réessaie dans un instant.");
      }}
      className={className}
      style={style}
    >
      Je veux jouer
      {offerte && offre === "dedans" && <span className="font-medium opacity-70">1re journée offerte</span>}
    </button>
  );

  if (!offerte || offre === "dedans") return bouton;
  return (
    <div className="flex w-full flex-col gap-2">
      {bouton}
      <p className="text-center text-petit text-encre-3">{JOURNEE_OFFERTE}</p>
    </div>
  );
}
