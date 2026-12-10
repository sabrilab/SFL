"use client";

// Les stats du paywall Bola Plus, pour Sabri et Ilyes seulement (Bola,
// 08/12/2026 : « quand il faut que j'ouvre le paywall, il y aura un petit
// bouton qui ne sera visible que par moi et Ilyes »). La pastille « Stats »
// en haut de la page Bola Plus (sfl/bola-plus.tsx) mène ici ; tout autre
// compte qui tape l'adresse revient sur la page Bola Plus.
//
// Relu toutes les 30 s (/api/bola-plus/stats), découpé par période ici
// (lib/sfl/bola-plus-stats.ts) : le tunnel en personnes (a vu → a ouvert la
// page → a cliqué « Rejoindre la SFL » → a payé) et ses taux, les ventes,
// ce qui montre le paywall (la feuille du jour, la capsule, la carte
// « Bola Plus · J »), d'où l'on arrive sur la page, la formule, les jours, et
// les joueurs un par un. Les admins ne comptent pas.
//
// Les numéros pris (Bola, 10/12/2026 : « affiche dans le statut du paywall
// les numéros que les joueurs prennent pour qu'on sache ») : la tenue de
// match posée après le paiement (lib/sfl/tenue.ts), lue sur /api/tenue?tous=1
// avec les stats. Toutes les tenues, sans période : numéro, prénom, nom au
// dos, taille, formule ; le compte des tailles sert à la commande. Le numéro
// de chacun s'affiche aussi dans « Les joueurs ». Placé juste sous les quatre
// tuiles, pour le voir en ouvrant.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/hooks/use-session";
import { getSession } from "@/lib/sfl/auth/session";
import { isAdmin } from "@/lib/sfl/admin";
import { BoutonRetour } from "@/components/layout/bouton-retour";
import { Entonnoir, Section } from "@/app/admin/activite/cadre";
import { NOM_ETAPE, NOM_SOURCE_STATS, PERIODES, calculer, pourCent, type Brut, type Etape, type Geste, type Periode } from "@/lib/sfl/bola-plus-stats";
import { cn } from "@/lib/utils";
import { TAILLES } from "@/lib/sfl/tenue";

type Lu = Brut & { sansTable: boolean; lecture: boolean };
type TenueLue = { id: string; joueur: string; taille: string; nom: string; numero: number | null; annuel: boolean; perdu: number | null; le: string };

const euros = (c: number) => `${(c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })} €`;
const quand = (ms: number) => {
  if (!ms) return "";
  const d = new Date(ms);
  return new Date().toDateString() === d.toDateString()
    ? d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};
const jourCourt = (j: string) => new Date(`${j}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" });

function Tuile({ label, valeur, note, fort }: { label: string; valeur: string; note?: string; fort?: boolean }) {
  return (
    <div className={cn("rounded-2xl px-3.5 py-3", fort ? "bg-foreground text-background" : "glass-soft")}>
      <p className={cn("mono-label text-micro", fort ? "opacity-70" : "text-encre-3")}>{label}</p>
      <p className="mt-1.5 text-titre-g leading-none font-extrabold tabular-nums">{valeur}</p>
      {note && <p className={cn("mt-1.5 text-legende leading-tight", fort ? "opacity-70" : "text-encre-3")}>{note}</p>}
    </div>
  );
}

function LigneGeste({ nom, g, touche, range }: { nom: string; g: Geste; touche: string; range?: string }) {
  return (
    <div className="border-t border-foreground/8 py-3 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-ligne font-semibold">{nom}</span>
        <span className="text-legende text-encre-3 tabular-nums">
          {g.vues} {g.vues > 1 ? "joueurs" : "joueur"} · {g.fois} fois
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-corps tabular-nums">
        <span>
          {touche} <b>{g.touches}</b> <span className="text-encre-3">({pourCent(g.vues ? g.touches / g.vues : null)})</span>
        </span>
        {range && (
          <span>
            {range} <b>{g.ranges}</b> <span className="text-encre-3">({pourCent(g.vues ? g.ranges / g.vues : null)})</span>
          </span>
        )}
      </div>
    </div>
  );
}

const PASTILLE: Record<Etape, string> = {
  paye: "bg-foreground text-background",
  clic: "bg-foreground/15",
  page: "bg-foreground/8",
  vu: "bg-foreground/5 text-encre-3",
};

export default function PageStatsBolaPlus() {
  const session = useSession();
  const router = useRouter();
  const admin = isAdmin(session?.name);
  const [lu, setLu] = useState<Lu | "erreur" | null>(null);
  const [periode, setPeriode] = useState<Periode>("ouverture");
  const [tous, setTous] = useState(false);
  const [tenues, setTenues] = useState<TenueLue[] | null>(null);

  useEffect(() => {
    if (!isAdmin(getSession()?.name)) router.replace("/profil/bola-plus");
  }, [router, session]);

  useEffect(() => {
    if (!admin) return;
    let fini = false;
    const lire = async () => {
      try {
        const { data } = await supabase().auth.getSession();
        const jeton = data.session?.access_token;
        const entetes: HeadersInit = jeton ? { Authorization: `Bearer ${jeton}` } : {};
        void fetch("/api/tenue?tous=1", { headers: entetes, cache: "no-store" })
          .then((t) => (t.ok ? (t.json() as Promise<{ tenues: TenueLue[] }>) : null))
          .then((j) => !fini && j && setTenues(j.tenues))
          .catch(() => {});
        const r = await fetch("/api/bola-plus/stats", { headers: entetes, cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const json = (await r.json()) as Lu;
        if (!fini) setLu(json);
      } catch {
        if (!fini) setLu((l) => (l && l !== "erreur" ? l : "erreur"));
      }
    };
    void lire();
    const id = window.setInterval(() => document.visibilityState === "visible" && void lire(), 30_000);
    return () => {
      fini = true;
      window.clearInterval(id);
    };
  }, [admin]);

  const s = useMemo(() => (lu && lu !== "erreur" ? calculer(lu, periode) : null), [lu, periode]);

  if (!admin) return null;

  const vus = s?.tunnel[0].personnes ?? 0;
  const maxJour = Math.max(1, ...(s?.jours.map((j) => j.vu) ?? [1]));
  const personnes = s ? (tous ? s.personnes : s.personnes.slice(0, 12)) : [];
  const numeros = (tenues ?? []).filter((t) => t.numero != null).sort((a, b) => a.numero! - b.numero!);
  const numeroDe = new Map(numeros.map((t) => [t.id, t.numero!]));
  const tailles = TAILLES.map((t) => [t, (tenues ?? []).filter((x) => x.taille === t).length] as const).filter(([, n]) => n > 0);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-[var(--fib-21)] px-5 py-4 sm:py-8 lg:max-w-2xl">
      <div className="flex items-center gap-3">
        <BoutonRetour />
        <div className="min-w-0">
          <h1 className="text-[30px] leading-none font-bold tracking-tight">Stats du paywall</h1>
          <p className="mt-1 text-legende text-encre-3">Bola Plus · en direct · sans Sabri ni Ilyes</p>
        </div>
      </div>

      <div className="glass-soft flex rounded-full p-1" role="tablist" aria-label="Période">
        {PERIODES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={periode === p.id}
            onClick={() => setPeriode(p.id)}
            className={cn("h-9 flex-1 rounded-full px-2 text-petit font-semibold whitespace-nowrap transition-colors", periode === p.id ? "bg-foreground text-background" : "text-encre-2")}
          >
            {p.nom}
          </button>
        ))}
      </div>

      {lu === null && <p className="text-corps text-encre-3">Lecture…</p>}
      {lu === "erreur" && <p className="text-corps text-encre-3">Les stats n&apos;ont pas pu être lues. Réessaie dans un instant.</p>}

      {lu && lu !== "erreur" && s && (
        <>
          {(lu.sansTable || !lu.stripe) && (
            <p className="glass-soft rounded-2xl px-4 py-3 text-petit leading-snug text-encre-2">
              {lu.sansTable && "Les vues (feuille, capsule, page) se comptent à partir de cette mise en ligne. "}
              {!lu.stripe && "Stripe ne répond pas : clics et paiements manquent."}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Tuile fort label="Conversion" valeur={pourCent(s.conversion)} note={`${s.tunnel[3].personnes} payés sur ${vus} qui l'ont vu`} />
            <Tuile label="Clic → paiement" valeur={pourCent(s.finalisation)} note={`${s.tunnel[3].personnes} sur ${s.tunnel[2].personnes} qui ont cliqué`} />
            <Tuile label="Encaissé" valeur={euros(s.ventes.centimes)} note={`${s.ventes.payees} ${s.ventes.payees > 1 ? "ventes" : "vente"}${s.ventes.offertes ? ` · ${s.ventes.offertes} offert${s.ventes.offertes > 1 ? "s" : ""} (code)` : ""}`} />
            <Tuile label="Abandons" valeur={String(s.abandons.personnes)} note={`ont cliqué sans payer · ${s.abandons.pagesExpirees} page${s.abandons.pagesExpirees > 1 ? "s" : ""} expirée${s.abandons.pagesExpirees > 1 ? "s" : ""}`} />
          </div>

          {tenues && tenues.length > 0 && (
            <Section titre="Les numéros" sous={`${numeros.length} pris · ${tailles.map(([t, n]) => `${n} ${t}`).join(" · ")}`}>
              <div className="flex flex-col">
                {numeros.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 border-t border-foreground/8 py-2.5 first:border-t-0">
                    <span className="w-[44px] shrink-0 text-titre-g leading-none font-extrabold tabular-nums">{t.numero}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-ligne font-semibold">{t.joueur}</span>
                      <span className="block truncate text-legende text-encre-3">
                        {t.nom} · {t.taille}
                      </span>
                    </span>
                    <span className="text-legende text-encre-3">{t.annuel ? "Annuel" : "Mensuel"}</span>
                    <span className="w-[44px] shrink-0 text-right text-legende text-encre-3 tabular-nums">{quand(new Date(t.le).getTime())}</span>
                  </div>
                ))}
                {tenues
                  .filter((t) => t.numero == null)
                  .map((t) => (
                    <div key={t.id} className="flex items-center gap-3 border-t border-foreground/8 py-2.5">
                      <span className="w-[44px] shrink-0 text-titre-g leading-none font-extrabold text-encre-3">–</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-ligne font-semibold">{t.joueur}</span>
                        <span className="block truncate text-legende text-encre-3">
                          {t.perdu != null ? `Son ${t.perdu} pris par un annuel` : "Sans numéro"} · {t.nom} · {t.taille}
                        </span>
                      </span>
                      <span className="text-legende text-encre-3">{t.annuel ? "Annuel" : "Mensuel"}</span>
                    </div>
                  ))}
              </div>
            </Section>
          )}

          <Section titre="Le tunnel" sous="En joueurs distincts sur la période. À droite, la part de ceux qui l'ont vu.">
            <Entonnoir marches={s.tunnel.map((m) => ({ label: m.nom, n: m.personnes }))} />
          </Section>

          <Section titre="Ce qui le montre" sous="Vus une fois par jour et par téléphone.">
            <LigneGeste nom="Feuille du jour" g={s.feuille} touche="Voir l'offre" range="Plus tard" />
            <LigneGeste nom="Capsule" g={s.capsule} touche="Touchée" range="Rangée" />
            <LigneGeste nom="Carte « Je viens »" g={s.requis} touche="S'abonner" />
          </Section>

          <Section titre="D'où ils arrivent sur la page">
            {s.sources.length === 0 ? (
              <p className="text-corps text-encre-3">Personne pour l&apos;instant.</p>
            ) : (
              <div className="flex flex-col">
                <div className="grid grid-cols-[1fr_44px_44px_44px_56px] gap-2 pb-2 mono-label text-micro text-encre-3">
                  <span>Porte</span>
                  <span className="text-right">Page</span>
                  <span className="text-right">Clic</span>
                  <span className="text-right">Payé</span>
                  <span className="text-right">Conv.</span>
                </div>
                {s.sources.map((l) => (
                  <div key={l.source} className="grid grid-cols-[1fr_44px_44px_44px_56px] gap-2 border-t border-foreground/8 py-2.5 text-corps tabular-nums">
                    <span className="min-w-0 truncate font-semibold">{NOM_SOURCE_STATS[l.source] ?? l.source}</span>
                    <span className="text-right">{l.page}</span>
                    <span className="text-right">{l.clic}</span>
                    <span className="text-right">{l.paye}</span>
                    <span className="text-right text-encre-2">{pourCent(l.page ? l.paye / l.page : null)}</span>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section titre="Formule">
            <div className="grid grid-cols-2 gap-2">
              {s.formules.map((f) => (
                <div key={f.formule} className="glass-soft rounded-2xl px-3.5 py-3">
                  <p className="mono-label text-micro text-encre-3">{f.formule === "annuel" ? "Annuel" : "Mensuel"}</p>
                  <p className="mt-1.5 text-titre-g leading-none font-extrabold tabular-nums">{f.paye}</p>
                  <p className="mt-1.5 text-legende text-encre-3 tabular-nums">
                    payés · {f.clic} {f.clic > 1 ? "clics" : "clic"}
                  </p>
                </div>
              ))}
            </div>
          </Section>

          <Section titre="Jour par jour" sous="A vu, a ouvert la page, a cliqué, a payé.">
            {s.jours.length === 0 ? (
              <p className="text-corps text-encre-3">Rien sur la période.</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {s.jours
                  .slice()
                  .reverse()
                  .map((j) => (
                    <div key={j.jour} className="grid grid-cols-[64px_1fr_92px] items-center gap-3">
                      <span className="text-petit text-encre-2 capitalize">{jourCourt(j.jour)}</span>
                      <span className="relative block h-3 overflow-hidden rounded-full bg-foreground/6">
                        <span className="absolute inset-y-0 left-0 rounded-full bg-foreground/15" style={{ width: `${(j.vu / maxJour) * 100}%` }} />
                        <span className="absolute inset-y-0 left-0 rounded-full bg-foreground/35" style={{ width: `${(j.page / maxJour) * 100}%` }} />
                        <span className="absolute inset-y-0 left-0 rounded-full bg-foreground/65" style={{ width: `${(j.clic / maxJour) * 100}%` }} />
                        <span className="absolute inset-y-0 left-0 rounded-full bg-foreground" style={{ width: `${(j.paye / maxJour) * 100}%` }} />
                      </span>
                      <span className="text-right text-legende tabular-nums text-encre-2">
                        {j.vu} · {j.page} · {j.clic} · <b className="text-foreground">{j.paye}</b>
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </Section>

          <Section titre="Les joueurs" sous="Du plus avancé au moins avancé.">
            {s.personnes.length === 0 ? (
              <p className="text-corps text-encre-3">Personne pour l&apos;instant.</p>
            ) : (
              <div className="flex flex-col">
                {personnes.map((p) => (
                  <div key={p.joueur} className="flex items-center gap-3 border-t border-foreground/8 py-2.5 first:border-t-0">
                    <span className="min-w-0 flex-1 truncate text-ligne font-semibold">{p.nom}</span>
                    {numeroDe.has(p.joueur) && <span className="text-legende font-semibold tabular-nums">n° {numeroDe.get(p.joueur)}</span>}
                    {p.formule && <span className="text-legende text-encre-3">{p.formule === "annuel" ? "Annuel" : "Mensuel"}</span>}
                    <span className={cn("rounded-full px-2.5 py-1 text-legende font-semibold whitespace-nowrap", PASTILLE[p.etape])}>
                      {p.offert ? "Offert" : NOM_ETAPE[p.etape]}
                    </span>
                    <span className="w-[44px] shrink-0 text-right text-legende text-encre-3 tabular-nums">{quand(p.dernier)}</span>
                  </div>
                ))}
                {s.personnes.length > 12 && (
                  <button type="button" onClick={() => setTous((t) => !t)} className="mt-2 h-10 rounded-full text-petit font-semibold text-encre-2 glass-soft">
                    {tous ? "Moins" : `Voir les ${s.personnes.length}`}
                  </button>
                )}
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
