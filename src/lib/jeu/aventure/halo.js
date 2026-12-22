// Les lueurs et l'étalonnage du mode histoire (22/12/2026, Ilyes : « le glowing aussi »).
//
// La scène est d'abord peinte dans une image à grande étendue de lumière (elle garde ce qui dépasse le blanc : un
// lampadaire, une vitrine, le soleil dans une vitre). Ce qui dépasse déborde ensuite autour (cinq images de plus en plus
// petites, floutées à la descente et à la remontée), puis tout passe par la même courbe de tons et le même étalonnage :
// des noirs un peu bleus, des blancs un peu chauds, des couleurs franches.
//
// C'est la seule étape qui écrit à l'écran ; ni three ni personne d'autre ne touche à la courbe de tons.
import * as THREE from 'three';
import { creerToile, PLEIN } from './lumiere.js';

const NEUTRE = `
// la courbe « neutre » de Khronos : elle ne touche qu'aux hautes lumières, les couleurs restent les nôtres
vec3 neutre(vec3 c) { float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24, n = 1. - d * d / (p + d - .76); c *= n / p; float g = 1. - 1. / (.15 * (p - n) + 1.); return mix(c, vec3(n), g); }`;

export function creerHalo(renderer, { niveaux = 5 } = {}) {
  const demi = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'), type = demi ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const base = new THREE.WebGLRenderTarget(4, 4, { type, samples: 4 }), T = creerToile(), mips = Array.from({ length: niveaux }, () => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }));
  const passe = (uniforms, corps, plus = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: PLEIN, fragmentShader: `varying vec2 vU; uniform sampler2D t; uniform vec2 p; ${corps}`, ...plus }), u = () => ({ t: { value: null }, p: { value: new THREE.Vector2() } });
  // la première descente ne garde que ce qui éblouit, et calme les points isolés (une vitre au loin ne doit pas clignoter)
  const seuil = passe({ ...u(), uSeuil: { value: 1.25 } }, `uniform float uSeuil;
    vec3 vif(vec2 q) { vec3 c = min(texture2D(t, q).rgb, vec3(24.)); float l = max(c.r, max(c.g, c.b)), k = clamp(l - uSeuil + .5, 0., 1.); k = k * k * .5; return c * max(k, l - uSeuil) / max(l, .0001) / (1. + l * .12); }
    void main() { vec3 c = vif(vU) * 4.; c += vif(vU + p * vec2(1., 1.)) + vif(vU + p * vec2(-1., 1.)) + vif(vU + p * vec2(1., -1.)) + vif(vU + p * vec2(-1., -1.)); gl_FragColor = vec4(c / 8., 1.); }`);
  const descend = passe(u(), 'void main() { vec3 c = texture2D(t, vU).rgb * 4.; c += texture2D(t, vU + p).rgb + texture2D(t, vU - p).rgb + texture2D(t, vU + vec2(p.x, -p.y)).rgb + texture2D(t, vU + vec2(-p.x, p.y)).rgb; gl_FragColor = vec4(c / 8., 1.); }');
  const monte = passe({ ...u(), k: { value: 1 } }, `uniform float k; void main() { vec3 c = texture2D(t, vU + vec2(-p.x * 2., 0.)).rgb + texture2D(t, vU + vec2(p.x * 2., 0.)).rgb + texture2D(t, vU + vec2(0., p.y * 2.)).rgb + texture2D(t, vU - vec2(0., p.y * 2.)).rgb;
    c += (texture2D(t, vU + p).rgb + texture2D(t, vU - p).rgb + texture2D(t, vU + vec2(p.x, -p.y)).rgb + texture2D(t, vU + vec2(-p.x, p.y)).rgb) * 2.; gl_FragColor = vec4(c / 12. * k, 1.); }`, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const fin = passe({ t: { value: null }, p: { value: new THREE.Vector2() }, h: { value: null }, uExpo: { value: 1.15 }, uHalo: { value: 0.5 }, uSat: { value: 1.08 }, uNuit: { value: 0 }, uGris: { value: 0 }, uT: { value: 0 } }, `uniform sampler2D h; uniform float uExpo, uHalo, uSat, uNuit, uGris, uT; ${NEUTRE}
    void main() {
      vec3 c = texture2D(t, vU).rgb + texture2D(h, vU).rgb * uHalo; c = neutre(max(c, 0.) * uExpo);
      float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, uSat * (1. - uGris * .22)), 0.);
      c *= mix(vec3(.965, .99, 1.055), vec3(1.03, 1.005, .96), smoothstep(.0, .55, l)); // les ombres vers le bleu, la lumière vers l'or
      c = mix(c, mix(vec3(l), c, .84) * vec3(.88, .97, 1.16), uNuit * (1. - smoothstep(.05, .5, l)) * .7); // la nuit, l'œil perd les couleurs dans le noir
      vec3 s = sqrt(max(c, 0.)); s = mix(s, s * s * (3. - 2. * s), .30); // un peu de contraste, en gardant les gris moyens
      vec2 q = vU - .5; s *= 1. - dot(q, q) * .34;
      c = s * s; c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0001)), vec3(1. / 2.4)) - .055, step(.0031308, c));
      c += (fract(sin(dot(gl_FragCoord.xy + fract(uT) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; // (sans cela, le ciel fait des marches)
      gl_FragColor = vec4(c, 1.); }`);
  let L = 0, H = 0;
  return {
    base, reglages: fin.uniforms, seuil: seuil.uniforms.uSeuil,
    /** l, h : en pixels de l'appareil. */
    taille(l, h) { if (l === L && h === H) return; L = l; H = h; base.setSize(l, h); let a = l, b = h; for (const m of mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); } },
    /** Peint la scène, ses lueurs, et l'écran. halo : 0 pour s'en passer (un appareil lent). */
    rendre(scene, cam, { halo = 0.5, cible = null } = {}) {
      renderer.setRenderTarget(base); renderer.clear(); renderer.render(scene, cam);
      if (halo > 0) {
        const P = (m, src, l, h) => { m.uniforms.t.value = src; m.uniforms.p.value.set(1 / l, 1 / h); return m; }; // (p : un demi-pixel de la petite image)
        T.passe(renderer, P(seuil, base.texture, L, H), mips[0]); for (let k = 1; k < mips.length; k++) T.passe(renderer, P(descend, mips[k - 1].texture, mips[k - 1].width, mips[k - 1].height), mips[k]);
        const auto = renderer.autoClear; renderer.autoClear = false; for (let k = mips.length - 1; k > 0; k--) { monte.uniforms.k.value = 0.86; T.passe(renderer, P(monte, mips[k].texture, mips[k].width * 2, mips[k].height * 2), mips[k - 1]); } renderer.autoClear = auto;
      }
      fin.uniforms.t.value = base.texture; fin.uniforms.h.value = mips[0].texture; fin.uniforms.uHalo.value = halo; T.passe(renderer, fin, cible);
    },
    liberer() { base.dispose(); for (const m of mips) m.dispose(); for (const m of [seuil, descend, monte, fin]) m.dispose(); T.liberer(); },
  };
}
