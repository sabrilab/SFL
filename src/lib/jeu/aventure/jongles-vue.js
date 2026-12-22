// La brésilienne à l'image (22/12/2026). La règle, la balle et les places sont dans jongles.js, joué par le moteur des matchs ;
// ici, on le montre dans la ville : les corps et leurs gestes, le ballon de la balade, l'anneau où elle va passer, les sons, et la
// caméra dans le dos du joueur. (Le un contre un est dans duel-vue.js.)
import * as THREE from 'three';
import { RETARD, creerJongles } from './jongles.js';
import { RAYON } from './joueur.js';

const R = 1.9, GROS = 1.12, DY = RAYON * (GROS - 1), AVANT = 0.75; // le cercle ; le ballon, un peu plus gros que le vrai ; quand l'anneau apparaît
const FETES = ['cheering', 'fist_pump', 'clapping', 'victory'], BRUIT = { passe: ['passe', 0.42], genou: ['controle', 0.36], poitrine: ['controle', 0.42], tete: ['controle', 0.52], equilibre: ['controle', 0.26] };
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), V = () => new THREE.Vector3();

/**
 * place { x, z, ux, uz } : le milieu du cercle, dans la scène ; moi et gens : des personnages (joueur.js) ; balle : où est le ballon
 * du joueur quand il arrive (null : au milieu) ; degage(ax, az, bx, bz, y) : la part libre du chemin de a à b (0 à 1).
 */
export function jouerJongles({ scene, moi, gens, place, mission, ballon, balle = null, son, degage = () => 1, reduit = false, surEvenement }) {
  const corps = [moi, ...gens], n = corps.length, axe = Math.atan2(place.ux, place.uz);
  // le cercle tourne jusqu'à ce que la caméra, dans le dos du joueur et d'un côté, ait la rue devant elle et pas un mur
  const oeilDe = (A, c, d) => ({ x: place.x + Math.sin(A) * R + Math.sin(A + c) * d, z: place.z + Math.cos(A) * R + Math.cos(A + c) * d });
  const vueDe = (A, c) => { const o = oeilDe(A, c, 4.6); if (degage(o.x, o.z, place.x, place.z, 2) < 1) return 0; let v = c > 0 ? 0.6 : 0; for (const e of [-0.7, -0.45, -0.2, 0, 0.2, 0.45, 0.7]) { const a = Math.atan2(place.x - o.x, place.z - o.z) + e; v += Math.min(1, degage(o.x, o.z, o.x + Math.sin(a) * 60, o.z + Math.cos(a) * 60, 2.4) * 1.7); } return v; };
  let base = axe, cote = 0.55, mieux = -1; for (let k = 0; k < 12; k++) for (const c of [0.55, -0.55]) { const A = axe + (k * Math.PI) / 6, v = vueDe(A, c); if (v > mieux + 0.05) { mieux = v; base = A; cote = c; } }
  const J = creerJongles({
    but: mission.but, graine: 1 + Math.floor(Math.random() * 1e9), balle: balle && Math.hypot(balle.x - place.x, balle.z - place.z) < 5 ? { x: balle.x - place.x, y: balle.y, z: balle.z - place.z } : null,
    places: corps.map((c, k) => { const a = base + (k / n) * Math.PI * 2, q = c.racine; return { x: Math.sin(a) * R, z: Math.cos(a) * R, cap: a + Math.PI, taille: c.taille ?? 1, ici: { x: q.position.x - place.x, z: q.position.z - place.z, cap: q.rotation.y } }; }),
  });
  corps.forEach((c) => c.arreterPonctuel());

  // l'anneau : il se ferme là où la balle passera quand il faut appuyer, puis l'accompagne jusqu'au corps
  const anneau = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 56), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, depthTest: false })), eclat = new THREE.Mesh(anneau.geometry, anneau.material.clone()); anneau.renderOrder = eclat.renderOrder = 6; anneau.visible = eclat.visible = false; scene.add(anneau, eclat);
  const w = V(), q = new THREE.Quaternion(), oeil = V(), mire = V(), droite = V(), vise = V(), sons = [], fetes = []; let T = 0, vues = 0, eclatT = 1, gagne = -1, pan = 0;
  const bruit = (s, g) => { if (son) sons.push({ s, g, pan: borne(pan, -1, 1) * 0.5 }); };

  /** Ce que la règle vient de dire : un geste à jouer, un son, un mot pour la page. */
  function recevoir(dits) {
    for (const d of dits) {
      if (d.type === 'geste') { const c = corps[d.k], dur = c.clips[d.clip]?.duration ?? 1; c.jouer(d.clip, { fade: d.dans > 0.3 ? 0.14 : 0.09, impact: d.t, impactDans: d.dans, depuis: Math.max(0, d.t - d.dans * 1.6) / dur, surFin: () => { if (!fetes[d.k]) c.loco(0); } }); }
      else if (d.type === 'touche') { bruit(...BRUIT[d.geste]); surEvenement(d); }
      else if (d.type === 'leve') bruit('pousse', 0.3);
      else if (d.type === 'sol') { if (d.f > 1.2) bruit('rebond', borne(d.f / 12, 0.1, 0.6)); }
      else if (d.type === 'appui') { if (d.note) { eclatT = 0; eclat.position.copy(ballon.position); eclat.material.color.set(d.note === 'juste' ? '#ff7a3c' : '#ffffff'); } surEvenement(d); }
      else if (d.type === 'gagne') { gagne = T; surEvenement(d); }
      else if (d.type === 'tombe') surEvenement({ ...d, mot: d.cause === 'tot' ? 'Trop tôt' : 'Tombée' });
      else if (d.type !== 'pret') surEvenement(d);
    }
    if (sons.length) { son.jouer(sons); sons.length = 0; }
  }
  const allures = (c, v) => { if (c.occupe) return; if (v < 0.35) c.loco(0); else c.loco(v, { force: v < 1.9 && c.actions.marche ? 'marche' : v < 3.6 && c.actions.trot ? 'trot' : null }); };

  function filmer(dt, cam) {
    if (!vues) cam.getWorldDirection(vise).multiplyScalar(Math.hypot(cam.position.x - place.x, cam.position.z - place.z)).add(cam.position);
    const haut = cam.aspect < 1, d = haut ? 5.7 : 3.8, o = oeilDe(base, cote + (reduit ? 0 : Math.sin(T * 0.17) * 0.05), d), fov = haut ? 65 : 52, k = vues++ || !reduit ? 1 - Math.exp(-dt * 3.4) : 1;
    const a = Math.atan2(place.x - o.x, place.z - o.z), e = haut ? 0 : 0.75; // (en largeur, le cercle à gauche : les boutons sont à droite, le compte au milieu)
    oeil.set(o.x, haut ? 2.9 : 2.35, o.z); mire.set(place.x - Math.cos(a) * e, haut ? 1.45 : 1.42, place.z + Math.sin(a) * e); cam.position.lerp(oeil, k); cam.fov += (fov - cam.fov) * k; cam.up.set(0, 1, 0);
    // le regard glisse de la rue au cercle, sans à-coup
    vise.lerp(mire, k); cam.lookAt(vise);
  }

  return {
    type: 'jongles', regle: J,
    toucher(g = 'passe') { recevoir(J.toucher(g)); },
    avancer(dt, cam) {
      T += dt;
      const dits = J.avancer(dt), b = J.vue, a = J.attendu;
      corps.forEach((c, k) => { const p = J.corps[k]; c.racine.position.set(place.x + p.x, 0, place.z + p.z); c.racine.rotation.set(0, p.cap, 0); });
      ballon.position.set(place.x + b.x, b.y + DY, place.z + b.z); ballon.scale.setScalar(GROS); ballon.visible = true; w.set(J.balle.w.x, J.balle.w.y, J.balle.w.z); const vw = w.length(); if (vw > 1e-3) ballon.quaternion.premultiply(q.setFromAxisAngle(w.divideScalar(vw), (Math.min(vw, 45) * dt) / GROS));
      droite.set(1, 0, 0).applyQuaternion(cam.quaternion); pan = w.copy(ballon.position).sub(cam.position).dot(droite) / 3; recevoir(dits);
      if (gagne >= 0) corps.forEach((c, k) => { if (!fetes[k] && T - gagne > 0.35 + k * 0.13) { fetes[k] = true; c.boucle(FETES[k % 4]); } });
      corps.forEach((c, k) => { if (!fetes[k]) allures(c, J.corps[k].vitesse); c.update(dt); });
      // l'anneau
      anneau.visible = !!a && a.dans < AVANT && a.dans > -RETARD - 0.12; if (anneau.visible) { const r = Math.max(0, a.dans), pret = a.dans < 0.08; if (a.dans > 0) anneau.position.set(place.x + a.x, a.y + DY, place.z + a.z); else anneau.position.copy(ballon.position); anneau.quaternion.copy(cam.quaternion); anneau.scale.setScalar(0.19 + r * 0.95); anneau.material.opacity = 0.3 + 0.65 * (1 - r / AVANT); anneau.material.color.set(pret ? '#ff7a3c' : '#ffffff'); }
      eclat.visible = eclatT < 1; if (eclat.visible) { eclatT += dt / 0.28; eclat.quaternion.copy(cam.quaternion); eclat.scale.setScalar(0.19 + 0.34 * Math.sqrt(Math.min(1, eclatT))); eclat.material.opacity = 0.9 * Math.max(0, 1 - eclatT); }
      filmer(dt, cam);
    },
    finir() { scene.remove(anneau, eclat); anneau.geometry.dispose(); anneau.material.dispose(); eclat.material.dispose(); ballon.visible = false; corps.forEach((c) => { c.arreterPonctuel(); c.loco(0); }); },
  };
}
