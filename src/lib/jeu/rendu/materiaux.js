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
// La tête tourne sur l'os de la tête, le bas du cou reste dans le col : chaque point du cou dit à quoi il tient (aCou, cou.js),
// au buste (x) ou à la nuque (y), le reste à la tête ; les deux matrices ramènent sa place, posées à chaque image par
// personnage.js majTete. Et sa peau rejoint celle du corps vers le bas (aCou.z), la teinte du V du maillot.
const PLI = `
attribute vec3 aCou; uniform mat4 uBuste, uNuque; varying float vCou;
mat4 pliCou() { float t = 1.0 - aCou.x - aCou.y; return uBuste * aCou.x + uNuque * aCou.y + mat4( t, 0.0, 0.0, 0.0, 0.0, t, 0.0, 0.0, 0.0, 0.0, t, 0.0, 0.0, 0.0, 0.0, t ); }`;
/** Fait plier le cou d'une matière de tête (kit, maison ou Tripo) ; pli : { buste, nuque (matrices), peau (la teinte du corps) }, trois uniformes propres au joueur. */
export function plierCou(m, pli) {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey?.() ?? '';
  m.onBeforeCompile = (s, r) => {
    avant?.call(m, s, r);
    s.uniforms.uBuste = pli.buste; s.uniforms.uNuque = pli.nuque; s.uniforms.uPeauCorps = pli.peau;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${PLI}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tmat4 mCou = pliCou(); vCou = aCou.z; objectNormal = normalize( mat3( mCou ) * objectNormal );')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed = ( mCou * vec4( transformed, 1.0 ) ).xyz;');
    // (nu, 23/12 : sur la gorge sculptée, joueur-sculpte.js) l'ombre du menton s'efface vers le bas : la peau de la gorge, elle, ne l'a pas
    if (pli.nu) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tvCiel = mix( vCiel, 0.94, aCou.z );\n\t#ifdef LAMPES_JEU\n\tvLampes = mix( vLampes, vec4( 1.0 ), aCou.z );\n\t#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCou; uniform vec3 uPeauCorps;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, uPeauCorps, vCou );');
  };
  m.customProgramCacheKey = () => `${cle}|bola-cou-v6${pli.nu ? 'n' : ''}`;
  m.needsUpdate = true;
  return m;
}
