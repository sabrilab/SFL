"use client";

// « Mon adhésion » : se désabonner de l'adhésion SFL (Bola, 08/12 : « permets à l'utilisateur qui
// s'est abonné, donc membre SFL, de pouvoir se désabonner, parce que vraiment, c'est une
// souscription sans engagement » ; « il n'a pas d'outil pour se désabonner, donc faut que ce soit
// très clair pour lui »). À côté de « Membre SFL » (bola-plus-paiement.tsx), le bouton
// « Se désabonner » ouvre cette feuille : la formule, jusqu'à quand, et un seul bouton rouge.
// L'abonnement s'arrête à la fin de la période payée (/api/bola-plus/resiliation) : il reste membre
// jusque-là, plus rien n'est prélevé, et « Rester membre » annule le désabonnement.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/lib/supabase";
import { NOM_FORMULE, type Formule } from "@/lib/sfl/bola-plus";
import { MaTenue, lireTenue } from "@/components/sfl/ma-tenue";
import type { EtatTenue } from "@/lib/sfl/tenue";

type Etat = { formule: string | null; fin: number | null; resilie: boolean };

async function jeton(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}

/** « 8 janvier 2027 », à l'heure de Paris. */
const date = (s: number) => new Date(s * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

export function MonAdhesion({ ouverte, onFermer }: { ouverte: boolean; onFermer: () => void }) {
  const [etat, setEtat] = useState<Etat | null | "erreur">(null);
  const [occupe, setOccupe] = useState(false);
  const [tenue, setTenue] = useState<EtatTenue | null | "absente">(null);
  const [tenueOuverte, setTenueOuverte] = useState(false);

  useEffect(() => {
    if (!ouverte) return;
    let fini = false;
    (async () => {
      try {
        const j = await jeton();
        const r = await fetch("/api/bola-plus/statut", { headers: j ? { Authorization: `Bearer ${j}` } : {}, signal: AbortSignal.timeout(8000) });
        const json = (await r.json()) as { abonne?: boolean; formule?: string | null; fin?: number | null; resilie?: boolean };
        if (!fini) setEtat(r.ok && json.abonne ? { formule: json.formule ?? null, fin: json.fin ?? null, resilie: !!json.resilie } : "erreur");
      } catch {
        if (!fini) setEtat("erreur");
      }
    })();
    return () => {
      fini = true;
    };
  }, [ouverte]);

  // La tenue de match (ma-tenue.tsx) : relue à chaque ouverture, et quand sa feuille se referme.
  useEffect(() => {
    if (!ouverte || tenueOuverte) return;
    let fini = false;
    lireTenue().then((e) => !fini && setTenue(e === "erreur" ? null : e));
    return () => {
      fini = true;
    };
  }, [ouverte, tenueOuverte]);
  // Table pas encore en base : la ligne « Tenue de match » n'apparaît pas.
  const t = tenue && tenue !== "absente" ? tenue.tenue : null;

  async function changer(resilier: boolean) {
    if (occupe) return;
    setOccupe(true);
    try {
      const j = await jeton();
      if (!j) throw new Error("Reconnecte-toi, puis réessaie.");
      const r = await fetch("/api/bola-plus/resiliation", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${j}` },
        body: JSON.stringify({ resilier }),
      });
      const json = (await r.json().catch(() => ({}))) as { formule?: string | null; fin?: number | null; resilie?: boolean; error?: string };
      if (!r.ok) throw new Error(json.error ?? "Ça n'a pas marché, réessaie dans un instant.");
      setEtat({ formule: json.formule ?? null, fin: json.fin ?? null, resilie: !!json.resilie });
      toast.success(json.resilie ? "Tu es désabonné." : "Tu restes membre.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Ça n'a pas marché, réessaie dans un instant.");
    } finally {
      setOccupe(false);
    }
  }

  const ok = etat && etat !== "erreur" ? etat : null;
  const formule = ok?.formule && ok.formule in NOM_FORMULE ? NOM_FORMULE[ok.formule as Formule] : null;
  const fin = ok?.fin ? date(ok.fin) : null;

  return (
    <Sheet open={ouverte} onOpenChange={(o) => !o && onFermer()}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-[28px] pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)]">
        <div className="mx-auto flex w-full max-w-[430px] flex-col gap-5 px-5 pt-4">
          <SheetTitle className="text-xl font-bold">Mon adhésion SFL</SheetTitle>
          {etat === null && <p className="text-corps text-encre-2">…</p>}
          {etat === "erreur" && <p className="text-corps text-encre-2">Ton adhésion n&apos;a pas pu être lue. Réessaie dans un instant.</p>}
          {ok && (
            <>
              <dl className="flex flex-col gap-3 text-lecture">
                {formule && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-encre-2">Formule</dt>
                    <dd className="font-semibold">{formule}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-encre-2">Engagement</dt>
                  <dd className="font-semibold">Aucun</dd>
                </div>
                {fin && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-encre-2">{ok.resilie ? "Membre jusqu'au" : "Renouvellement le"}</dt>
                    <dd className="font-semibold tabular-nums">{fin}</dd>
                  </div>
                )}
              </dl>
              {tenue !== "absente" && (
                <button type="button" onClick={() => setTenueOuverte(true)} className="glass-soft flex items-center justify-between gap-3 rounded-[18px] px-4 py-3 text-left">
                <span className="flex flex-col">
                  <span className="mono-label text-encre-2">Tenue de match</span>
                  <span className="text-lecture font-semibold">{t ? `${t.taille} · ${t.nom} · ${t.numero ?? "numéro à choisir"}` : "Taille, nom au dos, numéro"}</span>
                </span>
                <span className="text-corps font-semibold text-encre-2">{t ? "Modifier" : "Choisir"}</span>
                </button>
              )}
              {ok.resilie ? (
                <>
                  <p role="status" className="text-corps leading-snug">
                    Tu es désabonné. Plus rien ne sera prélevé{fin ? <>, et tu restes membre SFL jusqu&apos;au {fin}</> : null}.
                  </p>
                  <button type="button" onClick={() => changer(false)} aria-disabled={occupe || undefined} className="bouton-principal h-[52px] w-full text-lecture font-bold aria-disabled:opacity-40">
                    Rester membre
                  </button>
                </>
              ) : (
                <>
                  <p className="text-corps leading-snug text-encre-2">
                    Tu peux te désabonner quand tu veux. Plus rien ne sera prélevé{fin ? <>, et tu restes membre jusqu&apos;au {fin}</> : null}.
                  </p>
                  <button type="button" onClick={() => changer(true)} aria-disabled={occupe || undefined} className="bouton-discret bouton--rouge h-[52px] w-full text-lecture font-bold aria-disabled:opacity-40">
                    Me désabonner
                  </button>
                </>
              )}
            </>
          )}
        </div>
        <MaTenue ouverte={tenueOuverte} onFermer={() => setTenueOuverte(false)} />
      </SheetContent>
    </Sheet>
  );
}
