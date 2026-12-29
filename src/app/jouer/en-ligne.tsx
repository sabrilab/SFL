"use client";

// (15/12, Sabri, au téléphone : « Est-ce que tu peux faire en sorte qu'on puisse jouer à 2 ? […] un truc facilité,
// pour que je puisse jouer avec mon pote […] lui il sera sur l'iPad, et moi sur le téléphone ») Jouer à deux, chacun sur
// son appareil : « À deux » sur l'écran d'avant-match. L'un crée le match (un code de quatre caractères, et un lien à
// envoyer), l'autre ouvre le lien ou tape le code. L'hôte joue les Noirs, son pote les Blancs, chacun avec ses
// commandes (boutons à l'écran, pouce, clavier ou manette), et chacun voit son équipe attaquer vers la droite.
//
// Le réseau : lib/jeu/reseau/salon.js (le relais, puis une liaison directe WebRTC quand elle passe : même Wi-Fi) ; le
// match : lib/jeu/reseau/synchro.js (les deux appareils jouent la même simulation, seules les commandes voyagent).
// L'échange de la page : l'hôte envoie « go » (graine, terrain, retard) ; l'invité prend le même terrain s'il le faut,
// lance, et répond « parti » ; l'hôte lance alors à son tour. Plus de nouvelles de l'autre pendant 20 s : le match
// s'arrête, chacun revient à l'écran d'avant-match.
// (22/12) À la connexion, chacun envoie son nom et son avatar ; l'hôte compose les deux équipes avec (./effectifs.ts) et les
// envoie : les deux appareils ont les mêmes quatorze joueurs, au point de stat près. « go » les redit, il fait foi.

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { CLASSE_SCORE } from "@/lib/jeu/police.js";
import { creerSalon, lireCode } from "@/lib/jeu/reseau/salon.js";
import { retardPour } from "@/lib/jeu/reseau/synchro.js";
import { lireAvatar, type Apparence } from "./avatar";
import { memeMatch, type Humain } from "./effectifs";
import type { Terrain } from "./lieux";

export type MatchLigne = {
  enLigne: {
    lancer: (o: { graine: number; equipe: number; retard: number; envoyer: (o: unknown, vite?: boolean) => void; liaison: () => string }) => void;
    recevoir: (o: unknown) => void;
    quitter: () => void;
  };
};
type EtatSalon = { code: string; role: "hote" | "invite"; etat: "attente" | "connexion" | "connecte" | "perdu" | "complet"; direct: boolean; rtt: number | null };
type Salon = {
  readonly etat: EtatSalon;
  code: string;
  role: "hote" | "invite";
  envoyer: (o: unknown, vite?: boolean) => void;
  readonly liaison: "direct" | "relais";
  surJeu: (o: Message) => void;
  abonner: (f: (e: EtatSalon) => void) => () => void;
  fermer: () => void;
};
type Go = { t: "go"; n: number; graine: number; terrain: Terrain; retard: number; l: unknown };
type Message = Go | { t: "parti"; n: number } | { t: string; [k: string]: unknown };

/** Le lien à envoyer : la même page, avec le code. */
const lienDe = (code: string) => `${window.location.origin}${window.location.pathname}?salon=${code}`;

export function useEnLigne({
  match,
  terrain,
  choisirTerrain,
  phase,
  nom,
  equipes,
}: {
  match: React.RefObject<MatchLigne | null>;
  terrain: Terrain | null;
  choisirTerrain: (t: Terrain) => void;
  phase: string;
  /** Ton nom dans l'app, et les équipes du match chargé, sous leur forme réseau (null : pas encore prêt). */
  nom: string | null;
  equipes: unknown;
}) {
  const salon = useRef<Salon | null>(null);
  const [etat, setEtat] = useState<EtatSalon | null>(null);
  // ouvert d'emblée quand la page vient d'un lien (?salon=CODE)
  const [ouvert, setOuvert] = useState(() => typeof window !== "undefined" && !!lireCode(new URLSearchParams(window.location.search).get("salon")));
  const [masqueFin, setMasqueFin] = useState(false);
  const [enMatch, setEnMatch] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [goRecu, setGoRecu] = useState<Go | null>(null);
  const goAttente = useRef<Go | null>(null);
  const goHote = useRef<Go | null>(null);
  const [attendLui, setAttendLui] = useState(false);
  // (15/12) ton pote : son avatar (22/12 : sur son joueur) et son nom ; chez l'invité, les équipes de l'hôte
  const [pote, setPote] = useState<Humain | null>(null);
  const [equipesRecues, setEquipesRecues] = useState<unknown>(null);
  const redemande = useRef(-1);
  const numero = useRef(0);
  const panneauVu = useRef(true);
  const terrainVu = useRef(terrain);
  const equipesVues = useRef(equipes);
  useEffect(() => {
    terrainVu.current = terrain;
    equipesVues.current = equipes;
    // (25/12) l'hôte a lancé pendant que ce téléphone chargeait encore : quand le jeu dit qu'il est prêt, les équipes de
    // la page sont encore celles d'avant, et le « go » restait là pour toujours. Il part ici, une fois les bonnes affichées
    if (goAttente.current && match.current) tenter();
    // (tenter lit tout au présent, dans des refs)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terrain, equipes]);

  function lancer(go: Go, equipe: number) {
    const m = match.current;
    if (!m) return false;
    m.enLigne.lancer({ graine: go.graine, equipe, retard: go.retard, envoyer: (o, vite) => salon.current?.envoyer(o, vite), liaison: () => salon.current?.liaison ?? "relais" });
    setEnMatch(true);
    setOuvert(false);
    setMasqueFin(false);
    setMessage(null);
    return true;
  }
  /** L'invité : le « go » en attente part dès que le match est chargé, sur le terrain de l'hôte. */
  function tenter() {
    const go = goAttente.current;
    if (!go) return;
    if (go.terrain !== terrainVu.current) {
      choisirTerrain(go.terrain);
      return;
    }
    // (22/12) les équipes de l'hôte, si ce ne sont pas déjà elles (demandées une seule fois par « go »)
    if (!memeMatch(go.l, equipesVues.current)) {
      if (redemande.current !== go.n) setEquipesRecues(go.l);
      redemande.current = go.n;
      return;
    }
    if (lancer(go, 1)) {
      goAttente.current = null;
      setGoRecu(null);
      salon.current?.envoyer({ t: "parti", n: go.n });
    }
  }

  function fermer() {
    salon.current?.fermer();
    salon.current = null;
    setEtat(null);
    goHote.current = null;
    goAttente.current = null;
    setGoRecu(null);
    setAttendLui(false);
    setPote(null);
    setEquipesRecues(null);
    if (enMatch) match.current?.enLigne.quitter();
    setEnMatch(false);
  }

  function ouvrir(role: "hote" | "invite", code?: string) {
    salon.current?.fermer();
    const s = creerSalon({ role, code }) as unknown as Salon;
    salon.current = s;
    let envoye = false;
    s.abonner((e) => {
      // (25/12) l'aller-retour change à chaque seconde : panneau fermé, personne ne le lit, la page n'est pas redessinée pour lui
      setEtat((a) => (a && !panneauVu.current && a.code === e.code && a.role === e.role && a.etat === e.etat && a.direct === e.direct ? a : e));
      if (e.etat === "connecte" && !envoye) {
        envoye = true;
        s.envoyer({ t: "avatar", a: lireAvatar(), nom });
      }
    });
    s.surJeu = (o: Message) => {
      if (o.t === "avatar") {
        const { a, nom: n } = o as { a?: unknown; nom?: unknown };
        // (donnée venue d'un autre appareil : un objet simple, remis dans les bornes du schéma par le jeu)
        setPote({ avatar: a && typeof a === "object" && !Array.isArray(a) ? (a as Apparence) : null, nom: typeof n === "string" ? n.trim().slice(0, 18) : null });
      } else if (o.t === "equipes") {
        if (role === "invite") setEquipesRecues((o as { l?: unknown }).l ?? null);
      } else if (o.t === "go") {
        goAttente.current = o as Go;
        setGoRecu(o as Go);
        tenter();
      } else if (o.t === "parti") {
        const g = goHote.current;
        if (g && o.n === g.n) {
          goHote.current = null;
          setAttendLui(false);
          lancer(g, 0);
        }
      } else match.current?.enLigne.recevoir(o);
    };
  }

  // le lien ouvert (?salon=CODE) : on rejoint tout de suite (l'état arrive par l'abonnement)
  useEffect(() => {
    const c = lireCode(new URLSearchParams(window.location.search).get("salon"));
    if (!c) return;
    ouvrir("invite", c);
    return () => salon.current?.fermer();
    // (une seule fois, à l'ouverture de la page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // l'hôte montre ses équipes dès que son pote est là, et à chaque fois qu'elles changent
  const connecte = etat?.role === "hote" && etat.etat === "connecte";
  useEffect(() => {
    if (connecte && equipes) salon.current?.envoyer({ t: "equipes", l: equipes });
  }, [connecte, equipes]);

  // l'hôte lance : la graine et le retard de départ (selon l'aller-retour mesuré) partent chez l'invité ; ensuite, chaque
  // appareil règle le sien (25/12, reseau/synchro.js)
  function jouer() {
    const s = salon.current;
    if (!s || !terrain || !equipes) return;
    const go: Go = { t: "go", n: ++numero.current, graine: 1 + Math.floor(Math.random() * 100000), terrain, retard: retardPour(s.etat.rtt ?? NaN, s.liaison === "direct"), l: equipes };
    goHote.current = go;
    setAttendLui(true);
    setMessage(null);
    s.envoyer(go);
  }

  // plus de nouvelles de l'autre pendant 20 s en plein match : on arrête
  const perdu = etat?.etat === "perdu";
  useEffect(() => {
    if (!perdu || !enMatch) return;
    const t = window.setTimeout(() => {
      match.current?.enLigne.quitter();
      setEnMatch(false);
      setMessage("La connexion avec ton pote est coupée.");
      setOuvert(true);
    }, 20000);
    return () => clearTimeout(t);
  }, [perdu, enMatch, match]);

  // le panneau : ouvert à la demande, et de lui-même à la fin d'un match à deux (l'hôte relance, l'invité attend)
  const visible = ouvert || (enMatch && phase === "fin" && !masqueFin);
  useEffect(() => {
    panneauVu.current = visible;
  }, [visible]);
  const cacher = () => {
    setOuvert(false);
    setMasqueFin(true);
  };
  return { etat, pote, equipesRecues, visible, setOuvert, cacher, enMatch, message, attendLui, goRecu, ouvrir, fermer, jouer, perdu, surPret: tenter };
}

type EnLigne = ReturnType<typeof useEnLigne>;

/** Le panneau « À deux » : créer, rejoindre, le code, le lien, l'état de la liaison, lancer. */
export function PanneauDeux({ L, onFermer, onJouer }: { L: EnLigne; onFermer: () => void; /** (29/12) l'hôte choisit la map avant de lancer (page.tsx) ; pour rejouer, on reste sur la même */ onJouer: () => void }) {
  const [saisie, setSaisie] = useState("");
  const [copie, setCopie] = useState(false);
  const e = L.etat;
  const code = lireCode(saisie);
  const partager = async () => {
    if (!e) return;
    const url = lienDe(e.code);
    try {
      if (navigator.share) {
        await navigator.share({ title: "Bola 27", text: `Viens jouer contre moi sur Bola 27 · code ${e.code}`, url });
        return;
      }
    } catch {
      /* partage annulé : on copie */
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      /* presse-papiers refusé : le code reste lisible */
    }
  };
  const statut = !e
    ? null
    : e.etat === "complet"
      ? "Ce match a déjà deux joueurs."
      : e.etat === "perdu"
        ? "Connexion perdue…"
        : e.role === "hote"
          ? e.etat === "connecte"
            ? L.attendLui
              ? "Ton pote charge le match…"
              : "Ton pote est là."
            : "En attente de ton pote…"
          : e.etat === "connecte"
            ? L.goRecu
              ? "Chargement du match…"
              : "Connecté. Ton pote lance le match."
            : "Connexion au match…";
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/70 px-6 py-3" onPointerDown={(ev) => ev.stopPropagation()}>
      <div className="w-full max-w-[340px] rounded-[28px] border border-white/15 bg-[#0b0d10] p-6 text-center landscape:max-h-full landscape:py-4">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold uppercase tracking-[0.18em] text-white/60">À deux</span>
          <button onClick={onFermer} aria-label="Fermer" className="-mr-2 h-9 w-9 text-[22px] leading-none text-white/60">
            ×
          </button>
        </div>
        {L.message && <p className="mt-3 text-[14px] text-white/80">{L.message}</p>}
        {!e ? (
          <div className="mt-5 flex flex-col items-center gap-3">
            <button onClick={() => L.ouvrir("hote")} className="h-14 w-full rounded-full bg-white text-[17px] font-bold text-black">
              Créer un match
            </button>
            <div className="mt-3 flex w-full gap-2">
              <input
                value={saisie}
                onChange={(ev) => setSaisie(ev.target.value.toUpperCase().slice(0, 4))}
                placeholder="CODE"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                inputMode="text"
                className={cn("h-12 min-w-0 flex-1 rounded-full border border-white/30 bg-transparent text-center text-[22px] tracking-[0.35em] text-white placeholder:text-white/25 focus:border-white focus:outline-none", CLASSE_SCORE)}
              />
              <button
                disabled={!code}
                onClick={() => code && L.ouvrir("invite", code)}
                className="h-12 rounded-full border border-white/60 px-5 text-[15px] font-semibold text-white disabled:opacity-35"
              >
                Rejoindre
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col items-center gap-3">
            <div className={cn("text-[64px] leading-none tracking-[0.12em] text-white landscape:text-[48px]", CLASSE_SCORE)}>{e.code}</div>
            <p className="min-h-[20px] text-[14px] text-white/80">{statut}</p>
            <div className="flex items-center gap-2 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
              <span className={cn("h-1.5 w-1.5 rounded-full", e.etat === "connecte" ? "bg-white" : "bg-white/30")} />
              {e.role === "hote" ? "Noirs" : "Blancs"}
              {e.etat === "connecte" && <span>· {e.direct ? "Wi-Fi direct" : "Internet"}{e.rtt != null ? ` · ${e.rtt} ms` : ""}</span>}
            </div>
            {e.role === "hote" && (
              <>
                <button onClick={partager} className="mt-1 h-11 w-full rounded-full border border-white/60 text-[15px] font-semibold text-white">
                  {copie ? "Lien copié" : "Envoyer le lien"}
                </button>
                <button
                  disabled={e.etat !== "connecte" || L.attendLui}
                  onClick={L.enMatch ? L.jouer : onJouer}
                  className="h-14 w-full rounded-full bg-white text-[17px] font-bold text-black disabled:opacity-35"
                >
                  {L.enMatch ? "Rejouer" : "Jouer"}
                </button>
              </>
            )}
            <button onClick={L.fermer} className="mt-1 text-[13px] font-semibold uppercase tracking-[0.18em] text-white/50">
              Quitter
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** En plein match, la liaison qui flanche : un bandeau discret en haut. */
export function BandeauLigne({ L }: { L: EnLigne }) {
  if (!L.enMatch || !L.perdu) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+64px)] z-20 flex justify-center">
      <span className="rounded-full bg-black/80 px-4 py-1.5 text-[13px] font-semibold text-white">Connexion avec ton pote…</span>
    </div>
  );
}
