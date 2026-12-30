// Le tissu qui bouge (23/12/2026, Bola : « de la fluidité, des mouvements de tissu ») : le bas du maillot, les deux manches et
// les deux jambes du short traînent derrière le corps, le rattrapent, le dépassent un peu et se posent.
//
// Pas de simulation point par point (dix joueurs sur un téléphone) : cinq masses au bout d'un ressort par joueur, chacune
// tirée par un endroit du corps et freinée par l'air. Leur retard pousse le bas du tissu dans le shader, avec une onde qui le
// parcourt. Du côté où le tissu est poussé vers la peau, il reste dessus : il ne gonfle que de l'autre.
// (29/12) Son poids, lui (`uPend`), peut le faire rentrer de son jeu, pas plus (16 mm à l'ourlet du short, 4,5 mm au bout de la manche, ce que
// `ourlet.py` et `manche.py` laissent autour du membre) : cuisse levée, le dessus du short se pose sur elle au lieu de rester en cloche, ouvert
// sur son envers. (30/12, jury 81) Les côtés rentrent aussi, de 13 mm au plus : un tube de tissu qui pend se resserre en travers. Le retard, non : plaqué sur la cuisse et la fesse par la course, le short se lisait « un cuissard » (quinzième jury).
import * as THREE from 'three';

const borne = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Ce qui suit chaque masse, lu à la pose de liaison d'origine ; maillot : (bas, manche gauche, manche droite), short : (jambe gauche, jambe droite, rien). */
export function poidsTissu(g, source, genre) {
  const P = source.attributes.position, A = new Float32Array(P.count * 3), D = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ax = Math.abs(x);
    if (genre === 'maillot') { const m = doux(0.23, 0.391, ax); A[i * 3] = doux(1.27, 0.90, y) * doux(0.27, 0.21, ax); A[i * 3 + (x > 0 ? 1 : 2)] = m; }
    // (29/12, quatorze jurys : « une pointe de tissu qui pend entre les cuisses ») le dedans de la jambe n'a que 17 cm de haut, de l'entrejambe à
    // l'ourlet : s'il suit la masse comme le dehors, son coin est tiré en pointe sous la cuisse. Il ne prend qu'un tiers du mouvement.
    else A[i * 3 + (x > 0 ? 0 : 1)] = doux(0.84, 0.534, y) * doux(0, 0.045, ax) * (0.3 + 0.7 * doux(0.05, 0.12, ax));
    // le dehors : droit depuis l'axe du membre, pas la normale (l'ourlet est replié, ses normales partent dans tous les sens)
    const m = genre === 'maillot' ? doux(0.17, 0.26, ax) : 1, cote = genre === 'short' ? doux(0.86, 0.72, y) : 0;
    let dx = x - Math.sign(x) * 0.108 * cote, dy = 0, dz = z - 0.005;
    if (genre === 'maillot') { dx = x * (1 - m); dy = (y - 1.42) * m; dz = (z - 0.005) * (1 - m) + (z + 0.035) * m; }
    const l = Math.hypot(dx, dy, dz) || 1; D[i * 3] = dx / l; D[i * 3 + 1] = dy / l; D[i * 3 + 2] = dz / l;
  }
  g.setAttribute('aTissu', new THREE.BufferAttribute(A, 3)); g.setAttribute('aDehors', new THREE.BufferAttribute(D, 3)); return g;
}

const TETE = '\nattribute vec3 aTissu, aDehors; uniform mat3 uTissu, uPend; uniform vec4 uOnde;';
const NORMALE = `
{ float wT = dot( aTissu, uOnde.xyz ), oT = position.y * 34.0 + abs( position.x ) * 21.0 + position.z * 16.0 - uOnde.w;
  vec3 gT = vec3( sign( position.x ) * 21.0, 34.0, 16.0 ) * cos( oT ) * wT; objectNormal = normalize( objectNormal - gT + objectNormal * dot( gT, objectNormal ) ); }`;
const PLACE = `
{ vec3 dT = uTissu * aTissu; float wT = dot( aTissu, uOnde.xyz ); vec4 eT = bindMatrix * vec4( aDehors, 0.0 );
  vec3 nT = normalize( ( bindMatrixInverse * ( boneMatX * eT * skinWeight.x + boneMatY * eT * skinWeight.y + boneMatZ * eT * skinWeight.z + boneMatW * eT * skinWeight.w ) ).xyz );
  vec3 pT = uPend * aTissu; float pn = dot( pT, nT );
  #ifdef TISSU_SHORT
  float dn = dot( dT, nT ), lp = length( pT ), cp = 1.0 - abs( pn ) / max( lp, 0.0001 ); cp *= cp; dT += nT * ( 0.16 * max( dn, 0.0 ) - min( dn, 0.0 ) ) + pT + nT * ( max( min( pn, 0.0 ) - 1.6 * ( lp - abs( pn ) ), - ( 0.013 + 0.018 * cp ) * ( aTissu.x + aTissu.y ) ) - min( pn, 0.0 ) );
  #else
  dT += nT * ( 0.22 * length( dT ) - min( dot( dT, nT ), 0.0 ) ) + pT - nT * min( pn + 0.0045 * ( aTissu.y + aTissu.z ), 0.0 );
  #endif
  transformed += dT + nT * wT * ( 1.0 + sin( position.y * 34.0 + abs( position.x ) * 21.0 + position.z * 16.0 - uOnde.w ) ); }`;
/** Fait bouger une matière de tissu ; les uniformes sont ceux d'un seul vêtement d'un seul joueur. */
function animer(m, U, profondeur = false, short = false) {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey?.() ?? ''; if (short) m.defines = { ...m.defines, TISSU_SHORT: 1 };
  m.onBeforeCompile = (s, r) => {
    avant?.call(m, s, r); s.uniforms.uTissu = U.uTissu; s.uniforms.uPend = U.uPend; s.uniforms.uOnde = U.uOnde;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${TETE}`);
    if (!profondeur) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${NORMALE}`);
    s.vertexShader = s.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>${PLACE}`);
  };
  m.customProgramCacheKey = () => `${cle}|bola-tissu-v10${short ? 's' : ''}`; m.needsUpdate = true; return m;
}

// chaque masse : l'os qui la tire, le suivant, où entre les deux, la raideur (1/s²), l'amorti (1/s), l'air (1/s), le plus loin (m), l'onde
const MASSES = [
  ['hips', null, 0, 420, 13, 5.2, 0.04, 1], // (29/12, dix-huit jurys : « le bas du maillot flotte en anneau au-dessus du short ») 4 cm de course au plus, il en avait 6
  ['leftarm', 'leftforearm', 0.7, 620, 17, 3.4, 0.012, 0.6, 0.009], ['rightarm', 'rightforearm', 0.7, 620, 17, 3.4, 0.012, 0.6, 0.009], // (puis 1,2 cm au lieu de 1,9 : « manche en cloche creuse, on voit dedans » quand le bras part en arrière) // (29/12) la manche n'a pas plus de jeu que cela autour du bras : au-delà, elle flottait en cerceau derrière lui ; bras écarté, elle pend un peu dessous
  // (29/12, onze jurys : « un anneau ouvert autour de la cuisse levée ») moins de jeu qu'avant (5 cm : l'ourlet partait en cloche), et un poids :
  // cuisse levée, le tissu ne reste pas en tube autour d'elle, il pend dessous (le dernier nombre, en mètres, cuisse à l'horizontale)
  ['leftupleg', 'leftleg', 0.72, 520, 16, 4.6, 0.022, 0.9, 0.035], ['rightupleg', 'rightleg', 0.72, 520, 16, 4.6, 0.022, 0.9, 0.035],
];
const PAS = 1 / 120, a = new THREE.Vector3(), b = new THREE.Vector3(), e = new THREE.Vector3(), inv = new THREE.Matrix3();

/** Le tissu d'un joueur. maillot, short : ses SkinnedMesh (avec aTissu). Rend maj(dt), à appeler une fois les os posés. */
export function creerTissu({ os, maillot, short, racine }) {
  const vets = [[maillot, [0, 1, 2]], [short, [3, 4]]].filter(([o]) => o).map(([o, k]) => {
    const U = { uTissu: { value: new THREE.Matrix3().multiplyScalar(0) }, uPend: { value: new THREE.Matrix3().multiplyScalar(0) }, uOnde: { value: new THREE.Vector4() } };
    const m = o.material.clone(); m.defines = { ...o.material.defines, ENVERS_TISSU: 1 }; // (three oublie, en copiant, les marques et les appels de la matière)
    for (const c of ['onBeforeCompile', 'customProgramCacheKey', 'onBeforeRender']) m[c] = o.material[c];
    o.material = animer(m, U, false, o === short); // le short est partagé par toute l'équipe : le sien, pour son mouvement à lui
    o.customDepthMaterial = animer(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: o.material.side }), U, true, o === short);
    return { o, k, U };
  });
  const M = MASSES.map(([d, f, t, raideur, amorti, air, loin, onde, poids = 0]) => ({ d: os[d], f: f ? os[f] : null, t, raideur, amorti, air, loin, onde, poids, p: new THREE.Vector3(), v: new THREE.Vector3(), ancre: new THREE.Vector3(), ecart: new THREE.Vector3(), pend: new THREE.Vector3(), force: 0 }));
  let pret = false, temps = 0;
  const lire = (m, out) => { out.setFromMatrixPosition(m.d.matrixWorld); if (m.f) out.lerp(b.setFromMatrixPosition(m.f.matrixWorld), m.t); return out; };
  function maj(dt) {
    racine.updateMatrixWorld(true);
    let neuf = !pret || !(dt > 0);
    if (!neuf) for (const m of M) if (m.d && !(lire(m, a).distanceToSquared(m.ancre) <= 0.64)) neuf = true; // un saut (replay, remise en jeu), ou un os qui n'est pas un nombre : on repart à neuf
    if (neuf) { for (const m of M) if (m.d) { lire(m, m.ancre); m.p.copy(m.ancre); m.v.set(0, 0, 0); m.ecart.set(0, 0, 0); m.force = 0; } pret = true; }
    else {
      const d = Math.min(dt, 0.1), n = Math.max(1, Math.ceil(d / PAS)), h = d / n;
      for (const m of M) {
        if (!m.d) continue; lire(m, a); e.copy(a).sub(m.ancre).multiplyScalar(1 / n); // la course de l'attache pendant un pas
        // (25/12 : les trois axes écrits l'un après l'autre, sans rien chercher par son nom : le même ressort)
        const { p, v } = m, R = h * m.raideur, F = 1 / (1 + h * (m.amorti + m.air)), ax = m.amorti * e.x, ay = m.amorti * e.y, az = m.amorti * e.z;
        let { x, y, z } = m.ancre;
        for (let i = 0; i < n; i++) {
          x += e.x; y += e.y; z += e.z;
          p.x += h * (v.x = (v.x + R * (x - p.x) + ax) * F); p.y += h * (v.y = (v.y + R * (y - p.y) + ay) * F); p.z += h * (v.z = (v.z + R * (z - p.z) + az) * F);
        }
        m.ancre.copy(a); m.ecart.copy(m.p).sub(a);
        const l = m.ecart.length(), k = l > 1e-6 ? (m.loin * Math.tanh(l / m.loin)) / l : 0; m.ecart.multiplyScalar(k); // jamais plus loin que son tissu
        if (m === M[0] && m.ecart.y > 0) m.ecart.y *= 0.15; // le bas du maillot flotte, il ne remonte pas au-dessus du short
        const vif = borne(m.v.length() / 9); m.force += (vif - m.force) * borne(d * 9);
      }
      temps = (temps + d * (7 + 16 * M[0].force)) % (Math.PI * 2);
    }
    // le poids : ce qui, de la pesanteur, tire en travers du membre (rien debout, tout à l'horizontale)
    // (29/12) et seulement membre vraiment levé (rien avant 30°, tout vers 65°) : en simple foulée, le bas de la jambe du short pendait sous la cuisse, en pointe entre les jambes
    for (const m of M) if (m.poids && m.d && m.f) { a.setFromMatrixPosition(m.d.matrixWorld); e.setFromMatrixPosition(m.f.matrixWorld).sub(a).normalize(); m.pend.set(e.x * e.y, e.y * e.y - 1, e.z * e.y).multiplyScalar(m.poids * doux(0.5, 0.92, Math.sqrt(Math.max(0, 1 - e.y * e.y)))); }
    for (const { o, k, U } of vets) {
      inv.setFromMatrix4(o.matrixWorld).invert(); const T = U.uTissu.value.elements, Q = U.uPend.value.elements, W = U.uOnde.value;
      for (let i = 0; i < 3; i++) { const m = M[k[i]]; if (m) a.copy(m.ecart).applyMatrix3(inv); else a.set(0, 0, 0); T[i * 3] = a.x; T[i * 3 + 1] = a.y; T[i * 3 + 2] = a.z; W.setComponent(i, m ? 0.0055 * m.onde * m.force : 0);
        if (m) a.copy(m.pend).applyMatrix3(inv); Q[i * 3] = a.x; Q[i * 3 + 1] = a.y; Q[i * 3 + 2] = a.z; }
      W.w = temps;
    }
  }
  return { maj, liberer() { for (const { o } of vets) o.customDepthMaterial?.dispose(); } };
}
