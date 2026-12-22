// L'intérieur d'une boutique de la ville (22/12/2026, Sabri : « il marche et hop, il rentre dans la boutique ») : une salle
// blanche, des socles, un produit par socle ; on s'approche, on voit le prix, on achète avec ses pièces. Les produits sont
// dans objets.js. Le mur du fond (`marque`) est la place d'une marque partenaire.
import * as THREE from 'three';
import { toile } from './ville.js';
import { rayon } from './objets.js';
import { creerPersonnage } from '../personnage.js';
import { maillotPour } from '../maillot.js';
import './tenues.js';

const L = 6.4, P = 5.2, H = 3.6;
async function logo(couleur) { const t = await (await fetch('/jeu/plateau/logo-blanc.svg')).text(), i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t); await i.decode(); const [c, g] = toile(1024, Math.round((1024 * i.naturalHeight) / i.naturalWidth)); g.drawImage(i, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = couleur; g.fillRect(0, 0, c.width, c.height); return c; }
let modele = null;
/** Les pièces du footballeur au repos (maillot, crampons), pour les présenter seules. */
async function pieces() { modele ??= creerPersonnage({ modele: 'footballeur', tenue: 'marbre', packs: [] }).then((p) => { const r = {}; p.corps.updateMatrixWorld(true); p.corps.traverse((o) => { if (o.isSkinnedMesh) { if (/shoe/i.test(o.name)) r.crampons = o; if (/shirt/i.test(o.name)) r.maillot = o; } }); return r; }); return modele; }

/** Le maillot seul : la pièce du modèle porte aussi les avant-bras (|x| au-delà du bout de la manche), qu'on retire. */
function sansBras(g) {
  const r = g.clone(), p = g.attributes.position, ix = [], n = g.index ? g.index.count : p.count, v = (k) => (g.index ? g.index.getX(k) : k);
  for (let k = 0; k < n; k += 3) { const t = [v(k), v(k + 1), v(k + 2)]; if (Math.min(...t.map((i) => Math.abs(p.getX(i)))) < 0.366) ix.push(...t); }
  r.setIndex(ix); const vus = new Set(ix), b = new THREE.Box3(), q = new THREE.Vector3(); for (const i of vus) b.expandByPoint(q.fromBufferAttribute(p, i)); r.userData.boite = b; return r;
}

export async function creerBoutique(mission, { possede = [] } = {}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#efece6');
  const mat = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), boite = (x, y, z, l, h, p, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; scene.add(q); return q; };
  // le sol en béton ciré, les murs, le plafond et ses lignes de lumière
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(2 * L, 2 * P).rotateX(-Math.PI / 2), mat('#b9b4aa', 0.35)); sol.receiveShadow = true; scene.add(sol);
  const mur = mat('#f1eee8'), noir = mat('#141416', 0.6); boite(0, H / 2, P, 2 * L, H, 0.1, mur); boite(-L, H / 2, 0, 0.1, H, 2 * P, mur); boite(L, H / 2, 0, 0.1, H, 2 * P, mur); boite(-L / 2 - 1, H / 2, -P, L - 2, H, 0.1, noir); boite(L / 2 + 1, H / 2, -P, L - 2, H, 0.1, noir); boite(0, H - 0.4, -P, 4, 0.8, 0.1, noir); boite(0, H, 0, 2 * L, 0.05, 2 * P, mat('#e2ded6'));
  const tube = new THREE.MeshBasicMaterial({ color: '#ffffff' }); for (const x of [-3.6, 0, 3.6]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 2 * P - 1.4), tube); t.position.set(x, H - 0.08, 0); scene.add(t); }
  scene.add(new THREE.HemisphereLight('#ffffff', '#d2c6b4', 2.7)); const s = new THREE.DirectionalLight('#fff1da', 2.8); s.position.set(-3, 6, -4); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 20 }); s.shadow.normalBias = 0.03; scene.add(s);
  // la rue, au-dehors
  const [cr, gr] = toile(64, 128), deg = gr.createLinearGradient(0, 0, 0, 128); deg.addColorStop(0, '#bcd2e2'); deg.addColorStop(0.55, '#e8dfcf'); deg.addColorStop(0.56, '#8d8880'); deg.addColorStop(1, '#6f6b66'); gr.fillStyle = deg; gr.fillRect(0, 0, 64, 128); const tr = new THREE.CanvasTexture(cr); tr.colorSpace = THREE.SRGBColorSpace; const rue = new THREE.Mesh(new THREE.PlaneGeometry(4.2, H), new THREE.MeshBasicMaterial({ map: tr })); rue.position.set(0, H / 2, -P - 0.3); scene.add(rue);
  // le mur du fond : la marque
  const lg = await logo('#141416').catch(() => null); if (lg) { const t = new THREE.CanvasTexture(lg); t.colorSpace = THREE.SRGBColorSpace; const w = 2.6, m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * lg.height) / lg.width), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.set(0, 2.55, P - 0.07); m.rotation.y = Math.PI; scene.add(m); }
  const liste = rayon(mission.rayon).filter((o) => o.rayon === 'crampons' || o.serie).slice(0, 6), pcs = await pieces(), socles = [];
  for (const [k, o] of liste.entries()) {
    const col = k % 3, rang = Math.floor(k / 3), x = (col - 1) * 3.5, z = rang ? -0.9 : 2.5; boite(x, 0.42, z, 1.0, 0.84, 1.0, mat('#fbfaf7', 0.5));
    boite(x, 0.03, z, 1.18, 0.06, 1.18, noir); const g = new THREE.Group(); g.position.set(x, 0.84, z); scene.add(g);
    const src = o.rayon === 'crampons' ? pcs.crampons : pcs.maillot;
    if (src) {
      let m = mat(o.couleur ?? '#f4f3ee', 0.4, 0.04); if (o.rayon === 'maillot') { m = (await maillotPour(src, src.material, { tenue: o.tenue, peau: new THREE.Color('#3a3a3c'), numero: 27 }).catch(() => null)) ?? src.material; }
      else if (src.material.normalMap) m.normalMap = src.material.normalMap;
      // la pièce au repos, centrée sur le socle
      const geo = o.rayon === 'maillot' ? sansBras(src.geometry) : src.geometry.clone(); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeBoundingBox(); const b = geo.userData.boite ?? geo.boundingBox, c = b.getCenter(new THREE.Vector3()), haut = o.rayon === 'maillot' ? 0.86 : 0.44, d = b.max.y - b.min.y, e = o.rayon === 'maillot' ? haut / d : haut / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
      geo.translate(-c.x, -b.min.y, -c.z); const q = new THREE.Mesh(geo, m); q.scale.setScalar(e); q.position.y = o.rayon === 'maillot' ? 0.12 : 0.03; q.castShadow = true; g.add(q);
      if (o.rayon === 'maillot') { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), noir); t.position.y = 0.24; g.add(t); }
    }
    socles.push({ objet: o, x, z, tourne: g });
  }
  return {
    scene, socles, entree: { x: 0, z: -P + 2.6, cap: 0 }, sortie: { x: 0, z: -P + 0.3 },
    /** Garde le joueur dans la salle, hors des socles. */
    glisser(p) { p.x = Math.max(-L + 0.4, Math.min(L - 0.4, p.x)); p.z = Math.max(-P - 0.2, Math.min(P - 0.4, p.z)); if (p.z < -P + 0.4 && Math.abs(p.x) > 1.6) p.z = -P + 0.4; for (const q of socles) { const dx = p.x - q.x, dz = p.z - q.z; if (Math.abs(dx) < 0.85 && Math.abs(dz) < 0.85) { if (Math.abs(dx) > Math.abs(dz)) p.x = q.x + Math.sign(dx || 1) * 0.85; else p.z = q.z + Math.sign(dz || 1) * 0.85; } } },
    voir(p) { let b = null, d = 1.75; for (const q of socles) { const l = Math.hypot(p.x - q.x, p.z - q.z); if (l < d) { d = l; b = q.objet; } } return b; },
    avancer(dt) { for (const q of socles) q.tourne.rotation.y += dt * 0.5; },
    liberer() { scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); } }); },
  };
}
