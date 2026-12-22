// L'aperçu de l'éditeur d'avatar de Bola 27 (15/12/2026) : ta tête « pâte à modeler » (tete-pate.js) seule, en grand,
// sous une lumière de studio. Elle se refait à chaque réglage ; on la tourne au doigt, elle revient doucement de face.
// Rien d'autre n'est chargé : ni le stade, ni les animations, ni le corps (la page reste légère sur un téléphone).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { creerTetePate } from './tete-pate.js';
import { chargerKit, creerTeteKit } from './tete-kit.js';
import { teteTripoPour } from './tete-tripo.js';

/** Monte l'aperçu dans conteneur. Renvoie { montrer(apparence), detruire() }. */
export function creerApercu(conteneur, { reduit = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.setClearColor(0x000000, 0);
  const toile = renderer.domElement;
  toile.style.display = 'block'; toile.style.width = '100%'; toile.style.height = '100%'; toile.style.touchAction = 'none';
  conteneur.appendChild(toile);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  scene.environmentIntensity = 0.4; // l'éclairage du studio, sans blanchir la peau
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2a2a, 0.6));
  const cle = new THREE.DirectionalLight(0xfff4ea, 2.0); cle.position.set(2.5, 3, 4); scene.add(cle);
  const contre = new THREE.DirectionalLight(0xdfe8ff, 1.6); contre.position.set(-3, 2, -3); scene.add(contre);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);

  const pivot = new THREE.Group();
  scene.add(pivot);
  let tete = null, derniere = null, vivant = true;
  chargerKit().then(() => { if (vivant && derniere) montrer(derniere); }).catch(() => {});
  /** Refait la tête. */
  function montrer(apparence) {
    if (tete) { pivot.remove(tete); tete.userData.dispose?.(); }
    // (15/12) la même tête qu'en match : celle du kit (tete-kit.js) dès qu'il est chargé, sinon la tête « pâte à modeler »
    derniere = apparence;
    // (15/12) la tête 3D de Tripo (tete-tripo.js) si le joueur en a une
    tete = teteTripoPour(apparence?.tete3d) ?? creerTeteKit(apparence) ?? creerTetePate(apparence, { fin: true });
    // le cadre : la tête (du sommet au menton), pas le cou ; le centre de la boîte en x et z, le milieu de la tête en y
    const boite = new THREE.Box3().setFromObject(tete), centre = boite.getCenter(new THREE.Vector3()), l = boite.max.x - boite.min.x;
    centre.y = boite.max.y - 0.7 * l;
    tete.position.sub(centre);
    pivot.add(tete);
    // (22/12) la tête est montrée sans corps : le bas du cou, qui finit d'habitude sous le col, est coupé net
    renderer.clippingPlanes = tete.userData.maison ? [new THREE.Plane(new THREE.Vector3(0, 1, 0), -(boite.max.y - centre.y - 2.12))] : [];
    const h = l * 1.8;
    camera.position.set(0, h * 0.03, (h * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(1, camera.aspect * 1.05));
    camera.lookAt(0, 0, 0);
  }

  // tourner au doigt ; relâchée, la tête revient de face (et se balance à peine, sauf « Réduire les animations »)
  let angle = 0, vitesse = 0, tenu = false, dernierX = 0;
  const bas = (e) => { tenu = true; dernierX = e.clientX; toile.setPointerCapture?.(e.pointerId); };
  const bouge = (e) => { if (!tenu) return; const dx = e.clientX - dernierX; dernierX = e.clientX; angle += dx * 0.012; vitesse = dx * 0.012; };
  const haut = () => { tenu = false; };
  toile.addEventListener('pointerdown', bas); toile.addEventListener('pointermove', bouge);
  toile.addEventListener('pointerup', haut); toile.addEventListener('pointercancel', haut);

  const taille = () => {
    const w = conteneur.clientWidth || 1, h = conteneur.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  const obs = new ResizeObserver(taille); obs.observe(conteneur); taille();

  let t0 = performance.now(), boucle = 0, temps = 0;
  const image = (t) => {
    const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; temps += dt;
    if (!tenu) {
      angle += vitesse; vitesse *= 0.9;
      const cible = reduit ? 0 : 0.35 * Math.sin(temps * 0.5);
      angle += (cible - angle) * Math.min(1, dt * 2.2);
    }
    pivot.rotation.y = angle;
    renderer.render(scene, camera);
    boucle = requestAnimationFrame(image);
  };
  boucle = requestAnimationFrame(image);

  return {
    montrer,
    detruire() {
      vivant = false;
      cancelAnimationFrame(boucle); obs.disconnect();
      if (tete) tete.userData.dispose?.();
      scene.environment?.dispose();
      renderer.dispose(); toile.remove();
    },
  };
}
