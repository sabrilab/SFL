// La chasse aux artefacts sur un vrai terrain (22/12/2026) : l'image de la caméra, et trois objets dorés posés autour de
// soi à leur vraie place, d'après le GPS, la boussole et le gyroscope. On tourne, on marche, on arrive dessus, on le prend.
// Les règles (où, combien) sont dans artefacts.js.
//
//   le cap : sur iPhone, webkitCompassHeading ; sur Android, deviceorientationabsolute ; entre deux mesures, le gyroscope ;
//   la position : watchPosition, lissée ; `essai` : pas de GPS, on avance au doigt, rien n'est gagné.
import * as THREE from 'three';
import { creerPersonnage } from '../personnage.js';
import { creerBallon } from './joueur.js';
import { vuDepuis, PRISE } from './artefacts.js';

const RAD = Math.PI / 180, TETE = 1.5;
/** À appeler dans le toucher qui ouvre la caméra : iOS ne donne le gyroscope que sur un geste. */
export function demanderGyro() { const D = /** @type {any} */ (globalThis).DeviceOrientationEvent; return typeof D?.requestPermission === 'function' ? D.requestPermission().catch(() => 'denied') : Promise.resolve('granted'); }

/** L'objet d'un artefact, d'un or mat, d'environ 45 cm. */
async function objetDe(id, or) {
  const g = new THREE.Group(), mettre = (geo, m = or) => { const q = new THREE.Mesh(geo, m); g.add(q); return q; };
  if (id === 'crampon' || id === 'maillot') {
    const p = await creerPersonnage({ modele: 'footballeur', tenue: 'marbre', packs: [] }); let src = null; p.corps.traverse((o) => { if (o.isSkinnedMesh && (id === 'crampon' ? /shoe/i : /shirt/i).test(o.name)) src = o; });
    if (src) { const geo = src.geometry.clone(); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeBoundingBox(); const b = geo.boundingBox, c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()); geo.translate(-c.x, -c.y, -c.z); const e = 0.5 / Math.max(t.x, t.y, t.z); geo.scale(e, e, e); mettre(geo); }
  } else if (id === 'ballon') { const b = creerBallon(); b.scale.setScalar(1.7); b.material = b.material.clone(); b.material.color.set('#ffd98a'); g.add(b); }
  else if (id === 'brassard') { mettre(new THREE.CylinderGeometry(0.17, 0.17, 0.13, 48, 1, true), Object.assign(or.clone(), { side: THREE.DoubleSide })); for (const y of [-0.065, 0.065]) { const t = mettre(new THREE.TorusGeometry(0.17, 0.012, 10, 48).rotateX(Math.PI / 2)); t.position.y = y; } }
  else if (id === 'coupe') { mettre(new THREE.LatheGeometry([[0, -0.24], [0.11, -0.24], [0.11, -0.2], [0.035, -0.16], [0.03, -0.05], [0.07, -0.01], [0.13, 0.08], [0.15, 0.22], [0.138, 0.22], [0.115, 0.09], [0, 0.01]].map((p) => new THREE.Vector2(...p)), 48), Object.assign(or.clone(), { side: THREE.DoubleSide })); for (const s of [-1, 1]) { const t = mettre(new THREE.TorusGeometry(0.06, 0.011, 10, 28)); t.position.set(s * 0.17, 0.12, 0); } }
  else { const c = mettre(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 40).rotateX(Math.PI / 2)); c.position.x = -0.05; const b = mettre(new THREE.BoxGeometry(0.2, 0.065, 0.1)); b.position.set(0.12, 0.075, 0); const t = mettre(new THREE.TorusGeometry(0.035, 0.009, 8, 24)); t.position.set(-0.05, 0.15, 0); }
  return g;
}

/**
 * Ouvre la chasse dans conteneur. liste : les artefacts de artefactsDe, pas encore pris ; moi : { lat, lon } de départ ;
 * surEtat({ vise, d, cap, reste, precision }) à chaque changement ; surPris(artefact).
 */
export async function ouvrirChasse(conteneur, { terrain, liste, moi, gyro, essai = false, surEtat = () => {}, surPris = () => {} }) {
  let flux = null; const video = document.createElement('video'); Object.assign(video, { muted: true, playsInline: true, autoplay: true }); video.setAttribute('playsinline', ''); video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
  try { flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); video.srcObject = flux; await video.play().catch(() => {}); } catch (e) { if (!essai) throw e; }
  const accord = await gyro;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.05, 200); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  if (flux) conteneur.append(video); conteneur.append(renderer.domElement);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7a5c', 2.4)); const soleil = new THREE.DirectionalLight('#fff2d8', 3.4); soleil.position.set(2, 5, 3); scene.add(soleil);
  const or = new THREE.MeshStandardMaterial({ color: '#d8a83f', metalness: 0.55, roughness: 0.34, emissive: '#5a3a06', emissiveIntensity: 0.5 });
  // x : l'est, z : le sud, y : le haut ; la caméra est à l'origine, les objets bougent
  const places = await Promise.all(liste.map(async (a) => {
    const g = new THREE.Group(), o = await objetDe(a.id, or); g.add(o);
    const anneau = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.5, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd873', transparent: true, opacity: 0.85 })); anneau.position.y = -TETE + 0.02; g.add(anneau);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 9, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(vec3(1., .82, .42) * pow(1. - h, 2.2) * .5, 1.); }' })); col.position.y = -TETE + 4.5; g.add(col);
    scene.add(g); return { a, g, o, d: 0, cap: 0, pris: false };
  }));

  // ── où je regarde ──
  const e = new THREE.Euler(), qEcran = new THREE.Quaternion(), qPlat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), devant = new THREE.Vector3();
  const vue = new THREE.Quaternion(); let decalage = null, mesure = false, doigtA = 0, doigtB = 0;
  const orienter = (ev) => {
    if (ev.alpha == null) return; mesure = true; const ecran = (window.screen?.orientation?.angle ?? Number(window.orientation ?? 0)) * RAD;
    e.set(ev.beta * RAD, ev.alpha * RAD, -ev.gamma * RAD, 'YXZ'); vue.setFromEuler(e).multiply(qPlat).multiply(qEcran.setFromAxisAngle(Z, -ecran));
    // le cap de la caméra d'après le gyroscope (nord = −z), et ce qu'en dit la boussole : l'écart se corrige doucement
    devant.set(0, 0, -1).applyQuaternion(vue); if (Math.hypot(devant.x, devant.z) < 0.25) return; const brut = Math.atan2(devant.x, -devant.z);
    const vrai = typeof ev.webkitCompassHeading === 'number' ? (ev.webkitCompassHeading + ecran / RAD) * RAD : ev.absolute ? brut : null; if (vrai == null) { decalage ??= 0; return; }
    const ec = Math.atan2(Math.sin(vrai - brut), Math.cos(vrai - brut)); decalage = decalage == null ? ec : decalage + Math.atan2(Math.sin(ec - decalage), Math.cos(ec - decalage)) * 0.04;
  };
  const nomEv = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'; if (accord !== 'denied') addEventListener(nomEv, orienter);
  // au doigt (ou à la souris) quand il n'y a pas de gyroscope
  let doigt = null; const el = renderer.domElement, bas = (ev) => { doigt = [ev.clientX, ev.clientY]; }, bouge = (ev) => { if (!doigt || mesure) return; doigtA += (ev.clientX - doigt[0]) * 0.005; doigtB = Math.max(-0.9, Math.min(0.9, doigtB + (ev.clientY - doigt[1]) * 0.004)); doigt = [ev.clientX, ev.clientY]; }, haut = () => { doigt = null; };
  el.addEventListener('pointerdown', bas); addEventListener('pointermove', bouge); addEventListener('pointerup', haut);

  // ── où je suis ──
  const ici = { ...moi }; let cible = { ...moi }, precision = null;
  const suivi = !essai && navigator.geolocation ? navigator.geolocation.watchPosition((p) => { cible = { lat: p.coords.latitude, lon: p.coords.longitude }; precision = p.coords.accuracy; }, () => {}, { enableHighAccuracy: true, maximumAge: 500, timeout: 20000 }) : null;

  let raf = 0, avant = 0, t = 0, dernier = '', fini = false;
  const taille = () => { const l = conteneur.clientWidth || 1, h = conteneur.clientHeight || 1; renderer.setSize(l, h, false); cam.aspect = l / h; const av = (video.videoWidth || 16) / (video.videoHeight || 9), long = Math.tan(34 * RAD), larg = av >= 1 ? long : long * av, ht = larg / av; cam.fov = (2 * Math.atan(av > cam.aspect ? ht : larg / cam.aspect)) / RAD; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(taille); ro.observe(conteneur); video.addEventListener('loadedmetadata', taille); taille();
  function pas(dt) {
    t += dt; const k = 1 - Math.exp(-dt * 1.4); ici.lat += (cible.lat - ici.lat) * k; ici.lon += (cible.lon - ici.lon) * k;
    if (mesure) cam.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(Y, -(decalage ?? 0)).multiply(vue), 1 - Math.exp(-dt * 16)); else cam.quaternion.setFromEuler(new THREE.Euler(doigtB, doigtA, 0, 'YXZ'));
    devant.set(0, 0, -1).applyQuaternion(cam.quaternion); const cap = Math.atan2(devant.x, -devant.z); let v = null;
    for (const p of places) {
      if (p.pris) { p.g.scale.multiplyScalar(Math.exp(-dt * 6)); p.g.position.y += dt * 2.4; if (p.g.scale.x < 0.02) p.g.visible = false; continue; }
      const q = vuDepuis(ici, terrain, p.a); p.d = q.d; p.cap = q.cap; const loin = Math.max(1.6, q.d), s = Math.max(1, loin / 9); p.g.position.set((q.est / (q.d || 1)) * loin, -0.15 + Math.sin(t * 1.6 + p.a.est) * 0.05, (-q.nord / (q.d || 1)) * loin); p.g.scale.setScalar(s); p.o.rotation.y = t * 0.9 + p.a.nord;
      const ec = Math.abs(Math.atan2(Math.sin(q.cap - cap), Math.cos(q.cap - cap))), note = ec * 12 + q.d * 0.05; if (!v || note < v.note) v = { p, note, ec: Math.atan2(Math.sin(q.cap - cap), Math.cos(q.cap - cap)) };
    }
    const reste = places.filter((p) => !p.pris).length, vise = v ? { id: v.p.a.id, nom: v.p.a.nom, d: Math.round(v.p.d), ecart: v.ec, prenable: v.p.d <= PRISE && Math.abs(v.ec) < 0.5 } : null, cle = `${vise?.id}${vise?.d}${vise?.prenable}${vise ? Math.round(vise.ecart * 6) : ''}${reste}`;
    if (cle !== dernier) { dernier = cle; surEtat({ vise, reste, precision, essai }); }
  }
  const image = (n) => { raf = requestAnimationFrame(image); const dt = Math.min(0.05, (n - avant) / 1000 || 0.016); avant = n; pas(dt); renderer.render(scene, cam); }; raf = requestAnimationFrame(image);

  return {
    /** Prend l'artefact visé, s'il est assez près. */
    prendre() { let b = null; for (const p of places) if (!p.pris && p.d <= PRISE && (!b || p.d < b.d)) b = p; if (!b) return null; b.pris = true; surPris(b.a); return b.a; },
    /** (essai) un pas vers l'artefact visé, sans GPS. */
    avancer(m = 4) { if (!essai) return; let b = null; for (const p of places) if (!p.pris && (!b || p.d < b.d)) b = p; if (!b) return; const f = Math.min(1, m / Math.max(0.1, b.d - 3)), q = vuDepuis(cible, terrain, b.a); if (f > 0) cible = { lat: cible.lat + (q.nord * f * 0.9) / 111240, lon: cible.lon + (q.est * f * 0.9) / (111240 * Math.cos(cible.lat * RAD)) }; },
    fermer() { if (fini) return; fini = true; cancelAnimationFrame(raf); ro.disconnect(); if (suivi != null) navigator.geolocation.clearWatch(suivi); removeEventListener(nomEv, orienter); removeEventListener('pointermove', bouge); removeEventListener('pointerup', haut); flux?.getTracks().forEach((x) => x.stop()); video.remove(); renderer.dispose(); renderer.forceContextLoss(); el.remove(); },
    _test: { pas, places, cam, scene, renderer, regarder(a, b = 0) { doigtA = a; doigtB = b; } },
  };
}
