"use client";

// « Ta tenue de match » (Bola, 08/12/2026 : « quand les utilisateurs règlent leur souscription, il
// faudrait déjà qu'ils puissent confirmer les infos qu'on a déjà en termes de taille, ou bien les
// modifier […] confirmer le nom qu'ils veulent faire apparaître derrière leur maillot et le numéro
// qu'ils choisissent »). La tenue de match SFL : le maillot collector de l'annuel reste sans nom.
// Taille préremplie par la fiche (accueil), nom au dos par son nom de famille, numéro de 1 à 99 :
// premier arrivé, premier servi, l'annuel passe devant le mensuel (lib/sfl/tenue.ts, /api/tenue).
//
// S'ouvre seule sur la page Bola Plus pour un membre qui n'a pas encore de numéro (au retour du
// paiement, ou plus tard), une fois par visite ; se rouvre depuis « Mon adhésion » (mon-adhesion.tsx).

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { NOM_DOS_MAX, NUMERO_MAX, NUMERO_MIN, TAILLES, nomDos, nomDosValide, numeroOuvert, type EtatTenue, type Taille } from "@/lib/sfl/tenue";

async function entetes(): Promise<Record<string, string>> {
  const { data } = await supabase().auth.getSession();
  const j = data.session?.access_token;
  return j ? { Authorization: `Bearer ${j}` } : {};
}

/**
 * La tenue lue au serveur ; "erreur" si elle ne peut pas l'être ; "absente" tant que la table n'est pas
 * en base (la tenue reste alors cachée partout : aucune feuille, aucune ligne dans « Mon adhésion »).
 */
export async function lireTenue(): Promise<EtatTenue | "erreur" | "absente"> {
  try {
    const r = await fetch("/api/tenue", { headers: await entetes(), signal: AbortSignal.timeout(8000) });
    if (r.status === 503 && ((await r.json().catch(() => ({}))) as { absente?: boolean }).absente) return "absente";
    if (!r.ok) return "erreur";
    return (await r.json()) as EtatTenue;
  } catch {
    return "erreur";
  }
}

const NUMEROS = Array.from({ length: NUMERO_MAX - NUMERO_MIN + 1 }, (_, i) => NUMERO_MIN + i);

export function MaTenue({ ouverte, onFermer, depart }: { ouverte: boolean; onFermer: () => void; depart?: EtatTenue | null }) {
  const [etat, setEtat] = useState<EtatTenue | null | "erreur">(depart ?? null);
  const [taille, setTaille] = useState<Taille | null>(null);
  const [nom, setNom] = useState("");
  const [numero, setNumero] = useState<number | null>(null);
  const [occupe, setOccupe] = useState(false);
  const rempli = useRef(false);

  function remplir(e: EtatTenue) {
    setTaille(e.tenue?.taille ?? e.proposition.taille);
    setNom(e.tenue?.nom ?? e.proposition.nom);
    setNumero(e.tenue?.numero ?? null);
    rempli.current = true;
  }

  useEffect(() => {
    if (!ouverte) {
      rempli.current = false;
      return;
    }
    let fini = false;
    if (depart) {
      Promise.resolve().then(() => {
        if (fini) return;
        setEtat(depart);
        if (!rempli.current) remplir(depart);
      });
      return () => {
        fini = true;
      };
    }
    lireTenue().then((e) => {
      if (fini) return;
      const lu = e === "absente" ? "erreur" : e;
      setEtat(lu);
      if (lu !== "erreur") remplir(lu);
    });
    return () => {
      fini = true;
    };
  }, [ouverte, depart]);

  const ok = etat && etat !== "erreur" ? etat : null;
  const nomPropre = nom.trim();
  const pret = !!taille && nomDosValide(nomPropre) && numero != null && !!ok && numeroOuvert(numero, ok.pris, ok.annuel);

  async function valider() {
    if (!pret || occupe) return;
    setOccupe(true);
    try {
      const r = await fetch("/api/tenue", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await entetes()) },
        body: JSON.stringify({ taille, nom: nomPropre, numero }),
      });
      const json = (await r.json().catch(() => ({}))) as Partial<EtatTenue> & { error?: string };
      if (json.pris && json.proposition) setEtat(json as EtatTenue);
      // Pris entre-temps : la grille est à jour, le numéro est à rechoisir.
      if (r.status === 409) setNumero(null);
      if (!r.ok) throw new Error(json.error ?? "Ta tenue n'a pas pu être enregistrée.");
      toast.success("Ta tenue est enregistrée.");
      onFermer();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Ta tenue n'a pas pu être enregistrée.");
    } finally {
      setOccupe(false);
    }
  }

  return (
    <Sheet open={ouverte} onOpenChange={(o) => !o && onFermer()}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-[28px] pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)]">
        <div className="mx-auto flex w-full max-w-[430px] flex-col gap-5 px-5 pt-4">
          <SheetTitle className="text-xl font-bold">Ta tenue de match</SheetTitle>
          {etat === null && <p className="text-corps text-encre-2">…</p>}
          {etat === "erreur" && <p className="text-corps text-encre-2">Ta tenue n&apos;a pas pu être lue. Réessaie dans un instant.</p>}
          {ok && (
            <>
              {/* Le dos du maillot, tel qu'il sera floqué. */}
              <div className="tenue-dos" aria-hidden>
                <span className="tenue-dos__nom">{nomPropre || "TON NOM"}</span>
                <span className="tenue-dos__numero tabular-nums">{numero ?? "?"}</span>
              </div>
              {ok.tenue?.perdu != null && ok.tenue.numero == null && (
                <p role="status" className="text-corps leading-snug font-semibold">
                  {`Ton ${ok.tenue.perdu} a été pris par un membre à l'année. Choisis un autre numéro.`}
                </p>
              )}

              <fieldset className="flex flex-col gap-2">
                <legend className="mono-label mb-2 text-encre-2">Taille</legend>
                <div className="grid grid-cols-6 gap-[5px]">
                  {TAILLES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={taille === t}
                      onClick={() => setTaille(t)}
                      className={cn("grid h-[44px] place-items-center rounded-[13px] text-ligne font-extrabold tracking-tight", taille === t ? "bouton-principal" : "bouton-secondaire")}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="flex flex-col gap-2">
                <span className="mono-label text-encre-2">Nom au dos</span>
                <input
                  type="text"
                  value={nom}
                  onChange={(e) => setNom(nomDos(e.target.value))}
                  maxLength={NOM_DOS_MAX}
                  autoCapitalize="characters"
                  autoComplete="family-name"
                  spellCheck={false}
                  placeholder="TON NOM"
                  className="glass-soft h-[52px] rounded-[16px] px-4 text-titre font-extrabold tracking-wide uppercase outline-none"
                />
              </label>

              <fieldset className="flex flex-col gap-2">
                <legend className="mono-label mb-2 text-encre-2">Numéro</legend>
                <div className="grid grid-cols-10 gap-[4px]">
                  {NUMEROS.map((n) => {
                    const ouvert = numeroOuvert(n, ok.pris, ok.annuel);
                    return (
                      <button
                        key={n}
                        type="button"
                        disabled={!ouvert}
                        aria-pressed={numero === n}
                        aria-label={ouvert ? `Numéro ${n}` : `Numéro ${n}, déjà pris`}
                        onClick={() => setNumero(n)}
                        className={cn(
                          "grid aspect-square place-items-center rounded-[10px] text-corps font-bold tabular-nums",
                          numero === n ? "bouton-principal" : ouvert ? "bouton-secondaire" : "text-encre-3 line-through opacity-40"
                        )}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
                <p className="text-petit text-encre-2">
                  Premier arrivé, premier servi.{ok.annuel ? " À l'année, tu passes devant les mensuels." : " Les membres à l'année passent devant."}
                </p>
              </fieldset>

              <button type="button" onClick={valider} aria-disabled={!pret || occupe || undefined} className="bouton-principal h-[52px] w-full text-lecture font-bold aria-disabled:opacity-40">
                {ok.tenue ? "Enregistrer" : "Valider ma tenue"}
              </button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Sur la page Bola Plus : un membre sans numéro voit sa tenue s'ouvrir seule (au retour du paiement,
 * ou à sa première visite de membre), une fois par visite.
 */
let proposee = false;
export function TenueAuRetour({ membre }: { membre: boolean }) {
  const [depart, setDepart] = useState<EtatTenue | null>(null);
  useEffect(() => {
    if (!membre || proposee) return;
    let fini = false;
    lireTenue().then((e) => {
      if (fini || e === "erreur" || e === "absente" || e.tenue?.numero != null || proposee) return;
      proposee = true;
      setDepart(e);
    });
    return () => {
      fini = true;
    };
  }, [membre]);
  return <MaTenue ouverte={!!depart} depart={depart} onFermer={() => setDepart(null)} />;
}
