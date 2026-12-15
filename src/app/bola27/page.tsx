"use client";

// getbola.app/bola27 : le guichet de l'accès anticipé à Bola 27 (15/12/2026).
//
// Bola, vocal : « les gens qui pourront se connecter [à Bola 27], ce sera que les gens qui auront l'autorisation et qui
// auront rejoint l'adhésion. Pour le moment, parce qu'on leur a proposé un accès anticipé. » Puis : « eux, faudra leur
// faire une espèce d'introduction trop stylée où […] on reprend la carte Bola et on dit : Voici ton avatar en 3D ».
//
// Le jeu (bola27.vercel.app, un site statique sans compte) ouvre cette page dans une fenêtre, avec ?retour=<son
// adresse>. Ici, le joueur est connecté (sinon la porte de l'app, AuthGate, lui demande de l'être) :
//   1. /api/bola27/pass lit son adhésion (Stripe) ou s'il est admin, et rend un pass signé (lib/sfl/pass-bola27.server.ts) ;
//   2. sa carte (PlayerCard, la vraie) est photographiée en PNG (capturerCartePng, card-3d.tsx), avec sa photo à part :
//      le jeu en tire son avatar 3D pour l'intro ;
//   3. le tout repart au jeu par postMessage, à la seule adresse permise (lib/sfl/bola27-retour.ts), et la fenêtre se
//      ferme. Sans fenêtre d'origine (ouverte dans le même onglet), la page renvoie au jeu avec le pass seul (#pass=…) :
//      le jeu s'ouvre alors sans l'intro de la carte.
// Pas adhérent : « Adhérer » mène au paywall de la SFL (/profil/bola-plus).

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PlayerCard } from "@/components/sfl/player-card";
import { capturerCartePng } from "@/components/sfl/card-3d";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { usePhotoPerso } from "@/hooks/use-player-photo";
import { supabase } from "@/lib/supabase";
import { BOLA27, retourBola27 } from "@/lib/sfl/bola27-retour";

type Etat = "verif" | "carte" | "envoye" | "refus" | "erreur";

async function enDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const b = await (await fetch(url, { signal: AbortSignal.timeout(8000) })).blob();
    return await new Promise((ok, ko) => {
      const l = new FileReader();
      l.onload = () => ok(l.result as string);
      l.onerror = ko;
      l.readAsDataURL(b);
    });
  } catch {
    return null;
  }
}

export default function PageBola27() {
  const { me, player } = useMyPlayer();
  const sienne = player && player.name === me ? player : undefined;
  const photo = usePhotoPerso(me);
  const carte = useRef<HTMLDivElement>(null);
  const [etat, setEtat] = useState<Etat>("verif");
  const [pass, setPass] = useState<string | null>(null);
  const parti = useRef(false);

  // 1. le pass
  useEffect(() => {
    let fini = false;
    (async () => {
      try {
        const { data } = await supabase().auth.getSession();
        const j = data.session?.access_token;
        const r = await fetch("/api/bola27/pass", { method: "POST", headers: j ? { Authorization: `Bearer ${j}` } : {}, signal: AbortSignal.timeout(15000) });
        if (fini) return;
        if (r.status === 403) return setEtat("refus");
        const d = (await r.json().catch(() => null)) as { pass?: string } | null;
        if (!r.ok || !d?.pass) return setEtat("erreur");
        setPass(d.pass);
        setEtat("carte");
      } catch {
        if (!fini) setEtat("erreur");
      }
    })();
    return () => {
      fini = true;
    };
  }, []);

  // 2. et 3. la carte, puis le retour au jeu
  useEffect(() => {
    if (etat !== "carte" || !pass || parti.current) return;
    const retour = retourBola27(new URLSearchParams(window.location.search).get("retour")) ?? new URL(BOLA27);
    const opener = window.opener as Window | null;
    if (!opener || opener.closed) {
      parti.current = true;
      window.location.replace(`${retour.origin}${retour.pathname}#pass=${pass}`);
      return;
    }
    // la carte a le temps de recevoir sa photo et ses polices
    const t = setTimeout(async () => {
      if (parti.current) return;
      parti.current = true;
      let png: string | null = null;
      try {
        if (carte.current && sienne) png = await capturerCartePng(carte.current, 2);
      } catch {}
      const ph = await enDataUrl(photo);
      opener.postMessage({ type: "bola27-pass", pass, carte: png, photo: ph }, retour.origin);
      setEtat("envoye");
      setTimeout(() => window.close(), 400);
    }, 900);
    return () => clearTimeout(t);
  }, [etat, pass, sienne, photo]);

  const titre =
    etat === "refus" ? "Réservé aux adhérents." : etat === "erreur" ? "Ça n'a pas marché." : etat === "envoye" ? "C'est bon." : "Bola 27";

  return (
    <main className="flex min-h-full flex-col items-center justify-center gap-8 bg-black px-6 py-12 text-white">
      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/50">Accès anticipé</p>
      <h1 className="text-center text-[34px] font-bold leading-none tracking-[-0.03em]">{titre}</h1>
      {(etat === "verif" || etat === "carte" || etat === "envoye") && sienne && (
        <div ref={carte} className={etat === "verif" ? "opacity-40 transition-opacity" : "transition-opacity"}>
          <PlayerCard player={sienne} size={1} />
        </div>
      )}
      {etat === "envoye" && <p className="text-sm text-white/60">Retourne sur Bola 27.</p>}
      {etat === "refus" && (
        <div className="flex w-full max-w-xs flex-col gap-3">
          <Link href="/profil/bola-plus" className="rounded-full bg-white py-3 text-center text-sm font-semibold text-black">
            Adhérer
          </Link>
          <button onClick={() => window.close()} className="rounded-full border border-white/20 py-3 text-sm font-semibold">
            Fermer
          </button>
        </div>
      )}
      {etat === "erreur" && (
        <button onClick={() => window.location.reload()} className="rounded-full bg-white px-8 py-3 text-sm font-semibold text-black">
          Réessayer
        </button>
      )}
    </main>
  );
}
