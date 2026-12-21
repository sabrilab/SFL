"use client";

// Le vote du public (lib/sfl/vote-public.ts, Bola, 21/12/2026) : dans les Actus, sous le vote du
// jour, pour qui ne joue pas la journée (supporter, joueur venu par un parrain, membre au repos).
// Trois gestes : son coup de cœur parmi les joueurs de la journée, équipe par équipe ; « Je suis
// au stade » (la position du téléphone, une fois) ou « Je regarde le live » (le code affiché sur
// le live Twitch) ; « Voter ». La route api/ligue/vote-public vérifie tout et garde la voix.
//
// Ouvert comme le vote des joueurs (votesOuvertsPour, sur le direct). Les voix restent cachées
// jusqu'au bout, comme celles des joueurs : l'admin seul les lit (Admin → Journée). Un admin ne
// le voit pas ici : il y a le code du live et le décompte.

import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, MapPin, Tv } from "lucide-react";
import { toast } from "sonner";
import { useSeason } from "@/components/sfl/season-provider";
import { Nom } from "@/components/sfl/nom";
import { useSession } from "@/hooks/use-session";
import { useIsClient } from "@/hooks/use-is-client";
import { useMaintenant } from "@/hooks/use-missions";
import { supabase } from "@/lib/supabase";
import { placeDuVotant, votesOuvertsPour } from "@/lib/sfl/votes";
import { equipesDeLaJournee, type PreuvePublic } from "@/lib/sfl/vote-public";
import { cn } from "@/lib/utils";

async function jeton(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}

function position(): Promise<{ lat: number; lng: number }> {
  return new Promise((ok, ko) => {
    if (!navigator.geolocation) return ko(new Error("geo"));
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => ko(e),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  });
}

export function VotePublic({ className = "mx-4 md:mx-0" }: { className?: string }) {
  const session = useSession();
  const isClient = useIsClient();
  const { journeesDirect, saisonLue } = useSeason();
  const maintenant = useMaintenant();
  const moi = session?.server && !session.enAttente ? session.name : null;
  const journees = useMemo(() => {
    if (!isClient || !moi || session?.admin) return [];
    return votesOuvertsPour(saisonLue, journeesDirect, moi, maintenant, "ouverts").filter((j) => !placeDuVotant(j, moi));
  }, [isClient, moi, session?.admin, saisonLue, journeesDirect, maintenant]);
  return (
    <>
      {journees.map((j) => (
        <Bulletin key={j.j} j={j.j} className={className} />
      ))}
    </>
  );
}

function Bulletin({ j, className }: { j: number; className?: string }) {
  const { saisonLue } = useSeason();
  const equipes = useMemo(() => equipesDeLaJournee(saisonLue, j), [saisonLue, j]);
  const [mien, setMien] = useState<string | null>(null);
  const [change, setChange] = useState(false);
  const [choix, setChoix] = useState<string | null>(null);
  const [preuve, setPreuve] = useState<PreuvePublic | null>(null);
  const [code, setCode] = useState("");
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    let fini = false;
    void (async () => {
      const t = await jeton();
      if (!t) return;
      const r = await fetch(`/api/ligue/vote-public?j=${j}`, { headers: { Authorization: `Bearer ${t}` } }).catch(() => null);
      const d = (await r?.json().catch(() => null)) as { mien?: { candidat: string } | null } | null;
      if (!fini && d?.mien) setMien(d.mien.candidat);
    })();
    return () => {
      fini = true;
    };
  }, [j]);

  async function voter() {
    if (!choix || !preuve || envoi) return;
    setEnvoi(true);
    try {
      const t = await jeton();
      if (!t) throw new Error("Connecte-toi pour voter.");
      const corps: Record<string, unknown> = { j, candidat: choix, preuve };
      if (preuve === "stade") {
        const ici = await position().catch(() => {
          throw new Error("Autorise ta position pour voter depuis le stade.");
        });
        Object.assign(corps, ici);
      } else corps.code = code;
      const r = await fetch("/api/ligue/vote-public", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` },
        body: JSON.stringify(corps),
      });
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!r.ok || !d.ok) throw new Error(d.error ?? "Vote pas enregistré.");
      navigator.vibrate?.(10);
      setMien(choix);
      setChange(false);
      toast.success("C'est voté.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Vote pas enregistré.");
    }
    setEnvoi(false);
  }

  if (equipes.length === 0) return null;

  return (
    <section className={cn("glass rounded-3xl p-5", className)}>
      <p className="mono-label text-primary">Vote du public · J{j}</p>
      <h2 className="mt-1 text-xl font-bold tracking-tight">Ton coup de cœur</h2>

      {mien && !change ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-lecture font-semibold">
            <Check className="size-4" strokeWidth={3} /> <Nom n={mien} />
          </span>
          <button type="button" onClick={() => setChange(true)} className="text-corps font-semibold text-encre-3">
            Changer
          </button>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-col gap-3">
            {equipes.map((e) => (
              <div key={e.equipe}>
                <p className="mono-label text-encre-3">{e.equipe}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {e.joueurs.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={choix === n}
                      onClick={() => setChoix(n)}
                      className={cn(
                        "h-9 rounded-full px-3.5 text-corps font-semibold transition-colors",
                        choix === n ? "bg-foreground text-background" : "bg-contraste/6 text-foreground",
                      )}
                    >
                      <Nom n={n} />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2">
            {(
              [
                { id: "stade", texte: "Je suis au stade", Icone: MapPin },
                { id: "live", texte: "Je regarde le live", Icone: Tv },
              ] as const
            ).map(({ id, texte, Icone }) => (
              <button
                key={id}
                type="button"
                aria-pressed={preuve === id}
                onClick={() => setPreuve(id)}
                className={cn(
                  "flex h-12 items-center justify-center gap-2 rounded-[14px] text-corps font-semibold transition-colors",
                  preuve === id ? "bg-foreground text-background" : "bg-contraste/6",
                )}
              >
                <Icone className="size-4" strokeWidth={2} /> {texte}
              </button>
            ))}
          </div>
          {preuve === "live" && (
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="Le code du live"
              aria-label="Le code affiché sur le live"
              className="mt-2 h-12 w-full rounded-[14px] bg-contraste/6 px-4 text-center font-mono text-lg tracking-[0.4em] outline-none placeholder:tracking-normal placeholder:text-encre-4"
            />
          )}

          <button
            type="button"
            disabled={!choix || !preuve || (preuve === "live" && code.length !== 4) || envoi}
            onClick={() => void voter()}
            className="bouton-encre mt-4 flex h-12 w-full items-center justify-center gap-2 text-[15px] font-semibold disabled:opacity-40"
          >
            {envoi && <Loader2 className="size-4 animate-spin" />}
            Voter
          </button>
        </>
      )}
    </section>
  );
}
