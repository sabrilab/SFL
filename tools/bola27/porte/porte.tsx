// La porte de Bola 27 (15/12/2026) : l'accès anticipé, réservé aux adhérents SFL et aux invités. Les règles (pass,
// codes, ce qui est gardé) sont dans ./pass.ts ; le réglage dans ../acces.json, lu à la construction.
//
// FERMÉE seulement si acces.json dit « ferme »: true (Bola, 15/12 : « Pour l'instant, laisse-le ouvert, mais
// prépare-le »). Ouverte, elle ne fait rien : le jeu s'affiche comme avant. ?porte dans l'adresse la ferme pour cette
// visite seulement, pour l'essayer sur un aperçu.
//
// Fermée, elle montre deux portes :
//   · « Je suis adhérent SFL » : ouvre getbola.app/bola27 (le guichet, côté app) dans une fenêtre ; le joueur y est
//     connecté, l'app vérifie son adhésion et renvoie ici, par postMessage, un pass signé, sa carte en PNG et sa photo.
//     Alors l'intro (./intro.tsx) : sa carte devient son avatar 3D (« Voici ton avatar en 3D. »), puis le jeu.
//     Fenêtre bloquée : le guichet s'ouvre dans l'onglet et revient avec le pass seul (#pass=…), sans l'intro ;
//   · « J'ai un code » : un code invité (B27-XXXX-XXXX), comparé par son empreinte à la liste d'acces.json.
// L'accès est gardé sur l'appareil (localStorage bola27.acces) et revérifié à chaque ouverture : un pass échu (30 jours)
// ou un code retiré de la liste referme la porte.

import { useEffect, useRef, useState, type ReactNode } from "react";
import CONFIG_BRUTE from "../acces.json";
import { CLE_ACCES, accesValide, codeConnu, empreinteCode, passDansAdresse, verifierPass, type AccesGarde, type ConfigAcces } from "./pass";
import Intro from "./intro";

const CONFIG = CONFIG_BRUTE as ConfigAcces;

function lireGarde(): AccesGarde | null {
  try {
    const v = localStorage.getItem(CLE_ACCES);
    return v ? (JSON.parse(v) as AccesGarde) : null;
  } catch {
    return null;
  }
}
function garder(g: AccesGarde) {
  try {
    localStorage.setItem(CLE_ACCES, JSON.stringify(g));
  } catch {}
}

type Etat =
  | { e: "ouvert" }
  | { e: "verif" }
  | { e: "porte"; erreur?: string; code?: boolean; attente?: boolean }
  | { e: "intro"; carte: string | null; photo: string | null; nom: string };

export default function Porte({ children }: { children: ReactNode }) {
  const fermee = CONFIG.ferme || (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("porte"));
  const [etat, setEtat] = useState<Etat>(fermee ? { e: "verif" } : { e: "ouvert" });
  const [saisie, setSaisie] = useState("");
  const guichet = useRef<URL | null>(null);

  // à l'ouverture : un pass revenu dans l'adresse, sinon l'accès gardé
  useEffect(() => {
    if (!fermee) return;
    let fini = false;
    (async () => {
      const p = passDansAdresse(window.location.hash);
      if (p) {
        history.replaceState(null, "", window.location.pathname + window.location.search);
        if (await verifierPass(p, CONFIG.cle)) {
          garder({ type: "pass", pass: p });
          if (!fini) setEtat({ e: "ouvert" });
          return;
        }
      }
      const ok = await accesValide(lireGarde(), CONFIG);
      if (!fini) setEtat(ok ? { e: "ouvert" } : { e: "porte" });
    })();
    return () => {
      fini = true;
    };
  }, [fermee]);

  // le pass, la carte et la photo, envoyés par le guichet (et par lui seul)
  useEffect(() => {
    if (!fermee) return;
    let origine: string;
    try {
      origine = new URL(CONFIG.guichet).origin;
    } catch {
      return;
    }
    const recu = async (ev: MessageEvent) => {
      if (ev.origin !== origine) return;
      const d = ev.data as { type?: string; pass?: string; carte?: string | null; photo?: string | null } | null;
      if (!d || d.type !== "bola27-pass" || typeof d.pass !== "string") return;
      const charge = await verifierPass(d.pass, CONFIG.cle);
      if (!charge) return setEtat({ e: "porte", erreur: "Pass refusé." });
      garder({ type: "pass", pass: d.pass });
      const image = (v: unknown) => (typeof v === "string" && v.startsWith("data:image/") ? v : null);
      setEtat({ e: "intro", carte: image(d.carte), photo: image(d.photo), nom: charge.n });
    };
    window.addEventListener("message", recu);
    return () => window.removeEventListener("message", recu);
  }, [fermee]);

  if (etat.e === "ouvert") return <>{children}</>;
  if (etat.e === "intro") return <Intro carte={etat.carte} photo={etat.photo} nom={etat.nom} onFini={() => setEtat({ e: "ouvert" })} />;
  if (etat.e === "verif") return <div className="fixed inset-0 bg-black" />;

  const adherent = () => {
    if (!CONFIG.cle) return setEtat({ e: "porte", erreur: "Accès adhérent pas encore branché." });
    const u = new URL(CONFIG.guichet);
    u.searchParams.set("retour", window.location.origin + window.location.pathname);
    guichet.current = u;
    const f = window.open(u.href, "bola27-guichet");
    if (!f) window.location.href = u.href;
    else setEtat({ e: "porte", attente: true });
  };
  const essayerCode = async () => {
    const empreinte = await empreinteCode(saisie);
    if (!codeConnu(empreinte, CONFIG.codes)) return setEtat({ e: "porte", code: true, erreur: "Code inconnu." });
    garder({ type: "code", empreinte });
    setEtat({ e: "ouvert" });
  };

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-[5vh] overflow-y-auto bg-black px-6 py-8 text-white">
      <div className="flex flex-col items-center gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/50">Accès anticipé</p>
        <h1 className="text-[44px] font-bold leading-none tracking-[-0.04em]">Bola 27</h1>
      </div>
      <div className="flex w-full max-w-[320px] flex-col items-center gap-3">
        {!etat.code ? (
          <>
            <button onClick={adherent} className="h-14 w-full rounded-full bg-white text-[17px] font-bold text-black">
              {etat.attente ? "Vérification…" : "Je suis adhérent SFL"}
            </button>
            <button onClick={() => setEtat({ e: "porte", code: true })} className="h-11 w-full rounded-full border border-white/60 text-[15px] font-semibold">
              J&apos;ai un code
            </button>
          </>
        ) : (
          <form
            className="flex w-full flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void essayerCode();
            }}
          >
            <input
              autoFocus
              value={saisie}
              onChange={(e) => setSaisie(e.target.value.toUpperCase())}
              placeholder="B27-XXXX-XXXX"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="h-14 w-full rounded-full border border-white/30 bg-transparent text-center text-[17px] font-semibold tracking-[0.12em] outline-none placeholder:text-white/25 focus:border-white"
            />
            <button type="submit" disabled={saisie.replace(/[^A-Z0-9]/gi, "").length < 6} className="h-14 w-full rounded-full bg-white text-[17px] font-bold text-black disabled:opacity-40">
              Entrer
            </button>
            <button type="button" onClick={() => setEtat({ e: "porte" })} className="text-[13px] font-semibold uppercase tracking-[0.18em] text-white/50">
              Retour
            </button>
          </form>
        )}
        {etat.erreur && <p className="text-center text-[14px] text-white/70">{etat.erreur}</p>}
      </div>
    </div>
  );
}
