// Les yeux sur la balle (23/12/2026, « une grosse passe globale de naturalité, d'humain »). Un footballeur ne quitte presque jamais la
// balle des yeux, et c'est ce qu'on lit d'abord sur lui. Jusqu'ici la tête tournait d'un angle ajouté à la capture : comme chaque
// allure porte la tête à sa façon, les visages pointaient 10 à 15° au-dessus de la balle, et de 11 à 19° à côté. Ici le visage est
// posé sur ce qu'il regarde, d'après son orientation dans la pose de liaison (comme rendu/pose.js et rendu/regard.js).
//
//   · La tête vit dans le monde, pas dans le corps. Le corps qui pivote ne l'emporte pas : dans un demi-tour, les yeux restent sur la balle
//     et les épaules viennent dessous. Elle suit une balle qui passe sans prendre de retard ; quand elle change de cible, elle y va en
//     un quart de seconde, partie et arrivée douces.
//   · Les yeux font une part du chemin : la tête ne plonge pas à la verticale sur la balle au pied (34° au plus), la nuque résiste de côté
//     (76° au plus), et au-delà de 38° les épaules s'ouvrent un peu pour l'aider.
//   · La balle dans son dos, en courant : il jette un œil par-dessus l'épaule, puis regarde où il court, puis recommence. Si elle vient à
//     lui, il ne la lâche plus.
//   · Il garde les yeux presque à l'horizontale quand le corps s'incline : la moitié de sa pente dans un virage (31/12 : elle restait droite sur
//     un corps couché, une tête de pantin ; elan.js, PENTES.tete) ; sa démarche (demarche.js) penche sa tête d'un rien.
//   · (26/12) La nuque part des épaules, pas de là où il va : un corps qui tourne vite traîne jusqu'à 60° derrière son cap, et la tête,
//     bornée depuis le cap seul, se retrouvait à 95 ou 119° du buste, dans son dos. Elle ne va plus au-delà de 80° du buste affiché.
//
// Rendu seulement : la simulation n'en sait rien. Le tirage des coups d'œil est à lui (sa graine) : deux films du même match se ressemblent.
import * as THREE from 'three';

const DEG = Math.PI / 180, TAU = 2 * Math.PI;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), mele = (a, b, k) => a + (b - a) * k;
const lisse = (x) => { const u = borne(x, 0, 1); return u * u * (3 - 2 * u); };
const tour = (a) => { let r = (a + Math.PI) % TAU; if (r < 0) r += TAU; return r - Math.PI; };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/** De combien le visage se baisse (rad) pour une balle à la hauteur y et à la distance d (m) : les yeux font le reste. haut : les siens. */
export function baisser(y, d, haut = 1.6) {
  const p = Math.atan2(haut - y, Math.max(0.35, d));
  return p > 0 ? 34 * DEG * Math.tanh(p / (40 * DEG)) : 45 * DEG * Math.tanh(p / (50 * DEG));
}
/** De combien il se tourne (rad, vu de son cap) pour voir à l'angle m (≥ 0) : la nuque résiste passé 48°. */
const cou = (m) => (m < 48 * DEG ? m : 48 * DEG + 28 * DEG * Math.tanh((m - 48 * DEG) / (28 * DEG)));
/** (26/12) La même butée, depuis le buste affiché (rad, ≥ 0) : libre jusqu'à 56°, jamais plus de 80°. */
export const nuque = (m) => (m < 56 * DEG ? m : 56 * DEG + 24 * DEG * Math.tanh((m - 56 * DEG) / (24 * DEG)));

/** Les yeux d'un joueur ; graine : un nombre à lui. null sans nuque ni tête. */
export function creerYeux(perso, graine = 1) {
  const B = perso.rig?.bones, T = B?.get('head'), N = B?.get('neck'), D = B?.get('spine2') ?? B?.get('spine1');
  if (!T || !N || !D) return null;
  let g = (Math.imul(graine, 48271) >>> 0) % 2147483647 || 1; const de = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const E = { x: null, v: 0, c: 0, vc: 0, p: 0, vp: 0, cap: 0, cote: 1, voit: true, t: 0.4, k: 0, buste: 0 };
  /** lacet, tangage : où en est son visage (rad, vu de son cap ; + à gauche, + vers le bas) ; epaules : ce que son buste prend (rad). */
  const out = { lacet: 0, tangage: 0, epaules: 0 };
  const RT = new THREE.Quaternion(), RH = new THREE.Quaternion(), q = new THREE.Quaternion(), qp = new THREE.Quaternion(), dT = D.wq.clone().invert(), v = new THREE.Vector3();

  /**
   * Où il regarde, à chaque image. e : rendu/etat.js (regard, pos, balle, vient) ; cap : son cap affiché ; s : sa vitesse (m/s).
   */
  function viser(e, cap, s, dt, haut = 1.6) {
    const vu = e.regard && e.pos, jeune = E.x == null || e.saut;
    let c = cap, p = 0, lacet;
    if (vu) {
      const dx = e.regard.x - e.pos.x, dz = e.regard.z - e.pos.z, d = Math.hypot(dx, dz), a = d > 0.12 ? tour(Math.atan2(dx, dz) - cap) : 0;
      // (par-dessus quelle épaule : la même, tant que l'autre n'est pas nettement plus courte)
      if (a * E.cote < 0 && Math.abs(a) < 150 * DEG) E.cote = a > 0 ? 1 : -1;
      const m = a * E.cote >= 0 ? Math.abs(a) : TAU - Math.abs(a);
      let l = cou(m) * lisse(d / 0.5); p = baisser(e.regard.y ?? 0, d, haut) * (e.balle ? 0.7 : 1);
      // dans son dos, et il court : un coup d'œil, puis devant lui
      const dos = e.vient ? 0 : lisse((m - 98 * DEG) / (35 * DEG)) * lisse((s - 1.8) / 1.6);
      if (dos > 0.3) { E.t -= dt; if (E.t <= 0) { E.voit = !E.voit; E.t = E.voit ? 0.45 + 0.4 * de() : 0.5 + 0.9 * de(); } } else { E.voit = true; E.t = 0.4; }
      if (dos > 0 && !E.voit) { l = mele(l, 10 * DEG, dos); p = mele(p, 6 * DEG, dos); }
      c = cap + E.cote * l;
    }
    if (jeune) { E.x = c; E.v = 0; E.c = c; E.vc = 0; E.p = p; E.vp = 0; E.k = vu ? 1 : 0; } else if (dt > 0) {
      const wc = borne(tour(cap - E.cap) / dt, -14, 14); // (son corps tourne ; la nuque, par-dessus, ne dépasse pas 430°/s)
      // la vitesse de ce qu'il suit (une cible qui saute n'en a pas), puis un ressort qui n'a pas de retard sur elle
      const dc = tour(c - E.c); E.c = c;
      E.vc += ((Math.abs(dc) > 0.3 ? 0 : borne(dc / dt, -10, 10)) - E.vc) * (1 - Math.exp(-dt / 0.06));
      const n = Math.min(8, Math.ceil(dt * 120)), h = Math.min(dt, 0.1) / n, w = 12.5;
      for (let i = 0; i < n; i++) {
        E.v = wc + borne(E.v + (w * w * tour(c - E.x) + 2 * w * (E.vc - E.v)) * h - wc, -7.5, 7.5); E.x += E.v * h;
        E.vp += (w * w * (p - E.p) - 2 * w * E.vp) * h; E.p += E.vp * h;
      }
      E.k += borne((vu ? 1 : 0) - E.k, -dt / 0.3, dt / 0.3);
    }
    // (la nuque a une butée : le corps qui part plus vite qu'elle l'emmène)
    E.cap = cap; lacet = tour(E.x - cap); const L = 82 * DEG; if (Math.abs(lacet) > L) { lacet = borne(lacet, -L, L); E.x = cap + lacet; }
    out.lacet = lacet; out.tangage = E.p;
    out.epaules = Math.sign(lacet) * borne(Math.abs(lacet) - 38 * DEG, 0, 38 * DEG) * 0.34 * E.k;
    return out;
  }

  /**
   * Pose la nuque et la tête sur ce qu'il vise, par-dessus tout ce que le dos a fait. k : 0 (la capture) à 1 ; avant : là où il fait face (monde) ;
   * penche : de combien elle penche sur l'épaule (rad) ; menton : + le menton plus bas (rad) ; flanc : ce qu'elle garde de la pente du corps dans un
   * virage (rad, autour de là où il fait face : tournée vers la balle, elle penche encore avec lui).
   */
  function poser(k, avant, penche = 0, menton = 0, flanc = 0) {
    k *= E.k; if (k < 0.002) return;
    D.obj.getWorldQuaternion(RT).multiply(dT); // (la rotation du thorax depuis la pose de liaison)
    // (vue de ses épaules ; dans son dos, elle reste du côté où elle était)
    v.set(0, 0, 1).applyQuaternion(RT); const b = Math.atan2(v.x, v.z); let l = tour(Math.atan2(avant.x, avant.z) + out.lacet - b);
    if (l * E.buste < 0 && Math.abs(l) > 120 * DEG) l += l > 0 ? -TAU : TAU;
    E.buste = l; l = Math.sign(l) * nuque(Math.abs(l));
    RH.setFromAxisAngle(Y, b + l).multiply(q.setFromAxisAngle(X, E.p + menton)).multiply(q.setFromAxisAngle(Z, penche));
    if (flanc) RH.premultiply(q.setFromAxisAngle(avant, flanc));
    for (const [b, part] of [[N, 0.34], [T, 1]]) {
      b.obj.getWorldQuaternion(q).slerp(qp.copy(RT).slerp(RH, part).multiply(b.wq), k);
      b.obj.quaternion.copy(b.obj.parent.getWorldQuaternion(qp).invert().multiply(q)).normalize();
    }
  }
  return { viser, poser };
}
