// La visée d'un coup franc (24/12/2026, Bola : « que les tirs soient mieux gérables et plus satisfaisants », « un jeu triple A »).
//
// Le tireur prêt, un mur devant lui, la course de sa frappe se dessine en l'air, en pointillé, de la balle au but, et un anneau se pose là où elle
// passera la ligne. Le stick (ou le doigt, sur Tir) la mène d'un poteau à l'autre ; la jauge la fait passer sous le mur, par-dessus, puis
// au-dessus de la barre. C'est la vraie frappe, sans le hasard du pied (sim/gestes.js, apercuTir) : ce qu'on voit est ce qui part, à ce que la
// précision du tireur y met près. Au lâcher, elle s'efface.
//
// (25/12, à côté de FC Mobile) Au corner, la même course, de la balle à celui à qui le centre va : le stick passe d'un partenaire à l'autre, le bouton
// la tend ou la lève. Elle reste pendant qu'il lève le bras et s'élance.
//
// Un seul appel de dessin pour les points, un pour l'anneau ; la course n'est refaite que si la visée a bougé.
import * as THREE from 'three';
import { BUT_DL, BUT_H } from '../sim/constantes.js';
import { apercuCentre, apercuTir, estFrappe } from '../sim/gestes.js';
import { viserMur } from '../sim/mur.js';

/** pas : d'un point au suivant (m) ; file : ils glissent vers le but à tant (m/s) ; r : leur rayon, et au moins tant de pixels ; anneau : son rayon (m) ; calme : sa force avant qu'il appuie. */
export const VISEE = { pas: 0.62, file: 1.15, r: 0.047, px: 1.5, anneau: 0.19, max: 40, calme: 0.62 };

/** parent : le groupe du terrain (repère du jeu : x en largeur, y la hauteur, z en longueur). */
export function creerVisee(parent) {
  const N = VISEE.max, pos = new Float32Array(N * 3), op = new Float32Array(N), course = Array.from({ length: 64 }, () => ({ x: 0, y: 0, z: 0, s: 0 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('op', new THREE.BufferAttribute(op, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { k: { value: 500 }, mini: { value: 3 }, force: { value: 0 } },
    vertexShader: `attribute float op; uniform float k, mini, force; varying float vO, vB;
      void main() { vec4 q = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * q;
        float d = max(mini, k * ${(2 * VISEE.r).toFixed(3)} / max(0.1, -q.z)); gl_PointSize = d * 1.7; vB = 1.0 / 1.7; vO = op * force; }`,
    // (un liseré sombre les détache du ciel et des maillots blancs)
    fragmentShader: `varying float vO, vB;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = fwidth(d) + 1e-4;
        float blanc = 1.0 - smoothstep(vB - a, vB + a, d), ombre = (1.0 - smoothstep(vB, 1.0, d)) * 0.4;
        float al = blanc + ombre * (1.0 - blanc); if (al * vO < 0.01) discard; gl_FragColor = vec4(vec3(blanc / al), al * vO); }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'visee_course'; points.frustumCulled = false; points.renderOrder = 5; points.visible = false;
  const cote = 2 * (VISEE.anneau + 0.12);
  const geoA = new THREE.PlaneGeometry(cote, cote); // (dans le plan du but)
  const matA = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { r: { value: VISEE.anneau }, force: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float r, force;
      float trait(float d, float q, float w) { float a = fwidth(d) + 1e-5; return 1.0 - smoothstep(w * 0.5 - a, w * 0.5 + a, abs(d - q)); }
      void main() { float d = length(vP), a = trait(d, r, 0.055), c = 1.0 - smoothstep(0.03, 0.03 + fwidth(d) * 1.5, d);
        float blanc = max(a, c), ombre = max(trait(d, r, 0.12) * 0.45, (1.0 - smoothstep(r - 0.04, r, d)) * 0.16);
        float al = blanc + ombre * (1.0 - blanc); if (al * force < 0.01) discard; gl_FragColor = vec4(vec3(blanc / al), al * force); }`,
  });
  const anneau = new THREE.Mesh(geoA, matA);
  anneau.name = 'visee_but'; anneau.frustumCulled = false; anneau.renderOrder = 6; anneau.visible = false;
  parent.add(points, anneau);

  let force = 0, n = 0, L = 0, phase = 0, cle = '', dehors = 0, attend = false, parti = null, auCoin = false;
  const essai = { type: 'frappe', humain: true, charge: true, bref: true, x: null, ras: false, y: undefined }, CENTRE = { type: 'centre', humain: true, charge: true, bref: true };
  const provisoire = (M) => { essai.type = 'frappe'; essai.x = null; essai.ras = false; essai.y = undefined; viserMur(M, essai); return essai; };
  const refaire = (M, j, S) => {
    n = (M.arret.places ? apercuCentre : apercuTir)(M, j, S, M.arret.c === 1 ? 1 : 0, course);
    L = 0; course[0].s = 0;
    for (let i = 1; i < n; i++) { const a = course[i - 1], b = course[i]; L += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); b.s = L; }
  };
  return {
    objets: [points, anneau],
    /** Est-elle à l'écran ? (la flèche au sol s'efface devant elle) */
    get montre() { return force > 0.02; },
    /** Une image. j : le tireur que tient un humain de cet écran, ou null ; dt : s ; vue : { hauteur (px réels), tan (demi-angle vertical), dpr }. */
    maj(M, j, dt, vue, reduit) {
      const A = M.arret, coin = !!A?.places, la = j && A && (coin || (M.mur && A.part == null)) && A.tireur === j.i && A.pret != null;
      // (avant qu'il appuie : la frappe, ou le centre, qui partirait sur un appui bref, moins marquée ; au corner, une fois parti, ce qu'il a choisi)
      const S = !la ? null : A.spec ?? A.lance ?? (A.part != null ? parti : coin ? CENTRE : provisoire(M)), on = !!S && (coin || (estFrappe(S.type) && S.type !== 'lobFrappe'));
      parti = coin ? S : null; if (A) auCoin = coin;
      if (on) {
        const c = `${S.type}${S.ras ? 1 : 0}${S.bref ? 1 : 0}${S.tendu ? 1 : 0}${S.haut ? 1 : 0}|${Math.round((S.x ?? 0) * 50)}|${Math.round((S.y ?? 0) * 50)}|${Math.round((S.pCharge ?? 0) * 60)}|${A.x}|${A.z}|${coin ? A.qui : ''}`;
        // (elle est refaite tant que la visée bouge ; sur un appareil lent, une image sur deux)
        if (c !== cle && !attend) { const t0 = performance.now(); cle = c; refaire(M, j, S); attend = performance.now() - t0 > 3; } else attend = false;
      } else cle = '';
      force += ((!on ? 0 : A.spec || A.part != null ? 1 : VISEE.calme) - force) * (1 - Math.exp(-dt * 12));
      points.visible = force > 0.02 && n > 1; anneau.visible = points.visible && !auCoin;
      if (!points.visible) return;
      if (!reduit) phase = (phase + (dt * VISEE.file) / VISEE.pas) % 1;
      // les points, à égale distance sur la course : ils naissent de la balle et s'effacent dans l'anneau
      let i = 1, k = 0;
      for (let s = VISEE.pas * (0.35 + phase); s < L && k < N; s += VISEE.pas, k++) {
        while (i < n - 1 && course[i].s < s) i++;
        const a = course[i - 1], b = course[i], u = (s - a.s) / Math.max(1e-6, b.s - a.s), x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, z = a.z + (b.z - a.z) * u;
        pos[3 * k] = x; pos[3 * k + 1] = y; pos[3 * k + 2] = z;
        op[k] = Math.min(1, s / 0.9) * Math.min(1, (L - s) / 0.5) * 0.95;
      }
      geo.setDrawRange(0, k); geo.attributes.position.needsUpdate = true; geo.attributes.op.needsUpdate = true;
      const f = course[n - 1];
      anneau.position.set(f.x, f.y, f.z);
      dehors += ((Math.abs(f.x) > BUT_DL || f.y > BUT_H ? 1 : 0) - dehors) * (1 - Math.exp(-dt * 14));
      mat.uniforms.k.value = (vue.hauteur / 2) / vue.tan; mat.uniforms.mini.value = 2 * VISEE.px * vue.dpr;
      mat.uniforms.force.value = force * (1 - 0.45 * dehors); matA.uniforms.force.value = force * (1 - 0.55 * dehors);
    },
    liberer() { geo.dispose(); mat.dispose(); geoA.dispose(); matA.dispose(); points.removeFromParent(); anneau.removeFromParent(); },
  };
}
