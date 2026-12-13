"use client";

// La rotation à trois équipes, dans l'admin (13/12/2026, J10 à 15 joueurs).
//
// Sabri, 13/12 : « un terrain avec les 3 équipes, un bouton changement
// d'équipe en fonction de qui perd, qui gagne, et toujours ma feuille de
// match avec les prénoms, les noms ». La règle est dans lib/sfl/rotation.ts.
// Trois vues : Terrain (le chrono de 5 minutes, les deux équipes en jeu et
// leur score de la manche, l'équipe qui attend, le changement calculé),
// Feuille (le bilan des équipes, les buts de chaque joueur, les manches) et
// Équipes (noms, couleurs, qui joue où, ajouter un joueur).
//
// Les joueurs de départ : les « Je viens » de la convocation du jour, sinon
// les lignes de la journée. Le document part en base à chaque geste
// (hooks/use-rotation.ts) : la journée compte pour les points Pépite, leur
// répartition reste à trancher avec Sabri.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Undo2 } from "lucide-react";
import { useSaisieAdmin } from "@/hooks/use-saisie-admin";
import { usePresence } from "@/hooks/use-presence";
import { useRotation } from "@/hooks/use-rotation";
import { prochaineJournee } from "@/lib/sfl/saisie/etat-journee";
import { memeDate } from "@/lib/sfl/saisie/mutations";
import { maintenant as heureDeLaLigue } from "@/lib/sfl/horloge";
import { deverrouiller, siffler } from "@/lib/sfl/sifflet";
import { haptique } from "@/lib/sfl/haptique";
import {
  ajouterBut,
  arreter,
  bilan,
  butsDansLaManche,
  butsDe,
  changer,
  chronoNeuf,
  COULEURS,
  DUREE_MANCHE,
  enCours,
  entrent,
  equipe,
  feuilleEnTexte,
  formatChrono,
  gagnent,
  IDS,
  joueursDe,
  lancer,
  resteDuChrono,
  rotationNeuve,
  sortent,
  verdict,
  type EtatRotation,
  type IdEquipe,
} from "@/lib/sfl/rotation";
import { cn } from "@/lib/utils";
import { useEstAdmin } from "../coquille";
import { Reserve, SegmenteClair } from "../ui-admin";
import { Feuille } from "../journee/ui";

type Vue = "terrain" | "feuille" | "equipes";

const prenom = (n: string) => n.split(" ")[0];
const uid = () => Math.random().toString(36).slice(2, 10);
/** L'heure d'un geste (dans un gestionnaire, jamais au rendu). */
const ici = () => Date.now();

function Pastille({ couleur, className }: { couleur: string; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-3.5 shrink-0 rounded-full ring-[1.5px] ring-current", className)} style={{ background: couleur }} />;
}

export function PageRotation() {
  const admin = useEstAdmin();
  const { saison, isClient } = useSaisieAdmin();
  const presence = usePresence();

  // La journée : ?j=N, sinon celle qui vient.
  const [jDemande, setJDemande] = useState<number | null>(null);
  useEffect(() => {
    const n = Number(new URLSearchParams(window.location.search).get("j"));
    Promise.resolve().then(() => setJDemande(Number.isFinite(n) && n > 0 ? n : null));
  }, []);
  const j = isClient ? (jDemande ?? prochaineJournee(saison, heureDeLaLigue())) : null;
  const meta = j != null ? saison.journees.find((m) => m.j === j) : undefined;

  const noms = useMemo(() => {
    const duJour = !!meta && memeDate(presence.jour.replace(/^\D+/, ""), meta.date);
    const venus = duJour ? [...presence.ordreDesVenus, ...presence.remplacants] : [];
    const lignes = j != null ? saison.entries.filter((e) => e.j === j && e.statut === "Présent").map((e) => e.player) : [];
    return [...new Set(venus.length ? venus : lignes)];
  }, [meta, presence.jour, presence.ordreDesVenus, presence.remplacants, saison.entries, j]);

  const neuve = useCallback(() => rotationNeuve(j ?? 0, noms), [j, noms]);
  const { etat: s, poser, envoi } = useRotation(j, neuve);
  const [historique, setHistorique] = useState<EtatRotation[]>([]);
  const [vue, setVue] = useState<Vue>("terrain");
  const [buteurPour, setButeurPour] = useState<IdEquipe | null>(null);
  const [aLaMain, setALaMain] = useState(false);
  const [maintenant, setMaintenant] = useState(ici);

  // L'horloge de l'écran, au quart de seconde ; le sifflet à la fin des 5 minutes.
  useEffect(() => {
    const t = setInterval(() => setMaintenant(ici()), 250);
    return () => clearInterval(t);
  }, []);
  const reste = s ? resteDuChrono(s.chrono, maintenant) : DUREE_MANCHE;
  useEffect(() => {
    if (!s || !enCours(s.chrono) || reste > 0) return;
    if (!s.siffle) {
      siffler("fin");
      haptique.sceau();
    }
    poser({ ...s, chrono: arreter(s.chrono, ici()), siffle: true });
  }, [s, reste, poser]);

  // L'écran reste allumé tant que le chrono tourne.
  useEffect(() => {
    if (!s || !enCours(s.chrono) || !("wakeLock" in navigator)) return;
    let verrou: WakeLockSentinel | null = null;
    navigator.wakeLock.request("screen").then((v) => (verrou = v)).catch(() => {});
    return () => void verrou?.release().catch(() => {});
  }, [s]);

  const geste = useCallback(
    (n: EtatRotation) => {
      if (!s) return;
      setHistorique((h) => [...h.slice(-39), s]);
      poser(n);
    },
    [s, poser]
  );

  if (!isClient) return null;
  if (!admin) return <Reserve />;
  if (!s || j == null) return null;

  const v = verdict(s, maintenant);
  const [a, b] = s.terrain;
  const attente = equipe(s, s.attente);

  function chrono() {
    if (!s) return;
    deverrouiller();
    if (enCours(s.chrono)) poser({ ...s, chrono: arreter(s.chrono, ici()) });
    else if (reste > 0) {
      if (reste === DUREE_MANCHE) siffler("mi-temps");
      poser({ ...s, chrono: lancer(s.chrono, ici()) });
    }
  }
  function but(eq: IdEquipe, joueur: string | null) {
    if (!s) return;
    const n = ajouterBut(s, eq, joueur, ici(), uid());
    const vn = verdict(n, ici());
    if (vn.fini && vn.parButs) siffler("fin");
    haptique.ajout();
    geste(n);
    setButeurPour(null);
  }
  function changement(sort: IdEquipe, raison: string) {
    if (!s) return;
    geste(changer(s, sort, raison, ici()));
    setALaMain(false);
  }
  function annuler() {
    const h = historique[historique.length - 1];
    if (!h) return;
    setHistorique(historique.slice(0, -1));
    poser(h);
  }

  const libelleChrono = enCours(s.chrono) ? "Pause" : v.fini ? "Manche finie" : reste === DUREE_MANCHE ? "Coup d'envoi" : "Reprendre";

  return (
    <div className={cn("mx-auto w-full max-w-[600px] px-5 pt-3 lg:pt-5", v.fini && vue === "terrain" ? "pb-[calc(var(--admin-barre,0px)+200px)]" : "pb-[calc(var(--admin-barre,0px)+28px)]")}>
      <header className="flex min-h-11 items-center gap-2">
        <Link href="/admin" aria-label="Retour à la journée" className="bouton-discret -ml-2 grid size-11 place-items-center">
          <ChevronLeft className="size-5" />
        </Link>
        <h1 className="titre-lettrage min-w-0 flex-1 truncate text-titre-m">
          J{j} · Manche {s.manche}
        </h1>
        <button
          type="button"
          onClick={annuler}
          disabled={!historique.length}
          aria-label="Annuler le dernier geste"
          className="bouton-discret flex h-10 items-center gap-1.5 px-3 text-corps font-medium disabled:opacity-30"
        >
          <Undo2 className="size-4" /> Annuler
        </button>
      </header>

      <SegmenteClair
        label="Vue"
        className="mt-2"
        valeur={vue}
        onChange={setVue}
        options={[
          { id: "terrain", libelle: "Terrain" },
          { id: "feuille", libelle: "Feuille" },
          { id: "equipes", libelle: `Équipes · ${s.joueurs.length}` },
        ]}
      />

      {vue === "terrain" && (
        <section className="mt-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className={cn("font-display text-[64px] leading-none tracking-tight tabular-nums", reste <= 30 && "text-[#FF8A4C]")}>{formatChrono(reste)}</span>
            <div className="flex gap-2">
              <button type="button" onClick={chrono} disabled={v.fini && !enCours(s.chrono)} className="bouton-principal h-12 px-5 text-lecture font-semibold disabled:opacity-40">
                {libelleChrono}
              </button>
              <button
                type="button"
                aria-label="Remettre le chrono à 5 minutes"
                onClick={() => geste({ ...s, chrono: chronoNeuf(), siffle: false })}
                className="bouton-secondaire grid size-12 place-items-center text-lg"
              >
                ↺
              </button>
            </div>
          </div>

          <div className="relative grid grid-cols-2 overflow-hidden rounded-[18px] border-2 border-white bg-black/45 text-white">
            <span aria-hidden className="absolute inset-y-0 left-1/2 border-l-2 border-white/35" />
            <span aria-hidden className="absolute top-1/2 left-1/2 size-20 -translate-1/2 rounded-full border-2 border-white/15" />
            {s.terrain.map((id, i) => {
              const e = equipe(s, id);
              const depuis = s.manche === 1 ? "1re manche" : (s.depuis[id] ?? 0) < s.manche ? `en place depuis la manche ${s.depuis[id]}` : "vient d'entrer";
              return (
                <div key={id} className={cn("relative z-[1] flex flex-col items-center gap-1.5 px-3 pt-3.5 pb-3 text-center", i === 0 ? "pl-5" : "pr-5")}>
                  <span aria-hidden className={cn("absolute inset-y-[30%] w-3.5 border-2 border-white/20", i === 0 ? "left-[-2px] border-l-0" : "right-[-2px] border-r-0")} />
                  <span className="flex items-center gap-2 text-lecture font-semibold">
                    <Pastille couleur={e.couleur} /> {e.nom}
                  </span>
                  <span className="text-[12px] text-white/55">{depuis}</span>
                  <span className="font-display text-[84px] leading-[0.95] tabular-nums">{butsDansLaManche(s, id)}</span>
                  <span className="min-h-[52px] text-[12.5px] leading-snug text-white/70">{joueursDe(s, id).map((p) => prenom(p.nom)).join(" · ") || "—"}</span>
                  <button
                    type="button"
                    disabled={v.fini && v.parButs}
                    onClick={() => setButeurPour(id)}
                    className="h-[52px] w-full rounded-xl bg-white text-[17px] font-bold text-black disabled:opacity-25"
                  >
                    + But
                  </button>
                </div>
              );
            })}
          </div>

          <div className="glass-soft flex items-center gap-3 rounded-[16px] px-4 py-3">
            <Pastille couleur={attente.couleur} />
            <span className="min-w-0 flex-1">
              <span className="block text-lecture font-semibold">{attente.nom}</span>
              <span className="block truncate text-corps text-encre-2">{joueursDe(s, s.attente).map((p) => prenom(p.nom)).join(" · ") || "—"}</span>
            </span>
            <span className="text-right text-corps text-encre-3">
              attend
              <br />
              son tour
            </span>
          </div>

          {v.fini ? (
            // Le changement, sous le pouce, au-dessus de la barre admin (comme le geste du moment de la Journée).
            <div className="fixed inset-x-0 z-[36] lg:static" style={{ bottom: "calc(var(--admin-barre, 0px) + 12px)" }}>
            <div className="mx-auto flex max-w-[600px] flex-col gap-2.5 rounded-[18px] bg-[#FF8A4C] p-4 text-black shadow-[0_12px_40px_rgba(0,0,0,0.45)] max-lg:mx-3 lg:max-w-none lg:shadow-none">
              {v.sort ? (
                <>
                  <p className="text-lecture font-semibold">
                    {v.gagnant &&
                      `${equipe(s, v.gagnant).nom} ${gagnent(equipe(s, v.gagnant).nom)} ${Math.max(butsDansLaManche(s, a), butsDansLaManche(s, b))}–${Math.min(butsDansLaManche(s, a), butsDansLaManche(s, b))}. `}
                    {equipe(s, v.sort).nom} {sortent(equipe(s, v.sort).nom)}, {attente.nom} {entrent(attente.nom)}.
                  </p>
                  <p className="text-corps opacity-75">{v.raison}</p>
                  <button type="button" onClick={() => changement(v.sort as IdEquipe, v.raison)} className="h-14 rounded-[14px] bg-black text-[17px] font-bold text-white">
                    Changement d&apos;équipe
                  </button>
                </>
              ) : (
                <>
                  <p className="text-lecture font-semibold">Match nul. Qui sort ?</p>
                  <div className="grid grid-cols-2 gap-2">
                    {s.terrain.map((id) => (
                      <button key={id} type="button" onClick={() => changement(id, v.raison)} className="h-14 rounded-[14px] bg-black text-[15px] font-bold text-white">
                        {equipe(s, id).nom} {sortent(equipe(s, id).nom)}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            </div>
          ) : (
            <button type="button" onClick={() => setALaMain(true)} className="self-center py-2 text-corps text-encre-2 underline underline-offset-4">
              Changement à la main
            </button>
          )}

          <h2 className="mt-3 text-lecture font-semibold">Manches</h2>
          <ul className="flex flex-col gap-1.5">
            <li className="glass-soft flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-corps">
              <span className="w-5 font-semibold text-encre-3 tabular-nums">{s.manche}</span>
              <span className="min-w-0 flex-1 truncate">
                {equipe(s, a).nom} – {equipe(s, b).nom}
              </span>
              <span className="font-semibold tabular-nums">
                {butsDansLaManche(s, a)} – {butsDansLaManche(s, b)} · en cours
              </span>
            </li>
            {[...s.manches].reverse().map((m) => (
              <li key={m.n} className="glass-soft flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-corps">
                <span className="w-5 font-semibold text-encre-3 tabular-nums">{m.n}</span>
                <span className="min-w-0 flex-1 truncate">
                  {equipe(s, m.a).nom} – {equipe(s, m.b).nom}
                </span>
                <span className="font-semibold tabular-nums">
                  {m.butsA} – {m.butsB} · {equipe(s, m.sort).nom} {sortent(equipe(s, m.sort).nom)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {vue === "feuille" && <VueFeuille s={s} />}
      {vue === "equipes" && <VueEquipes s={s} geste={geste} />}

      <p className="mt-6 text-center text-[12px] text-encre-3">
        {envoi === "base" ? "Enregistrée pour la ligue" : envoi === "envoi" ? "Envoi…" : envoi === "refus" ? "Pas encore envoyée : gardée sur ce téléphone" : "Gardée sur ce téléphone"}
      </p>

      <Feuille open={buteurPour != null} onOpenChange={(o) => !o && setButeurPour(null)} titre={buteurPour ? `But des ${equipe(s, buteurPour).nom}` : "But"}>
        {buteurPour && (
          <div className="grid grid-cols-2 gap-2 pb-2">
            {joueursDe(s, buteurPour).map((p) => (
              <button key={p.nom} type="button" onClick={() => but(buteurPour, p.nom)} className="bouton-secondaire min-h-14 px-2 text-lecture font-semibold">
                {p.nom}
              </button>
            ))}
            <button type="button" onClick={() => but(buteurPour, null)} className="bouton-discret min-h-14 px-2 text-corps text-encre-2">
              Buteur plus tard
            </button>
          </div>
        )}
      </Feuille>
      <Feuille open={aLaMain} onOpenChange={setALaMain} titre="Qui sort ?">
        <div className="grid grid-cols-2 gap-2 pb-2">
          {s.terrain.map((id) => (
            <button key={id} type="button" onClick={() => changement(id, "À la main")} className="bouton-secondaire min-h-14 text-lecture font-semibold">
              {equipe(s, id).nom} {sortent(equipe(s, id).nom)}
            </button>
          ))}
        </div>
      </Feuille>
    </div>
  );
}

function VueFeuille({ s }: { s: EtatRotation }) {
  const r = bilan(s);
  const ordre = [...s.equipes].sort((x, y) => r[y.id].points - r[x.id].points || r[y.id].bp - r[y.id].bc - (r[x.id].bp - r[x.id].bc));
  const [copie, setCopie] = useState<string | null>(null);
  return (
    <section className="mt-4 flex flex-col gap-3">
      <table className="w-full border-collapse text-corps tabular-nums">
        <thead>
          <tr className="text-encre-3">
            <th className="py-1.5 text-left font-medium">Équipe</th>
            {["J", "V", "N", "D", "Buts", "Pts"].map((h) => (
              <th key={h} className="py-1.5 text-center font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ordre.map((e) => {
            const x = r[e.id];
            return (
              <tr key={e.id} className="border-t border-foreground/10">
                <td className="py-2.5">
                  <span className="flex items-center gap-2 font-semibold">
                    <Pastille couleur={e.couleur} /> {e.nom}
                  </span>
                </td>
                {[x.joues, x.v, x.n, x.d, `${x.bp}–${x.bc}`].map((c, i) => (
                  <td key={i} className="text-center">
                    {c}
                  </td>
                ))}
                <td className="text-center font-bold">{x.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {s.equipes.map((e) => {
        const joueurs = joueursDe(s, e.id).sort((p, q) => butsDe(s, q.nom) - butsDe(s, p.nom) || p.nom.localeCompare(q.nom, "fr"));
        const sansButeur = s.buts.filter((b) => b.equipe === e.id && !b.joueur).length;
        return (
          <div key={e.id} className="glass-soft rounded-[16px] px-4 py-3">
            <div className="mb-1 flex items-center gap-2 font-semibold">
              <Pastille couleur={e.couleur} /> {e.nom}
              <span className="ml-auto text-corps font-normal text-encre-3">
                {r[e.id].bp} buts · {Math.round(r[e.id].temps / 60)} min jouées
              </span>
            </div>
            {joueurs.map((p) => {
              const n = butsDe(s, p.nom);
              return (
                <div key={p.nom} className="flex justify-between border-t border-foreground/10 py-2 text-lecture first-of-type:border-t-0">
                  <span>{p.nom}</span>
                  {n ? <b className="tabular-nums">{n} {n > 1 ? "buts" : "but"}</b> : <span className="text-encre-3">—</span>}
                </div>
              );
            })}
            {sansButeur > 0 && (
              <div className="flex justify-between border-t border-foreground/10 py-2 text-lecture">
                <span className="text-encre-2">Buteur à noter</span>
                <b>{sansButeur}</b>
              </div>
            )}
          </div>
        );
      })}

      <button
        type="button"
        className="bouton-secondaire h-12 text-lecture font-semibold"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(feuilleEnTexte(s));
            setCopie("Feuille copiée");
          } catch {
            setCopie("Copie refusée");
          }
          setTimeout(() => setCopie(null), 1800);
        }}
      >
        {copie ?? "Copier la feuille"}
      </button>
    </section>
  );
}

function VueEquipes({ s, geste }: { s: EtatRotation; geste: (n: EtatRotation) => void }) {
  const { saison } = useSaisieAdmin();
  const [nom, setNom] = useState("");
  const effectif = useMemo(() => saison.roster.map((r) => r.name).sort((x, y) => x.localeCompare(y, "fr")), [saison.roster]);
  const ajouter = (n: string) => {
    const t = n.trim();
    if (!t || s.joueurs.some((p) => p.nom.toLowerCase() === t.toLowerCase())) return;
    const nb = IDS.map((id) => joueursDe(s, id).length);
    geste({ ...s, joueurs: [...s.joueurs, { nom: t, equipe: IDS[nb.indexOf(Math.min(...nb))] }] });
    setNom("");
  };
  return (
    <section className="mt-4 flex flex-col gap-2">
      {s.equipes.map((e) => (
        <div key={e.id} className="glass-soft flex items-center gap-2 rounded-xl px-3 py-2">
          <Pastille couleur={e.couleur} />
          <input
            aria-label="Nom de l'équipe"
            defaultValue={e.nom}
            onBlur={(ev) => {
              const t = ev.target.value.trim();
              if (t && t !== e.nom) geste({ ...s, equipes: s.equipes.map((x) => (x.id === e.id ? { ...x, nom: t } : x)) });
            }}
            className="min-w-0 flex-1 bg-transparent py-1.5 text-[16px] font-semibold outline-none"
          />
          {COULEURS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label="Couleur"
              onClick={() => geste({ ...s, equipes: s.equipes.map((x) => (x.id === e.id ? { ...x, couleur: c } : x)) })}
              className={cn("size-7 rounded-full ring-1 ring-foreground/30", c === e.couleur && "ring-[2.5px] ring-foreground")}
              style={{ background: c }}
            />
          ))}
        </div>
      ))}

      <h2 className="mt-4 text-lecture font-semibold">Joueurs</h2>
      {IDS.flatMap((id) => joueursDe(s, id)).map((p) => (
        <div key={p.nom} className="glass-soft flex items-center gap-2 rounded-xl py-1.5 pr-1.5 pl-3.5">
          <span className="min-w-0 flex-1 truncate text-lecture font-medium">{p.nom}</span>
          {s.equipes.map((e) => (
            <button
              key={e.id}
              type="button"
              aria-label={e.nom}
              aria-pressed={p.equipe === e.id}
              onClick={() => geste({ ...s, joueurs: s.joueurs.map((x) => (x.nom === p.nom ? { ...x, equipe: e.id } : x)) })}
              className={cn("grid size-10 place-items-center rounded-[10px]", p.equipe === e.id ? "bg-foreground/15 ring-2 ring-foreground" : "bg-foreground/5")}
            >
              <Pastille couleur={e.couleur} className="size-4" />
            </button>
          ))}
          <button
            type="button"
            aria-label={`Retirer ${p.nom}`}
            onClick={() => geste({ ...s, joueurs: s.joueurs.filter((x) => x.nom !== p.nom) })}
            className="grid h-10 w-9 place-items-center text-xl text-encre-3"
          >
            ×
          </button>
        </div>
      ))}
      <form
        className="mt-2 flex gap-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          ajouter(nom);
        }}
      >
        <input
          list="effectif-rotation"
          value={nom}
          onChange={(ev) => setNom(ev.target.value)}
          placeholder="Ajouter un joueur"
          className="h-12 min-w-0 flex-1 rounded-xl border border-foreground/15 bg-transparent px-3.5 text-[16px]"
        />
        <button className="bouton-principal h-12 px-5 text-lecture font-semibold">Ajouter</button>
      </form>
      <datalist id="effectif-rotation">
        {effectif.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
    </section>
  );
}
