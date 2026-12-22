// Le point de chute du ballon (22/12/2026, demande de Bola : « quand la balle, elle retombe surtout, on voit pas où elle va
// arriver »).
//
// Dès qu'un ballon monte, un anneau blanc se pose au sol là où il retombera, et un second se referme dessus : quand les deux
// se touchent, la balle arrive. On sait donc où courir, et quand. La place vient de la physique du jeu (sim/ballon.js
// pointChute : traînée, effet, barrières), refaite à chaque touche de balle ; elle glisse d'un point à l'autre, sans saut.
// Pendant qu'on charge une passe en l'air, l'anneau seul montre déjà où elle ira (j.vise, sim/gestes.js).
//
// Rien pour une frappe (elle va au but, pas au sol), ni pour un rebond de moins de 60 cm. Un seul plan, un seul appel de
// dessin : les deux traits sont calculés au pixel, donc nets à toutes les distances. Un liseré sombre les détache des lignes
// blanches. Le plan passe sous les joueurs.
import * as THREE from 'three';
import { BALLON, BX, BZ } from '../sim/constantes.js';
import { pointChute } from '../sim/ballon.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** r : le rayon de l'anneau posé (m) ; ouvre : de combien le second s'ouvre au départ ; monte : la hauteur (m) qui vaut un repère. */
export const CHUTE = { r: 0.46, ouvre: 1.05, trait: 0.055, monte: 0.6, refaire: 0.2 };

export function creerChute(parent) {
  const cote = 2 * (CHUTE.r + CHUTE.ouvre + 0.25);
  const geo = new THREE.PlaneGeometry(cote, cote).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { r0: { value: CHUTE.r }, r1: { value: 1 }, e: { value: CHUTE.trait }, o0: { value: 0 }, o1: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vP; uniform float r0, r1, e, o0, o1;
      // un trait d'épaisseur w autour du rayon r, lissé sur un pixel
      float trait(float d, float r, float w) { float a = fwidth(d) + 1e-5; return 1.0 - smoothstep(w * 0.5 - a, w * 0.5 + a, abs(d - r)); }
      void main() {
        float d = length(vP);
        float a = trait(d, r0, e) * o0, b = trait(d, r1, e * 0.72) * o1;
        float ombre = max(trait(d, r0, e + 0.07) * o0, trait(d, r1, e + 0.05) * o1) * 0.42;
        float fond = (1.0 - smoothstep(r0 - 0.06, r0, d)) * o0 * 0.13;
        float blanc = max(max(a, b), fond);
        float al = blanc + ombre * (1.0 - blanc);
        if (al < 0.004) discard;
        gl_FragColor = vec4(vec3(blanc / al), al);
      }`,
  });
  const objet = new THREE.Mesh(geo, mat);
  objet.name = 'repere_chute'; objet.position.y = 0.05; objet.renderOrder = 3; objet.visible = false; objet.frustumCulled = false;
  parent.add(objet);

  let point = null, calcule = -9, touche = null, vol = 1, force = 0, neuf = true;
  return {
    objet,
    /** l'anneau est-il montré (pour les bancs) */
    get point() { return point; },
    /**
     * Une image. M : le monde ; voulu : la partie se joue et un humain la joue ; vise : la passe en l'air qu'il charge
     * ({ x, z }) ou null ; dt : s ; k : la taille des repères (1,25 au téléphone).
     */
    maj(M, voulu, vise, dt, k = 1) {
      const b = M.balle, U = mat.uniforms;
      let but = null, reste = 1;
      if (voulu && vise) { but = vise; point = null; calcule = -9; }
      else if (voulu && b.possesseur == null && b.garde == null && !b.tir && b.filet == null && !M.hors && !M.arret) {
        // refait à chaque touche, et de temps en temps (un rebond, un corps, une barrière)
        if (touche !== b.dernierT || M.t - calcule > CHUTE.refaire || M.t < calcule || (point && M.t >= point.T)) {
          const c = pointChute(b), nouvelle = touche !== b.dernierT || !point;
          touche = b.dernierT; calcule = M.t;
          if (c && c.sommet - BALLON.R > CHUTE.monte && Math.abs(c.x) < BX + 0.3 && Math.abs(c.z) < BZ + 0.3) {
            if (nouvelle) vol = Math.max(0.35, c.t);
            point = { x: c.x, z: c.z, T: M.t + c.t };
          } else point = null;
        }
        if (point) { but = point; reste = clamp((point.T - M.t) / vol, 0, 1); }
      } else { point = null; calcule = -9; }

      const pas = 1 - Math.exp(-dt * (but ? 16 : 11));
      force += ((but ? 1 : 0) - force) * pas;
      objet.visible = force > 0.02;
      if (!objet.visible) { neuf = true; return; }
      if (but) {
        // d'un point à l'autre, il glisse ; il ne traverse pas le terrain : un nouveau point éloigné le fait naître ailleurs
        const dx = but.x - objet.position.x, dz = but.z - objet.position.z;
        if (neuf || dx * dx + dz * dz > 9) { objet.position.x = but.x; objet.position.z = but.z; force = Math.min(force, 0.25); neuf = false; }
        else { const g = 1 - Math.exp(-dt * 18); objet.position.x += dx * g; objet.position.z += dz * g; }
      }
      objet.scale.set(k, 1, k);
      U.r1.value = CHUTE.r + CHUTE.ouvre * reste;
      U.o0.value = 0.92 * force;
      U.o1.value = but && !vise ? force * (0.35 + 0.6 * (1 - reste)) : 0;
    },
    /** l'aire de jeu miroir ou la réalité augmentée ne changent rien : le plan est posé dans le repère du terrain */
    liberer() { geo.dispose(); mat.dispose(); objet.removeFromParent(); },
  };
}
