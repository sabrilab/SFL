// L'intérieur d'une boutique de la ville (22/12/2026, Sabri : « il marche et hop, il rentre dans la boutique ») : du béton,
// du chêne, un produit par socle ; on s'approche, on voit le prix, on achète avec ses pièces. Les murs de côté portent le
// reste de la collection. Les produits sont dans objets.js. Le mur du fond, noir et éclairé, est la place d'une marque
// partenaire.
import * as THREE from 'three';
import { toile, alea } from './matieres.js';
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

const texture = (c, rx = 1, ry = 1) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
/** Le sol : du béton ciré en grandes dalles, la lumière des tubes qui s'y couche, l'ombre douce au pied des socles et des murs. */
function solPeint(socles, tubes) {
  const e = 80, [c, g] = toile(2 * L * e, 2 * P * e), l = c.width, h = c.height, X = (x) => (x + L) * e, Z = (z) => (z + P) * e, r = alea(12); g.fillStyle = '#a39d93'; g.fillRect(0, 0, l, h);
  for (let k = 0; k < 260; k++) { const x = r() * l, y = r() * h, t = 30 + r() * 120, q = g.createRadialGradient(x, y, 0, x, y, t), v = r() < 0.5 ? '255,250,240' : '60,52,44'; q.addColorStop(0, `rgba(${v},.05)`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(x - t, y - t, 2 * t, 2 * t); }
  g.fillStyle = 'rgba(40,34,28,.22)'; for (let x = 1.6; x < 2 * L; x += 1.6) g.fillRect(x * e, 0, 1.5, h); for (let z = 1.6; z < 2 * P; z += 1.6) g.fillRect(0, z * e, l, 1.5);
  for (const x of tubes) { const q = g.createLinearGradient(X(x) - 74, 0, X(x) + 74, 0); q.addColorStop(0, 'rgba(255,252,244,0)'); q.addColorStop(0.5, 'rgba(255,252,244,.42)'); q.addColorStop(1, 'rgba(255,252,244,0)'); g.fillStyle = q; g.fillRect(X(x) - 74, 0, 148, h); }
  for (const [x, z] of socles) { const q = g.createRadialGradient(X(x), Z(z), 34, X(x), Z(z), 104); q.addColorStop(0, 'rgba(20,16,12,.62)'); q.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = q; g.fillRect(X(x) - 104, Z(z) - 104, 208, 208); }
  for (const [x0, y0, x1, y1] of [[0, 0, 90, 0], [l, 0, l - 90, 0], [0, h, 0, h - 90]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(24,18,12,.5)'); q.addColorStop(1, 'rgba(24,18,12,0)'); g.fillStyle = q; g.fillRect(0, 0, l, h); }
  return texture(c);
}
/** Le mur de chêne : des tasseaux verticaux, plus sombres en bas et sous le plafond. */
function chene() {
  const [c, g] = toile(1024, 768), r = alea(31), n = 32, w = 1024 / n;
  for (let k = 0; k < n; k++) { const v = 0.86 + r() * 0.24, a = [126, 90, 62].map((q) => Math.round(q * v)); g.fillStyle = `rgb(${a})`; g.fillRect(k * w, 0, w, 768); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '60,38,22' : '190,150,110'},${0.05 + r() * 0.07})`; g.fillRect(k * w + r() * w, 0, 0.8 + r() * 1.6, 768); } g.fillStyle = 'rgba(16,10,6,.86)'; g.fillRect(k * w, 0, 7, 768); g.fillStyle = 'rgba(255,226,190,.16)'; g.fillRect(k * w + 7, 0, 2, 768); }
  const q = g.createLinearGradient(0, 0, 0, 768); q.addColorStop(0, 'rgba(10,6,4,.55)'); q.addColorStop(0.25, 'rgba(10,6,4,0)'); q.addColorStop(0.7, 'rgba(10,6,4,.05)'); q.addColorStop(1, 'rgba(10,6,4,.6)'); g.fillStyle = q; g.fillRect(0, 0, 1024, 768); return c;
}

/** La paire : les deux chaussures du modèle, qui se tient jambes écartées, ramenées côte à côte. */
function paire(g) {
  const r = g.clone(), p = r.attributes.position; let a = Infinity; for (let i = 0; i < p.count; i++) a = Math.min(a, Math.abs(p.getX(i))); // (le bord intérieur)
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * (a - 0.012)); r.computeBoundingBox(); return r;
}

export async function creerBoutique(mission) {
  const scene = new THREE.Scene(), TUBES = [-3.6, 0, 3.6], places = [0, 1, 2, 3, 4, 5].map((k) => [((k % 3) - 1) * 3.5, k > 2 ? -0.9 : 2.5]); scene.background = new THREE.Color('#1a1714');
  const mat = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), boite = (x, y, z, l, h, p, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; scene.add(q); return q; };
  const plan = (l, h, m, x, y, z, ry = 0) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(l, h), m); q.position.set(x, y, z); q.rotation.y = ry; q.receiveShadow = true; scene.add(q); return q; };
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(2 * L, 2 * P).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: solPeint(places, TUBES), roughness: 0.42 })); sol.receiveShadow = true; scene.add(sol);
  const noir = mat('#141416', 0.6), bois = new THREE.MeshStandardMaterial({ map: texture(chene(), 3, 1), roughness: 0.62 }), craie = mat('#fbfaf7', 0.5);
  plan(2 * P, H, bois, -L, H / 2, 0, Math.PI / 2); plan(2 * P, H, bois, L, H / 2, 0, -Math.PI / 2); boite(-L / 2 - 1, H / 2, -P, L - 2, H, 0.1, noir); boite(L / 2 + 1, H / 2, -P, L - 2, H, 0.1, noir); boite(0, H - 0.4, -P, 4, 0.8, 0.1, noir);
  boite(0, H + 0.02, 0, 2 * L, 0.05, 2 * P, mat('#26221f', 0.95));
  const tube = new THREE.MeshBasicMaterial({ color: '#fffaf0' }); for (const x of TUBES) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 2 * P - 1.4), tube); t.position.set(x, H - 0.08, 0); scene.add(t); }
  scene.add(new THREE.HemisphereLight('#fff6e8', '#8d7a66', 1.7)); const s = new THREE.DirectionalLight('#fff1da', 1.9); s.position.set(-1.6, 7, -3); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 20 }); s.shadow.normalBias = 0.03; s.shadow.radius = 5; scene.add(s);
  // la rue, au-dehors
  const [cr, gr] = toile(64, 128), deg = gr.createLinearGradient(0, 0, 0, 128); deg.addColorStop(0, '#bcd2e2'); deg.addColorStop(0.55, '#e8dfcf'); deg.addColorStop(0.56, '#8d8880'); deg.addColorStop(1, '#6f6b66'); gr.fillStyle = deg; gr.fillRect(0, 0, 64, 128); const tr = new THREE.CanvasTexture(cr); tr.colorSpace = THREE.SRGBColorSpace; const rue = new THREE.Mesh(new THREE.PlaneGeometry(4.2, H), new THREE.MeshBasicMaterial({ map: tr })); rue.position.set(0, H / 2, -P - 0.3); scene.add(rue);
  // le mur du fond : la marque, en lumière sur le noir, et le nom de la collection
  const collection = rayon(mission.rayon).find((o) => o.serie)?.serie; { const [c, g] = toile(2048, 576), q = g.createRadialGradient(1024, 190, 30, 1024, 190, 900); q.addColorStop(0, '#4a443d'); q.addColorStop(0.5, '#25211e'); q.addColorStop(1, '#141210'); g.fillStyle = q; g.fillRect(0, 0, 2048, 576);
    const lg = await logo('#ffffff').catch(() => null); if (lg) { const w = 560, h = (w * lg.height) / lg.width; g.shadowColor = 'rgba(255,240,215,.75)'; g.shadowBlur = 46; g.drawImage(lg, 1024 - w / 2, 168 - h / 2, w, h); g.shadowBlur = 0; }
    if (collection) { g.fillStyle = '#ffffff'; g.font = '700 46px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(collection, 1024, 296); }
    plan(2 * L, H, new THREE.MeshBasicMaterial({ map: texture(c) }), 0, H / 2, P, Math.PI); }
  const liste = rayon(mission.rayon).filter((o) => o.rayon === 'crampons' || o.serie).slice(0, 6), pcs = await pieces(), socles = [];
  for (const [k, o] of liste.entries()) {
    const col = k % 3, rang = Math.floor(k / 3), x = (col - 1) * 3.5, z = rang ? -0.9 : 2.5; boite(x, 0.42, z, 1.0, 0.84, 1.0, craie);
    boite(x, 0.03, z, 1.18, 0.06, 1.18, noir); const g = new THREE.Group(); g.position.set(x, 0.84, z); scene.add(g);
    const src = o.rayon === 'crampons' ? pcs.crampons : pcs.maillot;
    if (src) {
      let m = mat(o.couleur ?? '#f4f3ee', 0.4, 0.04); if (o.rayon === 'maillot') { m = (await maillotPour(src, src.material, { tenue: o.tenue, peau: new THREE.Color('#3a3a3c'), numero: 27 }).catch(() => null)) ?? src.material; }
      else if (src.material.normalMap) m.normalMap = src.material.normalMap;
      // la pièce au repos, centrée sur le socle
      const geo = o.rayon === 'maillot' ? sansBras(src.geometry) : paire(src.geometry); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeBoundingBox(); const b = geo.userData.boite ?? geo.boundingBox, c = b.getCenter(new THREE.Vector3()), haut = o.rayon === 'maillot' ? 0.86 : 0.46, d = b.max.y - b.min.y, e = o.rayon === 'maillot' ? haut / d : haut / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
      geo.translate(-c.x, -b.min.y, -c.z); const q = new THREE.Mesh(geo, m); q.scale.setScalar(e); q.position.y = o.rayon === 'maillot' ? 0.12 : 0.03; q.castShadow = true; g.add(q);
      if (o.rayon === 'maillot') { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), noir); t.position.y = 0.24; g.add(t); }
    }
    socles.push({ objet: o, x, z, tourne: g });
  }
  await garnir();
  /** Les murs de côté : deux étagères de crampons éclairées, ou un portant de maillots. */
  async function garnir() {
    const src = mission.rayon === 'crampons' ? pcs.crampons : pcs.maillot; if (!src) return; const lumiere = new THREE.MeshBasicMaterial({ color: '#ffe9c4' }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), HAUT = new THREE.Vector3(0, 1, 0), long = 2 * P - 2.2;
    // la lumière sur le chêne : elle part de l'étagère vers le haut, du portant vers le bas, et s'éteint aux deux bouts
    const [cl, gl] = toile(256, 128), d = gl.createLinearGradient(0, mission.rayon === 'crampons' ? 128 : 0, 0, mission.rayon === 'crampons' ? 0 : 128); d.addColorStop(0, 'rgba(255,226,178,.72)'); d.addColorStop(0.45, 'rgba(255,226,178,.22)'); d.addColorStop(1, 'rgba(255,226,178,0)'); gl.fillStyle = d; gl.fillRect(0, 0, 256, 128);
    { const f = gl.createLinearGradient(0, 0, 256, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.08, '#000'); f.addColorStop(0.92, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); gl.globalCompositeOperation = 'destination-in'; gl.fillStyle = f; gl.fillRect(0, 0, 256, 128); } const halo = new THREE.MeshBasicMaterial({ map: texture(cl), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const maillots = mission.rayon !== 'crampons', geo = maillots ? sansBras(src.geometry) : paire(src.geometry); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeBoundingBox(); const b = geo.userData.boite ?? geo.boundingBox, c = b.getCenter(new THREE.Vector3());
    for (const cote of [-1, 1]) for (const y of maillots ? [2.28] : [1.05, 1.75]) {
      if (maillots) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, long, 10).rotateX(Math.PI / 2), noir); t.position.set(cote * (L - 0.42), y, 0); scene.add(t); plan(long, 1.5, halo, cote * (L - 0.02), 1.6, 0, -cote * Math.PI / 2); }
      else { boite(cote * (L - 0.2), y, 0, 0.4, 0.035, long, noir); const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, long), lumiere); t.position.set(cote * (L - 0.39), y - 0.026, 0); scene.add(t); plan(long, 0.62, halo, cote * (L - 0.02), y + 0.33, 0, -cote * Math.PI / 2); }
    }
    if (maillots) { // un portant par côté : les maillots de la collection, épaule contre épaule
      geo.translate(-c.x, -b.max.y, -c.z); const e = 0.86 / (b.max.y - b.min.y), n = 14, parTenue = new Map(); for (let k = 0; k < n * 2; k++) { const o = liste[k % liste.length]; if (!parTenue.has(o)) parTenue.set(o, []); parTenue.get(o).push(k); }
      for (const [o, l] of parTenue) { const m = (await maillotPour(src, src.material, { tenue: o.tenue, peau: new THREE.Color('#3a3a3c'), numero: 27 }).catch(() => null)) ?? src.material, im = new THREE.InstancedMesh(geo, m, l.length); l.forEach((k, i) => { const cote = k < n ? -1 : 1, z = -long / 2 + 0.2 + ((k % n) * (long - 0.4)) / (n - 1); M.compose(new THREE.Vector3(cote * (L - 0.42), 2.2, z), q.setFromAxisAngle(HAUT, Math.PI + Math.sin(k * 7.3) * 0.12), new THREE.Vector3(e * 0.62, e, e)); im.setMatrixAt(i, M); }); im.frustumCulled = false; scene.add(im); }
      return;
    }
    geo.translate(-c.x, -b.min.y, -c.z); const e = 0.3 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z), n = 8, m = mat('#ffffff', 0.4, 0.04); if (src.material.normalMap) m.normalMap = src.material.normalMap;
    const im = new THREE.InstancedMesh(geo, m, n * 4); let i = 0; for (const cote of [-1, 1]) for (const y of [1.05, 1.75]) for (let k = 0; k < n; k++) { M.compose(new THREE.Vector3(cote * (L - 0.2), y + 0.02, -long / 2 + 0.35 + (k * (long - 0.7)) / (n - 1)), q.setFromAxisAngle(HAUT, -cote * (Math.PI / 2 + 0.35)), new THREE.Vector3(e, e, e)); im.setMatrixAt(i, M); im.setColorAt(i, new THREE.Color(liste[(k + (y > 1.5 ? 3 : 0)) % liste.length].couleur)); i++; } im.frustumCulled = false; scene.add(im);
  }
  return {
    scene, socles, entree: { x: 0, z: -P + 2.6, cap: 0 }, sortie: { x: 0, z: -P + 0.3 },
    /** Garde le joueur dans la salle, hors des socles. */
    glisser(p) { p.x = Math.max(-L + 1, Math.min(L - 1, p.x)); p.z = Math.max(-P - 0.2, Math.min(P - 0.4, p.z)); if (p.z < -P + 0.4 && Math.abs(p.x) > 1.6) p.z = -P + 0.4; for (const q of socles) { const dx = p.x - q.x, dz = p.z - q.z; if (Math.abs(dx) < 0.85 && Math.abs(dz) < 0.85) { if (Math.abs(dx) > Math.abs(dz)) p.x = q.x + Math.sign(dx || 1) * 0.85; else p.z = q.z + Math.sign(dz || 1) * 0.85; } } },
    voir(p) { let b = null, d = 1.75; for (const q of socles) { const l = Math.hypot(p.x - q.x, p.z - q.z); if (l < d) { d = l; b = q.objet; } } return b; },
    avancer(dt) { for (const q of socles) q.tourne.rotation.y += dt * 0.5; },
    liberer() { scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); } }); },
  };
}
