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
// d'un seul tenant). uPli : la rotation qui ramène le cou à sa place (repère de la tête, posée à chaque image par
// personnage.js majTete). Et le bas du cou ne suit pas l'os du cou jusqu'au bout : à la base (uBase), il reste dans l'axe du
// buste (uBuste) ; sans cela, tête baissée, le bas de la nuque sortait du col par derrière.
const PLI = `
uniform vec4 uPli, uBuste; uniform vec3 uBase;
vec4 part( vec4 q, float w ) { return normalize( vec4( q.xyz * w, mix( 1.0, q.w, w ) ) ); }
vec4 quatPli( vec3 p ) { return part( uPli, smoothstep( 0.4, -0.18, p.y + 0.55 * p.z ) * smoothstep( 0.62, 0.3, p.y ) ); }
vec4 quatBuste( vec3 p ) { return part( uBuste, smoothstep( uBase.y + 0.62, uBase.y + 0.05, p.y ) ); }
vec3 plier( vec3 v, vec4 q ) { return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }`;
/** Fait plier le cou d'une matière de tête (kit, maison ou Tripo) ; pli : { tete, buste, base }, trois uniformes partagés par ses pièces. */
export function plierCou(m, pli) {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey?.() ?? '';
  m.onBeforeCompile = (s, r) => {
    avant?.call(m, s, r);
    s.uniforms.uPli = pli.tete; s.uniforms.uBuste = pli.buste; s.uniforms.uBase = pli.base;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${PLI}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = plier( plier( objectNormal, quatBuste( position ) ), quatPli( position ) );')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed = plier( plier( transformed - uBase, quatBuste( position ) ) + uBase, quatPli( position ) );');
  };
  m.customProgramCacheKey = () => `${cle}|bola-cou-v4`;
  m.needsUpdate = true;
  return m;
}
