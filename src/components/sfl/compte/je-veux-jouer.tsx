"use client";

// Le bouton « Je veux jouer » (Bola, 17/12) : à la place de « Je viens » pour
// qui n'est pas dans la SFL (joueur venu par un parrain, supporter). Il
// prévient les admins (lib/sfl/demande-sfl.ts) ; une fois parti, il devient
// « Demande envoyée ».

import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/hooks/use-session";
import { demanderSfl, useDemandeSfl } from "@/lib/sfl/demande-sfl";
import { useStaff } from "@/lib/sfl/compte";
import { cn } from "@/lib/utils";

export function JeVeuxJouer({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const nom = useSession()?.name ?? null;
  const envoyee = useDemandeSfl();
  const [enCours, setEnCours] = useState(false);
  // Le Staff (coach, média, organisation) ne demande pas à jouer : il est déjà de la ligue.
  const staff = useStaff();
  if (staff) return null;

  if (envoyee)
    return (
      <span className={cn(className, "pointer-events-none opacity-80")} style={style}>
        <Check className="size-[1em]" strokeWidth={3} /> Demande envoyée
      </span>
    );

  return (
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
    </button>
  );
}
