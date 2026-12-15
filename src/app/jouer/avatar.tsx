"use client";

// Ton avatar de Bola 27 (15/12/2026, Sabri, vocal : « se prendre en photo et ça génère automatiquement le choix des
// différents composants pour faire le visage qui se rapproche le plus de la photo » ; « et de zéro, on peut créer de
// zéro notre avatar »).
//
// Deux entrées, un seul éditeur :
//   - Photo : la caméra de face avec un ovale où poser le visage (ou une photo de la galerie, calée au doigt dans le
//     même ovale) ; lib/jeu/avatar-photo.js lit la photo sur le téléphone et choisit les composants les plus proches ;
//   - De zéro : un visage neutre.
// Puis l'éditeur : chaque composant de SCHEMA_APPARENCE (lib/jeu/tete-pate.js), par onglet (visage, peau, cheveux,
// barbe, yeux, corps), l'aperçu 3D de la tête au-dessus (lib/jeu/avatar-apercu.js). Les onglets se construisent depuis
// le schéma : un composant ajouté au schéma apparaît seul (onglet « Plus » s'il n'est rangé nulle part).
//
// Aucune API, aucune génération, aucun téléchargement : la photo ne quitte pas le téléphone et n'est pas gardée.
// L'avatar validé est gardé sur l'appareil (localStorage bola27.avatar) ; la page du jeu le pose sur ton joueur.

import { useEffect, useRef, useState } from "react";

export const CLE_AVATAR = "bola27.avatar";
export type Apparence = Record<string, string | number>;
type Champ = { type: "index" | "choix" | "nombre"; de?: string[]; min?: number; max?: number };
type TetePate = {
  SCHEMA_APPARENCE: Record<string, Champ>;
  normaliserApparence: (a: Apparence) => Apparence;
  tirerApparence: () => Apparence;
};
type Analyse = { apparence: Apparence; mesures?: unknown };
type ModPhoto = {
  GUIDE: { cx: number; cy: number; rx: number; ry: number };
  cadrerAuto: (i: ImageData) => { x: number; y: number; taille: number };
  apparenceDepuisSource: (s: CanvasImageSource, c: { x: number; y: number; taille: number }) => Analyse;
};
type Apercu = { montrer: (a: Apparence) => void; detruire: () => void };

/** L'avatar gardé sur cet appareil (ou null). */
export function lireAvatar(): Apparence | null {
  try {
    const v = localStorage.getItem(CLE_AVATAR);
    return v ? (JSON.parse(v) as Apparence) : null;
  } catch {
    return null;
  }
}

// le même ovale que lib/jeu/avatar-photo.js (GUIDE), pour le dessiner avant que le module soit chargé
const GUIDE = { cx: 0.5, cy: 0.54, rx: 0.235, ry: 0.31 };

const ONGLETS: { id: string; nom: string; champs: string[] }[] = [
  { id: "visage", nom: "Visage", champs: ["forme", "joues", "machoire", "menton", "nez", "levres", "oreilles"] },
  { id: "peau", nom: "Peau", champs: ["peau"] },
  { id: "cheveux", nom: "Cheveux", champs: ["cheveux", "teinteCheveux"] },
  { id: "barbe", nom: "Barbe", champs: ["barbe"] },
  { id: "yeux", nom: "Yeux", champs: ["yeux", "sourcils"] },
  { id: "corps", nom: "Corps", champs: ["taille", "carrure"] },
];
const NOMS: Record<string, string> = {
  forme: "Forme", joues: "Joues", machoire: "Mâchoire", menton: "Menton", nez: "Nez", levres: "Lèvres", oreilles: "Oreilles",
  peau: "Teinte", cheveux: "Coupe", teinteCheveux: "Couleur", barbe: "Barbe", yeux: "Couleur", sourcils: "Sourcils",
  taille: "Taille", carrure: "Carrure",
};
const MOTS: Record<string, string> = {
  ovale: "Ovale", rond: "Rond", carre: "Carré", long: "Long", coeur: "Cœur", losange: "Losange",
  rase: "Rasé", court: "Court", degrade: "Dégradé", meche: "Mèche", boucle: "Bouclé", afro: "Afro", locks: "Locks",
  aucune: "Aucune", ombre: "Ombre", courte: "Courte", pleine: "Pleine", bouc: "Bouc",
};
// les coupes du schéma que le kit montre comme une autre (tete-kit.js, COUPE) : quelle puce allumer
const GROUPE_KIT: Record<string, string> = { degrade: "court", afro: "court", boucle: "meche", locks: "long" };
const mot = (v: string) => MOTS[v] ?? (v.charAt(0).toUpperCase() + v.slice(1)).replace(/[-_]/g, " ");

type Etape = "accueil" | "camera" | "cadrage" | "analyse" | "editeur";

export default function EditeurAvatar({ onFermer, onValider }: { onFermer: () => void; onValider: (a: Apparence) => void }) {
  const [tp, setTp] = useState<TetePate | null>(null);
  const [mp, setMp] = useState<ModPhoto | null>(null);
  const [etape, setEtape] = useState<Etape>(() => (lireAvatar() ? "editeur" : "accueil"));
  const [apparence, setApparence] = useState<Apparence | null>(null);
  const [onglet, setOnglet] = useState("visage");
  const [vignette, setVignette] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  // (15/12) les têtes du kit (tete-kit.js) ne montrent que quelques coupes vraiment différentes : l'éditeur ne propose
  // qu'elles une fois le kit chargé (sinon les huit coupes de la tête « pâte à modeler »)
  const [coupesKit, setCoupesKit] = useState<string[] | null>(null);
  const boiteApercu = useRef<HTMLDivElement>(null);
  const apercu = useRef<Apercu | null>(null);
  const apparenceRef = useRef<Apparence | null>(null);

  // les modules du jeu, à la demande (three n'est chargé qu'ici et dans le match)
  useEffect(() => {
    let fini = false;
    Promise.all([import("@/lib/jeu/tete-pate.js"), import("@/lib/jeu/avatar-photo.js")]).then(([t, p]) => {
      if (fini) return;
      const T = t as unknown as TetePate;
      setTp(T);
      setMp(p as unknown as ModPhoto);
      const garde = lireAvatar();
      setApparence(T.normaliserApparence(garde ?? {}));
    });
    import("@/lib/jeu/tete-kit.js")
      .then((k) => k.chargerKit().then(() => !fini && setCoupesKit(Object.keys(k.COUPES_KIT))))
      .catch(() => {});
    return () => {
      fini = true;
    };
  }, []);

  // l'aperçu 3D, monté quand l'éditeur est là
  const voitApercu = etape === "editeur" && !!tp;
  useEffect(() => {
    if (!voitApercu || !boiteApercu.current) return;
    let fini = false;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("@/lib/jeu/avatar-apercu.js").then(({ creerApercu }) => {
      if (fini || !boiteApercu.current) return;
      apercu.current = creerApercu(boiteApercu.current, { reduit }) as Apercu;
      if (apparenceRef.current) apercu.current.montrer(apparenceRef.current);
    });
    return () => {
      fini = true;
      apercu.current?.detruire();
      apercu.current = null;
    };
  }, [voitApercu]);
  useEffect(() => {
    apparenceRef.current = apparence;
    if (!apparence || !apercu.current) return;
    const t = setTimeout(() => apercu.current?.montrer(apparence), 40);
    return () => clearTimeout(t);
  }, [apparence]);

  const regler = (cle: string, v: string | number) => setApparence((a) => (a && tp ? tp.normaliserApparence({ ...a, [cle]: v }) : a));

  // ── la photo ──
  const video = useRef<HTMLVideoElement>(null);
  const flux = useRef<MediaStream | null>(null);
  const fichier = useRef<HTMLInputElement>(null);
  const arreterCamera = () => {
    flux.current?.getTracks().forEach((t) => t.stop());
    flux.current = null;
  };
  useEffect(() => arreterCamera, []);
  const ouvrirCamera = async () => {
    setErreur(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      fichier.current?.click();
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      flux.current = s;
      setEtape("camera");
    } catch {
      fichier.current?.click(); // caméra refusée ou absente : la galerie
    }
  };
  useEffect(() => {
    if (etape === "camera" && video.current && flux.current) {
      video.current.srcObject = flux.current;
      video.current.play().catch(() => {});
    }
  }, [etape]);

  // une source et son cadre carré → l'apparence et la vignette (la photo n'est gardée nulle part)
  const analyser = (source: CanvasImageSource, cadre: { x: number; y: number; taille: number }, miroir: boolean) => {
    if (!mp || !tp) return;
    setEtape("analyse");
    const c = document.createElement("canvas");
    c.width = c.height = 160;
    const g = c.getContext("2d")!;
    if (miroir) {
      g.translate(160, 0);
      g.scale(-1, 1);
    }
    g.drawImage(source, cadre.x, cadre.y, cadre.taille, cadre.taille, 0, 0, 160, 160);
    setVignette(c.toDataURL("image/jpeg", 0.8));
    // un temps pour que l'écran « analyse » se dessine
    setTimeout(() => {
      try {
        const r = mp.apparenceDepuisSource(source, cadre), a = r.apparence;
        // banc (?banc) : la dernière analyse, lisible depuis la console
        if (new URLSearchParams(window.location.search).has("banc")) (window as unknown as { __bolaAvatar: unknown }).__bolaAvatar = { cadre, ...r };
        setApparence((avant) => tp.normaliserApparence({ ...(avant ?? {}), ...a, taille: avant?.taille ?? 0, carrure: avant?.carrure ?? 0 }));
      } catch {
        setErreur("Photo illisible");
      }
      setOnglet("visage");
      setEtape("editeur");
    }, 60);
  };
  const declencher = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const t = Math.min(v.videoWidth, v.videoHeight);
    // la vidéo est montrée en miroir : l'analyse lit l'image telle quelle, la vignette la montre comme à l'écran
    const cadre = { x: (v.videoWidth - t) / 2, y: (v.videoHeight - t) / 2, taille: t };
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    arreterCamera();
    analyser(c, cadre, true);
  };

  // la galerie : la photo, calée au doigt dans l'ovale
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [cadre, setCadre] = useState({ x: 0, y: 0, taille: 1 });
  const choisirFichier = (f: File | undefined) => {
    if (!f) return;
    arreterCamera();
    const url = URL.createObjectURL(f);
    const i = new Image();
    i.onload = () => {
      setImg(i);
      // point de départ : la tache de peau la plus nette
      let c = { x: 0, y: 0, taille: Math.min(i.naturalWidth, i.naturalHeight) };
      if (mp) {
        const w = 160, h = Math.round((160 * i.naturalHeight) / i.naturalWidth);
        const t = document.createElement("canvas");
        t.width = w;
        t.height = h;
        const g = t.getContext("2d", { willReadFrequently: true })!;
        g.imageSmoothingQuality = "high";
        g.drawImage(i, 0, 0, w, h);
        const a = mp.cadrerAuto(g.getImageData(0, 0, w, h));
        if (a.taille > 0.05) c = { x: a.x * i.naturalWidth, y: a.y * i.naturalHeight, taille: a.taille * i.naturalWidth };
      }
      setCadre(c);
      setEtape("cadrage");
    };
    i.onerror = () => setErreur("Photo illisible");
    i.src = url;
  };
  const vue = useRef<HTMLDivElement>(null);
  const doigts = useRef(new Map<number, { x: number; y: number }>());
  const geste = (e: React.PointerEvent) => {
    const el = vue.current;
    if (!el || !img) return;
    const prec = doigts.current.get(e.pointerId);
    if (!prec) return;
    const V = el.clientWidth;
    const p = { x: e.clientX, y: e.clientY };
    const autres = [...doigts.current.entries()].filter(([k]) => k !== e.pointerId).map(([, v]) => v);
    setCadre((c) => {
      const k = c.taille / V; // pixels de la photo par pixel d'écran
      if (autres.length === 0) return { ...c, x: c.x - (p.x - prec.x) * k, y: c.y - (p.y - prec.y) * k };
      const o = autres[0];
      const d0 = Math.hypot(prec.x - o.x, prec.y - o.y), d1 = Math.hypot(p.x - o.x, p.y - o.y);
      if (d0 < 10) return c;
      const s = d0 / d1, r = el.getBoundingClientRect();
      const mx = (o.x + p.x) / 2 - r.left, my = (o.y + p.y) / 2 - r.top; // zoom autour du milieu des deux doigts
      const t = Math.max(40, Math.min(Math.max(img.naturalWidth, img.naturalHeight) * 1.5, c.taille * s));
      return { x: c.x + mx * k - mx * (t / V), y: c.y + my * k - my * (t / V), taille: t };
    });
    doigts.current.set(e.pointerId, p);
  };
  const molette = (e: React.WheelEvent) => {
    const el = vue.current;
    if (!el || !img) return;
    const r = el.getBoundingClientRect(), V = el.clientWidth, mx = e.clientX - r.left, my = e.clientY - r.top;
    setCadre((c) => {
      const t = Math.max(40, Math.min(Math.max(img.naturalWidth, img.naturalHeight) * 1.5, c.taille * Math.exp(e.deltaY * 0.0015)));
      return { x: c.x + mx * (c.taille / V) - mx * (t / V), y: c.y + my * (c.taille / V) - my * (t / V), taille: t };
    });
  };

  const ovale = (
    <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <mask id="avatar-trou">
          <rect width="100" height="100" fill="white" />
          <ellipse cx={GUIDE.cx * 100} cy={GUIDE.cy * 100} rx={GUIDE.rx * 100} ry={GUIDE.ry * 100} fill="black" />
        </mask>
      </defs>
      <rect width="100" height="100" fill="rgba(0,0,0,.45)" mask="url(#avatar-trou)" />
      <ellipse cx={GUIDE.cx * 100} cy={GUIDE.cy * 100} rx={GUIDE.rx * 100} ry={GUIDE.ry * 100} fill="none" stroke="white" strokeWidth=".5" />
    </svg>
  );

  const champ = (cle: string) => {
    const S = tp?.SCHEMA_APPARENCE[cle];
    if (!S || !apparence) return null;
    const v = apparence[cle];
    const titre = <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">{NOMS[cle] ?? mot(cle)}</div>;
    if (S.type === "index" && S.de?.every((c) => /^#[0-9a-f]{6}$/i.test(c)))
      return (
        <div key={cle}>
          {titre}
          <div className="flex flex-wrap gap-3">
            {S.de.map((c, i) => (
              <button
                key={c}
                aria-label={`${NOMS[cle] ?? cle} ${i + 1}`}
                onClick={() => regler(cle, i)}
                className={`h-10 w-10 rounded-full transition-transform ${v === i ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-black" : "ring-1 ring-white/15"}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>
      );
    if (S.type === "choix" || S.type === "index") {
      const kit = cle === "cheveux" && coupesKit ? coupesKit.filter((c) => S.de?.includes(c)) : null;
      const vu = kit ? (kit.includes(String(v)) ? String(v) : (GROUPE_KIT[String(v)] ?? kit[0])) : v;
      return (
        <div key={cle}>
          {titre}
          <div className="flex flex-wrap gap-2">
            {(kit ?? S.de ?? []).map((nom, i) => {
              const actif = S.type === "choix" ? vu === nom : v === i;
              return (
                <button
                  key={nom}
                  onClick={() => regler(cle, S.type === "choix" ? nom : i)}
                  className={`h-9 rounded-full px-4 text-[14px] font-semibold transition-colors ${actif ? "bg-white text-black" : "bg-white/[.08] text-white/80"}`}
                >
                  {mot(nom)}
                </button>
              );
            })}
          </div>
        </div>
      );
    }
    return (
      <label key={cle} className="block">
        {titre}
        <input
          type="range"
          min={S.min ?? -1}
          max={S.max ?? 1}
          step={0.05}
          value={Number(v) || 0}
          onChange={(e) => regler(cle, Number(e.target.value))}
          className="avatar-curseur w-full"
        />
      </label>
    );
  };
  const onglets = (() => {
    if (!tp) return ONGLETS;
    const ranges = new Set(ONGLETS.flatMap((o) => o.champs));
    const reste = Object.keys(tp.SCHEMA_APPARENCE).filter((k) => !ranges.has(k));
    return [...ONGLETS.map((o) => ({ ...o, champs: o.champs.filter((c) => c in tp.SCHEMA_APPARENCE) })).filter((o) => o.champs.length), ...(reste.length ? [{ id: "plus", nom: "Plus", champs: reste }] : [])];
  })();
  const ongletVu = onglets.find((o) => o.id === onglet) ?? onglets[0];

  const fermer = () => {
    arreterCamera();
    // depuis la caméra ou le cadrage : retour à l'éditeur (ou au choix du départ) ; sinon on ferme
    if (etape === "camera" || etape === "cadrage") setEtape(apparenceVue.current ? "editeur" : "accueil");
    else onFermer();
  };
  const apparenceVue = useRef(etape === "editeur");
  useEffect(() => {
    if (etape === "editeur") apparenceVue.current = true;
  }, [etape]);
  const iconeX = (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
  const iconePhoto = (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
      <circle cx="12" cy="13" r="3.6" />
    </svg>
  );

  return (
    <div className="fixed inset-0 z-[80] flex select-none flex-col bg-black text-white" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }} onPointerDown={(e) => e.stopPropagation()}>
      <input ref={fichier} type="file" accept="image/*" className="hidden" onChange={(e) => choisirFichier(e.target.files?.[0])} />
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <button onClick={fermer} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[.08]">
          {iconeX}
        </button>
        <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-white/60">Ton avatar</span>
        {etape === "editeur" ? (
          <button onClick={ouvrirCamera} aria-label="Photo" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[.08]">
            {iconePhoto}
          </button>
        ) : (
          <span className="w-10" />
        )}
      </div>

      {etape === "accueil" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8">
          <button onClick={ouvrirCamera} disabled={!mp} className="flex h-14 w-full max-w-[320px] items-center justify-center gap-2.5 rounded-full bg-white text-[17px] font-bold text-black disabled:opacity-40">
            {iconePhoto}
            Photo
          </button>
          <button
            onClick={() => {
              if (tp) setApparence(tp.normaliserApparence({}));
              setVignette(null);
              setEtape("editeur");
            }}
            disabled={!tp}
            className="h-14 w-full max-w-[320px] rounded-full border border-white/60 text-[17px] font-semibold disabled:opacity-40"
          >
            De zéro
          </button>
          {erreur && <p className="text-[13px] text-white/60">{erreur}</p>}
        </div>
      )}

      {etape === "camera" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5">
          <div className="relative aspect-square w-full max-w-[min(100%,62vh)] overflow-hidden rounded-[28px] bg-white/[.04]">
            <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" style={{ transform: "scaleX(-1)" }} />
            {ovale}
          </div>
          <div className="flex w-full max-w-[320px] items-center justify-between">
            <button onClick={() => fichier.current?.click()} className="w-16 text-left text-[14px] font-semibold text-white/70">
              Galerie
            </button>
            <button onClick={declencher} aria-label="Prendre la photo" className="h-[72px] w-[72px] rounded-full border-[3px] border-white p-1">
              <span className="block h-full w-full rounded-full bg-white" />
            </button>
            <span className="w-16" />
          </div>
        </div>
      )}

      {etape === "cadrage" && img && (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5">
          <div
            ref={vue}
            className="relative aspect-square w-full max-w-[min(100%,62vh)] touch-none overflow-hidden rounded-[28px] bg-white/[.04]"
            onPointerDown={(e) => {
              (e.target as Element).setPointerCapture?.(e.pointerId);
              doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            }}
            onPointerMove={geste}
            onPointerUp={(e) => doigts.current.delete(e.pointerId)}
            onPointerCancel={(e) => doigts.current.delete(e.pointerId)}
            onWheel={molette}
          >
            <CadrePhoto img={img} cadre={cadre} vue={vue} />
            {ovale}
          </div>
          <button onClick={() => analyser(img, cadre, false)} className="h-14 w-full max-w-[320px] rounded-full bg-white text-[17px] font-bold text-black">
            Valider
          </button>
        </div>
      )}

      {etape === "analyse" && (
        <div className="flex flex-1 items-center justify-center">
          {vignette && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={vignette} alt="" className="avatar-pulse h-40 w-40 rounded-full object-cover" />
          )}
        </div>
      )}

      {etape === "editeur" && (
        <div className="flex min-h-0 flex-1 flex-col landscape:flex-row">
          <div className="relative min-h-0 flex-[1.1] landscape:flex-1">
            <div ref={boiteApercu} className="absolute inset-0" />
            {vignette && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={vignette} alt="" className="pointer-events-none absolute left-4 top-2 h-16 w-16 rounded-full object-cover ring-1 ring-white/30" />
            )}
            <button
              onClick={() => tp && setApparence((a) => tp.normaliserApparence({ ...tp.tirerApparence(), taille: a?.taille ?? 0, carrure: a?.carrure ?? 0 }))}
              aria-label="Au hasard"
              className="absolute bottom-3 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/[.08]"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
                <rect x="4" y="4" width="16" height="16" rx="3.5" />
                <circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none" />
                <circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none" />
                <circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none" />
                <circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none" />
              </svg>
            </button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col landscape:max-w-[440px]">
            <div className="no-scrollbar flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-3 pt-1">
              {onglets.map((o) => (
                <button
                  key={o.id}
                  onClick={() => setOnglet(o.id)}
                  className={`h-9 shrink-0 rounded-full px-4 text-[13px] font-semibold uppercase tracking-[0.12em] ${o.id === ongletVu?.id ? "bg-white text-black" : "text-white/55"}`}
                >
                  {o.nom}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-4">{ongletVu?.champs.map(champ)}</div>
            <div className="shrink-0 px-5 pb-4 pt-2">
              <button
                onClick={() => {
                  if (!apparence) return;
                  try {
                    localStorage.setItem(CLE_AVATAR, JSON.stringify(apparence));
                  } catch {}
                  arreterCamera();
                  onValider(apparence);
                }}
                disabled={!apparence}
                className="h-14 w-full rounded-full bg-white text-[17px] font-bold text-black disabled:opacity-40"
              >
                Valider
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .avatar-curseur { -webkit-appearance: none; appearance: none; height: 28px; background: transparent; }
        .avatar-curseur::-webkit-slider-runnable-track { height: 3px; border-radius: 2px; background: rgba(255,255,255,.22); }
        .avatar-curseur::-moz-range-track { height: 3px; border-radius: 2px; background: rgba(255,255,255,.22); }
        .avatar-curseur::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; margin-top: -9.5px; border-radius: 50%; background: #fff; }
        .avatar-curseur::-moz-range-thumb { width: 22px; height: 22px; border: 0; border-radius: 50%; background: #fff; }
        .avatar-pulse { animation: avatar-pulse 1.1s ease-in-out infinite; }
        @keyframes avatar-pulse { 50% { opacity: .55; transform: scale(.97) } }
        @media (prefers-reduced-motion: reduce) { .avatar-pulse { animation: none } }
        .no-scrollbar::-webkit-scrollbar { display: none }
      `}</style>
    </div>
  );
}

/** La photo de la galerie, posée pour que le cadre carré remplisse la vue. */
function CadrePhoto({ img, cadre, vue }: { img: HTMLImageElement; cadre: { x: number; y: number; taille: number }; vue: React.RefObject<HTMLDivElement | null> }) {
  const [V, setV] = useState(0);
  useEffect(() => {
    const el = vue.current;
    if (!el) return;
    const o = new ResizeObserver(() => setV(el.clientWidth));
    o.observe(el); // le premier rappel donne la taille
    return () => o.disconnect();
  }, [vue]);
  const k = V / cadre.taille;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={img.src}
      alt=""
      draggable={false}
      className="pointer-events-none absolute max-w-none"
      style={{ left: -cadre.x * k, top: -cadre.y * k, width: img.naturalWidth * k, height: img.naturalHeight * k }}
    />
  );
}
