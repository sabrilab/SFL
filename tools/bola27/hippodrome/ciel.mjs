// Le ciel de l'hippodrome de Marcq (22/12/2026, Bola : « un réalisme digne de Unreal Engine avec Fortnite ») : un début
// d'après-midi de décembre, du bleu, de gros nuages éclairés par le soleil du match. Les nuages sont un vrai volume (une
// couche de 900 m d'épaisseur, traversée pas à pas, la lumière du soleil suivie dans le nuage) : trop lourd pour un
// téléphone, donc peint une fois ici, et le jeu ne lit plus qu'une image (plateau-hippodrome.js, le ciel).
//
//   BOLA27_CHROMIUM=/opt/pw-browsers/chromium node tools/bola27/hippodrome/ciel.mjs [--lieu plage] [--largeur 4096] [--sortie fichier.webp]
//
// (29/12) --lieu plage : le ciel de la plage (plateau-plage.js), une fin de journée d'été : le même soleil, un peu plus bas, moins de nuages, tout plus chaud.
//
// L'image : u, le tour de l'horizon (atan(z, x)) ; v, du bas (l'horizon) au haut (le zénith), la hauteur à la puissance 1,6
// (plus de finesse près de l'horizon, là où l'on regarde) ; les couleurs linéaires divisées par deux, puis codées en sRGB.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const PLAGE = arg("lieu", "marcq") === "plage";
const L = +arg("largeur", PLAGE ? 3072 : 4096), H = L / 8, SORTIE = arg("sortie", new URL(`../../../public/jeu/${PLAGE ? "plage" : "hippodrome"}/ciel.webp`, import.meta.url).pathname);
const SOLEIL = PLAGE ? [-0.74, 0.44, -0.5] : [-0.74, 0.5, -0.5]; // (plateau-hippodrome.js et plateau-plage.js, soleilDir)

const FRAG = `#version 300 es
precision highp float; precision highp int; out vec4 sortie; uniform vec2 uTaille; uniform vec3 uSoleil; uniform float uX;
const float BAS = 950.0, HAUT = 2050.0;
float h3( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yzx + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
// la matière du nuage en p (m) : de grosses masses au fond plat et au sommet rond, bourgeonnantes, effilochées au bord
float nuage( vec3 p, bool fin ) {
  float h = ( p.y - BAS ) / ( HAUT - BAS ); if ( h < 0.0 || h > 1.0 ) return 0.0;
  vec3 q = p * 0.001;
  float grand = n3( q * vec3( 0.42, 0.25, 0.42 ) + vec3( 21.3, 1.0, 5.6 ) ) * 0.66 + n3( q * vec3( 1.1, 0.8, 1.1 ) + 4.7 ) * 0.34;
  float profil = smoothstep( 0.0, 0.07, h ) * ( 1.0 - smoothstep( 0.12, 1.0, h ) * 0.92 );
  float d = grand - ( 1.0 - 0.475 * profil );
  if ( d < -0.16 ) return 0.0;
  float b = abs( n3( q * 2.6 + 1.7 ) * 2.0 - 1.0 ) * 0.52 + abs( n3( q * 5.4 + 8.1 ) * 2.0 - 1.0 ) * 0.28;
  if ( fin ) b += abs( n3( q * 11.5 + 2.9 ) * 2.0 - 1.0 ) * 0.14 + n3( q * 25.0 ) * 0.1; else b += 0.09;
  return clamp( ( d + ( b - 0.36 ) * 0.36 ) * 6.0, 0.0, 1.0 );
}
void main() {
  vec2 uv = vec2( gl_FragCoord.x + uX, gl_FragCoord.y ) / uTaille; float az = uv.x * 6.2831853, el = pow( uv.y, 1.6 ) * 1.5707963;
  vec3 d = vec3( cos( az ) * cos( el ), sin( el ), sin( az ) * cos( el ) ), S = normalize( uSoleil ); float ds = dot( d, S );
  // la voûte : le bleu qui pâlit vers l'horizon, un voile chaud du côté du soleil
  vec3 HORIZON = vec3( 0.74, 0.87, 1.0 ), ZENITH = vec3( 0.1, 0.29, 0.72 );
  vec3 voute = mix( HORIZON, ZENITH, 1.0 - exp( - max( d.y, 0.0 ) * 2.9 ) ); float hz = exp( - max( d.y, 0.0 ) * 5.0 );
  voute += vec3( 1.0, 0.84, 0.6 ) * ( pow( max( ds, 0.0 ), 5.0 ) * 0.2 + pow( max( ds, 0.0 ), 40.0 ) * 0.35 ) + vec3( 0.16, 0.11, 0.05 ) * hz * ( 0.45 + 0.55 * ds );
  // de très hauts voiles, étirés
  { vec2 c = d.xz / ( d.y + 0.12 ); float v = n3( vec3( c * vec2( 1.1, 3.6 ) + 3.0, 1.0 ) ) * 0.55 + n3( vec3( c * vec2( 2.6, 8.5 ), 5.0 ) ) * 0.3 + n3( vec3( c * vec2( 6.0, 19.0 ), 9.0 ) ) * 0.15; voute = mix( voute, vec3( 0.95, 0.96, 0.98 ), smoothstep( 0.5, 0.85, v ) * 0.3 * smoothstep( 0.03, 0.25, d.y ) ); }
  vec3 c = vec3( 0.0 ); float T = 1.0, moyen = 0.0, poids = 0.0;
  if ( d.y > 0.012 ) {
    float t0 = BAS / d.y, t1 = min( HAUT / d.y, t0 + 9000.0 ); const int N = 84; float pas = ( t1 - t0 ) / float( N );
    float t = t0 + pas * ( 0.25 + 0.5 * h3( vec3( gl_FragCoord.xy, uX ) ) );
    float g = 0.5, phase = 0.62 + 0.2 * min( 2.2, ( 1.0 - g * g ) / pow( 1.0 + g * g - 2.0 * g * ds, 1.5 ) );
    for ( int i = 0; i < N && T > 0.02; i ++, t += pas ) {
      vec3 p = d * t; float m = nuage( p, true ); if ( m <= 0.003 ) continue;
      float tau = 0.0, l = 45.0; vec3 q = p; for ( int k = 0; k < 5; k ++ ) { q += S * l; tau += nuage( q, k < 2 ) * l; l *= 1.75; }
      float h = ( p.y - BAS ) / ( HAUT - BAS ), soleil = exp( - tau * 0.0068 ) + 0.3 * exp( - tau * 0.0016 ), poudre = 1.0 - 0.45 * exp( - m * 5.0 );
      vec3 L = vec3( 1.5, 1.38, 1.18 ) * soleil * phase * poudre * 1.3 + mix( vec3( 0.36, 0.43, 0.55 ), vec3( 0.52, 0.62, 0.78 ), h );
      float a = 1.0 - exp( - m * pas * 0.0105 ); c += T * a * L; moyen += T * a * t; poids += T * a; T *= 1.0 - a;
    }
  }
  // au loin, les nuages se fondent dans la brume de l'horizon
  float loin = poids > 0.0 ? 1.0 - exp( - pow( moyen / poids / 17000.0, 1.4 ) ) : 0.0;
  vec3 ciel = voute * T + mix( c, voute * ( 1.0 - T ), loin );
  ciel = mix( ciel, voute, ( 1.0 - smoothstep( 0.012, 0.05, d.y ) ) );
  vec3 s = clamp( ciel * 0.5, 0.0, 1.0 ); s = mix( s * 12.92, 1.055 * pow( s, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, s ) );
  sortie = vec4( s + ( h3( vec3( gl_FragCoord.xy, 3.0 + uX ) ) - 0.5 ) / 255.0, 1.0 );
}`;
/** Ce qui change à la plage : [de la version de Marcq, à celle-là]. */
const TEINTES = PLAGE ? [
  ["vec3 HORIZON = vec3( 0.74, 0.87, 1.0 ), ZENITH = vec3( 0.1, 0.29, 0.72 );", "vec3 HORIZON = mix( vec3( 0.7, 0.83, 0.96 ), vec3( 1.04, 0.9, 0.74 ), pow( 0.5 + 0.5 * dot( normalize( d.xz ), normalize( S.xz ) ), 1.6 ) ), ZENITH = vec3( 0.07, 0.25, 0.66 );"],
  ["vec3( 1.0, 0.84, 0.6 ) * ( pow( max( ds, 0.0 ), 5.0 ) * 0.2", "vec3( 1.0, 0.78, 0.5 ) * ( pow( max( ds, 0.0 ), 5.0 ) * 0.24"],
  ["grand - ( 1.0 - 0.475 * profil )", "grand - ( 1.0 - 0.425 * profil )"],
  ["vec3( 1.5, 1.38, 1.18 ) * soleil", "vec3( 1.62, 1.32, 1.0 ) * soleil"],
  ["mix( vec3( 0.36, 0.43, 0.55 ), vec3( 0.52, 0.62, 0.78 ), h )", "mix( vec3( 0.44, 0.44, 0.52 ), vec3( 0.54, 0.62, 0.78 ), h )"],
] : [];
const PEINDRE = TEINTES.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error("ciel : « " + a.slice(0, 40) + " » n'est plus dans le shader"); return s.replace(a, b); }, FRAG);

const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await nav.newPage(); page.on("console", (m) => console.log(m.text()));
const url = await page.evaluate(async ({ FRAG, L, H, SOLEIL }) => {
  const N = 32, l = L / N, c = document.createElement("canvas"); c.width = l; c.height = H; const g = c.getContext("webgl2", { preserveDrawingBuffer: true });
  const f = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; };
  const p = g.createProgram(); g.attachShader(p, f(g.VERTEX_SHADER, "#version 300 es\nvoid main() { gl_Position = vec4( vec2( gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0 ), 0.0, 1.0 ); }")); g.attachShader(p, f(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(p); g.useProgram(p);
  g.uniform2f(g.getUniformLocation(p, "uTaille"), L, H); g.uniform3f(g.getUniformLocation(p, "uSoleil"), ...SOLEIL);
  const sortie = document.createElement("canvas"); sortie.width = L; sortie.height = H; const x = sortie.getContext("2d"), t = performance.now();
  for (let i = 0; i < N; i++) { g.uniform1f(g.getUniformLocation(p, "uX"), i * l); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); x.drawImage(c, i * l, 0); await new Promise((r) => setTimeout(r)); }
  console.log(`peint en ${((performance.now() - t) / 1000).toFixed(1)} s`); return sortie.toDataURL("image/webp", 0.88);
}, { FRAG: PEINDRE, L, H, SOLEIL });
await nav.close();
const b = Buffer.from(url.split(",")[1], "base64"); writeFileSync(SORTIE, b); console.log(`${SORTIE} : ${L} × ${H}, ${(b.length / 1024).toFixed(0)} Ko`);
