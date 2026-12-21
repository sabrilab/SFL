"use client";

// Envoyer une notification — l'admin écrit un titre, un texte, choisit la
// page qui s'ouvre au toucher, et voit combien de téléphones la recevront.
// Deux cibles : toute la ligue, ou ceux qui viennent dimanche sans être
// abonnés à Bola Plus (Bola, 08/12 ; /api/push/envoyer, cible « presents »).
// « M'envoyer un essai » ne vise que ses propres téléphones ; l'envoi à toute
// la ligue demande une confirmation, car il ne se rattrape pas.
//
// Le compte d'abonnés se lit avec les droits de l'admin (RLS de
// push_abonnements) ; l'envoi passe par /api/push/envoyer.

import { useCallback, useEffect, useState } from "react";
import { Bell, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/lib/supabase";
import { TEXTE_MAX, TITRE_MAX, type Notif } from "@/lib/sfl/push";
import { ReglageNotifications } from "@/components/sfl/notifications/reglage-notifications";
import { CreerCle } from "@/components/sfl/notifications/creer-cle";
import { notificationsBranchees } from "@/lib/sfl/notifications";
import { cn } from "@/lib/utils";
import { BoutonRetour } from "@/components/layout/bouton-retour";

const PAGES = [
  { url: "/profil", label: "Ma carte" },
  { url: "/map", label: "Map" },
  { url: "/ligue", label: "Actus" },
  { url: "/profil/bola-plus", label: "Bola Plus" },
] as const;

/** Pour ceux qui viennent dimanche sans être abonnés (Bola, 08/12) : un brouillon que l'admin réécrit. */
const BROUILLON_PRESENTS: Notif = {
  titre: "Tu viens dimanche",
  texte:
    "Pense à ton adhésion SFL : prix premiers joueurs et statut Fondateur jusqu'à dimanche minuit.",
  url: "/profil/bola-plus",
};

type Cible = "ligue" | "presents" | "blesses";
type Presents = {
  joignables: string[];
  sansNotif: string[];
  telephones: number;
};

/** Pour les blessés (Bola, 21/12) : venir vivre la finale au bord du terrain. */
const BROUILLON_BLESSES: Notif = {
  titre: "La finale, viens la vivre",
  texte: "Dimanche 27, dernière journée à Péronne-en-Mélantois, rue du Marais. Fumigènes, public : viens regarder le match, dès midi.",
  url: "/map",
};

const BROUILLON: Notif = {
  titre: "Ta carte officielle t'attend",
  texte:
    "Ton visage, le maillot Bola : crée ta carte officielle en une minute.",
  url: "/profil",
};

async function jeton(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}

export default function NotificationsAdmin() {
  const session = useSession();
  const [notif, setNotif] = useState<Notif>(BROUILLON);
  const [abonnes, setAbonnes] = useState<{
    telephones: number;
    joueurs: number;
  } | null>(null);
  const [busy, setBusy] = useState<"essai" | "tous" | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const [branchees, setBranchees] = useState<boolean | null>(null);
  const [cible, setCible] = useState<Cible>("ligue");
  const [presents, setPresents] = useState<
    Presents | { erreur: string } | null
  >(null);

  useEffect(() => {
    void notificationsBranchees().then(setBranchees);
  }, []);

  const [tour, setTour] = useState(0);
  const compter = useCallback(() => setTour((t) => t + 1), []);

  useEffect(() => {
    if (!session?.server || !session.admin) return;
    void Promise.resolve(
      supabase().from("push_abonnements").select("user_id"),
    ).then(({ data }) => {
      if (data)
        setAbonnes({
          telephones: data.length,
          joueurs: new Set(data.map((r) => r.user_id)).size,
        });
    });
  }, [session?.server, session?.admin, tour]);

  // Ceux qui viennent dimanche, pas encore abonnés : lus par la route (Stripe), sans rien envoyer.
  useEffect(() => {
    if (cible === "ligue" || !session?.admin) return;
    let fini = false;
    void (async () => {
      const accessToken = await jeton();
      if (!accessToken) return;
      const r = await fetch("/api/push/envoyer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken, cible, compter: true }),
      });
      const j = (await r.json().catch(() => ({}))) as Partial<Presents> & {
        error?: string;
      };
      if (fini) return;
      setPresents(
        r.ok
          ? {
              joignables: j.joignables ?? [],
              sansNotif: j.sansNotif ?? [],
              telephones: j.telephones ?? 0,
            }
          : { erreur: j.error ?? "Liste illisible." },
      );
    })();
    return () => {
      fini = true;
    };
  }, [cible, session?.admin, tour]);

  if (!session?.admin) {
    return (
      <p className="px-5 py-10 text-center text-encre-3">
        Réservé à l&apos;admin.
      </p>
    );
  }

  const valide = notif.titre.trim().length > 0 && notif.texte.trim().length > 0;

  async function envoyer(essai: boolean) {
    const accessToken = await jeton();
    if (!accessToken) {
      toast.error("Reconnecte-toi pour envoyer.");
      return;
    }
    setBusy(essai ? "essai" : "tous");
    try {
      const r = await fetch("/api/push/envoyer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken,
          notif,
          essai,
          ...(cible !== "ligue" && !essai ? { cible } : {}),
        }),
      });
      const j = (await r.json().catch(() => ({}))) as {
        envoyes?: number;
        echecs?: number;
        error?: string;
      };
      if (!r.ok) throw new Error(j.error ?? "Envoi impossible.");
      const n = j.envoyes ?? 0;
      toast.success(
        n === 1 ? "Envoyée à 1 téléphone" : `Envoyée à ${n} téléphones`,
        {
          description: j.echecs ? `${j.echecs} n'ont pas répondu.` : undefined,
        },
      );
      setConfirmer(false);
      compter();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Envoi impossible.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-4 sm:py-8">
      <div className="flex items-center gap-2.5">
        <BoutonRetour />
        <span className="glass flex size-11 items-center justify-center rounded-2xl">
          <Bell className="size-5" />
        </span>
        <div>
          <p className="text-corps font-medium text-encre-3">Admin</p>
          <h1 className="text-titre-l font-bold tracking-tight">
            Notification
          </h1>
        </div>
      </div>

      {branchees === false && <CreerCle />}

      <ReglageNotifications />

      <div className="glass flex rounded-2xl p-1">
        {(
          [
            ["ligue", "Toute la ligue"],
            ["presents", "Viennent dimanche, pas abonnés"],
            ["blesses", "Les blessés"],
          ] as const
        ).map(([c, label]) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCible(c);
              setConfirmer(false);
              setPresents(null);
              setNotif(c === "presents" ? BROUILLON_PRESENTS : c === "blesses" ? BROUILLON_BLESSES : BROUILLON);
            }}
            className={cn(
              "flex-1 rounded-xl py-2.5 text-corps font-semibold",
              cible === c ? "bouton-principal" : "bouton-discret text-encre-3",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="flex flex-col gap-2.5">
        <input
          value={notif.titre}
          maxLength={TITRE_MAX}
          onChange={(e) => setNotif({ ...notif, titre: e.target.value })}
          placeholder="Titre"
          className="glass-soft rounded-2xl px-4 py-3.5 text-lecture font-semibold outline-none placeholder:text-encre-4"
        />
        <textarea
          value={notif.texte}
          maxLength={TEXTE_MAX}
          rows={3}
          onChange={(e) => setNotif({ ...notif, texte: e.target.value })}
          placeholder="Texte"
          className="glass-soft resize-none rounded-2xl px-4 py-3.5 text-lecture outline-none placeholder:text-encre-4"
        />
        <div className="glass flex rounded-2xl p-1">
          {PAGES.map((p) => (
            <button
              key={p.url}
              type="button"
              onClick={() => setNotif({ ...notif, url: p.url })}
              className={cn(
                "flex-1 rounded-xl py-2.5 text-corps font-semibold",
                notif.url === p.url
                  ? "bouton-principal"
                  : "bouton-discret text-encre-3",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {/* L'aperçu, comme sur un écran verrouillé. */}
      <div className="flex items-start gap-3 rounded-[22px] bg-foreground/[0.08] p-3.5 backdrop-blur">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" alt="" className="size-[38px] rounded-[9px]" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-ligne font-semibold">
              {notif.titre || "Titre"}
            </span>
            <span className="shrink-0 text-petit text-encre-3">maintenant</span>
          </div>
          <p className="text-ligne leading-snug text-encre-2">
            {notif.texte || "Texte"}
          </p>
        </div>
      </div>

      {cible !== "ligue" ? (
        <p className="px-1 text-corps text-encre-3">
          {presents === null
            ? " "
            : "erreur" in presents
              ? presents.erreur
              : presents.joignables.length === 0
                ? "Personne à prévenir."
                : `${presents.joignables.join(", ")} · ${presents.telephones} téléphone${presents.telephones > 1 ? "s" : ""}`}
          {presents &&
            !("erreur" in presents) &&
            presents.sansNotif.length > 0 && (
              <>
                <br />
                Sans notifications : {presents.sansNotif.join(", ")}
              </>
            )}
        </p>
      ) : (
        <p className="px-1 text-corps text-encre-3">
          {abonnes === null
            ? " "
            : abonnes.joueurs === 0
              ? "Aucun joueur n'a encore activé les notifications."
              : `${abonnes.joueurs} joueur${abonnes.joueurs > 1 ? "s" : ""} · ${abonnes.telephones} téléphone${abonnes.telephones > 1 ? "s" : ""}`}
        </p>
      )}

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          disabled={!valide || busy !== null || !branchees}
          onClick={() => envoyer(true)}
          className="bouton-secondaire bouton--mauve flex items-center justify-center gap-2 py-[14px] text-lecture font-bold disabled:opacity-40"
        >
          {busy === "essai" && <Loader2 className="size-4 animate-spin" />}
          M&apos;envoyer un essai
        </button>
        {!confirmer ? (
          <button
            type="button"
            disabled={
              !valide ||
              busy !== null ||
              !branchees ||
              !(cible !== "ligue"
                ? presents && !("erreur" in presents) && presents.telephones
                : abonnes?.telephones)
            }
            onClick={() => setConfirmer(true)}
            className="bouton-principal bouton--mauve py-[15px] text-lecture font-bold disabled:opacity-40"
          >
            {cible === "blesses"
              ? "Envoyer aux blessés"
              : cible === "presents"
              ? "Envoyer à ceux qui viennent"
              : "Envoyer à toute la ligue"}
          </button>
        ) : (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => envoyer(false)}
            className="bouton-principal bouton--braise flex items-center justify-center gap-2 py-[15px] text-lecture font-bold disabled:opacity-40"
          >
            {busy === "tous" && <Loader2 className="size-4 animate-spin" />}
            {(() => {
              const n =
                cible !== "ligue"
                  ? presents && !("erreur" in presents)
                    ? presents.telephones
                    : 0
                  : (abonnes?.telephones ?? 0);
              return `Confirmer l'envoi à ${n} téléphone${n > 1 ? "s" : ""}`;
            })()}
          </button>
        )}
      </div>
    </div>
  );
}
