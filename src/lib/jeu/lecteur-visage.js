/**
 * Le lecteur de visage (23/12/2026, accord de Bola) : MediaPipe Face Landmarker, servi par le jeu lui-même
 * (public/jeu/visage/, licence Apache 2.0). Il repère 478 points sur une photo, sur l'appareil : la photo n'en sort pas.
 * Chargé à la demande (environ 18 Mo la première fois, puis gardé par le navigateur). S'il ne se charge pas, tout rend
 * null et l'éditeur garde sa lecture par les couleurs (avatar-photo.js).
 */
const RACINE = '/jeu/visage/', COTE = 720;
let promesse = null;

/** Commence à le charger (à l'ouverture de la caméra ou d'une photo) ; toujours le même. */
export function preparerLecteur() {
  promesse ??= (async () => {
    const adresse = new URL(RACINE + 'vision_bundle.js', window.location.origin).href;
    const { FaceLandmarker } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ adresse);
    return FaceLandmarker.createFromOptions(
      { wasmLoaderPath: RACINE + 'vision_wasm_internal.js', wasmBinaryPath: RACINE + 'vision_wasm_internal.wasm' },
      { baseOptions: { modelAssetPath: RACINE + 'visage.task', delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 1 },
    );
  })().catch(() => { promesse = null; return null; }); // une coupure de réseau : on réessaiera à la photo suivante
  return promesse;
}

/** Les 478 points du visage d'une image de W × H : { points, w, h }, ou null (pas de visage, ou pas de lecteur). */
export async function lireVisage(source, W, H) {
  const lecteur = await preparerLecteur(); if (!lecteur) return null;
  const k = Math.min(1, COTE / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, c.width, c.height);
  try { const points = lecteur.detect(c).faceLandmarks?.[0]; return points?.length >= 478 ? { points, w: W, h: H } : null; } catch { return null; }
}

/** Le cadre carré où ce visage est posé dans GUIDE (avatar-photo.js) : les yeux et le menton donnent l'échelle. */
export function cadreDuVisage({ points: p, w, h }, GUIDE) {
  const yeux = ((p[468].y + p[473].y) / 2) * h, menton = p[152].y * h, taille = (menton - yeux) / 1.3 / GUIDE.ry, x = ((p[234].x + p[454].x) / 2) * w;
  return { x: x - GUIDE.cx * taille, y: menton - (GUIDE.cy + GUIDE.ry) * taille, taille };
}
