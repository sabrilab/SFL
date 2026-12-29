// Le tour du terrain des lieux ouverts (29/12/2026) : ce que la barrière de Marcq sait faire (plateau-hippodrome.js, 23 et 25/12), pour le futsal et
// la plage. Trois côtés d'un seul tenant et celui de la caméra à part, qui devient presque transparent autour du ballon (effacer) ; un corner filmé
// de derrière le tireur enlève les deux côtés qui le touchent (ouvrirCoin).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * monter(a, b) : un côté, du coin a au coin b ([x, z]), une géométrie indexée par matière { nom: geometrie, ou null } ; mats : { nom: { mat, ordre, ombre } } ;
 * bx, bz : les demi-côtés. Rend { effacer(x, force), ouvrirCoin(sx, sz) }.
 */
export function creerBarriere({ monter, mats, bx, bz, parent }) {
  const efface = { value: new THREE.Vector2(0, 0) };
  const effacable = (mat, cle) => {
    const m = mat.clone(); m.transparent = true;
    m.onBeforeCompile = (o) => {
      o.uniforms.uEfface = efface;
      o.vertexShader = "varying float vLong;\n" + o.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vLong = position.x;");
      o.fragmentShader = "uniform vec2 uEfface; varying float vLong;\n" + o.fragmentShader.replace("#include <opaque_fragment>", "diffuseColor.a *= 1.0 - uEfface.y * (1.0 - smoothstep(2.6, 5.6, abs(vLong - uEfface.x)));\n  #include <opaque_fragment>");
    };
    m.customProgramCacheKey = () => "barriere-lieu-" + cle; return m;
  };
  const poser = (coins, pres) => {
    const cotes = coins.slice(1).map((b, k) => monter(coins[k], b)), pieces = [];
    for (const [nom, { mat, ordre = 0, ombre = false }] of Object.entries(mats)) {
      const T = cotes.map((c) => c[nom]), L = T.filter(Boolean), bornes = [0]; if (!L.length) continue; for (const g of T) bornes.push(bornes.at(-1) + (g?.index.count ?? 0));
      const o = new THREE.Mesh(L.length > 1 ? mergeGeometries(L) : L[0], pres ? effacable(mat, nom) : mat); o.name = `barriere${pres ? "_pres" : ""}_${nom}`; o.castShadow = ombre; o.renderOrder = ordre + (pres ? 3 : 0);
      o.matrixAutoUpdate = false; o.updateMatrix(); parent.add(o); pieces.push([o, bornes]);
    }
    return (a, b) => { for (const [o, B] of pieces) { o.visible = b > a; o.geometry.setDrawRange(B[a], B[b] - B[a]); } };
  };
  const loin = poser([[bx, -bz], [bx, bz], [-bx, bz], [-bx, -bz]], false), pres = poser([[-bx, -bz], [bx, -bz]], true);
  return {
    effacer(x, force) { efface.value.set(x, force); },
    ouvrirCoin(sx, sz) {
      pres(0, sx && sz < 0 ? 0 : 1);
      if (!sx) loin(0, 3); else if (sz < 0) loin(sx > 0 ? 1 : 0, sx > 0 ? 3 : 2); else loin(sx > 0 ? 2 : 0, sx > 0 ? 3 : 1);
    },
  };
}

/** Le cadre des deux buts (3 × 2 m, le filet est celui du jeu, rendu/effets.js) : [{ g, c }] ; rayures : la longueur d'une bande (0 : uni). */
export function cadresButs({ but, L, tube, couleur, bande = null, rayure = 0, fond = couleur }) {
  const [bl, bh, bp] = but, coin = [bp * 0.6, bh * 0.8], pieces = [];
  const barre = (a, b, r, c) => pieces.push({ g: tube(a, b, r, 7), c });
  const rayee = (a, b) => {
    if (!rayure) { barre(a, b, 0.05, couleur); return; }
    const d = new THREE.Vector3().subVectors(b, a), n = Math.round(d.length() / rayure); for (let i = 0; i < n; i++) barre(a.clone().addScaledVector(d, i / n), a.clone().addScaledVector(d, (i + 1) / n), 0.05, i % 2 ? bande : couleur);
  };
  for (const s of [-1, 1]) {
    const x = (s * L) / 2, P = (dx, y, z) => new THREE.Vector3(x + s * dx, y, z), m = bl / 2;
    for (const z of [-m, m]) { rayee(P(0, 0, z), P(0, bh, z)); barre(P(0, bh, z), P(coin[0], coin[1], z), 0.025, fond); barre(P(coin[0], coin[1], z), P(bp, 0, z), 0.025, fond); }
    rayee(P(0, bh, -m), P(0, bh, m)); barre(P(coin[0], coin[1], -m), P(coin[0], coin[1], m), 0.025, fond); barre(P(bp, 0.03, -m), P(bp, 0.03, m), 0.025, fond);
  }
  return pieces;
}
