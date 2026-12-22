"use client";

// Le vrai terrain (22/12/2026, Ilyes et Sabri : « comme Pokémon Go […] elle ouvre sa caméra […] elle peut trouver des
// artefacts sur le terrain […] il faut un déplacement physique sur le vrai terrain qu'il y a sur l'appli »). Trouver le
// terrain le plus proche, y aller pour de vrai, ouvrir la caméra, prendre les artefacts : ils font monter les stats de ta
// carte dans le jeu. Les règles sont dans lib/jeu/aventure/artefacts.js, la caméra dans chasse.js.
//
// La position n'est demandée qu'au toucher, ne sert qu'ici et ne quitte pas l'appareil : la page lit les fichiers publics
// des terrains (/terrains/c), une case d'un degré à la fois.

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { CLASSE_SCORE } from "@/lib/jeu/police.js";
import { PORTEE, PRISE, TERRAINS_LIGUE, artefactsDe, casesAutour, jourDe, proches } from "@/lib/jeu/aventure/artefacts.js";
import { ramasser } from "@/lib/jeu/aventure/progression.js";
import type { Progression } from "./histoire";

type Terrain = { id: string; nom: string; commune: string; lat: number; lng: number; d: number; triple?: string };
type Moi = { lat: number; lon: number; precision: number | null };
type Artefact = { id: string; nom: string; stat: string; mot: string; pieces: number };
type EtatChasse = { vise: { id: string; nom: string; d: number; ecart: number; prenable: boolean } | null; reste: number; precision: number | null };
type Chasse = { prendre: () => Artefact | null; avancer: (m?: number) => void; fermer: () => void };

const metres = (d: number) => (d < 950 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace(".", ",")} km`);
// l'essai, loin de tout terrain : rien n'y est gagné
const ESSAI = { id: "essai", nom: "Essai", commune: "", lat: 50.6895, lng: 3.18, d: 0 };

export function VraiTerrain({ prog, onGain, onFermer }: { prog: Progression; onGain: (p: Progression) => void; onFermer: () => void }) {
  const boite = useRef<HTMLDivElement>(null);
  const chasse = useRef<Chasse | null>(null);
  const progRef = useRef(prog);
  useEffect(() => { progRef.current = prog; }, [prog]);
  const [moi, setMoi] = useState<Moi | null>(null);
  const [liste, setListe] = useState<Terrain[] | null>(null);
  const [souci, setSouci] = useState<string | null>(null);
  const [cherche, setCherche] = useState(false);
  const [ouverte, setOuverte] = useState<{ terrain: Terrain; essai: boolean } | null>(null);
  const [etat, setEtat] = useState<EtatChasse | null>(null);
  const [pris, setPris] = useState<{ a: Artefact; n: number; essai: boolean } | null>(null);
  const [jour] = useState(() => jourDe());
  const restants = (t: Terrain) => (artefactsDe(t, jour) as Artefact[]).filter((a) => prog.artefacts[`${t.id}:${a.id}`] !== jour);

  const localiser = () => {
    if (!navigator.geolocation) { setSouci("Pas de GPS sur cet appareil."); return; }
    setCherche(true); setSouci(null);
    navigator.geolocation.getCurrentPosition(async (p) => {
      const m = { lat: p.coords.latitude, lon: p.coords.longitude, precision: p.coords.accuracy };
      setMoi(m);
      const cases = await Promise.all((casesAutour(m.lat, m.lon) as string[]).map((c) => fetch(`/terrains/c/${c}.json`).then((r) => (r.ok ? r.json() : [])).catch(() => [])));
      setListe(proches([...TERRAINS_LIGUE, ...cases.flat()], m, 5) as Terrain[]); setCherche(false);
    }, () => { setCherche(false); setSouci("Autorise la position pour voir les terrains autour de toi."); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 });
  };

  // (la permission du gyroscope se demande dans le toucher même : le module est déjà chargé à ce moment-là)
  const moteur = useRef<typeof import("@/lib/jeu/aventure/chasse.js") | null>(null);
  useEffect(() => { void import("@/lib/jeu/aventure/chasse.js").then((M) => { moteur.current = M; }); }, []);
  const lancer = async (terrain: Terrain, essai: boolean) => {
    const M = moteur.current; if (!M || !boite.current) return;
    const gyro = M.demanderGyro(); setOuverte({ terrain, essai }); setSouci(null); setEtat(null);
    const l = essai ? artefactsDe(terrain, jour) : restants(terrain);
    try {
      const options = {
        terrain, liste: l, moi: essai ? { lat: ESSAI.lat, lon: ESSAI.lng } : { lat: moi!.lat, lon: moi!.lon }, gyro, essai,
        surEtat: (e: EtatChasse) => setEtat(e),
        surPris: (a: Artefact) => {
          setPris((q) => ({ a, n: (q?.n ?? 0) + 1, essai }));
          if (!essai) { const p = ramasser(progRef.current, terrain.id, a, jour) as Progression | null; if (p) { progRef.current = p; onGain(p); } }
          navigator.vibrate?.(60);
        },
      };
      chasse.current = (await M.ouvrirChasse(boite.current, options as unknown as Parameters<typeof M.ouvrirChasse>[1])) as unknown as Chasse;
      if (new URLSearchParams(window.location.search).has("banc")) (window as unknown as { __bolaChasse: Chasse }).__bolaChasse = chasse.current;
    } catch { setOuverte(null); setSouci("Autorise la caméra pour chercher les artefacts."); }
  };
  const fermerChasse = () => { chasse.current?.fermer(); chasse.current = null; setOuverte(null); setEtat(null); setPris(null); };
  useEffect(() => () => { chasse.current?.fermer(); }, []);
  useEffect(() => { if (!pris) return; const id = window.setTimeout(() => setPris(null), 2200); return () => clearTimeout(id); }, [pris]);

  const pres = liste?.[0] ?? null, surPlace = !!pres && pres.d <= PORTEE;
  return (
    <div className="pointer-events-auto absolute inset-0 z-20 bg-[#f6f5f1] text-[#111113]" onPointerDown={(e) => e.stopPropagation()}>
      <div ref={boite} className={cn("absolute inset-0 overflow-hidden bg-[#20272b]", !ouverte && "hidden")} />
      {!ouverte && (
        <div className="absolute inset-0 flex overflow-y-auto" style={{ padding: "calc(env(safe-area-inset-top) + 16px) max(20px, env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 16px) max(20px, env(safe-area-inset-left))" }}>
          {/* debout : le titre, les terrains, le bouton ; en largeur, les terrains passent à droite */}
          <div className={cn("m-auto grid w-full max-w-[420px] gap-y-4", liste && "landscape:max-w-[860px] landscape:grid-cols-2 landscape:gap-x-10")}>
            <div className="landscape:self-end">
              <div className={cn("text-[34px] leading-[0.95]", CLASSE_SCORE)}>Va sur le terrain</div>
              <p className="mt-2 text-[15px] leading-snug text-black/70">Trois artefacts t&apos;y attendent chaque jour. Ils montent les stats de ta carte.</p>
            </div>
            {liste && (
              <div className="flex flex-col gap-1.5 landscape:col-start-2 landscape:row-span-2 landscape:row-start-1 landscape:self-center">
                {liste.slice(0, 4).map((t, k) => (
                  <a key={t.id} href={`https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}&travelmode=walking`} target="_blank" rel="noreferrer" className={cn("flex items-center gap-3 rounded-2xl px-4 py-3", k === 0 ? "bg-black text-white" : "bg-white")}>
                    <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-bold leading-tight">{t.nom}</span><span className="block truncate text-[12px] leading-tight opacity-60">{t.commune}</span></span>
                    {t.triple === jour && <span className="rounded-full bg-[#e0ae3f] px-2 py-0.5 text-[12px] font-bold text-black">×3</span>}
                    <span className="flex gap-1">{[0, 1, 2].map((q) => <span key={q} className={cn("h-2 w-2 rounded-full", q < restants(t).length ? "bg-[#e0ae3f]" : "bg-current opacity-20")} />)}</span>
                    <span className="w-16 text-right text-[14px] font-bold tabular-nums">{metres(t.d)}</span>
                  </a>
                ))}
              </div>
            )}
            <div className="landscape:self-start">
              {souci && <p className="mb-3 text-[14px] font-semibold text-[#b43a20]">{souci}</p>}
              {surPlace && restants(pres).length > 0 ? (
                <button onClick={() => lancer(pres, false)} className="w-full rounded-full bg-[#1f8f54] py-3.5 text-[16px] font-bold text-white">Ouvrir la caméra</button>
              ) : (
                <button onClick={localiser} disabled={cherche} className="w-full rounded-full bg-black py-3.5 text-[16px] font-bold text-white disabled:opacity-50">{cherche ? "Je cherche…" : liste ? "J’y suis" : "Les terrains autour de moi"}</button>
              )}
              <div className="mt-1 flex justify-between"><button onClick={() => lancer(ESSAI, true)} className="h-10 text-[13.5px] font-semibold text-black/60">Essayer ici, sans rien gagner</button><button onClick={onFermer} className="h-10 text-[13.5px] font-semibold text-black/60">Retour</button></div>
            </div>
          </div>
        </div>
      )}
      {ouverte && (
        <div className="pointer-events-none absolute inset-0 text-white [text-shadow:0_1px_8px_rgba(0,0,0,.6)]">
          <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] flex items-start justify-between px-4">
            <button aria-label="Fermer la caméra" onClick={fermerChasse} className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-black/50"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button>
            <div className="text-right"><div className="text-[13px] font-semibold">{ouverte.essai ? "Essai" : ouverte.terrain.nom}</div>{etat && <div className="mt-1 flex justify-end gap-1.5">{[0, 1, 2].map((q) => <span key={q} className={cn("h-2.5 w-2.5 rounded-full", q < 3 - etat.reste ? "bg-[#ffce6a]" : "bg-white/35")} />)}</div>}</div>
          </div>
          {etat?.vise && (
            <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+22px)] flex flex-col items-center gap-3">
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 24 24" className="h-7 w-7" style={{ transform: `rotate(${(etat.vise.ecart * 180) / Math.PI}deg)` }} aria-hidden><path d="M12 3l6 16-6-4-6 4z" fill="#fff" /></svg>
                <span className={cn("text-[28px] leading-none tabular-nums", CLASSE_SCORE)}>{etat.vise.d} m</span>
              </div>
              {etat.vise.prenable ? <button onClick={() => chasse.current?.prendre()} className="pointer-events-auto h-14 rounded-full bg-[#ffce6a] px-10 text-[17px] font-bold text-black [text-shadow:none]">Prendre</button>
                : ouverte.essai && etat.vise.d > PRISE ? <button onClick={() => chasse.current?.avancer(5)} className="pointer-events-auto h-14 rounded-full bg-white px-10 text-[17px] font-bold text-black [text-shadow:none]">Avancer</button> : <span className="h-14 text-[14px] font-semibold">{etat.vise.nom}</span>}
            </div>
          )}
          {etat?.reste === 0 && !pris && <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+26px)] flex justify-center"><button onClick={fermerChasse} className="pointer-events-auto h-14 rounded-full bg-white px-10 text-[17px] font-bold text-black [text-shadow:none]">Terminé pour aujourd&apos;hui</button></div>}
          {pris && <div key={pris.n} className="his-saute absolute inset-x-0 top-[30%] text-center"><div className={cn("text-[64px] leading-none", CLASSE_SCORE)}>{pris.a.mot}</div><div className="mt-1 text-[16px] font-bold">{pris.a.nom}</div></div>}
        </div>
      )}
    </div>
  );
}
