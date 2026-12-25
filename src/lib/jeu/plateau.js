// Copie du plateau BOLA pour le jeu (SFL /jouer, 03/11/2026, Sabri : « le plateau Bola avec un gameplay de 5 contre 5 »).
// Source : sabrilab/bola-site, plateau3d/plateau.js (13/11/2026 : le décor vient de Blender, issue bola-app#13). Seuls
// changent : les imports (three/examples/jsm au lieu de three/addons, le décodeur meshopt pris dans three par le
// bundler) et cet en-tête. Les GLB sont dans public/jeu/plateau/ ; plateau-code.js (le jet 7 construit par le code)
// reste le repli si le GLB manque. Une version suivante du plateau se reporte ici en gardant ces écarts.
//
// Le plateau BOLA, rechargé depuis Blender (13/11/2026, issue bola-app#13, Sabri : « passer par Blender… tout
// regénérer… rendre le travail fait sur Blender dans le navigateur. Il me semble que ce sera plus optimisé »).
//
// Jusqu'au jet 7, ce fichier construisait toute la salle par le code à l'ouverture (1 104 maillages, 24 lumières,
// 804 draw calls par image en téléphone). Ce fichier-là est gardé tel quel sous le nom plateau-code.js : il sert de
// repli si le GLB ne se charge pas ou ne se monte pas, et de point de comparaison (option decor: "code").
//
// Ici, la salle vient de plateau-telephone.glb ou plateau-film.glb, exportés du fichier Blender versionné dans
// sabrilab/bola-app (blender/plateau/ : construire.py, plateau.blend, cuire.py, assembler.mjs, LISEZ-MOI.md) :
//   - le décor fixe est fusionné par matière (maillages st_*), compressé en meshopt, textures en WebP ;
//   - son éclairage est cuit dans Cycles : quatre lightmaps (rangées dans l'emplacement d'occlusion des matières du
//     GLB, déplacées ici vers lightMap), des couleurs de sommets pour la charpente et le mobilier, et la lumière
//     reçue à chacune des 6 820 places (couleur d'instance des sièges) ;
//   - les emplacements sont des nœuds vides nommés emplacement_<nom>, leurs surfaces d'affichage des maillages
//     plan_<nom>, les points des nœuds point_<nom> ;
//   - chaque matière porte son rôle dans userData.genre : cuit, cuit_sommets, brillant, emissif, emissif_tex, ecran,
//     gazon, alpha, verre, gabarit.
// Restent en code, parce qu'ils bougent ou se règlent : les écrans LED (shader), les fibres du gazon, la foule et son
// sursaut, les sièges, les flashs, les lyres, les faisceaux dans la brume, les reflets de la salle, la post-production.
//
// Lumières en temps réel : trois, pour ce qui n'est pas cuit (cartes, joueurs, ballon) et pour l'éclat des matières
// brillantes (sol, marbre, laque) : l'hémisphère du jet 7 et deux projecteurs au-dessus des lignes de touche, qui
// valent la somme des grappes. Le décor cuit ne les évalue pas. Les deux projecteurs portent l'ombre des objets posés
// (cartes), reçue par un plan transparent sur le gazon et calculée une seule fois (majOmbres()).
// La lampe chaude du tunnel (une PointLight au jet 7) n'est pas une quatrième lumière : sa part diffuse est cuite, et
// son reflet est calculé dans les seules matières qui le montraient (couloir, arche laquée, sol) ; de même pour le halo
// sous le cube, sur l'acier du gril (eclat()).
//
// L'API ne change pas : creerPlateau(renderer, { qualite, base, largeur, hauteur, decor }) rend
// { scene, camera, renderer, image, emplacements, points, plans, cadrer, rendre, majTemps, temps, envCube, lyres, flashs,
//   majOmbres, majReflets, logos, DIM }.
// Emplacements : ecranN, ecranS, ecranE, ecranO, bandeau, mur, banniereG, banniereD, panneauxN, panneauxS, panneauxE,
// panneauxO, sol, studio, pupitre, commentateur, rubanN, rubanS, rubanE. Chacun a .poser(source) (canvas, image,
// vidéo, THREE.Texture ou URL) et .ancre, le nœud du GLB posé à cet endroit.
//
// Qualités : "telephone" et "film" (viewer), "jeuTel", "jeuPlein" et "jeu" (SFL /jouer). telephone, jeuTel et jeu
// chargent plateau-telephone.glb ; film et jeuPlein chargent plateau-film.glb (gazon 4096). Le reste se règle ici.
//
// Le chargement est découpé en tâches courtes (une pause entre deux étapes, shaders liés hors du fil principal par
// compileAsync) ; chaque étape pose un performance.mark « plateau:<étape> » pour trouver celle qui traîne.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { creerImage, poserTon } from "./rendu/image.js";
import { creerCapsules } from "./rendu/capsules.js";
import { creerPelouse, eclatsPour, POTEAUX } from "./rendu/pelouse.js";

// ---------------------------------------------------------------- dimensions (celles du jet 7 ; verifier.py contrôle le .blend contre elles)
export const DIM = {
  L: 30, l: 18,            // aire de jeu (lignes)
  TL: 32, Tl: 20,          // gazon jusqu'aux panneaux
  panneau: 0.95,           // hauteur des panneaux LED
  filet: 5.2,              // hauteur du filet au-dessus des panneaux
  but: [3, 2, 0.9],        // but de foot à cinq : largeur, hauteur, profondeur
  salle: [96, 78], toit: 23, // salle (x, z) et faîtage
  portique: 16.2,          // le cadre d'éclairage suspendu au-dessus du terrain
  cube: { y: 12, w: 8.3, h: 4.67, d: 8.3 },
  murX: -27,               // le mur BOLA (côté ouest)
};
// Dans le jeu, la caméra de télé regarde la tribune de face, sièges posés : avec les réglages du viewer elle sortait
// presque deux fois plus claire qu'au jet 7 (contrôle du 13/11). Ces niveaux-là ne valent que pour jeuTel et jeuPlein.
// (22/12, Bola : « un réalisme digne de Unreal Engine avec Fortnite ») les tribunes étaient presque noires : le haut de
// l'image ne disait rien. On les lit maintenant, sièges et escaliers, dans une brume de salle un peu froide ; la lumière
// cuite, chaude, est ramenée au blanc (teinte), et les panneaux n'ont plus l'air jaunis.
const NIVEAUX_JEU = { places: 2.6, LM_tribunes: 1.7, LM_ouest: 1.25, st_ouest: 1.1, LM_salle: 1.5, st_charpente: 1.4, st_mobilier: 1.3, filets: 0.8, teinte: [0.9, 0.99, 1.17], brume: [0.03, 0.038, 0.052], densite: 0.0135 };
// glb : le fichier chargé ; ombres : l'ombre des objets posés ; couches : fibres du gazon ; foule : part des places
// occupées (× 0,8) ; fouleFine : gabarit détaillé du spectateur ; le reste comme au jet 7
const QUALITES = {
  telephone: { glb: "telephone", ombres: true, tailleOmbre: 1024, couches: 5, foule: 0.42, fouleFine: false, bloom: 0.5, msaa: 0, pr: 1, trainees: false, sieges: false, fxaa: true, flashs: 260 },
  film: { glb: "film", ombres: true, tailleOmbre: 2048, couches: 14, foule: 1, fouleFine: true, bloom: 1, msaa: 4, pr: 1, trainees: true, sieges: true, fxaa: false, flashs: 700 },
  // (14/12 au soir, Sabri : « pour l'instant, mets pas de public, vide tout ») foule: 0 dans les trois réglages du jeu :
  // les gradins gardent leurs sièges, sans spectateurs ni flashs. Pour les remettre : 1, 0.95 et 0.3.
  // le jeu (SFL /jouer) sur ordinateur : le plateau entier (sièges, foule fine, gazon épais), sans le MSAA
  jeuPlein: { glb: "film", ombres: false, carte: 1536, couches: 8, foule: 0, fouleFine: true, bloom: 0.8, msaa: 0, pr: 1, trainees: false, sieges: true, fxaa: true, flashs: 520, niveaux: NIVEAUX_JEU },
  // (14/12, Sabri : « un très beau réalisme quand la machine le permet ») le jeu sur un ordinateur puissant : le plateau
  // entier, l'anticrénelage vrai (MSAA × 4), le gazon le plus épais et des ombres deux fois plus fines
  jeuUltra: { glb: "film", ombres: false, carte: 2048, couches: 12, foule: 0, fouleFine: true, bloom: 1, msaa: 4, pr: 1, trainees: false, sieges: true, fxaa: false, flashs: 520, niveaux: NIVEAUX_JEU },
  // le jeu sur téléphone : le plateau du téléphone, avec ses sièges et un gazon plus épais
  jeuTel: { glb: "telephone", ombres: false, carte: 1152, couches: 6, foule: 0, fouleFine: false, bloom: 0.6, msaa: 0, pr: 1, trainees: false, sieges: true, fxaa: true, flashs: 300, niveaux: NIVEAUX_JEU },
  // l'ancien réglage du jeu, gardé pour les appareils faibles
  jeu: { glb: "telephone", ombres: false, carte: 768, couches: 0, foule: 0, fouleFine: false, bloom: 0.5, msaa: 0, pr: 1, trainees: false, sieges: false, fxaa: true, flashs: 140 },
};
// Réglages de l'éclairage cuit, faits en comparant les six plans aux captures du jet 7 (voir le compte rendu) :
// un facteur par atlas (ou par maillage, quand il porte son nom : st_ouest) et par lot de sommets, sans toucher aux fichiers cuits.
// gazon et voileGazon : la lumière cuite du gazon (teintée par sa couleur) et la part non teintée qui rend le reflet mat
// de la salle sur l'herbe du jet 7 (une matière éclairée). Les deux valeurs sont ajustées sur quatre zones du plan large
// du jet 7 (13/11 : 1 et 0,04 donnaient un gazon délavé, saturation 0,28 contre 0,35).
// ombre : l'opacité de l'ombre des objets posés (au jet 7, une ombre n'ôtait qu'un projecteur sur dix).
const NIVEAUX = { LM_sols: 1, LM_tribunes: 0.8, LM_ouest: 1, st_ouest: 0.8, LM_salle: 1, st_charpente: 1, st_mobilier: 1, places: 1.7, filets: 0.55, gazon: 1.2, voileGazon: 0.024, ombre: 0.22 };
// les deux projecteurs en temps réel : au-dessus des lignes de touche nord et sud, visés comme les grappes du centre
const PROJECTEURS = { intensite: 2800, portee: 60, angle: 0.95, penombre: 0.7 };
// les quatre lampes de la pelouse et de ses ombres (repère du plateau) : les coins du portique
const LAMPES = [[-9, 15.6, -12, 1], [9, 15.6, -12, 1], [-9, 15.6, 12, 1], [9, 15.6, 12, 1]];

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
function alea(graine) { let s = graine >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const pause = () => new Promise((r) => setTimeout(r, 0));
const marque = (nom) => { try { performance.mark("plateau:" + nom); } catch { /* sans importance */ } };

// ---------------------------------------------------------------- textures peintes (les écrans par défaut : seulement BOLA et SFL, en noir ou en blanc)
function toile(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function texDe(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export async function svgImage(url, blanc = true, couleur = "#fff") {
  const txt = await (await fetch(url)).text();
  const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(txt); await img.decode();
  if (!blanc) return img;
  // d'une seule couleur, quelle que soit la couleur d'origine
  const [c, g] = toile(img.naturalWidth * 4 || 2000, img.naturalHeight * 4 || 500); g.drawImage(img, 0, 0, c.width, c.height);
  g.globalCompositeOperation = "source-in"; g.fillStyle = couleur; g.fillRect(0, 0, c.width, c.height); return c;
}

// ---------------------------------------------------------------- matières à shader
// l'écran LED : l'image, la grille des diodes (qui s'efface de loin), le verre qui reflète la salle
// (les UV du GLB suivent la convention glTF, v vers le bas : on les retourne pour garder des textures posées comme au jet 7)
const V_ECRAN = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main() { vUv = vec2(uv.x, 1.0 - uv.y); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_ECRAN = `uniform sampler2D map; uniform float uLum; uniform vec2 uPix; uniform vec2 uDefile; uniform float uTemps; uniform samplerCube uEnv; uniform float uAEnv; uniform float uOn;
  varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main() {
    vec2 uv = fract(vUv + uDefile * uTemps);
    vec3 c = texture2D(map, uv).rgb; c = pow(c, vec3(2.2));
    vec2 g = fract(vUv * uPix); vec2 fw = fwidth(vUv * uPix);
    float grille = smoothstep(0.5, 0.18, abs(g.x - 0.5)) * smoothstep(0.5, 0.18, abs(g.y - 0.5));
    float loin = clamp(max(fw.x, fw.y) * 1.6, 0.0, 1.0);
    c *= mix(0.25 + 1.15 * grille, 1.0, loin);
    vec3 N = normalize(vN), V = normalize(vV); if (!gl_FrontFacing) N = -N; float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 R = reflect(-V, N); vec3 refl = textureCube(uEnv, vec3(-R.x, R.yz)).rgb;
    vec3 col = c * uLum * uOn + vec3(0.006) + refl * fr * uAEnv;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// le faisceau dans la brume : un cône additif, dense près du projecteur, doux sur les bords. Tous les faisceaux d'un
// même gabarit sont un seul maillage instancié : la longueur et la force sont des attributs d'instance (le cône du
// gabarit a une hauteur de 1 ; la matrice d'instance l'étire).
const V_CONE = `attribute float aLong; attribute float aForce; varying vec3 vN; varying vec3 vV; varying float vH; varying float vF;
  void main() { vH = -position.y + 0.5; vF = aForce; mat4 mm = modelMatrix * instanceMatrix; vec4 w = mm * vec4(position, 1.0);
    vN = normalize(mat3(mm) * vec3(normal.x, normal.y / (aLong * aLong), normal.z)); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_CONE = `uniform vec3 uCouleur; varying vec3 vN; varying vec3 vV; varying float vH; varying float vF;
  void main() { float bord = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float a = bord * pow(1.0 - clamp(vH, 0.0, 1.0), 1.6) * vF * smoothstep(2.0, 9.0, length(vV)); gl_FragColor = vec4(uCouleur * a, 1.0); }`;
// le dernier passage : étalonnage chaud, vignette, aberration légère, grain de pellicule
// ---------------------------------------------------------------- la scène
export async function creerPlateau(renderer, options = {}) {
  const { qualite = "film", base = "./", decor = null } = options;
  const Q = QUALITES[qualite] || QUALITES.film;
  // decor: "code" : le plateau du jet 7 construit par le code, pour comparer. C'est une option de l'appelant (le viewer la
  // lit dans son URL), pas un paramètre d'URL lu ici : le jeu ne la passe pas, /jouer?decor=code ne change donc rien.
  // Même repli si le GLB manque, est illisible, ou s'il lui manque de quoi monter la scène.
  const repli = async (raison) => { if (raison) console.warn("Plateau : repli sur le décor construit par le code.", raison); return (await import("./plateau-code.js")).creerPlateau(renderer, options); };
  if (decor === "code") return repli(null);
  marque("debut");
  try {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + "plateau-" + Q.glb + ".glb");
    marque("glb");
    await pause();
    return await monter(renderer, gltf, Q, options);
  } catch (e) { return repli(e); }
}

async function monter(renderer, gltf, Q, { base = "./", largeur = 1080, hauteur = 1920 } = {}) {
  const scene = new THREE.Scene();
  const N = { ...NIVEAUX, ...(Q.niveaux || {}) }, teinte = new THREE.Color(...(N.teinte ?? [1, 1, 1]));
  const brume = N.brume ? new THREE.Color(...N.brume) : new THREE.Color(0x0e0b09); scene.background = N.brume ? brume.clone().multiplyScalar(0.5) : new THREE.Color(0x050403); scene.fog = new THREE.FogExp2(brume, N.densite ?? 0.0052);
  poserTon(renderer, 1.25);
  renderer.shadowMap.enabled = Q.ombres; renderer.shadowMap.type = THREE.VSMShadowMap; renderer.shadowMap.autoUpdate = false;
  const temps = { value: 0 };
  const majTemps = []; // fonctions (t) appelées à chaque image
  const camera = new THREE.PerspectiveCamera(35, largeur / hauteur, 0.05, 200);
  const envCube = { value: null };
  const decor = gltf.scene; decor.name = "plateau"; scene.add(decor); decor.updateMatrixWorld(true);
  const infos = gltf.scene.userData.plateau || {};
  // un GLB lisible mais incomplet ne doit pas donner une salle à trous : sans ses pièces maîtresses, on passe au repli
  for (const n of ["plan_sol", "st_sol", "st_salle", "st_charpente", "st_mobilier", "gab_siege", "gab_spectateur", "emplacement_sol", "emplacement_ecranN"]) if (!decor.getObjectByName(n)) throw new Error("GLB incomplet : « " + n + " » manque");

  // ---- les logos (SVG de la marque) et les images par défaut des écrans
  const [logoSymbole, logoBola, sigleSfl, logoBolaNoir, sigleSflNoir] = await Promise.all([svgImage(base + "symbole-blanc.svg"), svgImage(base + "logo-blanc.svg"), svgImage(base + "sfl.svg"),
    svgImage(base + "logo-blanc.svg", true, "#0a0a0a"), svgImage(base + "sfl.svg", true, "#0a0a0a")]);
  marque("logos");
  // un bandeau de panneaux : uniquement BOLA et SFL, en blanc sur noir ou en noir sur blanc, par cases de 4 m
  function bandeauPub(longueurM, hauteurM) {
    const ppm = 120; const [c, g] = toile(Math.min(8192, Math.round(longueurM * ppm)), Math.round(hauteurM * ppm));
    const pas = c.width / Math.max(1, Math.round(longueurM / 4)); let k = 0;
    for (let x = 0; x < c.width - 1; x += pas, k++) { const clair = k % 4 >= 2, im = k % 2 ? (clair ? sigleSflNoir : sigleSfl) : (clair ? logoBolaNoir : logoBola);
      g.fillStyle = clair ? "#ececea" : "#050505"; g.fillRect(x, 0, pas + 1, c.height); const h = c.height * 0.52, w = h * im.width / im.height; g.drawImage(im, x + (pas - w) / 2, (c.height - h) / 2, w, h); }
    return c;
  }
  const logoPanneau = (w, h, im, fond = "#050505", hk = 0.42, dy = null, hpx = null) => { const [c, g] = toile(w, h); g.fillStyle = fond; g.fillRect(0, 0, w, h); const hh = hpx || h * hk, ww = hh * im.width / im.height; g.drawImage(im, (w - ww) / 2, dy == null ? (h - hh) / 2 : dy, ww, hh); return c; };
  const kakemono = (im) => { const [c, g] = toile(280, 920); g.fillStyle = "#050505"; g.fillRect(0, 0, 280, 920); g.save(); g.translate(140, 460); g.rotate(-Math.PI / 2); const w = 700, h = w * im.height / im.width; g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); return c; };
  // une texture par image : les emplacements jumeaux (panneaux nord et sud, les quatre faces du cube) la partagent
  const cacheDefaut = new Map();
  const defaut = (cle, peindre) => { if (!cacheDefaut.has(cle)) cacheDefaut.set(cle, texDe(peindre())); return cacheDefaut.get(cle); };
  const DEFAUTS = {
    panneauxN: () => defaut("pub32", () => bandeauPub(DIM.TL, DIM.panneau * 0.8)), panneauxS: () => defaut("pub32", () => bandeauPub(DIM.TL, DIM.panneau * 0.8)),
    panneauxE: () => defaut("pub20", () => bandeauPub(DIM.Tl, DIM.panneau * 0.8)), panneauxO: () => defaut("pub20", () => bandeauPub(DIM.Tl, DIM.panneau * 0.8)),
    rubanN: () => defaut("ruban56", () => bandeauPub(56.5, 0.5)), rubanS: () => defaut("ruban56", () => bandeauPub(56.5, 0.5)), rubanE: () => defaut("ruban30", () => bandeauPub(30, 0.5)),
    mur: () => defaut("mur", () => logoPanneau(2048, 512, logoBola, "#000", 0, null, 330)),
    banniereG: () => defaut("kakG", () => kakemono(logoBola)), banniereD: () => defaut("kakD", () => kakemono(sigleSfl)),
    ecranN: () => defaut("ecran", () => logoPanneau(1920, 1080, logoBola, "#040404", 0, null, 260)), ecranS: () => DEFAUTS.ecranN(), ecranE: () => DEFAUTS.ecranN(), ecranO: () => DEFAUTS.ecranN(),
    bandeau: () => defaut("ceinture", () => logoPanneau(2400, 240, logoBola, "#030303", 0, 45, 150)),
    studio: () => defaut("studio", () => logoPanneau(1920, 1080, logoBola, "#060606", 0.2)),
    pupitre: () => defaut("pupitre", () => logoPanneau(1520, 220, logoBola, "#050505", 0.5)),
    commentateur: () => defaut("commentateur", () => logoPanneau(1000, 200, sigleSfl, "#050505", 0.5)),
  };

  // ---- les emplacements
  const emplacements = {};
  function matEcran(pix, lum = 1.6, defile = [0, 0], aEnv = 0) {
    return new THREE.ShaderMaterial({ vertexShader: V_ECRAN, fragmentShader: F_ECRAN, toneMapped: true, fog: false, side: THREE.DoubleSide,
      uniforms: { map: { value: null }, uLum: { value: lum }, uPix: { value: new THREE.Vector2(...pix) }, uDefile: { value: new THREE.Vector2(...defile) }, uTemps: temps, uEnv: envCube, uAEnv: { value: aEnv }, uOn: { value: 1 } } });
  }
  function emplacement(nom, mats, format, ancre) {
    const e = { nom, format, ancre, materiaux: mats, texture: null,
      poser(src, { defile = null, lum = null } = {}) {
        let t = src;
        if (typeof src === "string") { t = new THREE.TextureLoader().load(src); }
        else if (typeof HTMLVideoElement !== "undefined" && src instanceof HTMLVideoElement) { t = new THREE.VideoTexture(src); }
        else if (src instanceof HTMLCanvasElement || src instanceof HTMLImageElement || (typeof ImageBitmap !== "undefined" && src instanceof ImageBitmap)) { t = new THREE.Texture(src); t.needsUpdate = true; }
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
        for (const m of mats) { m.uniforms.map.value = t; if (defile) m.uniforms.uDefile.value.set(...defile); if (lum != null) m.uniforms.uLum.value = lum; }
        e.texture = t; return e; },
      allumer(v) { for (const m of mats) m.uniforms.uOn.value = v; return e; },
    };
    emplacements[nom] = e; return e;
  }

  // ---- les matières du décor, selon le rôle que le GLB leur donne (userData.genre)
  const noeuds = {}; decor.traverse((o) => { if (o.name) noeuds[o.name] = o; });
  const matieres = new Map(); // une matière par rôle et par atlas, partagée
  const une = (cle, creer) => { if (!matieres.has(cle)) matieres.set(cle, creer()); return matieres.get(cle); };
  const lumiereDe = (m, atlas, lot) => { const t = m.aoMap; t.colorSpace = THREE.SRGBColorSpace; return { lightMap: t, lightMapIntensity: (m.userData.echelle || 1) * Math.PI * (N[lot] ?? N[atlas] ?? 1) }; };
  // une matière brillante garde le reflet de la salle et l'éclat des projecteurs ; son diffus vient de la lightmap :
  // on retire donc l'hémisphère (déjà cuite) et le diffus direct des projecteurs en temps réel
  const diffusCuit = (m) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader
    .replace("#include <lights_fragment_maps>", "irradiance = vec3(0.0);\n#include <lights_fragment_maps>")
    .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directDiffuse = vec3(0.0);"); }; m.customProgramCacheKey = () => "bola-plateau-diffus-cuit-v1"; };
  // l'éclat de deux lampes du jet 7 qui ne sont plus des lumières (elles coûteraient à toutes les matières) : la lampe
  // chaude du tunnel (PointLight 0xffb57a, 14 cd, 12 m, dans le couloir) et le halo sous le cube (0xdfe6ff, 55 cd, 20 m).
  // Leur part diffuse est cuite ; leur reflet, qui dépend de l'œil, est calculé ici (GGX, une lampe par matière), à portée
  // de la lampe seulement. normale : l'expression GLSL de la normale en repère monde ; f0 : le reflet de face.
  const TUNNEL = { pos: new THREE.Vector3(DIM.murX - 2, 2.6, 0), couleur: new THREE.Color(0xffb57a).multiplyScalar(14), portee: 12 };
  const HALO = { pos: new THREE.Vector3(0, DIM.cube.y - 3, 0), couleur: new THREE.Color(0xdfe6ff).multiplyScalar(55), portee: 20 };
  const eclat = (m, lampe, rugosite, f0, normale, cle) => { const avant = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => { if (avant) avant(s, r); s.uniforms.uLampePos = { value: lampe.pos }; s.uniforms.uLampeCoul = { value: lampe.couleur };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMondeT;").replace("#include <project_vertex>", "#include <project_vertex>\nvMondeT = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vMondeT; uniform vec3 uLampePos; uniform vec3 uLampeCoul;
        vec3 eclatLampe(vec3 Nm) { vec3 Lv = uLampePos - vMondeT; float d2 = dot(Lv, Lv); if (d2 > ${(lampe.portee ** 2).toFixed(1)}) return vec3(0.0);
          float d = sqrt(d2); vec3 L = Lv / d, V = normalize(cameraPosition - vMondeT); float nl = dot(Nm, L), nv = dot(Nm, V); if (nl <= 0.0 || nv <= 0.0) return vec3(0.0);
          vec3 H = normalize(L + V); float nh = max(dot(Nm, H), 0.0), a = ${(rugosite * rugosite).toFixed(4)}, a2 = a * a, dn = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (3.14159265 * dn * dn);
          float k = a * 0.5, G = 1.0 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)), F = ${f0.toFixed(4)} + ${(1 - f0).toFixed(4)} * pow(1.0 - max(dot(V, H), 0.0), 5.0);
          float fen = 1.0 - pow(d / ${lampe.portee.toFixed(1)}, 4.0); fen = clamp(fen, 0.0, 1.0); fen *= fen;
          return uLampeCoul * (D * G * F * 0.25 * nl * fen / max(d2, 0.01)); }`)
        .replace("#include <opaque_fragment>", "outgoingLight += eclatLampe(" + normale + ");\n#include <opaque_fragment>"); };
    const cleAvant = m.customProgramCacheKey ? m.customProgramCacheKey() : ""; m.customProgramCacheKey = () => cleAvant + "|" + cle; };
  const NORMALE_PLATE = "normalize(cross(dFdx(vMondeT), dFdy(vMondeT)))", NORMALE_MATIERE = "inverseTransformDirection(normal, viewMatrix)";
  const FACE = THREE.FrontSide; // le GLB sort de Blender en double face ; le décor fusionné n'a que des faces tournées vers la salle
  // (22/12) les poteaux ont été cuits sous les projecteurs chauds du film : crème à côté des lignes et des maillots, blancs
  // sous les lampes neutres d'aujourd'hui. Leur couleur garde ses ombres, sans sa teinte.
  const blanchirButs = (o) => {
    const P = o.geometry.attributes.position, C = o.geometry.attributes.color; if (!P || !C) return;
    o.updateWorldMatrix(true, false); const p = new THREE.Vector3(); // (positions quantifiées : l'échelle est dans le nœud)
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
      const x = Math.abs(p.x); if (x < 14.85 || x > 16 || Math.abs(p.z) > 1.62 || p.y > 2.12) continue;
      const v = Math.max(C.getX(i), C.getY(i), C.getZ(i)); if (v > 0.06) C.setXYZ(i, v / teinte.r, v / teinte.g, v / teinte.b);
    }
    C.needsUpdate = true;
  };
  const plansEcran = {}; const gabarits = {}; const lotsPlaces = []; const aRetirer = [];
  let planSol = null;
  decor.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material, ex = m.userData || {}, genre = ex.genre;
    if (o.name.startsWith("gab_")) { gabarits[o.name] = o; aRetirer.push(o); return; }
    if (o.name.startsWith("places_")) { lotsPlaces.push(o); aRetirer.push(o); return; }
    if (genre === "ecran") { const d = o.userData; const mat = matEcran(d.pix || [100, 100], d.lum ?? 1.6, d.defile || [0, 0], d.aEnv || 0); o.material = mat; (plansEcran[d.emplacement] ||= []).push({ o, mat, format: d.format }); return; }
    if (genre === "gazon") { planSol = o; return; }
    if (genre === "cuit") o.material = une("cuit:" + ex.lumiere, () => { const mat = new THREE.MeshBasicMaterial({ color: teinte, side: FACE, ...lumiereDe(m, ex.lumiere, o.name) });
      if (ex.lumiere === "LM_ouest") eclat(mat, TUNNEL, 0.45, 0.04, NORMALE_PLATE, "bola-plateau-tunnel-couloir-v2"); return mat; });
    else if (genre === "cuit_sommets") o.material = une("sommets:" + o.name, () => { const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: FACE, color: teinte.clone().multiplyScalar((o.userData.echelle || 1) * (N[o.name] ?? 1)) });
      if (o.name === "st_mobilier") { blanchirButs(o); eclat(mat, HALO, 0.42, 0.012, NORMALE_PLATE, "bola-plateau-halo-mobilier-v1"); } return mat; }); // (l'acier du gril sous le cube : rugosité 0,42, métal sombre)
    else if (genre === "emissif") o.material = une("emissif", () => new THREE.MeshBasicMaterial({ vertexColors: true, side: FACE, color: teinte.clone().multiplyScalar(ex.facteur || 1) }));
    else if (genre === "emissif_tex") o.material = une("emissif_tex", () => { m.map.anisotropy = 8; return new THREE.MeshBasicMaterial({ map: m.map, vertexColors: true, side: FACE, color: new THREE.Color().setScalar(ex.facteur || 1) }); });
    else if (genre === "alpha") o.material = une("alpha:" + m.name, () => ex.coupe
      ? new THREE.MeshBasicMaterial({ map: m.map, color: new THREE.Color(...ex.couleur).multiplyScalar(N.filets), alphaTest: ex.coupe, side: THREE.DoubleSide })
      : new THREE.MeshBasicMaterial({ map: m.map, color: new THREE.Color(...ex.couleur), transparent: true, opacity: ex.opacite ?? 1, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    else if (genre === "verre") { m.depthWrite = false; m.forceSinglePass = true; m.envMapIntensity = 1;
      // le verre ne garde que le reflet de la salle et l'ambiance : les deux projecteurs en temps réel, plus larges que les
      // grappes du jet 7, posaient sur la vitre des loges un éclat et un pan gris qui n'existaient pas
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directDiffuse = vec3(0.0); reflectedLight.directSpecular = vec3(0.0);"); };
      m.customProgramCacheKey = () => "bola-plateau-verre-v1"; }
    else if (genre === "brillant") { m.side = FACE; if (ex.env != null) m.envMapIntensity = ex.env;
      if (ex.lumiere && m.aoMap) { Object.assign(m, lumiereDe(m, ex.lumiere)); m.aoMap = null; m.color.multiply(teinte); diffusCuit(m); if (m.map) m.map.anisotropy = 8; }
      if (o.name === "st_sol") eclat(m, TUNNEL, m.roughness, 0.04, NORMALE_MATIERE, "bola-plateau-tunnel-sol-v2");
      if (o.name === "st_noir_brillant") { eclat(m, TUNNEL, m.roughness, 0.04, NORMALE_MATIERE, "bola-plateau-tunnel-laque-v2");
        // hors du plateau (tribunes nord, sud et est), la laque ne reçoit pas les deux projecteurs en temps réel : plus larges
        // et plus forts que les grappes du jet 7, ils s'y reflétaient (un pan gris sur la tribune d'en face)
        const av = m.onBeforeCompile, cle = m.customProgramCacheKey();
        m.onBeforeCompile = (s, r) => { av(s, r); s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          if (abs(vMondeT.z) > 16.5 || vMondeT.x > 19.0) { reflectedLight.directDiffuse = vec3(0.0); reflectedLight.directSpecular = vec3(0.0);
          #ifdef USE_CLEARCOAT
            clearcoatSpecularDirect = vec3(0.0);
          #endif
          }`); }; m.customProgramCacheKey = () => cle + "|bola-plateau-laque-tribunes-v1"; } } // (l'arche du tunnel : c'est elle qui portait les deux points chauds)
  });
  for (const o of aRetirer) o.removeFromParent();
  // (25/12) les panneaux du bord, un maillage par côté. Leur dos est dans la laque noire du décor (st_noir_brillant) : devant la caméra de la télé,
  // il cachait les jambes de celui qui joue la touche ; vu de derrière le tireur d'un corner, ses tibias. Celui du côté de la caméra devient presque
  // transparent autour d'un ballon bas (effacer, comme la barrière de Marcq, plateau-hippodrome.js) ; un corner retire les deux siens (ouvrirCoin), et la
  // caméra sur pied qui se dresse entre lui et le but
  const efface = { value: new THREE.Vector2(0, 0) }, laque = noeuds.st_noir_brillant, aPart = {};
  for (const [nom, boites] of [["st_noir_brillant", { ...BORDS, ...CAMERAS }], ["st_mobilier", CAMERAS], ["st_emissifs", CAMERAS]]) if (noeuds[nom]) for (const [n, o] of detacher(noeuds[nom], boites)) (aPart[n] ??= []).push(o);
  for (const o of aPart.bord_N ?? []) {
    const m = laque.material.clone(), avant = laque.material.onBeforeCompile, cle = laque.material.customProgramCacheKey(); m.transparent = true;
    m.onBeforeCompile = (s, r) => { avant(s, r); s.uniforms.uEfface = efface;
      s.fragmentShader = "uniform vec2 uEfface;\n" + s.fragmentShader.replace("#include <opaque_fragment>", "diffuseColor.a *= 1.0 - uEfface.y * (1.0 - smoothstep(2.6, 5.6, abs(vMondeT.x - uEfface.x)));\n#include <opaque_fragment>"); };
    m.customProgramCacheKey = () => cle + "|bola-plateau-bord-efface-v1"; o.material = m;
  }
  marque("matieres");

  // ---- les écrans : une matière par plan, un emplacement par nom, l'ancre est le nœud du GLB
  for (const [nom, plans] of Object.entries(plansEcran)) {
    const ancre = noeuds["emplacement_" + nom] || plans[0].o;
    const e = emplacement(nom, plans.map((p) => p.mat), plans[0].format || [1920, 1080], ancre);
    if (DEFAUTS[nom]) e.poser(DEFAUTS[nom]());
  }
  await pause();
  marque("ecrans");

  // ---- la pelouse (22/12, Bola : « un réalisme digne de Unreal Engine avec Fortnite ») : le plan et le shader de
  // rendu/pelouse.js, à la place de l'image de gazon du GLB et de ses couches de brins ; la lumière vient de quatre des
  // grappes du portique, chacune avec son ombre de chaque joueur (rendu/capsules.js) et la lueur des panneaux LED
  if (planSol) planSol.removeFromParent();
  const capsules = creerCapsules(renderer, { lampes: LAMPES, tan: 0.05, px: Q.carte ?? 1152, fixes: POTEAUX });
  const cotes = ["panneauxN", "panneauxS", "panneauxO", "panneauxE"].map((nom, i) => {
    // (la place d'un point du bord sur l'image du panneau : u = pente × s + décalage, lue sur le maillage du GLB)
    const { o, mat } = plansEcran[nom][0], P = o.geometry.attributes.position, uv = o.geometry.attributes.uv, v = new THREE.Vector3(), pts = [];
    for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld); pts.push([i < 2 ? v.x : v.z, uv.getX(k)]); }
    pts.sort((p, q) => p[0] - q[0]); const [d, f] = [pts[0], pts[pts.length - 1]], pente = (f[1] - d[1]) / (f[0] - d[0]);
    return { mat, pente, decal: d[1] - d[0] * pente };
  });
  const panneaux = { textures: cotes.map((c) => c.mat.uniforms.map.value), reperes: cotes.map(() => new THREE.Vector4()) };
  majTemps.push((t) => cotes.forEach(({ mat, pente, decal }, i) => { const u = mat.uniforms, im = u.map.value; panneaux.textures[i] = im;
    panneaux.reperes[i].set(pente, (decal + u.uDefile.value.x * t) % 1, (im.image?.width || 1024) * Math.abs(pente), 0.8 * u.uLum.value * u.uOn.value); }));
  const eclats = eclatsPour(LAMPES, [0.985, 1.0, 1.02]); // (des projecteurs de stade : un blanc neutre)
  const pelouse = creerPelouse({ lampes: LAMPES, eclats, ciel: [0.15, 0.165, 0.2], ombres: capsules.uniforme, panneaux, logo: logoSymbole, teinte: "stade", usure: 0.12, couches: Q.couches });
  scene.add(pelouse.groupe);
  // les joueurs et le ballon prennent la lumière des mêmes lampes (rendu/lumiere.js) ; la pelouse leur renvoie un peu de vert
  scene.userData.lumiere = { lampes: LAMPES, eclats, ciel: [0.2, 0.215, 0.245], rebond: [0.07, 0.15, 0.05] };
  emplacements.sol = { nom: "sol", ancre: noeuds.emplacement_sol || scene, texture: null, poser(src) { pelouse.poserLogo(src); return this; } };
  // l'ombre des objets posés sur le terrain (les cartes du viewer) : un plan transparent qui ne reçoit que l'ombre
  if (Q.ombres) { const g = new THREE.PlaneGeometry(DIM.TL, DIM.Tl); g.rotateX(-Math.PI / 2); const o = new THREE.Mesh(g, new THREE.ShadowMaterial({ opacity: N.ombre, depthWrite: false }));
    o.position.y = 0.036; o.receiveShadow = true; o.name = "ombre_terrain"; scene.add(o); }
  marque("gazon");

  // ---- les places : sièges, foule, flashs. Le GLB porte les 6 820 places (dans l'ordre du jet 7) et la lumière cuite
  // à chacune ; le tirage du jet 7 (même générateur, graine 42) se rejoue dessus : mêmes personnes aux mêmes places.
  let flashsObj = null;
  {
    const r = alea(42); const personnes = [], flashs = [], sieges = []; const v = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), col = new THREE.Color(), un = new THREE.Vector3(1, 1, 1);
    const ordre = ["places_N", "places_S", "places_E"].map((n) => lotsPlaces.find((o) => o.name === n)).filter(Boolean);
    for (const lot of ordre) {
      const mw = lot.matrixWorld, n = lot.count, im = lot.instanceMatrix.array; const ic = lot.instanceColor ? lot.instanceColor.array : null, pasC = lot.instanceColor ? lot.instanceColor.itemSize : 3; // (RVBA dans le GLB : 4)
      const norm = lot.instanceColor && lot.instanceColor.normalized ? 1 / (ic instanceof Uint16Array ? 65535 : 255) : 1;
      const ech = (lot.userData.echelle || 1) * N.places; lot.getWorldQuaternion(q); const qt = q.clone();
      for (let i = 0; i < n; i++) {
        const x = im[i * 16 + 12], y = im[i * 16 + 13], z = im[i * 16 + 14] + 0.08; // la place du siège ; le siège lui-même recule de 8 cm
        const lum = ic ? [ic[i * pasC] * norm * ech, ic[i * pasC + 1] * norm * ech, ic[i * pasC + 2] * norm * ech] : [ech, ech, ech];
        sieges.push({ mw, qt, x, y, z: z - 0.08, lum });
        if (r() > Q.foule * 0.8) continue;
        personnes.push({ mw, qt, x: x + (r() - 0.5) * 0.06, y: y - 0.08, z: z + (r() - 0.5) * 0.05, s: 0.92 + r() * 0.16, lum });
        if (r() < 0.05) flashs.push({ mw, x, y: y + 1.0, z: z + 0.1 });
      }
    }
    // les flashs de téléphones dans la foule : des points qui s'allument un court instant, chacun à son heure
    { const n = Math.min(Q.flashs, flashs.length), pos = new Float32Array(n * 3), ph = new Float32Array(n);
      for (let i = 0; i < n; i++) { const p = flashs[(i * 7919) % flashs.length]; v.set(p.x, p.y, p.z).applyMatrix4(p.mw); pos.set([v.x, v.y, v.z], i * 3); ph[i] = r(); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
      const mat = new THREE.ShaderMaterial({ uniforms: { uTemps: temps, uTaille: { value: hauteur / 900 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `attribute float aPhase; uniform float uTemps; uniform float uTaille; varying float vA;
          void main() { float c = fract(uTemps * (0.05 + aPhase * 0.08) + aPhase * 17.0); vA = smoothstep(0.0, 0.01, c) * (1.0 - smoothstep(0.02, 0.08, c));
            vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = vA > 0.001 ? uTaille * 260.0 / -mv.z : 0.0; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying float vA; void main() { vec2 d = gl_PointCoord - 0.5; float a = exp(-dot(d, d) * 26.0) * vA; gl_FragColor = vec4(vec3(1.0, 0.97, 0.92) * a * 6.0, 1.0); }` });
      flashsObj = new THREE.Points(geo, mat); flashsObj.frustumCulled = false; flashsObj.name = "flashs"; if (n) scene.add(flashsObj); }
    // sièges et spectateurs ne sont plus éclairés au pixel : la lumière cuite de leur place les teinte, et un modelé
    // simple (le dessus et la face tournée vers le terrain plus clairs) leur garde du volume
    // (14/12, Sabri : « ça fait des bonhommes », mieux montrer le public même dans la pénombre) chaque spectateur a son
    // haut (noir, blanc, gris, quelques couleurs sourdes), sa peau et ses cheveux, peints par hauteur sur le gabarit
    // (yTete : où commence la tête ; le visage est du côté du terrain) ; un liseré de lumière sur le dessus de la tête et
    // des épaules le détache du noir, et une part de lumière qui ne s'éteint jamais le garde lisible au fond des tribunes.
    const modele = (m, cle, sursaut, yTete = null) => { m.onBeforeCompile = (s) => { s.uniforms.uTemps = temps;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vModele;" + (sursaut ? "\nattribute float aPhase; uniform float uTemps; varying float vQui; varying vec3 vCorps;" : ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvModele = 0.62 + 0.4 * normal.y + 0.3 * max(0.0, normal.z);"
          + (sursaut ? "\nvQui = aPhase; vCorps = vec3(position.y, normal.z, normal.y);\ntransformed.y += max(0.0, sin(uTemps * (1.1 + fract(aPhase * 7.0)) + aPhase * 6.28)) * 0.035 * smoothstep(0.3, 0.9, position.y);" : ""));
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vModele;" + (yTete != null ? `
        varying float vQui; varying vec3 vCorps;
        float hq(float n) { return fract(sin(n * 91.345) * 47453.5453); }` : ""))
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vModele;" + (yTete != null ? `
        { float a = hq(vQui + 0.13), b = hq(vQui + 0.71), c = hq(vQui + 0.37);
          vec3 haut = a < 0.34 ? vec3(0.07) : a < 0.62 ? vec3(0.92, 0.91, 0.88) : a < 0.8 ? vec3(0.36, 0.37, 0.4) : a < 0.9 ? vec3(0.5, 0.16, 0.13) : vec3(0.16, 0.24, 0.42);
          vec3 peau = mix(vec3(0.33, 0.21, 0.15), vec3(0.95, 0.74, 0.6), b);
          vec3 cheveux = c < 0.7 ? vec3(0.05, 0.04, 0.04) : c < 0.88 ? vec3(0.3, 0.2, 0.12) : vec3(0.62, 0.6, 0.57);
          float tete = smoothstep(${yTete.toFixed(3)} - 0.015, ${yTete.toFixed(3)} + 0.015, vCorps.x);
          float visage = smoothstep(-0.05, 0.25, vCorps.y) * (1.0 - smoothstep(0.55, 0.8, vCorps.z));
          vec3 teinte = mix(haut, mix(cheveux, peau, visage), tete);
          float lisere = smoothstep(0.35, 0.95, vCorps.z) * (0.35 + 0.65 * tete);
          diffuseColor.rgb = diffuseColor.rgb * (teinte * 2.1 + 0.1) + (teinte * 0.05 + 0.012) + vec3(0.07, 0.068, 0.062) * lisere; }` : "")); };
      m.customProgramCacheKey = () => cle; return m; };
    // (22/12) un maillage par tribune : celles que la caméra ne voit pas ne coûtent plus rien ; et sur téléphone, un siège n'est
    // plus que ses faces tournées vers le terrain ou vers le haut (le tiers des triangles)
    if (Q.sieges && gabarits.gab_siege && sieges.length) {
      const g = gabarits.gab_siege, c0 = g.material.color, geo = Q.fouleFine ? g.geometry : facesUtiles(g.geometry), mat = modele(new THREE.MeshBasicMaterial({ color: 0xffffff }), "bola-plateau-siege-v1", false);
      const groupe = new THREE.Group(); groupe.name = "sieges"; scene.add(groupe);
      for (const mw of new Set(sieges.map((p) => p.mw))) {
        const l = sieges.filter((p) => p.mw === mw), im = new THREE.InstancedMesh(geo, mat, l.length);
        l.forEach((p, i) => { v.set(p.x, p.y, p.z).applyMatrix4(p.mw); M.compose(v, p.qt, un); im.setMatrixAt(i, M); im.setColorAt(i, col.setRGB(c0.r * p.lum[0] * teinte.r, c0.g * p.lum[1] * teinte.g, c0.b * p.lum[2] * teinte.b)); });
        im.name = "sieges_tribune"; im.computeBoundingSphere(); groupe.add(im);
      }
    }
    const gab = (Q.fouleFine ? gabarits.gab_spectateur_fin : gabarits.gab_spectateur) || gabarits.gab_spectateur;
    if (gab && personnes.length) {
      const c0 = gab.material.color, geo = gab.geometry.clone(), n = personnes.length, phases = new Float32Array(n), qy = new THREE.Quaternion(), axe = new THREE.Vector3(0, 1, 0), e = new THREE.Vector3();
      geo.computeBoundingBox(); const bb = geo.boundingBox, yTete = bb.min.y + (bb.max.y - bb.min.y) * 0.8;
      const im = new THREE.InstancedMesh(geo, modele(new THREE.MeshBasicMaterial({ color: 0xffffff }), "bola-plateau-foule-v2", true, yTete), n);
      personnes.forEach((p, i) => { v.set(p.x, p.y, p.z).applyMatrix4(p.mw); q.copy(p.qt).multiply(qy.setFromAxisAngle(axe, (r() - 0.5) * 0.5));
        M.compose(v, q, e.set(p.s * (0.9 + r() * 0.2), p.s, p.s)); im.setMatrixAt(i, M); phases[i] = r(); const t = r() < 0.25 ? 1.8 + r() * 1.5 : 0.5 + r() * 0.7;
        im.setColorAt(i, col.setRGB(c0.r * p.lum[0] * t, c0.g * p.lum[1] * t, c0.b * p.lum[2] * t)); });
      geo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1)); im.name = "foule"; im.frustumCulled = false; scene.add(im);
    }
  }
  await pause();
  marque("places");

  // ---- les faisceaux : les dix grappes fixes et les huit lyres qui balaient la salle (sans vraie lumière)
  const cones = []; // chaque faisceau s'éteint quand la caméra entre dedans (sinon un voile blanc)
  const matCone = (couleur) => new THREE.ShaderMaterial({ vertexShader: V_CONE, fragmentShader: F_CONE, uniforms: { uCouleur: { value: couleur } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  function lotCones(n, r0, r1, seg, couleur, nom) {
    const geo = new THREE.CylinderGeometry(r0, r1, 1, seg, 1, true); const longs = new Float32Array(n), forces = new Float32Array(n);
    geo.setAttribute("aLong", new THREE.InstancedBufferAttribute(longs, 1)); const aF = new THREE.InstancedBufferAttribute(forces, 1); aF.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("aForce", aF);
    const im = new THREE.InstancedMesh(geo, matCone(couleur), n); im.frustumCulled = false; im.name = nom; return { im, longs, forces, aF };
  }
  const T = new THREE.Matrix4(), S = new THREE.Matrix4(), RX = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  {
    const grappes = Object.keys(noeuds).filter((n) => /^grappe_\d+$/.test(n)).sort((a, b) => +a.slice(7) - +b.slice(7)).map((n) => noeuds[n]);
    if (grappes.length) { const lot = lotCones(grappes.length, 0.55, 3.0, 28, new THREE.Color(1, 0.86, 0.7), "faisceaux"); scene.add(lot.im);
      grappes.forEach((g, i) => { const [r0, r1, L, f] = g.userData.faisceau || [0.55, 3, 18, 0.06];
        const sans = new THREE.Matrix4().copy(g.matrixWorld).multiply(T.makeTranslation(0, 0, L / 2)).multiply(RX); // le repère du cône, sans l'étirement
        lot.im.setMatrixAt(i, new THREE.Matrix4().copy(sans).multiply(S.makeScale(1, L, 1))); lot.longs[i] = L; lot.forces[i] = f;
        cones.push({ lot, i, inv: sans.clone().invert(), h: L, r0, r1, f }); }); }
  }
  let lyresObj = null;
  {
    const tetes = Object.keys(noeuds).filter((n) => /^lyre_\d+$/.test(n)).sort((a, b) => +a.slice(5) - +b.slice(5)).map((n) => noeuds[n]);
    if (tetes.length) {
      const n = tetes.length, lyres = new THREE.Group(); lyres.name = "lyres"; scene.add(lyres); lyresObj = lyres;
      const [r0, r1, L, f] = tetes[0].userData.faisceau || [0.12, 1.5, 24, 0.026];
      const lot = lotCones(n, r0, r1, 20, new THREE.Color(1, 0.9, 0.78), "lyres_faisceaux"); lyres.add(lot.im); lot.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const corps = gabarits.gab_lyre ? new THREE.InstancedMesh(gabarits.gab_lyre.geometry, gabarits.gab_lyre.material, n) : null;
      const oeil = gabarits.gab_oeil ? new THREE.InstancedMesh(gabarits.gab_oeil.geometry, une("emissif", () => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(6) })), n) : null;
      for (const o of [corps, oeil]) if (o) { o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lyres.add(o); }
      if (corps) corps.name = "lyres_corps"; if (oeil) oeil.name = "lyres_yeux";
      const etat = tetes.map((t, i) => { const p = new THREE.Vector3().setFromMatrixPosition(t.matrixWorld); lot.longs[i] = L; lot.forces[i] = f;
        const c = { lot, i, inv: new THREE.Matrix4(), h: L, r0, r1, f }; cones.push(c); return { p, ph: t.userData.phase ?? i * 0.7, sz: t.userData.sz ?? (p.z > 0 ? 1 : -1), c }; });
      const eu = new THREE.Euler(), qq = new THREE.Quaternion(), un = new THREE.Vector3(1, 1, 1), Mt = new THREE.Matrix4(), Mc = new THREE.Matrix4();
      majTemps.push((t) => { if (!lyres.visible) return;
        etat.forEach((h, i) => { eu.set(h.sz * (0.55 + 0.35 * Math.sin(t * 0.23 + h.ph)), 0, 0.5 * Math.sin(t * 0.17 + h.ph * 1.7)); Mt.compose(h.p, qq.setFromEuler(eu), un);
          if (corps) corps.setMatrixAt(i, Mt); if (oeil) oeil.setMatrixAt(i, Mt);
          Mc.copy(Mt).multiply(T.makeTranslation(0, -L / 2, 0)); h.c.inv.copy(Mc).invert(); lot.im.setMatrixAt(i, Mc.multiply(S.makeScale(1, L, 1))); });
        lot.im.instanceMatrix.needsUpdate = true; if (corps) corps.instanceMatrix.needsUpdate = true; if (oeil) oeil.instanceMatrix.needsUpdate = true; });
    }
  }
  marque("faisceaux");

  // ---- les trois lumières en temps réel (le décor est cuit : elles servent aux objets posés et à l'éclat des matières brillantes)
  scene.add(new THREE.HemisphereLight(0xffe2c4, 0x1a1612, 1.5));
  for (const sz of [-1, 1]) { const P = PROJECTEURS; const s = new THREE.SpotLight(0xfff1df, P.intensite, P.portee, P.angle, P.penombre, 2); s.position.set(0, DIM.portique - 0.6, sz * 14); s.target.position.set(0, 0, sz * 2.8); scene.add(s, s.target);
    if (Q.ombres) { s.castShadow = true; s.shadow.mapSize.set(Q.tailleOmbre, Q.tailleOmbre); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.03; s.shadow.radius = 6; s.shadow.blurSamples = 12; s.shadow.camera.near = 4; s.shadow.camera.far = 40; s.shadow.focus = 0.66; } } // (focus : la carte d'ombre garde le cône des grappes du jet 7, 0,62 rad)

  // ---- les points utiles : les nœuds point_* du GLB (les valeurs du jet 7 en repli)
  const C = DIM.cube;
  const points = { rond: new THREE.Vector3(0, 0, 0), butOuest: new THREE.Vector3(-DIM.L / 2, 1, 0), butEst: new THREE.Vector3(DIM.L / 2, 1, 0), tunnel: new THREE.Vector3(DIM.murX + 1.5, 1.6, 0), mur: new THREE.Vector3(DIM.murX + 0.5, 10.6, 0),
    sousCube: new THREE.Vector3(0, C.y - C.h / 2 - 1, 0), cube: new THREE.Vector3(0, C.y, 0), tribuneN: new THREE.Vector3(0, 4, -18), tribuneS: new THREE.Vector3(0, 4, 18), studio: new THREE.Vector3(-20.7, 1.6, -10.2), commentateur: new THREE.Vector3(-7.0, 1.4, 13.4) };
  for (const [n, o] of Object.entries(noeuds)) if (n.startsWith("point_")) points[n.slice(6)] = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);

  // ---- l'image finale (rendu/image.js) : l'anticrénelage, le halo, la courbe de ton et l'étalonnage, en un passage
  const image = creerImage(renderer, { largeur, hauteur, msaa: Q.msaa, lissage: Q.fxaa });
  if (Q.niveaux) image.regler({ chaud: [1.0, 1.0, 0.99], froid: [0.955, 0.99, 1.06] });

  // ---- la chauffe, par petites tâches : textures une à une, puis chaque matière dessinée seule dans une petite cible
  // (son programme se lie et ses tampons montent dans sa propre tâche), les reflets, et les passes une à une
  for (const f of majTemps) f(0);
  { const vues = new Set(); const tex = [];
    scene.traverse((o) => { for (const m of [].concat(o.material || [])) { for (const k of ["map", "lightMap", "normalMap", "alphaMap"]) if (m[k] && m[k].isTexture) tex.push(m[k]); if (m.uniforms && m.uniforms.map && m.uniforms.map.value) tex.push(m.uniforms.map.value); } });
    for (const t of tex) { if (vues.has(t) || !t.image) continue; vues.add(t); renderer.initTexture(t); await pause(); } }
  marque("textures");
  camera.position.set(44, 12, 0); camera.lookAt(-27, 7, 0); camera.fov = 110; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const petite = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType });
  const lots = new Map(); scene.traverse((o) => { if ((o.isMesh || o.isPoints) && o.visible) { const m = [].concat(o.material)[0]; if (!lots.has(m)) lots.set(m, []); lots.get(m).push(o); } });
  const ombresVoulues = renderer.shadowMap.needsUpdate;
  async function chaufferScene(filtre) {
    for (const objets of lots.values()) for (const o of objets) o.visible = false;
    for (const [m, objets] of lots) { if (filtre && !filtre(m)) continue; for (const o of objets) o.visible = true;
      // (25/12) la cible d'abord : le programme en dépend, et sans elle, un de trop se liait pour chaque matière
      renderer.setRenderTarget(petite); try { await renderer.compileAsync(scene, camera); } catch { /* le rendu qui suit compilera */ }
      renderer.setRenderTarget(petite); renderer.render(scene, camera); renderer.setRenderTarget(null);
      for (const o of objets) o.visible = false; await pause(); }
    for (const objets of lots.values()) for (const o of objets) o.visible = true;
  }
  await chaufferScene(null);
  marque("shaders");
  // les reflets : la salle elle-même, captée depuis le dessus du rond central, sert d'environnement
  const pm = new THREE.PMREMGenerator(renderer);
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); const cubeCam = new THREE.CubeCamera(0.5, 120, cubeRT); cubeCam.position.set(0, 4, 0); scene.add(cubeCam);
  cubeCam.update(renderer, scene); envCube.value = cubeRT.texture;
  marque("reflets");
  await pause();
  pm.compileCubemapShader(); await pause();
  const envTex = pm.fromCubemap(cubeRT.texture).texture; scene.environment = envTex; scene.environmentIntensity = 0.55;
  marque("environnement");
  await pause();
  // les matières brillantes changent de programme avec l'environnement : on les relie, une par tâche
  await chaufferScene((m) => m.isMeshStandardMaterial);
  marque("brillants");
  camera.fov = 35; camera.updateProjectionMatrix();
  image.chauffer(); petite.dispose();
  marque("passes");
  renderer.shadowMap.needsUpdate = ombresVoulues || Q.ombres;
  await pause();

  // ---- les plans de caméra tout faits : des courbes (Catmull-Rom) de positions et de visées, et une focale
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const plans = {
    large: { duree: 6, pos: [V3(29, 11.5, 7), V3(28, 11, 5), V3(27, 10.6, 3)], vise: [V3(-8, 1.8, 0), V3(-8, 2.2, 0), V3(-8, 2.6, 0)], fov: [62, 60] },
    contrePlongee: { duree: 6, pos: [V3(3, 1.4, 9.4), V3(1, 1.5, 9.0), V3(-1, 1.6, 8.6)], vise: [V3(0, 9.6, 0), V3(0, 10, 0), V3(0, 10.4, 0)], fov: [52, 50] },
    orbiteCube: { duree: 8, orbite: { centre: V3(0, 9.6, 0), rayon: 17, haut: 7.4, de: 0.35, a: 1.25 }, fov: [50, 50] },
    bordTerrain: { duree: 6, pos: [V3(12, 0.5, 8.6), V3(5, 0.5, 8.6), V3(-3, 0.55, 8.6)], vise: [V3(2, 3.4, -4), V3(-5, 3.6, -4), V3(-12, 3.8, -4)], fov: [56, 56] },
    drone: { duree: 7, pos: [V3(13, 16.5, 13), V3(6, 8, 8), V3(1.6, 2.3, 4.6)], vise: [V3(0, 2, 0), V3(0, 1.2, 0), V3(0, 1.0, 0)], fov: [58, 44] },
    studio: { duree: 6, pos: [V3(-16.4, 2.5, -8.4), V3(-16.4, 2.35, -10.2), V3(-16.4, 2.2, -12.0)], vise: [V3(-24, 2.3, -10.6), V3(-24, 2.3, -10.2), V3(-24, 2.3, -9.8)], fov: [60, 58] },
    commentateur: { duree: 6, pos: [V3(-3.4, 1.7, 10.45), V3(-4.2, 1.65, 10.45), V3(-5.0, 1.6, 10.45)], vise: [V3(-6.8, 1.2, 13.4), V3(-6.8, 1.2, 13.4), V3(-6.8, 1.2, 13.4)], fov: [52, 50] },
    tunnel: { duree: 6, pos: [V3(-18.2, 1.5, 6.5), V3(-19.6, 1.55, 5.2), V3(-21, 1.6, 3.9)], vise: [V3(DIM.murX, 3.6, 0), V3(DIM.murX, 3.2, 0), V3(DIM.murX, 2.8, 0)], fov: [56, 54] },
    rondCentral: { duree: 6, pos: [V3(0.6, 1.0, 4.4), V3(0, 1.05, 4.0), V3(-0.6, 1.1, 3.6)], vise: [V3(0, 2.4, 0), V3(0, 2.6, 0), V3(0, 2.8, 0)], fov: [50, 48] },
  };
  const courbes = {};
  for (const [k, p] of Object.entries(plans)) if (p.pos) courbes[k] = [new THREE.CatmullRomCurve3(p.pos), new THREE.CatmullRomCurve3(p.vise)];
  const lisse = (u) => u * u * (3 - 2 * u);
  function cadrer(nom, u) {
    const p = plans[nom]; const s = lisse(cl(u)); const f = p.fov[0] + (p.fov[1] - p.fov[0]) * s;
    if (p.orbite) { const o = p.orbite, a = o.de + (o.a - o.de) * s; camera.position.set(o.centre.x + Math.sin(a) * o.rayon, o.haut, o.centre.z + Math.cos(a) * o.rayon); camera.lookAt(o.centre); }
    else { const [cp, cv] = courbes[nom]; camera.position.copy(cp.getPoint(s)); camera.lookAt(cv.getPoint(s)); }
    camera.fov = largeur > hauteur ? f * 0.62 : f; camera.updateProjectionMatrix(); // en 16:9, on garde la largeur utile
  }

  const pc = new THREE.Vector3(), pc2 = new THREE.Vector3();
  // (14/12, la réalité augmentée : rendu/ar.js) vue : une autre caméra, rendue sans la post-production (la scène seule,
  // sur la vidéo de la caméra ou dans une session WebXR) ; les cônes des projecteurs lisent alors sa place
  function rendre(t, vue = null) {
    temps.value = t; for (const f of majTemps) f(t);
    const oeil = vue ? pc2.setFromMatrixPosition(vue.matrixWorld) : camera.position;
    for (const c of cones) { pc.copy(oeil).applyMatrix4(c.inv); const u = THREE.MathUtils.clamp((c.h / 2 - pc.y) / c.h, 0, 1), rr = c.r0 + (c.r1 - c.r0) * u;
      const dedans = Math.abs(pc.y) < c.h / 2 + 1 ? THREE.MathUtils.smoothstep(Math.hypot(pc.x, pc.z), rr * 0.9, rr * 2.2) : 1; const f = c.f * dedans;
      if (c.lot.forces[c.i] !== f) { c.lot.forces[c.i] = f; c.lot.aF.needsUpdate = true; } }
    capsules.dessiner(); pelouse.regarder(vue ?? camera);
    if (vue) { renderer.setRenderTarget(null); renderer.render(scene, vue); return; }
    image.rendre(scene, camera, t);
  }
  // (25/12) un corner, filmé de derrière le tireur (rendu/camera.js, CORNER_TELE) : des deux côtés qui touchent ce corner, le grillage et ses poteaux se
  // dresseraient entre la caméra et le jeu ; à l'ouest, un pilier de marbre, derrière les boutons. sx, sz : ce corner, vu du plateau (les signes de x et de
  // z) ; 0 : tout revient. Les panneaux de ces deux côtés s'en vont avec eux, dos et écran (l'écran se verrait à l'envers, par derrière)
  const ouverts = []; let coin = "";
  const majLeds = () => { for (const c of "NSEO") { const o = plansEcran["panneaux" + c]?.[0].o; if (o) o.visible = !coin.includes(c) && !(c === "N" && efface.value.y > 0.01); } };
  function ouvrirCoin(sx, sz) {
    for (const o of ouverts.splice(0)) o.visible = true;
    const X = sx > 0 ? "E" : "O", Z = sz > 0 ? "S" : "N"; coin = sx ? X + Z : ""; majLeds();
    if (!sx) return;
    const retire = (o) => { if (o?.visible) { o.visible = false; ouverts.push(o); } };
    for (const n of ["grillage_" + X, "poteaux_" + X, "grillage_" + Z, "poteaux_" + Z, X === "O" && "st_marbre"]) if (n) retire(noeuds[n]);
    for (const n of ["bord_" + X, "bord_" + Z, Z === "S" && "camera_" + X]) for (const o of aPart[n] ?? []) retire(o);
  }
  /** Les panneaux du côté de la caméra s'effacent autour de x (la longueur du terrain), de force (0 à 1). */
  function effacer(x, force) { efface.value.set(x, force); majLeds(); }
  marque("pret");
  return { scene, camera, renderer, image, emplacements, pelouse, capsules, envCube, points, plans, cadrer, rendre, majTemps, temps, DIM, ouvrirCoin, effacer,
    lyres: lyresObj, flashs: flashsObj, infos,
    majOmbres() { renderer.shadowMap.needsUpdate = true; },
    majReflets() { cubeCam.update(renderer, scene); }, logos: { bola: logoBola, sfl: sigleSfl, symbole: logoSymbole } };
}
/** (25/12) Ce qui se retire de la vue, en boîtes du plateau [x de, à ; y jusqu'à ; z de, à] : le dos des panneaux du bord, côté par côté, et les deux
 *  caméras sur pied derrière les lignes de but, entre un corner du fond et le but. */
const BORDS = (() => { const X = DIM.TL / 2, Z = DIM.Tl / 2, h = DIM.panneau + 0.1, a = 0.05, b = 0.7;
  return { bord_N: [-X - b, X + b, h, -Z - b, a - Z], bord_S: [-X - b, X + b, h, Z - a, Z + b], bord_E: [X - a, X + b, h, -Z - b, Z + b], bord_O: [-X - b, a - X, h, -Z - b, Z + b] }; })();
const CAMERAS = { camera_E: [16.8, 18.3, 2.2, 2.9, 4.2], camera_O: [-18, -16.4, 2.2, 5.9, 7.2] };
/** (25/12) Les triangles de o dont les trois points tiennent dans une de ces boîtes, sortis de lui : [nom, maillage], pour chacune. Mêmes sommets, même matière. */
function detacher(o, boites) {
  o.updateWorldMatrix(true, false);
  const g = o.geometry, P = g.attributes.position, ix = g.index, v = new THREE.Vector3(), masque = new Uint8Array(P.count), noms = Object.keys(boites), lots = noms.map(() => []), reste = [];
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
    for (let k = 0; k < noms.length; k++) { const [x0, x1, y1, z0, z1] = boites[noms[k]]; if (v.x > x0 && v.x < x1 && v.y < y1 && v.z > z0 && v.z < z1) masque[i] |= 1 << k; }
  }
  for (let t = 0, n = ix ? ix.count : P.count; t < n; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (ix ? ix.getX(t + k) : t + k)), m = masque[a] & masque[b] & masque[c];
    (m ? lots[31 - Math.clz32(m & -m)] : reste).push(a, b, c);
  }
  if (lots.every((l) => !l.length)) return [];
  g.setIndex(reste);
  return noms.flatMap((nom, k) => {
    if (!lots[k].length) return [];
    const q = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) q.setAttribute(n, a); q.setIndex(lots[k]);
    const d = new THREE.Mesh(q, o.material); d.name = nom; d.castShadow = o.castShadow; d.receiveShadow = o.receiveShadow; o.add(d); return [[nom, d]];
  });
}
/** Un gabarit sans ses faces de dos, de dessous et de côté (repère du gabarit : +z vers le terrain, +y vers le haut). */
function facesUtiles(g) {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, garde = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), vi = (k) => (ix ? ix.getX(k) : k);
  for (let t = 0; t < n; t += 3) {
    const [i, j, k] = [vi(t), vi(t + 1), vi(t + 2)]; a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j).sub(a); c.fromBufferAttribute(p, k).sub(a); b.cross(c).normalize();
    if (b.y > 0.4 || b.z > 0.4) garde.push(i, j, k);
  }
  const o = g.clone(); o.setIndex(garde); return o;
}

