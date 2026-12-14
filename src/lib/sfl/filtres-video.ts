// Les filtres vidéo de « Filmer » (app/filmer) : le joueur se filme, et
// derrière lui, dans la vraie image de la caméra, apparaissent sa carte, son
// nom ou les chiffres de son match. Sabri (vocal du 14/12) : « qu'ils puissent
// faire une vidéo […] il y a des choses en réalité augmentée derrière eux,
// qui fassent stylé, genre leur carte ou leur nom […] il a fini son match,
// il prend sa vidéo, et il marque le nombre de buts qu'il a fait ».
//
// Comment le joueur passe devant : chaque image de la caméra est détourée
// (MediaPipe, le modèle « selfie segmenter » de Google, chargé à la demande
// depuis jsDelivr et storage.googleapis.com, rien dans le paquet de l'app),
// puis on dessine, dans l'ordre : la caméra, le filtre, et le joueur détouré
// par-dessus. Le décor est un peu assombri, le joueur jamais : on dirait qu'un
// projecteur le suit.
//
// La « réalité augmentée » : sur téléphone, le gyroscope fait glisser le
// filtre à l'inverse du mouvement, comme s'il était accroché dans la pièce
// derrière le joueur (trois degrés de liberté, pas de suivi du sol).
//
// Aucune IA générative : du texte, des chiffres et la carte photographiée
// (card-3d.tsx), dessinés image par image dans un canvas que le téléphone
// enregistre (MediaRecorder), comme la story du dimanche (story-dimanche.ts).

import { findPlayerMatch, type Journee } from "./engine";

export const FILM = { largeur: 720, hauteur: 1280, ips: 30, dureeMax: 15 } as const;

export type Filtre = "carte" | "nom" | "match";
export const FILTRES: { id: Filtre; nom: string }[] = [
  { id: "carte", nom: "Carte" },
  { id: "nom", nom: "Nom" },
  { id: "match", nom: "Match" },
];

/** Les chiffres du match, pré-remplis depuis la feuille, modifiables à la main. */
export interface ChiffresMatch {
  buts: number;
  passes: number;
  pour: number | null;
  contre: number | null;
  /** « J10 · 13 déc. », ou null hors SFL. */
  journee: string | null;
}

/** Le dernier match du joueur dans la saison, s'il en a joué un. */
export function dernierMatch(journees: Journee[], nom: string): ChiffresMatch | null {
  const jouees = [...journees].filter((j) => j.matches?.length).sort((a, b) => b.j - a.j);
  for (const j of jouees) {
    const m = findPlayerMatch(j, nom);
    if (!m) continue;
    const lignes = m.team.players.filter((p) => p.name === nom && !p.extraTime);
    return {
      buts: lignes.reduce((t, l) => t + l.buts, 0),
      passes: lignes.reduce((t, l) => t + l.passes, 0),
      pour: m.team.score,
      contre: m.opponents.score,
      journee: `J${j.j} · ${j.date}`,
    };
  }
  return null;
}

export function resultatMatch(c: Pick<ChiffresMatch, "pour" | "contre">): string | null {
  if (c.pour == null || c.contre == null) return null;
  const r = c.pour > c.contre ? "Victoire" : c.pour < c.contre ? "Défaite" : "Nul";
  return `${r} ${c.pour}–${c.contre}`;
}

export interface Identite {
  nom: string;
  poste: string;
  note: number | null;
}

export interface CalquesFiltre {
  /** La carte, ses trois calques déjà posés l'un sur l'autre. */
  carte: CanvasImageSource | null;
  /** Hauteur / largeur de la carte. */
  ratio: number;
  logo: CanvasImageSource | null;
}

export interface PolicesFiltre {
  texte: string;
  chiffres: string;
}

/* --------------------------------- Le dessin --------------------------------- */

/** 0 → 1 entre `debut` et `debut + duree`, ralenti à l'arrivée. */
function arrivee(t: number, debut: number, duree: number): number {
  const x = Math.min(1, Math.max(0, (t - debut) / duree));
  return 1 - Math.pow(1 - x, 3);
}

/** Le texte le plus grand qui tient dans `largeur`, sans dépasser `max` px. */
function taillePour(ctx: CanvasRenderingContext2D, texte: string, police: (px: number) => string, largeur: number, max: number): number {
  ctx.font = police(100);
  const l = ctx.measureText(texte).width || 1;
  return Math.min(max, (100 * largeur) / l);
}

/**
 * Le filtre, dessiné derrière le joueur. `t` : secondes depuis que le filtre
 * est apparu (il se rejoue au début de chaque prise) ; `dx`, `dy` : le
 * glissement du gyroscope, en pixels.
 */
export function dessinerFiltre(
  ctx: CanvasRenderingContext2D,
  filtre: Filtre,
  t: number,
  qui: Identite,
  chiffres: ChiffresMatch,
  c: CalquesFiltre,
  p: PolicesFiltre,
  dx: number,
  dy: number,
) {
  const W = FILM.largeur;
  const H = FILM.hauteur;
  ctx.save();
  // Le projecteur : le décor s'assombrit, le joueur (dessiné après) non.
  const a0 = arrivee(t, 0, 0.5);
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgba(0,0,0,${0.38 * a0})`;
  ctx.fillRect(0, 0, W, H);
  const fond = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.1, W / 2, H * 0.42, H * 0.75);
  fond.addColorStop(0, "rgba(0,0,0,0)");
  fond.addColorStop(1, `rgba(0,0,0,${0.45 * a0})`);
  ctx.fillStyle = fond;
  ctx.fillRect(0, 0, W, H);

  ctx.translate(dx, dy);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 24;

  if (filtre === "carte") {
    // La carte au-dessus de l'épaule, en grand, qui tourne lentement sur elle-même.
    const a = arrivee(t, 0.05, 0.8);
    const h = H * 0.5;
    const l = h / (c.ratio || 1.4);
    const cx = W / 2;
    const cy = H * 0.33 + (1 - a) * 120;
    const angle = Math.sin(t * 0.9) * 0.32;
    const sx = Math.cos(angle) * (0.9 + a * 0.1);
    ctx.globalAlpha = a;
    // La note en très grand derrière la carte.
    if (qui.note != null) {
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.font = `400 ${H * 0.42}px ${p.chiffres}`;
      ctx.fillText(String(qui.note), cx, cy + H * 0.15);
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.transform(sx, Math.sin(angle) * 0.08, 0, 1, 0, 0);
    if (c.carte) {
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 20;
      ctx.drawImage(c.carte, -l / 2, -h / 2, l, h);
    } else {
      ctx.fillStyle = "#fff";
      ctx.fillRect(-l / 2, -h / 2, l, h);
    }
    // Le reflet qui passe sur la carte quand elle tourne.
    ctx.shadowColor = "transparent";
    const r = ctx.createLinearGradient(-l / 2, -h / 2, l / 2, h / 2);
    const k = 0.5 + Math.sin(t * 0.9) * 0.45;
    r.addColorStop(Math.max(0, k - 0.12), "rgba(255,255,255,0)");
    r.addColorStop(k, "rgba(255,255,255,0.28)");
    r.addColorStop(Math.min(1, k + 0.12), "rgba(255,255,255,0)");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = r;
    ctx.fillRect(-l / 2, -h / 2, l, h);
    ctx.restore();
  }

  if (filtre === "nom") {
    // Le nom en géant, trois fois : plein au milieu, en contour au-dessus et en dessous.
    const nom = qui.nom.toLocaleUpperCase("fr-FR");
    const police = (px: number) => `400 ${px}px ${p.chiffres}`;
    const px = taillePour(ctx, nom, police, W * 0.94, H * 0.24);
    ctx.font = police(px);
    const pas = px * 0.98;
    const y0 = H * 0.4;
    for (let i = -2; i <= 2; i++) {
      const a = arrivee(t, 0.08 * Math.abs(i), 0.7);
      ctx.globalAlpha = a * (i === 0 ? 1 : 0.85 - Math.abs(i) * 0.2);
      const glisse = (1 - a) * (i % 2 === 0 ? -1 : 1) * W * 0.6 + Math.sin(t * 0.6 + i) * 10 * (i === 0 ? 0 : 1);
      const y = y0 + i * pas;
      if (i === 0) {
        ctx.fillStyle = "#fff";
        ctx.fillText(nom, W / 2 + glisse, y);
      } else {
        ctx.shadowColor = "transparent";
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#fff";
        ctx.strokeText(nom, W / 2 + glisse, y);
        ctx.shadowColor = "rgba(0,0,0,0.35)";
      }
    }
    const a = arrivee(t, 0.45, 0.6);
    ctx.globalAlpha = a;
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = `800 30px ${p.texte}`;
    const ligne = [qui.poste !== "—" ? qui.poste : null, qui.note != null ? `Note ${qui.note}` : null].filter(Boolean).join("  ·  ");
    if (ligne) ctx.fillText(ligne.toLocaleUpperCase("fr-FR"), W / 2, H * 0.88 + (1 - a) * 20);
  }

  if (filtre === "match") {
    // Le chiffre du jour en géant : les buts.
    const a = arrivee(t, 0.05, 0.7);
    const n = chiffres.buts;
    ctx.globalAlpha = a;
    ctx.fillStyle = "#fff";
    ctx.font = `400 ${H * 0.4}px ${p.chiffres}`;
    const yb = H * 0.53;
    ctx.fillText(String(n), W / 2, yb + (1 - a) * 80);
    const a1 = arrivee(t, 0.2, 0.6);
    ctx.globalAlpha = a1;
    ctx.font = `400 ${H * 0.09}px ${p.chiffres}`;
    ctx.fillText(n === 1 ? "BUT" : "BUTS", W / 2, yb + H * 0.1 + (1 - a1) * 40);
    // Au-dessus : la journée et le résultat ; les passes à côté.
    const a2 = arrivee(t, 0.4, 0.6);
    ctx.globalAlpha = a2;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = `800 30px ${p.texte}`;
    const haut = [chiffres.journee, resultatMatch(chiffres)].filter(Boolean).join("  ·  ");
    if (haut) ctx.fillText(haut.toLocaleUpperCase("fr-FR"), W / 2, H * 0.1 + (1 - a2) * 20);
    if (chiffres.passes > 0) {
      ctx.font = `800 40px ${p.texte}`;
      ctx.fillText(`+ ${chiffres.passes} ${chiffres.passes > 1 ? "PASSES" : "PASSE"}`, W / 2, H * 0.1 + 62 + (1 - a2) * 20);
    }
  }
  ctx.restore();
}

/** Par-dessus le joueur : le logo en haut, l'adresse en bas. Petit, sans gêner. */
export function dessinerSignature(ctx: CanvasRenderingContext2D, c: CalquesFiltre, p: PolicesFiltre) {
  const W = FILM.largeur;
  const H = FILM.hauteur;
  ctx.save();
  ctx.globalAlpha = 0.95;
  if (c.logo) {
    const img = c.logo as HTMLImageElement;
    const h = 30;
    const l = h * ((img.naturalWidth || 4) / (img.naturalHeight || 1));
    ctx.drawImage(c.logo, (W - l) / 2, 40, l, h);
  }
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = `800 24px ${p.texte}`;
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = 12;
  ctx.fillText("getbola.app", W / 2, H - 48);
  ctx.restore();
}

/* ------------------------------- Le détourage ------------------------------- */

const MEDIAPIPE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0";
const MODELE = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";

export interface Detoureur {
  /** Le masque du joueur (0 → 1 par pixel) pour cette image, à la taille de la source. */
  detourer(source: HTMLCanvasElement, ms: number, recevoir: (masque: Float32Array) => void): void;
  fermer(): void;
}

interface Segmenteur {
  segmentForVideo(
    source: HTMLCanvasElement,
    ms: number,
    rappel: (r: { confidenceMasks?: { getAsFloat32Array(): Float32Array }[] }) => void,
  ): void;
  close(): void;
}

/** Charge MediaPipe et le modèle (une fois par visite) ; null si impossible. */
export async function chargerDetoureur(): Promise<Detoureur | null> {
  try {
    // Un import par URL, hors du paquet de l'app : le module n'est chargé que dans « Filmer ».
    const importer = new Function("u", "return import(u)") as (u: string) => Promise<Record<string, unknown>>;
    const mp = (await importer(`${MEDIAPIPE}/vision_bundle.mjs`)) as {
      FilesetResolver: { forVisionTasks(base: string): Promise<unknown> };
      ImageSegmenter: { createFromOptions(f: unknown, o: unknown): Promise<Segmenteur> };
    };
    const fichiers = await mp.FilesetResolver.forVisionTasks(`${MEDIAPIPE}/wasm`);
    const creer = (delegate: "GPU" | "CPU") =>
      mp.ImageSegmenter.createFromOptions(fichiers, {
        baseOptions: { modelAssetPath: MODELE, delegate },
        runningMode: "VIDEO",
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
    const seg = await creer("GPU").catch(() => creer("CPU"));
    let dernier = 0;
    return {
      detourer(source, ms, recevoir) {
        // MediaPipe veut des instants strictement croissants.
        dernier = Math.max(dernier + 1, Math.round(ms));
        seg.segmentForVideo(source, dernier, (r) => {
          const m = r.confidenceMasks?.[0];
          if (m) recevoir(m.getAsFloat32Array());
        });
      },
      fermer() {
        try {
          seg.close();
        } catch {}
      },
    };
  } catch (e) {
    console.warn("[filmer] détourage indisponible", e);
    return null;
  }
}

/**
 * Le masque en alpha d'une ImageData : une rampe douce autour de 0,5 pour
 * un bord net sans escalier.
 */
export function masqueEnAlpha(masque: Float32Array, cible: ImageData) {
  const d = cible.data;
  const n = Math.min(masque.length, d.length / 4);
  for (let i = 0; i < n; i++) {
    const v = (masque[i] - 0.35) / 0.3;
    d[i * 4 + 3] = v <= 0 ? 0 : v >= 1 ? 255 : (v * v * (3 - 2 * v) * 255) | 0;
  }
}

/* ------------------------------ L'enregistrement ------------------------------ */

/** Le format que ce téléphone sait enregistrer : mp4 d'abord (Snap, Instagram, TikTok), webm sinon. */
export function formatFilm(): { mime: string; ext: string } | null {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") return null;
  if (typeof HTMLCanvasElement === "undefined" || !("captureStream" in HTMLCanvasElement.prototype)) return null;
  const choix: [string, string][] = [
    ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "mp4"],
    ["video/mp4", "mp4"],
    ["video/webm;codecs=vp9,opus", "webm"],
    ["video/webm", "webm"],
  ];
  for (const [mime, ext] of choix) if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  return null;
}
