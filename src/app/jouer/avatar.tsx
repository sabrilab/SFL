"use client";

// Ton avatar de Bola 27 (15/12/2026, Sabri, vocal : « se prendre en photo et ça génère automatiquement le choix des
// différents composants pour faire le visage qui se rapproche le plus de la photo » ; « et de zéro, on peut créer de
// zéro notre avatar »).
//
// (23/12, Bola : « ce système de personnalisation, il pourra, à partir d'une photo, déduire les traits […] qu'on pourra
// toujours modifier ») Deux entrées, un seul éditeur :
//   - la photo : la caméra de face avec un ovale où poser le visage (ou une photo de la galerie, calée au doigt dans le
//     même ovale) ; lib/jeu/avatar-photo.js la lit sur le téléphone et choisit les traits les plus proches ;
//   - de zéro : un visage neutre.
// Puis l'éditeur : chaque trait de SCHEMA_APPARENCE (lib/jeu/tete-pate.js), par onglet, et au-dessus le personnage Bola en
// maillot, le même qu'en match (lib/jeu/avatar-apercu.js). Un trait ajouté au schéma apparaît seul (onglet « Plus » s'il
// n'est rangé nulle part).
//
// Aucune API, aucune génération, aucun coût : la photo ne quitte pas le téléphone et n'est pas gardée. L'avatar validé est
// gardé sur l'appareil (localStorage bola27.avatar) ; la page du jeu le pose sur ton joueur.

import { useEffect, useRef, useState } from "react";

export const CLE_AVATAR = "bola27.avatar";
export type Apparence = Record<string, string | number>; // et `photo`, le visage pris sur la photo (visage-photo.js), que l'éditeur garde sans le lire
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
/** Le lecteur de visage (lecteur-visage.js) et ses mesures (visage-mesures.js) : les vrais traits, pris sur la photo. */
type Visage = { points: { x: number; y: number; z: number }[]; w: number; h: number };
type Lecteur = {
  preparerLecteur: () => Promise<unknown>;
  lireVisage: (s: CanvasImageSource, W: number, H: number) => Promise<Visage | null>;
  cadreDuVisage: (v: Visage, g: ModPhoto["GUIDE"]) => { x: number; y: number; taille: number };
  portraitDe: (p: Visage["points"], w: number, h: number) => number[];
  photoDe: (s: CanvasImageSource, v: Visage, barbe: string) => { teinteCheveux: number | null };
};
type Plan = "tete" | "buste" | "corps";
type Apercu = { montrer: (a: Apparence) => void; cadrer: (plan: Plan) => void; detruire: () => void };

/** L'avatar gardé sur cet appareil (ou null). */
export function lireAvatar(): Apparence | null {
  try {
    const v = localStorage.getItem(CLE_AVATAR);
    if (!v) return null;
    const a = JSON.parse(v) as Apparence;
    delete a.tete3d; // (23/12) les têtes 3D du scan ne servent plus : tout le monde est le personnage Bola
    return a;
  } catch {
    return null;
  }
}

// le même ovale que lib/jeu/avatar-photo.js (GUIDE), pour le dessiner avant que le module soit chargé
const GUIDE = { cx: 0.5, cy: 0.54, rx: 0.235, ry: 0.31 };

const ONGLETS: { id: string; nom: string; champs: string[] }[] = [
  { id: "visage", nom: "Visage", champs: ["forme", "peau", "joues", "machoire", "menton", "oreilles"] },
  { id: "cheveux", nom: "Cheveux", champs: ["cheveux", "teinteCheveux"] },
  { id: "barbe", nom: "Barbe", champs: ["barbe"] },
  { id: "yeux", nom: "Yeux", champs: ["yeux", "regard", "sourcils", "lunettes"] },
  { id: "nez", nom: "Nez, bouche", champs: ["nez", "bouche", "levres"] },
  { id: "corps", nom: "Corps", champs: ["taille", "carrure"] },
];
const NOMS: Record<string, string> = {
  forme: "Forme", joues: "Joues", machoire: "Mâchoire", menton: "Menton", nez: "Nez", levres: "Lèvres", bouche: "Bouche", oreilles: "Oreilles",
  peau: "Peau", cheveux: "Coupe", teinteCheveux: "Couleur", barbe: "Barbe", yeux: "Couleur", regard: "Ouverture", sourcils: "Sourcils",
  lunettes: "Lunettes", taille: "Taille", carrure: "Carrure",
};
const MOTS: Record<string, string> = {
  ovale: "Ovale", rond: "Rond", carre: "Carré", long: "Long", coeur: "Cœur", losange: "Losange",
  rase: "Rasé", court: "Court", degrade: "Dégradé", meche: "Mèche", boucle: "Bouclé", afro: "Afro", locks: "Locks", frise: "Frisé", chauve: "Chauve",
  aucune: "Aucune", ombre: "Ombre", courte: "Courte", pleine: "Pleine", bouc: "Bouc", moustache: "Moustache", frange: "Frange", plaque: "Plaqué", releve: "Relevé",
  raie: "Raie", rideau: "Rideau", toupet: "Toupet", milong: "Mi-long", epi: "En épis", twists: "Vanilles", tresses: "Tresses", chignon: "Chignon", degarni: "Dégarni",
  fines: "Fines", rondes: "Rondes", epaisses: "Épaisses",
};
const mot = (v: string) => MOTS[v] ?? (v.charAt(0).toUpperCase() + v.slice(1)).replace(/[-_]/g, " ");

type Etape = "accueil" | "camera" | "cadrage" | "analyse" | "editeur";

export default function EditeurAvatar({ onFermer, onValider }: { onFermer: () => void; onValider: (a: Apparence) => void }) {
  const [tp, setTp] = useState<TetePate | null>(null);
  const [mp, setMp] = useState<ModPhoto | null>(null);
  const [lv, setLv] = useState<Lecteur | null>(null);
  // on ouvre toujours sur le choix du départ ; « Modifier » mène à l'éditeur quand un avatar est déjà gardé
  const [etape, setEtape] = useState<Etape>("accueil");
  const [apparence, setApparence] = useState<Apparence | null>(null);
  const [onglet, setOnglet] = useState("visage");
  const [vignette, setVignette] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [garde, setGarde] = useState(false); // un avatar est déjà gardé sur cet appareil
  const [pret, setPret] = useState(false); // le premier joueur est dessiné
  const boiteApercu = useRef<HTMLDivElement>(null);
  const apercu = useRef<Apercu | null>(null);
  const apparenceRef = useRef<Apparence | null>(null);

  // les modules du jeu, à la demande (three n'est chargé qu'ici et dans le match)
  useEffect(() => {
    let fini = false;
    Promise.all([import("@/lib/jeu/tete-pate.js"), import("@/lib/jeu/avatar-photo.js"), import("@/lib/jeu/lecteur-visage.js"), import("@/lib/jeu/visage-mesures.js"), import("@/lib/jeu/visage-photo.js")]).then(([t, p, l, v, f]) => {
      if (fini) return;
      const T = t as unknown as TetePate;
      setTp(T);
      setMp(p as unknown as ModPhoto);
      setLv({ ...l, ...v, ...f } as unknown as Lecteur);
      const deja = lireAvatar();
      setGarde(!!deja);
      setApparence(T.normaliserApparence(deja ?? {}));
    });
    return () => {
      fini = true;
    };
  }, []);

  // le joueur en 3D, sur l'accueil et dans l'éditeur ; le cadre suit l'onglet
  const scene = etape === "accueil" || etape === "editeur";
  const voitApercu = scene && !!tp;
  const plan: Plan = etape === "accueil" ? "buste" : onglet === "corps" ? "corps" : "tete";
  const planRef = useRef<Plan>(plan);
  useEffect(() => {
    planRef.current = plan;
    apercu.current?.cadrer(plan);
  }, [plan]);
  useEffect(() => {
    if (!voitApercu || !boiteApercu.current) return;
    let fini = false;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("@/lib/jeu/avatar-apercu.js").then(({ creerApercu }) => {
      if (fini || !boiteApercu.current) return;
      apercu.current = creerApercu(boiteApercu.current, { reduit, surPret: () => setPret(true) }) as Apercu;
      apercu.current.cadrer(planRef.current);
      if (apparenceRef.current) apercu.current.montrer(apparenceRef.current);
    });
    return () => {
      fini = true;
      apercu.current?.detruire();
      apercu.current = null;
      setPret(false);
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
    void lv?.preparerLecteur();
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
  const analyser = (source: CanvasImageSource, cadre: { x: number; y: number; taille: number }, miroir: boolean, visage: Visage | null = null) => {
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
        // le visage lu point par point donne tous les traits ; sans lui, la forme est devinée d'après les couleurs
        const traits = visage && lv ? { forme: "ovale", joues: 0, machoire: 0, menton: 0, nez: 0, levres: 0, bouche: 0, regard: 0, portrait: lv.portraitDe(visage.points, visage.w, visage.h) } : {};
        const photo = visage && lv ? lv.photoDe(source, visage, String(a.barbe ?? "aucune")) : null;
        const vrai = photo ? { photo, ...(photo.teinteCheveux != null && a.cheveux !== "chauve" ? { teinteCheveux: photo.teinteCheveux } : {}) } : {};
        setApparence((avant) => tp.normaliserApparence({ ...a, ...traits, ...vrai, taille: avant?.taille ?? 0, carrure: avant?.carrure ?? 0 } as unknown as Apparence));
      } catch {
        setErreur("Photo illisible");
      }
      setOnglet("visage");
      setEtape("editeur");
    }, 60);
  };
  /** Le visage trouvé dans une image de W × H (avatar-photo.js, cadrerAuto), en pixels ; null si rien n'en sort. */
  const trouver = (source: CanvasImageSource, W: number, H: number) => {
    if (!mp) return null;
    const w = 160, h = Math.round((160 * H) / W);
    const t = document.createElement("canvas");
    t.width = w;
    t.height = h;
    const g = t.getContext("2d", { willReadFrequently: true })!;
    g.imageSmoothingQuality = "high";
    g.drawImage(source, 0, 0, w, h);
    const a = mp.cadrerAuto(g.getImageData(0, 0, w, h));
    return a.taille > 0.05 ? { x: a.x * W, y: a.y * H, taille: a.taille * W } : null;
  };
  const declencher = async () => {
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
    setEtape("analyse");
    setVignette(null);
    const lu = mp && lv ? await lv.lireVisage(c, c.width, c.height) : null;
    if (mp && lv && lu) return analyser(c, lv.cadreDuVisage(lu, mp.GUIDE), true, lu);
    // le visage n'est jamais pile dans l'ovale : on se cale dessus s'il est tout près
    const v2 = trouver(c, c.width, c.height);
    const pres = v2 && v2.taille > t * 0.65 && v2.taille < t * 1.4 && Math.hypot(v2.x + v2.taille / 2 - cadre.x - t / 2, v2.y + v2.taille / 2 - cadre.y - t / 2) < t * 0.2;
    analyser(c, pres ? v2 : cadre, true);
  };

  // la galerie : la photo, calée au doigt dans l'ovale
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [cadre, setCadre] = useState({ x: 0, y: 0, taille: 1 });
  const choisirFichier = (f: File | undefined) => {
    if (!f) return;
    arreterCamera();
    const url = URL.createObjectURL(f);
    const i = new Image();
    setVignette(null);
    setEtape("analyse");
    i.onload = async () => {
      const lu = mp && lv ? await lv.lireVisage(i, i.naturalWidth, i.naturalHeight) : null;
      if (mp && lv && lu) return analyser(i, lv.cadreDuVisage(lu, mp.GUIDE), false, lu); // un visage trouvé : rien à caler, l'avatar se crée seul
      setImg(i);
      // point de départ : le visage trouvé dans la photo
      let c = { x: 0, y: 0, taille: Math.min(i.naturalWidth, i.naturalHeight) };
      c = trouver(i, i.naturalWidth, i.naturalHeight) ?? c;
      setCadre(c);
      setEtape("cadrage");
    };
    i.onerror = () => {
      setErreur("Photo illisible");
      setEtape("accueil");
    };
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
      return (
        <div key={cle}>
          {titre}
          <div className="flex flex-wrap gap-2">
            {(S.de ?? []).map((nom, i) => {
              const actif = S.type === "choix" ? v === nom : v === i;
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
    else if (etape === "editeur") setEtape("accueil");
    else onFermer();
  };
  const apparenceVue = useRef(etape === "editeur");
  useEffect(() => {
    if (etape === "editeur") apparenceVue.current = true;
  }, [etape]);
  const iconePhoto = (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z" />
      <circle cx="12" cy="13" r="3.4" />
    </svg>
  );
  const iconeX = (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );

  return (
    <div className="fixed inset-0 z-[80] flex select-none flex-col bg-black text-white" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }} onPointerDown={(e) => e.stopPropagation()}>
      <input ref={fichier} type="file" accept="image/*" className="hidden" onChange={(e) => choisirFichier(e.target.files?.[0])} />
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <button onClick={fermer} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[.08]">
          {iconeX}
        </button>
        <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-white/60">Ton joueur</span>
        {etape === "editeur" ? (
          <button onClick={ouvrirCamera} aria-label="Me prendre en photo" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[.08]">
            {iconePhoto}
          </button>
        ) : (
          <span className="w-10" />
        )}
      </div>

      {scene && (
        <div className="flex min-h-0 flex-1 flex-col landscape:flex-row">
          <div className="relative min-h-0 flex-[1.15] landscape:flex-1">
            <div ref={boiteApercu} className={`absolute inset-0 transition-opacity duration-300 ${pret ? "opacity-100" : "opacity-0"}`} />
            {etape === "editeur" && vignette && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={vignette} alt="" className="pointer-events-none absolute left-4 top-2 h-20 w-20 rounded-full object-cover ring-1 ring-white/30" />
            )}
            {etape === "editeur" && (
              <button
                onClick={() => tp && setApparence((a) => tp.normaliserApparence({ ...tp.tirerApparence(), taille: a?.taille ?? 0, carrure: a?.carrure ?? 0 }))}
                aria-label="Au hasard"
                className="absolute bottom-3 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/[.1]"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
                  <rect x="4" y="4" width="16" height="16" rx="3.5" />
                  <circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none" />
                  <circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none" />
                  <circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none" />
                  <circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none" />
                </svg>
              </button>
            )}
          </div>

          {etape === "accueil" ? (
            // (23/12, Bola : « à partir d'une photo […] déduire les traits […] qu'on pourra toujours modifier ») la photo d'abord
            <div className="flex shrink-0 flex-col items-center justify-center gap-2.5 px-7 pb-6 pt-3 landscape:w-[380px]">
              <button onClick={ouvrirCamera} disabled={!mp} className="flex h-14 w-full max-w-[340px] items-center justify-center gap-2.5 rounded-full bg-white text-[17px] font-bold text-black disabled:opacity-40">
                {iconePhoto}
                Me prendre en photo
              </button>
              <div className="grid w-full max-w-[340px] grid-cols-2 gap-2.5">
                <button onClick={() => fichier.current?.click()} disabled={!mp} className="h-12 rounded-full bg-white/[.1] text-[15px] font-semibold disabled:opacity-40">
                  Galerie
                </button>
                <button
                  onClick={() => {
                    if (!garde && tp) setApparence(tp.normaliserApparence({}));
                    setVignette(null);
                    setEtape("editeur");
                  }}
                  disabled={!tp}
                  className="h-12 rounded-full bg-white/[.1] text-[15px] font-semibold disabled:opacity-40"
                >
                  {garde ? "Modifier" : "De zéro"}
                </button>
              </div>
              {erreur && <p className="text-center text-[13px] text-white/60">{erreur}</p>}
            </div>
          ) : (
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
          )}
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
          <button
            onClick={() => analyser(img, cadre, false)}
            className="h-14 w-full max-w-[320px] rounded-full bg-white text-[17px] font-bold text-black">
            Valider
          </button>
        </div>
      )}

      {etape === "analyse" && (
        <div className="flex flex-1 items-center justify-center">
          {vignette ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={vignette} alt="" className="avatar-pulse h-40 w-40 rounded-full object-cover" />
          ) : (
            <div role="status" aria-label="Lecture du visage" className="avatar-pulse h-40 w-40 rounded-full bg-white/15" />
          )}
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
