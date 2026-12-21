"use client";

// Le vote du public, côté admin (Admin → Journée, sous la main sur le vote ; Bola, 21/12/2026) :
// le code du live à poser sur le stream Twitch (quatre chiffres tirés de la journée, que seul le
// serveur calcule : lib/sfl/vote-public.server.ts), et le décompte du public, au stade et en live.
// Relu toutes les 30 s tant que la page est ouverte.

import { useEffect, useState } from "react";
import { Tv } from "lucide-react";
import { jetonServeur } from "@/lib/sfl/auth/session";
import { Nom } from "@/components/sfl/nom";
import { cn } from "@/lib/utils";

interface Bilan {
  code: string | null;
  decompte: { nom: string; voix: number }[];
  stade: number;
  live: number;
}

export function VotePublicAdmin({ j, className }: { j: number; className?: string }) {
  const [bilan, setBilan] = useState<Bilan | null>(null);

  useEffect(() => {
    let fini = false;
    const lire = async () => {
      const t = await jetonServeur();
      if (!t) return;
      const r = await fetch(`/api/ligue/vote-public?j=${j}`, { headers: { Authorization: `Bearer ${t}` } }).catch(() => null);
      const d = (await r?.json().catch(() => null)) as Bilan | null;
      if (!fini && r?.ok && d && "decompte" in d) setBilan(d);
    };
    void lire();
    const id = window.setInterval(() => void lire(), 30_000);
    return () => {
      fini = true;
      window.clearInterval(id);
    };
  }, [j]);

  if (!bilan) return null;
  const total = bilan.stade + bilan.live;

  return (
    <div className={cn("glass-soft flex flex-col gap-2 rounded-champ px-4 py-3", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="mono-label text-encre-3">Vote du public</span>
        {bilan.code && (
          <span className="flex items-center gap-1.5 text-corps">
            <Tv className="size-3.5" strokeWidth={2} aria-hidden />
            Code du live <b className="font-mono tracking-[0.2em]">{bilan.code}</b>
          </span>
        )}
      </div>
      {total === 0 ? (
        <p className="text-corps text-encre-3">Aucune voix pour l&apos;instant</p>
      ) : (
        <>
          <p className="text-corps text-encre-3">
            {total} voix · {bilan.stade} au stade · {bilan.live} en live
          </p>
          <ol className="flex flex-col gap-1">
            {bilan.decompte.slice(0, 5).map((d, i) => (
              <li key={d.nom} className="flex items-center justify-between text-lecture">
                <span className={cn(i === 0 && "font-semibold")}>
                  <Nom n={d.nom} />
                </span>
                <span className="tabular-nums text-encre-2">{d.voix}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
