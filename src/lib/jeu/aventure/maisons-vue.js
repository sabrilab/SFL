// Les maisons où l'on entre, à l'écran (22/12/2026, Ilyes : « rends des maisons accessibles, qu'on puisse rentrer dedans »).
//
// On ne change jamais de scène : la rue et la pièce sont dessinées dans la même image, l'une à travers la porte de l'autre.
//   l'œil est dans la rue   la pièce d'abord, là où est sa porte à l'écran ; puis la ville, où une vitre invisible, posée dans
//                           l'ouverture, garde ces pixels-là (elle n'écrit que la profondeur) : ce qui passe devant la porte
//                           passe devant la pièce ;
//   l'œil est dans la pièce la ville d'abord, coupée au nu de la façade, là où sont la porte et la fenêtre ; puis la pièce.
// Le corps du joueur est dessiné des deux côtés quand il est dans l'embrasure : sa lumière glisse de celle de la rue à celle
// de la pièce (pieces/sondes.js), on ne voit pas de couture.
//
// Une porte est fermée tant que sa pièce n'est pas prête ou qu'on est loin (un seul maillage pour tous les battants) ; elle
// s'efface quand on approche. Une boutique est une maison comme une autre, avec une baie de 4 m : sa devanture (devantures.js)
// montre de loin une image de l'intérieur, ses portes coulissent, et ce qui s'y vend est posé par boutique.js. Les encadrements
// des maisons : portes.js. Les murs percés : seuils.js. Les plans : pieces/.
import * as THREE from 'three';
import { BASE } from './matieres.js';
import { chargerPiece, habiller, oublierPieces } from './pieces/matiere.js';
import { ajuster, cube, lireSondes } from './pieces/sondes.js';
import { JOUR, battantDe, cadreDe, matierePortes, plaques } from './portes.js';
import { creerPieds } from './lumiere.js';
import { versPorte } from './seuils.js';
import { creerVueTresors } from './tresors-vue.js';
import { garnir } from './boutique.js';
import { BAIE } from './pieces/magasins.js';

const PRES = { maison: 30, boutique: 55 }, LOIN = 1.18, HABILLE = 120, EXPO = 1.2; // m : la porte s'ouvre (elle se referme un peu plus loin) ; la pièce est montée ; l'exposition d'un intérieur
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), doux = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, clarte = (r, v, b) => 0.3 * r + 0.59 * v + 0.11 * b, { PI } = Math;
const DEUX = [1, 1, 1].map(() => 0), tirage = (id) => { let h = 7; for (const c of id) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h; };

/** reste(q) : ce qu'il y a encore à trouver chez q (collection.js). */
export function creerVueMaisons({ renderer, scene, U, monde, fin = false, reduit = false, reste = () => ({ endroits: [], tresor: null }) }) {
  const MAX = fin ? 3 : 2, piece = new THREE.Scene(), ciel = new THREE.HemisphereLight(), jour = new THREE.DirectionalLight(), pieds = creerPieds(4); piece.fog = scene.fog;
  // (les mêmes lumières que la rue, en nombre et en ombres : le corps y garde ses programmes)
  jour.castShadow = true; jour.shadow.mapSize.setScalar(fin ? 1024 : 512); Object.assign(jour.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 0.3, far: 9 }); jour.shadow.bias = -0.0009; jour.shadow.normalBias = 0.03; piece.add(ciel, jour, jour.target, pieds.mesh);
  const matCadre = matierePortes(U), matBattant = matierePortes(U, { fondu: true }), tresors = creerVueTresors({ reduit, reste });
  // les vitres de profondeur ; contre l'œil, elles passent devant tout (elles ne sont jamais coupées par le plan proche)
  const vitre = ({ l, h }) => new THREE.PlaneGeometry(l, h).translate(0, h / 2, 0.004), gVitre = vitre(JOUR), gBaie = vitre(BAIE), vitres = Array.from({ length: MAX }, () => { const m = new THREE.Mesh(gVitre, new THREE.ShaderMaterial({ colorWrite: false, uniforms: { uColle: { value: 0 } }, vertexShader: 'uniform float uColle; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); if (uColle > .5) gl_Position.z = -gl_Position.w; }', fragmentShader: 'void main() { gl_FragColor = vec4(0.); }' })); m.renderOrder = -1000; m.frustumCulled = false; m.visible = false; m.name = 'vitre'; scene.add(m); return m; });
  let ville = null, lieux = [], groupe = null, cadres = null, battants = null, aFondu = null, sondes = null, no = 0, file = null, actifs = [], dansQui = null, part = 0, relire = 0, fini = false;
  const corps = { q: null, x: 0, y: 0, z: 0 }, L = { x: 0, z: 0 }, V = new THREE.Vector3(), W = new THREE.Vector3(), C = cube(), O = { haut: [0, 0, 0], bas: [0, 0, 0], dir: [0, 1, 0], couleur: [0, 0, 0] };

  // ── monter, démonter ──
  /** Pose les portes d'une ville (v : monterVille ; l : les lieux de maisons.js) dans son groupe. */
  function charger(v, l) {
    vider(); ville = v; lieux = l; no++; for (const q of l) Object.assign(q, { k: -1, fondu: 1, voulu: false, soleil: 0, vue: null, ouvert: false });
    const maisons = l.filter((q) => q.genre === 'maison'), n = maisons.length; if (!n) return; groupe = new THREE.Group(); groupe.name = 'portes';
    cadres = new THREE.InstancedMesh(cadreDe(monde), matCadre, n); battants = new THREE.InstancedMesh(battantDe(monde).clone(), matBattant, n); aFondu = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1); aFondu.setUsage(THREE.DynamicDrawUsage); battants.geometry.setAttribute('aFondu', aFondu);
    const M = new THREE.Matrix4(), K = new THREE.Color(); maisons.forEach((q, k) => { q.k = k; q.no = String(1 + (tirage(q.id) % (monde === 'rio' ? 640 : 188))); if (monde === 'tokyo') q.no = `${1 + (tirage(q.id) % 6)}-${1 + (tirage(q.id) % 23)}`; M.makeRotationY(Math.atan2(q.nx, q.nz)).setPosition(q.x, 0, q.z); for (const m of [cadres, battants]) { m.setMatrixAt(k, M); m.setColorAt(k, K.set(q.couleurs.porte)); } });
    for (const m of [cadres, battants]) { m.frustumCulled = false; m.receiveShadow = true; m.layers.enable(1); groupe.add(m); } cadres.castShadow = true; const p = plaques(monde, maisons, U); p.layers.enable(1); groupe.add(p); v.groupe.add(groupe);
  }
  function vider() {
    for (const q of lieux) deshabiller(q); lieux = []; actifs = []; dansQui = null; corps.q = null; for (const m of vitres) m.visible = false;
    if (groupe) { groupe.removeFromParent(); groupe.traverse((o) => { if (o.isInstancedMesh) { if (o === battants) o.geometry.dispose(); o.dispose(); } else if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); } groupe = cadres = battants = aFondu = ville = null; no++;
  }
  function deshabiller(q) { if (!q.vue) return; q.ouvert = false; tresors.demonter(q); q.rayons?.liberer(); q.rayons = null; q.vue.groupe.removeFromParent(); q.vue.liberer(); q.vue = null; }
  /** Monte la pièce de q : ses murs, ses meubles, à sa place dans le monde. Une à la fois. */
  async function monter(q) {
    const moi = no; sondes ??= fetch(`${BASE}pieces.json`).then((r) => r.json()).catch((e) => { sondes = null; throw e; }); const [P, S] = await Promise.all([chargerPiece(q.plan), sondes]); if (fini || moi !== no || q.vue) return;
    P.lire ??= lireSondes(P.atelier, S[q.plan].sondes); for (const t of [P.tT, P.tC]) if (!t.userData.pose) { t.userData.pose = true; renderer.initTexture(t); }
    const h = habiller(P, { m: q.m, couleurs: q.couleurs }), g = new THREE.Group(); g.add(h.mesh); g.position.set(ville.o.x + q.x, 0, ville.o.z + q.z); g.rotation.y = Math.atan2(q.nx, q.nz); g.visible = false; piece.add(g); g.updateMatrixWorld(true);
    Object.assign(q, { cadre: P.atelier.cadre, genes: P.atelier.genes, atelier: P.atelier }); q.vue = { ...h, groupe: g, lire: P.lire }; if (q.genre === 'boutique') q.rayons = garnir(q, g, { reduit }); else tresors.monter(q, g);
  }
  function approvisionner() {
    if (file || !lieux.length) return; let b = null; for (const q of lieux) if (!q.vue && !q.rate && q.d < HABILLE && (!b || q.d < b.d)) b = q;
    if (b) file = monter(b).catch(() => { b.rate = true; }).finally(() => { file = null; }); else for (const q of lieux) if (q.vue && q.d > HABILLE * 1.6 && q !== corps.q && q !== dansQui) deshabiller(q);
  }

  // ── la lumière d'une pièce ──
  /** Le soleil arrive-t-il jusqu'à cette porte ? (les maisons d'en face le cachent) De 0 à 1. */
  function soleilSur(q) {
    const S = U.uSoleil.value, l = Math.hypot(S.x, S.z) || 1e-4; if (S.y < 0.02 || S.x * q.nx + S.z * q.nz < 0.02) return 0; const tx = S.x / l, tz = S.z / l, p = S.y / l; let n = 0;
    for (const h of [0.6, 1.3, 2]) { let ok = 1; for (let d = 1; d < 90 && h + d * p < 60; d += 1.5) if (ville.solide.hauteur(q.x + q.nx * 0.2 + tx * d, q.z + q.nz * 0.2 + tz * d) > h + d * p) { ok = 0; break; } n += ok / 3; } return n;
  }
  /** L'heure qu'il est, vue de cette pièce : le jour qui entre, le soleil, les lampes. expo : l'exposition de l'image. */
  function eclairer(q, A, expo, cam) {
    const k = EXPO / expo, Z = U.uZenith.value, H = U.uHorizon.value, S = U.uSoleil.value, X = U.uCSoleil.value, u = q.vue.U, j = 4.1 * k * (1 - 0.5 * A.nuit), a = A.allume, c = V.set(0, 0, 0).addScaledVector(Z, 0.3).addScaledVector(H, 0.7), g = clarte(c.x, c.y, c.z);
    u.uJour.value.set((c.x + g) / 2, (c.y + g) / 2, (c.z + g) / 2).multiplyScalar(j); u.uCiel.value.copy(u.uJour.value).multiplyScalar(0.65); u.uSol.value.copy(u.uJour.value).multiplyScalar(0.25); u.uSol.value.x += 0.09 * a * k; u.uSol.value.y += 0.065 * a * k; u.uSol.value.z += 0.04 * a * k;
    u.uForceL.value = (q.genre === 'boutique' ? 1 : 0.55 + 0.45 * a) * k; /* (une boutique est toujours allumée) */ u.uRayon.value.set((S.x * q.nz - S.z * q.nx) * q.m, S.y, S.x * q.nx + S.z * q.nz); u.uCRayon.value.copy(X).multiplyScalar(EXPO * q.soleil * (1 - A.nuit) * k);
    versPorte(q, cam.position.x - ville.o.x, cam.position.z - ville.o.z, L); u.uOeil.value.set(L.x, cam.position.y, L.z); tresors.eclairer(q, cam); q.rayons?.eclairer(cam);
  }
  /** Ce qui éclaire le corps : dans la rue, le ciel et le soleil ; en entrant, de plus en plus la pièce. */
  function eclairerLui(q, A, soleil, hemi) {
    const u = q.vue.U, k = doux(0, 1.2, -corps.z), e = q.cadre.porte.e; ajuster(q.vue.lire(corps.x, corps.z, u.uJour.value.toArray(DEUX), u.uForceL.value, C), O);
    // (debout dans le rayon qui entre par la porte ou la fenêtre)
    const R = u.uRayon.value; let s = 0; if (R.z > 0.03) { const t = (-e - corps.z) / R.z, x = corps.x + R.x * t, y = 1.15 + R.y * t; if (t > 0) for (const o of q.cadre.trous) s = Math.max(s, doux(-0.1, 0.12, Math.min(x - o.x0, o.x1 - x)) * doux(-0.1, 0.12, Math.min(y - o.y0, o.y1 - y))); }
    const X = u.uCRayon.value, l0 = clarte(...O.couleur), l1 = clarte(X.x, X.y, X.z) * s; V.fromArray(O.dir).multiplyScalar(l0 + 1e-4).addScaledVector(R, l1); const x = V.x * q.m, z = V.z; V.set(x * q.nz + z * q.nx, V.y, -x * q.nx + z * q.nz).normalize();
    W.copy(U.uSoleil.value).multiplyScalar(1 - k).addScaledVector(V, k); if (W.lengthSq() < 0.05) W.copy(V); W.normalize(); jour.target.position.set(corps.X, 0.85 + corps.y, corps.Z); jour.position.copy(jour.target.position).addScaledVector(W, 4.5); jour.intensity = 1; ciel.intensity = 1; const dehors = (1 - k) * Math.max(q.soleil, 0) * soleil.intensity;
    jour.color.setRGB(...[0, 1, 2].map((i) => soleil.color.toArray(DEUX)[i] * dehors + (O.couleur[i] + X.getComponent(i) * s) * PI * k)); ciel.color.setRGB(...[0, 1, 2].map((i) => hemi.color.toArray(DEUX)[i] * hemi.intensity * (1 - k) + O.haut[i] * PI * k)); ciel.groundColor.setRGB(...[0, 1, 2].map((i) => hemi.groundColor.toArray(DEUX)[i] * hemi.intensity * (1 - k) + O.bas[i] * PI * k));
    return k;
  }

  /**
   * Une image. (x, y, z) : le joueur, dans le monde ; ici : le lieu où il est (seuils.dedans) ; oeil : celui où est la caméra
   * (seuils.oeil) ; A : l'instant (temps.js). Rend l'exposition voulue (expo) et la part de l'intérieur dans l'image (part).
   */
  function maj(dt, { x, y, z, ici = null, oeil = null, cam, A, soleil, hemi, bas = true }) {
    dansQui = oeil; part = borne(part + (oeil ? 1 : -1) * (dt / 0.8), 0, 1); const p = part * part * (3 - 2 * part), expo = A.expo + (EXPO - A.expo) * p; if (!lieux.length || !ville?.o) return { expo, part: p };
    const X = x - ville.o.x, Z = z - ville.o.z; for (const q of lieux) q.d = Math.hypot(q.x - X, q.z - Z); approvisionner();
    // les plus proches ont leur porte ouverte, avec un peu de mémoire ; dans une pièce, il n'y a qu'elle
    const garde = ici ?? oeil; actifs = garde ? [garde] : !bas ? [] : lieux.filter((q) => q.vue && q.d < PRES[q.genre] * (q.voulu ? LOIN : 1)).sort((a, b) => a.d - b.d).slice(0, MAX); let change = false;
    for (const q of lieux) { q.voulu = actifs.includes(q); const f = borne(q.fondu + (q.voulu ? -1 : 1) * (dt / 0.6), 0, 1); if (f !== q.fondu) { q.fondu = f; if (q.k >= 0) { aFondu.setX(q.k, f); change = true; } } q.ouvert = !!q.vue && (q === garde || q.fondu < 0.5); if (q.devanture) { q.devanture.fondre(f, EXPO / expo); q.devanture.maj(dt, X, Z, q.ouvert); } } if (change) aFondu.needsUpdate = true;
    if ((relire -= dt) <= 0) { relire = 0.7; for (const q of lieux) if (q.d < 60) q.lumiere = soleilSur(q); } for (const q of actifs) { q.soleil += ((q.lumiere ?? 0) - q.soleil) * (1 - Math.exp(-dt * 3)); q.rayons?.avancer(dt); eclairer(q, A, expo, cam); const lui = q.vue.U.uLui.value; if (q === ici) { versPorte(q, X, Z, L); lui.set(L.x, y + 1.35, L.z, 1); } else lui.w = 0; }
    // le corps : dans quelle pièce, ou dans quelle embrasure
    corps.q = null; const c = ici ?? actifs.find((q) => { versPorte(q, X, Z, L); return Math.abs(L.x) < 1 && L.z < 0.6 && L.z > -0.1; }); if (c && y < 2) { versPorte(c, X, Z, L); Object.assign(corps, { q: c, x: L.x, z: L.z, y, X: x, Z: z }); corps.k = eclairerLui(c, A, soleil, hemi); }
    return { expo, part: p };
  }

  // ── dessiner ──
  const rect = { x: 0, y: 0, l: 0, h: 0 };
  /** Le rectangle de l'écran que couvrent ces ouvertures ({ x0, x1, y0, y1 }, à la profondeur z de la porte de q) ; null : aucune n'est devant. */
  function surEcran(q, trous, z, cam, w, h) {
    let a = 1, b = 1, c = -1, d = -1, devant = false, derriere = false; for (const t of trous) for (const [x, y] of [[t.x0, t.y0], [t.x1, t.y0], [t.x1, t.y1], [t.x0, t.y1]]) { const m = x * q.m; V.set(ville.o.x + q.x + m * q.nz + z * q.nx, y, ville.o.z + q.z - m * q.nx + z * q.nz).applyMatrix4(cam.matrixWorldInverse); if (V.z > -cam.near) { derriere = true; continue; } devant = true; V.applyMatrix4(cam.projectionMatrix); a = Math.min(a, V.x); c = Math.max(c, V.x); b = Math.min(b, V.y); d = Math.max(d, V.y); }
    if (!devant) return null; if (derriere) { a = b = -1; c = d = 1; } a = Math.max(-1, a); b = Math.max(-1, b); c = Math.min(1, c); d = Math.min(1, d); if (a >= c || b >= d) return null;
    rect.x = Math.max(0, Math.floor((a * 0.5 + 0.5) * w) - 1); rect.y = Math.max(0, Math.floor((b * 0.5 + 0.5) * h) - 1); rect.l = Math.min(w, Math.ceil((c * 0.5 + 0.5) * w) + 1) - rect.x; rect.h = Math.min(h, Math.ceil((d * 0.5 + 0.5) * h) + 1) - rect.y; return rect;
  }
  const trou = ({ l, h }) => [{ x0: -l / 2, x1: l / 2, y0: 0, y1: h }], PORTE = trou(JOUR), VITRINE = trou(BAIE), rue = new THREE.PerspectiveCamera(), plan = new THREE.Plane(), P4 = new THREE.Vector4(), Q4 = new THREE.Vector4();
  /** L'œil de la rue, vu de la pièce : la même vue, mais rien n'est dessiné en deçà de la façade (le plan proche est couché dessus). */
  function coucher(q, cam) {
    rue.matrixWorld.copy(cam.matrixWorld); rue.matrixWorldInverse.copy(cam.matrixWorldInverse); rue.projectionMatrix.copy(cam.projectionMatrix); rue.position.copy(cam.position); rue.quaternion.copy(cam.quaternion); rue.near = cam.near; rue.far = cam.far; rue.matrixAutoUpdate = rue.matrixWorldAutoUpdate = false; versPorte(q, cam.position.x - ville.o.x, cam.position.z - ville.o.z, L);
    if (L.z < -0.06) { const z = -0.03; plan.setFromNormalAndCoplanarPoint(V.set(q.nx, 0, q.nz), W.set(ville.o.x + q.x + z * q.nx, 0, ville.o.z + q.z + z * q.nz)).applyMatrix4(cam.matrixWorldInverse); const e = rue.projectionMatrix.elements; P4.set(plan.normal.x, plan.normal.y, plan.normal.z, plan.constant); Q4.set((Math.sign(P4.x) + e[8]) / e[0], (Math.sign(P4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); P4.multiplyScalar(2 / P4.dot(Q4)); e[2] = P4.x; e[6] = P4.y; e[10] = P4.z + 1; e[14] = P4.w; }
    rue.projectionMatrixInverse.copy(rue.projectionMatrix).invert(); return rue;
  }
  /** La pièce de q, seule, avec le corps s'il y est (lui : ses maillages). */
  function dessinerPiece(q, cam, lui) {
    const avec = corps.q === q && corps.z < 0.6, ombres = renderer.shadowMap.autoUpdate, pres = U.aPres.value, loin = U.aOmbre.value; q.vue.groupe.visible = true; pieds.mesh.visible = avec; if (avec) for (const o of lui) piece.children.push(o); const k = avec ? corps.k : 1; U.aPres.value = pres * (1 - k); U.aOmbre.value = loin * (1 - k);
    renderer.shadowMap.autoUpdate = ombres && avec; renderer.render(piece, cam); renderer.shadowMap.autoUpdate = ombres; U.aPres.value = pres; U.aOmbre.value = loin; if (avec) piece.children.length -= lui.length; q.vue.groupe.visible = false;
  }
  const cadrer = (cible, r) => { cible.scissorTest = !!r; if (r) cible.scissor.set(r.x, r.y, r.l, r.h); else cible.scissor.set(0, 0, cible.width, cible.height); renderer.setRenderTarget(cible); };
  /** L'image entière, dans la cible. lui : les maillages du joueur (son corps, son ballon). cam est à jour (matrices). */
  function dessiner(cible, cam, lui) {
    const auto = renderer.autoClear, w = cible.width, h = cible.height, caches = []; cam.updateMatrixWorld(); tresors.hauteur(h);
    // (entré pour de bon, il n'est plus dans la rue)
    const cacher = () => { if (corps.q && corps.z < -0.6) for (const o of lui) if (o.visible) { o.visible = false; caches.push(o); } }, montrer = () => { for (const o of caches) o.visible = true; caches.length = 0; };
    if (dansQui?.vue) {
      cadrer(cible, null); renderer.autoClear = false; renderer.clear(); versPorte(dansQui, cam.position.x - ville.o.x, cam.position.z - ville.o.z, L); const e = dansQui.cadre.porte.e, r = L.z > -e - 0.05 ? { x: 0, y: 0, l: w, h } : surEcran(dansQui, dansQui.cadre.trous, -e, cam, w, h); etat.rue = !!r;
      if (r) { cadrer(cible, r); cacher(); renderer.render(scene, coucher(dansQui, cam)); montrer(); cadrer(cible, null); renderer.clearDepth(); } dessinerPiece(dansQui, cam, lui);
    } else {
      etat.rue = true; const l = []; for (const q of actifs) { if (q.fondu > 0.999 || !q.vue) continue; versPorte(q, cam.position.x - ville.o.x, cam.position.z - ville.o.z, L); if (L.z <= 0) continue; const r = surEcran(q, q.cadre.baie ? VITRINE : PORTE, 0, cam, w, h); if (r) l.push({ q, z: L.z, x: L.x, d: Math.hypot(L.x, L.z), r: { ...r } }); }
      if (!l.length) { cadrer(cible, null); renderer.autoClear = true; renderer.render(scene, cam); } else {
        cadrer(cible, null); renderer.autoClear = false; renderer.clear(); l.sort((a, b) => b.d - a.d);
        l.forEach(({ q, r, z, x }, k) => { cadrer(cible, r); if (k) renderer.clearDepth(); dessinerPiece(q, cam, lui); const m = vitres[k], baie = !!q.cadre.baie; m.geometry = baie ? gBaie : gVitre; m.position.set(ville.o.x + q.x, 0, ville.o.z + q.z); m.rotation.y = Math.atan2(q.nx, q.nz); m.updateMatrixWorld(); m.material.uniforms.uColle.value = (baie ? z < 0.12 && Math.abs(x) < 2.1 : z < 0.35 && Math.abs(x) < 0.9) ? 1 : 0; m.visible = true; });
        cadrer(cible, null); renderer.clearDepth(); cacher(); renderer.render(scene, cam); montrer(); for (const m of vitres) m.visible = false;
      }
    }
    renderer.autoClear = auto;
  }
  const etat = { rue: true };
  return {
    charger, vider, maj, dessiner, etat, get lieux() { return lieux; }, get actifs() { return actifs; }, get corps() { return corps; }, get dansQui() { return dansQui; }, piece, tresors,
    /** Les taches sous lui, dans la pièce. */
    pieds: (gens, force) => pieds.maj(gens, force),
    /** L'œil est-il tout près d'une porte ouverte ? (son plan proche s'avance alors) */
    seuil(cam) { for (const q of actifs) { versPorte(q, cam.position.x - ville.o.x, cam.position.z - ville.o.z, L); if (Math.abs(L.x) < (q.cadre.baie ? 2.4 : 1.2) && L.z > -1 && L.z < 1.1) return true; } return false; },
    /** Prépare tout ce qui peut l'être avant d'arriver : le programme des pièces, leurs images. */
    async chauffer(cam) { const q = lieux.find((k) => k.vue); if (!q) return; q.vue.groupe.visible = true; await renderer.compileAsync(piece, cam).catch(() => {}); if (q.vue) q.vue.groupe.visible = false; },
    liberer() { fini = true; vider(); tresors.liberer(); matCadre.dispose(); matBattant.dispose(); gVitre.dispose(); gBaie.dispose(); for (const m of vitres) { m.material.dispose(); m.removeFromParent(); } pieds.liberer(); jour.shadow.map?.dispose(); oublierPieces(); },
  };
}
