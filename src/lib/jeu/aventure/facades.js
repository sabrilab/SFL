// Le dessin des bâtiments du mode histoire (22/12/2026, Ilyes : « une grosse passe […] sur les bâtiments »).
//
// Les murs sont plats : couture.js les taille et décide de tout ce qui se compte (style, travées, étages, porte, commerce). Ici, au
// pixel, sans une seule image de façade, le shader peint la brique et son relief, creuse les fenêtres (on voit leur tableau
// quand on passe de biais), met une pièce derrière chaque vitre, le ciel dessus, l'allume la nuit. Les maisons du Nord ont leur
// propre dessin (facades-nord.js), d'après les vraies.
import * as THREE from 'three';
import { toile } from './matieres.js';
import { OUTILS, MAISON, RELIEFS, TOITS, BOUTIQUE } from './facades-nord.js';
import { table, LIGNES } from './gouts.js';

/** Les boutiques d'un monde, dans l'ordre de l'atlas (texMots) : le mot, le fond, l'encre, la lumière qu'elle jette. Aucune marque. */
const MOTS = {
  nord: [['BOULANGERIE', '#7a4a1e', '#fff1d6'], ['FRITERIE', '#b3201d', '#ffe24a'], ['CAFÉ', '#1d3a2c', '#f6efe0'], ['COIFFEUR', '#1c1c1f', '#f4f4f2'], ['PHARMACIE', '#e9efe9', '#0d8a4a'], ['PRESSE', '#8c1d22', '#ffffff'], ['ÉPICERIE', '#2b5a2c', '#fff6dc'], ['BOUCHERIE', '#7d1518', '#ffffff'], ['FLEURS', '#e8dfd2', '#8a2f52'], ['PIZZERIA', '#20452f', '#ffffff'], ['LAVERIE', '#1c5a93', '#ffffff'], ['LIBRAIRIE', '#23262d', '#e9c98a'], ['BAR DES SPORTS', '#1a2f5c', '#ffffff'], ['CYCLES', '#d8a21c', '#17150f'], ['', '#4d4a45', '#ffffff'], ['', '#8d8a83', '#ffffff']],
  rio: [['PADARIA', '#8a4b16', '#fff1d6'], ['SUCOS', '#e8641c', '#ffffff'], ['LANCHONETE', '#c4201f', '#ffe24a'], ['FARMÁCIA', '#eef2ee', '#1060a8'], ['AÇAÍ', '#4b1a5e', '#ffffff'], ['MERCADINHO', '#157a3c', '#fff3a8'], ['SORVETERIA', '#f0e6ea', '#d23a6b'], ['BARBEARIA', '#1b1c20', '#f2f2f0'], ['PASTELARIA', '#d9a11b', '#5a1510'], ['LIVRARIA', '#24303c', '#f0d9a4'], ['FLORES', '#e9e1d4', '#2c7a46'], ['PAPELARIA', '#1559a6', '#ffffff'], ['BAR', '#143a26', '#ffe9b8'], ['CHAVEIRO', '#f1c419', '#1a1712']],
  tokyo: [['ラーメン', '#b81f1b', '#ffffff'], ['寿司', '#f2efe6', '#b5201b'], ['居酒屋', '#16161a', '#ffcf86'], ['喫茶店', '#5c3520', '#fbe6c4'], ['薬局', '#f3f6f3', '#0f7f45'], ['書店', '#1c2a55', '#ffffff'], ['焼肉', '#15110f', '#ff5a36'], ['カレー', '#e2a514', '#4a1d0c'], ['そば', '#24324a', '#f3ecda'], ['カラオケ', '#c91f6a', '#fff36b'], ['花屋', '#eee6da', '#2f7a48'], ['古着', '#26282d', '#8fe0d0'], ['美容室', '#e9e6ee', '#5a3d8a'], ['フットサル', '#1456a8', '#ffffff']],
};
/** Dans une rue de Roubaix, deux voisins n'ont pas la même enseigne : ce que chaque métier peut écrire d'autre (à la suite des seize premières cases). */
const VARIANTES = { nord: {
  1: [['PÂTISSERIE', '#e9d9bd', '#6b2f1c'], ['PAINS & GÂTEAUX', '#274b3c', '#f3e4c2']],
  2: [['SNACK', '#1b1b1d', '#ffcf3a'], ['KEBAB', '#f2ede2', '#b3201d'], ['BURGERS', '#e2a514', '#1d1712'], ['GRILLADES', '#16181c', '#ff7a3a'], ['RESTAURANT', '#5a1a1e', '#f4e3c0'], ['POULET BRAISÉ', '#c8451b', '#ffffff'], ['SANDWICHS', '#20452f', '#ffe9b0'], ['TACOS', '#f0c419', '#7a1512']],
  3: [['BRASSERIE', '#5c1f22', '#f3dfae'], ['ESTAMINET', '#2a2119', '#e6c581']],
  4: [['BARBIER', '#f1efe9', '#1d2b4a'], ['INSTITUT DE BEAUTÉ', '#e9d8dc', '#7b2a4c'], ['COIFFURE MIXTE', '#38404a', '#ffffff']],
  7: [['ALIMENTATION', '#c7261f', '#ffffff'], ['PRIMEURS', '#f0ead8', '#1f6a35'], ['MARCHÉ FRAIS', '#1c7a3e', '#ffef9e'], ['LIBRE-SERVICE', '#1b4f9c', '#ffffff']],
  8: [['VIANDES', '#f3f1ec', '#a3171b']],
  16: [['TÉLÉPHONIE', '#1c4fa0', '#ffffff'], ['IMMOBILIER', '#eceae4', '#1f3b57'], ['COUTURE', '#f0e8da', '#7d3a4b'], ['TISSUS', '#5a2348', '#f6e3c8'], ['AUTO-ÉCOLE', '#f4f3ef', '#c3201f'], ['OPTIQUE', '#12304a', '#9fd8e8'], ['VÊTEMENTS', '#1a1a1c', '#f2f0ea'], ['CHAUSSURES', '#8c2f1d', '#ffffff'], ['MEUBLES', '#6d4a2a', '#fff2d8'], ['BAZAR', '#e8b21c', '#a11b1b'], ['ASSURANCES', '#e9eef2', '#17507e'], ['LITERIE', '#274067', '#ffffff'], ['BIJOUTERIE', '#14231c', '#d9b86a'], ['PHOTO', '#2b2b2e', '#ffd23c'], ['QUINCAILLERIE', '#b6451d', '#ffffff'], ['DÉCORATION', '#e3ddd0', '#3a4a3d']],
} };
/** L'atlas d'un monde : toutes ses cases, et où commencent les variantes de chaque métier (GLSL : deux tableaux, de 0 à 16). */
const CASES = {}; for (const [m, l] of Object.entries(MOTS)) { const t = [...l], deb = new Array(17).fill(0), nb = new Array(17).fill(0); for (const [k, v] of Object.entries(VARIANTES[m] ?? {})) { deb[k] = t.length; nb[k] = v.length; t.push(...v); } CASES[m] = { t, deb, nb, rangs: Math.ceil(t.length / 2) > 8 ? Math.ceil(t.length / 2) : 8 }; }
const POLICE = 'Inter, "Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic", IPAGothic, Arial, sans-serif', ATLAS = {};
/** L'atlas des enseignes : des bandeaux de 8 sur 1, l'un sous l'autre (deux colonnes). */
function texMots(monde) {
  if (ATLAS[monde]) return ATLAS[monde]; const [c, x] = toile(1024, CASES[monde].rangs * 64); x.textAlign = 'center'; x.textBaseline = 'middle';
  CASES[monde].t.forEach(([mot, fond, encre], k) => { const X = (k % 2) * 512, Y = (k >> 1) * 64; x.fillStyle = fond; x.fillRect(X, Y, 512, 64); x.fillStyle = encre; if (!mot) return; let t = 46; do { x.font = `800 ${t}px ${POLICE}`; t -= 2; } while (x.measureText(mot).width > 420); x.fillText(mot, X + 256, Y + 35); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (ATLAS[monde] = t);
}
export const couleurBoutique = (monde, k) => MOTS[monde][(k - 1) % MOTS[monde].length];
/** Les goûts des maisons du Nord (gouts.js), en texture. */
let GOUTS = null; const texGouts = () => { if (GOUTS) return GOUTS; const t = new THREE.DataTexture(table(), 256, LIGNES); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return (GOUTS = t); };

/** Les outils communs aux murs dessinés et aux monuments bâtis (GLSL) : la brique, l'enduit, l'épaisseur du mur, la pièce derrière la vitre et son reflet. */
export function outils(monde) {
  const tokyo = monde === 'tokyo';
  return `
      vec2 gBo; vec3 gEm; float gJour; // la pente du relief (le long, vers le haut), la lumière qui sort, la clarté du dehors
      float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
      float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float bt(vec2 p, vec2 d, float e) { vec2 q = abs(p) - d; return 1. - smoothstep(-e, e, max(q.x, q.y)); }
      float bande(float x, float a, float b, float e) { return smoothstep(a - e, a + e, x) * (1. - smoothstep(b - e, b + e, x)); }
      vec3 teinteMur(float a, float m) {
        float k = floor(a * 7.99); vec3 b;
        if (m > 2.5) b = mix(vec3(.46, .42, .355), vec3(.34, .315, .28), fract(a * 13.));
        else if (m > 1.5) b = mix(vec3(.40, .39, .37), vec3(.27, .27, .275), fract(a * 13.));
        else if (m > .5) b = k < 3. ? vec3(.50, .465, .395) : k < 5. ? vec3(.42, .395, .355) : k < 6. ? vec3(.37, .305, .225) : k < 7. ? vec3(.26, .295, .315) : vec3(.46, .345, .26);
        else b = k < 2. ? vec3(.235, .104, .073) : k < 4. ? vec3(.186, .086, .064) : k < 5. ? vec3(.262, .136, .090) : k < 6. ? vec3(.150, .078, .062) : k < 7. ? vec3(.315, .220, .150) : vec3(.250, .112, .074);
        ${BASES[monde]}
        return b; }
      /** La brique : ses rangs, ses joints creux, une plus cuite que les autres. */
      vec3 brique(vec3 b, vec2 p, float net, float a) {
        float r = floor(p.y / .075); vec2 q = vec2(p.x / .23 + mod(r, 2.) * .5, p.y / .075), i = floor(q), f = fract(q) - .5, e = (.5 - abs(f)) * vec2(.23, .075); float h = h2(i + a * 57.), j = 1. - smoothstep(.002, .009, min(e.x, e.y));
        gBo += sign(f) * (1. - smoothstep(0., .013, e)) * .60 * net; vec3 c = b * mix(1., .72 + .54 * h, net); c = mix(c, c * .48, step(.93, fract(h * 17.)) * net);
        // de plus loin, on ne compte plus les briques : le mur garde son moucheté (un grain du bruit par brique, puis par paquet de
        // deux rangs, que les petites tailles de la texture fondent d'elles-mêmes) et de longues reprises couchées sur les rangs
        float g1 = texture2D(tBruit, p / vec2(117.76, 38.4) + a).r, g2 = texture2D(tBruit, p / vec2(263., 77.) + a * 3.).r, g3 = texture2D(tBruit, p / vec2(9.7, 3.1) + a * 5.).g;
        c *= 1. + ((g1 - .5) * .62 + (g2 - .5) * .40) * (1. - net) + (g3 - .5) * .26;
        return mix(c, vec3(.27, .245, .21), j * .66 * net + (1. - net) * .10); }
      vec3 enduit(vec3 b, vec2 p, float net, float a) { vec4 n = texture2D(tBruit, p / 1.7 + a); gBo += (n.ra - .5) * vec2(.13, .10) * net; return b * (1. + (n.r - .5) * .13 * net); }
      vec3 carreaux(vec3 b, vec2 p, float net, float a) { vec2 t = vec2(.227, .06), g = p / t; g.x += mod(floor(g.y), 2.) * .5; vec2 e = (.5 - abs(fract(g) - .5)) * t; float h = h2(floor(g) + a * 31.); gBo += (vec2(h, fract(h * 7.)) - .5) * .05 * net; return mix(b * (.90 + .20 * h * net), b * .55, (1. - smoothstep(.002, .007, min(e.x, e.y))) * net); }
      /** Un trou de profondeur z dans le mur : ce que le regard touche. Rend le point (au fond ou sur un côté) et sa profondeur ; cote : 0 le fond, 1 un tableau, 2 le linteau (vu par-dessous), 3 l'appui. */
      vec3 creux(vec2 p, vec2 d, float z, vec2 pl, out float cote) { vec2 s = vec2(pl.x < 0. ? -1. : 1., pl.y < 0. ? -1. : 1.), t = max(d - s * p, 0.) / max(abs(pl), vec2(1e-3)); float k = min(t.x, t.y); cote = k >= z ? 0. : t.x < t.y ? 1. : s.y > 0. ? 2. : 3.; k = min(k, z); return vec3(p + pl * k, k); }
      /** La pièce derrière la vitre. q : le point de la vitre ; d : sa demi-taille ; v : le regard, z vers le dedans ; g : son hasard ; feu : la lampe allumée. */
      vec3 piece(vec2 q, vec2 d, vec3 v, float g, vec3 feu) {
        vec3 B = vec3(max(d.x + .8, 1.5), 1.45, 2.8 + g * 1.4); vec2 o = vec2(clamp(q.x + (fract(g * 7.) - .5) * .8, -B.x + .1, B.x - .1), clamp(q.y - .05, -B.y + .05, B.y - .05));
        vec3 s = vec3(v.x < 0. ? -1. : 1., v.y < 0. ? -1. : 1., 1.), t = vec3((B.xy - s.xy * o) / max(abs(v.xy), vec2(.001)), B.z / max(v.z, .05)); float k = min(t.x, min(t.y, t.z)); vec3 w = vec3(o, 0.) + v * k, m = mix(vec3(.62, .55, .44), vec3(.46, .50, .52), step(.6, fract(g * 13.))); m = mix(m, vec3(.50, .27, .19), step(.84, fract(g * 29.)));
        vec3 c = m; if (k >= t.z) { float x = w.x + (fract(g * 41.) - .5) * 1.7; c = mix(c, vec3(.26, .17, .10), bt(vec2(x, w.y + .45), vec2(.42, 1.0), .03)); c = mix(c, mix(vec3(.10, .16, .20), vec3(.45, .30, .10), fract(g * 17.)), bt(vec2(x - 1.15, w.y - .12), vec2(.36, .26), .03)); c = mix(c, vec3(.13, .11, .10), bt(vec2(x + 1.3, w.y + 1.), vec2(.7, .5), .03)); } else if (k >= t.y) c = v.y > 0. ? vec3(.74, .72, .68) : vec3(.20, .125, .07); else c *= .8;
        vec3 l = w - vec3(0., B.y - .45, B.z * .45); return c * (gJour * .40 * exp(-w.z * .42) + feu * (1.7 / (.55 + dot(l, l) * .55))) + feu * 3. * smoothstep(.20, .12, length(cross(vec3(0., B.y - .45, B.z * .45) - vec3(o, 0.), v))) * step(B.z * .45, k * v.z); }
      /** La lumière d'une pièce : le plus souvent chaude, parfois une télé. */
      vec3 lampeDe(float g) { ${tokyo ? 'return g < .5 ? vec3(1.0, .93, .80) : g < .8 ? vec3(.80, .92, 1.0) : vec3(1., .62, .30);' : 'return g < .62 ? vec3(1., .60, .27) : g < .88 ? vec3(1., .76, .47) : vec3(.42, .60, 1.);'} }
      /** Ce que la vitre renvoie : le ciel, ou les maisons d'en face quand le regard rebondit trop bas. */
      vec3 reflete(vec3 V, vec3 n, float g) { vec3 r = reflect(V, normalize(n + vec3(g - .5, fract(g * 7.) - .5, fract(g * 13.) - .5) * .035)); float s = texture2D(tBruit, vec2(atan(r.x, r.z) * .9, .3)).g; return mix(vec3(.17, .145, .13) * gJour, cielVers(normalize(vec3(r.x, abs(r.y) + .02, r.z))), smoothstep(-.03, .05, r.y - .10 - s * .22)) + uCSoleil * .35 * pow(max(dot(r, uDisque), 0.), 900.) * (1. - uCouvert); }
      /** Une vitre : la pièce, ses rideaux, le reflet. */
      vec3 vitre(vec2 q, vec2 d, vec3 v, vec3 V, vec3 N, float g, float dist, float allumee, float bureau) {
        float fr = .10 + .90 * pow(1. - clamp(v.z, 0., 1.), 5.), on = step(fract(g * 91.7), allumee); vec3 feu = lampeDe(fract(g * 37.)) * on * (.26 + 1.15 * pow(fract(g * 23.), 2.2)), dedansV; float loin = smoothstep(55., 95., dist);
        dedansV = loin < 1. ? piece(q, d, v, g, feu) : vec3(0.); dedansV = mix(dedansV, vec3(.40, .36, .32) * gJour * .16 + feu * .62, loin);
        float r = fract(g * 57.), pli = .82 + .18 * sin(q.x * 62. + sin(q.x * 9.) * 2.); vec3 tissu = (r < .3 ? vec3(.62, .60, .56) : r < .5 ? vec3(.52, .40, .26) : vec3(.42, .43, .46)) * pli * (gJour * .34 + feu * .85);
        if (bureau > .5) { float bas = d.y - 2. * d.y * fract(g * 61.) * 1.3; if (r < .34 && q.y > bas) dedansV = mix(dedansV, vec3(.50, .50, .48) * (gJour * .36 + feu * .7), .80 * step(.22, fract(q.y / .06)) * (1. - loin) + .55 * loin); } else if (r < .30) dedansV = mix(dedansV, tissu, .62); else if (r < .68) dedansV = mix(dedansV, tissu, smoothstep(d.x * .46, d.x * .52, abs(q.x) + .02 * sin(q.y * 9.)));
        return mix(dedansV, reflete(V, N, g), fr) ; }
`;
}

// ───────────────────────────────────────────────────────────────── le dessin
const BASES = {
  nord: '',
  rio: 'if (m > .5) { float k = h1(a * 41.3); b = k < .34 ? vec3(.62, .60, .56) : k < .52 ? vec3(.60, .52, .40) : k < .64 ? vec3(.58, .38, .30) : k < .76 ? vec3(.34, .45, .50) : k < .86 ? vec3(.58, .48, .22) : k < .94 ? vec3(.38, .47, .36) : vec3(.44, .26, .20); }',
  tokyo: 'if (m > .5) { float k = h1(a * 41.3); b = k < .30 ? vec3(.50, .49, .47) : k < .50 ? vec3(.40, .39, .37) : k < .64 ? vec3(.30, .30, .31) : k < .76 ? vec3(.40, .33, .27) : k < .88 ? vec3(.24, .17, .135) : vec3(.56, .55, .53); }',
};
/** La matière des bâtiments. S : les uniformes du sol (tSol, la photo : la couleur des toits) ; demi : le demi-côté de la ville. */
export function matiereBatiments(Sol, monde, demi) {
  const mat = new THREE.MeshLambertMaterial(), u = { tSol: Sol.tSol, dVille: { value: demi }, tMots: { value: texMots(monde) } }, nord = monde === 'nord', tokyo = monde === 'tokyo'; if (nord) u.tGouts = { value: texGouts() };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aF, aG, aH, aK; varying vec4 vF; flat varying vec4 vG, vH, vK; varying vec3 vL, vNo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = vec4(aF.x * .01, position.y, aF.y * .01, aF.z * .01); vG = vec4(aG.xy, aG.z / 255., aG.w); vH = vec4(aH.xyz, aF.w * .01); vK = aK; vL = position; vNo = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vF; flat varying vec4 vG, vH, vK; varying vec3 vL, vNo; uniform sampler2D tSol, tMots; uniform float dVille;
      const float RANGS = ${CASES[monde].rangs}.; ${nord ? `const float DEB[17] = float[17](${CASES.nord.deb.map((v) => v.toFixed(1)).join(', ')}), NBV[17] = float[17](${CASES.nord.nb.map((v) => v.toFixed(1)).join(', ')});` : ''}
      ${outils(monde)}${nord ? OUTILS : ''}`)
      .replace('#include <color_fragment>', `
      gBo = vec2(0.); gEm = vec3(0.); gJour = dot(uHorizon + uZenith, vec3(.17, .17, .17)) * 1.35 + .02;
      vec3 V = vMo - cameraPosition; float dist = length(V); V /= dist; vec3 N0 = normalize(vNo), T0, B0; vec3 c; float a = vG.z, noirV = 1.; // (noirV : ce que la lumière du dehors éclaire ; 0 sur une vitre)
      vec2 su = texture2D(tBruit, vec2(vF.x + vL.x * .31 + vL.z * .17, vF.y) / 5.3).rg;
      if (vF.z <= 0.) {
        // ── un toit ──
        ${nord ? TOITS : `vec3 ph = texture2D(tSol, vec2(vL.x, -vL.z) / dVille * .5 + .5).rgb; float genre = vG.w, plat = step(.97, N0.y), k = 1. - smoothstep(16., 60., dist);
        vec2 dn = plat > .5 ? vec2(1., 0.) : normalize(N0.xz); T0 = vec3(-dn.y, 0., dn.x); B0 = normalize(cross(T0, N0)); vec2 q = vec2(dot(vMo.xz, T0.xz), dot(vMo.xz, dn) / max(N0.y, .2));
        if (plat > .5) { vec4 n = texture2D(tBruit, vL.xz / 2.7), m = texture2D(tBruit, vL.xz / 19.); c = mix(ph * 1.2, genre > 8.5 ? vec3(.10, .095, .09) : vec3(.215, .21, .205) * (.7 + m.g * .6), .45); c *= 1. + (n.r - .5) * .35 * k; gBo = (n.ra - .5) * .3 * k; c *= 1. - .35 * smoothstep(.62, .74, m.g); }
        else { bool tuile = genre < .5 && a < .62; vec3 t = tuile ? mix(vec3(.24, .092, .055), vec3(.17, .075, .052), fract(a * 9.)) : vec3(.082, .088, .102);
          float net = 1. - smoothstep(.02, .10, fwidth(q.x) + fwidth(q.y)); vec2 e = tuile ? vec2(.21, .30) : vec2(.24, .22), g = q / e; if (!tuile) g.x += mod(floor(g.y), 2.) * .5; vec2 i = floor(g), f = fract(g); float h = h2(i);
          c = mix(ph * 1.25, t, .55 + .25 * k); c *= mix(1., .76 + .48 * h, net); if (tuile) { gBo.x = cos(f.x * 6.283) * .62 * net; c *= 1. - .35 * net * smoothstep(.72, 1., sin(f.x * 6.283) * -.5 + .5); } else c *= 1. - .5 * net * (1. - smoothstep(.02, .07, min(f.x, 1. - f.x)));
          c *= 1. - .52 * net * smoothstep(.80, 1., f.y); gBo.y = -.22 * net; c = mix(c, vec3(.11, .125, .05), smoothstep(.60, .80, texture2D(tBruit, q / 6.1).g) * .55); // de la mousse
          c = mix(c, vec3(.30, .31, .32), bande(vF.y, vF.w - .04, vF.w + .09, .02) * k); }`}
        c *= (.84 + su.g * .32) * (1. - .34 * uMouille);
        if (uMouille > .01) { vec3 rT = reflect(V, N0); gEm += cielVers(vec3(rT.x, abs(rT.y), rT.z)) * (.03 + .55 * pow(1. - clamp(-dot(V, N0), 0., 1.), 4.)) * uMouille; } // (le toit mouillé renvoie le ciel)
      } else {
        // ── un mur ──
        float u = vF.x, y = vF.y, L = vF.z, H = vF.w, st = vG.y, chez = step(200., vG.w), bou = vG.w * (1. - chez), nT = vH.x, nE = vH.y, porte = vH.w; T0 = vec3(-N0.z, 0., N0.x); B0 = vec3(0., 1., 0.);
        vec3 v = vec3(dot(V, T0), V.y, max(-dot(V, N0), .02)); vec2 pl = v.xy / v.z; pl = clamp(pl, -7., 7.) * (1. - smoothstep(60., 120., dist)); float aa = clamp(dist * .0014, .005, .25), net = 1. - smoothstep(.014, .036, fwidth(y) + fwidth(u) * .25), moy = 1. - smoothstep(220., 520., dist), fin = 1. - smoothstep(24., 60., dist);
        ${nord ? `float te = floor(vG.x * .25 + .01), m = vG.x - te * 4.; vec4 mur = te > .5 ? gout(te, 7) : gout(a * 255., 0); float fini = m < 1.5 ? floor(mur.a * 255. + .5) : 2.; bool peinte = fini > .5; vec3 base = m < 1.5 ? mur.rgb : teinteMur(a, m), pierre = vec3(.45, .42, .36), nu;` : 'float m = vG.x; bool peinte = false; vec3 base = teinteMur(a, m), pierre = vec3(.45, .42, .36), nu;'}
        ${tokyo ? 'if (m > .5 && h1(a * 23.) < .55) nu = carreaux(base, vec2(u, y), 1. - smoothstep(.008, .024, fwidth(y) + fwidth(u) * .3), a); else' : ''} nu = ${nord ? 'fini < 1.5 ? rangs(base, vec2(u, y), net, a, fini)' : 'm < .5 ? brique(base, vec2(u, y), net, a)'} : enduit(base, vec2(u, y), fin, a);
        // l'eau qui a coulé, la rue qui a sali
        float coule = texture2D(tBruit, vec2(u / 2.3 + a * 7., y / 21.)).g; nu *= (.80 + su.g * .36) * (1. - .11 * smoothstep(.52, .78, coule)) * (1. - uMouille * (.14 + .30 * smoothstep(.34, .66, coule + .12 * smoothstep(3., 0., H - y)))); c = nu; // (la pluie fonce le mur par coulures)
        bool ouvert = y < H - .3; float gs = 0.; vec2 bo0 = gBo;
        float vit = 0.; // (1 : le pixel est pris par une ouverture)
        // le rez-de-chaussée d'une boutique
        ${nord ? 'vec2 sD = st > .5 || porte <= 0. ? vec2(0., L) : porte > L * .5 + .02 ? vec2(0., porte - .7) : vec2(porte + .7, L);' : 'vec2 sD = vec2(0., L);'} float dv = min((sD.y - sD.x) * .5 - .22, 6.5), xD = u - (sD.x + sD.y) * .5; bool devant = bou > .5 && y < 3.35 && (abs(xD) < dv + .22 || st > 1.5);
        if (devant) {
          ${nord ? BOUTIQUE : `float k = bou - 1.; vec2 cel = vec2(mod(k, 2.), floor(k * .5)); float x = xD; vec3 fond = texture2D(tMots, vec2((cel.x + .02) * .5, 1. - (cel.y + .5) / RANGS)).rgb;
          vec3 cadreV = h1(a * 19.) < .5 ? fond * .8 : vec3(.045, .045, .05); c = mix(c, cadreV, step(abs(x), dv + .14)); if (abs(x) < dv + .14) gBo = vec2(0.);
          if (y > 2.62 && y < 3.2 && abs(x) < dv + .14) { float ux = .5 - clamp(x / 4.64, -.49, .49); vec3 e = texture2D(tMots, vec2((cel.x + ux) * .5, 1. - (cel.y + 1. - (y - 2.62) / .58) / RANGS)).rgb; c = e; gEm += e * (uAllume * 1.35 + .05); c *= 1. - .4 * bande(y, 3.14, 3.3, .02); }
          else if (y < 2.52 && y > .32) { // la vitrine, ses montants, la boutique derrière
            float w = max(dv * 2. / max(1., floor(dv * 2. / 1.7 + .5)), .4), i = floor((x + dv) / w); vec2 p = vec2(x + dv - (i + .5) * w, y - 1.42), d = vec2(w * .5 - .045, 1.08); float dehors = bt(p, d, aa);
            if (dehors > .001) { float co; vec3 q = creux(p, d, .16, pl, co); vec3 o;
              if (co > .5) o = cadreV * (co > 1.5 && co < 2.5 ? .3 : .6);
              else { vec2 g = vec2(q.x + p.x * 0. + x - p.x, q.y); vec3 B = vec3(dv, 1.3, 3.6), s = vec3(v.x < 0. ? -1. : 1., v.y < 0. ? -1. : 1., 1.), t = vec3((B.xy - s.xy * clamp(g, -B.xy + .05, B.xy - .05)) / max(abs(v.xy), vec2(.001)), B.z / v.z); float z = min(t.x, min(t.y, t.z)); vec3 f = vec3(g, 0.) + v * z;
                vec3 ton = lampeDe(.65 + .2 * h1(a * 3.)), cc = mix(vec3(.60, .54, .46), fond + .10, .16); vec2 et = z >= t.z ? f.xy : f.zy;
                if (z >= t.y) cc = v.y > 0. ? vec3(.9) : vec3(.34, .28, .22); else { vec2 r = et / vec2(.115, .34), ir = floor(r), fr2 = fract(r); float hh = h2(ir + a * 91.); vec3 obj = vec3(h2(ir + 1.3), h2(ir + 4.1), h2(ir + 7.7)); obj = mix(vec3(dot(obj, vec3(.33))), obj, .34) * vec3(.80, .70, .60) * (.45 + .75 * hh); cc = mix(cc * .5, obj, step(fr2.y, .30 + hh * .5) * step(abs(fr2.x - .5), .40) * step(.12, hh)); cc = mix(cc, vec3(.55, .44, .32), step(.90, fr2.y)); }
                float fr3 = .05 + .95 * pow(1. - v.z, 5.), force = .16 * gJour + .18 + uAllume * .62; vec3 dd = cc * ton * force * (1.15 - .14 * f.z); if (z >= t.y && v.y > 0.) dd += ton * (.5 + uAllume * 1.7) * step(.72, fract(f.x / 1.4)) * step(abs(fract(f.z / 1.8) - .5), .06);
                o = vec3(0.); gEm += mix(mix(dd, vec3(.55, .48, .38) * ton * force, smoothstep(50., 110., dist)), reflete(V, N0, h1(a + i)), fr3) * dehors; }
              c = mix(c, o, dehors); noirV = 1. - dehors * step(co, .5); vit = 1.; } }
          else if (y <= .32) c = mix(c, cadreV * .7, step(abs(x), dv + .14));`}
        }
        // les ouvertures
        ${nord ? MAISON : `else if (nT > .5 && st < 1.5 && ouvert) {
          // une maison : des fenêtres hautes, une porte, chaque maison son goût
          float tr = L / nT, et = H / nE, ge = h1(a * 9.1), arc = 0.; vec2 id = vec2(floor(u / tr), min(floor(y / et), nE - 1.)), p = vec2(u - (id.x + .5) * tr, y - id.y * et); float rdc = step(id.y, .5);
          vec2 d = vec2(min(.50 + .10 * rdc * step(st, .5), tr * .31), et * (st > .5 ? .19 : .255)); float cy = et * (st > .5 ? .56 : .54); gs = h2(id + a * 71.);
          vec2 q = vec2(p.x, p.y - cy); q.y += step(0., q.y) * .15 * arc * (q.x * q.x) / (d.x * d.x);
          float la = step(st > .5 ? .34 : .0, gs) * (porte > 0. ? smoothstep(.0, .02, abs((id.x + .5) * tr - porte) - d.x * rdc - mix(.60, 1.06, chez) * rdc) : 1.); if (vH.z > .5) la = 0.;
          float e = bt(q, d, aa) * la;
          vec3 clair = m < .5 && !peinte ? pierre : min(base * 1.25, vec3(.62));
          // le tour : linteau, appui, encadrement
          float li = bt(vec2(q.x, q.y - d.y - .11), vec2(d.x + .13, .11), aa) * la, ap = bt(vec2(q.x, q.y + d.y + .05), vec2(d.x + .11, .05), aa) * la, so = bt(vec2(q.x, q.y + d.y + .16), vec2(d.x + .11, .055), .05) * la;
          vec3 lin = arc > .5 && h1(a * 6.1) < .6 ? base * mix(.62, .95, step(.28, fract((q.x + .5) / .085)) * net + (1. - net) * .7) : clair; c = mix(c, lin, li * moy * (st < .5 ? 1. : .5)); c *= 1. - .45 * so * moy; c = mix(c, clair * 1.12, ap * moy); gBo = mix(gBo, vec2(0., .5), ap * fin); if (li > .5) gBo = bo0 * .3;
          if (e > .001) {
            float co; vec3 r = creux(q, d, .13, pl, co); vec3 o; float cad = 1.;
            if (co > .5) { o = (st < .5 ? mix(base, clair, .5) : base) * (co < 1.5 ? .60 : co < 2.5 ? .28 : 1.05) * (1. - r.z * 2.2); gBo = vec2(0.); }
            else { // la menuiserie : deux battants, une imposte
              vec2 f = r.xy; float ab = abs(f.x), men = max(max(step(d.x - .055, ab), step(d.y - .055, abs(f.y))), max(step(ab, .035), step(abs(f.y - d.y * .42), .022) * step(.35, h1(a * 12.)))); men *= 1. - smoothstep(60., 140., dist) * .6;
              vec3 bois = ge < .62 ? vec3(.66, .65, .62) : ge < .78 ? vec3(.075, .08, .085) : ge < .9 ? vec3(.17, .085, .045) : vec3(.10, .16, .20);
                            o = bois * .85; cad = men; if (men < .5) { o = vec3(0.); gEm += vitre(f, d, v, V, N0, gs, dist, uFenetres, 0.) * e; }
              o *= .80 + .20 * smoothstep(-d.y, d.y * .2, -f.y); }
            c = mix(c, o, e); noirV = mix(1., co < .5 && cad < .5 ? 0. : 1., e); vit = e; }
          // la porte, son imposte, son seuil
          if (porte > 0. && y < 2.9 && st < 1.5) { vec2 z = vec2(u - porte, y); bool gar = vH.z > .5; vec2 D = gar ? vec2(min(1.25, L * .5 - .25), 1.08) : vec2(.47, 1.24); float po = bt(vec2(z.x, z.y - D.y - .12 * (gar ? 0. : 1.)), D, aa);
            c = mix(c, clair, bt(vec2(z.x, z.y - D.y - .12), D + vec2(.13, .14), aa) * (gar ? 0. : 1.)); if (!gar) c = mix(c, vec3(.33, .32, .30) * (.8 + .4 * step(.10, z.y)), bt(vec2(z.x, z.y - .06), vec2(.66, .07), aa));
            if (po > .001) { float co, hp = h1(a * 77.); vec3 r = creux(vec2(z.x, z.y - D.y - .12), D, gar ? .08 : .17, pl, co); vec3 pc = hp < .24 ? vec3(.030, .085, .060) : hp < .42 ? vec3(.17, .026, .024) : hp < .60 ? vec3(.030, .050, .11) : hp < .74 ? vec3(.40, .38, .34) : hp < .86 ? vec3(.15, .070, .030) : vec3(.035, .037, .042), o;
              if (co > .5) { o = clair * (co < 1.5 ? .55 : co < 2.5 ? .25 : .9); gBo = vec2(0.); }
              else if (gar) { o = mix(pc, vec3(.42, .41, .39), .6) * (1. - .4 * net * smoothstep(.86, 1., fract(r.y / .27))); gBo = vec2(0.); }
              else { float im = step(.80, r.y); vec2 b2 = vec2(abs(r.x) - .20, mod(r.y + 1.24, .68) - .34); float pan = bt(b2, vec2(.135, .25), .012) * (1. - im); o = pc * (.75 + .5 * pan); gBo = vec2(0.) + (step(.115, abs(b2.x)) * sign(b2.x) * vec2(1., 0.) + step(.23, abs(b2.y)) * sign(b2.y) * vec2(0., 1.)) * pan * .8 * fin; o = mix(o, vec3(.55, .42, .16), step(length(vec2(r.x - .36, r.y + .12)), .035));
                if (im > .5) { float cd = step(abs(r.x), .41) * step(abs(r.y - 1.0), .15); o = mix(pc, vec3(0.), cd); gEm += vitre(vec2(r.x, r.y - 1.), vec2(.41, .15), v, V, N0, fract(a * 7.3 + .2), dist, uFenetres * 1.4, 0.) * cd * po; noirV = 1. - cd * po; } }
              c = mix(c, o, po); vit = max(vit, po); }
            // le numéro, et parfois une lanterne
            if (!gar && chez < .5) { float nu2 = bt(z - vec2(.74, 1.78), vec2(.085, .06), aa); c = mix(c, vec3(.02, .06, .20), nu2 * fin); if (h1(a * 53.) > .62) { float g2 = length((z - vec2(.0, 2.78)) * vec2(1., .8)); gEm += vec3(1., .62, .28) * uAllume * (3.2 * smoothstep(.10, .05, g2) + .22 * exp(-g2 * 3.2)); } } }
        }`}
        ${nord ? `else if (st < 2.5 && st > 1.5 && nT > .5 && ouvert) {
          // une filature : des pilastres, de grandes baies cintrées à petits carreaux
          float tr = L / nT, et = H / nE; vec2 id = vec2(floor(u / tr), min(floor(y / et), nE - 1.)), p = vec2(u - (id.x + .5) * tr, y - id.y * et), d = vec2(tr * .5 - .62, et * .33), q = vec2(p.x, p.y - et * .52); q.y += step(0., q.y) * .34 * (q.x * q.x) / (d.x * d.x); gs = h2(id + a * 71.);
          float pil = smoothstep(tr * .5 - .30 - aa, tr * .5 - .30 + aa, abs(p.x)); c *= mix(.86, 1.06, pil); gBo.x += sign(p.x) * -1.2 * bande(abs(p.x), tr * .5 - .34, tr * .5 - .28, .01) * fin; c = mix(c, pierre * .9, bande(p.y, .0, .16, aa) * .85); c = mix(c, base * .6, bt(vec2(q.x, q.y - d.y - .12), vec2(d.x + .16, .12), aa)); c = mix(c, pierre, bt(vec2(q.x, q.y + d.y + .08), vec2(d.x + .12, .08), aa));
          float e = bt(q, d, aa); if (e > .001) { float co; vec3 r = creux(q, d, .24, pl, co); if (co > .5) c = mix(c, base * (co < 1.5 ? .55 : co < 2.5 ? .22 : .8), e); else { vec2 k = vec2(.42, .50), g = r.xy / k, i = floor(g), f = (.5 - abs(fract(g) - .5)) * k; float fer = 1. - smoothstep(.014, .014 + aa, min(f.x, f.y)), gg = h2(i + id * 13. + a); vec3 o = vec3(.10, .115, .11) * fer * .8; gEm += (1. - fer) * e * (mix(vitre(r.xy, d, v, V, N0, gs, dist, uFenetres * .7, 1.), vec3(.16, .19, .17) * gJour * (.4 + .6 * gg), .45 + .4 * step(.86, gg))); c = mix(c, o, e); noirV = 1. - e * (1. - fer); } vit = e; }
        } else if (st > 8.5 && st < 9.5) {
          // un hangar : du bardage nervuré, un bandeau de jour sous le toit, une porte à quais
          float tr = L / max(nT, 1.), x = u - (floor(u / tr) + .5) * tr, t = fract(u / .25) * 6.283; c = mix(base, vec3(dot(base, vec3(.33))) * vec3(.92, 1., 1.06), .6) * (.94 + .06 * su.g) * (1. - .18 * net * smoothstep(.6, 1., sin(t))); gBo = vec2(cos(t) * .55 * fin, 0.); c *= 1. - .35 * bande(fract(y / 3.1) * 3.1, 0., .03, aa);
          float jo = bande(y, H - 1.5, H - .7, aa) * step(abs(x), tr * .5 - .05); if (H > 5. && jo > .01) { gEm += mix(vec3(.30, .34, .33) * gJour * .5, vec3(.8, .92, 1.) * .7, step(h1(a * 31.), uFenetres)) * jo; c *= 1. - jo; }
          float qu = bt(vec2(x, y - 1.8), vec2(1.7, 1.8), aa) * step(.6, h2(vec2(floor(u / tr), a))) * step(5., tr); c = mix(c, vec3(.33, .34, .35) * (1. - .4 * net * smoothstep(.85, 1., fract(y / .45))), qu); gBo *= 1. - qu; vit = max(jo, qu);
        }` : ''}
        else if (st > 2.5 && st < 3.5 && nT > .5 && ouvert) {
          // un immeuble : des loggias profondes une travée sur ${nord ? 'trois' : 'deux'}, des fenêtres, un nez de dalle à chaque étage
          float tr = L / nT, et = H / nE; vec2 id = vec2(floor(u / tr), min(floor(y / et), nE - 1.)), p = vec2(u - (id.x + .5) * tr, y - (id.y + .5) * et); gs = h2(id + a * 71.); float b3 = h1(a * 27.), lo = step(mod(id.x + floor(a * 7.), ${nord ? '3.' : '2.'}), .5) * step(.5, id.y) * step(1.2, tr * .5) * step(${nord ? '.35' : '.12'}, b3);
          c = mix(c, min(base * 1.3, vec3(.68)), bande(p.y, et * .5 - .13, et * .5 + .1, aa) * step(b3, .7) * moy); c *= 1. - .25 * bande(p.y, et * .5 - .20, et * .5 - .13, .03) * moy;
          vec2 d = lo > .5 ? vec2(tr * .5 - .14, et * .5 - .14) : vec2(min(.78, tr * .33), et * .245), q = vec2(p.x, p.y + (lo > .5 ? .0 : -.10)); if (chez * step(id.y, .5) > .5 && abs((id.x + .5) * tr - porte) < d.x + 1.06) d = vec2(-9.); float e = bt(q, d, aa), garde = 0.;
          if (lo < .5) { c = mix(c, vec3(.58, .57, .54), (bt(q, d + .06, aa) - e) * moy); c *= 1. - .3 * bt(vec2(q.x, q.y + d.y + .13), vec2(d.x + .06, .06), .05) * moy; }
          if (e > .001) { float co, z = lo > .5 ? 1.15 : .10; vec3 r = creux(q, d, z, pl, co), o; float cl = 0.;
            if (co > .5) o = base * (co < 1.5 ? .62 : co < 2.5 ? .34 : .55) * (1. - .42 * r.z / z);
            else if (lo > .5) { vec2 f = vec2(r.x - d.x * .18, r.y + .1); vec2 dd = vec2(d.x * .66, d.y - .12); float bv = bt(f, dd, .02); o = base * .42; float me = max(step(dd.x - .06, abs(f.x)), max(step(dd.y - .06, abs(f.y)), step(abs(f.x), .035))); if (bv > .5) { if (me > .5) o = vec3(.36, .355, .34); else { cl = 1.; o = vec3(0.); gEm += vitre(f, dd, v, V, N0, gs, dist, uFenetres, 0.) * e * .9; } } }
            else { float me = max(max(step(d.x - .05, abs(r.x)), step(d.y - .05, abs(r.y))), step(abs(r.x + d.x * .2), .03)); if (me > .5) o = vec3(.60, .59, .56); else { cl = 1.; o = vec3(0.); gEm += vitre(r.xy, d, v, V, N0, gs, dist, uFenetres, 0.) * e; } }
            // le garde-corps, au bord : du verre dépoli, des barreaux ou du béton
            if (lo > .5 && q.y < -d.y + 1.02) { float t = q.y + d.y, ba = b3 < .55 ? max(1. - smoothstep(.012, .012 + aa, abs(fract(q.x / .115) - .5) * .115), step(.96, t)) : b3 < .8 ? 1. : .55; vec3 gc = b3 < .55 ? vec3(.08, .085, .09) : b3 < .8 ? min(base * 1.25, vec3(.6)) : vec3(.30, .36, .37); if (b3 < .55) ba = mix(ba, .30, smoothstep(12., 40., dist)); o = mix(o, gc, ba); gEm *= 1. - ba * e; cl *= 1. - ba; }
            c = mix(c, o, e); noirV = 1. - cl * e; vit = e; }
          // un climatiseur, une parabole
          ${nord ? 'else if (id.y > .5 && fract(gs * 31.) > .90) { float ro = length(p - vec2(tr * .5 - .35, .1)); c = mix(c, vec3(.5) * (.7 + ro), smoothstep(.27, .25, ro) * fin); }' : 'if (id.y > .5 && lo < .5 && fract(gs * 31.) > .62) { vec2 k = p - vec2(d.x + .02, -et * .5 + .42); float cm = bt(k, vec2(.36, .24), aa); c = mix(c, mix(vec3(.62, .61, .58), vec3(.12), smoothstep(.17, .15, length(k + vec2(.08, 0.)))), cm * moy); c *= 1. - .35 * bt(k + vec2(0., .32), vec2(.30, .08), .06) * moy; }'}
        } else if (((st > 3.5 && st < 4.5) || (st > 6.5 && st < 7.5)) && nT > .5 && ouvert) {
          // des bureaux : des bandeaux de verre ; ou un mur-rideau entier
          bool rideau = st > 6.; float tr = L / nT, et = H / nE; vec2 id = vec2(floor(u / tr), min(floor(y / et), nE - 1.)), p = vec2(u - (id.x + .5) * tr, y - (id.y + .5) * et), d = rideau ? vec2(tr * .5 - .035, et * .5 - .045) : vec2(tr * .5 - .05, et * .29), q = vec2(p.x, p.y - (rideau ? 0. : .12)); gs = h2(id + a * 71.);
          if (!rideau) { c *= 1. - .28 * bande(p.y, -.02 - d.y - .10, .12 - d.y, .04) * moy; c = mix(c, c * .75, step(abs(abs(p.x) - tr * .5), .012) * fin); } else c = vec3(.055, .06, .065);
          float e = bt(q, d, aa); if (e > .001) { float co; vec3 r = creux(q, d, rideau ? .04 : .12, pl, co), o = vec3(.06); float cl = 0.; if (co < .5) { cl = 1.; o = vec3(0.); float al = step(h2(vec2(floor(id.x / 4.), id.y) + a * 17.), uFenetres * .62) * (.55 + .449 * h1(id.y * 7. + a * 9.)); // (les bureaux s'allument par plateaux)
              if (rideau && r.y < -d.y + .85) { cl = .35; o = vec3(.075, .095, .105); gEm += reflete(V, N0, gs) * (.10 + .7 * pow(1. - v.z, 4.)) * e; } else { vec3 g3 = vitre(r.xy, d, v, V, N0, gs, dist, al, 1.); if (rideau) g3 = mix(g3, reflete(V, N0, gs) * vec3(.80, .95, 1.), .26); gEm += g3 * e; } } c = mix(c, o, e); noirV = 1. - cl * e; vit = e; }
        } else if (st > 4.5 && st < 5.5 && nT > .5) {
          // une église : des lancettes entre les contreforts, des vitraux
          float tr = L / nT, x = u - (floor(u / tr) + .5) * tr, hh = max(H * .5 - 1.6, .8), co; vec2 d = vec2(min(.80, tr * .22), hh), q = vec2(x, y - H * .5 - .2); q.y += smoothstep(hh - 1.5, hh, q.y) * 0. + step(hh - 1.2, q.y + .9 * pow(min(abs(x) / d.x, 1.), 1.5)) * .9 * pow(min(abs(x) / d.x, 1.), 1.5); gs = h2(vec2(floor(u / tr), a));
          float cf = smoothstep(tr * .5 - .52 - aa, tr * .5 - .52 + aa, abs(x)) * step(y, H - 1.1); c = mix(c, nu * 1.12, cf); gBo.x += sign(x) * -1.5 * bande(abs(x), tr * .5 - .58, tr * .5 - .48, .02); c *= 1. - .35 * bande(abs(x), tr * .5 - .85, tr * .5 - .52, .12) * (1. - cf); c = mix(c, pierre, bande(y, H - 1.2, H - .95, aa) * cf); c = mix(c, pierre * .95, bt(q, d + .16, aa));
          float e = bt(q, d, aa); if (e > .001) { vec3 r = creux(q, d, .32, pl, co); if (co > .5) c = mix(c, pierre * (co < 1.5 ? .6 : co < 2.5 ? .3 : .9), e); else { vec2 g = r.xy / vec2(.20, .24); g.x += mod(floor(g.y), 2.) * .5; vec2 i = floor(g), f = .5 - abs(fract(g) - .5); float h = h2(i + a), pb = max(1. - smoothstep(.05, .05 + aa * 4., min(f.x, f.y)), step(abs(r.x), .035)); vec3 ve = h < .3 ? vec3(.10, .18, .60) : h < .5 ? vec3(.62, .07, .06) : h < .68 ? vec3(.70, .42, .05) : h < .84 ? vec3(.07, .40, .16) : vec3(.55, .55, .50); gEm += (ve * (.10 * gJour + uAllume * 1.15) + reflete(V, N0, h) * .06) * (1. - pb) * e; c = mix(c, vec3(.03) * pb, e); noirV = 1. - e * (1. - pb); } vit = e; }
        } else if (st > 7.5 && st < 8.5) {
          // le clocher : une horloge, des abat-sons, des bandeaux de pierre
          float x = u - L * .5; c = mix(c, pierre, max(bande(mod(y, 7.), 0., .22, aa), smoothstep(L * .5 - .42, L * .5 - .38, abs(x)) * step(fract(y / .62), .52))); vec2 q = vec2(abs(x) - .85, y - H + 4.2); q.y += step(.9, q.y) * 1.1 * q.x * q.x; float e = bt(q, vec2(.52, 1.9), aa); c = mix(c, vec3(.05, .045, .04) + vec3(.13, .12, .11) * smoothstep(.35, .8, fract(y / .26)), e); vit = e;
          vec2 k = vec2(x, y - H + 8.3); float r = length(k); if (r < 1.28) { float an = atan(k.x, k.y), ch = step(.92, r) * step(r, 1.10) * step(abs(fract(an / .5236 + .5) - .5), .08), ai = max(step(abs(k.x * .5 - k.y * .866), .05) * step(0., k.x * .866 + k.y * .5) * step(r, .62), step(abs(k.x * .966 + k.y * .259), .035) * step(0., -k.x * .259 + k.y * .966) * step(r, .95)); vec3 o = mix(vec3(.62, .60, .54), vec3(.02), max(max(ch, ai), step(1.18, r))); c = o; gEm += o * uAllume * vec3(1.5, 1.2, .75); vit = 1.; }
        } else if (st > 9.5 && st < 10.5) { // une lucarne
          vec2 q = vec2(u - L * .5, y - H + .58); float co; vec3 bl = vec3(.60, .59, .55); c = bl; gBo = vec2(0.); float e = bt(q, vec2(.42, .50), aa); if (e > .001) { vec3 r = creux(q, vec2(.42, .50), .08, pl, co); float me = max(max(step(.37, abs(r.x)), step(.45, abs(r.y))), step(abs(r.x), .03)); if (co > .5) c = bl * .5; else if (me < .5) { gEm += vitre(r.xy, vec2(.42, .5), v, V, N0, h1(a * 3.), dist, uFenetres, 0.) * e; c = vec3(0.); noirV = 1. - e; } vit = e; }
        }
        ${nord ? RELIEFS : ''}
        // le haut et le bas du mur : la corniche et son ombre, la gouttière, la descente, le soubassement
        if (${nord ? 'st > 2.5' : 'st < 1.5 || (st > 2.5'} && st < 4.5${nord ? '' : ')'}) {
          float t = H - y; if (t > -.02 && t < .8 && L > 1.5) { float co = bande(t, .0, .24, .015); vec3 cc = m < .5 && !peinte ? mix(base * 1.15, pierre, step(.5, h1(a * 4.3))) : min(base * 1.2, vec3(.6)); c = mix(c, cc, co * moy); c *= 1. - .42 * bande(t, .24, .62, .10) * moy; noirV = max(noirV, co); }
          if (vit < .5 && bou < .5) { float so = st < .5 ? .62 : .35; c = mix(c, (m < .5 && !peinte ? vec3(.21, .20, .185) : base * .6) * (.8 + su.g * .4), (1. - smoothstep(so - .01, so + .01, y)) * step(h1(a * 8.8), .8)); }
        }
        c *= mix(1., .60 + .40 * smoothstep(.0, .55, y), 1. - vit * .5) * (1. - .30 * (1. - smoothstep(.3, 1.9, y)) * smoothstep(.35, .7, su.g)); // la saleté, l'ombre du sol
        c = mix(c, nu * .80, (1. - moy) * .3);
      }
      diffuseColor.rgb = max(c, 0.) * noirV;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * (T0 * gBo.x + B0 * gBo.y));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEm;');
  };
  mat.customProgramCacheKey = () => `bola-facades-v7-${monde}`; return mat;
}
