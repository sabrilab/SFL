// Les miettes du synthétique (24/12). Un appui fort arrache au terrain des billes de caoutchouc et des brins : ils giclent du pied, à
// l'opposé de l'effort, et retombent en un tiers de seconde. Un départ lancé les jette derrière lui, un freinage devant, un changement
// d'appui de côté ; un tacle glissé en soulève tout du long, une frappe au ras du sol en décolle sous la balle.
//
// Avant, à la place : un grand cercle blanc s'ouvrait au sol à chaque accélération et à chaque charge (creerImpacts, 22/12). Rien de tel
// n'existe sur un terrain, et à la caméra du match on ne voyait que lui.
//
// Lecture seule : la vitesse des joueurs (la simulation), le pied le plus bas et le bassin (les os affichés, rendu/effets.js). Le hasard est
// celui de la vue. Un seul appel de dessin (des points), rien du tout quand il n'y a rien en l'air. Repère du jeu, comme son parent.
import * as THREE from 'three';

/**
 * n : combien en l'air au plus ; vie (s), dont s'efface à la fin ; seuil, plein (m/s²) : l'effort à partir duquel il en part, celui qui en
 * fait partir le plus ; depart : ce qu'une poussée vers l'avant y ajoute ; debit (par s) à ces deux efforts ; pied (m) : plus haut, ce pied
 * ne porte pas ; glisse : le bassin d'un corps qui glisse (m), son allure la plus lente (m/s), ce qu'il soulève (par s) ; frappe : la
 * vitesse de la balle à partir de laquelle il en part (m/s).
 */
export const MIETTES = { n: 180, vie: 0.7, efface: 0.22, seuil: 9, plein: 20, depart: 0.7, debit: [22, 110], pied: 0.075, glisse: { h: 0.42, v: 1.6, debit: 95 }, frappe: 13 };

/** (29/12) Ce qui vole selon le sol (sim/lieux.js) : a, b, ses deux couleurs (linéaires) ; k : combien de plus ; gros : la taille d'un grain. Le parquet : rien. */
const MATIERES = { herbe: { a: [0.014, 0.015, 0.016], b: [0.11, 0.17, 0.06], k: 1, gros: 1 }, sable: { a: [0.36, 0.26, 0.15], b: [0.62, 0.47, 0.3], k: 2.6, gros: 1.25 }, parquet: { a: [0, 0, 0], b: [0, 0, 0], k: 0, gros: 1 } };

const clamp = THREE.MathUtils.clamp, G = 9.81;

export function creerMiettes(parent, surface = 'herbe') {
  const S0 = MATIERES[surface] ?? MATIERES.herbe, vec = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`;
  const N = S0.k > 1 ? MIETTES.n * 2 : MIETTES.n, pos = new Float32Array(N * 3), etat = new Float32Array(N * 3), v = new Float32Array(N * 3), ne = new Float32Array(N).fill(-9), corps = [];
  const geo = new THREE.BufferGeometry(), aPos = new THREE.BufferAttribute(pos, 3), aEtat = new THREE.BufferAttribute(etat, 3);
  aPos.setUsage(THREE.DynamicDrawUsage); aEtat.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', aPos); geo.setAttribute('aEtat', aEtat);
  // (aEtat : sa taille en m, son opacité, 0 une bille noire → 1 un brin. Plus petite qu'un pixel et demi, elle garde cette taille et pâlit)
  const mat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 500 } }, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec3 aEtat; uniform float uPx; varying float vO; varying float vT;
      void main() { vec4 q = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * q;
        float px = aEtat.x * uPx / max(0.3, -q.z); gl_PointSize = max(1.5, px); vO = aEtat.y * clamp(px / 1.5, 0.3, 1.0); vT = aEtat.z; }`,
    fragmentShader: `varying float vO; varying float vT;
      void main() { vec2 p = gl_PointCoord - 0.5; if (vO < 0.01 || dot(p, p) > 0.25) discard;
        gl_FragColor = vec4(mix(${vec(S0.a)}, ${vec(S0.b)}, vT), vO);
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Points(geo, mat), D = new THREE.Vector2();
  o.frustumCulled = false; o.renderOrder = 3; o.name = 'miettes'; o.visible = false; parent.add(o);
  // (un point se mesure en pixels : ceux de la toile où il est dessiné, à la focale de la caméra)
  o.onBeforeRender = (rendu, _, camera) => { const T = rendu.getRenderTarget(); mat.uniforms.uPx.value = 0.5 * (T ? T.height : rendu.getDrawingBufferSize(D).y) * camera.projectionMatrix.elements[5]; };
  let prochaine = 0, derniere = -9, avant = -9;

  /** k miettes (une part de une, au hasard) partent de (x, z) vers (dx, dz), avec la force f (0…1). */
  function jeter(t, x, z, dx, dz, f, k, sol, large = 0.55) {
    k *= S0.k; if (!k) return;
    let n = Math.floor(k) + (Math.random() < k - Math.floor(k) ? 1 : 0);
    const a0 = Math.atan2(dx, dz);
    while (n-- > 0) {
      const i = prochaine, q = i * 3, a = a0 + (Math.random() + Math.random() - 1) * large, h = (0.5 + 1.7 * Math.random()) * (0.5 + 0.8 * f);
      prochaine = (prochaine + 1) % N; ne[i] = t; derniere = t;
      pos[q] = x + (Math.random() - 0.5) * 0.1; pos[q + 1] = sol; pos[q + 2] = z + (Math.random() - 0.5) * 0.1;
      v[q] = Math.sin(a) * h; v[q + 1] = (0.7 + 1.5 * Math.random()) * (0.55 + 0.65 * f); v[q + 2] = Math.cos(a) * h;
      etat[q] = (0.009 + 0.013 * Math.random()) * S0.gros; etat[q + 1] = 0.95; etat[q + 2] = Math.random() < 0.6 ? 0.12 * Math.random() : 0.6 + 0.4 * Math.random();
    }
  }
  return {
    objet: o,
    /** Une balle frappée au sol, à v m/s vers (vx, vz). */
    frappe(t, b, vx, vz, sol) { const s = Math.hypot(vx, vz); if (b.y < 0.2 && s > MIETTES.frappe) jeter(t, b.x, b.z, vx, vz, clamp((s - 8) / 16, 0.3, 1), 3 + 6 * clamp((s - MIETTES.frappe) / 12, 0, 1), sol, 0.9); },
    /**
     * Une image. t, dt : l'heure et le temps du jeu ; joueurs : ceux de la simulation (leur vitesse) ; pieds, bassins : ce qu'on lit des
     * corps affichés (rendu/effets.js, creerOmbres) ; sol : la hauteur de l'herbe.
     */
    maj(t, dt, joueurs, pieds, bassins, sol) {
      if (t < avant - 0.5) { ne.fill(-9); derniere = -9; corps.length = 0; } // (un nouveau match)
      avant = t;
      if (dt > 0) {
        for (let i = 0; i < pieds.length; i++) {
          const j = joueurs[i], P = pieds[i], B = bassins[i], C = (corps[i] ??= { x: 0, z: 0, ax: 0, az: 0, vu: -9 });
          if (!j || !P || !B || j.absent) { C.vu = -9; continue; }
          // (son effort : ce que sa vitesse a changé, lissé sur trois images)
          const x = j.v.x, z = j.v.z, neuf = t - C.vu > 0.2, k = 1 - Math.exp(-dt / 0.03);
          if (neuf) { C.ax = C.az = 0; } else { C.ax += ((x - C.x) / dt - C.ax) * k; C.az += ((z - C.z) / dt - C.az) * k; }
          C.x = x; C.z = z; C.vu = t;
          const s = Math.hypot(x, z), a = Math.hypot(C.ax, C.az), S = MIETTES.glisse;
          if (B.y < S.h) { if (s > S.v) jeter(t, B.x + (Math.random() - 0.5) * 0.5, B.z + (Math.random() - 0.5) * 0.5, x, z, clamp(s / 7, 0.2, 0.9), S.debit * dt * clamp(s / 5, 0.3, 1), sol, 1.6); }
          else if (P.y < MIETTES.pied) {
            // (lancé vers l'avant, le pied patine : un départ compte pour plus que sa seule accélération)
            const e = a > 90 ? 0 : a * (1 + (s > 0.3 ? MIETTES.depart * Math.max(0, (C.ax * x + C.az * z) / (s * (a + 1e-6))) : 0));
            if (e < MIETTES.seuil) continue;
            const f = clamp((e - MIETTES.seuil) / (MIETTES.plein - MIETTES.seuil), 0, 1);
            jeter(t, P.x, P.z, -C.ax, -C.az, 0.35 + 0.65 * f, (MIETTES.debit[0] + (MIETTES.debit[1] - MIETTES.debit[0]) * f) * dt, sol);
          }
        }
      }
      o.visible = t - derniere < MIETTES.vie;
      if (!o.visible) return;
      const frein = Math.exp(-1.4 * dt);
      for (let i = 0; i < N; i++) {
        const q = i * 3, age = t - ne[i];
        if (age < 0 || age >= MIETTES.vie) { etat[q + 1] = 0; continue; }
        v[q] *= frein; v[q + 2] *= frein; v[q + 1] -= G * dt;
        pos[q] += v[q] * dt; pos[q + 1] += v[q + 1] * dt; pos[q + 2] += v[q + 2] * dt;
        if (pos[q + 1] < sol) { pos[q + 1] = sol; v[q] = v[q + 1] = v[q + 2] = 0; }
        etat[q + 1] = 0.95 * Math.min(1, (MIETTES.vie - age) / MIETTES.efface);
      }
      aPos.needsUpdate = true; aEtat.needsUpdate = true;
    },
    vider() { ne.fill(-9); derniere = avant = -9; corps.length = 0; o.visible = false; },
    liberer() { geo.dispose(); mat.dispose(); o.removeFromParent(); },
  };
}
