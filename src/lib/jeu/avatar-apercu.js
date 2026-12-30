// L'aperçu de l'éditeur (15/12/2026, refait le 23/12 avec le personnage Bola) : ton joueur, le même qu'en match, avec son
// maillot, sous une lumière de studio. Il se refait à chaque réglage ; on le tourne au doigt, il revient doucement de face.
// Le cadre suit l'onglet : le visage en grand, ou le joueur en entier pour la taille et la carrure.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { creerPersonnage } from './personnage.js';
import { STADE, SALON, CONTACT } from './joueur-sculpte.js';
import { airDePres } from './personnage-bola.js';
import { creerPoseRepos, miroirDe, attitudeDe } from './pose-repos.js';

/** (26/12, le jury : « il flotte ») L'ombre de contact : une tache douce sous chaque pied et une plus large entre les deux. */
// (31/12) l'accueil, derrière, laisse son réglage de peau (SALON) allumé : ici, la vraie teinte du joueur
const rendre = (f) => { const v = SALON.value; SALON.value = 0; f(); SALON.value = v; };
export function creerOmbreSol() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const carte = new THREE.CanvasTexture(c), forme = new THREE.PlaneGeometry(1, 1), groupe = new THREE.Group(), v = new THREE.Vector3();
  const matieres = [0.62, 0.62, 0.30].map((opacity) => new THREE.MeshBasicMaterial({ map: carte, color: 0x05070c, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  const taches = matieres.map((m, i) => { const t = new THREE.Mesh(forme, m); t.rotation.x = -Math.PI / 2; t.scale.set(i < 2 ? 0.20 : 0.72, i < 2 ? 0.40 : 0.50, 1); t.position.y = 0.002 + 0.001 * i; groupe.add(t); return t; });
  return {
    groupe,
    /** Pose les taches sous les pieds de ce joueur-là. */
    poser(perso) {
      perso.racine.updateMatrixWorld(true);
      ['leftfoot', 'rightfoot'].forEach((n, i) => { const b = perso.os[n]; if (!b) return; groupe.worldToLocal(b.getWorldPosition(v)); taches[i].position.x = v.x; taches[i].position.z = v.z + 0.055; });
      taches[2].position.x = (taches[0].position.x + taches[1].position.x) / 2; taches[2].position.z = (taches[0].position.z + taches[1].position.z) / 2;
    },
    liberer() { carte.dispose(); forme.dispose(); matieres.forEach((m) => m.dispose()); },
  };
}

/** Monte l'aperçu dans conteneur. Renvoie { montrer(apparence), cadrer('tete' | 'buste' | 'corps'), detruire() }. */
export function creerApercu(conteneur, { reduit = false, tenue = 'blancs', surPret = /** @type {(() => void) | null} */ (null) } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setClearColor(0x000000, 0);
  STADE.value = 0.4;
  const toile = renderer.domElement;
  toile.style.display = 'block'; toile.style.width = '100%'; toile.style.height = '100%'; toile.style.touchAction = 'none';
  conteneur.appendChild(toile);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  scene.environmentIntensity = 0.25;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8078, 1.0));
  const cle = new THREE.DirectionalLight(0xfff0e0, 2.5); cle.position.set(3.0, 2.8, 3.0); scene.add(cle);
  const contre = new THREE.DirectionalLight(0xcfdcff, 2.4); contre.position.set(-2.8, 2.2, -2.8); scene.add(contre);
  const camera = new THREE.PerspectiveCamera(16, 1, 0.1, 50);

  const pivot = new THREE.Group();
  scene.add(pivot);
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
        perso = p; pose = detendu; pivot.add(p.racine); ombre.poser(p);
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
    camera.position.set(0, y + d * 0.035, d); camera.lookAt(0, y, 0);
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
    if (perso) { if (!reduit) { pose.retirer(); perso.mixer.update(dt); pose.poser(); } perso.majTete(); regarder(); rendre(() => renderer.render(scene, camera)); }
    boucle = requestAnimationFrame(image);
  };
  boucle = requestAnimationFrame(image);

  return {
    montrer,
    cadrer(plan) { but = CADRES[plan] ?? CADRES.tete; },
    detruire() {
      vivant = false; STADE.value = 1; CONTACT.forEach((C) => { C.de.value.w = 0; });
      cancelAnimationFrame(boucle); obs.disconnect();
      if (perso) jeter(perso);
      ombre.liberer(); scene.environment?.dispose();
      renderer.dispose(); toile.remove();
    },
  };
}
