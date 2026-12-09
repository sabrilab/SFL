"use client";

// Le tableau d'Analytics (piste A, choisie par Bola le 09/12/2026 sur la
// maquette « tout sur un tableau ») : pas de phrases, des graphiques et des
// matrices. Quatre tuiles avec leur courbe, puis les actifs par jour (les
// dimanches de journée en foncé, la moyenne sur 7 jours en trait), la matrice
// de fidélité (une zone touchée montre les cartes de ses joueurs), les
// cohortes, la carte de chaleur jour × heure, les entonnoirs getbola.app et
// Bola Plus, les nouveaux comptes et les rubriques semaine par semaine.
// Sur ordinateur, une grille de 12 colonnes. Noir et blanc : tout est en
// opacités du premier plan (encre), clair et sombre suivent seuls.
// Calculs : lib/sfl/analytics-tableau.ts ; Bola Plus : /api/bola-plus/stats
// et lib/sfl/bola-plus-stats.ts (la même lecture que sa page de stats).

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SURFACE, Tete } from "@/components/sfl/admin/ui-admin";
import { useIdentites } from "@/hooks/use-identites";
import { supabase } from "@/lib/supabase";
import { calculer, type Brut } from "@/lib/sfl/bola-plus-stats";
import {
  FREQUENCE,
  RECENCE,
  ZONES,
  nomsDeZone,
  totalZone,
  type Case,
  type Cohorte,
  type JourActifs,
  type Tableau,
  type Zone,
} from "@/lib/sfl/analytics-tableau";
import { encre } from "./graphiques";

const pct = (x: number) => `${Math.round(x * 100)} %`;
const jjmm = (t: number) => new Date(t).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
const JOURS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];

/* --------------------------------- les blocs ------------------------------- */

export function Bloc({ titre, droite, children, className }: { titre: string; droite?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn(SURFACE, "flex min-w-0 flex-col gap-3 p-4", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-ligne font-semibold">{titre}</p>
        {droite != null && <span className="text-petit text-encre-3 tabular-nums">{droite}</span>}
      </div>
      {children}
    </section>
  );
}

function Delta({ v, avant }: { v: number; avant: number }) {
  const d = v - avant;
  return (
    <span className="text-petit font-semibold tabular-nums text-encre-2">
      {d >= 0 ? "▲" : "▼"} {Math.abs(d)} <span className="font-normal text-encre-3">vs 7 j d&apos;avant</span>
    </span>
  );
}

function Etincelle({ valeurs }: { valeurs: number[] }) {
  if (valeurs.length < 2) return <span className="h-7" />;
  const haute = 28;
  const max = Math.max(...valeurs);
  const min = Math.min(...valeurs);
  const pts = valeurs.map((v, i) => [(i / (valeurs.length - 1)) * 100, haute - 2 - ((v - min) / Math.max(1e-9, max - min)) * (haute - 4)] as const);
  const [lx, ly] = pts.at(-1)!;
  return (
    <svg viewBox={`0 0 100 ${haute}`} preserveAspectRatio="none" className="h-7 w-full overflow-visible" aria-hidden>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r={2.5} fill="currentColor" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Tuile({ l, v, sous, spark }: { l: string; v: ReactNode; sous: ReactNode; spark: number[] }) {
  return (
    <div className={cn(SURFACE, "flex min-w-0 flex-col gap-1.5 p-3.5")}>
      <span className="truncate text-petit text-encre-3">{l}</span>
      <span className="font-display text-[34px] leading-[0.9] tabular-nums">{v}</span>
      <span className="flex h-5 min-w-0 items-center truncate">{sous}</span>
      <Etincelle valeurs={spark} />
    </div>
  );
}

/* --------------------------- actifs jour par jour -------------------------- */

function plafond(v: number) {
  for (const m of [5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200, 300, 500]) if (m >= v) return m;
  return Math.ceil(v / 100) * 100;
}

function ActifsParJour({ jours, haute }: { jours: JourActifs[]; haute: number }) {
  const n = jours.length;
  const dernierDimanche = jours.reduce((k, j, i) => (j.journee ? i : k), -1);
  const [survol, setSurvol] = useState<number | null>(null);
  const i = survol ?? (dernierDimanche >= 0 ? dernierDimanche : n - 1);
  const max = plafond(Math.max(1, ...jours.map((j) => j.n)) * 1.08);
  const pas = max <= 10 ? 2 : max <= 25 ? 5 : max <= 60 ? 10 : max <= 150 ? 25 : 50;
  const grille = Array.from({ length: Math.floor(max / pas) }, (_, k) => (k + 1) * pas);
  const W = 1000;
  const x = (k: number) => (k + 0.5) * (W / n);
  const y = (v: number) => haute - (v / max) * haute;
  const ligne = jours.flatMap((j, k) => (j.moy7 == null ? [] : [`${x(k)},${y(j.moy7)}`])).join(" ");
  const bw = (W / n) * (n > 40 ? 0.62 : 0.5);
  const j = jours[i];
  const serre = n > 14;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline gap-2 text-petit tabular-nums">
        <span className="font-semibold">{new Date(j.t).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</span>
        <span className="text-encre-2">{j.n} {j.n > 1 ? "joueurs" : "joueur"}</span>
        {j.journee && <span className="text-encre-3">· {j.journee}</span>}
        {j.moy7 != null && <span className="ml-auto text-encre-3">moy. 7 j {Math.round(j.moy7)}</span>}
      </div>
      <div className="relative mr-6" style={{ height: haute }} onMouseLeave={() => setSurvol(null)}>
        {grille.map((g) => (
          <span key={g} className="absolute inset-x-0 border-t border-foreground/[0.07]" style={{ top: y(g) }}>
            <span className="absolute -top-[7px] -right-6 text-micro text-encre-4 tabular-nums">{g}</span>
          </span>
        ))}
        <svg viewBox={`0 0 ${W} ${haute}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          {jours.map((d, k) => (
            <g key={d.t} onMouseEnter={() => setSurvol(k)} onClick={() => setSurvol(k)}>
              <rect x={x(k) - W / n / 2} y={0} width={W / n} height={haute} fill="transparent" />
              <rect x={x(k) - bw / 2} y={y(d.n)} width={bw} height={haute - y(d.n)} rx={2} fill={encre(k === i ? 1 : d.journee ? 0.7 : 0.2)} />
            </g>
          ))}
          {ligne && <polyline points={ligne} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" pointerEvents="none" />}
        </svg>
      </div>
      <div className="relative mr-6 h-4">
        {jours.map((d, k) =>
          d.journee || !serre ? (
            <span
              key={d.t}
              className={cn("absolute -translate-x-1/2 text-micro whitespace-nowrap", d.journee ? "font-semibold text-encre-2" : "text-encre-3")}
              style={{ left: `${(x(k) / W) * 100}%` }}
            >
              {d.journee ?? JOURS[(new Date(d.t).getDay() + 6) % 7]}
            </span>
          ) : null
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-legende text-encre-3">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px]" style={{ background: encre(0.7) }} />dimanche de journée</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px]" style={{ background: encre(0.2) }} />autre jour</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-foreground" />moyenne 7 j</span>
      </div>
    </div>
  );
}

/* ----------------------------- matrice fidélité ---------------------------- */

function zoneDe(r: number, c: number): Zone | null {
  return ZONES.find((z) => z.cases.some(([a, b]) => a === r && b === c))?.nom ?? null;
}

function MatriceFidelite({ fidelite }: { fidelite: Case[][] }) {
  const ids = useIdentites();
  const [ouverte, setOuverte] = useState<Zone | null>(null);
  const [tous, setTous] = useState(false);
  const max = Math.max(1, ...fidelite.flat().map((c) => c.n));
  const noms = ouverte ? nomsDeZone(fidelite, ouverte) : [];
  const ouvrir = (z: Zone | null) => {
    setOuverte(ouverte === z ? null : z);
    setTous(false);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[44px_repeat(4,minmax(0,1fr))] gap-[3px]">
        <span />
        {FREQUENCE.map((f) => (
          <span key={f} className="pb-1 text-center text-legende text-encre-3 tabular-nums">{f} j</span>
        ))}
        {RECENCE.map((r, ri) => (
          <LigneGrille key={r} titre={r}>
            {fidelite[ri].map((c, ci) => {
              const z = zoneDe(ri, ci);
              const fort = c.n / max > 0.45;
              return (
                <button
                  key={ci}
                  type="button"
                  aria-label={`${r}, ${FREQUENCE[ci]} jours : ${c.n} (${z})`}
                  onClick={() => ouvrir(z)}
                  className={cn("flex aspect-[1.25] items-center justify-center rounded-[6px] tabular-nums transition", ouverte === z && "ring-2 ring-foreground ring-offset-2 ring-offset-background")}
                  style={{ background: c.n ? encre(0.08 + (c.n / max) * 0.82) : encre(0.03), color: fort ? "var(--background)" : undefined }}
                >
                  <span className="text-lecture font-semibold leading-none">{c.n || ""}</span>
                </button>
              );
            })}
          </LigneGrille>
        ))}
      </div>
      <div className="flex items-center justify-between text-legende text-encre-3">
        <span>↓ dernière venue</span>
        <span>jours de présence →</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {ZONES.map(({ nom }) => (
          <button
            key={nom}
            type="button"
            onClick={() => ouvrir(nom)}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-full border px-3 text-petit tabular-nums transition",
              ouverte === nom ? "border-foreground bg-foreground text-background" : "border-foreground/15 text-encre-2"
            )}
          >
            {nom} <span className="font-semibold">{totalZone(fidelite, nom)}</span>
          </button>
        ))}
      </div>
      {ouverte && noms.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {(tous ? noms : noms.slice(0, 15)).map((n) => (
            <span key={n} className="flex w-[52px] flex-col items-center gap-1">
              <Tete nom={n} cote={40} />
              <span className="w-full truncate text-center text-legende text-encre-2">{ids.nom(n).split(" ")[0]}</span>
            </span>
          ))}
          {!tous && noms.length > 15 && (
            <button type="button" onClick={() => setTous(true)} className="flex h-[40px] items-center px-2 text-petit font-semibold text-encre-2">
              +{noms.length - 15}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function LigneGrille({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <>
      <span className="min-w-0 self-center truncate text-legende text-encre-3 tabular-nums">{titre}</span>
      {children}
    </>
  );
}

/* --------------------------------- cohortes -------------------------------- */

function Cohortes({ cohortes }: { cohortes: Cohorte[] }) {
  const cols = Math.max(2, ...cohortes.map((c) => c.n.length));
  const moyenne = (k: number) => {
    const ok = cohortes.filter((c) => c.n.length > k && c.n[0] >= 3);
    const base = ok.reduce((s, c) => s + c.n[0], 0);
    return base ? ok.reduce((s, c) => s + c.n[k], 0) / base : null;
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `44px 24px repeat(${cols - 1}, minmax(0, 1fr))` }}>
        <span className="text-legende text-encre-3">arrivés</span>
        <span className="text-center text-legende text-encre-3">n</span>
        {Array.from({ length: cols - 1 }, (_, k) => (
          <span key={k} className="text-center text-legende text-encre-3">S{k + 1}</span>
        ))}
        {cohortes.map((c) => {
          const petit = c.n[0] < 3;
          return (
            <LigneCohorte key={c.t} c={c} cols={cols} petit={petit} />
          );
        })}
        <span className="pt-1 text-legende font-semibold">moy.</span>
        <span />
        {Array.from({ length: cols - 1 }, (_, k) => {
          const m = moyenne(k + 1);
          return (
            <span key={k} className="pt-1 text-center text-legende font-semibold tabular-nums">{m == null ? "" : Math.round(m * 100)}</span>
          );
        })}
      </div>
      <p className="text-legende text-encre-3">En %, encore là N semaines après l&apos;arrivée.</p>
    </div>
  );
}

function LigneCohorte({ c, cols, petit }: { c: Cohorte; cols: number; petit: boolean }) {
  return (
    <>
      <span className={cn("flex items-center text-legende tabular-nums", petit ? "text-encre-4" : "text-encre-2")}>{jjmm(c.t)}</span>
      <span className={cn("flex items-center justify-center text-legende tabular-nums", petit ? "text-encre-4" : "text-encre-2")}>{c.n[0]}</span>
      {Array.from({ length: cols - 1 }, (_, k) => {
        const v = c.n[k + 1];
        if (v === undefined || c.n[0] === 0) return <span key={k} />;
        const p = v / c.n[0];
        return (
          <span
            key={k}
            className="flex h-7 items-center justify-center rounded-[5px] text-legende font-semibold tabular-nums"
            style={{
              background: encre((petit ? 0.4 : 1) * (0.06 + p * 0.84)),
              color: p > 0.5 && !petit ? "var(--background)" : undefined,
              opacity: petit ? 0.6 : 1,
            }}
          >
            {Math.round(p * 100)}
          </span>
        );
      })}
    </>
  );
}

/* ----------------------------- carte de chaleur ---------------------------- */

function Chaleur({ chaleur, pic }: { chaleur: number[][]; pic: Tableau["pic"] }) {
  const max = Math.max(1, ...chaleur.flat());
  const totaux = chaleur.map((l) => l.reduce((s, v) => s + v, 0));
  const maxJ = Math.max(1, ...totaux);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: "28px repeat(24, minmax(0, 1fr)) 34px" }}>
        {chaleur.map((l, j) => (
          <LigneGrille key={j} titre={JOURS[j]}>
            {l.map((v, h) => (
              <span key={h} className="aspect-square rounded-[2px]" style={{ background: encre(0.04 + Math.sqrt(v / max) * 0.96) }} title={`${JOURS[j]} ${h} h : ${v}`} />
            ))}
            <span className="flex items-center pl-1.5">
              <span className="h-1.5 rounded-full bg-foreground/80" style={{ width: `${(totaux[j] / maxJ) * 100}%` }} />
            </span>
          </LigneGrille>
        ))}
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="text-center text-micro text-encre-4 tabular-nums">{h % 6 === 0 ? `${h}h` : ""}</span>
        ))}
        <span />
      </div>
      <div className="flex items-center gap-2 text-legende text-encre-3">
        <span>moins</span>
        {[0.06, 0.25, 0.5, 0.75, 1].map((x) => (
          <span key={x} className="size-2.5 rounded-[2px]" style={{ background: encre(x) }} />
        ))}
        <span>plus</span>
        {pic && <span className="ml-auto">pic : {JOURS[pic.jour]}. {pic.heure}–{pic.heure + 1} h</span>}
      </div>
    </div>
  );
}

/* --------------------------------- entonnoirs ------------------------------ */

function Entonnoir({ etapes }: { etapes: { l: string; n: number }[] }) {
  const max = Math.max(1, etapes[0]?.n ?? 0);
  return (
    <div className="flex flex-col gap-2.5">
      {etapes.map((e, i) => (
        <div key={e.l} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-2 text-petit">
            <span className="text-encre-2">{e.l}</span>
            <span className="tabular-nums">
              <span className="font-semibold">{e.n}</span>
              {i > 0 && etapes[i - 1].n > 0 && <span className="ml-2 text-encre-3">{pct(e.n / etapes[i - 1].n)}</span>}
            </span>
          </div>
          <div className="h-2.5 rounded-[3px] bg-foreground/[0.06]">
            <div className="h-full rounded-[3px]" style={{ width: `${e.n ? Math.max(1.5, (e.n / max) * 100) : 0}%`, background: encre(0.9 - i * 0.15) }} />
          </div>
        </div>
      ))}
      <div className="flex justify-between border-t border-foreground/10 pt-2 text-petit">
        <span className="text-encre-3">de bout en bout</span>
        <span className="font-semibold tabular-nums">{etapes[0]?.n ? `${((etapes.at(-1)!.n / etapes[0].n) * 100).toFixed(1).replace(".", ",")} %` : "—"}</span>
      </div>
    </div>
  );
}

/* ----------------------------- nouveaux, rubriques ------------------------- */

function Nouveaux({ semaines }: { semaines: { t: number; n: number }[] }) {
  const max = Math.max(1, ...semaines.map((s) => s.n));
  return (
    <div className="flex h-[96px] items-end gap-2">
      {semaines.map((s) => (
        <div key={s.t} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-legende font-semibold tabular-nums">{s.n}</span>
          <span className="w-full max-w-[22px] rounded-t-[3px] bg-foreground/85" style={{ height: Math.max(s.n ? 3 : 1, (s.n / max) * 56) }} />
          <span className="text-micro text-encre-3 tabular-nums">{jjmm(s.t)}</span>
        </div>
      ))}
    </div>
  );
}

function Rubriques({ semaines, rubriques }: { semaines: number[]; rubriques: Tableau["rubriques"] }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `minmax(64px, 120px) repeat(${semaines.length}, minmax(0, 1fr)) 18px` }}>
        <span />
        {semaines.map((s, k) => (
          <span key={s} className="text-center text-micro text-encre-3 tabular-nums">
            {k === 0 || new Date(s).getDate() <= 7 ? new Date(s).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(".", "") : new Date(s).getDate()}
          </span>
        ))}
        <span />
        {rubriques.map((r) => {
          // La tendance : les 3 dernières semaines complètes contre les 3 premières.
          const moy = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / Math.max(1, xs.length);
          const d = moy(r.parts.slice(-4, -1)) - moy(r.parts.slice(0, 3));
          return (
            <LigneGrille key={r.nom} titre={r.nom}>
              {r.parts.map((p, k) => (
                <span
                  key={k}
                  className="flex h-7 items-center justify-center rounded-[5px] text-legende font-semibold tabular-nums"
                  style={{ background: encre(0.04 + p * 0.86), color: p > 0.5 ? "var(--background)" : undefined }}
                >
                  {p ? Math.round(p * 100) : ""}
                </span>
              ))}
              <span className="flex items-center justify-end text-legende font-semibold text-encre-2">{Math.abs(d) < 0.05 ? "=" : d > 0 ? "▲" : "▼"}</span>
            </LigneGrille>
          );
        })}
      </div>
      <p className="text-legende text-encre-3">En %, part des actifs de la semaine qui ouvrent la rubrique. La dernière semaine est en cours.</p>
    </div>
  );
}

/* ------------------------------- Bola Plus --------------------------------- */

/** Le tunnel Bola Plus et les ventes, lus comme la page de stats du paywall. */
function useBolaPlus() {
  const [brut, setBrut] = useState<Brut | null | "erreur">(null);
  useEffect(() => {
    let fini = false;
    void (async () => {
      try {
        const { data } = await supabase().auth.getSession();
        const jeton = data.session?.access_token;
        const r = await fetch("/api/bola-plus/stats", { headers: jeton ? { Authorization: `Bearer ${jeton}` } : {}, cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const json = (await r.json()) as Brut;
        if (!fini) setBrut(json);
      } catch {
        if (!fini) setBrut("erreur");
      }
    })();
    return () => {
      fini = true;
    };
  }, []);
  return brut;
}

/* --------------------------------- le tableau ------------------------------ */

export function TableauAnalytics({ t, fenetre, large }: { t: Tableau; fenetre: number; large: boolean }) {
  const brut = useBolaPlus();
  const bp = useMemo(() => (brut && brut !== "erreur" ? calculer(brut, fenetre <= 7 ? "7j" : "tout") : null), [brut, fenetre]);
  const bpTout = useMemo(() => (brut && brut !== "erreur" ? calculer(brut, "tout") : null), [brut]);
  const payes = bpTout?.ventes.payees ?? null;
  const vus = bpTout?.tunnel[0].personnes ?? 0;
  const cumul = useMemo(() => {
    if (!bpTout) return [];
    let s = 0;
    return [0, ...bpTout.jours.map((j) => (s += j.paye))];
  }, [bpTout]);
  const etiquette = fenetre === 7 ? "7 j" : fenetre === 30 ? "30 j" : "8 sem.";
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Tuile l="Actifs · 7 j" v={t.actifs7} sous={<Delta v={t.actifs7} avant={t.actifs7Avant} />} spark={t.actifs7Serie} />
        <Tuile
          l={t.dimanche ? `Dimanche ${t.dimanche.journee}` : "Dernier dimanche"}
          v={t.dimanche?.n ?? "—"}
          sous={
            t.dimanche && (
              <span className="text-petit text-encre-3 tabular-nums">
                {t.dimanche.n > t.dimanche.recordAvant ? `record · avant ${t.dimanche.recordAvant}` : `record ${t.dimanche.recordAvant}`}
              </span>
            )
          }
          spark={t.dimanches}
        />
        <Tuile
          l="Reviennent S+1"
          v={t.s1.arrives ? pct(t.s1.revenus / t.s1.arrives) : "—"}
          sous={<span className="text-petit text-encre-3 tabular-nums">{t.s1.revenus} sur {t.s1.arrives} nouveaux</span>}
          spark={t.s1.serie}
        />
        <Tuile
          l="Adhésions payées"
          v={payes ?? "—"}
          sous={<span className="text-petit text-encre-3 tabular-nums">{payes != null && vus ? `${payes} sur ${vus} · ${pct(payes / vus)}` : brut === "erreur" ? "Stripe illisible" : ""}</span>}
          spark={cumul}
        />
      </div>
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-12 lg:gap-4">
        <Bloc titre="Actifs par jour" droite={`${jjmm(t.parJour[0].t)} → ${jjmm(t.parJour.at(-1)!.t)}`} className="lg:col-span-8">
          <ActifsParJour jours={t.parJour} haute={large ? 330 : 150} />
        </Bloc>
        <Bloc titre="Fidélité" droite={`${t.joueurs} joueurs`} className="lg:col-span-4">
          <MatriceFidelite fidelite={t.fidelite} />
        </Bloc>
        <Bloc titre="Cohortes" droite="par semaine d'arrivée" className="lg:col-span-6">
          <Cohortes cohortes={t.cohortes} />
        </Bloc>
        <Bloc titre="Quand ils ouvrent l'app" droite={etiquette} className="lg:col-span-6">
          <Chaleur chaleur={t.chaleur} pic={t.pic} />
        </Bloc>
        <Bloc titre="getbola.app → compte" droite={etiquette} className="lg:col-span-4">
          {t.site ? <Entonnoir etapes={t.site} /> : <p className="text-petit text-encre-3">Visites illisibles.</p>}
        </Bloc>
        <Bloc titre="Bola Plus → paiement" droite={fenetre <= 7 ? "7 j" : "depuis l'ouverture"} className="lg:col-span-4">
          {bp ? (
            <Entonnoir etapes={bp.tunnel.map((m) => ({ l: m.nom, n: m.personnes }))} />
          ) : (
            <p className="text-petit text-encre-3">{brut === "erreur" ? "Lecture impossible." : "…"}</p>
          )}
        </Bloc>
        <Bloc titre="Nouveaux comptes" droite="par semaine" className="lg:col-span-4">
          <Nouveaux semaines={t.nouveaux} />
        </Bloc>
        <Bloc titre="Rubriques" droite="par semaine (lundi)" className="lg:col-span-12">
          <Rubriques semaines={t.semaines} rubriques={t.rubriques} />
        </Bloc>
      </div>
    </>
  );
}
