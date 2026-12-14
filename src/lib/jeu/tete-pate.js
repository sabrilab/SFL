// Les têtes « pâte à modeler » des joueurs de Bola 27 (14/12/2026, Sabri : « couper la tête du modèle et faire des
// joueurs différents […] pas des visages réalistes, un truc en mode pâte à modeler, comme sur la fiche Bola 27 »).
//
// Une tête stylisée entièrement décrite par une APPARENCE : un petit objet de nombres et de choix (peau, forme du
// visage, cheveux, barbe, sourcils, carrure, taille). Deux usages :
//   - aujourd'hui, tirerApparence(rng) en tire une au hasard pour chaque joueur du match ;
//   - demain, une API (un modèle de vision, Haiku par exemple) lira la photo d'un joueur et renverra ce même objet :
//     SCHEMA_APPARENCE le décrit champ par champ, normaliserApparence remet toute réponse dans les bornes. Rien d'autre
//     à changer : creerMatch({ apparences }) pose la tête et le corps.
//
// Aucune photo, aucune texture, aucun téléchargement : une seule géométrie par tête (crâne, oreilles, nez, yeux,
// sourcils, bouche, cheveux, barbe fusionnés, couleurs aux sommets), donc un seul appel de dessin par joueur.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { matiere } from './rendu/materiaux.js';

export const PEAUX = ['#f2cfb4', '#e3b48f', '#c98f67', '#a8704a', '#7d4e30', '#55331f'];
export const TEINTES_CHEVEUX = ['#0d0b0a', '#1e1611', '#3a2616', '#6b4423', '#b8925a', '#8d8d8a'];
export const COIFFURES = ['rase', 'court', 'degrade', 'boucle', 'afro', 'long'];
export const BARBES = ['aucune', 'ombre', 'courte', 'pleine', 'bouc'];

/**
 * Le schéma d'une apparence : ce qu'une API doit renvoyer pour un joueur (JSON). Les nombres sont bornés, les choix
 * sont des index ou des noms des listes ci-dessus.
 */
export const SCHEMA_APPARENCE = {
  peau: { type: 'index', de: PEAUX, sens: 'teinte de peau, de la plus claire (0) à la plus foncée (5)' },
  cheveux: { type: 'choix', de: COIFFURES, sens: 'coiffure : rasé, court, dégradé (court sur les côtés, plus haut dessus), bouclé, afro, long bouclé' },
  teinteCheveux: { type: 'index', de: TEINTES_CHEVEUX, sens: 'noir, brun foncé, châtain, châtain clair, blond, gris' },
  barbe: { type: 'choix', de: BARBES, sens: 'aucune, ombre de barbe, barbe courte, barbe pleine, bouc et moustache' },
  visage: { type: 'nombre', min: -1, max: 1, sens: 'forme du visage : −1 fin et allongé, 1 large et rond' },
  machoire: { type: 'nombre', min: -1, max: 1, sens: 'mâchoire : −1 menton pointu, 1 mâchoire carrée' },
  nez: { type: 'nombre', min: -1, max: 1, sens: 'nez : −1 petit et fin, 1 fort et large' },
  sourcils: { type: 'nombre', min: -1, max: 1, sens: 'sourcils : −1 fins, 1 épais' },
  oreilles: { type: 'nombre', min: -1, max: 1, sens: 'oreilles : −1 petites et collées, 1 grandes et décollées' },
  taille: { type: 'nombre', min: -1, max: 1, sens: 'taille du joueur : −1 petit (1,71 m), 0 moyen (1,80 m), 1 grand (1,91 m)' },
  carrure: { type: 'nombre', min: -1, max: 1, sens: 'carrure : −1 fin, 0 normal, 1 costaud (épaules, bras et cuisses)' },
};

const borne = (v, a, b, d = 0) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);
/** Remet une apparence (venue d'une API, d'un fichier, d'un tirage) dans les bornes du schéma. */
export function normaliserApparence(a = {}) {
  const choix = (v, liste, d = 0) => { const i = typeof v === 'string' ? liste.indexOf(v) : Math.round(+v); return i >= 0 && i < liste.length ? i : d; };
  return {
    peau: choix(a.peau, PEAUX, 2), cheveux: COIFFURES[choix(a.cheveux, COIFFURES, 1)], teinteCheveux: choix(a.teinteCheveux, TEINTES_CHEVEUX, 0),
    barbe: BARBES[choix(a.barbe, BARBES, 0)],
    visage: borne(a.visage, -1, 1), machoire: borne(a.machoire, -1, 1), nez: borne(a.nez, -1, 1), sourcils: borne(a.sourcils, -1, 1),
    oreilles: borne(a.oreilles, -1, 1), taille: borne(a.taille, -1, 1), carrure: borne(a.carrure, -1, 1),
  };
}

/** Un générateur de hasard à graine (mulberry32) : le même joueur a la même tête d'un appareil à l'autre. */
export function hasard(graine) {
  let s = graine >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Tire une apparence au hasard (r : un générateur de [0, 1[). Les corps varient peu : « pas trop différents ». */
export function tirerApparence(r = Math.random) {
  const u = () => r() * 2 - 1, doux = () => (r() + r() + r()) / 1.5 - 1; // doux : resserré autour de 0
  const peau = Math.floor(r() * PEAUX.length);
  // des cheveux foncés le plus souvent ; les teintes claires surtout sur les peaux claires
  const t = r(), teinteCheveux = t < 0.5 ? 0 : t < 0.78 ? 1 : t < 0.9 ? 2 : peau <= 2 ? (t < 0.96 ? 3 : 4) : 1;
  const c = r(), cheveux = COIFFURES[c < 0.14 ? 0 : c < 0.4 ? 1 : c < 0.62 ? 2 : c < 0.82 ? 3 : c < 0.92 ? 4 : 5];
  const b = r(), barbe = BARBES[b < 0.28 ? 0 : b < 0.48 ? 1 : b < 0.72 ? 2 : b < 0.9 ? 3 : 4];
  return normaliserApparence({ peau, cheveux, teinteCheveux, barbe, visage: u(), machoire: u(), nez: u(), sourcils: u(), oreilles: doux(), taille: doux(), carrure: doux() });
}

// ── la géométrie ──
const coul = (geo, c) => {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo.index ? geo.toNonIndexed() : geo;
};
const boule = (r, x, y, z, sx = 1, sy = 1, sz = 1, fin = 10) => { const g = new THREE.SphereGeometry(r, fin, Math.max(4, Math.round(fin * 0.7))); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };

/**
 * La tête d'une apparence : un THREE.Mesh d'un rayon de crâne de 1 (l'appelant le met à l'échelle), le menton vers −y,
 * le visage vers +z, l'origine à la base du crâne (là où il se pose sur le cou). fin : false sur téléphone (moins de
 * triangles : environ 2 500 au lieu de 6 000).
 */
export function creerTetePate(apparence, { fin = true } = {}) {
  const A = normaliserApparence(apparence);
  const peau = new THREE.Color(PEAUX[A.peau]), poil = new THREE.Color(TEINTES_CHEVEUX[A.teinteCheveux]);
  const ombre = peau.clone().lerp(poil, 0.42);      // l'ombre de barbe, le crâne rasé
  const levre = peau.clone().multiply(new THREE.Color(0.86, 0.62, 0.6));
  const seg = fin ? 28 : 18;
  // la forme du visage : la largeur du crâne, et la mâchoire qui se resserre sous les pommettes
  const L = 0.9 + 0.07 * A.visage, Hc = 1.13 - 0.05 * A.visage, P = 0.98;
  const serre = 0.3 - 0.11 * A.machoire;            // de combien le bas du visage se resserre
  const modeler = (g, gonfle = 1) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const bas = THREE.MathUtils.smoothstep(-y, 0.05, 0.95);
      x *= L * (1 - serre * bas) * gonfle; z *= P * (1 - 0.1 * bas) * gonfle; y *= Hc * gonfle;
      // le menton un peu en avant, la nuque plus plate
      if (z > 0) z += 0.1 * bas * (1 - Math.min(1, Math.abs(x) * 1.6));
      p.setXYZ(i, x, y, z);
    }
    return g;
  };
  const pieces = [];
  const ajouter = (g, c) => pieces.push(coul(g, c));
  ajouter(modeler(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75))), peau);
  // le cou (un cylindre qui descend dans le col du maillot)
  { const g = new THREE.CylinderGeometry(0.46, 0.52, 0.9, fin ? 16 : 10, 1, true); g.translate(0, -1.25, -0.12); ajouter(g, peau); }
  // les oreilles
  { const t = 0.2 + 0.05 * A.oreilles, dehors = 0.05 + 0.06 * Math.max(0, A.oreilles);
    for (const s of [-1, 1]) ajouter(boule(t, s * (L * 0.93 + dehors), -0.05, -0.08, 0.45, 1.15, 0.8, fin ? 10 : 7), peau.clone().multiplyScalar(0.94)); }
  // le nez : une arête et un bout rond
  { const t = 0.16 + 0.05 * A.nez, c = peau.clone().multiplyScalar(0.96);
    ajouter(boule(t, 0, -0.24, P * 0.99, 0.95 + 0.25 * Math.max(0, A.nez), 0.85, 1.0, fin ? 10 : 7), c);
    ajouter(boule(0.11, 0, -0.02, P * 0.93, 0.8, 2.0, 0.8, fin ? 8 : 6), peau); }
  // les yeux : grands et écartés (le trait du style), le blanc, l'iris sombre, un reflet
  const ex = 0.36 * L / 0.9;
  for (const s of [-1, 1]) {
    ajouter(boule(0.175, s * ex, 0.06, P * 0.8, 1.15, 0.95, 0.55, fin ? 12 : 8), new THREE.Color(0.95, 0.94, 0.92));
    ajouter(boule(0.105, s * ex * 0.97, 0.045, P * 0.875, 1, 1, 0.5, fin ? 10 : 7), new THREE.Color(0.1, 0.065, 0.045));
    if (fin) ajouter(boule(0.03, s * ex * 0.97 + 0.04, 0.09, P * 0.925, 1, 1, 0.5, 6), new THREE.Color(1, 1, 1));
    // le sourcil : une barrette épaisse posée sur l'arcade, qui descend vers le nez
    const g = new THREE.CapsuleGeometry(0.045 + 0.022 * (A.sourcils + 1), 0.26, 3, fin ? 8 : 5);
    g.rotateZ(Math.PI / 2 + s * 0.2); g.scale(1, 1, 0.75); g.translate(s * ex * 1.02, 0.33, P * 0.84);
    ajouter(g, poil.clone().lerp(peau, 0.08));
  }
  // les pommettes : deux rondeurs douces qui donnent du modelé au visage
  for (const s of [-1, 1]) ajouter(boule(0.3, s * 0.42 * L / 0.9, -0.22, P * 0.62, 1, 0.8, 0.7, fin ? 10 : 7), peau);
  // la bouche : un trait sombre et, dessous, la lèvre
  { const g = new THREE.CapsuleGeometry(0.028, 0.34, 2, fin ? 8 : 5); g.rotateZ(Math.PI / 2); g.scale(1, 1, 0.6); g.translate(0, -0.54, P * 0.9); ajouter(g, levre.clone().multiplyScalar(0.55)); }
  ajouter(boule(0.17, 0, -0.62, P * 0.86, 1.15, 0.32, 0.5, fin ? 10 : 7), levre);

  // les cheveux
  const calotte = (r, bas, bascule, c, gonfle = 1) => {
    const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.6), 0, Math.PI * 2, 0, bas);
    g.rotateX(bascule); ajouter(modeler(g, gonfle), c);
  };
  const boucles = (n, r0, zone, eloigne, c) => {
    const rr = hasard(1000 + A.peau * 97 + COIFFURES.indexOf(A.cheveux) * 31 + Math.round((A.visage + 1) * 50));
    for (let i = 0; i < n; i++) {
      // sur le dessus et l'arrière du crâne (zone : jusqu'où ça descend), jamais sur le visage
      const th = Math.acos(1 - rr() * zone), ph = rr() * Math.PI * 2;
      let x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph);
      const yb = y * Math.cos(-0.5) - z * Math.sin(-0.5), zb = y * Math.sin(-0.5) + z * Math.cos(-0.5); y = yb; z = zb;
      if (z > 0.55 && y < 0.62) { i--; continue; }
      const r = r0 * (0.8 + 0.45 * rr());
      ajouter(boule(r, x * L * eloigne, y * Hc * eloigne, z * P * eloigne, 1, 1, 1, fin ? 8 : 6), c.clone().multiplyScalar(0.85 + 0.3 * rr()));
    }
  };
  if (A.cheveux === 'rase') calotte(1.012, 1.6, -0.5, ombre);
  else if (A.cheveux === 'court') calotte(1.055, 1.62, -0.5, poil);
  else if (A.cheveux === 'degrade') {
    calotte(1.015, 1.66, -0.5, ombre);
    calotte(1.07, 1.02, -0.3, poil);
  } else if (A.cheveux === 'boucle') { calotte(1.03, 1.6, -0.5, poil); boucles(fin ? 46 : 26, 0.2, 0.95, 1.02, poil); }
  else if (A.cheveux === 'afro') { calotte(1.03, 1.6, -0.5, poil); boucles(fin ? 70 : 38, 0.3, 1.0, 1.18, poil); }
  else { calotte(1.03, 1.62, -0.5, poil); boucles(fin ? 60 : 34, 0.24, 1.25, 1.08, poil); }

  // la barbe : une coque sur le bas du visage, qui suit la mâchoire
  const coque = (r, haut, c, gonfle) => {
    const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.5), Math.PI * 0.08, Math.PI * 0.84, haut, Math.PI - haut - 0.25);
    ajouter(modeler(g, gonfle), c); // (phi de 0,08 π à 0,92 π : centré sur le visage, +z)
  };
  const moustache = (c) => { const g = new THREE.CapsuleGeometry(0.05, 0.3, 2, fin ? 8 : 5); g.rotateZ(Math.PI / 2); g.scale(1, 1, 0.6); g.translate(0, -0.42, P * 0.93); ajouter(g, c); };
  if (A.barbe === 'ombre') coque(1.006, 1.78, ombre, 1);
  else if (A.barbe === 'courte') { coque(1.02, 1.74, poil.clone().lerp(peau, 0.16), 1); moustache(poil.clone().lerp(peau, 0.16)); }
  else if (A.barbe === 'pleine') { coque(1.06, 1.68, poil, 1.03); moustache(poil); ajouter(boule(0.3, 0, -0.88 * Hc, P * 0.66, 1.2, 0.7, 0.9, fin ? 10 : 7), poil); }
  else if (A.barbe === 'bouc') { moustache(poil); ajouter(boule(0.2, 0, -0.8 * Hc, P * 0.8, 1.1, 0.8, 0.7, fin ? 10 : 7), poil); }

  const geo = mergeGeometries(pieces, false);
  for (const p of pieces) p.dispose();
  // l'origine à la base du crâne
  geo.translate(0, Hc * 0.8, 0.05);
  // (les normales lisses des boules d'origine sont gardées : recalculées par face, la tête serait à facettes)
  const mat = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0 }), 'peau');
  mat.roughness = 0.72; // de la pâte : mate, sans éclat de vernis
  const tete = new THREE.Mesh(geo, mat);
  tete.name = 'tete_pate'; tete.castShadow = false; tete.frustumCulled = false;
  tete.userData.apparence = A;
  tete.userData.dispose = () => { geo.dispose(); mat.dispose(); };
  return tete;
}

/** La taille (facteur sur 1,80 m) et la carrure (largeur, épaisseur) du corps d'une apparence. */
export function corpsDe(apparence) {
  const A = normaliserApparence(apparence);
  return {
    taille: 1 + (A.taille >= 0 ? 0.06 : 0.05) * A.taille,              // de 1,71 m à 1,91 m
    largeur: 1 + (A.carrure >= 0 ? 0.11 : 0.07) * A.carrure,           // les épaules
    epaisseur: 1 + (A.carrure >= 0 ? 0.13 : 0.06) * A.carrure,         // le buste, les bras, les cuisses
    peau: new THREE.Color(PEAUX[A.peau]),
  };
}
