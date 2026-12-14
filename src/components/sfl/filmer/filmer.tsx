"use client";

// La caméra de Filmer (app/filmer, lib/sfl/filtres-video.ts) : la caméra du téléphone, plein écran,
// avec un filtre derrière le joueur (sa carte, son nom en géant, ou les
// chiffres de son match). On choisit le filtre en bas, on touche le rond pour
// filmer (15 s au plus), puis on partage la vidéo (Snap, Instagram, TikTok…)
// par la feuille de partage du téléphone, ou on la refait.
//
// Prototype du 14/12/2026 (vocal de Sabri) : pas encore d'entrée dans l'app,
// on y va par l'adresse /filmer.
//
// Le détourage tourne sur une petite image (180 × 320) à chaque image de la
// caméra ; le masque est agrandi au dessin. Le filtre se rejoue au début de
// chaque prise, pour que la vidéo commence sur son arrivée.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Minus, Pencil, Plus, RefreshCw, RotateCcw, Share, X } from "lucide-react";
import { toast } from "sonner";
import { Card3D, type CapturedLayers } from "@/components/sfl/card-3d";
import { PlayerCard } from "@/components/sfl/player-card";
import { useMyPlayer } from "@/components/sfl/player-provider";
import { useSeason } from "@/components/sfl/season-provider";
import { ovr } from "@/lib/sfl/engine";
import {
  chargerDetoureur,
  dernierMatch,
  dessinerFiltre,
  dessinerSignature,
  FILM,
  FILTRES,
  formatFilm,
  masqueEnAlpha,
  type CalquesFiltre,
  type ChiffresMatch,
  type Detoureur,
  type Filtre,
  type PolicesFiltre,
} from "@/lib/sfl/filtres-video";

const PETIT = { l: 180, h: 320 };

function charger(src: string): Promise<HTMLImageElement | null> {
  return new Promise((fin) => {
    const img = new Image();
    img.onload = () => fin(img);
    img.onerror = () => fin(null);
    img.src = src;
  });
}

function polices(): PolicesFiltre {
  const style = getComputedStyle(document.documentElement);
  const fam = (v: string, repli: string) => `${style.getPropertyValue(v).trim() || repli}, ${repli}, sans-serif`;
  return { texte: fam("--font-inter", "Inter"), chiffres: fam("--font-anton", "Anton") };
}

function Recevoir({ calques, onPrets }: { calques: CapturedLayers; onPrets: (c: CapturedLayers) => void }) {
  useEffect(() => onPrets(calques), [calques, onPrets]);
  return null;
}

type Prise = { quoi: "visee" } | { quoi: "film"; debut: number } | { quoi: "pret"; fichier: File; url: string };

export function Filmer() {
  const router = useRouter();
  const { player, me } = useMyPlayer();
  const { journees } = useSeason();

  const video = useRef<HTMLVideoElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const [face, setFace] = useState<"user" | "environment">("user");
  const [filtre, setFiltre] = useState<Filtre>("carte");
  const [prise, setPrise] = useState<Prise>({ quoi: "visee" });
  const [avance, setAvance] = useState(0);
  const [camera, setCamera] = useState<"attente" | "ok" | "refus">("attente");
  const [detourage, setDetourage] = useState<"attente" | "ok" | "sans">("attente");
  const [editer, setEditer] = useState(false);
  const [calquesCarte, setCalquesCarte] = useState<CapturedLayers | null>(null);

  const auto = useMemo(() => (me ? dernierMatch(journees, me) : null), [journees, me]);
  const [chiffres, setChiffres] = useState<ChiffresMatch | null>(null);
  const vrais = chiffres ?? auto ?? { buts: 0, passes: 0, pour: null, contre: null, journee: null };

  // Tout ce que la boucle de dessin lit, sans la relancer.
  const etat = useRef({
    filtre,
    depuis: 0,
    face,
    chiffres: vrais,
    qui: { nom: me ?? "", poste: player?.poste ?? "—", note: player ? ovr(player.stats) : null },
    calques: { carte: null, ratio: 1.4, logo: null } as CalquesFiltre,
    polices: null as PolicesFiltre | null,
    detoureur: null as Detoureur | null,
    gyro: { x: 0, y: 0, cx: 0, cy: 0, base: null as null | { b: number; g: number } },
  });
  useEffect(() => {
    const e = etat.current;
    if (e.filtre !== filtre) e.depuis = performance.now();
    e.filtre = filtre;
    e.face = face;
    e.chiffres = vrais;
    e.qui = { nom: me ?? "", poste: player?.poste ?? "—", note: player ? ovr(player.stats) : null };
  });

  // La caméra (et le micro pour le son de la vidéo).
  const flux = useRef<MediaStream | null>(null);
  useEffect(() => {
    let fini = false;
    const contraintes = { facingMode: face, width: { ideal: 1280 }, height: { ideal: 720 } };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setCamera("refus");
      let f: MediaStream | null = null;
      try {
        f = await navigator.mediaDevices.getUserMedia({ video: contraintes, audio: true });
      } catch {
        f = await navigator.mediaDevices.getUserMedia({ video: contraintes, audio: false }).catch(() => null);
      }
      if (fini) return f?.getTracks().forEach((t) => t.stop());
      if (!f) return setCamera("refus");
      flux.current = f;
      const v = video.current;
      if (v) {
        v.srcObject = f;
        await v.play().catch(() => {});
      }
      setCamera("ok");
    })();
    return () => {
      fini = true;
      flux.current?.getTracks().forEach((t) => t.stop());
      flux.current = null;
    };
  }, [face]);

  // Le détourage, chargé une fois.
  useEffect(() => {
    let fini = false;
    const e = etat.current;
    chargerDetoureur().then((d) => {
      if (fini) return d?.fermer();
      e.detoureur = d;
      setDetourage(d ? "ok" : "sans");
    });
    return () => {
      fini = true;
      e.detoureur?.fermer();
      e.detoureur = null;
    };
  }, []);

  // Le logo, les polices.
  useEffect(() => {
    charger("/bola/logo-blanc.svg").then((logo) => (etat.current.calques = { ...etat.current.calques, logo }));
    const p = polices();
    etat.current.polices = p;
    Promise.all([document.fonts.load(`800 30px ${p.texte}`), document.fonts.load(`400 200px ${p.chiffres}`)]).catch(() => {});
  }, []);

  // La carte : ses trois calques posés l'un sur l'autre, une fois.
  useEffect(() => {
    if (!calquesCarte) return;
    let fini = false;
    Promise.all([charger(calquesCarte.background), charger(calquesCarte.playerLayer), charger(calquesCarte.stats)]).then((imgs) => {
      if (fini || imgs.some((i) => !i)) return;
      const c = document.createElement("canvas");
      c.width = imgs[0]!.naturalWidth;
      c.height = imgs[0]!.naturalHeight;
      const x = c.getContext("2d")!;
      for (const i of imgs) x.drawImage(i!, 0, 0, c.width, c.height);
      etat.current.calques = { ...etat.current.calques, carte: c, ratio: calquesCarte.height / calquesCarte.width };
    });
    return () => {
      fini = true;
    };
  }, [calquesCarte]);

  // Le gyroscope : le filtre reste accroché dans la pièce quand le téléphone bouge.
  const demanderGyro = useRef(false);
  const ecouterGyro = useCallback(() => {
    if (demanderGyro.current) return;
    demanderGyro.current = true;
    const ecouter = () =>
      window.addEventListener("deviceorientation", (ev) => {
        if (ev.beta == null || ev.gamma == null) return;
        const g = etat.current.gyro;
        if (!g.base) g.base = { b: ev.beta, g: ev.gamma };
        const borne = (v: number, m: number) => Math.max(-m, Math.min(m, v));
        g.cx = borne(-(ev.gamma - g.base.g) * 9, 160);
        g.cy = borne(-(ev.beta - g.base.b) * 6, 140);
      });
    const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    if (D?.requestPermission) D.requestPermission().then((r) => r === "granted" && ecouter()).catch(() => {});
    else ecouter();
  }, []);

  // La boucle de dessin.
  useEffect(() => {
    const canvas = toile.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const W = FILM.largeur;
    const H = FILM.hauteur;
    const nouvelle = (l: number, h: number) => {
      const c = document.createElement("canvas");
      c.width = l;
      c.height = h;
      return c;
    };
    const cadre = nouvelle(W, H);
    const cx = cadre.getContext("2d")!;
    const petit = nouvelle(PETIT.l, PETIT.h);
    const px = petit.getContext("2d", { willReadFrequently: true })!;
    const masque = nouvelle(PETIT.l, PETIT.h);
    const mx = masque.getContext("2d")!;
    const alpha = mx.createImageData(PETIT.l, PETIT.h);
    alpha.data.fill(255);
    const joueur = nouvelle(W, H);
    const jx = joueur.getContext("2d")!;
    let aDuMasque = false;
    let image = 0;

    const tour = () => {
      image = requestAnimationFrame(tour);
      const e = etat.current;
      const v = video.current;
      if (!e.polices) return;
      // La caméra, recadrée en 9:16, en miroir de face.
      if (v && v.readyState >= 2 && v.videoWidth) {
        const r = Math.max(W / v.videoWidth, H / v.videoHeight);
        const l = v.videoWidth * r;
        const h = v.videoHeight * r;
        cx.save();
        if (e.face === "user") {
          cx.translate(W, 0);
          cx.scale(-1, 1);
        }
        cx.drawImage(v, (W - l) / 2, (H - h) / 2, l, h);
        cx.restore();
        if (e.detoureur) {
          px.drawImage(cadre, 0, 0, PETIT.l, PETIT.h);
          e.detoureur.detourer(petit, performance.now(), (m) => {
            masqueEnAlpha(m, alpha);
            mx.putImageData(alpha, 0, 0);
            aDuMasque = true;
          });
        }
      } else {
        cx.fillStyle = "#111";
        cx.fillRect(0, 0, W, H);
      }
      // Le gyroscope, lissé : jamais de tremblement.
      const g = e.gyro;
      g.x += (g.cx - g.x) * 0.08;
      g.y += (g.cy - g.y) * 0.08;

      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(cadre, 0, 0);
      const t = (performance.now() - e.depuis) / 1000;
      dessinerFiltre(ctx, e.filtre, t, e.qui, e.chiffres, e.calques, e.polices, g.x, g.y);
      if (aDuMasque) {
        jx.globalCompositeOperation = "source-over";
        jx.clearRect(0, 0, W, H);
        jx.drawImage(cadre, 0, 0);
        jx.globalCompositeOperation = "destination-in";
        jx.imageSmoothingEnabled = true;
        jx.imageSmoothingQuality = "high";
        jx.drawImage(masque, 0, 0, W, H);
        ctx.drawImage(joueur, 0, 0);
      }
      dessinerSignature(ctx, e.calques, e.polices);
    };
    tour();
    return () => cancelAnimationFrame(image);
  }, []);

  // L'enregistrement.
  const enreg = useRef<{ r: MediaRecorder; morceaux: Blob[]; minuteur: number } | null>(null);
  const arreter = useCallback(() => {
    const en = enreg.current;
    if (!en) return;
    clearInterval(en.minuteur);
    if (en.r.state !== "inactive") en.r.stop();
  }, []);

  function filmer() {
    ecouterGyro();
    if (prise.quoi === "film") return arreter();
    const canvas = toile.current;
    const format = formatFilm();
    if (!canvas || !format) {
      toast.error("Ce navigateur ne sait pas enregistrer de vidéo.");
      return;
    }
    const sortie = canvas.captureStream(FILM.ips);
    flux.current?.getAudioTracks().forEach((t) => sortie.addTrack(t));
    let r: MediaRecorder;
    try {
      r = new MediaRecorder(sortie, { mimeType: format.mime, videoBitsPerSecond: 6_000_000 });
    } catch {
      toast.error("L'enregistrement n'a pas pu démarrer.");
      return;
    }
    const morceaux: Blob[] = [];
    r.ondataavailable = (ev) => ev.data.size && morceaux.push(ev.data);
    r.onstop = () => {
      sortie.getVideoTracks().forEach((t) => t.stop());
      enreg.current = null;
      setAvance(0);
      const blob = new Blob(morceaux, { type: format.mime.split(";")[0] });
      if (!blob.size) return setPrise({ quoi: "visee" });
      const nom = `bola-${filtre}-${(me ?? "moi").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${format.ext}`;
      setPrise({ quoi: "pret", fichier: new File([blob], nom, { type: blob.type }), url: URL.createObjectURL(blob) });
    };
    // Le filtre se rejoue : la vidéo commence sur son arrivée.
    etat.current.depuis = performance.now();
    const debut = performance.now();
    r.start(250);
    const minuteur = window.setInterval(() => {
      const a = (performance.now() - debut) / 1000 / FILM.dureeMax;
      setAvance(Math.min(1, a));
      if (a >= 1) arreter();
    }, 100);
    enreg.current = { r, morceaux, minuteur };
    setPrise({ quoi: "film", debut });
  }

  useEffect(() => () => arreter(), [arreter]);
  const urlPrete = prise.quoi === "pret" ? prise.url : null;
  useEffect(() => () => void (urlPrete && URL.revokeObjectURL(urlPrete)), [urlPrete]);

  async function partager() {
    if (prise.quoi !== "pret") return;
    const d = { files: [prise.fichier] };
    if (typeof navigator.canShare === "function" && navigator.canShare(d)) {
      try {
        await navigator.share(d);
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") toast.error("Le partage n'a pas pu s'ouvrir.");
      }
      return;
    }
    const a = document.createElement("a");
    a.href = prise.url;
    a.download = prise.fichier.name;
    a.click();
  }

  const changer = (cle: "buts" | "passes" | "pour" | "contre", pas: number) =>
    setChiffres({ ...vrais, [cle]: Math.max(0, Math.min(99, (vrais[cle] ?? 0) + pas)) });

  const enFilm = prise.quoi === "film";

  // Hors de l'arbre de la page, comme la story : rien de l'app (barre, fenêtres
  // d'accueil) ne passe par-dessus la caméra.
  return createPortal(
    <div className="dark fixed inset-0 z-[1500] flex flex-col bg-black text-white" onPointerDown={ecouterGyro}>
      <video ref={video} muted playsInline className="hidden" />

      <div className="relative min-h-0 flex-1">
        <canvas ref={toile} width={FILM.largeur} height={FILM.hauteur} className="absolute inset-0 size-full object-cover" />
        {prise.quoi === "pret" && (
          <video src={prise.url} autoPlay loop playsInline className="absolute inset-0 size-full bg-black object-cover" />
        )}

        {(camera === "attente" || (detourage === "attente" && camera === "ok")) && prise.quoi === "visee" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="size-6 animate-spin rounded-full border-2 border-white/20 border-t-white" />
          </div>
        )}
        {camera === "refus" && (
          <div className="absolute inset-0 grid place-items-center px-10 text-center text-[15px] font-semibold text-white/80">
            La caméra n’est pas accessible.
          </div>
        )}

        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={() => (prise.quoi === "pret" ? setPrise({ quoi: "visee" }) : router.back())}
            aria-label="Fermer"
            className="bouton-givre grid size-10 place-items-center"
          >
            <X className="size-4" strokeWidth={2.4} />
          </button>
          {prise.quoi === "visee" && (
            <button
              type="button"
              onClick={() => setFace((f) => (f === "user" ? "environment" : "user"))}
              aria-label="Retourner la caméra"
              className="bouton-givre grid size-10 place-items-center"
            >
              <RefreshCw className="size-4" strokeWidth={2.4} />
            </button>
          )}
        </div>

        {editer && filtre === "match" && prise.quoi === "visee" && (
          <div className="absolute inset-x-4 bottom-4 rounded-[22px] bg-black/70 p-4 backdrop-blur-xl">
            {(
              [
                ["Buts", "buts"],
                ["Passes", "passes"],
                ["Ton équipe", "pour"],
                ["En face", "contre"],
              ] as const
            ).map(([nom, cle]) => (
              <div key={cle} className="flex h-11 items-center justify-between">
                <span className="text-[15px] font-semibold">{nom}</span>
                <div className="flex items-center gap-3">
                  <button type="button" aria-label={`${nom} moins un`} onClick={() => changer(cle, -1)} className="grid size-9 place-items-center rounded-full bg-white/12">
                    <Minus className="size-4" />
                  </button>
                  <span className="w-7 text-center text-[17px] font-bold tabular-nums">{vrais[cle] ?? 0}</span>
                  <button type="button" aria-label={`${nom} plus un`} onClick={() => changer(cle, 1)} className="grid size-9 place-items-center rounded-full bg-white/12">
                    <Plus className="size-4" />
                  </button>
                </div>
              </div>
            ))}
            <button type="button" onClick={() => setEditer(false)} className="mt-2 h-11 w-full rounded-full bg-white text-[15px] font-semibold text-black">
              OK
            </button>
          </div>
        )}
      </div>

      <div className="shrink-0 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
        {prise.quoi === "pret" ? (
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPrise({ quoi: "visee" })}
              className="bouton-givre flex h-12 flex-1 items-center justify-center gap-2 text-[15px] font-semibold"
            >
              <RotateCcw className="size-[18px]" />
              Refaire
            </button>
            <button
              type="button"
              onClick={partager}
              className="bouton-principal bouton--mauve flex h-12 flex-[2] items-center justify-center gap-2 text-[15px] font-semibold"
            >
              <Share className="size-[18px]" />
              Partager
            </button>
          </div>
        ) : (
          <>
            <div className={`mb-4 flex items-center justify-center gap-2 transition-opacity ${enFilm ? "opacity-0" : ""}`}>
              {FILTRES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  disabled={enFilm}
                  onClick={() => (f.id === filtre && f.id === "match" ? setEditer((x) => !x) : (setFiltre(f.id), setEditer(false)))}
                  className={`flex h-9 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition-colors ${
                    f.id === filtre ? "bg-white text-black" : "bg-white/12 text-white/80"
                  }`}
                >
                  {f.nom}
                  {f.id === "match" && filtre === "match" && <Pencil className="size-3.5" strokeWidth={2.4} />}
                </button>
              ))}
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={filmer}
                disabled={camera !== "ok"}
                aria-label={enFilm ? "Arrêter" : "Filmer"}
                className="relative grid size-[76px] place-items-center disabled:opacity-40"
              >
                <svg viewBox="0 0 76 76" className="absolute inset-0 size-full -rotate-90">
                  <circle cx="38" cy="38" r="35" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="4" />
                  {enFilm && (
                    <circle
                      cx="38"
                      cy="38"
                      r="35"
                      fill="none"
                      stroke="#ff3b30"
                      strokeWidth="4"
                      strokeDasharray={2 * Math.PI * 35}
                      strokeDashoffset={2 * Math.PI * 35 * (1 - avance)}
                    />
                  )}
                </svg>
                <span className={`block bg-[#ff3b30] transition-all duration-200 ${enFilm ? "size-7 rounded-[8px]" : "size-[60px] rounded-full"}`} />
              </button>
            </div>
          </>
        )}
      </div>

      {/* La carte à photographier : la 3D n'est jamais montrée, seuls ses calques servent. */}
      {player && me && (
        <div aria-hidden className="pointer-events-none absolute top-0 left-0 size-px overflow-hidden opacity-0">
          <div className="relative size-[300px]">
            <Card3D
              cacheKey={`filmer-${player.name}`}
              render={(s) => <PlayerCard player={player} size={s} />}
              definition={4}
              scene={(c) => <Recevoir calques={c} onPrets={setCalquesCarte} />}
            />
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
