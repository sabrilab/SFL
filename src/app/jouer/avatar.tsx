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

import { CLASSE_SCORE } from "@/lib/jeu/police.js";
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

type Etape = "accueil" | "camera" | "cadrage" | "analyse" | "editeur" | "tete3d" | "scan" | "verif" | "tripo" | "portrait";

// (15/12, Sabri : têtes 3D faites par Tripo, « soit on part de la carte, soit on fait l'avatar directement » ; on tourne
// la tête pour avoir « vraiment le bon truc ») le scan : la face, puis la tête tournée vers ta droite (Tripo voit ton
// côté gauche), puis vers ta gauche. Chaque vue est prise seule, quand l'image est immobile.
const VUES: { case: number; fleche: "" | "droite" | "gauche" }[] = [
  { case: 0, fleche: "" },
  { case: 1, fleche: "droite" },
  { case: 3, fleche: "gauche" },
];
const CLE_CODE = "bola27.code3d";
const CLE_FAITES = "bola27.tetes.faites";
const CLE_DERNIERE = "bola27.tete3d.derniere"; // la dernière tête 3D faite ici : on peut toujours la remettre // têtes faites sur cet appareil (une seule sans code d'essai)
type TeteGardee = ArrayBuffer | { face: Blob; profil: Blob };
type Tripo = {
  poserTete: (id: string, contenu: TeteGardee, a: Apparence) => Promise<void>;
  garderGlb: (id: string, contenu: TeteGardee) => Promise<void>;
};

export default function EditeurAvatar({ onFermer, onValider }: { onFermer: () => void; onValider: (a: Apparence) => void }) {
  const [tp, setTp] = useState<TetePate | null>(null);
  const [mp, setMp] = useState<ModPhoto | null>(null);
  // (17/12, Sabri, capture iPad : il retombait sur l'éditeur de son ancien avatar) on ouvre toujours sur le scan ;
  // « Modifier mon joueur » mène à l'éditeur quand un avatar est déjà gardé
  const [etape, setEtape] = useState<Etape>("accueil");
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

  // ── la tête 3D (Tripo, par la passerelle /tete3d du site du jeu ; la clé reste sur le serveur) ──
  // (17/12, préparé) si la passerelle est ouverte à tous (TETE_OUVERT), plus de code d'essai à taper
  useEffect(() => {
    if (code3d.trim()) return;
    fetch("/tete3d?ouvert=1")
      .then((r) => r.json())
      .then((j) => {
        if (j?.ouvert) setCode3d("ouvert");
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [code3d, setCode3d] = useState(() => {
    try {
      return localStorage.getItem(CLE_CODE) ?? "";
    } catch {
      return "";
    }
  });
  const [vue3d, setVue3d] = useState(0);
  const [progres3d, setProgres3d] = useState(0);
  const prises = useRef<(string | null)[]>([null, null, null, null]);
  const passerelle = async (corps: Record<string, unknown>) => {
    const r = await fetch("/tete3d", { method: "POST", headers: { "Content-Type": "application/json", "x-bola-code": code3d }, body: JSON.stringify(corps) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erreur === "code" ? "Code d'essai refusé" : j.erreur || `Erreur ${r.status}`);
    return j;
  };
  const enJpeg = (source: CanvasImageSource, x: number, y: number, t: number, cote = 768) => {
    const c = document.createElement("canvas");
    c.width = c.height = cote;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(source, x, y, t, t, 0, 0, cote, cote);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  };
  // les vues prises → la tête : dépôt, tâche, attente, rapatriement sur l'appareil, mise au style
  /** La tête est faite : gardée sur l'appareil, posée sur le joueur, et l'éditeur s'ouvre dessus. */
  const finir = async (id: string, contenu: TeteGardee, face: string | null, analyseFace: Analyse | null) => {
    const T = (await import("@/lib/jeu/tete-tripo.js")) as unknown as Tripo;
    const base = tp!.normaliserApparence({ ...(apparenceRef.current ?? {}), ...(analyseFace?.apparence ?? {}), tete3d: id });
    await T.poserTete(id, contenu, base);
    await T.garderGlb(id, contenu);
    try {
      localStorage.setItem(CLE_FAITES, String(+(localStorage.getItem(CLE_FAITES) || 0) + 1));
      localStorage.setItem(CLE_DERNIERE, id);
    } catch {}
    setApparence(base);
    setVignette(face ? (face.startsWith("https://") ? face : `data:image/jpeg;base64,${face}`) : null);
    setOnglet("peau");
    setEtape("editeur");
  };
  const fabriquer = async (vues: (string | null)[], analyseFace: Analyse | null) => {
    setPhase("3d");
    setEtape("tripo");
    setProgres3d(0.02);
    setErreur(null);
    try {
      const jetons: (string | null)[] = [];
      // une vue : une photo (base64) ou un portrait stylé (une adresse de fal, que la passerelle va chercher elle-même)
      for (const v of vues) jetons.push(v ? (await passerelle(v.startsWith("https://") ? { action: "envoyer", url: v } : { action: "envoyer", image: v, source: "carte" })).jeton : null);
      setProgres3d(0.08);
      const une = jetons.filter(Boolean).length === 1;
      const { tache } = await passerelle({ action: "creer", jetons, ...(une ? { style: "person:person2cartoon" } : {}) });
      for (;;) {
        await new Promise((ok) => setTimeout(ok, 3000));
        const { etat, progres } = await passerelle({ action: "etat", tache });
        setProgres3d(0.08 + 0.82 * Math.min(1, (progres || 0) / 100));
        if (etat === "success") break;
        if (etat !== "queued" && etat !== "running") throw new Error(`Tripo : ${etat}`);
      }
      const r = await fetch(`/tete3d?tache=${encodeURIComponent(tache)}&code=${encodeURIComponent(code3d)}`);
      let octets: ArrayBuffer;
      if ((r.headers.get("content-type") || "").includes("json")) {
        const j = await r.json();
        if (!j.url) throw new Error(j.erreur || "modèle absent");
        octets = await (await fetch(j.url)).arrayBuffer();
      } else octets = await r.arrayBuffer();
      setProgres3d(0.95);
      await finir(`tripo-${tache}`, octets, vues[0], analyseFace);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La tête n'a pas pu se faire");
      setEtape("tete3d");
    }
  };
  // le scan (17/12, 2e version, après le premier vrai essai de Sabri : « j'avais même pas fait les photos de gauche à
  // droite […] ça a mal généré »). Plus AUCUNE prise automatique : la 1re version prenait la vue de côté dès que l'image
  // bougeait, et de force au bout de 9 s. Maintenant, chaque vue se prend quand on touche le déclencheur : un compte de
  // 3 s (le temps de tourner la tête et de se figer), un bip vibré, la vue. Puis un écran de vérification montre les
  // trois vues : on refait celle qui est ratée, et rien ne part chez Tripo (30 crédits) avant « Générer ma tête ».
  // Une vue de côté trop semblable à la face (tête pas tournée) est signalée sur cet écran.
  const [decompte, setDecompte] = useState(0); // 3, 2, 1 pendant le compte ; 0 au repos
  const [vignettes, setVignettes] = useState<(string | null)[]>([null, null, null]); // les 3 vues, dans l'ordre de VUES
  const [pasTourne, setPasTourne] = useState<boolean[]>([false, false, false]);
  const seule = useRef(false); // on refait une seule vue : retour à la vérification après la prise
  const minis = useRef<(Uint8ClampedArray | null)[]>([null, null, null]);
  const compte = useRef<number | null>(null);
  const annulerCompte = () => {
    if (compte.current) clearInterval(compte.current);
    compte.current = null;
    setDecompte(0);
  };
  useEffect(() => {
    if (etape !== "scan") return;
    // en quittant le scan (fermer, retour), le compte en cours s'arrête sans prendre de vue
    return () => {
      if (compte.current) clearInterval(compte.current);
      compte.current = null;
    };
  }, [etape]);
  const prendreVue = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const t = Math.min(v.videoWidth, v.videoHeight), x = (v.videoWidth - t) / 2, y = (v.videoHeight - t) / 2;
    const b64 = enJpeg(v, x, y, t);
    const petit = document.createElement("canvas");
    petit.width = petit.height = 32;
    const gp = petit.getContext("2d", { willReadFrequently: true })!;
    gp.drawImage(v, x, y, t, t, 0, 0, 32, 32);
    const d = gp.getImageData(0, 0, 32, 32).data;
    const i = vue3d;
    prises.current[VUES[i].case] = b64;
    minis.current[i] = d;
    if (navigator.vibrate) navigator.vibrate(i + 1 < VUES.length && !seule.current ? 18 : [18, 60, 18]);
    // une vue de côté qui ressemble trop à la face : la tête n'a sans doute pas tourné
    const ecartFace = (m: Uint8ClampedArray | null) => {
      const f = minis.current[0];
      if (!m || !f) return 99;
      let e = 0, k = 0;
      for (let py = 6; py < 26; py++) for (let px = 6; px < 26; px++) { const j = (py * 32 + px) * 4; e += Math.abs(m[j] - f[j]) + Math.abs(m[j + 1] - f[j + 1]); k += 2; }
      return e / k;
    };
    setVignettes((vs) => vs.map((w, k) => (k === i ? b64 : w)));
    setPasTourne([false, ecartFace(minis.current[1]) < 9, ecartFace(minis.current[2]) < 9]);
    if (!seule.current && i + 1 < VUES.length) {
      setVue3d(i + 1);
      return;
    }
    seule.current = false;
    setEtape("verif");
  };
  const lancerCompte = () => {
    if (compte.current) return;
    let n = 3;
    setDecompte(n);
    compte.current = window.setInterval(() => {
      n -= 1;
      if (n > 0) {
        setDecompte(n);
        if (navigator.vibrate) navigator.vibrate(8);
        return;
      }
      annulerCompte();
      prendreVue();
    }, 1000);
  };
  const refaireVue = async (i: number) => {
    setErreur(null);
    seule.current = true;
    setDecompte(0);
    setVue3d(i);
    try {
      flux.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      setEtape("scan");
    } catch {
      seule.current = false;
      setErreur("Caméra indisponible");
    }
  };
  // (17/12, Sabri : « trop mal généré, il faut passer par une génération d'image avant, obligé ») les photos du scan
  // deviennent d'abord un portrait stylé de la tête (face, puis profil), chez fal.ai ; on le montre, puis Tripo en fait
  // la 3D. La passerelle garde la clé (FAL_KEY).
  const [phase, setPhase] = useState<"style" | "3d">("3d");
  const [portraits, setPortraits] = useState<string[]>([]);
  const analyseScan = useRef<Analyse | null>(null);
  const attendreStyle = async (demande: string, de: number, a: number) => {
    for (let k = 0; ; k++) {
      await new Promise((ok) => setTimeout(ok, 2500));
      const { etat, image } = await passerelle({ action: "style_etat", demande });
      setProgres3d(Math.min(a, de + (a - de) * (1 - Math.exp(-k / 8))));
      if (etat === "success" && image) return image as string;
      if (etat === "failed") throw new Error("Le portrait n'a pas pu se faire");
      if (k > 90) throw new Error("Le portrait prend trop de temps");
    }
  };
  const [retirer3d, setRetirer3d] = useState(false);
  const [teteGardee, setTeteGardee] = useState<string | null>(null);
  // la dernière tête 3D gardée sur l'appareil (même retirée) : celle notée, sinon la dernière du magasin
  useEffect(() => {
    if (etape !== "editeur" || apparence?.tete3d) return;
    let fini = false;
    (async () => {
      const T = (await import("@/lib/jeu/tete-tripo.js")) as unknown as Tripo & { listerGlb: () => Promise<string[]> };
      const ids = (await T.listerGlb()).filter((k) => k.startsWith("tripo-") || k.startsWith("maison-"));
      let id: string | null = null;
      try {
        id = localStorage.getItem(CLE_DERNIERE);
      } catch {}
      if (!id || !ids.includes(id)) id = ids[ids.length - 1] ?? null;
      if (!fini) setTeteGardee(id);
    })().catch(() => {});
    return () => {
      fini = true;
    };
  }, [etape, apparence?.tete3d]);
  const remettre3d = async () => {
    if (!teteGardee || !tp) return;
    try {
      const T = (await import("@/lib/jeu/tete-tripo.js")) as unknown as Tripo & { lireGlb: (id: string) => Promise<TeteGardee | null> };
      const octets = await T.lireGlb(teteGardee);
      if (!octets) return;
      const base = tp.normaliserApparence({ ...(apparenceRef.current ?? {}), tete3d: teteGardee });
      await T.poserTete(teteGardee, octets, base);
      setApparence(base);
    } catch {
      setErreur("La tête 3D n'a pas pu revenir");
    }
  };
  // ouvert à tous (sans code) : une tête par appareil (17/12, Sabri) ; le code d'essai garde la main libre
  const dejaFaite = () => {
    try {
      return code3d === "ouvert" && +(localStorage.getItem(CLE_FAITES) || 0) >= 1;
    } catch {
      return false;
    }
  };
  const styliser = async () => {
    setErreur(null);
    if (dejaFaite()) {
      setErreur("Tu as déjà créé ta tête sur cet appareil");
      setEtape("verif");
      return;
    }
    setPhase("style");
    setProgres3d(0.02);
    setEtape("tripo");
    try {
      const p = prises.current;
      const { demande: d1 } = await passerelle({ action: "styliser", vue: "face", images: [p[0], p[1]] });
      const face = await attendreStyle(d1, 0.04, 0.5);
      const { demande: d2 } = await passerelle({ action: "styliser", vue: "profil", images: [face, p[1]] });
      const profil = await attendreStyle(d2, 0.52, 0.98);
      setProgres3d(1);
      setPortraits([face, profil]);
      setEtape("portrait");
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Le portrait n'a pas pu se faire");
      setEtape("verif");
    }
  };
  const generer = () => {
    arreterCamera();
    // la face est aussi lue pour la teinte de peau (celle du cou et du corps)
    const im = new Image();
    im.onload = () => {
      try {
        analyseScan.current = mp ? mp.apparenceDepuisSource(im, { x: 0, y: 0, taille: im.naturalWidth }) : null;
      } catch {
        analyseScan.current = null;
      }
      styliser();
    };
    im.src = `data:image/jpeg;base64,${prises.current[0]}`;
  };
  // (22/12, Sabri : « si on crée un modèle nous-mêmes qui, à partir de l'image, repère et puisse faire le visage ») la tête
  // « maison » (tete-maison.js) : faite sur l'appareil, en une seconde, d'après les deux portraits, sans Tripo ni crédits.
  // Si le visage ne se lit pas sur les portraits, on repasse par Tripo.
  const creer3d = async () => {
    setPhase("3d");
    setEtape("tripo");
    setProgres3d(0.3);
    setErreur(null);
    try {
      const prendre = async (u: string) => {
        const r = await fetch(`/tete3d?image=${encodeURIComponent(u)}&code=${encodeURIComponent(code3d)}`);
        if (!r.ok) throw new Error(`image ${r.status}`);
        return r.blob();
      };
      const [face, profil] = await Promise.all([prendre(portraits[0]), prendre(portraits[1])]);
      setProgres3d(0.7);
      await finir(`maison-${Date.now()}`, { face, profil }, portraits[0], analyseScan.current);
      return;
    } catch (e) {
      console.warn("[bola27] tête maison impossible, on passe par Tripo", e);
    }
    // la face et le profil stylés, aux places des vues du scan (le profil garde le sens de la photo de côté)
    fabriquer([portraits[0], portraits[1], null, null], analyseScan.current);
  };
  const lancerScan = async () => {
    setErreur(null);
    prises.current = [null, null, null, null];
    minis.current = [null, null, null];
    seule.current = false;
    setVignettes([null, null, null]);
    setPasTourne([false, false, false]);
    setDecompte(0);
    setVue3d(0);
    try {
      flux.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      setEtape("scan");
    } catch {
      setErreur("Caméra indisponible");
    }
  };
  const mode3d = useRef(false);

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
    mode3d.current = false;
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
    if ((etape === "camera" || etape === "scan") && video.current && flux.current) {
      video.current.srcObject = flux.current;
      video.current.play().catch(() => {});
    }
  }, [etape, vue3d]);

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
    if (etape === "scan" && seule.current) {
      seule.current = false;
      setEtape("verif");
    } else if (etape === "camera" || etape === "cadrage" || etape === "scan" || etape === "verif" || etape === "portrait" || etape === "tete3d") setEtape(apparenceVue.current ? "editeur" : "accueil");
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

  return (
    <div className="fixed inset-0 z-[80] flex select-none flex-col bg-black text-white" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }} onPointerDown={(e) => e.stopPropagation()}>
      <input ref={fichier} type="file" accept="image/*" className="hidden" onChange={(e) => choisirFichier(e.target.files?.[0])} />
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <button onClick={fermer} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[.08]">
          {iconeX}
        </button>
        <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-white/60">Ton joueur</span>
        {etape === "editeur" ? (
          <button onClick={() => (code3d.trim() ? lancerScan() : setEtape("tete3d"))} className="flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-bold text-black">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
            </svg>
            Scanner
          </button>
        ) : (
          <span className="w-10" />
        )}
      </div>

      {etape === "accueil" && (
        // (17/12, Sabri : « l'interface, elle doit être incroyable […] juste créer son avatar ») le scan d'abord, en grand ;
        // les autres façons dessous
        <div className="flex flex-1 flex-col items-center justify-center gap-7 px-7 landscape:flex-row landscape:gap-12">
          <button
            onClick={() => (code3d.trim() ? lancerScan() : setEtape("tete3d"))}
            className="group flex flex-col items-center gap-5"
          >
            <span className="relative block h-[min(56vw,40vh)] w-[min(56vw,40vh)]">
              <svg viewBox="-50 -50 100 100" className="avatar-tour absolute inset-0 h-full w-full" aria-hidden>
                {Array.from({ length: 72 }, (_, k) => {
                  const ang = (k / 72) * Math.PI * 2;
                  return <line key={k} x1={Math.cos(ang) * 43} y1={Math.sin(ang) * 43} x2={Math.cos(ang) * (k % 3 ? 47 : 49)} y2={Math.sin(ang) * (k % 3 ? 47 : 49)} stroke="white" strokeOpacity={0.25 + 0.75 * Math.pow(Math.sin((k / 72) * Math.PI), 2)} strokeWidth="1.1" strokeLinecap="round" />;
                })}
              </svg>
              <svg viewBox="0 0 24 24" className="absolute inset-[30%] h-[40%] w-[40%] transition-transform group-active:scale-95" fill="none" stroke="white" strokeWidth="1.3" strokeLinecap="round" aria-hidden>
                <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
                <path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 16c1.5 1.2 3.5 1.2 5 0" />
              </svg>
            </span>
            <span className="flex flex-col items-center gap-1.5">
              <span className="text-[26px] font-black uppercase leading-none tracking-[0.02em]">Scanne ta tête</span>
              <span className="text-[13px] font-semibold uppercase tracking-[0.18em] text-white/55">De face · à droite · à gauche</span>
            </span>
          </button>
          <div className="flex w-full max-w-[320px] flex-col gap-2.5">
            <button onClick={() => (code3d.trim() ? lancerScan() : setEtape("tete3d"))} className="flex h-14 items-center justify-center gap-2.5 rounded-full bg-white text-[17px] font-bold text-black">
              Commencer le scan
            </button>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={ouvrirCamera} disabled={!mp} className="h-11 rounded-full bg-white/[.1] text-[13px] font-semibold disabled:opacity-40">
                Photo
              </button>
              <button
                onClick={() => {
                  if (!code3d.trim()) return setEtape("tete3d");
                  mode3d.current = true;
                  fichier.current?.click();
                }}
                className="h-11 rounded-full bg-white/[.1] text-[13px] font-semibold"
              >
                Ma carte
              </button>
              <button
                onClick={() => {
                  if (tp) setApparence(tp.normaliserApparence({}));
                  setVignette(null);
                  setEtape("editeur");
                }}
                disabled={!tp}
                className="h-11 rounded-full bg-white/[.1] text-[13px] font-semibold disabled:opacity-40"
              >
                De zéro
              </button>
            </div>
            {apparence && (
              <button onClick={() => setEtape("editeur")} className="h-11 text-[14px] font-semibold text-white/70">
                Modifier mon joueur
              </button>
            )}
            {erreur && <p className="text-center text-[13px] text-white/60">{erreur}</p>}
          </div>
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
            onClick={() => {
              if (!mode3d.current) return analyser(img, cadre, false);
              // « Ma carte » : la photo cadrée, un peu plus large que l'ovale (les cheveux, le cou)
              const t = cadre.taille * 1.15, v = enJpeg(img, cadre.x - (t - cadre.taille) / 2, cadre.y - (t - cadre.taille) * 0.4, t);
              let a: Analyse | null = null;
              try {
                a = mp ? mp.apparenceDepuisSource(img, cadre) : null;
              } catch {}
              fabriquer([v, null, null, null], a);
            }}
            className="h-14 w-full max-w-[320px] rounded-full bg-white text-[17px] font-bold text-black">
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

      {etape === "tete3d" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8">
          {!code3d.trim() || erreur === "Code d'essai refusé" ? (
            <input
              defaultValue={code3d}
              placeholder="Code"
              autoCapitalize="off"
              autoCorrect="off"
              onChange={(e) => {
                const v = e.target.value.trim();
                setCode3d(v);
                try {
                  localStorage.setItem(CLE_CODE, v);
                } catch {}
              }}
              className="h-12 w-full max-w-[320px] rounded-full bg-white/[.08] px-5 text-center text-[16px] tracking-[0.2em] outline-none"
            />
          ) : null}
          <button onClick={lancerScan} disabled={!code3d.trim()} className="flex h-14 w-full max-w-[320px] items-center justify-center gap-2.5 rounded-full bg-white text-[17px] font-bold text-black disabled:opacity-40">
            Me scanner
          </button>
          <button
            onClick={() => {
              mode3d.current = true;
              fichier.current?.click();
            }}
            disabled={!code3d.trim()}
            className="h-14 w-full max-w-[320px] rounded-full border border-white/60 text-[17px] font-semibold disabled:opacity-40"
          >
            Ma carte
          </button>
          {erreur && <p className="text-center text-[13px] text-white/60">{erreur}</p>}
        </div>
      )}

      {etape === "scan" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-5">
          <p className="text-center text-[11px] font-bold uppercase tracking-[0.22em] text-white/45">
            Vue {vue3d + 1} sur 3 · {vue3d === 0 ? "de face" : VUES[vue3d].fleche === "droite" ? "profil droit" : "profil gauche"}
          </p>
          <div className="relative aspect-square w-full max-w-[min(100%,52vh)]">
            <div className="absolute inset-[7%] overflow-hidden rounded-full bg-white/[.04]">
              <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" style={{ transform: "scaleX(-1)" }} />
              {decompte > 0 && (
                <span key={decompte} className="avatar-compte absolute inset-0 flex items-center justify-center bg-black/25 text-[96px] font-black leading-none text-white" style={{ textShadow: "0 4px 30px rgba(0,0,0,.5)" }}>
                  {decompte}
                </span>
              )}
            </div>
            {/* l'anneau : 90 traits, un tiers par vue (face en haut, puis la droite, puis la gauche) ; le tiers de la vue
                en cours se remplit pendant le compte, celui d'une vue prise reste allumé */}
            <svg viewBox="-50 -50 100 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
              {Array.from({ length: 90 }, (_, k) => {
                const tiers = Math.floor(k / 30), dans = (k % 30) / 30;
                const enCours = tiers === vue3d;
                const allume = enCours ? decompte > 0 && dans < (4 - decompte) / 3 : !!vignettes[tiers];
                const ang = ((k / 90) * 360 - 90 - 60) * (Math.PI / 180);
                const r0 = 45, r1 = allume ? 49.5 : enCours ? 48.3 : 47.5;
                return (
                  <line
                    key={k}
                    x1={Math.cos(ang) * r0}
                    y1={Math.sin(ang) * r0}
                    x2={Math.cos(ang) * r1}
                    y2={Math.sin(ang) * r1}
                    stroke={allume ? "#fff" : enCours ? "rgba(255,255,255,.45)" : "rgba(255,255,255,.18)"}
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    style={{ transition: "stroke .25s" }}
                  />
                );
              })}
            </svg>
            {VUES[vue3d].fleche && (
              <svg key={vue3d} viewBox="0 0 24 24" className={`avatar-fleche absolute top-1/2 h-14 w-14 -translate-y-1/2 ${VUES[vue3d].fleche === "droite" ? "right-[9%]" : "left-[9%] -scale-x-100"}`} fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12h13M13 6l6 6-6 6" />
              </svg>
            )}
          </div>
          <p className="max-w-[300px] text-center text-[16px] font-semibold leading-snug text-white/90">
            {vue3d === 0
              ? "Regarde droit devant, visage dans le rond"
              : `Tourne la tête à ${VUES[vue3d].fleche}, jusqu'au profil, et ne bouge plus`}
          </p>
          <button
            onClick={lancerCompte}
            disabled={decompte > 0}
            aria-label="Prendre la vue"
            className="mt-1 flex h-[74px] w-[74px] items-center justify-center rounded-full border-[3px] border-white disabled:opacity-50"
          >
            <span className="block h-[58px] w-[58px] rounded-full bg-white transition-transform active:scale-90" />
          </button>
          <p className="h-4 text-[12px] text-white/45">{decompte > 0 ? "Ne bouge plus…" : vue3d === 0 ? "Touche, puis 3 s pour te poser" : "Touche, puis 3 s pour tourner la tête"}</p>
        </div>
      )}

      {etape === "verif" && (
        // les trois vues avant l'envoi : on refait celle qui est ratée ; rien ne part avant « Générer ma tête »
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5">
          <p className="text-[22px] font-black tracking-[-0.01em]">Tes trois vues</p>
          <div className="grid w-full max-w-[420px] grid-cols-3 gap-3">
            {VUES.map((vu, i) => (
              <button key={i} onClick={() => refaireVue(i)} className="flex flex-col items-center gap-2">
                <span className={`relative block aspect-square w-full overflow-hidden rounded-full border-2 ${pasTourne[i] ? "border-[#FF8A4C]" : "border-white/70"}`}>
                  {vignettes[i] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`data:image/jpeg;base64,${vignettes[i]}`} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ transform: "scaleX(-1)" }} />
                  )}
                </span>
                <span className="text-[12px] font-semibold text-white/80">{i === 0 ? "Face" : vu.fleche === "droite" ? "Droite" : "Gauche"}</span>
                <span className="text-[11px] text-white/45 underline underline-offset-2">Refaire</span>
              </button>
            ))}
          </div>
          {pasTourne.some(Boolean) && (
            <p className="max-w-[320px] text-center text-[13px] leading-snug text-[#FF8A4C]">
              La tête ne semble pas tournée sur la vue entourée. Refais-la, de profil.
            </p>
          )}
          <button onClick={generer} className="flex h-14 w-full max-w-[320px] items-center justify-center rounded-full bg-white text-[17px] font-bold text-black">
            Dessiner mon portrait
          </button>
          <p className="-mt-3 text-[12px] text-white/45">Ton portrait stylé d&apos;abord, la 3D ensuite</p>
          {erreur && <p className="text-center text-[13px] text-white/60">{erreur}</p>}
        </div>
      )}

      {etape === "tripo" && (
        // la tête se fait (1 à 2 min) : l'anneau se remplit avec l'avancée, la face prise au centre
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-10">
          <span className="relative block h-[min(60vw,44vh)] w-[min(60vw,44vh)]">
            {phase === "3d" && portraits[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={portraits[0]} alt="" className="avatar-souffle absolute inset-[9%] h-[82%] w-[82%] rounded-full object-cover opacity-90" />
            ) : (
              prises.current[0] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`data:image/jpeg;base64,${prises.current[0]}`} alt="" className="avatar-souffle absolute inset-[9%] h-[82%] w-[82%] rounded-full object-cover opacity-80 grayscale" style={{ transform: "scaleX(-1)" }} />
              )
            )}
            <svg viewBox="-50 -50 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
              {Array.from({ length: 90 }, (_, k) => {
                const ang = ((k / 90) * 360 - 90) * (Math.PI / 180), on = k / 90 < progres3d;
                return <line key={k} x1={Math.cos(ang) * 45} y1={Math.sin(ang) * 45} x2={Math.cos(ang) * (on ? 49.5 : 47.5)} y2={Math.sin(ang) * (on ? 49.5 : 47.5)} stroke={on ? "#fff" : "rgba(255,255,255,.2)"} strokeWidth="1.1" strokeLinecap="round" style={{ transition: "stroke .4s" }} />;
              })}
            </svg>
          </span>
          <div className="flex flex-col items-center gap-1.5">
            <span className={`text-[44px] leading-none tabular-nums ${CLASSE_SCORE}`}>{Math.round(progres3d * 100)} %</span>
            <span className="text-[13px] font-semibold uppercase tracking-[0.18em] text-white/55">{phase === "style" ? "Ton portrait se dessine" : "Ta tête prend forme"}</span>
          </div>
        </div>
      )}

      {etape === "portrait" && (
        // le portrait stylé, de face et de profil : on le regarde avant d'en faire la tête
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5">
          <p className="text-[22px] font-black tracking-[-0.01em]">Ton portrait</p>
          <div className="grid w-full max-w-[460px] grid-cols-2 gap-3">
            {portraits.map((u, i) => (
              <span key={i} className="relative block aspect-square w-full overflow-hidden rounded-[22px] bg-white/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt={i ? "Profil" : "Face"} className="absolute inset-0 h-full w-full object-cover" />
              </span>
            ))}
          </div>
          <button onClick={creer3d} className="flex h-14 w-full max-w-[320px] items-center justify-center rounded-full bg-white text-[17px] font-bold text-black">
            Créer ma tête en 3D
          </button>
          <div className="flex gap-5 text-[13px] text-white/60">
            <button onClick={styliser} className="underline underline-offset-2">Redessiner</button>
            <button onClick={() => setEtape("verif")} className="underline underline-offset-2">Revoir le scan</button>
          </div>
          {erreur && <p className="text-center text-[13px] text-white/60">{erreur}</p>}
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
              onClick={() => tp && setApparence((a) => tp.normaliserApparence({ ...tp.tirerApparence(), taille: a?.taille ?? 0, carrure: a?.carrure ?? 0, tete3d: a?.tete3d ?? "" }))}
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
            {/* (17/12, un joueur a retiré sa tête 3D d'un geste par erreur) : la croix demande confirmation, et la tête
                retirée reste sur l'appareil, d'où « Remettre ma tête 3D » la rend, sans rien refaire ni payer */}
            {apparence?.tete3d ? (
              <div className="px-4 pb-2">
                <button
                  onClick={() => {
                    if (!retirer3d) {
                      setRetirer3d(true);
                      window.setTimeout(() => setRetirer3d(false), 3000);
                      return;
                    }
                    setRetirer3d(false);
                    setApparence((a) => (a && tp ? tp.normaliserApparence({ ...a, tete3d: "" }) : a));
                  }}
                  className={`flex h-8 items-center gap-2 rounded-full pl-3.5 pr-2.5 text-[12px] font-semibold uppercase tracking-[0.14em] ${retirer3d ? "bg-white text-black" : "bg-white/[.1]"}`}
                >
                  {retirer3d ? "Retirer la tête 3D ?" : "Tête 3D"}
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
            ) : (
              teteGardee && (
                <div className="px-4 pb-2">
                  <button onClick={remettre3d} className="flex h-8 items-center gap-2 rounded-full bg-white px-3.5 text-[12px] font-bold uppercase tracking-[0.14em] text-black">
                    Remettre ma tête 3D
                  </button>
                </div>
              )
            )}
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
        .avatar-fleche { animation: avatar-fleche 1s ease-in-out infinite; }
        .avatar-tour { animation: avatar-tour 9s linear infinite; }
        @keyframes avatar-tour { to { transform: rotate(360deg) } }
        .avatar-souffle { animation: avatar-souffle 2.4s ease-in-out infinite; }
        @keyframes avatar-souffle { 50% { opacity: .45 } }
        @media (prefers-reduced-motion: reduce) { .avatar-tour, .avatar-souffle { animation: none } }
        @keyframes avatar-fleche { 50% { opacity: .35 } }
        .avatar-compte { animation: avatar-compte 1s ease-out both; }
        @keyframes avatar-compte { from { transform: scale(1.35); opacity: 0 } 25% { transform: scale(1); opacity: 1 } to { opacity: .85 } }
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
