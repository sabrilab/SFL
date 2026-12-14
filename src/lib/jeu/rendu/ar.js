// La réalité augmentée de Bola 27 (Sabri, 14/12/2026, à la voix : « j'ouvre la caméra et […] je le mets sur une table,
// et […] c'est les mêmes touches et cetera, hein, mais sauf qu'en fait, le truc, il est vraiment en 3D dans mon
// environnement »).
//
// Le même match, les mêmes commandes, la même scène : seul le point de vue change. Le plateau devient une maquette posée
// sur la table, à l'échelle ECHELLE (1 m du jeu = 1,4 cm : le terrain de 32 m fait 45 cm), et la caméra du jeu est
// remplacée par celle du téléphone. On ne touche pas à la scène : c'est la caméra qu'on ramène dans le repère du plateau.
// La pose du téléphone (en mètres réels) passe par l'inverse de la pose de la maquette (sa place sur la table, son
// orientation, son échelle) : la caméra se retrouve à 70 m au-dessus des tribunes, sans échelle dans sa matrice (une
// caméra mise à l'échelle par un groupe parent ne voyait plus que la foule : essayé le 14/12) ; seules ses distances de
// coupe (near, far) sont divisées par l'échelle. Les ombres, les éclairages précalculés restent en mètres du jeu.
//
// Deux façons, selon ce que le navigateur sait faire :
//   - « webxr » (Chrome sur Android, casques) : une vraie session WebXR immersive-ar. Le téléphone suit sa place dans
//     la pièce ; un test de collision (hit-test) trouve la table ; la maquette suit le sol visé jusqu'à « Poser », puis
//     reste accrochée à la table : on peut tourner autour, s'approcher. Les commandes de la page restent par-dessus
//     (dom-overlay).
//   - « camera » (Safari sur iPhone : Apple n'y a pas mis WebXR, ni sur iOS 26) : la caméra arrière en fond (getUserMedia)
//     et le gyroscope (DeviceOrientation) pour l'orientation du téléphone. La maquette est posée devant, sur une table
//     imaginée 45 cm sous le téléphone, là où il vise ; tourner le téléphone la laisse en place. Mais Safari ne donne pas
//     la position du téléphone dans la pièce : si on marche autour de la table, la maquette suit le téléphone. « Replacer »
//     la repose là où l'on vise ; − et + la rapprochent ou l'éloignent.
//   - « slam » (14/12, Safari sur iPhone, son choix après l'essai du gyroscope : « un truc qui permet à partir de
//     simplement le flux caméra […] de scanner l'environnement ») : le moteur de suivi de 8th Wall (Niantic Spatial),
//     gratuit, sans compte, chargé à la demande depuis jsDelivr (paquet npm @8thwall/engine-binary 1.0.0 : xr.js 1 Mo,
//     puis son module SLAM 5,5 Mo ; licence « binaire seul » qui permet de le servir tel quel, la mention de copyright
//     est dans le fichier). Il ouvre lui-même la caméra (dessinée sur une toile derrière celle du jeu, qui devient
//     transparente), suit la pièce à partir de l'image et des capteurs, à l'échelle réelle (scale 'absolute' : il faut
//     bouger un peu le téléphone au début). La table visée vient de son hitTest au centre de l'écran (points de la
//     table d'abord, sinon le sol estimé) ; « Poser » l'accroche, la maquette reste à sa place quand on tourne autour.
//     S'il ne se charge pas ou refuse l'appareil, on retombe sur le gyroscope.
//   - « natif » (14/12, l'app iPhone Bola27AR de sabrilab/bola-app, après son essai : « il faut vraiment que ce soit bien
//     traqué sur la surface qu'on veut, soit sur le sol, soit sur une table ») : la page tourne dans l'app, par-dessus la
//     caméra d'ARKit, sur un fond transparent. À chaque image, l'app appelle window.__bolaAR(camera, projection, visee,
//     ancre) : la pose du téléphone et sa projection (matrices 4 × 4 d'ARKit, en colonnes, mètres réels), le point du sol
//     ou de la table visé au centre de l'écran (null s'il n'y en a pas), et l'ancre ARKit de la maquette une fois posée
//     (ARKit la recale quand il comprend mieux la pièce). La page parle à l'app par webkit.messageHandlers.bolaAR :
//     entrer, poser (avec la matrice de l'ancre), replacer, sortir. Le reste est le chemin WebXR : la mire, « Poser ».
//
// Ce qui est caché sur la table : le toit et la charpente de la salle, ses murs et ses verrières (vus de dehors, ils
// couvriraient le terrain), et les projecteurs suspendus au toit. Le fond noir et la brume s'effacent : derrière les
// tribunes, c'est la pièce.
//
// Aucun tremblement : l'orientation du gyroscope est lissée (un amortissement exponentiel, 60 ms), la maquette visée par
// le hit-test glisse vers le point trouvé (120 ms) puis ne bouge plus une fois posée.

import * as THREE from 'three';

export const ECHELLE = 0.014;
/** ce qui ne va pas sur une table : le volume de la salle vu de dehors (noms des nœuds de plateau-*.glb) */
// Sur la table, le terrain seul, comme une maquette : son gazon, ses panneaux, son grillage, ses buts, les joueurs. La
// salle (murs, toit, verrières, tribunes et leur foule, le cube du score, les projecteurs) l'enfermerait dans une boîte
// noire de 60 cm ; le score reste en haut de l'écran.
const CACHES = ['st_salle', 'st_charpente', 'st_verre', 'st_acier', 'st_emissifs', 'st_emissifs_tex', 'st_noir_brillant', 'st_ouest', 'st_marbre', 'st_mobilier', 'st_sol',
  'foule', 'sieges', 'faisceaux', 'plan_studio', 'plan_pupitre', 'plan_commentateur', 'plan_bandeau'];
const PREFIXES_CACHES = ['grappe_', 'lyre_', 'lyres_', 'st_gradins', 'plan_ruban', 'emplacement_ruban', 'plan_mur', 'emplacement_mur', 'plan_banniere', 'emplacement_banniere', 'plan_ecran', 'emplacement_ecran'];
/** la table imaginée sous le téléphone (mode caméra), en mètres réels */
const TABLE = 0.45;
/** la largeur de la maquette (terrain, panneaux, grillage), en mètres du jeu */
const LARGEUR = 36;
/** l'ouverture horizontale de la caméra arrière, sur le grand côté de l'image (iPhone, objectif grand-angle 26 mm) */
const OUVERTURE_CAMERA = 70;
/** le côté de la télé dans le plateau (sa tribune, le nord : z < 0) : c'est de là qu'on regarde la maquette posée */
const COTE_TELE = new THREE.Vector3(0, 0, -1);

/** le pont vers l'app iPhone (ARKit), s'il y en a un */
const pont = () => /** @type {any} */ (globalThis).webkit?.messageHandlers?.bolaAR ?? null;
/** la page tourne dans l'app iPhone Bola27AR : le rendu doit être transparent (le match le lit à la création du rendu) */
export const estNatif = () => typeof window !== 'undefined' && !!pont();

/** le moteur de suivi de 8th Wall (mode « slam ») */
const XR8_URL = 'https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@1.0.0/dist/xr.js';
/** un téléphone ou une tablette (8th Wall ne suit la pièce que là) */
const mobile = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
let chargementXR8 = null;
function chargerXR8() {
  const w = /** @type {any} */ (window);
  if (w.XR8) return Promise.resolve(w.XR8);
  chargementXR8 ??= new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = XR8_URL; s.async = true; s.crossOrigin = 'anonymous';
    s.setAttribute('data-preload-chunks', 'slam');
    const pret = () => (w.XR8 ? ok(w.XR8) : ko(new Error('XR8 absent')));
    addEventListener('xrloaded', pret, { once: true });
    s.onerror = () => { chargementXR8 = null; ko(new Error('XR8 non chargé')); };
    setTimeout(() => ko(new Error('XR8 trop long')), 30000);
    document.head.appendChild(s);
  });
  return chargementXR8;
}

/** Ce que ce navigateur sait faire : 'natif', 'webxr', 'slam', 'camera' ou null. */
export async function arPossible() {
  if (typeof window === 'undefined') return null;
  if (pont()) return 'natif';
  if (!window.isSecureContext) return null;
  try {
    if (navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar'))) return 'webxr';
  } catch { /* pas de WebXR */ }
  if (navigator.mediaDevices?.getUserMedia) return mobile() ? 'slam' : 'camera';
  return null;
}

/**
 * @param {{ renderer: THREE.WebGLRenderer, plateau: any, conteneur: HTMLElement, surXR: (on: boolean) => void }} o
 *   surXR : le match passe sa boucle à la session WebXR (on) ou la reprend (off)
 */
export function creerAR({ renderer, plateau, conteneur, surXR }) {
  const scene = plateau.scene;
  // la caméra de la maquette : sa matrice est écrite ici à chaque image (repère du plateau, sans échelle)
  const cam = new THREE.PerspectiveCamera(50, 1, 0.02, 40);
  cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false;
  const PRES = 0.02, LOIN = 40; // les distances de coupe, en mètres réels

  const ancre = new THREE.Matrix4(); // la pose de la maquette dans la pièce (centre du terrain, Y vers le haut)
  const ancreVisee = new THREE.Matrix4();
  let zoom = 1;
  const etat = { actif: false, mode: /** @type {null | 'webxr' | 'camera'} */ (null), place: /** @type {'cherche' | 'vise' | 'pose'} */ ('cherche'), erreur: /** @type {string | null} */ (null) };
  const abonnes = new Set();
  const signaler = () => { const e = { ...etat }; for (const f of abonnes) f(e); };

  // ── ce que la table cache, et ce qu'on rend en sortant ──
  const caches = [];
  scene.traverse((o) => {
    if (CACHES.includes(o.name) || PREFIXES_CACHES.some((p) => o.name.startsWith(p))) caches.push(o);
  });
  // les flashs des photographes en tribune
  if (plateau.flashs) caches.push(plateau.flashs);
  let avant = null;
  function habiller() {
    avant = { fond: scene.background, brume: scene.fog, vus: caches.map((o) => o.visible) };
    scene.background = null; scene.fog = null;
    for (const o of caches) o.visible = false;
  }
  function deshabiller() {
    if (!avant) return;
    scene.background = avant.fond; scene.fog = avant.brume;
    caches.forEach((o, i) => { o.visible = avant.vus[i]; });
    avant = null;
  }

  // ── la pose de la maquette : vers le plateau = l'inverse de (ancre × échelle) ──
  const mS = new THREE.Matrix4(), versPlateau = new THREE.Matrix4(), mT = new THREE.Matrix4();
  const tp = new THREE.Vector3(), tq = new THREE.Quaternion(), ts = new THREE.Vector3();
  let sEff = ECHELLE;
  function majPose() {
    sEff = ECHELLE * zoom;
    mS.makeScale(sEff, sEff, sEff);
    versPlateau.multiplyMatrices(ancre, mS).invert();
  }
  /** une caméra posée en mètres réels (matrice mondiale) → la même dans le repère du plateau, sans échelle ; ses
   *  distances de coupe divisées par l'échelle (pour une projection en perspective, seul l'élément 14 en dépend) */
  function versJeu(c, projetee = true) {
    mT.multiplyMatrices(versPlateau, c.matrixWorld).decompose(tp, tq, ts);
    c.matrixWorld.compose(tp, tq, un);
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    if (projetee) { c.projectionMatrix.elements[14] /= sEff; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
  }
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1);
  /** la maquette au point (réel), tournée pour que la tribune de la télé fasse face au téléphone (en oeil) */
  function ancrerFace(sortie, point, oeil) {
    v.set(oeil.x - point.x, 0, oeil.z - point.z);
    if (v.lengthSq() < 1e-6) v.set(0, 0, 1);
    const theta = Math.atan2(v.x, v.z) - Math.atan2(COTE_TELE.x, COTE_TELE.z);
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, theta);
    return sortie.compose(point, q, un);
  }

  // ══ le mode caméra (iPhone) ══
  let video = null, flux = null, texVideo = null;
  const qCible = new THREE.Quaternion(), qVue = new THREE.Quaternion();
  let orientee = false, orientationVue = 0;
  const euler = new THREE.Euler(), qEcran = new THREE.Quaternion(), qMonde = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), Z = new THREE.Vector3(0, 0, 1);
  function surOrientation(e) {
    if (e.alpha == null && e.beta == null) return;
    const d = THREE.MathUtils.DEG2RAD;
    // l'angle de l'écran : window.orientation d'abord (Safari sur iPhone ; essai de Sabri le 14/12, le stade à l'envers
    // en paysage : l'angle de screen.orientation n'y a pas le sens qu'attend la formule), screen.orientation sinon
    const wo = /** @type {any} */ (window).orientation;
    const ecran = (typeof wo === 'number' ? wo : screen.orientation?.angle ?? 0) * d;
    euler.set((e.beta || 0) * d, (e.alpha || 0) * d, -(e.gamma || 0) * d, 'YXZ');
    qCible.setFromEuler(euler).multiply(qMonde).multiply(qEcran.setFromAxisAngle(Z, -ecran));
    if (!orientee) { qVue.copy(qCible); orientee = true; }
    orientationVue = performance.now();
  }
  function poserDevant() {
    // le regard du téléphone (sans gyroscope : 35° vers le bas)
    if (!orientee) qVue.setFromEuler(euler.set(-0.6, 0, 0, 'YXZ'));
    const avantV = v.set(0, 0, -1).applyQuaternion(qVue);
    // le téléphone tenu presque à plat (il regarde le sol) : le cap est donné par le haut de l'écran
    if (Math.hypot(avantV.x, avantV.z) < 0.3) { const haut = p.set(0, 1, 0).applyQuaternion(qVue); avantV.set(haut.x, avantV.y, haut.z); }
    const h = Math.hypot(avantV.x, avantV.z) || 1;
    let dist = avantV.y < -0.12 ? (TABLE / -avantV.y) * h : 0.6;
    dist = THREE.MathUtils.clamp(dist, 0.32, 1.1);
    p.set((avantV.x / h) * dist, -TABLE, (avantV.z / h) * dist);
    ancrerFace(ancre, p, { x: 0, z: 0 });
    // la maquette entière dans 80 % de la largeur de l'image (un téléphone tenu droit la voit plus petite)
    cadrerVideo(conteneur.clientWidth || 1, conteneur.clientHeight || 1);
    const tH = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * cam.aspect;
    zoom = Math.min(1, (0.8 * 2 * p.length() * tH) / (LARGEUR * ECHELLE));
    etat.place = 'pose'; signaler();
  }
  async function entrerCamera(permissionGyro) {
    flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    video = document.createElement('video');
    video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.autoplay = true;
    video.srcObject = flux;
    await video.play().catch(() => {});
    texVideo = new THREE.VideoTexture(video);
    texVideo.colorSpace = THREE.SRGBColorSpace;
    const g = await permissionGyro;
    if (g !== 'denied') addEventListener('deviceorientation', surOrientation);
    habiller();
    scene.background = texVideo;
    etat.actif = true; etat.mode = 'camera';
    // la première mesure du gyroscope, pour poser la maquette là où l'on vise
    await new Promise((r) => setTimeout(r, orientee ? 0 : 350));
    poserDevant();
  }
  function cadrerVideo(cw, ch) {
    // la vidéo en « cover » (comme object-fit) et l'ouverture de la caméra du jeu sur ce qu'on voit
    const vw = video?.videoWidth || 16, vh = video?.videoHeight || 9;
    const av = vw / vh, ae = cw / ch;
    if (texVideo) {
      if (av > ae) { texVideo.repeat.set(ae / av, 1); texVideo.offset.set((1 - ae / av) / 2, 0); }
      else { texVideo.repeat.set(1, av / ae); texVideo.offset.set(0, (1 - av / ae) / 2); }
    }
    // l'ouverture du grand côté de la vidéo → l'ouverture verticale de ce qui est affiché
    const tLong = Math.tan(THREE.MathUtils.degToRad(OUVERTURE_CAMERA) / 2);
    const tLargeur = av >= 1 ? tLong : tLong * av; // tan(demi-ouverture) sur la largeur de la vidéo
    const tHauteur = tLargeur / av;
    const tVertAffiche = av > ae ? tHauteur : tLargeur / ae;
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(tVertAffiche));
    if (Math.abs(cam.fov - fov) > 0.01 || cam.aspect !== ae) { cam.fov = fov; cam.aspect = ae; cam.updateProjectionMatrix(); }
  }

  // ══ le mode WebXR (Android) ══
  let session = null, sourceVisee = null, espaceVue = null, dernierT = 0;
  const mVisee = new THREE.Matrix4(), oeil = new THREE.Vector3();
  let viseeVue = false;
  async function entrerXR(racine) {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay', 'local-floor'],
      ...(racine ? { domOverlay: { root: racine } } : {}),
    });
    renderer.xr.enabled = true;
    renderer.xr.cameraAutoUpdate = false; // la caméra est ramenée dans le repère du plateau ici (rendre)
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    espaceVue = await session.requestReferenceSpace('viewer');
    sourceVisee = await session.requestHitTestSource({ space: espaceVue });
    session.addEventListener('end', finXR, { once: true });
    habiller();
    etat.actif = true; etat.mode = 'webxr'; etat.place = 'cherche';
    surXR(true);
  }
  function finXR() {
    sourceVisee?.cancel?.(); sourceVisee = null; espaceVue = null; session = null;
    renderer.xr.enabled = false; renderer.xr.cameraAutoUpdate = true;
    surXR(false);
    fermer();
  }
  /** chaque image de la session : la table visée, tant que la maquette n'est pas posée */
  function image(frame) {
    if (!frame || !sourceVisee || etat.place === 'pose') return;
    const ref = renderer.xr.getReferenceSpace();
    const res = frame.getHitTestResults(sourceVisee);
    const pose = res.length ? res[0].getPose(ref) : null;
    const vue = frame.getViewerPose(ref);
    if (vue) oeil.copy(vue.transform.position);
    if (!pose) { if (etat.place !== 'cherche' && !viseeVue) { etat.place = 'cherche'; signaler(); } viseeVue = false; return; }
    mVisee.fromArray(pose.transform.matrix);
    p.setFromMatrixPosition(mVisee);
    ancrerFace(ancreVisee, p, oeil);
    const t = performance.now(), dt = Math.min(0.1, (t - (dernierT || t)) / 1000); dernierT = t;
    if (etat.place === 'cherche') { ancre.copy(ancreVisee); etat.place = 'vise'; viseeVue = true; signaler(); return; }
    // la maquette glisse vers la table visée (120 ms), sans à-coup
    lisser(ancre, ancreVisee, 1 - Math.exp(-dt / 0.12));
    viseeVue = true;
  }
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), sa = new THREE.Vector3();
  function lisser(a, b, k) {
    a.decompose(pa, qa, sa); b.decompose(pb, qb, sa);
    pa.lerp(pb, k); qa.slerp(qb, k);
    a.compose(pa, qa, un);
  }

  // ══ le mode natif (l'app iPhone, ARKit) ══
  const natif = { cam: new THREE.Matrix4(), proj: new THREE.Matrix4(), visee: new THREE.Matrix4(), aVisee: false, ancre: new THREE.Matrix4(), aAncre: false, recu: false, perdu: 0 };
  /** appelé par l'app à chaque image d'ARKit */
  function recevoir(c, pr, vi, an) {
    if (!c || !pr) return;
    natif.cam.fromArray(c); natif.proj.fromArray(pr); natif.recu = true;
    natif.aVisee = !!vi; if (vi) natif.visee.fromArray(vi);
    natif.aAncre = !!an; if (an) natif.ancre.fromArray(an);
  }
  function entrerNatif() {
    /** @type {any} */ (globalThis).__bolaAR = recevoir;
    habiller();
    renderer.setClearColor(0x000000, 0);
    // (une page en color-scheme sombre garde un fond sombre derrière un fond transparent)
    for (const el of [document.documentElement, document.body]) { el.style.background = 'transparent'; el.style.colorScheme = 'light'; }
    etat.actif = true; etat.mode = 'natif'; etat.place = 'cherche';
    pont()?.postMessage({ type: 'entrer' });
    return Promise.resolve();
  }
  /** la table visée (ARKit) : comme le hit-test de WebXR ; une fois posée, l'ancre d'ARKit */
  function majNatif() {
    if (!natif.recu) return;
    if (etat.place === 'pose') { if (natif.aAncre) ancre.copy(natif.ancre); return; }
    if (!natif.aVisee) {
      // (quelques images sans table avant de dire qu'on l'a perdue : pas de clignotement)
      if (etat.place === 'vise' && ++natif.perdu > 20) { etat.place = 'cherche'; signaler(); }
      return;
    }
    natif.perdu = 0;
    p.setFromMatrixPosition(natif.visee); oeil.setFromMatrixPosition(natif.cam);
    ancrerFace(ancreVisee, p, oeil);
    const t = performance.now(), dt = Math.min(0.1, (t - (dernierT || t)) / 1000); dernierT = t;
    if (etat.place === 'cherche') { ancre.copy(ancreVisee); etat.place = 'vise'; signaler(); return; }
    lisser(ancre, ancreVisee, 1 - Math.exp(-dt / 0.12));
  }

  // ══ le mode slam (Safari sur iPhone : 8th Wall) ══
  // Il remplit le même relevé que l'app iPhone (natif) : la pose, la projection, la table visée.
  let toileCamera = null, XR8 = null, image8 = 0;
  async function entrerSlam(permissions) {
    XR8 = await chargerXR8();
    await permissions;
    toileCamera = document.createElement('canvas');
    Object.assign(toileCamera.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
    const dpr = Math.min(devicePixelRatio || 1, 2);
    toileCamera.width = Math.round((conteneur.clientWidth || 1) * dpr); toileCamera.height = Math.round((conteneur.clientHeight || 1) * dpr);
    conteneur.insertBefore(toileCamera, conteneur.firstChild);
    const projection = (l, h) => XR8.XrController.updateCameraProjectionMatrix({
      cam: { pixelRectWidth: l, pixelRectHeight: h, nearClipPlane: PRES, farClipPlane: LOIN },
      origin: { x: 0, y: 1.4, z: 0 }, facing: { w: 1, x: 0, y: 0, z: 0 },
    });
    XR8.XrController.configure({ scale: 'absolute', disableWorldTracking: false });
    await new Promise((ok, ko) => {
      XR8.addCameraPipelineModules([
        XR8.GlTextureRenderer.pipelineModule(),
        XR8.XrController.pipelineModule(),
        {
          name: 'bola27',
          onStart: ({ canvasWidth, canvasHeight }) => { projection(canvasWidth, canvasHeight); ok(); },
          onCanvasSizeChange: ({ canvasWidth, canvasHeight }) => projection(canvasWidth, canvasHeight),
          onCameraStatusChange: ({ status }) => { if (status === 'failed') ko(new Error('caméra refusée')); },
          onException: (e) => ko(e instanceof Error ? e : new Error(typeof e === 'object' ? JSON.stringify(e) : String(e))),
          onUpdate: ({ processCpuResult }) => {
            const r = processCpuResult?.reality;
            if (!r || !r.intrinsics) return;
            natif.cam.compose(tp.set(r.position.x, r.position.y, r.position.z), tq.set(r.rotation.x, r.rotation.y, r.rotation.z, r.rotation.w), un);
            natif.proj.fromArray(r.intrinsics);
            natif.recu = true;
            // la table visée, une image sur trois (le hitTest a un coût) et seulement tant qu'elle n'est pas posée
            if (etat.place === 'pose' || ++image8 % 3) return;
            const res = XR8.XrController.hitTest(0.5, 0.5, ['FEATURE_POINT', 'ESTIMATED_SURFACE', 'DETECTED_SURFACE']) || [];
            const h = res.find((x) => x.type === 'FEATURE_POINT' || x.type === 'DETECTED_SURFACE') ?? res.find((x) => x.type === 'ESTIMATED_SURFACE');
            // (un point plus haut que le téléphone n'est pas une table)
            natif.aVisee = !!h && h.position.y < r.position.y - 0.1;
            if (natif.aVisee) natif.visee.makeTranslation(h.position.x, h.position.y, h.position.z);
          },
        },
      ]);
      XR8.run({ canvas: toileCamera, allowedDevices: XR8.XrConfig.device().MOBILE });
    });
    habiller();
    renderer.setClearColor(0x000000, 0);
    etat.actif = true; etat.mode = 'slam'; etat.place = 'cherche';
  }
  function arreterSlam() {
    try { XR8?.stop(); XR8?.clearCameraPipelineModules(); } catch { /* déjà arrêté */ }
    toileCamera?.remove(); toileCamera = null; natif.recu = false; natif.aVisee = false;
  }

  // ── commun ──
  function fermer() {
    if (etat.mode === 'slam' || toileCamera) arreterSlam();
    if (etat.mode === 'natif') {
      pont()?.postMessage({ type: 'sortir' });
      for (const el of [document.documentElement, document.body]) { el.style.background = ''; el.style.colorScheme = ''; }
      natif.recu = false;
    }
    if (flux) for (const t of flux.getTracks()) t.stop();
    flux = null;
    if (video) { video.srcObject = null; video = null; }
    texVideo?.dispose(); texVideo = null;
    removeEventListener('deviceorientation', surOrientation);
    orientee = false;
    deshabiller();
    etat.actif = false; etat.mode = null; etat.place = 'cherche';
    signaler();
  }

  return {
    get actif() { return etat.actif; },
    get enXR() { return etat.mode === 'webxr'; },
    get natif() { return etat.mode === 'natif'; },
    /** à chaque image d'une session WebXR, avant la boucle du jeu */
    image,
    /** le rendu de la maquette, à la place de plateau.rendre(t) */
    rendre(t) {
      const cw = conteneur.clientWidth || 1, ch = conteneur.clientHeight || 1;
      if (etat.mode === 'natif' || etat.mode === 'slam') majNatif();
      majPose();
      // (la qualité adaptative du match rallume les sièges ou les flashs quand les images redeviennent rapides)
      for (const o of caches) o.visible = false;
      // tant qu'aucune table n'est trouvée, la pièce seule (la couche 31 n'a rien)
      if (etat.place === 'cherche') cam.layers.set(31); else cam.layers.set(0);
      if (etat.mode === 'camera') {
        cadrerVideo(cw, ch);
        // le gyroscope lissé (60 ms) : aucun tremblement ; sans lui, le téléphone regarde 35° vers le bas
        if (orientee) qVue.slerp(qCible, 1 - Math.exp(-Math.min(0.1, 1 / 60) / 0.06));
        else if (performance.now() - orientationVue > 1000) qVue.setFromEuler(euler.set(-0.6, 0, 0, 'YXZ'));
        cam.near = PRES; cam.far = LOIN; cam.updateProjectionMatrix();
        cam.matrixWorld.compose(tp.set(0, 0, 0), qVue, un);
        versJeu(cam);
      } else if (etat.mode === 'natif' || etat.mode === 'slam') {
        // la pose et la projection d'ARKit ou de 8th Wall (mètres réels), ramenées sur le plateau
        cam.matrixWorld.copy(natif.cam);
        cam.projectionMatrix.copy(natif.proj);
        versJeu(cam);
      } else if (renderer.xr.isPresenting) {
        // la pose du téléphone donnée par la session (mètres réels), puis ramenée sur le plateau : la caméra d'ensemble
        // et celle de chaque vue (une seule sur un téléphone)
        cam.near = PRES; cam.far = LOIN;
        renderer.xr.updateCamera(cam);
        const cx = renderer.xr.getCamera();
        versJeu(cx);
        for (const c of cx.cameras) versJeu(c);
        cam.matrixWorld.copy(cx.matrixWorld); cam.matrixWorldInverse.copy(cx.matrixWorldInverse);
        cam.projectionMatrix.copy(cx.projectionMatrix); cam.projectionMatrixInverse.copy(cx.projectionMatrixInverse);
      }
      plateau.rendre(t, cam);
    },
    api: {
      /** 'webxr', 'camera' ou null */
      possible: arPossible,
      /** Ouvrir la réalité augmentée. À appeler dans le geste (le toucher) : iOS demande la permission du gyroscope là. */
      entrer(racine, mode) {
        if (etat.actif) return Promise.resolve();
        // (iOS : requestPermission doit partir avant tout await, dans le toucher même)
        const DOE = /** @type {any} */ (globalThis.DeviceOrientationEvent);
        const DME = /** @type {any} */ (globalThis.DeviceMotionEvent);
        const gyro = mode === 'camera' || mode === 'slam';
        const permissionGyro = gyro && typeof DOE?.requestPermission === 'function' ? DOE.requestPermission().catch(() => 'denied') : Promise.resolve('granted');
        // (8th Wall lit aussi l'accéléromètre)
        const permissionMouvement = mode === 'slam' && typeof DME?.requestPermission === 'function' ? DME.requestPermission().catch(() => 'denied') : Promise.resolve('granted');
        etat.erreur = null;
        // le moteur de suivi qui ne se charge pas, ou qui refuse l'appareil : le gyroscope, comme avant
        const slam = () => entrerSlam(Promise.all([permissionGyro, permissionMouvement])).catch((e) => {
          console.warn('[Bola 27] réalité augmentée : 8th Wall indisponible, retour au gyroscope :', e);
          arreterSlam();
          if (e?.name === 'NotAllowedError') throw e;
          return entrerCamera(permissionGyro);
        });
        // (le moteur de 8th Wall met quelques secondes à venir : la mire tourne déjà)
        if (mode === 'slam') { etat.actif = true; etat.mode = 'slam'; etat.place = 'cherche'; signaler(); }
        return (mode === 'natif' ? entrerNatif() : mode === 'webxr' ? entrerXR(racine) : mode === 'slam' ? slam() : entrerCamera(permissionGyro)).then(signaler, (e) => {
          if (session) session.end().catch(() => {}); else fermer();
          etat.erreur = e?.name === 'NotAllowedError' ? 'La caméra est refusée : autorise-la dans les réglages du navigateur.' : 'La réalité augmentée n’a pas pu s’ouvrir.';
          signaler();
        });
      },
      sortir() { if (session) session.end().catch(() => finXR()); else if (etat.actif) fermer(); },
      /** WebXR, slam, natif : fixer la maquette sur la table visée ; caméra : la reposer là où l'on vise */
      poser() {
        if (etat.mode === 'camera') { poserDevant(); return; }
        if (etat.place !== 'vise') return;
        ancre.copy(ancreVisee); etat.place = 'pose'; signaler();
        // (l'app en fait une ancre d'ARKit, qu'elle renvoie à chaque image)
        if (etat.mode === 'natif') { natif.aAncre = false; pont()?.postMessage({ type: 'poser', ancre: ancre.toArray() }); }
      },
      /** la décrocher de la table (WebXR) ou la reposer devant (caméra) */
      replacer() {
        if (etat.mode === 'camera') { poserDevant(); return; }
        etat.place = 'cherche'; viseeVue = false; natif.aAncre = false; signaler();
        if (etat.mode === 'natif') pont()?.postMessage({ type: 'replacer' });
      },
      /** plus grande (f > 1) ou plus petite, entre 0,5 et 3 fois */
      zoom(f) { zoom = THREE.MathUtils.clamp(zoom * f, 0.5, 3); },
      abonner(f) { abonnes.add(f); f({ ...etat }); return () => abonnes.delete(f); },
      etat: () => ({ ...etat }),
      /** (banc) l'orientation lue, la pose de la maquette et la place de la caméra dans le repère du plateau */
      _infos: () => ({ orientee, qVue: qVue.toArray(), ancre: ancre.toArray(), zoom, oeil: new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld).toArray(), fov: cam.fov }),
    },
    detruire() {
      if (session) session.end().catch(() => {});
      else if (etat.actif) fermer();
      abonnes.clear();
    },
  };
}
