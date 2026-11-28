"use client";

// La vidéo d'un match (Bola Club ; Bola, 28/11 : « relier une vidéo ou un
// téléphone au fil du direct pour que chaque but ou chaque note devienne un
// repère dans le match »). L'entraîneur choisit la vidéo filmée par un
// téléphone (ou exportée d'une caméra) : elle est lue sur place, rien n'est
// envoyé. Il va au coup d'envoi et touche « C'est le coup d'envoi » : chaque
// action du direct (buts, cartons, changements, notes sur l'adversaire,
// repères « À revoir » de l'adjoint) devient un moment de la vidéo, et ▶ y
// saute dix secondes avant. Sans vidéo, la liste des moments se copie, pour
// les retrouver dans le lecteur d'une caméra (Veo…). La logique est dans
// lib/sfl/club/direct.ts (calerVideo, instantVideo).

import { useEffect, useRef, useState } from "react";
import { Bookmark, Copy, Film, Play } from "lucide-react";
import { toast } from "sonner";
import { useClub } from "@/hooks/use-club";
import { calerVideo, instantVideo, tempsVideo, type Direct } from "@/lib/sfl/club/direct";
import { categorieDe } from "@/lib/sfl/club/regles";
import type { Club } from "@/lib/sfl/club/types";
import { cn } from "@/lib/utils";
import { ditEvenement, prenomStaff } from "./direct";
import { titreSeance } from "./fil-club";
import { FICHE, NOMBRE, PageEnfant, Puces } from "./puces";

type Filtre = "tout" | "buts" | "adversaire" | "revoir";
type Moment = { id: string; minute: number; heure?: number; titre: string; detail?: string; ton: string; filtre: Filtre[] };

/** Tous les moments du direct, dans l'ordre du match. */
function momentsDe(club: Club, d: Direct): Moment[] {
  const evs: Moment[] = d.evenements.map((e) => {
    const t = ditEvenement(club, e);
    const filtre: Filtre[] = ["tout", ...(e.type === "but" || e.type === "butContre" ? (["buts"] as const) : []), ...(e.type === "repere" ? (["revoir"] as const) : [])];
    return { id: e.id, minute: e.minute, heure: e.heure, titre: t.titre, detail: t.detail, ton: t.ton, filtre };
  });
  const notes: Moment[] = d.notes.map((n) => ({
    id: n.id,
    minute: n.minute,
    heure: n.heure,
    titre: n.texte,
    detail: n.par ? `Adversaire · noté par ${prenomStaff(club, n.par)}` : "Adversaire",
    ton: "adversaire",
    filtre: ["tout", "adversaire"],
  }));
  return [...evs, ...notes].sort((a, b) => (a.heure ?? a.minute * 60_000) - (b.heure ?? b.minute * 60_000));
}

export function VideoDuMatch({ id }: { id: string }) {
  const { club, droits, agir } = useClub();
  const s = club.seances.find((x) => x.id === id);
  const d = s?.direct;
  const video = useRef<HTMLVideoElement>(null);
  const [fichier, setFichier] = useState<{ url: string; nom: string } | null>(null);
  const [filtre, setFiltre] = useState<Filtre>("tout");
  const [recaler, setRecaler] = useState(false);
  useEffect(() => () => void (fichier && URL.revokeObjectURL(fichier.url)), [fichier]);

  if (!s || s.genre !== "match" || !droits.gere(s.categorie)) return <PageEnfant titre="Vidéo">{null}</PageEnfant>;
  const sur = categorieDe(club, s.categorie)?.nom;
  if (!d) {
    return (
      <PageEnfant sur={sur} titre="Vidéo du match">
        <p className="px-1 text-corps text-encre-3">Les moments arrivent avec le direct du match.</p>
      </PageEnfant>
    );
  }
  const moments = momentsDe(club, d).filter((m) => m.filtre.includes(filtre));
  const cale = !!d.video && !recaler;
  const aller = (sec: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.max(0, sec - 10);
    void v.play().catch(() => {});
  };
  const caler = () => {
    const v = video.current;
    if (!v || !agir((cl, moi) => calerVideo(cl, moi, s.id, 1, v.currentTime, fichier?.nom))) return;
    navigator.vibrate?.([10, 30, 10]);
    toast.success("Vidéo calée : chaque action a son moment");
    setRecaler(false);
  };
  const copier = () => {
    const lignes = momentsDe(club, d).map((m) => {
      const v = instantVideo(d, m.heure);
      return `${v !== null ? tempsVideo(v) : `${m.minute}'`}  ${m.titre}${m.detail ? ` (${m.detail})` : ""}`;
    });
    navigator.clipboard?.writeText(`${titreSeance(club, s)}\n${lignes.join("\n")}`).then(() => toast("Moments copiés"));
  };

  return (
    <PageEnfant sur={sur} titre="Vidéo du match" sous={titreSeance(club, s)}>
      {fichier ? (
        <div className="flex flex-col gap-3">
          <video ref={video} src={fichier.url} controls playsInline className="aspect-video w-full rounded-[22px] bg-black" />
          {!cale ? (
            <button type="button" onClick={caler} className="bouton-principal h-12 text-[15px] font-semibold">
              C&apos;est le coup d&apos;envoi
            </button>
          ) : (
            <div className="flex items-center justify-between gap-3 px-1">
              <span className="text-corps text-encre-3">{`Coup d'envoi à ${tempsVideo(d.video!.calage)}`}</span>
              <button type="button" onClick={() => setRecaler(true)} className="text-corps font-semibold text-encre-2 underline underline-offset-4">
                Recaler
              </button>
            </div>
          )}
        </div>
      ) : (
        <label className={cn(FICHE, "flex cursor-pointer flex-col items-center gap-3 border border-dashed border-contraste/20 px-6 py-8 text-center")}>
          <span className="grid size-14 place-items-center rounded-full bg-[var(--club-accent)] text-[var(--club-accent-encre)]">
            <Film className="size-6" />
          </span>
          <span className="text-lecture font-semibold">Choisir la vidéo du match</span>
          <span className="text-corps text-encre-3">Elle reste sur ton téléphone.</span>
          {d.video?.nom && <span className="mono-label text-encre-3">{`Calée : ${d.video.nom}`}</span>}
          <input
            type="file"
            accept="video/*"
            aria-label="La vidéo du match"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setFichier({ url: URL.createObjectURL(f), nom: f.name });
            }}
          />
        </label>
      )}

      <Puces
        nom="Moments"
        className="-mx-5"
        choix={[
          { id: "tout", label: "Tout" },
          { id: "buts", label: "Buts" },
          { id: "adversaire", label: "Adversaire" },
          { id: "revoir", label: "À revoir" },
        ]}
        actif={filtre}
        onChange={setFiltre}
      />
      <ol className={cn(FICHE, "flex flex-col px-4 py-1")}>
        {moments.map((m) => {
          const v = instantVideo(d, m.heure);
          return (
            <li key={m.id} className="flex items-center gap-3 border-b border-contraste/[0.07] py-3 last:border-b-0">
              <span style={{ ...NOMBRE, fontSize: 22 }} className="w-9 shrink-0 text-right tabular-nums text-encre-2">{`${m.minute}'`}</span>
              {m.ton === "repere" ? (
                <Bookmark className="size-3.5 shrink-0 fill-current text-encre-2" />
              ) : (
                <span
                  className={cn(
                    "size-2.5 shrink-0 rounded-full",
                    m.ton === "accent" ? "bg-[var(--club-accent)]" : m.ton === "rouge" ? "bg-[var(--non)]" : m.ton === "attente" ? "bg-[var(--attente)]" : m.ton === "adversaire" ? "border-2 border-contraste/50" : "bg-contraste/30",
                  )}
                />
              )}
              <span className="min-w-0 flex-1">
                <span className={cn("block text-lecture leading-snug font-semibold", m.ton === "rouge" && "text-[var(--non)]")}>{m.titre}</span>
                {m.detail && <span className="block text-corps text-encre-3">{m.detail}</span>}
              </span>
              {v !== null && (
                <button
                  type="button"
                  disabled={!fichier || !cale}
                  aria-label={`Voir à ${tempsVideo(v)}`}
                  onClick={() => aller(v)}
                  className="bouton-secondaire flex h-9 shrink-0 items-center gap-1 px-3 text-corps font-semibold tabular-nums"
                >
                  <Play className="size-3.5 fill-current" />
                  {tempsVideo(v)}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <button type="button" onClick={copier} className="bouton-secondaire flex h-11 items-center justify-center gap-2 text-corps font-semibold">
        <Copy className="size-4" />
        Copier les moments
      </button>
    </PageEnfant>
  );
}
