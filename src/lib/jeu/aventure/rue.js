// La brésilienne, vue et jouée (22/12/2026). La règle est dans jongles.js, pur ; ici, les corps, la balle, la caméra. (Le un
// contre un est dans duel-vue.js.)
//
// Les touches sont celles du match, pour les apprendre : Passe (✕, D, le grand bouton), les gestes au stick droit (glisser
// sur le bouton, ou I J K L), Tir (○, Espace), Sprint (R2, Maj).
import * as THREE from 'three';
import { creerJongles } from './jongles.js';
import { creerBallon, RAYON } from './joueur.js';

const G = 9.81, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// le clip et le moment de l'impact (part du clip) de chaque touche ; la hauteur où la balle est prise
const TOUCHE = { passe: { clips: ['kickup', 'kickup_l'], y: 0.62, d: 0.5 }, genou: { clips: ['knee', 'knee_l'], y: 0.92, d: 0.36 }, tete: { clips: ['head_std'], y: 1.78, d: 0.16 }, poitrine: { clips: ['chest'], y: 1.34, d: 0.24 }, equilibre: { clips: ['stall', 'stall_l'], y: 0.4, d: 0.55 } };

/** La brésilienne : place { x, z, ux, uz } dans la ville ; moi et gens : des personnages. */
export function jouerJongles({ scene, moi, gens, place, mission, degage = () => 1, surEvenement }) {
  const J = creerJongles({ but: mission.but, graine: (Date.now() % 1e6) + 1 }), e = J.etat, balle = creerBallon(); scene.add(balle);
  // le cercle tourne jusqu'à ce que la caméra, dans le dos du joueur, ait la rue devant elle et pas un mur
  const vueDe = (A) => { const X = place.x + Math.sin(A + 0.27) * 6.4, Z = place.z + Math.cos(A + 0.27) * 6.4; if (degage(X, Z, place.x, place.z, 2) < 1) return 0; let n = 0; for (const e of [-0.7, -0.45, -0.2, 0, 0.2, 0.45, 0.7]) { const c = A + 0.27 + Math.PI + e; n += Math.min(1, degage(X, Z, X + Math.sin(c) * 60, Z + Math.cos(c) * 60, 2.4) * 1.7); } return n; };
  const axe = Math.atan2(place.ux, place.uz), base = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((k) => axe + (k * Math.PI) / 6).reduce((a, b) => (vueDe(b) > vueDe(a) + 0.05 ? b : a));
  const R = 2.35, corps = [moi, ...gens], n = corps.length, P = corps.map((_, k) => { const a = base + (k / n) * Math.PI * 2; return V(place.x + Math.sin(a) * R, 0, place.z + Math.cos(a) * R); });
  corps.forEach((c, k) => { c.racine.position.copy(P[k]); c.racine.rotation.set(0, Math.atan2(place.x - P[k].x, place.z - P[k].z), 0); c.arreterPonctuel(); c.loco(0); });
  const anneau = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, depthTest: false })); anneau.renderOrder = 6; scene.add(anneau);
  const de = V(), a = V(), pos = V(); let libre = null, repart = 0, prevu = null, gesteVers = 'passe', T = 0;
  /** Le point où le corps k touche la balle pour ce geste. */
  const point = (k, g, out) => { const t = TOUCHE[g], c = corps[k].racine; return out.set(c.position.x + Math.sin(c.rotation.y) * t.d, t.y, c.position.z + Math.cos(c.rotation.y) * t.d); };
  const jouer = (k, g, dans) => { const t = TOUCHE[g], c = corps[k], nom = t.clips.find((q) => c.clips[q]) ?? 'kickup'; c.jouer(nom, { fade: 0.08, impactDans: Math.max(0.06, dans), depuis: 0.12, surFin: () => c.loco(0) }); };
  const nouveau = () => { point(e.de, e.gesteDe ?? 'passe', de); gesteVers = e.vers === 0 ? 'passe' : gesteVers; point(e.vers, gesteVers, a); prevu = null; };
  const depart = () => { J.commencer(); e.gesteDe = 'passe'; libre = null; nouveau(); jouer(1, 'passe', 0.05); surEvenement({ type: 'depart' }); };
  const recu = (ev) => {
    if (!ev) return;
    if (ev.type === 'touche') { e.gesteDe = ev.geste; if (e.vers !== 0) { const q = ['passe', 'passe', 'genou', 'tete', 'poitrine']; gesteVers = q[(e.n * 7 + e.vers) % 5]; } point(ev.de, ev.geste, de); point(e.vers, e.vers === 0 ? 'passe' : gesteVers, a); prevu = null; if (ev.de === 0) jouer(0, ev.geste, 0.05); }
    if (ev.type === 'tombe') { libre = { v: V((Math.random() - 0.5) * 1.2, -1, (Math.random() - 0.5) * 1.2), t: 0 }; repart = 1.7; gens.forEach((g, k) => setTimeout(() => g.boucle('idle'), 200 * k)); }
    if (ev.type === 'gagne') { libre = { v: V(0, 5.5, 0), t: 0 }; corps.forEach((c, k) => setTimeout(() => c.boucle(['cheering', 'fist_pump', 'clapping', 'victory'][k % 4]), 150 + k * 130)); }
    surEvenement({ ...ev, n: e.n, style: J.style() });
  };
  depart();
  return {
    type: 'jongles', regle: J,
    /** Le stick droit ou un glissé : haut tête, bas équilibre, côtés poitrine et genou. */
    toucher(g = 'passe') { const ev = J.toucher(g); if (ev) recu(ev); },
    avancer(dt, cam) {
      T += dt; const ev = J.avancer(dt);
      if (e.phase === 'jeu') {
        // les autres préparent leur geste un peu avant que la balle arrive
        if (e.vers !== 0 && prevu === null && e.vol - e.t < 0.34) { prevu = gesteVers; jouer(e.vers, gesteVers, e.vol - e.t); }
        const u = Math.min(1.25, e.t / e.vol), h = (G * e.vol * e.vol) / 8; pos.lerpVectors(de, a, u); pos.y += 4 * h * u * (1 - u); if (u > 1) pos.y = Math.max(RAYON, pos.y);
        balle.position.copy(pos); balle.rotation.x += dt * 7; balle.rotation.z += dt * 2;
      } else if (libre) {
        libre.t += dt; libre.v.y -= G * dt; balle.position.addScaledVector(libre.v, dt); if (balle.position.y < RAYON) { balle.position.y = RAYON; libre.v.y = Math.abs(libre.v.y) * 0.55; libre.v.x *= 0.8; libre.v.z *= 0.8; }
        if (e.phase === 'tombe' && (repart -= dt) < 0) depart();
      }
      recu(ev);
      for (let k = 0; k < corps.length; k++) corps[k].update(dt);
      // l'anneau se referme sur la balle quand elle vient au joueur
      const vient = e.phase === 'jeu' && e.vers === 0; anneau.visible = vient && e.t > e.vol - 0.75;
      if (anneau.visible) { const r = Math.max(0, e.vol - e.t); anneau.position.copy(a); anneau.quaternion.copy(cam.quaternion); anneau.scale.setScalar(0.17 + r * 0.95); anneau.material.opacity = 0.35 + 0.6 * (1 - r / 0.75); anneau.material.color.set(Math.abs(e.t - e.vol) < 0.1 ? '#ff7a3c' : '#ffffff'); }
      // la caméra : dans le dos du joueur, un peu haute, elle tourne à peine
      const y = moi.racine.rotation.y + 0.42 + Math.sin(T * 0.17) * 0.08, d = 4.3; const c = V(moi.racine.position.x - Math.sin(y) * d, 2.55, moi.racine.position.z - Math.cos(y) * d);
      cam.position.lerp(c, 1 - Math.exp(-dt * 4)); cam.lookAt(place.x, 1.25, place.z);
    },
    finir() { scene.remove(balle, anneau); balle.geometry.dispose(); balle.material.dispose(); corps.forEach((c) => { c.arreterPonctuel(); c.loco(0); }); },
  };
}
