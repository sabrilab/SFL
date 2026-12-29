// Les outils des décors peints et montés par le code (29/12/2026) : ceux du city de Marcq (plateau-hippodrome.js, 15 au 25/12), sortis de
// là quand le futsal et la plage sont arrivés, sans y rien changer. Des toiles, des sols vivants, des tubes, des grilles.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

export const pause = () => new Promise((r) => setTimeout(r, 0));
export function alea(graine) { let s = graine >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function toile(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
export function texDe(c, rep = 1) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; }

/** Une matière de sol (herbe, sable, bitume) : un bruit à deux échelles, qui se répète sans se voir. */
export function peindreSol(base, ecart, graine, taches = 0) {
  const n = 256; const [c, g] = toile(n, n); const r = alea(graine);
  g.fillStyle = base; g.fillRect(0, 0, n, n);
  const d = g.getImageData(0, 0, n, n), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const v = (r() - 0.5) * ecart; p[i] += v; p[i + 1] += v * 1.05; p[i + 2] += v * 0.8; }
  g.putImageData(d, 0, 0);
  for (let k = 0; k < taches; k++) { const x = r() * n, y = r() * n, rr = 6 + r() * 24, gr = g.createRadialGradient(x, y, 0, x, y, rr);
    const a = r() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,250,220,0.06)"; gr.addColorStop(0, a); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr;
    for (const [ox, oy] of [[0, 0], [-n, 0], [n, 0], [0, -n], [0, n]]) { g.save(); g.translate(ox, oy); g.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); g.restore(); } }
  return c;
}
/**
 * (22/12, Bola : « les grilles de l'extérieur dans l'hippodrome de Marcq, elles sont blanches » ; d'après les photos des
 * journées) Le treillis soudé d'un panneau de 2,5 m : des fils verticaux tous les 5 cm et quatre doubles fils en travers.
 * Une carte d'opacité, lissée au loin : de près des fils, de loin un voile blanc à travers lequel on voit l'herbe.
 */
export function peindreTreillis() {
  const [c, g] = toile(512, 128); g.fillStyle = "#000"; g.fillRect(0, 0, 512, 128); g.fillStyle = "#fff";
  for (let k = 0; k < 50; k++) g.fillRect(k * 10.24 + 4.3, 0, 1.7, 128);
  for (const y of [5, 44, 83, 122]) { g.fillRect(0, y - 3, 512, 1.6); g.fillRect(0, y + 2, 512, 1.6); }
  return c;
}
/** Une bâche sur la barrière : le logo en blanc sur noir. */
export function peindreBache(im, w = 1024, h = 256) {
  const [c, g] = toile(w, h); g.fillStyle = "#070707"; g.fillRect(0, 0, w, h);
  const hh = h * 0.5, ww = hh * im.width / im.height; g.drawImage(im, (w - ww) / 2, (h - hh) / 2, ww, hh);
  g.fillStyle = "#d8d8d8"; for (const [x, y] of [[14, 14], [w - 26, 14], [14, h - 26], [w - 26, h - 26]]) g.fillRect(x, y, 12, 12); // les œillets
  return c;
}

/**
 * (25/12) Les bruits du sol, tirés d'avance par la carte graphique : un nombre par case, 512 × 512, qu'elle relit et lisse d'un coup. Le shader
 * les recalculait à chaque point (vingt-huit sinus pour l'herbe, quarante pour le bitume). Les mêmes nombres : les plaques sont à leur place.
 */
const HASARD = { value: null };
export function hasards(renderer) {
  const cible = new THREE.WebGLRenderTarget(512, 512, { format: THREE.RedFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }); cible.texture.name = "hasards";
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "void main() { vec2 i = floor(gl_FragCoord.xy); i -= 512.0 * step(256.0, i); gl_FragColor = vec4(fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453)); }" });
  const plan = new FullScreenQuad(m), avant = renderer.getRenderTarget(); renderer.setRenderTarget(cible); plan.render(renderer); renderer.setRenderTarget(avant); plan.dispose(); m.dispose(); HASARD.value = cible.texture;
}
/** Le sol vivant : sur la toile qui se répète, deux bruits à l'échelle du monde (plaques sèches de décembre, herbe plus
 *  ou moins dense) ; plus de répétition visible, pas une texture de plus. */
export function solVivant(m, { sec = 0xa89c5e, fort = 0.5, contraste = 0.4, flaques = 0, cle = "sol" } = {}) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uSec = { value: new THREE.Color(sec) }; s.uniforms.uFort = { value: fort }; s.uniforms.uContraste = { value: contraste }; s.uniforms.uFlaques = { value: flaques }; s.uniforms.tHasard = HASARD;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSolM;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSolM = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vSolM; uniform vec3 uSec; uniform float uFort; uniform float uContraste; uniform float uFlaques; uniform sampler2D tHasard;
      float nS(vec2 p) { vec2 i = floor(p), f = p - i; return textureLod(tHasard, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 512.0, 0.0).r; }
      float fS(vec2 p) { return nS(p) * 0.5 + nS(p * 2.03 + 7.1) * 0.3 + nS(p * 4.1 + 3.3) * 0.2; }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      { vec2 p = vSolM.xz; float a = fS(p / 46.0), b = fS(p / 8.0 + 17.0), c = nS(p / 1.4);
        float sec = smoothstep(0.46, 0.7, a * 0.65 + b * 0.35) * uFort;
        vec3 col = diffuseColor.rgb * (1.0 - uContraste * 0.5 + uContraste * b) * (0.95 + 0.1 * c);
        diffuseColor.rgb = mix(col, uSec * (0.82 + 0.3 * c), sec);
        // (les flaques de décembre : le sol mouillé plus sombre, l'eau qui renvoie le ciel pâle)
        if (uFlaques > 0.0) { float f = fS(p / 4.5 + 40.0) + 0.15 * a; float mouille = smoothstep(0.58, 0.66, f) * uFlaques, eau = smoothstep(0.66, 0.69, f) * uFlaques;
          diffuseColor.rgb *= 1.0 - 0.3 * mouille; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.4, 0.45), eau * 0.6); } }`);
  };
  m.customProgramCacheKey = () => `bola-hippodrome-${cle}-v4`;
  return m;
}

export const v2 = (x, z) => new THREE.Vector2(x, -z); // une forme dessinée en (x, -z), couchée par rotateX(-π/2)
/** Un polygone (x, z) couché à la hauteur y. */
export function aplat(pts, y = 0, trous = []) {
  const s = new THREE.Shape(pts.map(([x, z]) => v2(x, z)));
  for (const t of trous) s.holes.push(new THREE.Path(t.map(([x, z]) => v2(x, z))));
  const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}
/** Un ruban de largeur w le long d'une polyligne (x, z), à la hauteur y ; uv : la longueur en u. */
export function ruban(pts, w, y = 0) {
  const pos = [], uv = [], idx = []; let l = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const n = Math.hypot(tx, tz) || 1; tx /= n; tz /= n;
    if (i) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const nx = -tz * w / 2, nz = tx * w / 2;
    pos.push(pts[i][0] + nx, y, pts[i][1] + nz, pts[i][0] - nx, y, pts[i][1] - nz); uv.push(l / 4, 0, l / 4, 1);
    if (i) { const k = 2 * i; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); for (let i = 1; i < g.attributes.normal.count * 3; i += 3) g.attributes.normal.array[i] = Math.abs(g.attributes.normal.array[i]);
  return g;
}
/** Une boîte entre deux points (x, y, z), d'épaisseur e × h (une lisse, un tube carré, un mât). */
export function poutre(a, b, e, h = e) {
  const d = new THREE.Vector3().subVectors(b, a), l = d.length(); const g = new THREE.BoxGeometry(l, h, e);
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), d, new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), Math.abs(d.y) > l * 0.99 ? Math.PI / 2 : 0));
  g.rotateY(-Math.PI / 2); g.applyMatrix4(m); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
/** Un tube rond entre deux points. */
export function tube(a, b, r, seg = 8) {
  const d = new THREE.Vector3().subVectors(b, a), l = d.length(); const g = new THREE.CylinderGeometry(r, r, l, seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
/** Une grille blanche le long d'une ligne brisée (x, z), de hauteur h : la main courante et les poteaux (fer), le treillis, la bordure. */
export function grille(pts, h, pas = 2.5) {
  const fer = [], treillis = [], beton = [], V = (p, y) => new THREE.Vector3(p[0], y, p[1]);
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k], b = pts[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / pas)), bas = 0.16, haut = h - 0.12;
    fer.push(tube(V(a, h - 0.03), V(b, h - 0.03), 0.05, 7));
    for (let i = 0; i < n; i++) fer.push(tube(V([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], 0.05), V([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], h - 0.02), 0.035, 6));
    beton.push(poutre(V(a, 0.07), V(b, 0.07), 0.12, 0.14));
    const g = new THREE.PlaneGeometry(l, haut - bas); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    g.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate((a[0] + b[0]) / 2, (bas + haut) / 2, (a[1] + b[1]) / 2); treillis.push(g);
  }
  return { fer, treillis, beton };
}
/** Les géométries d'une liste, fusionnées (sans attribut d'uv si l'une n'en a pas). */
export function fondre(liste) {
  const l = liste.filter(Boolean); if (!l.length) return null;
  const noms = new Set(Object.keys(l[0].attributes)); for (const g of l) for (const n of [...noms]) if (!g.attributes[n]) noms.delete(n);
  for (const g of l) for (const n of Object.keys(g.attributes)) if (!noms.has(n)) g.deleteAttribute(n);
  const nl = l.map((g) => (g.index ? g.toNonIndexed() : g)); return mergeGeometries(nl, false);
}
