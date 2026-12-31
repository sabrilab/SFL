// L'aperçu de l'éditeur (15/12/2026, refait le 23/12 avec le personnage Bola) : ton joueur, le même qu'en match, avec son
// maillot, sous une lumière de studio. Il se refait à chaque réglage ; on le tourne au doigt, il revient doucement de face.
// Le cadre suit l'onglet : le visage en grand, ou le joueur en entier pour la taille et la carrure.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { creerPersonnage } from './personnage.js';
import { STADE, SALON, CONTACT, BRAS_POSES } from './joueur-sculpte.js';
import { airDePres } from './personnage-bola.js';
import { creerPoseRepos, miroirDe, attitudeDe } from './pose-repos.js';
import { ecrireJoints } from './rendu/lumiere.js';

/** (26/12, le jury : « il flotte ») L'ombre de contact : une tache douce sous chaque pied et une plus large entre les deux. */
// (31/12) l'accueil, derrière, laisse son réglage de peau (SALON) allumé : ici, la vraie teinte du joueur
const rendre = (f) => { const v = SALON.value; SALON.value = 0; f(); SALON.value = v; };
export function creerOmbreSol() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const carte = new THREE.CanvasTexture(c), forme = new THREE.PlaneGeometry(1, 1), groupe = new THREE.Group(), v = new THREE.Vector3();
  const matieres = [0.92, 0.92, 0.42].map((opacity) => new THREE.MeshBasicMaterial({ map: carte, color: 0x05070c, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  const taches = matieres.map((m, i) => { const t = new THREE.Mesh(forme, m); t.rotation.x = -Math.PI / 2; t.scale.set(i < 2 ? 0.24 : 1.05, i < 2 ? 0.46 : 0.80, 1); t.position.y = 0.002 + 0.001 * i; groupe.add(t); return t; });
  return {
    groupe,
    /** Pose les taches sous les pieds de ce joueur-là. */
    poser(perso) {
      perso.racine.updateMatrixWorld(true);
      // (31/12, un directeur artistique : « les chaussures s'enfoncent dans le sol, une ligne les coupe ») en match les crampons entrent dans l'herbe ; ici, le sol est dur : il passe sous eux
      let sous = 0; perso.racine.traverse((o) => { if (o.name !== 'Bola_crampons') return; const P = o.geometry.attributes.position; sous = Infinity; for (let i = 0; i < P.count; i++) sous = Math.min(sous, groupe.parent.worldToLocal(o.localToWorld(o.applyBoneTransform(i, v.fromBufferAttribute(P, i)))).y); });
      groupe.position.y = sous;
      // (31/12, le jury : « l'ombre est derrière les talons, le pied de devant flotte ») sous le pied entier, tournée avec lui
      ['left', 'right'].forEach((n, i) => {
        const b = perso.os[`${n}foot`], o = perso.os[`${n}toebase`]; if (!b) return; groupe.worldToLocal(b.getWorldPosition(v)); const x = v.x, z = v.z; let dx = 0, dz = 1;
        if (o) { groupe.worldToLocal(o.getWorldPosition(v)); const l = Math.hypot(v.x - x, v.z - z) || 1; dx = (v.x - x) / l; dz = (v.z - z) / l; }
        taches[i].position.x = x + dx * 0.075; taches[i].position.z = z + dz * 0.075; taches[i].rotation.z = Math.atan2(dx, dz);
      });
      taches[2].position.x = (taches[0].position.x + taches[1].position.x) / 2; taches[2].position.z = (taches[0].position.z + taches[1].position.z) / 2;
    },
    liberer() { carte.dispose(); forme.dispose(); matieres.forEach((m) => m.dispose()); },
  };
}

/** (31/12) Le sol du studio : une flaque de lumière sous ses pieds, qui meurt dans le noir ; sans elle, ses ombres tombaient sur du noir et il flottait. */
function creerSolStudio() {
  const FOND = 4.5, DEVANT = 1.25, c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), pied = (256 * FOND) / (FOND + DEVANT), g = x.createRadialGradient(0, 0, 0, 0, 0, 128);
  for (const [k, a] of [[0, 0.60], [0.12, 0.50], [0.25, 0.35], [0.4, 0.20], [0.55, 0.10], [0.75, 0.03], [1, 0]]) g.addColorStop(k, `rgba(150,144,136,${a})`);
  // vers nous, elle s'éteint avant le bas du cadre : tenu droit, le téléphone montrait son bord, net, au-dessus des réglages
  for (const l of [-pied, 256 - pied]) { x.setTransform(1, 0, 0, l / 128, 128, pied); x.fillStyle = g; x.fillRect(-128, 0, 256, 128); }
  const carte = new THREE.CanvasTexture(c); carte.colorSpace = THREE.SRGBColorSpace;
  const forme = new THREE.PlaneGeometry(3.4, FOND + DEVANT), matiere = new THREE.MeshBasicMaterial({ map: carte, transparent: true, depthWrite: false, toneMapped: false }), mesh = new THREE.Mesh(forme, matiere);
  mesh.rotation.x = -Math.PI / 2; mesh.position.z = (DEVANT - FOND) / 2; mesh.renderOrder = -1;
  return { mesh, liberer() { carte.dispose(); forme.dispose(); matiere.dispose(); } };
}

/** Monte l'aperçu dans conteneur. Renvoie { montrer(apparence), cadrer('tete' | 'buste' | 'corps'), detruire() }. */
export function creerApercu(conteneur, { reduit = false, tenue = 'blancs', surPret = /** @type {(() => void) | null} */ (null) } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setClearColor(0x000000, 0);
  STADE.value = 0.4;
  const toile = renderer.domElement;
  // (31/12) sur le noir de la page, le short et les cheveux disparaissaient : une lueur de studio derrière lui, qui meurt avant les bords
  toile.style.background = `radial-gradient(50% 58% at 50% 48%, ${[.40, .37, .295, .205, .128, .071, .034, .014, .005, .001, 0].map((v, i) => `rgba(188,180,168,${v}) ${i * 10}%`).join(', ')})`;
  toile.style.display = 'block'; toile.style.width = '100%'; toile.style.height = '100%'; toile.style.touchAction = 'none';
  conteneur.appendChild(toile);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  scene.environmentIntensity = 0.22;
  scene.add(new THREE.HemisphereLight(0xffeedd, 0x9a8c7c, 0.70));
  const cle = new THREE.DirectionalLight(0xfff0e0, 1.75); cle.position.set(3.2, 3.0, 2.0); scene.add(cle);
  const face = new THREE.DirectionalLight(0xfff6ec, 0.55); face.position.set(-1.2, 0.6, 3.4); scene.add(face); // sans elle, l'ombre du short tombait d'un coup sur les genoux
  const contre = new THREE.DirectionalLight(0xffe6cc, 3.2); contre.position.set(-2.8, 2.4, -2.6); scene.add(contre);
  const camera = new THREE.PerspectiveCamera(16, 1, 0.1, 50);

  const pivot = new THREE.Group();
  scene.add(pivot);
  const sol = creerSolStudio(); scene.add(sol.mesh);
  const ombre = creerOmbreSol(); pivot.add(ombre.groupe);
  let perso = null, pose = null, enCours = false, attendue = null, vivant = true;
  const jeter = (p) => { p.mixer.stopAllAction(); p.racine.removeFromParent(); p.racine.traverse((o) => o.skeleton?.dispose()); p.liberer(); };
  /** Refait le joueur ; pendant qu'il se fait, seul le dernier réglage demandé est gardé. */
  async function montrer(apparence) {
    attendue = apparence;
    if (enCours) return;
    enCours = true;
    while (attendue && vivant) {
      const a = attendue; attendue = null;
      try {
        const p = await creerPersonnage({ modele: 'footballeur', tenue, packs: ['player4'], apparence: a, nouveau: true, numero: 10 });
        if (!vivant) { jeter(p); break; }
        const n = Object.keys(p.actions).find((k) => k === 'repos') ?? Object.keys(p.actions)[0], t = perso?.mixer.time ?? 0;
        p.actions[n]?.play(); p.mixer.setTime(t);
        const detendu = creerPoseRepos(p, miroirDe(a), attitudeDe(a)); detendu.poser(); p.majTete();
        const F = p.corps?.userData.visage; if (F) { const air = airDePres(a.photo?.forme ?? a); F.v.set(air.v); [F.travers[0], F.travers[1]] = air.travers; F.maj(); } // (24/12) il te regarde, avec son air à lui
        if (perso) jeter(perso);
        perso = p; pose = detendu; pivot.add(p.racine); ombre.poser(p); sol.mesh.position.y = ombre.groupe.position.y;
        surPret?.();
      } catch (e) { console.warn('[bola27] aperçu du joueur', e); }
    }
    enCours = false;
  }

  // les deux cadres : hauteur visée, hauteur montrée (m) ; on passe de l'un à l'autre en douceur
  const CADRES = { tete: { y: 1.60, h: 0.62 }, buste: { y: 1.42, h: 1.12 }, corps: { y: 0.96, h: 2.12 } };
  let but = CADRES.tete, y = but.y, h = but.h;
  const placer = () => {
    const d = (h / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(1, camera.aspect * (but === CADRES.corps ? 1.8 : 1.1));
    camera.position.set(0, y + d * (but === CADRES.corps ? -0.045 : 0.035), d); camera.lookAt(0, y, 0);
  };

  // tourner au doigt ; relâché, le joueur revient de face (et se balance à peine, sauf « Réduire les animations »)
  let angle = 0, vitesse = 0, tenu = false, dernierX = 0;
  const bas = (e) => { tenu = true; dernierX = e.clientX; toile.setPointerCapture?.(e.pointerId); };
  const bouge = (e) => { if (!tenu) return; const dx = e.clientX - dernierX; dernierX = e.clientX; angle += dx * 0.012; vitesse = dx * 0.012; };
  const haut = () => { tenu = false; };
  toile.addEventListener('pointerdown', bas); toile.addEventListener('pointermove', bouge);
  toile.addEventListener('pointerup', haut); toile.addEventListener('pointercancel', haut);

  const taille = () => {
    const w = conteneur.clientWidth || 1, H = conteneur.clientHeight || 1;
    renderer.setPixelRatio(Math.min(3, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(2.2e6 / (w * H))))); // (31/12) net sur un téléphone à trois points par point : un seul joueur, 2,2 millions de points au plus, comme l'accueil
    renderer.setSize(w, H, false); camera.aspect = w / H; camera.updateProjectionMatrix();
  };
  const obs = new ResizeObserver(taille); obs.observe(conteneur); taille();

  // (26/12, le jury : « ils regardent ailleurs ») ses yeux restent sur toi quand il tourne la tête, dans la limite de l'orbite
  const versMoi = new THREE.Vector3();
  function regarder() {
    const F = perso.corps?.userData.visage, tete = perso.os?.head; if (!F || !tete) return;
    perso.racine.updateMatrixWorld(true); tete.worldToLocal(versMoi.copy(camera.position)).normalize();
    F.v[7] = Math.max(-0.42, Math.min(0.42, Math.atan2(versMoi.x, Math.max(0.2, versMoi.z)))); F.v[8] = 0; F.maj();
  }

  let t0 = performance.now(), boucle = 0, temps = 0;
  const image = (t) => {
    const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; temps += dt;
    if (!tenu) {
      angle += vitesse; vitesse *= 0.9;
      const cible = reduit ? 0 : 0.3 * Math.sin(temps * 0.5);
      angle += (cible - angle) * Math.min(1, dt * 1.6);
    }
    const k = reduit ? 1 : Math.min(1, dt * 7); y += (but.y - y) * k; h += (but.h - h) * k; placer();
    pivot.rotation.y = angle;
    if (perso) { if (!reduit) { pose.retirer(); perso.mixer.update(dt); pose.poser(); } perso.majTete(); regarder(); ecrireJoints(perso); rendre(() => renderer.render(scene, camera)); }
    boucle = requestAnimationFrame(image);
  };
  boucle = requestAnimationFrame(image);

  return {
    montrer,
    cadrer(plan) { but = CADRES[plan] ?? CADRES.tete; },
    detruire() {
      vivant = false; STADE.value = 1; for (const C of [...CONTACT, ...BRAS_POSES]) C.de.value.w = 0;
      cancelAnimationFrame(boucle); obs.disconnect();
      if (perso) jeter(perso);
      ombre.liberer(); sol.liberer(); scene.environment?.dispose();
      renderer.dispose(); toile.remove();
    },
  };
}
