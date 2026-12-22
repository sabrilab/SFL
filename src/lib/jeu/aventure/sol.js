// Le sol du mode histoire (22/12/2026) : un seul plan, de la campagne jusqu'au trottoir.
//
// De haut, c'est la photo aérienne, de la plus large à la plus fine. Sous les pieds, la rue est redessinée au pixel :
//   le plan des rues (geo.js, planRues) dit à combien l'on est du bord de la chaussée ; leur sens (sensRues), dans quelle
//   direction elles vont : les dalles, les bordures et les traces de roues suivent la rue, comme dans la vraie ;
//   la photo dit le reste : ce qui est vert est de l'herbe, ce qui est clair du béton, ce qui est sombre de l'enrobé.
// La chaussée est neuf centimètres sous le trottoir : on voit la tranche de la bordure quand on est du côté de la rue.
//
// Par temps de pluie, tout fonce, les creux se remplissent, les flaques montrent la ville à l'envers (lumiere.js,
// creerReflet), les gouttes y font des ronds.
import * as THREE from 'three';
import { VILLES, REGIONS, AUTOUR, villesDe } from './geo.js';
import { image, unie } from './matieres.js';
import { creerLumiere, eclairer } from './lumiere.js';

/** Les trottoirs de chaque monde : de l'enrobé et des dalles de béton, des petits pavés portugais, des carreaux serrés et leur bande jaune. ph : la photo, floutée. */
const TROTTOIRS = {
  // (dans le Nord, un trottoir est en enrobé gris ou rouge, rapiécé ; les dalles sont au centre, là où la photo est claire)
  nord: `vec3 trottoir(vec2 q, vec2 p, float s, float dist, float t, vec3 ph) {
      float net = 1. - smoothstep(8., 30., dist), k0 = texture2D(tBruit, p / 57.).g; vec2 g = q / vec2(.6, .45), i = floor(g), f = abs(fract(g) - .5) * vec2(.6, .45);
      float joint = smoothstep(.016, .004, min(.3 - f.x, .225 - f.y)) * net; vec3 c = mix(vec3(.158, .152, .143), vec3(.222, .212, .195), t) * (1. + (h2(i) - .5) * .24 * net);
      c = mix(c, vec3(.055, .053, .049), joint * .8);
      vec4 a = texture2D(tBruit, p / 1.3), b = texture2D(tBruit, p / 5.9); float rouge = smoothstep(.018, .055, ph.r - ph.g), lot = h2(floor(vec2(q.x / 17. + k0 * 2., 3.)));
      vec3 e = mix(vec3(.082, .081, .083), vec3(.138, .134, .129), clamp(b.g * .55 + t * .35 + (lot - .5) * .5, 0., 1.)); e = mix(e, vec3(.190, .098, .072) * (.72 + b.g * .30 + t * .25), rouge * .9); e *= 1. + (a.r - .5) * .40 * net;
      vec2 n = floor(vec2(q.x / 7.3, 1.)), z = vec2((fract(q.x / 7.3) - .5) * 7.3 - (h2(n) - .5) * 4., s + .75 + h2(n + 7.) * .9), o = abs(z) - vec2(.35 + h2(n + 3.) * 1.5, .32); float x = max(o.x, o.y); // une saignée rebouchée devant une maison sur deux
      if (h2(n + 5.) > .5) { e = mix(e, vec3(.066, .066, .070) * (1. + (a.r - .5) * .3 * net), smoothstep(.02, -.02, x) * .75); e *= 1. - .35 * smoothstep(.04, .0, abs(x)) * net; }
      e *= 1. - .30 * smoothstep(.62, .78, texture2D(tBruit, p / 2.7 + .4).g) * net * (1. - rouge * .5); // le chewing-gum et l'usure
      return mix(e, c, smoothstep(.27, .37, dot(ph, vec3(.3, .5, .2)) + (k0 - .5) * .08)); }`,
  rio: `vec3 trottoir(vec2 q, vec2 p, float s, float dist, float t, vec3 ph) {
      float net = 1. - smoothstep(6., 24., dist); vec4 v = texture2D(tBruit, p / 1.35); float onde = sin(q.x * 1.45 + sin(q.x * .5) * .4) * .32 + q.y;
      float noir = smoothstep(.47, .53, abs(fract(onde / 1.9) - .5) * 1.7); vec3 c = mix(vec3(.50, .48, .43), vec3(.075, .072, .07), noir * .92) * (.82 + t * .34);
      return mix(c, vec3(.16, .15, .13), smoothstep(.62, .95, v.a) * net * .75) * (1. + (v.r - .5) * .16 * net); }`,
  tokyo: `vec3 trottoir(vec2 q, vec2 p, float s, float dist, float t, vec3 ph) {
      float net = 1. - smoothstep(7., 26., dist); vec2 g = q / .3, i = floor(g), f = abs(fract(g) - .5) * .3; float joint = smoothstep(.012, .003, .15 - max(f.x, f.y)) * net;
      vec3 c = mix(vec3(.20, .198, .20), vec3(.285, .28, .275), h2(i) * .7 * net + t * .5); c = mix(c, vec3(.07), joint * .7);
      float b = smoothstep(.17, .15, abs(s + 1.05)); vec2 d = fract(q / .075) - .5; float plot = smoothstep(.40, .28, length(d)) * (1. - smoothstep(5., 16., dist)); // la bande des aveugles
      return mix(c, vec3(.62, .40, .035) * (.78 + .25 * t + plot * .30), b); }`,
};
const HERBE = { nord: ['.050, .078, .020', '.118, .142, .045'], rio: ['.040, .090, .016', '.105, .170, .040'], tokyo: ['.050, .080, .024', '.115, .140, .050'] };

/** Le sol de tout un monde (geo.js, REGIONS), sous la lumière U (la sienne si on ne lui en donne pas : le décor d'un match). */
/**
 * Le plan du sol : un disque de 49 km, serré sous l'œil, dont chaque anneau double. D'un seul tenant, avec des triangles de
 * quatre kilomètres, sa profondeur se trompait de quelques centimètres et, une image sur vingt, la rue passait par-dessus ce
 * qu'on pose dessus (le terrain d'une cage). Il suit la caméra (suivre) ; le shader, lui, lit la vraie place du point.
 */
function disque(n = 28, r0 = 3, anneaux = 15) {
  const p = [0, 0, 0], ix = [], v = (k, i) => 1 + k * n + (i % n);
  for (let k = 0; k < anneaux; k++) for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, r = r0 * 2 ** k; p.push(r * Math.sin(a), 0, r * Math.cos(a)); if (!k) ix.push(0, v(0, i), v(0, i + 1)); else ix.push(v(k - 1, i), v(k, i), v(k, i + 1), v(k - 1, i), v(k, i + 1), v(k - 1, i + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, k) => +(k % 3 === 1)), 3)); g.setIndex(ix); return g;
}

export function creerSol(monde = 'nord', U = creerLumiere()) {
  const noms = villesDe(monde), R = REGIONS[monde], mer = !!R.mer, v2 = (v) => new THREE.Vector2(v.x, v.z), vide = () => ({ value: unie(0, 0, 0) });
  const S = {
    tMetro: vide(), tSol: vide(), tPlan: vide(), tSens: vide(),
    tA0: vide(), tA1: vide(), tA2: vide(), oA: { value: [0, 1, 2].map((k) => (noms[k] ? v2(VILLES[noms[k]]) : new THREE.Vector2(1e7, 1e7))) }, aA: { value: [0, 0, 0] },
    oVille: { value: new THREE.Vector2(1e7, 1e7) }, dVille: { value: 1 }, aVille: { value: 0 }, uPaves: { value: [new THREE.Vector3(1e7, 0, 0), new THREE.Vector3(1e7, 0, 0)] },
    uRepere: { value: new THREE.Matrix4() }, // (le décor d'un match : du repère du terrain à celui du monde)
  };
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, S);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tMetro, tSol, tPlan, tSens, tA0, tA1, tA2; uniform vec2 oA[3]; uniform float aA[3]; uniform vec2 oVille; uniform float dVille, aVille; uniform mat4 uRepere; uniform vec3 uPaves[2];
      vec2 enUv(vec2 p, float d) { return vec2(p.x / d, -p.y / d) * .5 + .5; }
      float bord(vec2 p, float d, float f) { vec2 a = abs(p) / d; return 1. - smoothstep(1. - f, .998, max(a.x, a.y)); }
      float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec2 r2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      float bosse(float x, float c, float l) { float d = (x - c) / l; return exp(-d * d); }
      /** À combien l'on est du bord de la chaussée (m ; positif dessus). */
      float plan(vec2 l) { return (texture2D(tPlan, l / dVille * .5 + .5).r * 255. - 128.) / 16.; }
      ${TROTTOIRS[monde]}
      // le bitume : le caillou, l'usure des roues, les fissures, une tranchée refaite, une plaque d'égout
      vec3 bitume(vec2 q, vec2 p, float s, float dist) {
        vec4 a = texture2D(tBruit, p / 1.55), b = texture2D(tBruit, p / 7.1), d = texture2D(tBruit, p / 43.); float net = 1. - smoothstep(4., 24., dist);
        vec3 c = mix(vec3(.060, .061, .066), vec3(.115, .113, .112), d.g * .6 + b.g * .4); c *= 1. + ((a.r - .5) * .55 + (a.a - .45) * .18) * net;
        c *= 1. + .20 * (bosse(s, 1.15, .42) + bosse(s, 2.75, .42)) - .20 * bosse(s, 1.95, .4) * smoothstep(.4, .7, b.g);
        c *= 1. - .42 * texture2D(tBruit, p / 23. + .37).b * smoothstep(.56, .70, texture2D(tBruit, p / 31. + .7).g) * (1. - smoothstep(9., 36., dist));
        vec2 n = floor(p / vec2(31., 23.)), e = (fract(p / vec2(31., 23.)) - .5) * vec2(31., 23.) - (r2(n) - .5) * 9.; float k = h2(n);
        if (k > .5) { float an = (k - .5) * 12.6; e = mat2(cos(an), -sin(an), sin(an), cos(an)) * e; vec2 m = vec2(1.6 + fract(k * 17.) * 5., .45 + fract(k * 29.) * .9), o = abs(e) - m; float x = max(o.x, o.y); c = mix(c, vec3(.050, .050, .054) * (1. + (a.r - .5) * .3 * net), smoothstep(.02, -.02, x) * .8); c *= 1. - .4 * smoothstep(.05, .0, abs(x)); }
        vec2 i = floor(p / 19.), z = (fract(p / 19.) - .5) * 19. - (r2(i + 3.) - .5) * 12.; float r = length(z);
        if (r < .46 && s > .8) { vec2 g = abs(fract(z * 8.) - .5); vec3 fer = vec3(.095, .088, .080) * (.75 + .4 * a.g + .45 * step(.22, min(g.x, g.y))); c = mix(c, vec3(.035), smoothstep(.45, .43, r)); c = mix(c, fer, smoothstep(.385, .37, r)); }
        return c; }
      // des feuilles tombées, une à une
      vec4 feuilles(vec2 p, float dose) {
        vec4 o = vec4(0.); for (int k = 0; k < 2; k++) { vec2 g = p / .125 + float(k) * vec2(7.31, 3.17), i = floor(g), h = r2(i + float(k) * 31.); if (h.x > dose) continue;
          vec2 f = fract(g) - .5 - (h - .5) * .3; float a = h.y * 6.283; f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f; float w = .19 * (1. - pow(abs(f.x) / .40, 1.7));
          vec3 c = mix(vec3(.185, .080, .022), vec3(.285, .175, .050), fract(h.x * 57.)); c = mix(c, vec3(.075, .045, .022), step(.60, fract(h.y * 13.)) * .85); o = mix(o, vec4(c * (.72 + .5 * step(0., f.y)), 1.), smoothstep(.03, -.01, abs(f.y) - w) * step(abs(f.x), .40)); }
        return o; }
      // les ronds que font les gouttes : la pente de l'eau
      vec2 ronds(vec2 p) { vec2 n = vec2(0.); for (int k = 0; k < 2; k++) { vec2 g = p / .31 + float(k) * 5.7, i = floor(g), h = r2(i + float(k) * 17.); float t = fract(uT * (1.1 + h.x * .5) + h.y); vec2 f = fract(g) - .5 - (h - .5) * .35; float r = length(f), e = r - t * .42; n += f / max(r, .001) * sin(clamp(e * 26., -3.14, 3.14)) * (1. - t) * (1. - t) * smoothstep(.5, .3, r) * step(.42, fract(h.x * 7. + h.y * 3.)); } return n; }`)
      .replace('#include <color_fragment>', `
      vec2 m = (uRepere * vec4(vMo, 1.)).xz; vec3 vue = vMo - cameraPosition; float dist = length(vue); vue /= dist;
      vec3 c = texture2D(tMetro, enUv(m, ${R.demi}.)).rgb, q; vec2 l; float mouil = 0., flaque = 0.; vec2 pente = vec2(0.);
      l = m - oA[0]; q = texture2D(tA0, enUv(l, ${AUTOUR}.)).rgb; c = mix(c, q, bord(l, ${AUTOUR}., .12) * aA[0]);
      l = m - oA[1]; q = texture2D(tA1, enUv(l, ${AUTOUR}.)).rgb; c = mix(c, q, bord(l, ${AUTOUR}., .12) * aA[1]);
      l = m - oA[2]; q = texture2D(tA2, enUv(l, ${AUTOUR}.)).rgb; c = mix(c, q, bord(l, ${AUTOUR}., .12) * aA[2]);
      l = m - oVille; float ici = bord(l, dVille, .04) * aVille; q = texture2D(tSol, enUv(l, dVille)).rgb; c = mix(c, q, ici);
      vec3 lointain = c;
      ${mer ? `// la mer : là où la photo est plus bleue que verte (voyage.py la peint) ; turquoise au bord, profonde au large
      float eau = smoothstep(.002, .012, c.b - c.g) * smoothstep(.006, .016, c.g - c.r); vec3 eauC = mix(vec3(.006, .075, .125), vec3(.030, .255, .255), smoothstep(.009, .05, c.r));
      if (eau > .001) { vec2 h1 = texture2D(tBruit, m / 17. + vec2(uT * .010, uT * .016)).gr, h3 = texture2D(tBruit, m / 61. - vec2(uT * .005, 0.)).gr; float clapot = h1.x * .55 + h3.x * .45; pente = (vec2(clapot, texture2D(tBruit, m / 23. + uT * .011).g) - .5) * .5 * (1. - smoothstep(200., 3000., dist) * .8);
        eauC *= .70 + clapot * .6; eauC += vec3(.42, .42, .38) * smoothstep(.66, .80, clapot) * .30 * (1. - smoothstep(200., 1500., dist)); }` : ''}
      c = pow(c, vec3(.90)) * vec3(.88, .86, .80); // la photo, ombres relevées
      // sous les pieds : la rue redessinée
      float pres = ici * (1. - smoothstep(60., 260., dist));
      if (pres > .001) {
        float s0 = plan(l), s = s0, face = 0., near = 1. - smoothstep(14., 44., dist);
        if (near > 0. && s0 > 0.) { float s1 = plan(l + vue.xz / max(-vue.y, .05) * .09); if (s1 < 0.) face = near; else s = mix(s0, s1, near); } // (la chaussée, plus bas)
        float an = texture2D(tSens, l / dVille * .5 + .5).r * 3.14159265 * 255. / 256.; vec2 u = vec2(cos(an), sin(an)), ru = vec2(dot(l, u), dot(l, vec2(-u.y, u.x))); // le long de la rue, en travers
        vec4 n1 = texture2D(tBruit, l / 3.1), n2 = texture2D(tBruit, l / 27.), n3 = texture2D(tBruit, l / 113.); float net = 1. - smoothstep(5., 34., dist), tache = n2.g * .6 + n3.g * .4, grain = (n1.r - .5) * net;
        float vert = smoothstep(.03, .16, (q.g - max(q.r, q.b)) / max(q.g, .02))${mer ? ' * (1. - smoothstep(.42, .6, q.b / max(q.g, .02)))' : ''}; vec4 pr4 = dePres(vMo.xz);
        // l'herbe : des brins couchés, des plaques sèches, de la mousse
        float brin = texture2D(tBruit, l * vec2(.62, .21)).r * .5 + texture2D(tBruit, l.yx * vec2(.55, .24) + .3).r * .5; vec3 herbe = mix(vec3(${HERBE[monde][0]}), vec3(${HERBE[monde][1]}), clamp(tache * .75 + (brin - .5) * .9 * net + (n1.g - .5) * .5, 0., 1.)); herbe = mix(herbe, vec3(.155, .135, .062), smoothstep(.58, .85, texture2D(tBruit, l / 17. + .2).g) * .55);
        // le reste, d'après la photo : l'enrobé clair des parkings, le béton des cours, le gravier
        float ton = dot(texture2D(tSol, enUv(l, dVille), 2.).rgb, vec3(.3, .5, .2)); vec2 dalle = abs(fract(ru / 2.6) - .5) * 2.6; float joint = smoothstep(.03, .008, 1.3 - max(dalle.x, dalle.y)) * net;
        vec3 vieux = vec3(.092, .091, .092) * (.66 + tache * .70) * (1. + grain * .42) * (1. - .34 * texture2D(tBruit, l / 27. + .6).b * net * smoothstep(.55, .72, texture2D(tBruit, l / 37.).g)), beton = vec3(.188, .179, .163) * (.68 + tache * .60) * (1. + grain * .20) * (1. - joint * .5);
        beton = mix(beton, herbe * .9, joint * smoothstep(.45, .7, n2.g) * .8); vec3 cour = mix(vieux, beton, smoothstep(.13, .38, ton)); vec3 qn = mix(q, vec3(dot(q, vec3(.34, .48, .18))), mix(.35, .95, smoothstep(-.02, .12, (q.b - q.r) / max(q.g, .02)))); cour = mix(cour, cour * (qn / max(ton, .02)), .30); cour *= 1. - .22 * smoothstep(.60, .74, texture2D(tBruit, l / 9.).g);
        cour = mix(cour, pow(qn, vec3(.92)) * .84, .5 * smoothstep(40., 200., dist));
        ${mer ? `float sable = smoothstep(.09, .17, q.r - q.b) * smoothstep(.22, .32, q.r), ride = texture2D(tBruit, l * vec2(.16, .5) + n1.g * .15).g; cour = mix(cour, vec3(.56, .455, .315) * (.78 + tache * .30 + (ride - .5) * .34 * net) * mix(.55, 1., smoothstep(.32, .66, q.r)) * (1. + grain * .20), sable);` : 'float sable = 0.;'}
        vec3 z = mix(cour, herbe, vert);
        // une place pavée : des rangs de grès, bombés
        float pave = max(1. - smoothstep(uPaves[0].z - 2., uPaves[0].z, distance(l, uPaves[0].xy)), 1. - smoothstep(uPaves[1].z - 2., uPaves[1].z, distance(l, uPaves[1].xy))) * (1. - vert);
        if (pave > .001) { float rang = floor(ru.y / .16); vec2 g = vec2(ru.x / .23 + mod(rang, 2.) * .5, ru.y / .16), f = abs(fract(g) - .5); float b = smoothstep(.5, .36, max(f.x, f.y)); vec3 k = mix(vec3(.125, .119, .113), vec3(.245, .228, .206), h2(floor(g))) * (.8 + tache * .35); z = mix(z, mix(mix(k, vec3(.178, .167, .152) * (.8 + tache * .35), smoothstep(14., 50., dist)), vec3(.048, .044, .039), (1. - b) * (1. - smoothstep(10., 32., dist))), pave); }
        vec3 ph = texture2D(tSol, enUv(l, dVille), 3.).rgb; z = mix(z, trottoir(ru, l, s, dist, tache, ph), smoothstep(-2.7, -2.55, s) * (1. - smoothstep(.30, .55, ph.g / max(max(ph.r, ph.b), .02) * 4. - 4.2)) * (1. - sable));
        float aa = clamp(dist * .010, .02, .5), bordure = smoothstep(-.17 - aa, -.17 + aa, s), pierre = 1. - .5 * smoothstep(.485, .497, abs(fract(ru.x) - .5)) * net;
        vec3 granit = vec3(.27, .262, .25) * (.74 + n1.g * .40 + grain * .3) * pierre; z = mix(z, granit, bordure);
        // le caniveau (deux rangs de pavés), puis la chaussée, plus sale au bord
        vec3 rue = bitume(ru, l, s, dist); float can = smoothstep(.30, .27, s) * near; vec2 cg = vec2(ru.x / .2, s / .14); rue = mix(rue, vec3(.17, .165, .155) * (.75 + .45 * h2(floor(cg))) * (1. - .5 * smoothstep(.40, .48, max(abs(fract(cg.x) - .5), abs(fract(cg.y) - .5)))), can * .85); rue *= 1. - .30 * bosse(s, .0, .45);
        z = mix(z, rue, smoothstep(-aa, aa, s0)); z = mix(z, granit * mix(.50, .80, smoothstep(-.06, .0, plan(l + vue.xz / max(-vue.y, .05) * .05))), face);
        ${monde === 'rio' ? '' : `if (dist < 26.) { float dose = (.15 * bosse(s, .10, .30) + smoothstep(.16, .6, pr4.a) * .17 + vert * .028) * smoothstep(.46, .84, n2.g + n1.g * .25); vec4 fe = feuilles(l, dose${monde === 'tokyo' ? ' * .6' : ''}); z = mix(z, fe.rgb, fe.a * (1. - smoothstep(12., 26., dist))); }`}
        // la pluie : le sol fonce, les creux se remplissent
        if (uMouille > .01) {
          float creux = texture2D(tBruit, l / 21. + .11).g * .64 + texture2D(tBruit, l / 5.3).g * .36 - .10 * bosse(s, .15, .7) * step(0., s) + vert * .10; flaque = (1. - smoothstep(.36, .42, creux)) * smoothstep(.25, 1., uMouille) * (1. - sable) * (1. - face);
          z *= mix(1., .56 + vert * .18, uMouille); z = mix(z, z * .5 + vec3(.004, .005, .006), flaque); mouil = max(uMouille * (.50 - vert * .40) * (1. - sable), flaque);
          pente = (texture2D(tBruit, l / 2.3 + uT * .02).rg - .5) * mix(.10, .018, flaque); if (uPluie > .05 && dist < 20.) pente += ronds(l) * .10 * uPluie * mix(.35, 1., flaque) * (1. - smoothstep(9., 20., dist)); }
        z *= 1. - pr4.a * .38; c = mix(c, z, pres * .96);
        ${mer ? `// les vagues : une frange d'écume qui va et vient sur le sable, deux autres plus loin
        { float w = sqrt(q.r), l2 = sqrt(texture2D(tSol, enUv(l, dVille), 4.).r), va = sin(uT * .55 + n2.g * 5.) * .07;
          float ecume = (smoothstep(.07, .0, abs(w - .46 - va)) + .6 * smoothstep(.022, .0, abs(l2 - .30 - va * .4)) + .45 * smoothstep(.016, .0, abs(l2 - .21 - va * .3))) * smoothstep(.28, .52, n1.g * .5 + n2.g * .5) * max(max(sable, eau), smoothstep(1.08, 1.25, q.g / max(q.r, .01)) * smoothstep(.5, .65, q.b / max(q.g, .01)));
          eau *= 1. - .5 * smoothstep(.3, .6, w); c = mix(c, eauC, eau); mouil = max(mouil, eau); flaque = max(flaque, eau); eau = 0.; c = mix(c, vec3(.80, .82, .80), clamp(ecume, 0., 1.) * pres * .85); mouil *= 1. - clamp(ecume, 0., 1.) * .8; }` : ''}
      }
      ${mer ? 'if (eau > .001) { c = mix(c, eauC, eau); mouil = max(mouil, eau); flaque = max(flaque, eau); }' : ''}
      // la nuit, vue du ciel : les rues s'allument là où la photo est claire
      float feux = uAllume * smoothstep(70., 420., dist)${mer ? ' * (1. - mouil)' : ''};
      diffuseColor.rgb = c;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (feux > .001) { float t = dot(lointain, vec3(.33)), g = texture2D(tBruit, m / 310.).r * .5 + texture2D(tBruit, m / 97.).r * .5, v = clamp(1. - (lointain.g - max(lointain.r, lointain.b)) * 40., 0., 1.); float o = smoothstep(.05, .26, t) * smoothstep(.42, .88, g) * v; totalEmissiveRadiance += (o * ${monde === 'tokyo' ? 'vec3(1.5, 1.15, 1.35)' : monde === 'rio' ? 'vec3(1.7, 1.25, .75)' : 'vec3(1.7, 1.0, .42)'} * mix(.42, 1.0, smoothstep(400., 5000., dist)) + smoothstep(.10, .3, t) * v * vec3(.10, .055, .025)) * feux; }
      if (mouil > .01) {
        vec3 nE = normalize(vec3(pente.x, 1., pente.y)), rE = reflect(vue, nE); rE.y = abs(rE.y); float fE = .025 + .975 * pow(1. - clamp(-dot(vue, nE), 0., 1.), 5.); vec3 ce = cielVers(rE);
        if (aReflet > .01 && dist < 160.) { vec4 w = mReflet * vec4(vMo, 1.); vec2 e = w.xy / w.w + pente * vec2(.10, .16); vec3 a = vec3(0.); float j = texture2D(tBruit, m * .9).r; for (int k = 0; k < 5; k++) a += texture2D(tReflet, e + vec2(0., (float(k) - 2. + j) * mix(.026, .0015, flaque))).rgb; ce = mix(ce, a * .2, aReflet * (1. - smoothstep(90., 160., dist))); }
        totalEmissiveRadiance += ce * fE * mouil * mix(.62, 1., flaque) + uCSoleil * pow(max(dot(rE, uSoleil), 0.), mix(70., 420., flaque)) * mouil * .8 * (1. - uCouvert);
      }`);
  };
  mat.customProgramCacheKey = () => `bola-sol-v4-${monde}`; eclairer(mat, U, { ombrage: 0.42 });
  const mesh = new THREE.Mesh(disque(), mat); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'sol';
  const rang = Object.fromEntries(noms.map((n, k) => [n, k]));
  return {
    mesh, uniformes: S, lumiere: U,
    suivre(x, z) { mesh.position.x = Math.round(x); mesh.position.z = Math.round(z); },
    metro: () => image(R.photo).then((t) => { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; S.tMetro.value = t; }), // (au-delà des 18 km, la campagne en miroir)
    autour: (n) => image(`${n}-autour.webp`).then((t) => { S['tA' + rang[n]].value = t; S.aA.value[rang[n]] = 1; }),
    /** paves : jusqu'à deux places pavées, { x, z, r } dans le repère de la ville. */
    poser(n, { sol, plan, sens, paves = [] }) { const v = VILLES[n]; S.tSol.value = sol; S.tPlan.value = plan; S.tSens.value = sens; S.oVille.value.set(v.x, v.z); S.dVille.value = v.demi; S.aVille.value = 0; S.uPaves.value.forEach((p, k) => (paves[k] ? p.set(paves[k].x, paves[k].z, paves[k].r) : p.set(1e7, 0, 0))); },
    liberer() { for (const u of Object.values(S)) if (u.value?.isTexture) u.value.dispose(); mesh.geometry.dispose(); mat.dispose(); },
  };
}
