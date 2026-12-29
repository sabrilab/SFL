// La salle de futsal (29/12/2026, Bola : « tu rajoutes une map en salle de futsal »). Un palais des sports comme on en voit partout, en mieux tenu : un
// parquet verni où toute la salle se reflète, des rampes de lumière d'un bout à l'autre, une tribune noire où BOLA est écrit en sièges blancs, des
// tasseaux de bois, des espaliers, des paniers, et l'enseigne sur le mur du fond. Le jour entre par la verrière.
//
// Le terrain est le même que partout (DIM) ; ce que le parquet change au jeu est dans sim/constantes.js (SURFACES). Le repère est celui du plateau : x le
// long du terrain (buts à ± 15 m), z en travers, la caméra de la télé du côté z < 0, dans la salle (de 20 à 28 m, 9 à 13 m de haut).
//
// Le prix : tout le bâtiment est un seul objet et un seul shader (`creerSalle`). Sa lumière est cuite à ses points au chargement (trente lampes, le sol
// qui renvoie son miel, les creux) ; le bois, les parpaings, les sièges, la verrière sont dessinés par le shader, à la mesure du monde : pas de texture,
// et moins de triangles que le city de Marcq. Le sol : rendu/sols.js. L'API est celle de creerHippodrome.
import * as THREE from "three";
import { DIM, svgImage } from "./plateau.js";
import { creerImage, poserTon } from "./rendu/image.js";
import { creerCapsules } from "./rendu/capsules.js";
import { eclatsPour, POTEAUX } from "./rendu/pelouse.js";
import { creerParquet, PARQUET } from "./rendu/sols.js";
import { champ, coudre, creerChamp } from "./rendu/champ.js";
import { cadresButs, creerBarriere } from "./rendu/barriere.js";
import { alea, pause, poutre, texDe, toile, tube } from "./rendu/decor.js";

const QUALITES = {
  jeu: { carte: 768, fxaa: true, msaa: 0 },
  jeuTel: { carte: 1024, fxaa: true, msaa: 0 },
  jeuPlein: { carte: 1536, fxaa: true, msaa: 0 },
  jeuUltra: { carte: 2048, fxaa: false, msaa: 4 },
};

// la salle (m) : les murs, le plafond, les rampes ; la tribune : son pied, ses rangs
const X = 24, Z0 = -30, Z1 = 20.5, HAUT = 13, RAMPES = 11.5, LIGNES = [-9, -3, 3, 9, 15];
const TRIBUNE = { z: 12.7, y: 0.5, rangs: 8, long: 0.85, haut: 0.42, x: 20 };
// ce que le shader dessine sur une surface : l'alpha de sa couleur
const UNI = 1, BOIS = 2, MUR = 3, DOSSIER = 4, ASSISE = 5, VERRE = 6, BAC = 7, ESPALIER = 8, LAMPE = 9, code = (n) => n / 15;

/** « BOLA » en sièges : une case par siège, blanc ou noir (80 × 8). */
function lettres() {
  const F = { B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"], O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"], L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"], A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"] };
  const n = 80, m = 8, d = new Uint8Array(n * m * 4).fill(255), r = alea(5); for (let i = 0; i < n * m; i++) { const k = 8 + r() * 7; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = k; }
  [..."BOLA"].forEach((c, k) => F[c].forEach((l, y) => [...l].forEach((q, x) => { if (q === "1") for (const e of [0, 1]) d.fill(222, ((m - 1 - y - 0) * n + 17 + k * 12 + x * 2 + e) * 4, ((m - 1 - y) * n + 17 + k * 12 + x * 2 + e) * 4 + 3); })));
  const t = new THREE.DataTexture(d, n, m, THREE.RGBAFormat); t.name = "sieges"; t.needsUpdate = true; return t;
}

/** Le bâtiment : ses pièces cousues, leur lumière cuite, un shader. */
function creerSalle(pieces) {
  const g = coudre(pieces), P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, lum = new Uint8Array(n * 4);
  const lampes = LIGNES.flatMap((z) => [-18, -10.8, -3.6, 3.6, 10.8, 18].map((x) => [x, RAMPES, z]));
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 4] / 32767, ny = N[i * 4 + 1] / 32767, nz = N[i * 4 + 2] / 32767; let e = 0;
    for (const [lx, ly, lz] of lampes) { const dx = lx - x, dy = ly - y, dz = lz - z, d2 = dx * dx + dy * dy + dz * dz + 1.5, d = Math.sqrt(d2); if (dy > 0) e += (Math.max(0, dx * nx + dy * ny + dz * nz) * dy) / (d2 * d2) * d * 0.62; }
    const bas = 0.5 - 0.5 * ny, ciel = 0.29 + 0.06 * ny, miel = 0.17 * bas * Math.exp(-Math.max(0, y) * 0.12) + 0.02, creux = z > TRIBUNE.z && y < 5 ? 0.8 : 1, jour = Math.max(0, -nz) * 0.05;
    const v = [(e * 1.02 + ciel + miel * 1.25 + jour) * creux, (e + ciel + miel * 0.86 + jour) * creux, (e * 0.95 + ciel * 1.06 + miel * 0.55 + jour * 1.2) * creux];
    for (let k = 0; k < 3; k++) lum[i * 4 + k] = Math.min(255, v[k] * 127.5);
  }
  g.setAttribute("aLum", new THREE.BufferAttribute(lum, 4, true));
  const m = new THREE.ShaderMaterial({ uniforms: { tSieges: { value: lettres() } },
    vertexShader: `attribute vec4 color; attribute vec4 aLum; varying vec4 vC; varying vec3 vL; varying vec3 vP; varying vec3 vN;
      void main() { vC = color; vL = aLum.rgb * 2.0; vec4 q = modelMatrix * vec4( position, 1.0 ); vP = q.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: `varying vec4 vC; varying vec3 vL; varying vec3 vP; varying vec3 vN; uniform sampler2D tSieges;
      float h1( float n ) { return fract( sin( n * 91.17 ) * 43758.5453 ); }
      // un créneau de largeur l (part de la période), lissé, qui tend vers sa moyenne quand il devient plus fin qu'un pixel
      float cren( float u, float l, float f ) { float e = abs( fract( u ) - 0.5 ) * 2.0, w = clamp( f * 1.4, 0.001, 1.0 ); return mix( smoothstep( l + w, l - w, e ), l, smoothstep( 0.45, 1.2, f ) ); }
      void main() {
        int c = int( vC.a * 15.0 + 0.5 ); vec3 b = vC.rgb, plus = vec3( 0.0 ), nn = abs( vN ); float u = nn.x > 0.5 ? vP.z : vP.x; vec3 lum = vL;
        if ( c == ${LAMPE} ) { gl_FragColor = vec4( b * 9.0, 1.0 ); }
        else {
          if ( c == ${BOIS} ) { // les tasseaux : neuf centimètres, chacun sa teinte, l'ombre entre deux
            float q = u / 0.09, f = fwidth( q ), k = h1( floor( q ) ); b *= mix( 1.0, 0.72 + 0.5 * k, 1.0 - smoothstep( 0.3, 1.0, f ) ) * mix( 0.12, 1.0, cren( q, 0.7, f ) );
          } else if ( c == ${MUR} ) { // les parpaings peints
            vec2 q = vec2( u / 0.4, vP.y / 0.2 ); q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 f = fwidth( q ), e = abs( fract( q ) - 0.5 ); float j = max( smoothstep( 0.47 - f.x, 0.49, e.x ), smoothstep( 0.44 - f.y, 0.48, e.y ) );
            b *= 1.0 - 0.13 * j * ( 1.0 - smoothstep( 0.2, 0.7, max( f.x, f.y ) ) ) - 0.03 * h1( floor( q.x ) + 7.0 * floor( q.y ) );
          } else if ( c == ${DOSSIER} || c == ${ASSISE} ) { // les sièges : une coque de cinquante centimètres, un jour entre deux
            float q = ( ${TRIBUNE.x.toFixed(1)} - vP.x ) * 2.0, f = fwidth( q ), rang = floor( ( vP.z - ${TRIBUNE.z.toFixed(2)} ) / ${TRIBUNE.long} );
            vec3 s = texture2D( tSieges, vec2( ( floor( q ) + 0.5 ) / 80.0, ( rang + 0.5 ) / 8.0 ) ).rgb; s *= s; float coque = cren( q, 0.84, f ), e = abs( fract( q ) - 0.5 ) * 2.0;
            b = mix( vec3( 0.012 ), s * ( c == ${DOSSIER} ? 1.0 - 0.25 * e * e : 0.72 ), coque );
          } else if ( c == ${VERRE} ) { // la verrière : un verre dépoli, plus clair en haut, ses montants
            float q = ( u + 2.0 ) / 4.0, f = fwidth( q ), m = cren( q, 0.86, f ) * ( 1.0 - 0.85 * cren( u / 1.0, 0.05, fwidth( u ) ) ) * ( 1.0 - 0.85 * smoothstep( 0.05, 0.03, abs( vP.y - 8.55 ) ) );
            float g = smoothstep( 6.9, 10.2, vP.y ); b = mix( b * lum, mix( vec3( 0.95, 1.06, 1.14 ), vec3( 1.5, 1.72, 2.0 ), g ), m ); lum = vec3( 1.0 );
          } else if ( c == ${BAC} ) { float q = vP.x / 0.28; b *= mix( 0.62, 1.0, cren( q, 0.62, fwidth( q ) ) ); // le bac acier du toit
          } else if ( c == ${ESPALIER} ) { // les barreaux
            float q = vP.y / 0.15, k = max( cren( q, 0.3, fwidth( q ) ), cren( u / 0.9 + 0.5, 0.09, fwidth( u / 0.9 ) ) ); b *= mix( 0.13, 1.0, k );
          }
          gl_FragColor = vec4( b * lum + plus, 1.0 );
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; return o;
}

export async function creerFutsal(renderer, options = {}) {
  const { qualite = "jeuTel", base = "/jeu/plateau/", largeur = 1080, hauteur = 1920 } = options;
  const Q = QUALITES[qualite] || QUALITES.jeuTel, r = alea(2927);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d0d0e); poserTon(renderer, 1.0);
  renderer.shadowMap.enabled = false; // (toutes les ombres sont dans la carte des capsules)
  const temps = { value: 0 }, majTemps = [], camera = new THREE.PerspectiveCamera(35, largeur / hauteur, 0.1, 200);
  const salle = new THREE.Group(); salle.name = "st_salle"; scene.add(salle); // (la réalité augmentée le cache)
  const city = new THREE.Group(); city.name = "city"; scene.add(city);
  const vu = creerChamp(scene), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const [logoSymbole, logoBola, sigleSfl] = await Promise.all([svgImage(base + "symbole-blanc.svg"), svgImage(base + "logo-blanc.svg"), svgImage(base + "sfl.svg")]);
  await pause();

  // ---- la lumière des joueurs et du sol : trois grandes lampes douces au lieu de cinq rampes, le même compte ; la salle claire, le parquet qui renvoie son miel
  const PLACES = [[-9.5, RAMPES, 2.5, 1], [9.5, RAMPES, 2.5, 1], [0, RAMPES, -7.5, 1]], TOTAL = [0.93, 0.9, 0.85], CIEL = [0.4, 0.4, 0.41];
  scene.userData.lumiere = { lampes: PLACES, eclats: eclatsPour(PLACES, TOTAL), ciel: CIEL.map((c) => c * 1.05), rebond: [0.2, 0.135, 0.075] };
  const hemi = new THREE.HemisphereLight(0xffffff, 0xc79a66, 2.2); scene.add(hemi); const jour = new THREE.DirectionalLight(0xfff6ea, 1.6); jour.position.set(-4, 12, -8); scene.add(jour, jour.target); // (les buts)

  // ---- le bâtiment
  const C = (hex) => new THREE.Color(hex), BLANC = C(0xe6e5e2), MIEL = C(0xb57f4a), NOIR = C(0x17181a), ACIER = C(0x3a3c40), BETON = C(0x55565a), CRAIE = C(0xefece4);
  const pieces = [], dresser = (g, c, k = UNI) => pieces.push({ g, c, k: code(k) });
  /** Un pan plat : le coin bas gauche, vu de la salle, large de l, haut de h, tourné de ry. Découpé tous les trois mètres : la lumière y est cuite. */
  const pan = (x, y, z, l, h, ry, c, k) => { const g = new THREE.PlaneGeometry(l, h, Math.max(1, Math.round(l / 3)), Math.max(1, Math.round(h / 2.2))); g.rotateY(ry); g.translate(x, y + h / 2, z); dresser(g, c, k); };
  const bloc = (x0, x1, y0, y1, z0, z1, c, k) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); dresser(g, c, k); };
  const LZ = Z1 - Z0, ZM = (Z0 + Z1) / 2, EST = -Math.PI / 2, OUEST = Math.PI / 2, SUD = Math.PI;
  for (const s of [-1, 1]) { // les bouts : le bois jusqu'à 3,2 m, le mur clair, l'enseigne (plus bas), les espaliers, un panier de chaque côté
    const ry = s < 0 ? OUEST : EST, x = s * X;
    pan(x, 0, ZM, LZ, 3.2, ry, MIEL, BOIS); pan(x, 3.2, ZM, LZ, HAUT - 3.2, ry, BLANC, MUR);
    bloc(x - 0.05, x + 0.05, 3.16, 3.26, Z0, Z1, NOIR, UNI);
    for (const z of [-15.3, -12.6, 12.6, 15.3]) pan(x - s * 0.16, 0.12, z, 2.7, 2.6, ry, C(0xc99a63), ESPALIER);
    for (const z of [-9.4, 9.4]) {
      bloc(x - s * 1.2 - 0.02, x - s * 1.2 + 0.02, 2.9, 3.95, z - 0.9, z + 0.9, CRAIE, UNI); bloc(x - s * 1.24 - 0.012, x - s * 1.24 + 0.012, 3.05, 3.5, z - 0.3, z + 0.3, NOIR, UNI);
      dresser(poutre(V(x, 3.6, z - 0.5), V(x - s * 1.2, 3.6, z - 0.5), 0.07), NOIR); dresser(poutre(V(x, 3.6, z + 0.5), V(x - s * 1.2, 3.6, z + 0.5), 0.07), NOIR); dresser(poutre(V(x, 2.6, z), V(x - s * 1.2, 3.1, z), 0.06), NOIR);
      const a = new THREE.TorusGeometry(0.225, 0.013, 5, 14); a.rotateX(Math.PI / 2); a.translate(x - s * 1.56, 3.05, z); dresser(a, C(0xff8a4c), UNI);
    }
  }
  // la tribune : huit rangs, deux escaliers, un muret noir à son pied ; au-dessus, la verrière
  const T = TRIBUNE, haut = T.y + T.rangs * T.haut, zh = T.z + T.rangs * T.long;
  pan(0, 0, T.z, 2 * T.x + 2, 1.0, SUD, NOIR, UNI); bloc(-T.x - 1, T.x + 1, 0.98, 1.05, T.z - 0.03, T.z + 0.05, CRAIE, UNI);
  for (let i = 0; i < T.rangs; i++) {
    const y = T.y + i * T.haut, z = T.z + i * T.long;
    const dessus = new THREE.PlaneGeometry(2 * T.x + 2, T.long, 14, 1); dessus.rotateX(-Math.PI / 2); dessus.translate(0, y, z + T.long / 2); dresser(dessus, BETON, UNI);
    if (i) pan(0, y - T.haut, z, 2 * T.x + 2, T.haut, SUD, C(0x44454a), UNI);
    for (const [a, b] of [[-T.x, -14], [-12.8, 12.8], [14, T.x]]) { // (les sièges, entre les escaliers : une assise, un dossier incliné)
      const l = b - a, n = Math.max(1, Math.round(l / 4)), m = (a + b) / 2;
      const s = new THREE.PlaneGeometry(l, 0.4, n, 1); s.rotateX(-Math.PI / 2); s.translate(m, y + 0.43, z + 0.52); dresser(s, NOIR, ASSISE);
      const d = new THREE.PlaneGeometry(l, 0.42, n, 1); d.rotateX(0.16); d.rotateY(Math.PI); d.translate(m, y + 0.62, z + 0.74); dresser(d, NOIR, DOSSIER);
    }
    for (const x of [-13.4, 13.4]) bloc(x - 0.6, x + 0.6, y, y + T.haut / 2, z + T.long / 2, z + T.long, C(0x8b8c90), UNI);
  }
  { const g = new THREE.PlaneGeometry(2 * T.x + 2, Z1 - zh, 14, 1); g.rotateX(-Math.PI / 2); g.translate(0, haut, (zh + Z1) / 2); dresser(g, BETON, UNI); }
  for (const s of [-1, 1]) { // (ses deux joues)
    const f = new THREE.Shape([new THREE.Vector2(T.z, 0), new THREE.Vector2(Z1, 0), new THREE.Vector2(Z1, haut + 1), new THREE.Vector2(zh, haut + 1), new THREE.Vector2(T.z, 1.05)]), g = new THREE.ShapeGeometry(f); g.rotateY(-Math.PI / 2); g.translate(0, 0, 0);
    if (s > 0) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; g.attributes.normal.array.forEach((_, k, a) => { if (k % 3 === 0) a[k] = 1; }); }
    g.translate(s * (T.x + 1), 0, 0); dresser(g, NOIR, UNI);
  }
  for (const [z, ry, y0] of [[Z1, SUD, haut], [Z0, 0, 3]]) {
    pan(0, y0, z, 2 * X, 6.9 - y0, ry, BLANC, MUR); pan(0, 6.9, z, 2 * X - 4, 3.3, ry, C(0x2a2b2e), VERRE); for (const x of [-X + 1, X - 1]) pan(x, 6.9, z, 2, 3.3, ry, BLANC, MUR); pan(0, 10.2, z, 2 * X, HAUT - 10.2, ry, BLANC, MUR);
  }
  pan(0, 0, Z0, 2 * X, 3, 0, MIEL, BOIS); for (const x of [-13, 13]) { bloc(x - 1.1, x + 1.1, 0, 2.3, Z0, Z0 + 0.12, NOIR, UNI); bloc(x - 0.02, x + 0.02, 0, 2.3, Z0 + 0.1, Z0 + 0.14, C(0x77787c), UNI); }
  // autour du terrain : les bancs des deux équipes, un tapis roulé, le chariot des ballons
  for (const x of [-6.5, 6.5]) { bloc(x - 2.2, x + 2.2, 0.42, 0.48, 11.75, 12.15, MIEL, UNI); for (const d of [-1.8, 0, 1.8]) bloc(x + d - 0.04, x + d + 0.04, 0, 0.42, 11.8, 12.1, NOIR, UNI); }
  for (const s of [-1, 1]) bloc(s * 21.5 - 1.2, s * 21.5 + 1.2, 0, 0.5, -14, -9, C(0x26282c), UNI);
  for (let k = 0; k < 7; k++) { const g = new THREE.IcosahedronGeometry(0.108, 1); g.translate(-18.6 + (k % 4) * 0.24 + (k > 3 ? 0.12 : 0), k > 3 ? 0.95 : 0.77, 11.9); dresser(g, k % 3 ? CRAIE : NOIR, UNI); }
  bloc(-18.8, -17.7, 0.62, 0.66, 11.65, 12.15, ACIER, UNI); for (const x of [-18.75, -17.75]) for (const z of [11.7, 12.1]) bloc(x - 0.02, x + 0.02, 0, 0.95, z - 0.02, z + 0.02, ACIER, UNI);
  { const o = creerSalle(pieces); o.name = "batiment"; o.renderOrder = 1; salle.add(vu.couper(o)); }
  await pause();

  // le toit, à part : le bac, les fermes d'acier noir, les rampes (la caméra de la télé ne le voit jamais)
  {
    const p = []; const bac = new THREE.PlaneGeometry(2 * X, LZ, 12, 12); bac.rotateX(Math.PI / 2); bac.translate(0, HAUT, ZM); p.push({ g: bac, c: C(0x9a9a98), k: code(BAC) });
    for (let k = 0; k < 8; k++) {
      const x = -21 + k * 6, b = 11.75, h = 12.85, z0 = -14, pas = 2.15; p.push({ g: poutre(V(x, b, z0), V(x, b, Z1), 0.14), c: ACIER, k: code(UNI) }, { g: poutre(V(x, h, z0), V(x, h, Z1), 0.14), c: ACIER, k: code(UNI) });
      for (let z = z0, i = 0; z < Z1 - 0.5; z += pas, i++) p.push({ g: tube(V(x, i % 2 ? h : b, z), V(x, i % 2 ? b : h, Math.min(Z1, z + pas)), 0.045, 4), c: ACIER, k: code(UNI) });
    }
    for (const z of LIGNES) {
      const g = new THREE.PlaneGeometry(40, 0.4, 20, 1); g.rotateX(Math.PI / 2); g.translate(0, RAMPES, z); p.push({ g, c: C(0xfff4e4), k: code(LAMPE) });
      for (const s of [-1, 1]) { const j = new THREE.PlaneGeometry(40, 0.14); if (s < 0) j.rotateY(Math.PI); j.translate(0, RAMPES + 0.07, z + s * 0.2); p.push({ g: j, c: ACIER, k: code(UNI) }); }
    }
    const o = creerSalle(p); o.name = "toit"; o.renderOrder = 2; salle.add(vu.couper(o, 12));
  }
  await pause();

  // les enseignes : le grand logo aux deux bouts, la frise au-dessus de la tribune (une seule toile : en haut l'enseigne, en bas la frise)
  {
    const [c, g] = toile(1024, 640); g.fillStyle = "#0b0b0c"; g.fillRect(0, 0, 1024, 640);
    const ecrire = (im, cx, cy, h) => { const w = (h * im.width) / im.height; g.drawImage(im, cx - w / 2, cy - h / 2, w, h); };
    ecrire(logoBola, 512, 205, 170); ecrire(logoBola, 256, 525, 88); ecrire(sigleSfl, 768, 525, 104);
    const t = texDe(c); t.wrapT = THREE.ClampToEdgeWrapping; const G = [];
    const poser = (l, h, ry, x, y, z, v0, v1, n = 1) => { const q = new THREE.PlaneGeometry(l, h), uv = q.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * n, v0 + (v1 - v0) * uv.getY(i)); q.rotateY(ry); q.translate(x, y, z); G.push(q); };
    for (const s of [-1, 1]) poser(13, 5.2, s < 0 ? OUEST : EST, s * (X - 0.06), 6.5, 0, 1 - 410 / 640, 1);
    poser(40, 1.75, SUD, 0, haut + 1.75, Z1 - 0.05, 0, 230 / 640, 5);
    const { mergeGeometries } = await import("three/examples/jsm/utils/BufferGeometryUtils.js");
    const o = new THREE.Mesh(mergeGeometries(G), new THREE.MeshBasicMaterial({ map: t, color: 0xb9b6b0 })); o.name = "enseignes"; o.matrixAutoUpdate = false; o.renderOrder = 1; salle.add(o);
  }

  // ================================================================ le terrain
  // le parquet va jusqu'aux murs ; la quatrième lampe de la carte des ombres est la caméra vue sous le sol : le reflet des joueurs (rendu/sols.js)
  const capsules = creerCapsules(renderer, { lampes: [...PLACES, [0, -10, -24, -1]], tan: 0.1, px: Q.carte, fixes: POTEAUX });
  const pelouse = creerParquet({ lampes: PLACES, eclats: scene.userData.lumiere.eclats, ciel: CIEL, capsules, salle: [-X, X, Z0, Z1], plafond: RAMPES, X: [-X, X], Z: [Z0, T.z], logo: logoSymbole });
  city.add(pelouse.groupe);

  // la rambarde : des panneaux pleins, noirs, une arête blanche, BOLA et la SFL en alternance ; dehors, leurs pieds
  const [tc, tg] = toile(2048, 256); tg.fillStyle = "#0c0c0d"; tg.fillRect(0, 0, 2048, 256); tg.fillStyle = "#e9e7e2"; tg.fillRect(0, 0, 2048, 13);
  { const im = [logoBola, sigleSfl]; im.forEach((q, k) => { const h = k ? 128 : 108, w = (h * q.width) / q.height; tg.drawImage(q, 512 + k * 1024 - w / 2, 138 - h / 2, w, h); }); tg.fillStyle = "#1d1d1f"; for (const x of [0, 1024]) tg.fillRect(x - 1, 13, 3, 243); }
  const tR = texDe(tc); tR.wrapT = THREE.ClampToEdgeWrapping; tR.anisotropy = 8;
  const { effacer, ouvrirCoin } = creerBarriere({ bx: DIM.TL / 2, bz: DIM.Tl / 2, parent: city, mats: { panneaux: { mat: new THREE.MeshBasicMaterial({ map: tR, color: 0xc4c1bb }) } },
    monter([ax, az], [bx, bz]) {
      const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, n = Math.max(1, Math.round(l / 2)), ex = 0.05; let nx = -uz, nz = ux; if (nx * (ax + bx) + nz * (az + bz) > 0) { nx = -nx; nz = -nz; } // (n : vers le terrain)
      // (vu du terrain, la droite est du côté de n × haut)
      const sens = nz * ux - nx * uz > 0 ? 1 : -1, pos = [], uv = [], nor = [], I = [];
      const face = (y0, y1, d0, d1, v0, v1, nn, lisse) => { const k = pos.length / 3; for (let i = 0; i <= n; i++) { const s = (l * i) / n; for (const [y, d, v] of [[y0, d0, v0], [y1, d1, v1]]) { pos.push(ax + ux * s - nx * d, y, az + uz * s - nz * d); nor.push(...nn); uv.push(lisse ? 0.002 : (sens > 0 ? s : l - s) / 8, v); } }
        for (let i = 0; i < n; i++) { const q = k + i * 2, a = [q, q + 2, q + 1, q + 1, q + 2, q + 3]; I.push(...(sens > 0 === !(nn[0] * nx + nn[2] * nz < -0.5) ? a : [a[0], a[2], a[1], a[3], a[5], a[4]])); } };
      face(PARQUET, 1.0, 0, 0, 0, 1, [nx, 0, nz]); face(1.0, 1.0, 0, ex, 0.99, 0.99, [0, 1, 0], true); face(PARQUET, 1.0, ex, ex, 0.1, 0.1, [-nx, 0, -nz], true);
      return { panneaux: new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)).setIndex(I) };
    } });
  // les buts : rayés noir et blanc, comme au futsal
  { const o = new THREE.Mesh(coudre(cadresButs({ but: DIM.but, L: DIM.L, tube, couleur: C(0xf1efe9), bande: C(0x121214), rayure: 0.25, fond: C(0x9a9b9e) })), new THREE.MeshLambertMaterial({ vertexColors: true })); o.name = "buts"; o.matrixAutoUpdate = false; city.add(o); }
  await pause();

  // ---- les reflets des matières brillantes (le ballon, les chaussures) : la salle en six pans
  {
    const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene(), M = (r_, v, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r_, v, b), side: THREE.BackSide });
    const boite = new THREE.Mesh(new THREE.BoxGeometry(48, 13, 50), [M(0.3, 0.27, 0.23), M(0.3, 0.27, 0.23), M(0.2, 0.2, 0.21), M(0.34, 0.21, 0.11), M(0.32, 0.34, 0.37), M(0.3, 0.3, 0.3)]); boite.position.y = 6.5; env.add(boite);
    for (const z of LIGNES) { const q = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.6, 8) })); q.position.set(0, RAMPES, z); env.add(q); }
    scene.environment = pm.fromScene(env, 0.02, 0.5, 100, { size: 128, position: V(0, 1.2, 0) }).texture; scene.environmentIntensity = 0.8; pm.dispose();
  }
  const image = creerImage(renderer, { largeur, hauteur, msaa: Q.msaa, lissage: Q.fxaa }); image.regler({ halo: 0.42, seuil: 1.5 });

  // ---- l'arrivée : on entre par la porte du fond, on longe la rambarde, puis la caméra monte à sa place de télé
  const chemin = new THREE.CatmullRomCurve3([V(21.5, 1.7, -20), V(18.8, 1.7, -13.5), V(12, 2.1, -13), V(5, 3.8, -16), V(0, 7.2, -21), V(-1.5, 9.5, -24.5)]);
  const visee = new THREE.CatmullRomCurve3([V(6, 2.6, -2), V(0, 2.2, 1), V(-7, 1.4, 1.5), V(-5, 0.8, 1), V(-2, 0.4, 0.5), V(0, 0.2, 0)]);
  const lisse = (u) => u * u * (3 - 2 * u), arrivee = (u, pos, vise) => { const s = lisse(Math.min(1, Math.max(0, u))); chemin.getPoint(s, pos); visee.getPoint(s, vise); return { fov: 52 - 12 * s }; };

  // ---- ceux qui regardent : dans les rangs, debout devant leur siège ; quelques-uns derrière les buts
  const sol = (x, z) => (z > T.z && Math.abs(x) < T.x + 1 ? T.y + T.haut * Math.min(T.rangs, Math.floor((z - T.z) / T.long)) : PARQUET);
  const gens = { sol, caler(p) { if (p.z > T.z - 0.6) { const k = Math.max(0, Math.min(T.rangs - 1, Math.round((p.z - T.z) / T.long))); p.z = T.z + k * T.long + 0.17; p.x = Math.round(p.x * 2) / 2 + 0.25; } },
    groupes: [[6.2, 13.6, 4, 1.4], [-8.6, 13.9, 4, 1.5], [-19.3, 3.6, 3, 0.8], [19.4, -2.2, 3, 0.8], [-1.6, 13.0, 2, 0.8], [11.2, 14.4, 3, 1.2], [-11.8, 15.2, 2, 0.8], [2.4, 14.8, 2, 0.9], [-19.8, -4.4, 1, 0], [16.4, 13.2, 1, 0]],
    tenues: [[0xe8e6e0, 0x1c1c20, 0xe9e9e6], [0x2a2a2e, 0x20222a, 0xe9e9e6], [0x9a9da3, 0x232325, 0x1d1d20], [0x2f4270, 0x2a3348, 0xe9e9e6], [0x7d2a38, 0x202024, 0xe9e9e6], [0xc8c3b8, 0x2a3348, 0x1d1d20], [0x3f6a5c, 0x232325, 0xe9e9e6], [0x5f7ea6, 0x1c1c20, 0xd9d4c8]] };
  void r;

  scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.map) renderer.initTexture(m.map); });
  await pause();
  camera.position.set(0, 9, -24); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); scene.updateMatrixWorld();
  await image.essayer(scene, camera); image.chauffer();

  let neuves = 2; // (les deux premières images dessinent tout : rien n'est à préparer en plein match)
  function rendre(t, vue = null) {
    temps.value = t; for (const f of majTemps) f(t);
    pelouse.regarder(vue ?? camera); capsules.dessiner(); const tout = champ.tout; if (neuves > 0) { neuves--; champ.tout = true; }
    if (vue) { renderer.setRenderTarget(null); renderer.render(scene, vue); } else image.rendre(scene, camera, t);
    champ.tout = tout;
  }
  return {
    scene, camera, renderer, image, emplacements: {}, envCube: { value: null }, points: { rond: new THREE.Vector3() }, plans: {},
    cadrer() {}, rendre, majTemps, temps, DIM, lyres: null, flashs: null, infos: { terrain: "futsal" }, arrivee, effacer, ouvrirCoin, gens,
    pelouse, capsules, majOmbres() {}, majReflets() {}, logos: { bola: logoBola, sfl: sigleSfl, symbole: logoSymbole },
  };
}
