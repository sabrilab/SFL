"use client";

// MAQUETTE (09/12/2026, non publiée) : Analytics repensé en graphiques et en
// matrices (Bola, 09/12 : « des informations claires, nettes, précises […]
// des outils d'analyse performants, des matrices »). Chiffres réels lus en
// base le 09/12 vers 15 h (joueurs seuls, admins exclus), figés ici.
// ?piste=a (le tableau, tout sur une page) | b (quatre questions, un onglet chacune)
// ?q=vient | reste | paie | source (piste b) · ?cellule=relancer (la matrice ouverte)

import { Suspense, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Entete, SegmenteClair, SURFACE, Tete } from "@/components/sfl/admin/ui-admin";

/* ------------------------------- les données ------------------------------ */

// Joueurs distincts par jour (activity), du 15/10 au 09/12 (le 09 à 15 h).
const DAU: [string, number][] = [
  ["2026-10-15", 12], ["2026-10-16", 10], ["2026-10-17", 12], ["2026-10-18", 16], ["2026-10-19", 29], ["2026-10-20", 34], ["2026-10-21", 26],
  ["2026-10-22", 21], ["2026-10-23", 32], ["2026-10-24", 33], ["2026-10-25", 39], ["2026-10-26", 33], ["2026-10-27", 23], ["2026-10-28", 17],
  ["2026-10-29", 21], ["2026-10-30", 33], ["2026-10-31", 35], ["2026-11-01", 39], ["2026-11-02", 27], ["2026-11-03", 28], ["2026-11-04", 22],
  ["2026-11-05", 17], ["2026-11-06", 22], ["2026-11-07", 33], ["2026-11-08", 30], ["2026-11-09", 24], ["2026-11-10", 9], ["2026-11-11", 13],
  ["2026-11-12", 20], ["2026-11-13", 18], ["2026-11-14", 31], ["2026-11-15", 27], ["2026-11-16", 27], ["2026-11-17", 17], ["2026-11-18", 22],
  ["2026-11-19", 18], ["2026-11-20", 33], ["2026-11-21", 24], ["2026-11-22", 32], ["2026-11-23", 26], ["2026-11-24", 12], ["2026-11-25", 15],
  ["2026-11-26", 25], ["2026-11-27", 24], ["2026-11-28", 26], ["2026-11-29", 35], ["2026-11-30", 19], ["2026-12-01", 17], ["2026-12-02", 12],
  ["2026-12-03", 13], ["2026-12-04", 22], ["2026-12-05", 30], ["2026-12-06", 40], ["2026-12-07", 26], ["2026-12-08", 25], ["2026-12-09", 9],
];
// Actifs sur 7 jours glissants, de semaine en semaine.
const ACTIFS_7J = [16, 50, 55, 56, 43, 42, 41, 46, 48];
// Les journées de la ligue (dimanches).
const JOURNEES: Record<string, string> = {
  "2026-10-19": "J2", "2026-10-26": "J3", "2026-11-02": "J4", "2026-11-09": "J5", "2026-11-16": "J6",
  "2026-11-22": "J7", "2026-11-29": "J8", "2026-12-06": "J9",
};

// Cohortes : semaine de première venue → joueurs revenus en semaine N.
const COHORTES: { s: string; n: number[] }[] = [
  { s: "12/10", n: [8, 7, 7, 7, 6, 6, 6, 7, 4] },
  { s: "19/10", n: [22, 12, 8, 7, 8, 9, 9, 7] },
  { s: "26/10", n: [9, 3, 2, 3, 1, 1, 1] },
  { s: "02/11", n: [5, 2, 0, 1, 1] },
  { s: "16/11", n: [1, 1, 1, 1] },
  { s: "23/11", n: [1, 1] },
  { s: "30/11", n: [3, 2] },
  { s: "07/12", n: [1] },
];

// Matrice fidélité : lignes = dernière venue, colonnes = jours de présence au total.
const RECENCE = ["≤ 1 j", "2–6 j", "7–20 j", "21 j +"];
const FREQUENCE = ["1–2", "3–9", "10–29", "30 +"];
const FIDELITE: { n: number; noms: string[] }[][] = [
  [
    { n: 1, noms: ["Regolle"] },
    { n: 2, noms: ["Jawad", "Amîn"] },
    { n: 5, noms: ["Kais", "Naim", "Ahmed", "Zak yeazy", "Adrien"] },
    { n: 20, noms: ["Kamil", "Gyro", "Abdel", "Youss", "Yamin", "Yanis Bouzenita", "Moustapha", "Zakaria", "Selim laouadi", "Nessime", "Adel", "Zakary", "Gaïl", "Adil", "Bilal", "Ayman", "Ryad", "Mehdi", "Ibrahim", "Massi Sidali"] },
  ],
  [
    { n: 1, noms: ["Aïssa B"] },
    { n: 5, noms: ["Kader", "Mohamed El Wahid", "Lilian", "Brahim", "Miken"] },
    { n: 10, noms: ["Adil Maimouni", "Xavi", "Azzedine", "Yanis Ch", "Anas", "Moh Pims", "Kylian", "Souley", "Yacine", "Joad"] },
    { n: 4, noms: ["Afid", "Sidali", "Jouneid", "Yassir"] },
  ],
  [
    { n: 1, noms: ["Sosso Abdel"] },
    { n: 1, noms: ["Isma"] },
    { n: 3, noms: ["Badis", "Amine", "Sebovic"] },
    { n: 0, noms: [] },
  ],
  [
    { n: 19, noms: [] },
    { n: 14, noms: ["Anis", "Yazid", "Hocine", "Yacine Bensalem", "Yassine Ouz", "Sulayman", "Fabio", "Soufyane"] },
    { n: 2, noms: ["Ryless", "Yacine Ben"] },
    { n: 0, noms: [] },
  ],
];
// Les zones de la matrice : [ligne, colonne] → nom.
const ZONES: { nom: string; cases: [number, number][] }[] = [
  { nom: "Piliers", cases: [[0, 3], [1, 3]] },
  { nom: "Réguliers", cases: [[0, 2], [1, 2]] },
  { nom: "Nouveaux", cases: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { nom: "À relancer", cases: [[2, 1], [2, 2], [2, 3], [3, 2], [3, 3]] },
  { nom: "Partis", cases: [[2, 0], [3, 0], [3, 1]] },
];

// Présences (joueur × heure distincts), 28 derniers jours. Lignes lun → dim, 0 h → 23 h.
const CHALEUR: number[][] = [
  [7, 11, 3, 4, 4, 3, 2, 10, 7, 13, 6, 18, 13, 11, 10, 9, 14, 10, 8, 5, 8, 2, 8, 1],
  [5, 3, 1, 0, 0, 0, 0, 0, 2, 2, 6, 3, 3, 3, 3, 4, 2, 7, 6, 9, 15, 16, 8, 7],
  [2, 1, 0, 1, 0, 0, 1, 2, 6, 6, 7, 6, 2, 12, 9, 8, 0, 3, 8, 3, 5, 8, 4, 5],
  [5, 2, 5, 3, 0, 0, 2, 2, 6, 4, 2, 7, 3, 8, 4, 5, 9, 9, 5, 5, 8, 6, 11, 4],
  [7, 2, 1, 1, 0, 0, 1, 4, 5, 3, 4, 6, 7, 10, 7, 8, 8, 30, 20, 10, 13, 14, 14, 9],
  [4, 1, 1, 1, 1, 0, 0, 3, 5, 6, 9, 12, 12, 17, 8, 12, 19, 9, 28, 18, 18, 22, 23, 13],
  [10, 4, 6, 3, 7, 4, 3, 2, 1, 6, 24, 43, 39, 16, 17, 22, 28, 47, 65, 65, 52, 40, 42, 18],
];
const JOURS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];

// Entonnoirs (visiteurs ou joueurs distincts).
const SITE = [
  { l: "Visite getbola.app", n: 323 },
  { l: "Écran de connexion", n: 104 },
  { l: "Commence l'inscription", n: 11 },
  { l: "Compte créé", n: 4 },
];
const PAYWALL = [
  { l: "Voit Bola Plus", n: 29 },
  { l: "Ouvre l'offre", n: 13 },
  { l: "Touche « Rejoindre »", n: 13 },
  { l: "A payé", n: 4 },
];
const PAYANTS = ["Zakary", "Selim laouadi", "Ryad", "Gaïl"];

// Rubriques : joueurs distincts par semaine / actifs de la semaine.
const SEMAINES = ["26/10", "02/11", "09/11", "16/11", "23/11", "30/11", "07/12"];
const ACTIFS_SEM = [56, 48, 39, 41, 42, 47, 36];
const RUBRIQUES: { l: string; n: number[] }[] = [
  { l: "Ligue", n: [42, 37, 30, 39, 36, 42, 26] },
  { l: "Ma carte", n: [44, 43, 30, 35, 37, 39, 32] },
  { l: "Vestiaire", n: [39, 35, 19, 15, 17, 11, 9] },
  { l: "Map", n: [0, 4, 11, 13, 10, 0, 0] },
  { l: "Recherche", n: [9, 8, 6, 7, 11, 5, 0] },
  { l: "Bola Team", n: [8, 5, 7, 7, 5, 0, 8] },
  { l: "Bola Agent", n: [9, 7, 0, 0, 4, 3, 0] },
  { l: "Messages", n: [0, 4, 4, 6, 3, 0, 0] },
];
const NOUVEAUX_SEM = [7, 4, 0, 1, 0, 3, 1];

/* ------------------------------- les outils ------------------------------- */

const encre = (x: number) =>
  `color-mix(in oklab, var(--foreground) ${Math.round(Math.max(0, Math.min(1, x)) * 100)}%, transparent)`;
const pct = (x: number) => `${Math.round(x * 100)} %`;
const jj = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function Bloc({ titre, droite, children, className }: { titre: string; droite?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn(SURFACE, "flex min-w-0 flex-col gap-3 p-4", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-ligne font-semibold">{titre}</p>
        {droite && <span className="text-petit text-encre-3 tabular-nums">{droite}</span>}
      </div>
      {children}
    </section>
  );
}

function Delta({ v, avant, suffixe = "" }: { v: number; avant: number; suffixe?: string }) {
  const d = v - avant;
  return (
    <span className="text-petit font-semibold tabular-nums text-encre-2">
      {d >= 0 ? "▲" : "▼"} {Math.abs(d)}
      {suffixe}
    </span>
  );
}

function Etincelle({ valeurs, haute = 28 }: { valeurs: number[]; haute?: number }) {
  const max = Math.max(...valeurs);
  const min = Math.min(...valeurs);
  const w = 100;
  const pts = valeurs.map((v, i) => `${(i / (valeurs.length - 1)) * w},${haute - 2 - ((v - min) / Math.max(1, max - min)) * (haute - 4)}`);
  const [lx, ly] = pts.at(-1)!.split(",").map(Number);
  return (
    <svg viewBox={`0 0 ${w} ${haute}`} preserveAspectRatio="none" className="h-7 w-full overflow-visible" aria-hidden>
      <polyline points={pts.join(" ")} fill="none" stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r={2.5} fill="currentColor" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Tuile({ l, v, sous, spark }: { l: string; v: ReactNode; sous: ReactNode; spark?: number[] }) {
  return (
    <div className={cn(SURFACE, "flex min-w-0 flex-col gap-1.5 p-3.5")}>
      <span className="text-petit text-encre-3">{l}</span>
      <span className="font-display text-[34px] leading-[0.9] tabular-nums">{v}</span>
      <span className="flex h-5 items-center">{sous}</span>
      {spark && <Etincelle valeurs={spark} />}
    </div>
  );
}

function Tuiles({ className }: { className?: string }) {
  const s1 = COHORTES.filter((c) => c.n.length > 1).reduce((a, c) => [a[0] + c.n[1], a[1] + c.n[0]], [0, 0]);
  return (
    <div className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4", className)}>
      <Tuile l="Actifs · 7 j" v={48} sous={<Delta v={48} avant={46} />} spark={ACTIFS_7J} />
      <Tuile l="Dimanche J9" v={40} sous={<span className="text-petit text-encre-3">record · avant 39</span>} spark={DAU.filter(([d]) => JOURNEES[d]).map(([, n]) => n)} />
      <Tuile l="Reviennent S+1" v={pct(s1[0] / s1[1])} sous={<span className="text-petit text-encre-3 tabular-nums">{s1[0]} sur {s1[1]} nouveaux</span>} spark={COHORTES.filter((c) => c.n.length > 1 && c.n[0] > 2).map((c) => c.n[1] / c.n[0])} />
      <Tuile l="Adhésions payées" v={4} sous={<span className="text-petit text-encre-3">4 sur 29 · 14 %</span>} spark={[0, 0, 0, 0, 0, 1, 3, 4]} />
    </div>
  );
}

/* --------------------------- actifs jour par jour ------------------------- */

function ActifsParJour({ haute }: { haute: number }) {
  const [survol, setSurvol] = useState<number | null>(null);
  const max = 45;
  const n = DAU.length;
  const moy = DAU.map((_, i) => (i < 6 ? null : DAU.slice(i - 6, i + 1).reduce((s, [, v]) => s + v, 0) / 7));
  const W = 1000;
  const x = (i: number) => (i + 0.5) * (W / n);
  const y = (v: number) => haute - (v / max) * haute;
  const ligne = moy.map((v, i) => (v == null ? null : `${x(i)},${y(v)}`)).filter(Boolean).join(" ");
  const i = survol ?? DAU.findIndex(([dd]) => dd === "2026-12-06");
  const [d, v] = DAU[i];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline gap-2 text-petit tabular-nums">
        <span className="font-semibold">{new Date(d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</span>
        <span className="text-encre-2">{v} joueurs</span>
        {JOURNEES[d] && <span className="text-encre-3">· {JOURNEES[d]}</span>}
        <span className="ml-auto text-encre-3">moy. 7 j {Math.round(moy[i] ?? 0)}</span>
      </div>
      <div className="relative mr-6" style={{ height: haute }}>
        {[10, 20, 30, 40].map((g) => (
          <span key={g} className="absolute inset-x-0 border-t border-foreground/[0.07]" style={{ top: y(g) }}>
            <span className="absolute -top-[7px] -right-6 text-micro text-encre-4 tabular-nums">{g}</span>
          </span>
        ))}
        <svg viewBox={`0 0 ${W} ${haute}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          {DAU.map(([dd, vv], k) => {
            const dim = !!JOURNEES[dd];
            const bw = (W / n) * 0.62;
            return (
              <rect
                key={dd}
                x={x(k) - bw / 2}
                y={y(vv)}
                width={bw}
                height={haute - y(vv)}
                rx={2}
                fill={encre(k === i ? 1 : dim ? 0.7 : 0.2)}
                onMouseEnter={() => setSurvol(k)}
                onClick={() => setSurvol(k)}
              />
            );
          })}
          <polyline points={ligne} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
      </div>
      <div className="relative mr-6 h-4">
        {DAU.map(([dd], k) =>
          JOURNEES[dd] ? (
            <span key={dd} className="absolute -translate-x-1/2 text-micro font-semibold text-encre-2" style={{ left: `${(x(k) / W) * 100}%` }}>
              {JOURNEES[dd]}
            </span>
          ) : null
        )}
      </div>
      <div className="flex gap-4 text-legende text-encre-3">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px]" style={{ background: encre(0.85) }} />dimanche de journée</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px]" style={{ background: encre(0.22) }} />autre jour</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-foreground" />moyenne 7 j</span>
      </div>
    </div>
  );
}

/* ----------------------------- matrice fidélité --------------------------- */

function zoneDe(r: number, c: number) {
  return ZONES.find((z) => z.cases.some(([a, b]) => a === r && b === c))?.nom ?? "";
}

function MatriceFidelite({ ouverte: ouverteInit }: { ouverte?: string | null }) {
  const [ouverte, setOuverte] = useState<string | null>(ouverteInit ?? null);
  const max = 20;
  const totaux = ZONES.map((z) => ({ nom: z.nom, n: z.cases.reduce((s, [r, c]) => s + FIDELITE[r][c].n, 0) }));
  const zone = ZONES.find((z) => z.nom === ouverte);
  const noms = zone ? zone.cases.flatMap(([r, c]) => FIDELITE[r][c].noms) : [];
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[44px_repeat(4,minmax(0,1fr))] gap-[3px]">
        <span />
        {FREQUENCE.map((f) => (
          <span key={f} className="pb-1 text-center text-legende text-encre-3 tabular-nums">{f} j</span>
        ))}
        {RECENCE.map((r, ri) => (
          <Ligne4 key={r} r={r}>
            {FIDELITE[ri].map((c, ci) => {
              const z = zoneDe(ri, ci);
              const actif = ouverte === z;
              const fort = c.n / max > 0.45;
              return (
                <button
                  key={ci}
                  type="button"
                  onClick={() => setOuverte(actif ? null : z)}
                  className={cn("flex aspect-[1.25] flex-col items-center justify-center rounded-[6px] tabular-nums transition", actif && "ring-2 ring-foreground ring-offset-2 ring-offset-background")}
                  style={{ background: c.n ? encre(0.08 + (c.n / max) * 0.82) : encre(0.03), color: fort ? "var(--background)" : undefined }}
                >
                  <span className="text-lecture font-semibold leading-none">{c.n || ""}</span>
                </button>
              );
            })}
          </Ligne4>
        ))}
      </div>
      <div className="flex items-center justify-between text-legende text-encre-3">
        <span>↓ dernière venue</span>
        <span>jours de présence au total →</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {totaux.map((t) => (
          <button
            key={t.nom}
            type="button"
            onClick={() => setOuverte(ouverte === t.nom ? null : t.nom)}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-full border px-3 text-petit tabular-nums transition",
              ouverte === t.nom ? "border-foreground bg-foreground text-background" : "border-foreground/15 text-encre-2"
            )}
          >
            {t.nom} <span className="font-semibold">{t.n}</span>
          </button>
        ))}
      </div>
      {zone && noms.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {noms.slice(0, 12).map((n) => (
            <span key={n} className="flex w-[52px] flex-col items-center gap-1">
              <Tete nom={n} cote={40} />
              <span className="w-full truncate text-center text-legende text-encre-2">{n.split(" ")[0]}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Ligne4({ r, children }: { r: string; children: ReactNode }) {
  return (
    <>
      <span className="flex items-center text-legende text-encre-3 tabular-nums">{r}</span>
      {children}
    </>
  );
}

/* --------------------------------- cohortes ------------------------------- */

function Cohortes() {
  const cols = 9;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `52px 26px repeat(${cols - 1}, minmax(0, 1fr))` }}>
        <span className="text-legende text-encre-3">arrivés</span>
        <span className="text-center text-legende text-encre-3">n</span>
        {Array.from({ length: cols - 1 }, (_, k) => (
          <span key={k} className="text-center text-legende text-encre-3">S{k + 1}</span>
        ))}
        {COHORTES.map((c) => (
          <CohorteLigne key={c.s} c={c} cols={cols} />
        ))}
        <span className="pt-1 text-legende font-semibold">moyenne</span>
        <span />
        {Array.from({ length: cols - 1 }, (_, k) => {
          const ok = COHORTES.filter((c) => c.n.length > k + 1 && c.n[0] >= 3);
          const p = ok.length ? ok.reduce((s, c) => s + c.n[k + 1], 0) / ok.reduce((s, c) => s + c.n[0], 0) : null;
          return (
            <span key={k} className="pt-1 text-center text-legende font-semibold tabular-nums">
              {p == null ? "" : Math.round(p * 100)}
            </span>
          );
        })}
      </div>
      <p className="text-legende text-encre-3">En %, la part de chaque arrivage encore là N semaines après.</p>
    </div>
  );
}

function CohorteLigne({ c, cols }: { c: { s: string; n: number[] }; cols: number }) {
  const petit = c.n[0] < 3;
  return (
    <>
      <span className={cn("flex items-center text-legende tabular-nums", petit ? "text-encre-4" : "text-encre-2")}>{c.s}</span>
      <span className={cn("flex items-center justify-center text-legende tabular-nums", petit ? "text-encre-4" : "text-encre-2")}>{c.n[0]}</span>
      {Array.from({ length: cols - 1 }, (_, k) => {
        const v = c.n[k + 1];
        if (v === undefined) return <span key={k} />;
        const p = v / c.n[0];
        const fort = p > 0.5;
        return (
          <span
            key={k}
            className="flex h-7 items-center justify-center rounded-[5px] text-legende font-semibold tabular-nums"
            style={{ background: encre((petit ? 0.4 : 1) * (0.06 + p * 0.84)), color: fort && !petit ? "var(--background)" : undefined, opacity: petit ? 0.6 : 1 }}
          >
            {Math.round(p * 100)}
          </span>
        );
      })}
    </>
  );
}

/* ---------------------------- carte de chaleur ---------------------------- */

function Chaleur() {
  const max = 65;
  const totJour = CHALEUR.map((l) => l.reduce((s, v) => s + v, 0));
  const maxJ = Math.max(...totJour);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: "28px repeat(24, minmax(0, 1fr)) 34px" }}>
        {CHALEUR.map((l, j) => (
          <ChaleurLigne key={j} j={j} l={l} max={max} part={totJour[j] / maxJ} />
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
        <span className="ml-auto">pic : dim. 18–20 h</span>
      </div>
    </div>
  );
}

function ChaleurLigne({ j, l, max, part }: { j: number; l: number[]; max: number; part: number }) {
  return (
    <>
      <span className="flex items-center text-legende text-encre-3">{JOURS[j]}</span>
      {l.map((v, h) => (
        <span key={h} className="aspect-square rounded-[2px]" style={{ background: encre(0.04 + Math.sqrt(v / max) * 0.96) }} title={`${JOURS[j]} ${h} h : ${v}`} />
      ))}
      <span className="flex items-center pl-1.5">
        <span className="h-1.5 rounded-full bg-foreground/80" style={{ width: `${part * 100}%` }} />
      </span>
    </>
  );
}

/* -------------------------------- entonnoirs ------------------------------ */

function Entonnoir({ etapes }: { etapes: { l: string; n: number }[] }) {
  const max = etapes[0].n;
  return (
    <div className="flex flex-col gap-2.5">
      {etapes.map((e, i) => (
        <div key={e.l} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-2 text-petit">
            <span className="text-encre-2">{e.l}</span>
            <span className="tabular-nums">
              <span className="font-semibold">{e.n}</span>
              {i > 0 && <span className="ml-2 text-encre-3">{pct(e.n / etapes[i - 1].n)}</span>}
            </span>
          </div>
          <div className="h-2.5 rounded-[3px] bg-foreground/[0.06]">
            <div className="h-full rounded-[3px]" style={{ width: `${Math.max(1.5, (e.n / max) * 100)}%`, background: encre(0.9 - i * 0.15) }} />
          </div>
        </div>
      ))}
      <div className="flex justify-between border-t border-foreground/10 pt-2 text-petit">
        <span className="text-encre-3">de bout en bout</span>
        <span className="font-semibold tabular-nums">{(etapes.at(-1)!.n / max * 100).toFixed(1).replace(".", ",")} %</span>
      </div>
    </div>
  );
}

/* ------------------------------ rubriques × semaines ---------------------- */

function Rubriques() {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `76px repeat(${SEMAINES.length}, minmax(0, 1fr)) 30px` }}>
        <span />
        {SEMAINES.map((s) => (
          <span key={s} className="text-center text-micro text-encre-3 tabular-nums">{s}</span>
        ))}
        <span />
        {RUBRIQUES.map((r) => {
          const parts = r.n.map((v, k) => v / ACTIFS_SEM[k]);
          const tendance = parts.at(-1)! - parts[0];
          return (
            <RubriqueLigne key={r.l} l={r.l} parts={parts} tendance={tendance} />
          );
        })}
      </div>
      <p className="text-legende text-encre-3">En %, la part des actifs de la semaine qui ouvrent la rubrique.</p>
    </div>
  );
}

function RubriqueLigne({ l, parts, tendance }: { l: string; parts: number[]; tendance: number }) {
  return (
    <>
      <span className="flex items-center truncate text-legende text-encre-2">{l}</span>
      {parts.map((p, k) => (
        <span
          key={k}
          className="flex h-7 items-center justify-center rounded-[5px] text-legende font-semibold tabular-nums"
          style={{ background: encre(0.04 + p * 0.86), color: p > 0.5 ? "var(--background)" : undefined }}
        >
          {p ? Math.round(p * 100) : ""}
        </span>
      ))}
      <span className="flex items-center justify-end text-legende font-semibold tabular-nums text-encre-2">
        {Math.abs(tendance) < 0.05 ? "=" : tendance > 0 ? "▲" : "▼"}
      </span>
    </>
  );
}

/* ------------------------------ nouveaux / semaine ------------------------ */

function NouveauxSemaine() {
  const max = 8;
  return (
    <div className="flex h-[92px] items-end gap-2">
      {NOUVEAUX_SEM.map((n, k) => (
        <div key={k} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-legende font-semibold tabular-nums">{n}</span>
          <span className="w-full max-w-[22px] rounded-t-[3px] bg-foreground/85" style={{ height: Math.max(n ? 3 : 1, (n / max) * 56) }} />
          <span className="text-micro text-encre-3 tabular-nums">{SEMAINES[k]}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------- pistes -------------------------------- */

const FENETRES = [
  { id: "7", libelle: "7 j" },
  { id: "30", libelle: "30 j" },
  { id: "56", libelle: "8 sem." },
] as const;

function Haut({ droite }: { droite?: ReactNode }) {
  return (
    <Entete
      titre="Analytics"
      droite={
        <span className="flex items-center gap-2">
          {droite}
          <span className="bouton-discret grid size-10 place-items-center text-encre-2">
            <RefreshCw className="size-[18px]" strokeWidth={1.75} />
          </span>
        </span>
      }
    />
  );
}

function PisteA({ cellule }: { cellule: string | null }) {
  const large = useMediaQuery("(min-width: 1024px)");
  const [f, setF] = useState<"7" | "30" | "56">("56");
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col gap-3 px-5 pt-3 pb-32 lg:max-w-[1176px] lg:gap-4 lg:px-12 lg:pt-5">
      <Haut droite={<SegmenteClair label="Fenêtre" options={[...FENETRES]} valeur={f} onChange={setF} className="hidden w-[220px] lg:flex" />} />
      <Tuiles />
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-12 lg:gap-4">
        <Bloc titre="Actifs par jour" droite="15/10 → 09/12" className="lg:col-span-8">
          <ActifsParJour haute={large ? 330 : 150} />
        </Bloc>
        <Bloc titre="Fidélité" droite={`${FIDELITE.flat().reduce((s, c) => s + c.n, 0)} joueurs`} className="lg:col-span-4">
          <MatriceFidelite ouverte={cellule} />
        </Bloc>
        <Bloc titre="Cohortes" droite="par semaine d'arrivée" className="lg:col-span-6">
          <Cohortes />
        </Bloc>
        <Bloc titre="Quand ils ouvrent l'app" droite="28 j" className="lg:col-span-6">
          <Chaleur />
        </Bloc>
        <Bloc titre="getbola.app → compte" droite="30 j" className="lg:col-span-4">
          <Entonnoir etapes={SITE} />
        </Bloc>
        <Bloc titre="Bola Plus → paiement" droite="14 j" className="lg:col-span-4">
          <Entonnoir etapes={PAYWALL} />
        </Bloc>
        <Bloc titre="Nouveaux comptes" droite="par semaine" className="lg:col-span-4">
          <NouveauxSemaine />
        </Bloc>
        <Bloc titre="Rubriques" droite="semaine par semaine" className="lg:col-span-12">
          <Rubriques />
        </Bloc>
      </div>
    </div>
  );
}

const QUESTIONS = [
  { id: "vient", libelle: "Qui vient" },
  { id: "reste", libelle: "Qui reste" },
  { id: "paie", libelle: "Qui paie" },
  { id: "source", libelle: "D'où" },
] as const;
type Q = (typeof QUESTIONS)[number]["id"];

function Hero({ v, l, sous }: { v: ReactNode; l: string; sous: ReactNode }) {
  return (
    <section className={cn(SURFACE, "flex flex-col gap-2 p-4")}>
      <span className="text-petit text-encre-3">{l}</span>
      <span className="flex items-baseline gap-3">
        <span className="font-display text-[56px] leading-[0.8] tabular-nums">{v}</span>
        {sous}
      </span>
    </section>
  );
}

function PisteB({ q: qInit, cellule }: { q: Q; cellule: string | null }) {
  const [q, setQ] = useState<Q>(qInit);
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col gap-3 px-5 pt-3 pb-32 lg:max-w-[1176px] lg:gap-4 lg:px-12 lg:pt-5">
      <Haut />
      <SegmenteClair label="Question" options={[...QUESTIONS]} valeur={q} onChange={setQ} className="lg:max-w-[560px]" />
      {q === "vient" && (
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-12 lg:gap-4">
          <div className="lg:col-span-4"><Hero l="Actifs · 7 derniers jours" v={48} sous={<Delta v={48} avant={46} suffixe=" vs sem. d'avant" />} /></div>
          <Bloc titre="Actifs par jour" droite="8 semaines" className="lg:col-span-8 lg:row-span-2">
            <ActifsParJour haute={170} />
          </Bloc>
          <Bloc titre="Quand ils ouvrent l'app" droite="28 j" className="lg:col-span-4">
            <Chaleur />
          </Bloc>
          <Bloc titre="Rubriques" droite="semaine par semaine" className="lg:col-span-12">
            <Rubriques />
          </Bloc>
        </div>
      )}
      {q === "reste" && (
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-12 lg:gap-4">
          <div className="lg:col-span-5"><Hero l="Reviennent la semaine d'après" v="57 %" sous={<span className="text-petit text-encre-3">28 sur 49 nouveaux</span>} /></div>
          <Bloc titre="Fidélité" droite="88 joueurs" className="lg:col-span-7 lg:row-span-2">
            <MatriceFidelite ouverte={cellule} />
          </Bloc>
          <Bloc titre="Cohortes" droite="par semaine d'arrivée" className="lg:col-span-5">
            <Cohortes />
          </Bloc>
        </div>
      )}
      {q === "paie" && (
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-12 lg:gap-4">
          <div className="lg:col-span-5">
            <Hero l="Adhésions payées" v={4} sous={<span className="text-petit text-encre-3">depuis le 07/12</span>} />
          </div>
          <Bloc titre="Bola Plus → paiement" droite="14 j" className="lg:col-span-7 lg:row-span-2">
            <Entonnoir etapes={PAYWALL} />
          </Bloc>
          <Bloc titre="Ils ont payé" className="lg:col-span-5">
            <div className="flex gap-3">
              {PAYANTS.map((n) => (
                <span key={n} className="flex w-[60px] flex-col items-center gap-1">
                  <Tete nom={n} cote={48} />
                  <span className="w-full truncate text-center text-legende text-encre-2">{n.split(" ")[0]}</span>
                </span>
              ))}
            </div>
          </Bloc>
        </div>
      )}
      {q === "source" && (
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-12 lg:gap-4">
          <div className="lg:col-span-4"><Hero l="Comptes créés · 30 j" v={5} sous={<span className="text-petit text-encre-3">dont 4 par getbola.app</span>} /></div>
          <Bloc titre="getbola.app → compte" droite="30 j" className="lg:col-span-8 lg:row-span-2">
            <Entonnoir etapes={SITE} />
          </Bloc>
          <Bloc titre="Nouveaux comptes" droite="par semaine" className="lg:col-span-4">
            <NouveauxSemaine />
          </Bloc>
        </div>
      )}
    </div>
  );
}

function Maquette() {
  const p = useSearchParams();
  const piste = p.get("piste") === "b" ? "b" : "a";
  const q = (QUESTIONS.find((x) => x.id === p.get("q"))?.id ?? "vient") as Q;
  const cellule = p.get("cellule") === "relancer" ? "À relancer" : p.get("cellule") === "piliers" ? "Piliers" : null;
  const cle = useMemo(() => `${piste}-${q}-${cellule}`, [piste, q, cellule]);
  return piste === "a" ? <PisteA key={cle} cellule={cellule} /> : <PisteB key={cle} q={q} cellule={cellule} />;
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Maquette />
    </Suspense>
  );
}
