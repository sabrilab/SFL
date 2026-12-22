// Les matières des joueurs (bola-app#26, lot 4 ; refaites le 22/12) : le footballeur Ch38 garde ses textures et sa tenue
// teintée par le code (personnage.js, habiller : maillot noir ou blanc, TOUJOURS par la couleur du code) ; ici, on dit ce
// qu'est chaque pièce, et rendu/lumiere.js la fait prendre la lumière.
//
//   tissu    : mat, un duvet au bord ; un maillot noir n'est pas un trou noir, un blanc n'éblouit pas.
//   peau     : la lumière passe un peu l'ombre, en rouge ; des reflets larges et doux.
//   cheveux  : mats, le bord éclairé par derrière.
//   oeil     : lisse, un point de lumière dans le regard.
//   crampons : du synthétique satiné.
//   ballon   : un cuir satiné.
import { eclairer } from './lumiere.js';

export const MATIERES = {
  tissu: { roughness: 0.84 },
  peau: { roughness: 0.5 },
  cheveux: { roughness: 0.68 },
  oeil: { roughness: 0.2 },
  crampons: { roughness: 0.42 },
  ballon: { roughness: 0.46 },
};

/** Pose la matière `genre` sur un MeshStandardMaterial (cloné par l'appelant) ; tete : un morceau d'une tête posée sur le corps. */
export function matiere(m, genre, { tete = false } = {}) {
  const M = MATIERES[genre];
  if (!M || !m.isMeshStandardMaterial) return m;
  m.roughness = M.roughness; m.metalness = 0; m.envMapIntensity = 0.45; // (l'intensité ne sert qu'aux scènes éclairées par three)
  return eclairer(m, genre, { tete });
}

// ── le cou qui plie (22/12) ──
// La tête tourne sur l'os de la tête, le bas du cou reste dans le col : les sommets du cou suivent d'autant moins la tête
// qu'ils sont bas et en arrière (le menton, bas lui aussi mais en avant, suit la tête ; le maillage de la tête et du cou est
// d'un seul tenant, coupé 3 cm sous la base du crâne). uPli : la rotation qui ramène le cou à sa place (repère de la
// tête, posée à chaque image par personnage.js majTete).
const PLI = `
uniform vec4 uPli;
vec4 quatPli( vec3 p ) { float w = smoothstep( 0.24, -0.08, p.y + 0.55 * p.z ) * smoothstep( 0.5, 0.3, p.y ); return normalize( vec4( uPli.xyz * w, mix( 1.0, uPli.w, w ) ) ); }
vec3 plier( vec3 v, vec4 q ) { return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }`;
/** Fait plier le cou d'une matière de tête (kit, maison ou Tripo) ; pli : { value: Vector4 }, partagé par ses pièces. */
export function plierCou(m, pli) {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey?.() ?? '';
  m.onBeforeCompile = (s, r) => {
    avant?.call(m, s, r);
    s.uniforms.uPli = pli;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${PLI}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = plier( objectNormal, quatPli( position ) );')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed = plier( transformed, quatPli( position ) );');
  };
  m.customProgramCacheKey = () => `${cle}|bola-cou-v2`;
  m.needsUpdate = true;
  return m;
}
