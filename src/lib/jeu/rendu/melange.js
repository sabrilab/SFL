// Le mélange des clips d'un corps, sans détour (25/12/2026, Bola : « les téléphones qui sont pas pro […] il y a du lag »)
// L'AnimationMixer de three relit l'horloge de chaque piste une par une, passe par quatre objets par os et ne sait pas que toutes les pistes
// d'un clip battent ensemble : un dixième du calcul d'une image, pour onze corps. Ici, le même calcul (même ordre, mêmes
// interpolations, mêmes poids, la même pose au millième de millimètre), en une boucle : une seule recherche de clé par clip, puis chaque os.
//
// Les actions restent celles de three (temps, poids, en marche) : seul le moment où on les mélange est à nous. creerMelange rend null si un clip
// n'est pas fait comme les nôtres (une piste qui n'est pas en ligne droite) : l'animateur garde alors le mélangeur de three.
import * as THREE from 'three';

/**
 * Quaternion.slerpFlat : d'une clé à la suivante, ou d'un clip à l'autre, l'angle est petit ; les cinq premiers termes de la série y donnent le
 * même arc à 1e-8 près (D. Eberly, « A Fast and Accurate Algorithm for Computing SLERP »), sans acos ni sinus. Au-delà de 36°, celui de three.
 */
function slerp(dst, k, a, i, b, j, t) {
  const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3], d = ax * bx + ay * by + az * bz + aw * bw;
  if (d < 0.95 || !(t > 0 && t < 1)) return void THREE.Quaternion.slerpFlat(dst, k, a, i, b, j, t);
  const e = d - 1, r = 1 - t, u = t * t, w = r * r;
  if (d >= 0.9995) {
    // (presque la même pose : en ligne droite, à la bonne longueur, comme three)
    const x = ax * r + bx * t, y = ay * r + by * t, z = az * r + bz * t, q = aw * r + bw * t, f = 1 / Math.sqrt(x * x + y * y + z * z + q * q);
    dst[k] = x * f; dst[k + 1] = y * f; dst[k + 2] = z * f; dst[k + 3] = q * f; return;
  }
  const n = t * (1 + (u - 1) / 3 * e * (1 + (u - 4) / 10 * e * (1 + (u - 9) / 21 * e * (1 + (u - 16) / 36 * e))));
  const m = r * (1 + (w - 1) / 3 * e * (1 + (w - 4) / 10 * e * (1 + (w - 9) / 21 * e * (1 + (w - 16) / 36 * e))));
  dst[k] = ax * m + bx * n; dst[k + 1] = ay * m + by * n; dst[k + 2] = az * m + bz * n; dst[k + 3] = aw * m + bw * n;
}

export function creerMelange(corps) {
  // les cibles : un os par numéro (sa rotation), et les places (le bassin), à part
  const noeuds = new Map(), Q = [], P = [];
  let aq = new Float64Array(0), ap = new Float64Array(0); // ce que les clips donnent à cette image, 4 (ou 3) nombres par cible, puis l'ajout (les coups reçus)
  const poidsQ = [], poidsP = [], plusQ = [], plusP = [], ici = new Float64Array(4), tr = new Float64Array(4);
  const actifs = [];
  const cible = (nom, place) => {
    const o = noeuds.get(nom) ?? THREE.PropertyBinding.findNode(corps, nom); if (!o) return -1; noeuds.set(nom, o);
    const L = place ? P : Q; let i = L.findIndex((x) => x.o === o);
    if (i < 0) { const v = place ? o.position : o.quaternion; i = L.push({ o, v, o0: v.toArray() }) - 1; if (place) { ap = new Float64Array(L.length * 6); poidsP[i] = plusP[i] = 0; } else { aq = new Float64Array(L.length * 8); poidsQ[i] = plusQ[i] = 0; } }
    return i;
  };
  /** Les pistes d'un clip, rangées par horloge commune. */
  function ranger(clip) {
    const G = [];
    for (const t of clip.tracks) {
      const k = t.name.lastIndexOf('.'), place = t.name.endsWith('.position');
      if (!place && !t.name.endsWith('.quaternion')) return null;
      if (t.getInterpolation() !== THREE.InterpolateLinear) return null;
      const i = cible(t.name.slice(0, k), place); if (i < 0) continue;
      let g = G.find((x) => x.t === t.times || (x.t.length === t.times.length && x.t.every((v, n) => v === t.times[n])));
      if (!g) G.push((g = { t: t.times, i: 1, q: [], p: [] }));
      (place ? g.p : g.q).push({ i, v: t.values });
    }
    return G;
  }
  /** La première clé après u (three : Interpolant.evaluate) ; 0 : avant la première ; la longueur : après la dernière. */
  function cle(g, u) {
    const T = g.t, n = T.length; let i = g.i;
    if (i < 1 || i >= n) i = 1;
    if (!(u >= T[i - 1])) { if (!(u >= T[0])) return 0; i = 1; }
    if (!(u < T[i]) && ++i < n && !(u < T[i])) { let h = n; while (i < h) { const m = (i + h) >>> 1; if (u < T[m]) h = m; else i = m + 1; } }
    return (g.i = i);
  }
  /** Mélange src (4 nombres à o) dans dst à k, à la part m. */
  const joindre = (dst, k, src, o, m) => slerp(dst, k, dst, k, src, o, m);

  return {
    /** Cette action entre dans le mélange (elle vient d'être mise en marche) ; false : on ne sait pas la lire. */
    ajouter(a) {
      if (actifs.some((x) => x.a === a)) return true;
      const G = ranger(a.getClip()); if (!G) return false;
      actifs.push({ a, G, plus: a.blendMode === THREE.AdditiveAnimationBlendMode }); return true;
    },
    /** Pose les os d'après le temps et le poids de chaque action. */
    poser() {
      for (let n = 0; n < actifs.length; n++) {
        const { a, G, plus } = actifs[n], w = a.enabled ? a.weight : 0; if (!(w > 0)) continue;
        const u = a.time;
        for (let y = 0; y < G.length; y++) {
          const g = G[y], T = g.t, i1 = cle(g, u), milieu = i1 > 0 && i1 < T.length, al = milieu ? (u - T[i1 - 1]) / (T[i1] - T[i1 - 1]) : 0, bord = i1 > 0 ? T.length - 1 : 0;
          for (let z = 0; z < g.q.length; z++) {
            const { i, v } = g.q[z], premier = !plus && poidsQ[i] === 0, dst = premier ? aq : ici, k = premier ? i * 8 : 0;
            if (milieu) slerp(dst, k, v, i1 * 4 - 4, v, i1 * 4, al); else { const b = bord * 4; dst[k] = v[b]; dst[k + 1] = v[b + 1]; dst[k + 2] = v[b + 2]; dst[k + 3] = v[b + 3]; }
            if (premier) poidsQ[i] = w;
            else if (!plus) { poidsQ[i] += w; joindre(aq, i * 8, ici, 0, w / poidsQ[i]); } else {
              const d = i * 8 + 4; if (plusQ[i] === 0) { aq[d] = aq[d + 1] = aq[d + 2] = 0; aq[d + 3] = 1; }
              THREE.Quaternion.multiplyQuaternionsFlat(tr, 0, aq, d, ici, 0); joindre(aq, d, tr, 0, w); plusQ[i] += w;
            }
          }
          for (let z = 0; z < g.p.length; z++) {
            const { i, v } = g.p[z], k = i * 6, b = milieu ? i1 * 3 : bord * 3, m = plus ? 1 : (w / (poidsP[i] + w));
            for (let c = 0; c < 3; c++) {
              const x = milieu ? v[b - 3 + c] * (1 - al) + v[b + c] * al : v[b + c];
              if (plus) ap[k + 3 + c] = (plusP[i] === 0 ? 0 : ap[k + 3 + c]) + x * w;
              else ap[k + c] = poidsP[i] === 0 ? x : ap[k + c] * (1 - m) + x * m;
            }
            if (plus) plusP[i] += w; else poidsP[i] += w;
          }
        }
      }
      for (let i = 0; i < Q.length; i++) {
        const k = i * 8, w = poidsQ[i], { v, o0 } = Q[i];
        // (moins d'un poids entier : le reste vient de la pose où il était avant tout clip)
        if (w === 0) { aq[k] = o0[0]; aq[k + 1] = o0[1]; aq[k + 2] = o0[2]; aq[k + 3] = o0[3]; } else if (w < 1) joindre(aq, k, o0, 0, 1 - w);
        if (plusQ[i] > 0) { THREE.Quaternion.multiplyQuaternionsFlat(tr, 0, aq, k, aq, k + 4); joindre(aq, k, tr, 0, 1); }
        v.set(aq[k], aq[k + 1], aq[k + 2], aq[k + 3]); poidsQ[i] = plusQ[i] = 0;
      }
      for (let i = 0; i < P.length; i++) {
        const k = i * 6, w = poidsP[i], { v, o0 } = P[i];
        if (w === 0) { ap[k] = o0[0]; ap[k + 1] = o0[1]; ap[k + 2] = o0[2]; } else if (w < 1) for (let c = 0; c < 3; c++) ap[k + c] = ap[k + c] * w + o0[c] * (1 - w);
        if (plusP[i] > 0) for (let c = 0; c < 3; c++) ap[k + c] += ap[k + 3 + c];
        v.set(ap[k], ap[k + 1], ap[k + 2]); poidsP[i] = plusP[i] = 0;
      }
    },
    /** Les os que les clips tiennent (les autres gardent ce qu'on leur a donné). */
    tenus: (o) => Q.some((x) => x.o === o),
  };
}
