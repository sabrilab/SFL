// La plage (29/12/2026, Bola : « une map de beach soccer »). Une fin de journée d'été : la mer droit devant la tribune, une baie qui tourne derrière le
// but de gauche, le soleil bas du même côté qu'à Marcq, des ganivelles autour du terrain, des parasols noirs et blancs, des cabines et la dune derrière
// la caméra, une jetée et un phare au bout.
//
// Le terrain est le même que partout (DIM) ; ce que le sable change au jeu est dans sim/constantes.js (SURFACES). Le repère est celui du plateau : x le
// long du terrain (buts à ± 15 m), z en travers, la caméra de la télé du côté z < 0 (les cabines), la mer du côté z > 0. Ce n'est aucun lieu en particulier.
//
// Le sable est un shader (rendu/sols.js, creerSable), la mer aussi (creerMer : la lame qui monte et redescend, la houle et son écume, l'eau claire au
// bord et profonde au large, le ciel dedans). Le ciel est une image cuite (public/jeu/plage/ciel.webp, tools/bola27/hippodrome/ciel.mjs --lieu plage).
// Tout le reste est cousu en deux objets, près et loin. L'API est celle de creerHippodrome.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DIM, svgImage } from "./plateau.js";
import { creerImage, poserTon } from "./rendu/image.js";
import { creerCapsules } from "./rendu/capsules.js";
import { ombreFixe } from "./rendu/pelouse.js";
import { creerSable, MOUILLE, RIVE, riveDe, SABLE } from "./rendu/sols.js";
import { champ, coudre, creerChamp } from "./rendu/champ.js";
import { cadresButs, creerBarriere } from "./rendu/barriere.js";
import { alea, pause, peindreBache, poutre, texDe, toile, tube } from "./rendu/decor.js";

const QUALITES = {
  jeu: { carte: 768, fxaa: true, msaa: 0, oyats: 0.4, traces: 1024, filtre: [2, 1] },
  jeuTel: { carte: 1024, fxaa: true, msaa: 0, oyats: 0.7, traces: 1536, filtre: [4, 1] },
  jeuPlein: { carte: 1536, fxaa: true, msaa: 0, oyats: 1, traces: 2048, filtre: [8, 2] },
  jeuUltra: { carte: 2048, fxaa: false, msaa: 4, oyats: 1, traces: 2048, filtre: [8, 4] },
};
const SOLEIL = new THREE.Vector3(-0.74, 0.44, -0.5).normalize(), ECLAT = [2.05, 1.62, 1.08], CIEL = [0.25, 0.3, 0.4], REBOND = [0.26, 0.19, 0.115]; // (linéaires)

// le ciel de l'image, dans la direction d (le même dépliage que tools/bola27/hippodrome/ciel.mjs)
const LIRE_CIEL = `
vec3 cielVers( vec3 d ) { float y = clamp( d.y, 0.0, 1.0 ); return texture2D( tCiel, vec2( atan( d.z, d.x ) * 0.15915494, pow( asin( y ) * 0.63661977, 0.625 ) ) ).rgb * 1.62; }`;

/** Une grille de points, colonnes X et rangs Z (listes croissantes), y(x, z), sans les cases que trou() refuse. */
function nappe(X, Z, trou = null, y = () => 0) {
  const pos = [], I = [], n = Z.length; for (const x of X) for (const z of Z) pos.push(x, y(x, z), z);
  for (let i = 0; i + 1 < X.length; i++) for (let k = 0; k + 1 < n; k++) { const q = i * n + k; if (!trou?.((X[i] + X[i + 1]) / 2, (Z[k] + Z[k + 1]) / 2, X[i + 1] - X[i])) I.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setIndex(I); g.computeVertexNormals(); return g;
}
const suite = (a, b, pas) => Array.from({ length: Math.round((b - a) / pas) + 1 }, (_, i) => a + i * pas);

/** La mer : une nappe qui suit la rive, du bord (la lame) au large. */
function creerMer({ tCiel, tSable, temps }) {
  const X = [-900, -600, -420, -320, -260, -220, -190, -165, -145, -128, -114, -102, -92, ...suite(-84, 40, 4), 50, 64, 84, 112, 150, 220, 340, 560, 900], W = [-3, 0.5, 3, 7, 13, 22, 36, 60, 110, 220, 480, 1100], pos = [], I = [], n = W.length;
  const bord = (x) => { const u = Math.max(0, -x - 17); return Math.max(-900, 20.5 - 0.022 * u * u); };
  for (const x of X) { const b = bord(x), g = Math.min(1.6, 1 + 0.044 * Math.max(0, -x - 17) * 0.3); for (const w of W) pos.push(x, 0, b + w * g); }
  for (let i = 0; i + 1 < X.length; i++) for (let k = 0; k + 1 < n; k++) { const q = i * n + k; I.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setIndex(I);
  const m = new THREE.ShaderMaterial({ fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { tCiel: { value: tCiel }, tSable: { value: tSable }, uTemps: temps, uSoleil: { value: SOLEIL }, uEclat: { value: new THREE.Vector3(...ECLAT) }, uCiel: { value: new THREE.Vector3(...CIEL) } },
    vertexShader: "varying vec3 vPos; void main() { vec4 q = modelMatrix * vec4( position, 1.0 ); vPos = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }",
    fragmentShader: `varying vec3 vPos; uniform sampler2D tCiel; uniform sampler2D tSable; uniform float uTemps; uniform vec3 uSoleil; uniform vec3 uEclat; uniform vec3 uCiel;
      ${RIVE}
      ${LIRE_CIEL}
      void main() {
        vec2 p = vPos.xz; float d = rive( p ), T = uTemps;
        vec4 L = texture2D( tSable, p * 0.017 + 0.11 ), M = texture2D( tSable, p * 0.061 + vec2( T * 0.006, - T * 0.011 ) );
        // la lame : elle monte, s'étale, redescend ; jamais la même le long de la plage
        float e = d + sin( T * 0.52 + L.b * 7.0 ) * 0.85 + ( M.b - 0.5 ) * 1.5 + ( L.b - 0.5 ) * 1.8; if ( e < 0.0 ) discard;
        vec3 V = cameraPosition - vPos; float loin = length( V ); V /= loin;
        float g = 0.044 * max( 0.0, - p.x - 17.0 ); vec2 large = normalize( vec2( - g, 1.0 ) ); // (vers le large)
        // la houle : des crêtes qui avancent vers la plage, se dressent et cassent à une dizaine de mètres
        float ph = d * 0.5 + T * 0.62 + L.b * 5.5 + L.a * 0.6, c = 0.5 + 0.5 * sin( ph ), casse = smoothstep( 0.6, 3.0, d ) * ( 1.0 - smoothstep( 9.0, 19.0, d ) );
        float pente = cos( ph ) * 0.1 * smoothstep( 0.5, 6.0, d ) * ( 1.0 - smoothstep( 45.0, 130.0, loin ) ), calme = 1.0 / ( 1.0 + loin * 0.022 );
        vec4 A = texture2D( tSable, p * 0.13 + vec2( T * 0.021, - T * 0.034 ) ), B = texture2D( tSable, p.yx * 0.31 + vec2( - T * 0.043, T * 0.027 ) );
        vec2 r = ( A.rg - 0.502 ) * 1.5 * calme + ( B.gr - 0.502 ) * 0.9 * calme * calme + ( M.rg - 0.502 ) * 0.7 * calme + large * pente;
        vec3 N = normalize( vec3( - r.x, 1.0, - r.y ) ), R = reflect( - V, N ); R.y = abs( R.y );
        // l'eau : le sable mouillé qu'on voit dessous, puis le vert clair, puis le bleu du large
        float fond = max( 0.0, e ) * 0.075; vec3 eau = mix( vec3( ${MOUILLE} ), vec3( 0.035, 0.31, 0.32 ), 1.0 - exp( - fond * 3.4 ) ); eau = mix( eau, vec3( 0.01, 0.11, 0.2 ), 1.0 - exp( - fond * 0.3 ) );
        eau += vec3( 0.05, 0.2, 0.17 ) * c * c * casse * 0.8; // (la crête, traversée par la lumière)
        float nv = max( 0.0, dot( N, V ) ), F = 0.02 + 0.72 * pow( 1.0 - nv, 5.0 );
        vec3 col = eau * ( uEclat * max( 0.0, N.y * uSoleil.y ) + uCiel * 1.3 ) * ( 1.0 - F ) + cielVers( R ) * F * 0.92;
        float s = max( 0.0, dot( normalize( R ), uSoleil ) ); col += uEclat * ( pow( s, 220.0 ) * 2.6 + pow( s, 24.0 ) * 0.1 );
        // l'écume : la frange de la lame, la dentelle qu'elle laisse, le rouleau qui casse
        float grain = A.b * 0.5 + B.b * 0.5, frange = 1.0 - smoothstep( 0.12, 0.5 + 0.8 * M.b, e ), dentelle = ( 1.0 - smoothstep( 0.4, 5.5, e ) ) * smoothstep( 0.5, 0.64, grain ) * 0.75;
        float rouleau = casse * smoothstep( 0.8, 0.985, c + ( grain - 0.5 ) * 0.34 ), traine = casse * smoothstep( 0.3, 0.8, sin( ph - 0.9 ) ) * smoothstep( 0.53, 0.7, grain ) * 0.5;
        float ecume = min( 1.0, max( max( frange, dentelle ), max( rouleau, traine ) ) );
        col = mix( col, vec3( 0.86, 0.87, 0.86 ) * ( uEclat * 0.44 + uCiel * 1.15 ), ecume * 0.94 );
        vec3 h = - V; h.y = 0.012; col = mix( col, cielVers( normalize( h ) ), 1.0 - exp( - loin * 0.0011 ) );
        gl_FragColor = vec4( col, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.name = "mer"; o.position.y = SABLE + 0.004; o.matrixAutoUpdate = false; o.updateMatrix(); o.frustumCulled = false; return o;
}

/** Les ganivelles : des lattes de châtaignier, une carte d'opacité (de près des lattes, de loin un voile). */
function peindreGanivelle() {
  const [c, g] = toile(512, 128), r = alea(9); g.fillStyle = "#000"; g.fillRect(0, 0, 512, 128); g.fillStyle = "#fff";
  for (let k = 0; k < 32; k++) { const x = k * 16 + 2 + r() * 2, w = 8.4 + r() * 2.2, h = 2 + r() * 9; g.beginPath(); g.moveTo(x, 128); g.lineTo(x + r() * 0.8, h + 4); g.lineTo(x + w / 2, h); g.lineTo(x + w, h + 4); g.lineTo(x + w - r() * 0.8, 128); g.fill(); }
  g.fillRect(0, 30, 512, 1.6); g.fillRect(0, 92, 512, 1.6); return c;
}
function peindreLattes() { // (leur couleur : du bois gris et roux, chaque latte la sienne)
  const [c, g] = toile(512, 64), r = alea(4); for (let k = 0; k < 32; k++) { const v = 0.75 + r() * 0.5, x = k * 16; g.fillStyle = `rgb(${158 * v | 0},${124 * v | 0},${88 * v | 0})`; g.fillRect(x, 0, 16, 64); for (let i = 0; i < 5; i++) { g.fillStyle = "rgba(40,26,14,0.14)"; g.fillRect(x + r() * 16, 0, 0.8, 64); } } return c;
}

export async function creerPlage(renderer, options = {}) {
  const { qualite = "jeuTel", base = "/jeu/plateau/", largeur = 1080, hauteur = 1920 } = options;
  const Q = QUALITES[qualite] || QUALITES.jeuTel, r = alea(714);
  const scene = new THREE.Scene(), HORIZON = new THREE.Color().setRGB(0.92, 0.84, 0.74); scene.background = HORIZON.clone(); scene.fog = new THREE.Fog(HORIZON, 60, 900); poserTon(renderer, 1.0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; // (une seule fois, pour le décor)
  const temps = { value: 0 }, majTemps = [], camera = new THREE.PerspectiveCamera(35, largeur / hauteur, 0.1, 1600);
  const dehors = new THREE.Group(); dehors.name = "st_salle"; scene.add(dehors); // (la réalité augmentée le cache)
  const city = new THREE.Group(); city.name = "city"; scene.add(city);
  const vu = creerChamp(scene), V = (x, y, z) => new THREE.Vector3(x, y, z), C = (hex) => new THREE.Color(hex);
  const [logoSymbole, logoBola, sigleSfl, tCiel] = await Promise.all([svgImage(base + "symbole-blanc.svg"), svgImage(base + "logo-blanc.svg"), svgImage(base + "sfl.svg"), new THREE.TextureLoader().loadAsync(base.replace("plateau/", "plage/") + "ciel.webp")]);
  Object.assign(tCiel, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, generateMipmaps: false, minFilter: THREE.LinearFilter });
  await pause();

  // ---- la lumière : le soleil derrière la caméra de la télé, à gauche ; le ciel bleu ; le sable qui renvoie son ocre
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, Math.PI); hemi.color.setRGB(...CIEL.map((c) => c * 1.15)); hemi.groundColor.setRGB(...REBOND); scene.add(hemi);
  const soleil = new THREE.DirectionalLight(0xffffff, Math.PI); soleil.color.setRGB(...ECLAT); soleil.position.copy(SOLEIL).multiplyScalar(60); scene.add(soleil, soleil.target);
  { soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); const s = soleil.shadow.camera; s.left = s.bottom = -26; s.right = s.top = 26; s.near = 10; s.far = 140; s.updateProjectionMatrix(); soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.04; }

  // ---- le ciel
  {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSoleil: { value: SOLEIL }, tCiel: { value: tCiel } },
      vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = ( projectionMatrix * modelViewMatrix * vec4( position, 1.0 ) ).xyww; }",
      fragmentShader: `uniform vec3 uSoleil; uniform sampler2D tCiel; varying vec3 vDir; ${LIRE_CIEL}
        void main() { vec3 d = normalize( vDir ); float s = max( dot( d, uSoleil ), 0.0 ); gl_FragColor = vec4( cielVers( vec3( d.x, max( d.y, 0.012 ), d.z ) ) + vec3( 1.0, 0.8, 0.52 ) * ( pow( s, 60.0 ) * 0.25 + pow( s, 1600.0 ) * 6.0 ), 1.0 ); }` });
    const o = new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 20), m); o.name = "ciel"; o.renderOrder = 8; dehors.add(vu.lointain(o, 900));
  }

  // ---- le sable, la mer
  const VERS = [SOLEIL.x, SOLEIL.y, SOLEIL.z, 0], ombreDecor = { value: null };
  // (l'ombre des joueurs tombe du bon côté, plus courte que nature comme à Marcq ; 29/12, « Réalisme, sable » : à 40° au lieu de 48, et plus nette,
  //  posée à la hauteur du sable : un soleil bas fait des ombres longues et franches, c'est lui qui dit l'heure)
  const VERS_OMBRE = (() => { const e = (40 * Math.PI) / 180, h = Math.cos(e) / Math.hypot(SOLEIL.x, SOLEIL.z); return [SOLEIL.x * h, Math.sin(e), SOLEIL.z * h, 0]; })();
  const capsules = creerCapsules(renderer, { lampes: [VERS_OMBRE], tan: 0.032, px: Q.carte, sol: SABLE });
  const pelouse = creerSable({ soleil: VERS, eclat: ECLAT, ciel: CIEL, capsules, fixe: ombreDecor, X: [-18, 18], Z: [-11.5, 11.5], logo: logoSymbole, brume: [0.92, 0.84, 0.74, 0.0016], temps, traces: Q.traces, filtre: Q.filtre });
  city.add(pelouse.groupe);
  { // (le même sable jusqu'à l'eau et jusqu'à la dune, en grandes mailles ; troué sous le terrain)
    const g = nappe([-170, -130, -100, ...suite(-84, -24, 6), -18, ...suite(-12, 18, 6), 24, 32, 44, 62, 90, 140, 230, 420, 900], [-46, -38, -30, -24, -17.5, -11.5, -5.75, 0, 5.75, 11.5, 15.5, 19, 24, 32], (x, z, l) => (Math.abs(x) < 18 && Math.abs(z) < 11.5) || riveDe(x, z) > 5 + l);
    const o = new THREE.Mesh(g, pelouse.sol.material); o.name = "plage"; o.position.y = SABLE; o.renderOrder = 4; o.matrixAutoUpdate = false; o.updateMatrix(); dehors.add(vu.couper(o));
  }
  const mer = creerMer({ tCiel, tSable: pelouse.tSable, temps }); mer.renderOrder = 5; dehors.add(vu.couper(mer));
  await pause();

  // ---- la dune, derrière les cabines, et ses oyats
  const dune = (x, z) => { const s = THREE.MathUtils.smoothstep(-z, 31, 50), b = Math.min(1, Math.max(0, (x + 62) / 26)); return s * b * (3.7 + 1.5 * Math.sin(x * 0.071 + 1) + 0.9 * Math.sin(x * 0.19 + z * 0.12) + 0.5 * Math.sin(x * 0.43 - z * 0.3)) + 0.02; };
  {
    const g = nappe([...suite(-66, 78, 6), 96, 130, 190, 300, 560], [-120, -84, -66, -57, -52, -47, -42, -37, -33, -30], null, dune), P = g.attributes.position, c = new Float32Array(P.count * 3), a = C(0xd0ae7c), b = C(0x8f8a52), k = new THREE.Color();
    for (let i = 0; i < P.count; i++) { const h = P.getY(i); k.copy(a).lerp(b, Math.min(0.85, Math.max(0, (h - 1.2) * 0.3)) * (0.6 + 0.4 * r())); k.toArray(c, i * 3); } g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); o.name = "dune"; o.position.y = SABLE - 0.02; o.renderOrder = 4; o.matrixAutoUpdate = false; o.updateMatrix(); dehors.add(vu.couper(o));
    // les oyats : des touffes de neuf brins (un triangle chacun), un seul modèle
    const p = [], cc = [], t0 = C(0x6f7440), t1 = C(0xb9b27a); for (let i = 0; i < 9; i++) { const q = r() * 6.283, d = 0.08 + r() * 0.16, l = 0.7 + r() * 0.5, x = Math.cos(q) * d, z = Math.sin(q) * d, w = 0.035; p.push(x - w * Math.sin(q), 0, z + w * Math.cos(q), x + w * Math.sin(q), 0, z - w * Math.cos(q), x + Math.cos(q) * l * 0.5, l, z + Math.sin(q) * l * 0.5); cc.push(...t0.toArray(), ...t0.toArray(), ...t1.toArray()); }
    const n = Math.round(420 * Q.oyats), im = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)).setAttribute("color", new THREE.Float32BufferAttribute(cc, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V(0, 1, 0);
    for (let i = 0; i < n; i++) { const x = -50 + r() * 118, z = -36 - r() * r() * 24, e = 0.7 + r() * 0.7; im.setMatrixAt(i, M.compose(V(x, dune(x, z) - 0.05, z), q.setFromAxisAngle(Y, r() * 6.283), V(e, e, e))); }
    im.name = "oyats"; im.matrixAutoUpdate = false; dehors.add(vu.semer(im, 1.2));
  }
  await pause();

  // ---- ce qui est posé : tout ce qui est plein et mat partage une matière, la couleur est aux points
  const BLANC = C(0xf4f1e8), NOIR = C(0x1a1a1c), BOIS = C(0x9c7750), GRIS = C(0x8a8277), CREME = C(0xe6d8bb), pres = [], loin = [], ombres = []; // (ombres : [x, z, large, long, hauteur])
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const bloc = (l, x0, x1, y0, y1, z0, z1, c) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); l.push({ g, c }); };
  const parasol = (x, z, k, a = 0.16) => { // (huit pans, noirs et blancs, un peu penché)
    const pan = [[], []], R = 1.35, h = 2.15, f = 0.42; for (let i = 0; i < 8; i++) { const u = (i / 8) * 6.283, w = ((i + 1) / 8) * 6.283; pan[i % 2].push(0, h + f, 0, Math.cos(w) * R, h, Math.sin(w) * R, Math.cos(u) * R, h, Math.sin(u) * R, Math.cos(u) * R, h, Math.sin(u) * R, Math.cos(w) * R, h, Math.sin(w) * R, Math.cos(w) * R, h - 0.13, Math.sin(w) * R, Math.cos(u) * R, h, Math.sin(u) * R, Math.cos(w) * R, h - 0.13, Math.sin(w) * R, Math.cos(u) * R, h - 0.13, Math.sin(u) * R); }
    const T = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(a * Math.sin(k * 2.1), 0, a * Math.cos(k * 2.1))).setPosition(x, 0, z);
    pan.forEach((p, i) => { const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.applyMatrix4(T); pres.push({ g, c: i ? BLANC : k % 3 === 2 ? C(0xff8a4c) : NOIR }); });
    pres.push({ g: tube(V(0, 0, 0), V(0, h + f + 0.08, 0), 0.025, 5).applyMatrix4(T), c: BLANC }); ombres.push([x, z, 2.5, 2.7, 2.2]);
  };
  const serviette = (x, z, a, c) => { const g = new THREE.BoxGeometry(0.85, 0.02, 1.8); g.rotateY(a); g.translate(x, SABLE + 0.025, z); pres.push({ g, c }); const l = new THREE.BoxGeometry(0.85, 0.024, 0.16); l.translate(0, 0, 0.6); l.rotateY(a); l.translate(x, SABLE + 0.026, z); pres.push({ g: l, c: c === NOIR ? BLANC : NOIR }); };
  const transat = (x, z, a, c) => { const p = [], F = (x0, y0, z0, x1, y1, z1, e = 0.035) => p.push({ g: poutre(V(x0, y0, z0), V(x1, y1, z1), e), c: BOIS }); for (const s of [-0.3, 0.3]) { F(s, 0.03, -0.55, s, 0.95, 0.5); F(s, 0.03, 0.45, s, 0.42, -0.62); } const g = new THREE.PlaneGeometry(0.56, 1.35, 1, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getY(i) / 1.35 + 0.5; P.setXYZ(i, P.getX(i), 0.42 + 0.5 * u - 0.36 * u * (1 - u), -0.6 + 1.1 * u); } g.computeVertexNormals(); p.push({ g, c }); for (const q of p) { q.g.rotateY(a); q.g.translate(x, SABLE, z); pres.push(q); } ombres.push([x, z, 0.7, 1.4, 0.4]); };
  // la plage entre le terrain et l'eau : ce que la caméra de la télé voit au-dessus du jeu
  [[-13.4, 15.2, 0], [-9.6, 16.4, 1], [6.3, 15.8, 2], [10.4, 16.7, 3], [15.4, 15.0, 4], [-20.6, 11.4, 5], [22.4, 12.6, 6], [26.5, 14.6, 7], [-24.5, 6.2, 8]].forEach(([x, z, k]) => parasol(x, z, k));
  [[-14.6, 16.2, 0.3, BLANC], [-12.6, 16.5, -0.2, NOIR], [7.6, 16.6, 0.1, CREME], [5.1, 17.0, 0.5, BLANC], [14.2, 16.3, -0.4, NOIR], [11.7, 17.4, 0.2, BLANC], [-23.6, 7.4, 1.2, CREME]].forEach((q) => serviette(...q));
  [[-9.0, 15.6, 2.9, BLANC], [-10.3, 15.5, 3.3, NOIR], [16.4, 14.4, 3.0, BLANC], [-20.2, 10.4, 2.4, NOIR], [23.2, 11.8, 3.6, BLANC]].forEach((q) => transat(...q));
  { // la chaise du sauveteur, sa bouée ; deux planches plantées dans le sable
    const x = -3.2, z = 15.9; for (const [a, b] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) pres.push({ g: poutre(V(x + a * 1.2, 0, z + b * 1.2), V(x + a * 0.8, 1.75, z + b * 0.8), 0.08), c: BLANC });
    bloc(pres, x - 0.6, x + 0.6, 1.72, 1.8, z - 0.5, z + 0.5, BLANC); bloc(pres, x - 0.6, x + 0.6, 1.8, 2.6, z + 0.42, z + 0.5, BLANC); for (const y of [0.5, 1.0, 1.4]) bloc(pres, x - 0.6, x + 0.6, y, y + 0.05, z - 0.62 + y * 0.09, z - 0.56 + y * 0.09, BLANC);
    const b = new THREE.TorusGeometry(0.3, 0.075, 7, 16); b.rotateY(0.1); b.translate(x, 1.3, z - 0.62); pres.push({ g: b, c: C(0xff8a4c) }); ombres.push([x, z, 1.5, 1.7, 1.9]);
    for (const [px, pz, a, c] of [[12.9, 14.4, 0.5, BLANC], [13.6, 14.6, 0.3, NOIR]]) { const s = new THREE.SphereGeometry(1, 10, 8); s.scale(0.27, 1.05, 0.035); s.rotateZ(0.07); s.rotateY(a); s.translate(px, 0.92, pz); pres.push({ g: s, c }); ombres.push([px, pz, 0.4, 0.3, 1.6]); }
  }
  // les cabines, du côté des tribunes : noires, blanches, crème, un toit à deux pans, une porte
  for (let i = 0; i < 13; i++) {
    const x = -34 + i * 3.3, z = -29.6 + 0.35 * Math.sin(i * 1.7), l = pres, m = [BLANC, NOIR, CREME, BLANC, NOIR][i % 5], t = m === NOIR ? BLANC : NOIR, h = 2.15, w = 1.12, y = 0.22;
    bloc(l, x - w, x + w, y, y + h, z - w, z + w, m); bloc(l, x - 0.42, x + 0.42, y, y + 1.85, z + w, z + w + 0.04, t); bloc(l, x - w - 0.1, x + w + 0.1, 0, y, z - w - 0.1, z + w + 0.5, GRIS);
    const f = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w - 0.16, 0), new THREE.Vector2(w + 0.16, 0), new THREE.Vector2(0, 0.85)]), { depth: 2 * w + 0.36, bevelEnabled: false }); f.translate(x, y + h, z - w - 0.12); l.push({ g: f, c: t }); ombres.push([x, z, 2.4, 2.4, 2.4]);
  }
  bloc(pres, -37, 9, 0.02, 0.09, -27.6, -25.9, GRIS); // (le caillebotis)
  // la jetée de bois, et le phare au bout de sa pointe de rochers
  {
    const A = V(-45, 0, -17), B = V(-118, 0, -34), d = V(0, 0, 0).subVectors(B, A), n = 17, u = d.clone().normalize(), w = V(-u.z, 0, u.x); loin.push({ g: poutre(V(A.x, 1.75, A.z), V(B.x, 1.75, B.z), 2.6, 0.16), c: GRIS });
    for (let i = 0; i <= n; i++) { const p = A.clone().addScaledVector(d, i / n); for (const s of [-1.1, 1.1]) loin.push({ g: poutre(V(p.x + w.x * s, -1, p.z + w.z * s), V(p.x + w.x * s, 2.7, p.z + w.z * s), 0.2), c: C(0x5f5346) }); if (i % 4 === 2) loin.push({ g: poutre(V(p.x + w.x * 1.1, 2.6, p.z + w.z * 1.1), V(p.x + w.x * 1.1, 4.9, p.z + w.z * 1.1), 0.09), c: NOIR }, { g: new THREE.IcosahedronGeometry(0.22, 1).translate(p.x + w.x * 1.1, 5, p.z + w.z * 1.1), c: BLANC }); }
    for (const s of [-1.1, 1.1]) loin.push({ g: poutre(V(A.x + w.x * s, 2.65, A.z + w.z * s), V(B.x + w.x * s, 2.65, B.z + w.z * s), 0.09), c: C(0x6d5f50) });
    bloc(loin, B.x - 3.2, B.x + 3.2, 1.7, 1.9, B.z - 3.2, B.z + 3.2, GRIS); bloc(loin, B.x - 1.7, B.x + 1.7, 1.9, 4.2, B.z - 1.7, B.z + 1.7, BLANC); { const c = new THREE.ConeGeometry(2.9, 1.5, 4); c.rotateY(Math.PI / 4); c.translate(B.x, 4.95, B.z); loin.push({ g: c, c: NOIR }); }
    const X = -190, Z = 34, rocs = C(0x5d564e); for (let i = 0; i < 26; i++) { const k = r(), g = new THREE.IcosahedronGeometry(3.5 + r() * 5, 0); g.scale(1.3, 0.55, 1); g.rotateY(r() * 6); g.translate(X + (k - 0.5) * 62, -0.6 + r(), Z + (k - 0.5) * 26 + (r() - 0.5) * 12); loin.push({ g, c: rocs.clone().multiplyScalar(0.8 + r() * 0.4) }); }
    for (let i = 0; i < 6; i++) { const y = 3 + i * 3.1, a = 2.5 - i * 0.2, g = new THREE.CylinderGeometry(a - 0.2, a, 3.1, 14, 1, true); g.translate(X, y + 1.55, Z); loin.push({ g, c: i % 2 ? NOIR : BLANC }); }
    { const g = new THREE.CylinderGeometry(2.1, 2.1, 0.4, 14); g.translate(X, 21.8, Z); loin.push({ g, c: NOIR }); const v = new THREE.CylinderGeometry(1.05, 1.05, 2.2, 10); v.translate(X, 23, Z); loin.push({ g: v, c: C(0xfff0c8) }); const t = new THREE.ConeGeometry(1.5, 1.4, 10); t.translate(X, 24.8, Z); loin.push({ g: t, c: NOIR }); }
  }
  const poses = (L, nom) => { const o = new THREE.Mesh(coudre(L.map((q) => (q.g.index ? q : { ...q, g: q.g }))), mat); o.name = nom; o.matrixAutoUpdate = false; dehors.add(vu.couper(o)); return o; };
  poses(pres, "poses"); poses(loin, "jetee");
  { // les voiles au large
    const p = []; for (const [x, z, e] of [[-60, 210, 1], [40, 320, 1.2], [120, 260, 0.9], [-260, 150, 1.4], [-330, 60, 1.2]]) { const u = z > 100 ? 1 : 0, dx = u ? 1 : 0, dz = u ? 0 : 1; p.push(x, 1, z, x, 10 * e, z, x + 4.4 * e * dx, 1.2, z + 4.4 * e * dz, x - 0.4 * dx, 1, z - 0.4 * dz, x - 0.4 * dx, 8.4 * e, z - 0.4 * dz, x - 3 * e * dx, 1.2, z - 3 * e * dz); }
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf3ece0, side: THREE.DoubleSide, fog: false })); o.name = "voiles"; o.renderOrder = 6; dehors.add(vu.lointain(o, 160));
  }
  // les ombres de tout cela sur le sable : des taches allongées, loin du soleil, d'un seul tenant
  {
    const h = Math.hypot(SOLEIL.x, SOLEIL.z), dx = -SOLEIL.x / h, dz = -SOLEIL.z / h, k = (h / SOLEIL.y) * 0.8, pos = [], uv = [], I = [];
    ombres.forEach(([x, z, w, l, y], i) => { const L = l + y * k * 0.9, cx = x + dx * y * k * 0.55, cz = z + dz * y * k * 0.55; for (const [a, b] of [[-0.6, -0.55], [0.6, -0.55], [-0.6, 0.55], [0.6, 0.55]]) { pos.push(cx - dz * w * a + dx * L * b, SABLE + 0.012, cz + dx * w * a + dz * L * b); uv.push(a * 1.66, b * 1.8); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); });
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)).setIndex(I);
    const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: "varying vec2 vUv; void main() { gl_FragColor = vec4( 0.05, 0.045, 0.06, 0.5 * ( 1.0 - smoothstep( 0.55, 1.0, length( vUv ) ) ) ); }" })); o.name = "ombres_portees"; o.renderOrder = 6; dehors.add(o);
  }
  await pause();

  // ================================================================ le terrain
  // les ganivelles : des lattes, deux fils, un piquet tous les deux mètres et demi ; les bâches de BOLA et de la SFL dessus, sauf du côté de la caméra
  const BX = DIM.TL / 2, BZ = DIM.Tl / 2, H = 1.0, tA = texDe(peindreGanivelle()), tC = texDe(peindreLattes()); tA.colorSpace = THREE.NoColorSpace; tA.wrapT = THREE.ClampToEdgeWrapping;
  const [bc, bg] = toile(1024, 512); bg.drawImage(peindreBache(logoBola), 0, 0); bg.drawImage(peindreBache(sigleSfl), 0, 256); const tB = texDe(bc); tB.wrapS = tB.wrapT = THREE.ClampToEdgeWrapping;
  const { effacer, ouvrirCoin } = creerBarriere({ bx: BX, bz: BZ, parent: city, mats: {
    piquets: { mat: new THREE.MeshLambertMaterial({ color: 0x8f6f4c }), ombre: true }, lattes: { mat: new THREE.MeshLambertMaterial({ map: tC, alphaMap: tA, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), ordre: 7 },
    baches: { mat: new THREE.MeshLambertMaterial({ map: tB, side: THREE.DoubleSide }), ombre: true },
  }, monter([ax, az], [bx, bz]) {
    const o = (x, z, e) => [x + Math.sign(x) * (Math.abs(x) >= BX ? e : 0), z + Math.sign(z) * (Math.abs(z) >= BZ ? e : 0)], [a0, a1] = o(ax, az, 0.05), [b0, b1] = o(bx, bz, 0.05), l = Math.hypot(b0 - a0, b1 - a1), n = Math.round(l / 2.5), camera_ = az < 0 && bz < 0, pq = [], ba = [];
    for (let i = 0; i <= n; i++) { const x = a0 + ((b0 - a0) * i) / n, z = a1 + ((b1 - a1) * i) / n; pq.push(tube(V(x, 0, z), V(x, H + 0.1, z), 0.045, 6)); }
    pq.push(tube(V(a0, H - 0.04, a1), V(b0, H - 0.04, b1), 0.03, 6));
    const ry = -Math.atan2(b1 - a1, b0 - a0), g = new THREE.PlaneGeometry(l, H - 0.02), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, (uv.getX(i) * l) / 2.9); g.rotateY(ry); g.translate((a0 + b0) / 2, H / 2, (a1 + b1) / 2);
    const long = az === bz, face = long ? (az > 0 ? Math.PI : 0) : ax > 0 ? -Math.PI / 2 : Math.PI / 2;
    if (!camera_) (long ? [-12.2, -6.2, 6.2, 12.2, 0] : [-6.2, 6.2]).forEach((s, i) => { const q = new THREE.PlaneGeometry(3, 0.75), w = q.attributes.uv; for (let k = 0; k < 4; k++) w.setY(k, w.getY(k) / 2 + (i % 2 ? 0 : 0.5)); q.rotateY(face); q.translate(long ? s : ax - Math.sign(ax) * 0.012, 0.52, long ? az - Math.sign(az) * 0.012 : s); ba.push(q); });
    return { piquets: mergeGeometries(pq), lattes: g, baches: ba.length ? mergeGeometries(ba) : null };
  } });
  { const o = new THREE.Mesh(coudre(cadresButs({ but: DIM.but, L: DIM.L, tube, couleur: C(0xffc93a) })), new THREE.MeshLambertMaterial({ vertexColors: true })); o.name = "buts"; o.castShadow = true; o.matrixAutoUpdate = false; city.add(o); }
  // les oriflammes, aux quatre coins et derrière les buts : elles bougent un peu
  {
    const [c, g] = toile(256, 1024); [["#0d0d0e", logoBola, 0], ["#f2efe7", null, 128]].forEach(([k, im, x]) => { g.fillStyle = k; g.fillRect(x, 0, 128, 1024); g.save(); g.translate(x + 64, 560); g.rotate(-Math.PI / 2); if (im) { const h = 74; g.drawImage(im, (-h * im.width) / im.height / 2, -h / 2, (h * im.width) / im.height, h); } else { const h = 92, [t, q] = toile(400, 120); q.drawImage(sigleSfl, 0, 0, (120 * sigleSfl.width) / sigleSfl.height, 120); q.globalCompositeOperation = "source-in"; q.fillStyle = "#0d0d0e"; q.fillRect(0, 0, 400, 120); const w = (h * sigleSfl.width) / sigleSfl.height; g.drawImage(t, 0, 0, (120 * sigleSfl.width) / sigleSfl.height, 120, -w / 2, -h / 2, w, h); } g.restore(); });
    const t = texDe(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; const G = [], mats = [];
    [[-17.6, 11.6, 0], [17.6, 11.6, 1], [-18.6, 4.8, 1], [-18.6, -4.8, 0], [18.6, 4.8, 0], [18.6, -4.8, 1], [0, 12.2, 1]].forEach(([x, z, k]) => {
      const q = new THREE.PlaneGeometry(0.72, 3, 2, 8), P = q.attributes.position, U = q.attributes.uv, s = Math.abs(x) > 18 ? Math.sign(x) : 0;
      for (let i = 0; i < P.count; i++) { const u = U.getX(i), v = U.getY(i), w = u * (1 - 0.85 * Math.max(0, v - 0.72) ** 1.4 / 0.17) * 0.72, sensZ = s ? -s : 0, sensX = s ? 0 : -1; P.setXYZ(i, x + sensX * w, 0.7 + v * 3, z + sensZ * w); U.setX(i, (k + u) / 2); }
      q.computeVertexNormals(); G.push(q); mats.push({ g: tube(V(x, 0, z), V(x, 3.75, z), 0.028, 5), c: BLANC });
    });
    const m = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }); m.onBeforeCompile = (o) => { o.uniforms.uTemps = temps; o.vertexShader = "uniform float uTemps;\n" + o.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  { float w = fract( uv.x * 2.0 - 0.0001 ) * ( uv.x > 0.0 ? 1.0 : 0.0 ); float s = sin( uTemps * 2.6 + position.y * 2.1 + position.x + position.z ) * 0.09 * w; transformed.x += s; transformed.z += s; }"); }; m.customProgramCacheKey = () => "bola-plage-oriflammes-v1";
    // (vu de derrière, le tissu a son propre logo, à l'endroit)
    { const suite_ = m.onBeforeCompile; m.onBeforeCompile = (o) => { suite_(o); o.fragmentShader = o.fragmentShader.replace("#include <map_fragment>", "{ vec2 q = vMapUv; if ( ! gl_FrontFacing ) q.x = q.x < 0.5 ? 0.5 - q.x : 1.5 - q.x; diffuseColor *= texture2D( map, q ); }"); }; }
    const o = new THREE.Mesh(mergeGeometries(G), m), p = new THREE.Mesh(coudre(mats), mat); o.name = "oriflammes"; p.name = "hampes"; for (const q of [o, p]) { q.matrixAutoUpdate = false; dehors.add(q); }
  }

  // ---- les reflets des matières brillantes : le ciel et le sable
  {
    const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene(); env.add(dehors.getObjectByName("ciel").clone()); const s = new THREE.Mesh(new THREE.CircleGeometry(300, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.52, 0.38, 0.23) })); s.position.y = -1; env.add(s);
    scene.environment = pm.fromScene(env, 0.02, 0.5, 2000, { size: 128 }).texture; scene.environmentIntensity = 0.7; pm.dispose();
  }
  scene.userData.lumiere = { lampes: [VERS, [0.62, 0.42, 0.66, 0]], eclats: [ECLAT.map((c) => c * 0.92), [0.24, 0.27, 0.34]], ciel: CIEL.map((c) => c * 1.12), rebond: REBOND };
  const image = creerImage(renderer, { largeur, hauteur, msaa: Q.msaa, lissage: Q.fxaa }); image.regler({ halo: 0.4, seuil: 1.6 });

  // ---- l'arrivée : du haut de la dune, la mer se découvre ; on descend entre les oyats, puis la caméra monte à sa place de télé
  const chemin = new THREE.CatmullRomCurve3([V(46, 7.6, -50), V(36, 6.6, -42), V(25, 4.2, -33), V(13, 3.6, -26), V(4, 6.2, -24.5), V(-1.5, 9.5, -24.5)]);
  const visee = new THREE.CatmullRomCurve3([V(4, 3.4, 2), V(0, 2.6, 4), V(-6, 1.8, 6), V(-6, 1.0, 3), V(-3, 0.5, 1), V(0, 0.2, 0)]);
  const lisse = (u) => u * u * (3 - 2 * u), arrivee = (u, pos, vise) => { const s = lisse(Math.min(1, Math.max(0, u))); chemin.getPoint(s, pos); visee.getPoint(s, vise); return { fov: 52 - 12 * s }; };

  const gens = { sol: () => SABLE - 0.012,
    groupes: [[6.6, 12.5, 4, 0.9], [-11.2, 12.7, 3, 0.8], [-19.4, 3.2, 3, 0.8], [19.6, -2.2, 3, 0.8], [-5.8, 12.9, 2, 0.6], [12.4, 12.8, 2, 0.6], [-20.2, -3.0, 2, 0.6], [2.4, 13.6, 1, 0], [20.4, 6.6, 1, 0], [-15.6, 13.2, 1, 0], [0.8, 18.6, 2, 0.7], [-17.6, 17.4, 2, 0.6]],
    tenues: [[0xf0ece2, 0xb9a888, 0x8a6a48], [0x2a2a2e, 0xe4dccb, 0xe9e9e6], [0xe6d3ae, 0x3a4256, 0xe9e9e6], [0x5f8fb0, 0xf0ece2, 0x8a6a48], [0xf2f0ea, 0x26282e, 0x1d1d20], [0xc8705a, 0xe4dccb, 0xe9e9e6], [0x7fa39a, 0xb9a888, 0xe9e9e6], [0x1f2a44, 0xf0ece2, 0x8a6a48]] };

  scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.map) renderer.initTexture(m.map); });
  await pause();
  camera.position.set(0, 9, -26); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); scene.updateMatrixWorld();
  { // l'ombre du décor sur le terrain, une fois ; puis plus de carte d'ombre du tout
    const petit = new THREE.WebGLRenderTarget(4, 4), avant = renderer.getRenderTarget();
    soleil.position.set(...VERS_OMBRE.slice(0, 3)).multiplyScalar(60); soleil.updateMatrixWorld();
    champ.tout = true; renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(petit); renderer.render(scene, camera); renderer.setRenderTarget(avant); petit.dispose(); champ.tout = false;
    ombreDecor.value = ombreFixe(renderer, scene, soleil, Q.carte * 2);
    soleil.position.copy(SOLEIL).multiplyScalar(60); soleil.castShadow = false; renderer.shadowMap.enabled = false; soleil.shadow.map?.dispose(); soleil.shadow.map = null;
  }
  await pause();
  await image.essayer(scene, camera); image.chauffer();

  let neuves = 2; // (les deux premières images dessinent tout : rien n'est à préparer en plein match)
  function rendre(t, vue = null) {
    temps.value = t; for (const f of majTemps) f(t);
    capsules.dessiner(); const tout = champ.tout; if (neuves > 0) { neuves--; champ.tout = true; }
    if (vue) { renderer.setRenderTarget(null); renderer.render(scene, vue); } else image.rendre(scene, camera, t);
    champ.tout = tout;
  }
  return {
    scene, camera, renderer, image, emplacements: {}, envCube: { value: null }, points: { rond: new THREE.Vector3() }, plans: {},
    cadrer() {}, rendre, majTemps, temps, DIM, lyres: null, flashs: null, infos: { terrain: "plage" }, arrivee, effacer, ouvrirCoin, gens,
    pelouse, capsules, majOmbres() {}, majReflets() {}, logos: { bola: logoBola, sfl: sigleSfl, symbole: logoSymbole },
  };
}
