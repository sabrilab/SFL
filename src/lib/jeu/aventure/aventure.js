// Le mode histoire de Bola 27 (22/12/2026, Ilyes et Sabri, à la voix : « on tomberait comme dans Fortnite, sur une map où
// on est projeté du ciel, et on doit se diriger vers […] les cartes des matchs […] survoler cette map le temps de sa chute
// […] il tomberait dans une ville carrément faite en 3D […] comme GTA […] des villes comme Roubaix, Marcq-en-Barœul »).
//
// Une seule scène, de 7 500 m d'altitude au trottoir :
//   chute   on tombe au-dessus de la métropole ; le stick dévie, une carte touchée devient la cible (sans rien toucher, on
//           va vers la prochaine mission de l'histoire) ; la ville de la cible se monte pendant ce temps ;
//   voile   à 210 m, la voile s'ouvre ;
//   sol     on marche, on court, on sprinte en poussant la balle ; une frappe tenue puis lâchée emmène le joueur là où le
//           ballon tombe (balade.js, le moteur des matchs) ; à côté d'une mission, le bouton d'action la lance ;
//           les gens de la ville sont autour de lui (passants.js) ;
//   chez    une porte ouverte, on entre (seuils.js) : on fouille, on prend l'objet du coin (collection.js) ;
//   rue     une petite mission se joue sur place (rue.js), ceux qui passent font le cercle ;
//   boutique on entre à pied, on achète (boutique.js).
// Une grosse mission (cinq contre cinq) rend la main à la page : surMission, puis le match (match.js) dans son décor.
//
// Le repère est celui de geo.js (la métropole en mètres). Rien ici ne parle au réseau, hors les fichiers du jeu.
// La page (src/app/jouer/histoire.tsx) dessine les commandes, les cartes et les textes ; elle lit `vue` à chaque image.
import * as THREE from 'three';
import { creerSol } from './sol.js';
import { monterVille } from './ville.js';
import { toile } from './matieres.js';
import { creerLumiere, appliquer, eclairerCorps, creerPres, creerOmbreLoin, creerReflet, creerPieds } from './lumiere.js';
import { creerMeteo } from './meteo.js';
import { creerTemps, ambiance, DEPARTS_TEMPS, NOMS_TEMPS } from './temps.js';
import { VILLES, villesDe } from './geo.js';
import { creerVoute, creerNuages, creerVent, creerColonne, creerVoile, NUAGES_Y } from './ciel.js';
import { creerJoueur, creerBallon, POSES } from './joueur.js';
import { creerBalade } from './balade.js';
import { creerVueBalade } from './balade-vue.js';
import { creerPassants } from './passants.js';
import { creerVuePassants } from './passants-vue.js';
import { chargerMesuresUrl } from '../sim/clips.js';
import { creerSon } from '../rendu/son.js';
import { creerImage } from '../rendu/image.js';
import { MISSIONS as TOUTES, estRue } from './missions.js';
import { placer, atterrir } from './places.js';
import { jouerJongles, jouerDuel } from './rue.js';
import { creerBoutique } from './boutique.js';
import { creerSeuils, versPorte, versVille } from './seuils.js';
import { ouvrir } from './maisons.js';
import { creerVueMaisons } from './maisons-vue.js';
import { photographier } from './tresors-vue.js';
import { reste } from './collection.js';
import { jourDe } from './artefacts.js';
import { objet } from './objets.js';
import { auFeminin } from './tenues.js';
import { hasard, tirerApparence } from '../tete-pate.js';

// d'où l'on tombe : à côté des villes, assez haut pour voir toute la région
const DEPARTS = { nord: { x: 1300, y: 7500, z: -900 }, rio: { x: 2600, y: 6400, z: 2300 }, tokyo: { x: 2300, y: 6400, z: 1900 } }, VOILE_Y = 210;
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a)), vers = (a, b, dt, v) => a + (b - a) * (1 - Math.exp(-dt * v)), borne = (v, a, b) => Math.max(a, Math.min(b, v));
// ce que portent les gens de la rue : des pulls en décembre à Roubaix et à Tokyo, des maillots à Rio
const PULLS = ['rue_gris', 'rue_rouge', 'rue_marine', 'rue_creme', 'rue_vert', 'rue_moutarde', 'rue_noir'], TENUES_RUE = { nord: PULLS, tokyo: PULLS, rio: ['br', 'blancs', 'br2', 'ng', 'ci', 'noirs'] };

// le temps qu'il fait dans chaque monde : il continue d'une visite à l'autre, tant que la page est ouverte
const TEMPS = {}, CHUTES = {};

export async function creerAventure(boite, { apparence = null, progression, monde = 'nord', depart = null, tempsVoulu = null, reduit = false, fin = false, surEtat = () => {}, surMission = () => {}, surFinRue = () => {}, surProgres = () => {}, surFouille = () => null } = {}) {
  const DEPART = DEPARTS[monde], MISSIONS = TOUTES.filter((m) => m.monde === monde), villes = villesDe(monde);
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }), toileEl = renderer.domElement;
  let dpr = Math.min(window.devicePixelRatio || 1, fin ? 2 : 1.6); renderer.setPixelRatio(dpr); toileEl.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'; boite.append(toileEl);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.3, 40000); scene.fog = new THREE.Fog('#d9dcd8', 400, 4000);
  // la lumière du moment : l'heure et la météo (temps.js), posées sur toutes les matières (lumiere.js)
  const temps = (TEMPS[monde] ??= creerTemps({ monde, graine: Date.now() % 1e6 })), U = creerLumiere(); const reveil = () => { const l = DEPARTS_TEMPS[monde], n = (CHUTES[monde] = (CHUTES[monde] ?? -1) + 1); temps.regler(...l[n % l.length]); }; let A = null;
  if (NOMS_TEMPS[tempsVoulu]) { temps.regler(...NOMS_TEMPS[tempsVoulu]); temps.T.vitesse = 0; } else if (!depart || !(monde in CHUTES)) reveil();
  const hemi = new THREE.HemisphereLight(), soleil = new THREE.DirectionalLight(); scene.add(hemi, soleil, soleil.target); hemi.layers.enable(1); soleil.layers.enable(1);
  const OMBRE = fin ? 46 : 30, RECUL = 210; soleil.castShadow = true; soleil.shadow.mapSize.setScalar(fin ? 2048 : 1024); Object.assign(soleil.shadow.camera, { left: -OMBRE, right: OMBRE, top: OMBRE, bottom: -OMBRE, near: 1, far: 430 }); soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.06;
  const voute = creerVoute(U), sol = creerSol(monde, U), vent = creerVent(), nuages = creerNuages(DEPART.x, DEPART.z, fin ? 90 : 60, U), meteo = creerMeteo(U, { monde, fin, reduit }); scene.add(voute.mesh, sol.mesh, vent.mesh, nuages.mesh, meteo.groupe);
  // ce qui suit le joueur : la lumière des lampes autour de lui, les longues ombres, ce que montrent les flaques
  const pres = creerPres(renderer, U), ombreLoin = creerOmbreLoin(renderer, U, { taille: fin ? 2048 : 1024, demi: fin ? 260 : 190 }), reflet = creerReflet(renderer, U, { largeur: fin ? 720 : 400 }); let qualite = 2; // (2 : tout ; 1 : sans reflets ; 0 : sans lueurs)
  // l'image finie : la même que celle des matchs (rendu/image.js), réglée sur l'heure
  const image = creerImage(renderer, { msaa: fin ? 4 : 0, lissage: !fin }); let gradue = '';
  /** dedans : la part de l'intérieur dans l'image, de 0 (la rue) à 1 (une pièce). */
  function graduer(nuit, gris, dedans) { const k = `${nuit.toFixed(2)}|${gris.toFixed(2)}|${dedans.toFixed(2)}`; if (k === gradue) return; gradue = k; const m = (a, b) => a + (b - a) * nuit, p = (a, b) => a + (b - a) * dedans; image.regler({ halo: p(m(0.46, 0.85), 0.4), seuil: p(m(1.3, 1.05), 1.2), contraste: p(m(0.42, 0.3), 0.2), couleur: p(m(0.16 - 0.1 * gris, 0.1), 0.16), froid: [p(m(0.99, 0.955), 1), p(m(0.997, 0.99), 1), p(m(1.02, 1.07), 1)], chaud: [p(1.03, 1.01), 1.0, p(0.965, 0.99)], vignette: 0.16, nettete: 0.3 }); }

  let prog = progression, fini = false, phase = depart ? 'sol' : 'chute', cible = null, proche = null, T = 0, ville = null, monteEnCours = null, jeu = null, boutique = null, dansBoutique = null, message = null, charge = 0, pause = false;
  const porte = () => ({ tenue: objet(prog.porte.maillot)?.tenue ?? 'noirs', crampons: objet(prog.porte.crampons)?.couleur ?? '#1b1b1e' });
  surProgres(0.05);
  const monApparence = apparence ?? tirerApparence(hasard(27)); const eclaire = (p) => { eclairerCorps(p.racine, U); const c = p.chausser; if (c) p.chausser = (x) => { c(x); eclairerCorps(p.racine, U); }; return p; }, monCorps = () => creerJoueur({ apparence: monApparence, ...porte(), teteFine: fin, packs: ['player', 'player2', 'player3', 'player4', 'celeb'] }).then(eclaire); let [moi, voile] = await Promise.all([monCorps(), creerVoile(), sol.metro().then(() => surProgres(0.4)), chargerMesuresUrl()]);
  surProgres(0.7); scene.add(moi.racine); const ballon = eclaire({ racine: creerBallon() }).racine, pieds = creerPieds(), auxPieds = []; scene.add(ballon, pieds.mesh); moi.racine.add(voile); voile.position.set(0, 5.5, 0);
  // la balade : la ville (une par ville montée) et la boutique ; à l'écran, le même corps, animé comme dans un match
  const vueB = creerVueBalade({ scene, ballon, reduit }), son = creerSon({ reduit }); let balade = null, balLa = null; vueB.habiller(moi); vueB.rendre();
  // les gens de la ville : ceux de la ville montée (foule), et leurs corps, gardés d'une ville à l'autre
  const vueP = creerVuePassants({ scene, monde, eclaire }); let foule = null, seme = null;
  // les maisons où l'on entre (maisons.js) : leurs portes, leurs pièces (maisons-vue.js) ; la ville percée de ces portes (seuils.js)
  const vueM = creerVueMaisons({ renderer, scene, U, monde, fin, reduit, reste: (q) => reste(prog, q, jourDe(), q.atelier.fouilles.map((f) => f.id)) }); let seuils = null, jour = { expo: 1, part: 0 };
  // les photos des environs arrivent pendant la chute, la plus utile d'abord
  villes.reduce((p, n) => p.then(() => (fini ? null : sol.autour(n))), Promise.resolve()).catch(() => {});

  // ── les missions : leur colonne de lumière, leur place exacte une fois la ville montée ──
  const missions = MISSIONS.map((m) => { const v = VILLES[m.ville], c = creerColonne(m.or ? '#ffce6a' : m.type === 'boutique' ? '#9fd6ff' : estRue(m) ? '#ffffff' : '#ff8a4c', m.or, U); const loc = { x: v.x + (m.lon - v.lon) * v.kx, z: v.z - (m.lat - v.lat) * 111240 }; c.position.set(loc.x, 0, loc.z); scene.add(c); return { m, x: loc.x, z: loc.z, colonne: c, place: null, gens: null, vu: { id: m.id, x: 0, y: 0, d: 0, e: 0, on: false } }; });
  const parId = new Map(missions.map((q) => [q.m.id, q]));
  /** La prochaine mission de l'histoire : la première, dans l'ordre, qui n'est pas faite (hors boutiques). */
  const prochaine = () => missions.find((q) => q.m.type !== 'boutique' && !prog.faites[q.m.id]) ?? parId.get('finale') ?? missions[0];

  const etat = () => surEtat({ phase, cible: cible?.m.id ?? null, proche: proche?.m.id ?? null, ville: ville?.nom ?? null, message, jeu: jeu ? jeu.vue : null, dedans: seuils?.dedans ? { id: seuils.dedans.id, genre: seuils.dedans.genre, plan: seuils.dedans.plan, action: geste ? null : aPortee && { type: aPortee.type, id: aPortee.id } } : null, boutique: dansBoutique ? { mission: boutique.m.id, objet: boutique.proche?.id ?? null } : null, charge, pause, ballon: balade?.main ?? 'pied', geste: balade?.etat ?? 'libre' });
  const dire = (t) => { message = t; etat(); };

  // ── le corps : position dans la métropole, vitesse, cap ──
  const pos = new THREE.Vector3(DEPART.x, DEPART.y, DEPART.z), vit = new THREE.Vector3(), corps = { cap: 0, vy: 0, auSol: false, roulis: 0, tangage: 0, saut: 0, lancer: 0 };
  const vueCam = { a: Math.PI, b: 0.26, manuel: 0, d: 4.4, pos: new THREE.Vector3(), regard: new THREE.Vector3(), sec: 0 };
  const cmd = { x: 0, y: 0, cx: 0, cy: 0, sprint: false, saut: false, piquer: false, geste: null, passe: false, tir: false };
  const villeProche = (x, z) => villes.reduce((a, b) => (Math.hypot(VILLES[a].x - x, VILLES[a].z - z) < Math.hypot(VILLES[b].x - x, VILLES[b].z - z) ? a : b));

  // ── la ville : montée quand on sait où l'on va ──
  async function charger(nom) {
    if (ville?.nom === nom || monteEnCours === nom) return; monteEnCours = nom; charge = 0; const vieille = ville;
    if (vieille) { ville = balade = foule = seuils = null; vueM.vider(); pres.vider(); ombreLoin.vider(); for (const q of missions) { q.place = null; oublierGens(q); } scene.remove(vieille.groupe); vieille.liberer(); sol.uniformes.aVille.value = 0; }
    let P = null; const v = await monterVille(nom, sol, { fin, surProgres: (p) => { charge = p; }, maisons: (d) => ouvrir(nom, monde, { ...d, places: P }), preparer: (d) => { const v0 = VILLES[nom]; P = placer(nom, d); for (const q of missions) if (P[q.m.id]) q.place = { ...P[q.m.id], X: v0.x + P[q.m.id].x, Z: v0.z + P[q.m.id].z }; return [...Object.entries(P).map(([id, p]) => ({ ...p, id })), ...Object.values(P).map((p) => ({ ...atterrir(p, d), r: 3.2, sol: true }))]; } });
    if (fini || monteEnCours !== nom) { v.liberer(); return; }
    panneau.v = v; for (const q of missions) if (q.place) { q.x = q.place.X; q.z = q.place.Z; q.colonne.position.set(q.x, 0, q.z); v.groupe.add((q.enseigne = q.place.porte ? devanture(q.m, q.place.porte) : panneau(q))); }
    scene.add(v.groupe); ville = v; v.o = VILLES[nom]; monteEnCours = null; vueM.charger(v, v.maisons); seuils = creerSeuils(v.solide, v.maisons); pres.charger({ geos: v.geos, origine: v.o, lampes: v.lampes, taches: v.taches }); ombreLoin.charger(v.ombres, v.o);
    const cibles = missions.filter((q) => q.place).map((q) => { const p = atterrir(q.place, v); return { id: q.m.id, x: q.x, z: q.z, px: v.o.x + p.x, pz: v.o.z + p.z }; }); balade = creerBalade(seuils, { ox: v.o.x, oz: v.o.z, demi: v.o.demi, places: () => cibles, rue: (x, z) => v.rue(x, z, 4), reduit });
    foule = creerPassants(v.donnees.routes, v.solide, { ox: v.o.x, oz: v.o.z, nombre: fin ? 22 : 14, places: missions.filter((q) => q.place).map((q) => ({ x: q.x, z: q.z, r: q.place.r })) }); { const q = cibles.find((k) => k.id === cible?.m.id) ?? cibles[0]; if (q) foule.semer(q.px, q.pz); } etat();
  }
  /** La devanture d'une boutique ou d'une salle : l'enseigne, la vitrine éclairée, la porte ouverte. */
  function devanture(m, f) {
    const g = new THREE.Group(), l = 6, [c, x] = toile(1024, 640), or = m.salle; x.fillStyle = '#111113'; x.fillRect(0, 0, 1024, 640);
    const d = x.createLinearGradient(0, 150, 0, 640); d.addColorStop(0, or ? '#3a3f46' : '#fff3da'); d.addColorStop(1, or ? '#1d2024' : '#d9b98a'); x.fillStyle = d; for (const [a, w] of or ? [[380, 264]] : [[34, 330], [660, 330]]) x.fillRect(a, 176, w, 420); x.fillStyle = or ? '#0c0c0d' : '#2a2622'; x.fillRect(394, 176, 236, 464);
    if (!or) { x.fillStyle = '#fff8ea'; x.fillRect(406, 188, 212, 452); x.fillStyle = 'rgba(30,24,18,.75)'; for (const a of [90, 200, 310, 716, 826, 936]) { x.fillRect(a - 26, 470, 52, 126); x.beginPath(); x.ellipse(a, 452, 40, 15, -0.2, 0, 7); x.fill(); } }
    x.fillStyle = '#ffffff'; x.font = '700 92px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(or ? 'SALLE DUBLY' : m.titre.toUpperCase(), 512, 84);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const p = new THREE.Mesh(new THREE.BoxGeometry(l, 3.75, 0.3), [0, 1, 2, 3].map(() => new THREE.MeshLambertMaterial({ color: '#111113' })).concat(new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 }), new THREE.MeshLambertMaterial({ color: '#111113' })));
    p.position.y = 1.875; g.add(p); g.position.set(f.x + f.nx * 0.12, 0, f.z + f.nz * 0.12); g.rotation.y = Math.atan2(f.nx, f.nz); return g;
  }

  /** Le panneau du lieu, au bord de la place, tourné vers celui qui arrive. */
  function panneau(q) {
    const [c, x] = toile(1024, 256), or = q.m.or; x.fillStyle = or ? '#c9a24a' : '#111113'; x.fillRect(0, 0, 1024, 256); x.fillStyle = or ? '#17130a' : '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let t = 128; do { x.font = `800 ${t}px Inter, Arial, sans-serif`; t -= 6; } while (x.measureText(q.m.lieu).width > 920); x.fillText(q.m.lieu, 512, 134);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const noir = new THREE.MeshLambertMaterial({ color: '#1b1c1f' }), face = new THREE.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.25 }), g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.06), [noir, noir, noir, noir, face, face]); p.position.y = 2.35; p.castShadow = true; g.add(p); for (const a of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.65, 8), noir); m.position.set(a * 1.23, 1.32, 0); m.castShadow = true; g.add(m); }
    const P = q.place, a = atterrir(P, { donnees: panneau.v.donnees, solide: panneau.v.solide }), dx = P.x - a.x, dz = P.z - a.z, l = Math.hypot(dx, dz) || 1, r = q.m.type === 'duel' ? 7 : 3.6; let px = P.x + (dx / l) * r - (dz / l) * 1.6, pz = P.z + (dz / l) * r + (dx / l) * 1.6;
    if (panneau.v.solide.hauteur(px, pz)) { px = P.x - (dz / l) * 3; pz = P.z + (dx / l) * 3; } g.position.set(px, 0, pz); g.rotation.y = Math.atan2(-dx, -dz); return g;
  }

  // ── les gens d'une mission : trois qui jonglent, un qui attend son duel, l'équipe au bord du terrain ──
  function amenerGens(q) {
    if (q.gens || !q.place || q.m.type === 'boutique') return; const n = q.m.type === 'jongles' ? 3 : q.m.type === 'duel' ? 1 : 3, r = hasard(q.m.id.length * 977 + q.m.lon * 1e5); q.gens = []; const lot = q.gens;
    for (let k = 0; k < n; k++) (async () => {
      const elles = q.m.equipe === 'feminine', a = tirerApparence(r); if (elles) auFeminin(a, k);
      const tenue = q.m.type === 'match' ? (k === 2 ? 'blancs' : 'noirs') : TENUES_RUE[monde][Math.floor(r() * 7 + k) % TENUES_RUE[monde].length];
      const p = eclaire(await creerJoueur({ apparence: a, tenue, numero: 2 + k, packs: ['player', 'player2', 'celeb', 'public'], teteFine: false })); if (fini || q.gens !== lot) { p.liberer(); return; }
      const t = (k / n) * Math.PI * 2 + 0.6, d = q.m.type === 'jongles' ? 2.3 : 1.5; p.racine.position.set(q.place.X + Math.sin(t) * d, 0, q.place.Z + Math.cos(t) * d); p.racine.rotation.y = q.m.type === 'jongles' ? t + Math.PI : t; p.repos = ['s_attend', 's_pose', 's_ennui'][k % 3]; p.boucle(p.repos); p.mixer.update(r() * 5); scene.add(p.racine); lot.push(p);
    })().catch(() => {});
  }
  function oublierGens(q) { if (!q.gens) return; for (const p of q.gens) { scene.remove(p.racine); p.liberer(); } q.gens = null; }

  // ── se poser, marcher ──
  const local = () => ({ x: pos.x - ville.o.x, z: pos.z - ville.o.z });
  /** Le voilà là, debout, la balle au pied (elan : la vitesse à laquelle il arrive, m/s). */
  function poserLa(x, z, cap, y = 0, elan = 0) { seuils.oublier(); geste = null; vueB.fouille = null; balade.poser(x, z, cap, y); balade.j.v.x = Math.sin(cap) * elan; balade.j.v.z = Math.cos(cap) * elan; vueB.reprendre(); pos.set(x, y, z); vit.set(0, 0, 0); corps.cap = cap; corps.roulis = corps.tangage = 0; phase = 'sol'; }
  function poserAuSol(q) { const p = atterrir(q.place, ville), x = ville.o.x + p.x, z = ville.o.z + p.z; poserLa(x, z, Math.atan2(q.x - x, q.z - z)); vueCam.a = corps.cap; }

  function chute(dt) {
    const h = pos.y, manuel = Math.hypot(cmd.x, cmd.y) > 0.15, vy = phase === 'voile' ? -(5.5 + h * 0.125) * (cmd.piquer ? 1.9 : 1) : -(74 + h * 0.055) * (cmd.piquer ? 1.7 : 1);
    if (!cible) cible = prochaine();
    corps.vy = vers(corps.vy, vy, dt, phase === 'voile' ? 1.9 : 1.2); const max = Math.abs(corps.vy) * (phase === 'voile' ? 1.15 : 1.35) + 5; let vx = 0, vz = 0;
    if (manuel) { // le stick, vu de la caméra ; la cible devient la carte la plus proche du point de chute
      const s = Math.sin(vueCam.a), c = Math.cos(vueCam.a); vx = (s * cmd.y - c * cmd.x) * max; vz = (c * cmd.y + s * cmd.x) * max;
      const t = h / Math.abs(corps.vy) * 1.5, X = pos.x + vit.x * t * 0.6, Z = pos.z + vit.z * t * 0.6; let b = null, d = 1e9; for (const q of missions) { const l = Math.hypot(q.x - X, q.z - Z); if (l < d) { d = l; b = q; } } if (b && b !== cible) { cible = b; etat(); }
    } else { // le guidage : droit vers la cible, juste ce qu'il faut pour y être à l'ouverture de la voile
      const but = phase === 'voile' && cible.place && ville ? (cible.pose ??= atterrir(cible.place, ville)) : null, gx = but ? ville.o.x + but.x : cible.x, gz = but ? ville.o.z + but.z : cible.z, dx = gx - pos.x, dz = gz - pos.z, d = Math.hypot(dx, dz), reste = phase === 'voile' ? Math.max(1.2, h / 14) : Math.max(1.5, 18.2 * Math.log((74 + h * 0.055) / 85)), v = Math.min(max, (d / reste) * 1.15); if (d > 1) { vx = (dx / d) * v; vz = (dz / d) * v; }
    }
    vit.x = vers(vit.x, vx, dt, phase === 'voile' ? 1.6 : 1.1); vit.z = vers(vit.z, vz, dt, phase === 'voile' ? 1.6 : 1.1); pos.x += vit.x * dt; pos.z += vit.z * dt; pos.y += corps.vy * dt;
    const but = VILLES[villeProche(pos.x, pos.z)], bord = but.demi - 60; if (h < 2600) { const k = 1 - Math.exp(-dt * (h < 900 ? 2.4 : 0.8)); pos.x += (borne(pos.x, but.x - bord, but.x + bord) - pos.x) * k; pos.z += (borne(pos.z, but.z - bord, but.z + bord) - pos.z) * k; }
    if (h < 6900) charger(cible.m.ville);
    // sans la ville, on ne se pose pas : la chute ralentit au-dessus des nuages bas
    if (!ville && h < 900) { pos.y = Math.max(pos.y, 620); }
    const vh = Math.hypot(vit.x, vit.z); if (vh > 3) corps.cap += angle(Math.atan2(vit.x, vit.z) - corps.cap) * (1 - Math.exp(-dt * 1.6));
    if (vueCam.manuel <= 0) vueCam.a += angle(Math.atan2(cible.x - pos.x, cible.z - pos.z) - vueCam.a) * (1 - Math.exp(-dt * (Math.hypot(cible.x - pos.x, cible.z - pos.z) > 40 ? 0.9 : 0)));
    { const m = phase === 'voile' ? 0.3 : 0.6; corps.roulis = vers(corps.roulis, borne(-angle(Math.atan2(vit.x, vit.z) - corps.cap) * 0.6 + cmd.x * -0.35, -m, m), dt, 3); }
    if (phase === 'chute' && h < VOILE_Y && ville) { phase = 'voile'; voile.visible = true; voile.scale.setScalar(0.05); etat(); }
    if (phase === 'voile') { const s = Math.min(1, voile.scale.x + dt * 1.7); voile.scale.setScalar(s); const l = local(), sous = ville.solide.hauteur(l.x, l.z); if (pos.y <= sous + 0.05) { voile.visible = false; poserLa(pos.x, pos.z, corps.cap, sous, Math.min(4, 2 + vh * 0.2)); son.jouer([{ s: 'chute', g: 0.3, pan: 0 }]); applaudir(); etat(); return; } }
    // la pose
    moi.update(0); const k = vh / Math.max(20, max), pique = phase === 'chute' && cmd.piquer; corps.tangage = vers(corps.tangage, phase === 'voile' ? 0.12 : pique ? 2.35 : 1.42 + k * 0.32, dt, 2.6);
    moi.poser((phase === 'voile' ? POSES.voile : pique ? POSES.pique : POSES.chute)(T, corps.roulis * 2, k), 1 - Math.exp(-dt * 7));
    moi.racine.rotation.order = 'YXZ'; moi.racine.rotation.set(corps.tangage, corps.cap, corps.roulis);
  }

  /** Au sol et en vol : la balade avance (balade.js), puis se montre (balade-vue.js). */
  function marcher(dt) {
    const B = dansBoutique ? balLa : balade, s = Math.sin(vueCam.a), c = Math.cos(vueCam.a), l = Math.min(1, Math.hypot(cmd.x, cmd.y)), rue = !dansBoutique && !chez; // (chez les gens, on marche)
    if (geste) tendre(dt, B); else if (l < 0.12) B.commander(s, c, 0, false); else B.commander((s * cmd.y - c * cmd.x) / l, (c * cmd.y + s * cmd.x) / l, ((l - 0.12) / 0.88) * (chez ? 0.6 : 1), cmd.sprint && rue);
    if (cmd.saut && rue) B.sauter(); cmd.saut = false; if (B.charge) B.montrer(s, c); B.avancer(dt); entendre(B); vueB.maj(B, dt, cam, dpr);
    const I = vueB.I, k = B.main + B.etat; pos.set(I.x, I.y, I.z); vit.set(B.j.v.x, 0, B.j.v.z); corps.cap = I.cap; corps.auSol = B.auSol; const la = dansBoutique ? null : seuils.dedans; if (k !== faitB || la !== chez) { faitB = k; if (la !== chez) { chez = la; if (la) vueM.tresors.regler(la); else geste = null; } etat(); } if (!dansBoutique) { porter(); chercher(); trouver(dt); }
  }
  let faitB = '', chez = null, sousLeBras = false; const L0 = { x: 0, z: 0 };
  /** On n'entre pas chez les gens en dribblant : devant une porte ouverte, la balle passe sous le bras ; dans la rue, elle revient au pied. */
  function porter() {
    let q = chez, entre = !!q; if (!q) for (const p of vueM.actifs) { versPorte(p, pos.x - ville.o.x, pos.z - ville.o.z, L0); if (p.ouvert && Math.abs(L0.x) < 1.1 && L0.z < 1.8 && L0.z > -0.4) { q = p; entre = vit.x * p.nx + vit.z * p.nz < -0.4; break; } } vueCam.entre = entre;
    if (entre && balade.main === 'pied') sousLeBras = balade.ballon('main') === 'main'; else if (!q && sousLeBras && balade.etat === 'libre') { if (balade.main === 'main') balade.ballon('pied'); sousLeBras = false; }
  }

  // ── chez les gens : fouiller, prendre ──
  let aPortee = null, geste = null; const P0 = { x: 0, z: 0 }, P1 = { x: 0, z: 0 }, main = new THREE.Vector3(), coeur = new THREE.Vector3();
  /** Ce qu'on peut prendre d'ici : le plus proche, de préférence devant soi. */
  function chercher() {
    let b = null, n = 1e9; const q = chez, vu = q && !geste ? vueM.tresors.vues.get(q) : null;
    if (vu && q.vue) {
      const X = pos.x - ville.o.x, Z = pos.z - ville.o.z; versPorte(q, X, Z, P0); versPorte(q, X + Math.sin(corps.cap), Z + Math.cos(corps.cap), P1); const ux = P1.x - P0.x, uz = P1.z - P0.z, F = q.atelier.fouilles;
      const essayer = (type, id, x, y, z, d, max) => { if (d > max) return; const dx = x - P0.x, dz = z - P0.z, l = Math.hypot(dx, dz) || 1, k = d - 0.45 * ((dx * ux + dz * uz) / l); if (k < n) { n = k; b = { type, id, x, y, z }; } };
      F.forEach((f, k) => { if (vu.voulu[k]) essayer('fouille', f.id, f.ox, f.y, f.oz, Math.min(Math.hypot(f.x - P0.x, f.z - P0.z), Math.hypot(f.ox - P0.x, f.oz - P0.z) - 0.2), 0.8); }); const c = q.atelier.marques.collection; if (vu.voulu[F.length] && c) essayer('tresor', q.tresor, c.x, c.y + 0.1, c.z, Math.hypot(c.x - P0.x, c.z - P0.z) - 0.55, 0.8);
    }
    if (b?.id !== aPortee?.id || b?.type !== aPortee?.type) { aPortee = b; etat(); } else if (b) aPortee = b;
  }
  /** Il s'approche si c'est un peu loin, se tourne, tend la main ; au milieu du geste, il l'a. */
  function tendre(dt, B) {
    const G = geste, q = G.q, dx = G.X - B.j.p.x, dz = G.Z - B.j.p.z, d = Math.hypot(dx, dz), f = q.atelier.fouilles.find((k) => G.type === 'fouille' && k.id === G.id);
    if (G.t === 0 && G.va > 0) { G.va -= dt; let vx = dx, vz = dz, l = Math.max(0, d - 0.5); if (f) { versVille(q, f.x, f.z, P0); vx = P0.x + ville.o.x - B.j.p.x; vz = P0.z + ville.o.z - B.j.p.z; l = Math.hypot(vx, vz); } if (l > 0.16) { const h = Math.hypot(vx, vz) || 1; B.commander(vx / h, vz / h, Math.min(0.62, 0.25 + l), false); return; } }
    G.t += dt; B.commander(dx / (d || 1), dz / (d || 1), 0, false); const ec = angle(Math.atan2(dx, dz) - B.j.cap); B.j.cap += borne(ec, -9 * dt, 9 * dt); const k = Math.min(1, G.t / 0.24) * Math.min(1, Math.max(0, 1.02 - G.t) / 0.3); vueB.fouille = { dose: k * k * (3 - 2 * k), y: G.y, d };
    if (!G.fait && G.t > 0.44) { G.fait = true; const r = surFouille({ lieu: q.id, type: G.type, id: G.id }); if (r?.type === 'tresor') { vueM.tresors.envoler(q); son.jouer([{ s: 'tresor', g: r.prime ? 1 : 0.7, pan: 0 }]); } else if (r) { vueM.tresors.jaillir(q, f, r.type === 'pieces' ? 3 + Math.round(r.n / 5) : 0); son.jouer([r.type === 'pieces' ? { s: 'piece', g: 0.5, n: Math.min(6, 1 + Math.round(r.n / 5)), pan: 0 } : { s: 'tresor', g: 0.6, pan: 0 }]); } vueM.tresors.regler(q); }
    if (G.t >= 1.02) { geste = null; vueB.fouille = null; etat(); }
  }
  /** Les objets de la pièce vivent : leurs étoiles, ceux qui viennent à lui. */
  function trouver(dt) { if (!vueM.tresors.vues.size) return; moi.osMonde('lefthand', main); coeur.set(pos.x, pos.y + 1.15, pos.z); vueM.tresors.maj(dt, main, coeur); }
  /** Ce qui se passe dans la balade s'entend ; ceux qui voient quelqu'un tomber du ciel applaudissent. */
  const SONS = { pousse: (e) => e.v > 0.6 && ['pousse', borne(0.1 + e.v * 0.07, 0.12, 0.4)], pousser: () => ['pousse', 0.55], frappe: (e) => ['frappe', e.p], envol: (e) => ['filet', 0.35 + 0.5 * e.p], rebond: (e) => e.f > 2.5 && ['rebond', borne(e.f / 14, 0.1, 0.8)], murBalle: (e) => ['rebond', borne(e.f / 12, 0.15, 0.7)], mur: () => ['chute', 0.25], retombe: (e) => ['chute', borne(e.v / 16, 0.08, 0.5)], atterrit: () => ['chute', 0.5], prend: () => ['controle', 0.3], pose: () => ['controle', 0.35] }, joues = [];
  function entendre(B) {
    joues.length = 0; for (const e of B.evts) { const q = SONS[e.type]?.(e); if (q) joues.push({ s: q[0], g: q[1], pan: 0 }); if (e.type === 'atterrit') applaudir(); else if (e.type === 'envol') foule?.voir('decolle', B.j.p.x, B.j.p.z); } B.evts.length = 0; if (joues.length) son.jouer(joues);
  }
  function applaudir() { foule?.voir('atterrit', balade.j.p.x, balade.j.p.z); for (const q of missions) for (const g of q.gens ?? []) if (g.clips.clapping && Math.hypot(g.racine.position.x - balade.j.p.x, g.racine.position.z - balade.j.p.z) < 14) { g.boucle('clapping', 0.2); g.bravo = 2.4; } }
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), HAUT = new THREE.Vector3(0, 1, 0);

  function camera(dt) {
    vueCam.manuel -= dt; if (cmd.cx || cmd.cy) { vueCam.a = angle(vueCam.a - cmd.cx); vueCam.b = borne(vueCam.b + cmd.cy, -0.25, 1.2); vueCam.manuel = 2.2; cmd.cx = cmd.cy = 0; }
    const air = phase === 'chute' || phase === 'voile', B = !air && !dansBoutique && !jeu ? balade : null, V = B?.vol?.monte ? B.vol : null, vise = !!B?.charge && !V, vv = Math.hypot(vit.x, vit.z);
    if (!air && !V && !vise && vueCam.manuel <= 0 && vv > 1) { vueCam.a += angle(corps.cap - vueCam.a) * (1 - Math.exp(-dt * 1.1 * Math.max(0, Math.cos(angle(corps.cap - vueCam.a)) + 0.35))); vueCam.b = vers(vueCam.b, 0.24, dt, 0.8); }
    if (V && V.u > 0.6 && vueCam.manuel <= 0) vueCam.a += angle(V.vers - vueCam.a) * (1 - Math.exp(-dt * 4.5)); // (face à un mur, on arrive en regardant la rue)
    // la frappe qui se charge : l'œil se baisse et recule un peu, pour voir la cloche ; en vol, il suit de loin, au-dessus en montant, vers la rue en tombant
    vueCam.vise = vers(vueCam.vise ?? 0, vise ? 1 : 0, dt, 6); vueCam.vol = vers(vueCam.vol ?? 0, V ? 1 : 0, dt, V ? 5 : 3.2);
    // chez les gens, l'œil se rapproche et passe la porte derrière lui, bien au milieu
    const chezEux = !air && !jeu && !dansBoutique ? chez : null, kc = (vueCam.kc = vers(vueCam.kc ?? 0, chezEux ? 1 : 0, dt, 3.2)), h = pos.y, portrait = cam.aspect < 1, kv = vueCam.vol, ka = vueCam.vise * (1 - kv);
    const plonge = phase === 'chute' ? THREE.MathUtils.lerp(0.42, 0.86, THREE.MathUtils.smoothstep(h, 300, 5200)) : phase === 'voile' ? 0.34 : V ? borne(0.3 - V.pente * 0.22, 0.12, 0.62) : vueCam.b - 0.14 * ka, d0 = phase === 'chute' ? 6.4 : phase === 'voile' ? 11.5 : dansBoutique ? 3.3 : V ? (portrait ? 5.6 : 4.6) : THREE.MathUtils.lerp((portrait ? 5.2 : 4.3) + 0.9 * ka, portrait ? 3 : 2.6, kc);
    vueCam.p = vers(vueCam.p ?? plonge, plonge, dt, air ? 1.4 : 14 - 11 * kv); vueCam.d = vers(vueCam.d, d0, dt, V ? 4 : 2.4); const s = Math.sin(vueCam.a), c = Math.cos(vueCam.a), cp = Math.cos(vueCam.p), sp = Math.sin(vueCam.p);
    tmp.set(pos.x, pos.y + (air ? (phase === 'voile' ? 3.1 : 0.4) : 1.55 - 0.5 * kv), pos.z); let d = vueCam.d;
    // par-dessus l'épaule droite : on voit la balle devant lui, et l'endroit qu'on vise n'est pas dans son dos
    vueCam.ep = vers(vueCam.ep ?? 0, air || dansBoutique ? 0 : (portrait ? 0.5 : 1) * (V ? 0.95 : vise ? 0.95 : vueCam.entre ? 0.16 : 0.5 + 0.3 * borne((vv - 3) / 5, 0, 1)), dt, vueCam.entre ? 5 : 3); let ep = vueCam.ep;
    if (!air && ville && !dansBoutique && !jeu) { const o = ville.o, t = seuils.regard(tmp.x - o.x, tmp.y, tmp.z - o.z, tmp.x - o.x - s * cp * d - c * ep, tmp.y + sp * d, tmp.z - o.z - c * cp * d + s * ep); vueCam.libre = t < (vueCam.libre ?? 1) ? t : vers(vueCam.libre ?? 1, t, dt, 5); d = Math.max(chezEux ? 0.2 : 0.9, d * vueCam.libre); ep *= vueCam.libre; } // (un mur dans le dos : l'œil s'avance tout de suite, et recule doucement)
    if (dansBoutique) { const lim = (p, q, m) => (q > 0 ? (m - p) / q : q < 0 ? (-m - p) / q : 9); d = Math.max(0.8, Math.min(d, lim(tmp.x, -s * cp, 5.5), lim(tmp.z, -c * cp, 4.95), sp > 0 ? (3.4 - tmp.y) / sp : 9)); }
    cam.position.set(tmp.x - s * cp * d - c * ep, tmp.y + sp * d, tmp.z - c * cp * d + s * ep); if (!air) cam.position.y = Math.max(cam.position.y, pos.y * (1 - kv) + 0.35);
    vueCam.q = !air && !jeu && !dansBoutique && ville ? seuils.oeil(tmp.x - ville.o.x, tmp.y, tmp.z - ville.o.z, cam.position.x - ville.o.x, cam.position.y, cam.position.z - ville.o.z) : null; // (la pièce où est l'œil)
    // on regarde loin devant : le joueur est au tiers bas de l'écran
    tmp2.set(pos.x + s * (air ? 5 : 3) - c * ep, tmp.y + (air ? -Math.tan(vueCam.p) * 5 + (phase === 'voile' ? 0.6 : 2.3) : 0.1 - sp * 1.2 + 0.75 * ka + 0.35 * kv), pos.z + c * (air ? 5 : 3) + s * ep); cam.lookAt(tmp2);
    if (phase === 'chute' && !reduit) cam.rotateZ(corps.roulis * -0.1);
    const f = (portrait ? 72 : 58) + 6 * kc + (phase === 'chute' ? 8 : reduit ? 0 : V ? 5 + 9 * borne(V.v / 110, 0, 1) : !dansBoutique && vv > 7 ? 5 * borne((vv - 7) / 3, 0, 1) + 1 : 0); if (Math.abs(cam.fov - f) > 0.05) cam.fov = vers(cam.fov, f, dt, V ? 5 : 3);
  }

  // ── ce que la page dessine par-dessus : les cartes des missions, l'altitude, la petite carte ──
  const vue = { t: 0, frappe: 0, vise: { on: false, x: 0, y: 0, d: 0, id: null }, altitude: 0, cartes: missions.map((q) => q.vu), x: 0, z: 0, cap: 0, camera: 0, distance: 0 };
  function projeter() {
    const air = phase === 'chute' || phase === 'voile', L = boite.clientWidth, H = boite.clientHeight; cam.updateMatrixWorld();
    for (const q of missions) {
      const u = q.vu, d = Math.hypot(q.x - pos.x, q.z - pos.z), d3 = Math.hypot(d, pos.y); u.d = d; const haut = air ? Math.min(420, 14 + d3 * 0.055) : 3.1 + Math.min(16, d * 0.05);
      tmp.set(q.x, haut, q.z).project(cam); u.on = !jeu && !dansBoutique && !chez && tmp.z < 1 && Math.abs(tmp.x) < 1.25 && Math.abs(tmp.y) < 1.25 && (air ? d < 11000 : d < 420 || q === cible); u.x = (tmp.x * 0.5 + 0.5) * L; u.y = (0.5 - tmp.y * 0.5) * H; u.e = air ? borne(1.15 - d3 / 14000, 0.5, 1) : borne(1.12 - d / 420, 0.5, 1); u.cible = q === cible || q.m.id === balade?.vise?.id; u.z = tmp.z;
      const r = air ? borne(d3 * 0.0032, 1.2, 26) : 1.2; q.colonne.scale.set(r, air ? haut * 1.9 : 26, r); q.colonne.visible = !dansBoutique && !(jeu && d < 30) && (air || (d > 3 && d < 700)); q.colonne.material.uniforms.t.value = T; q.colonne.material.uniforms.o.value = q === cible ? 1 : 0.55;
    }
    // la frappe qui se charge : sa force, et où elle tombe
    const P = balade?.vise, W = vue.vise; vue.frappe = balade?.charge?.p ?? 0; W.on = false; if (P && !jeu && !dansBoutique) { tmp.set(P.x, P.y + 0.1, P.z).project(cam); W.on = tmp.z < 1; W.x = (tmp.x * 0.5 + 0.5) * L; W.y = (0.5 - tmp.y * 0.5) * H; W.d = P.a.d; W.id = P.id; }
    vue.l = L; vue.h = H; vue.altitude = pos.y; vue.sol = !air; vue.x = pos.x; vue.z = pos.z; vue.cap = corps.cap; vue.camera = vueCam.a; vue.distance = cible ? Math.hypot(cible.x - pos.x, cible.z - pos.z) : 0; vue.t = T;
  }

  // ── les gens de la ville ──
  const J = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
  /** Cet endroit est-il sous les yeux du joueur ? (on n'y fait apparaître personne) */
  const sousLesYeux = (x, z) => { const dx = x - cam.position.x, dz = z - cam.position.z, d = Math.hypot(dx, dz), o = ville.o; return d < 64 && dx * Math.sin(vueCam.a) + dz * Math.cos(vueCam.a) > d * 0.3 && ville.solide.libre(cam.position.x - o.x, cam.position.z - o.z, x - o.x, z - o.z, 1.4) >= 1; };
  function foules(dt) {
    const air = phase === 'chute' || phase === 'voile', V = !air && !jeu ? balade?.vol : null;
    // (il s'envole loin : ils sont déjà là où il va tomber)
    if (V && V !== seme && V.monte && V.u > 0.3) { seme = V; if (V.a.d > 55) foule.semer(V.a.x1, V.a.z1); }
    if (foule && !dansBoutique && (!air || pos.y < 400)) { J.x = pos.x; J.y = air || chez ? 99 : pos.y; J.z = pos.z; J.vx = jeu ? 0 : vit.x; J.vz = jeu ? 0 : vit.z; foule.avancer(dt, J, sousLesYeux); }
    vueP.maj(foule, dt, cam, { actif: !dansBoutique && pos.y < 260, charger: !!ville && !V && !balade?.charge, pluie: A?.pluie ?? 0 }); meteo.abriter(vueP.abris);
  }

  function autour() { // au sol : les gens s'approchent quand on s'approche ; la mission à portée
    if (chez) { if (proche) { proche = null; etat(); } return; }
    let p = null, d0 = 4.2; for (const q of missions) { if (!q.place) continue; const d = Math.hypot(q.x - pos.x, q.z - pos.z); if (d < 85) amenerGens(q); else if (d > 130) oublierGens(q); const m = q.place.porte ? 3 : q.m.type === 'duel' ? 4.5 : d0; if (d < m && pos.y < 1.5) p = q; }
    if (p !== proche) { proche = p; if (p) cible = p; etat(); }
  }
  /** La page lance l'action à portée : la mission, l'entrée dans la boutique. */
  function agir() {
    if (chez && aPortee && !geste && phase === 'sol' && balade.etat === 'libre' && balade.auSol) { versVille(chez, aPortee.x, aPortee.z, P0); geste = { ...aPortee, q: chez, X: P0.x + ville.o.x, Z: P0.z + ville.o.z, va: 0.7, t: 0, fait: false }; etat(); return; }
    if (jeu || phase !== 'sol' || dansBoutique || !proche || balade.etat !== 'libre') return; const q = proche, m = q.m;
    if (m.type === 'match') { surMission(m); return; }
    if (m.type === 'boutique') { entrer(q); return; }
    if (!q.gens || q.gens.length < (m.type === 'jongles' ? 3 : 1)) { dire('Ils arrivent.'); return; }
    message = null; const lancer = m.type === 'jongles' ? jouerJongles : jouerDuel; phase = 'rue'; vueB.rendre(); ballon.visible = false; moi.racine.rotation.order = 'XYZ';
    const jv = { type: m.type, n: 0, but: m.but, a: 0, b: 0, style: 1, ev: null, no: 0 };
    // la vue est-elle dégagée de a vers b ? (la brésilienne s'en sert pour ne pas filmer un mur) ; l'enseigne s'efface pendant le jeu
    const o = ville.o, S = ville.solide, degage = (ax, az, bx, bz, y) => S.libre(ax - o.x, az - o.z, bx - o.x, bz - o.z, y); q.enseigne.visible = false;
    const p = { scene, moi, gens: q.gens, degage, place: { ...q.place, x: q.place.X, z: q.place.Z }, mission: m, surEvenement: (ev) => { Object.assign(jv, { n: ev.n ?? jv.n, a: ev.a ?? jv.a, b: ev.b ?? jv.b, style: ev.style ?? jv.style, ev, no: jv.no + 1 }); if (jeu) jeu.vue = { ...jv }; etat(); if (ev.type === 'but' || ev.type === 'gagne' || (ev.type === 'elimine')) foule?.voir('bravo', q.x, q.z); if (ev.type === 'gagne' || ev.type === 'fini') { const gagne = ev.type === 'gagne' || ev.gagne; fermer = setTimeout(() => surFinRue(m, { gagne, style: ev.style ?? 1 }), 1900); } } };
    jeu = { vue: jv }; const j = lancer(p); eclairerCorps(scene, U); jeu = Object.assign(j, { vue: { ...jv }, q }); foule?.regarder({ x: q.x, z: q.z }, m.type === 'jongles' ? 5.4 : q.place.r); etat();
  }
  let fermer = 0;
  /** Quitte la petite mission en cours et rend le joueur à la rue. */
  function quitterRue() { clearTimeout(fermer); if (!jeu) return; const q = jeu.q; jeu.finir(); jeu = null; foule?.regarder(null); if (q.enseigne) q.enseigne.visible = true; poserLa(moi.racine.position.x, moi.racine.position.z, moi.racine.rotation.y); vueCam.a = corps.cap; q.gens?.forEach((g) => g.boucle(g.repos)); etat(); }

  // ── la boutique ──
  /** Un autre maillot : le corps est refait avec sa tenue, à la même place. */
  async function rhabiller() {
    const n = await monCorps(), v = moi; if (fini) { n.liberer(); return; }
    n.racine.position.copy(v.racine.position); n.racine.rotation.copy(v.racine.rotation); v.racine.parent?.add(n.racine); v.racine.removeFromParent(); n.racine.add(voile); moi = n; v.liberer(); vueB.habiller(n); if (phase === 'sol') { vueB.reprendre(); vueB.maj(dansBoutique ? balLa : balade, 0, cam, dpr); } else vueB.rendre(); // (posé tout de suite : la rue peut être redessinée avant l'image suivante)
  }
  const boutiques = new Map(); let dehors = null;
  async function entrer(q) {
    if (boutique?.attend) return; boutique = { attend: true }; dire(null); let b = boutiques.get(q.m.id); if (!b) { b = await creerBoutique(q.m); boutiques.set(q.m.id, b); } if (fini) return;
    dehors = { p: q.place.porte, x: q.place.X, z: q.place.Z }; boutique = Object.assign(b, { m: q.m, proche: null }); dansBoutique = b.scene; b.scene.add(moi.racine, ballon);
    // (il entre le ballon sous le bras)
    balLa = creerBalade({ hauteur: () => 0, glisser: (p) => b.glisser(p) }, { reduit }); balLa.poser(b.entree.x, b.entree.z, b.entree.cap, 0, balade.main === 'sans' ? 'sans' : 'main'); pos.set(b.entree.x, 0, b.entree.z); corps.cap = vueCam.a = b.entree.cap; vueCam.b = 0.2; vit.set(0, 0, 0); proche = null; etat();
  }
  function sortir() { if (!dansBoutique) return; dansBoutique = null; scene.add(moi.racine, ballon); const f = dehors.p; poserLa(dehors.x + f.nx * 1.6, dehors.z + f.nz * 1.6, Math.atan2(f.nx, f.nz)); vueCam.a = corps.cap; boutique = null; proche = null; etat(); }

  // ── ta photo, pour ta carte ──
  /** La tête et les épaules du joueur, de face, au soleil, le ciel derrière (une data URL) ; les yeux à 0,382 de la hauteur, comme les photos de l'app. */
  function portrait() {
    const R = moi.racine, chez = R.parent, D = Math.min(toileEl.width, toileEl.height), c = document.createElement('canvas'), tete = new THREE.Vector3(); c.width = c.height = 320; if (!D) return null;
    const cou = moi.tete?.parent, vus = scene.children.map((q) => q.visible), os = [...[...moi.rig.bones.values()].map((b) => b.obj), ...(cou ? [cou] : [])].map((q) => [q, q.quaternion.clone(), q.position.clone()]), avantP = R.position.clone(), avantR = R.rotation.clone(), s0 = soleil.position.clone(), s1 = soleil.target.position.clone(), beau = ambiance({ h: monde === 'rio' ? 15.6 : 14.4, couvert: 0.12, monde }), S = new THREE.Vector3(...beau.soleil), voileVue = voile.visible, cp = moi.corps.position.clone(), cr = moi.corps.rotation.clone();
    try {
      scene.add(R); for (const q of scene.children) q.visible = !!q.isLight || q === R || q === voute.mesh || q === soleil.target; voile.visible = false;
      moi.corps.position.set(0, 0, 0); moi.corps.rotation.set(0, 0, 0); moi.poser(POSES.portrait, 1); cou?.quaternion.copy(moi.os.head.quaternion); R.position.set(0, 0, 0); R.rotation.set(0, Math.atan2(S.x, S.z) + 0.62, 0); soleil.target.position.set(0, 0, 0); soleil.position.copy(S).multiplyScalar(RECUL); soleil.castShadow = true; appliquer(U, beau, { soleil, hemi, brouillard: scene.fog }); U.aPres.value = U.aOmbre.value = 0; scene.updateMatrixWorld(true);
      moi.rig.bones.get('head').obj.getWorldPosition(tete); const a = R.rotation.y - 0.14, oeil = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(0.225) / Math.min(1, cam.aspect))), cam.aspect, 0.1, 42000);
      oeil.position.set(tete.x + Math.sin(a) * 1.25, tete.y + 0.1, tete.z + Math.cos(a) * 1.25); oeil.lookAt(tete.x, tete.y + 0.06, tete.z); oeil.updateMatrixWorld(); voute.maj(oeil); renderer.toneMappingExposure = 1.14; graduer(0, 0, 0); image.regler({ halo: 0.4 }); gradue = ''; image.rendre(scene, oeil);
      c.getContext('2d').drawImage(toileEl, (toileEl.width - D) / 2, (toileEl.height - D) / 2, D, D, 0, 0, 320, 320); return c.toDataURL('image/jpeg', 0.88);
    } catch { return null; } finally {
      if (chez !== scene) chez?.add(R); scene.children.forEach((q, k) => { if (k < vus.length) q.visible = vus[k]; }); voile.visible = voileVue; for (const [q, r, p] of os) { q.quaternion.copy(r); q.position.copy(p); }
      moi.corps.position.copy(cp); moi.corps.rotation.copy(cr); R.position.copy(avantP); R.rotation.copy(avantR); soleil.position.copy(s0); soleil.target.position.copy(s1); if (A) { appliquer(U, A, { soleil, hemi, brouillard: scene.fog, haut: cam.position.y }); soleil.castShadow = A.force > 0.12; } voute.maj(cam); if (A) dessiner(); // (l'écran ne montre jamais la photo : la rue est redessinée dans la foulée)
    }
  }

  // ── la boucle ──
  const pieces = [], lui = [null, null], deux = (cible) => { lui[0] = moi.racine; lui[1] = ballon; vueM.dessiner(cible, cam, lui); }; // (la rue et les pièces, dans la même image)
  let avant = 0, raf = 0, gele = false, lent = 0, images = 0, visible = true;
  function taille() { const l = boite.clientWidth || 1, h = boite.clientHeight || 1; renderer.setSize(l, h, false); image.setSize(toileEl.width, toileEl.height); reflet.taille(toileEl.width, toileEl.height); cam.aspect = l / h; cam.updateProjectionMatrix(); }
  function pas(dt) {
    T += dt; const air = phase === 'chute' || phase === 'voile';
    if (jeu?.avancer) { jeu.avancer(dt, cam, cmd); pos.set(moi.racine.position.x, 0, moi.racine.position.z); } else { if (air) { chute(dt); moi.racine.position.copy(pos); } else marcher(dt); camera(dt); }
    cmd.geste = null; cmd.tir = cmd.passe = false;
    if (dansBoutique) { boutique.avancer(dt); const n = boutique.voir(pos); if (n !== boutique.proche) { boutique.proche = n; etat(); } if (pos.z < boutique.sortie.z && Math.abs(pos.x) < 1.6) sortir(); }
    else if (phase === 'sol') autour();
    foules(dt);
    if (!dansBoutique) for (const q of missions) if (q.gens && q !== jeu?.q) for (const g of q.gens) { const d = Math.hypot(g.racine.position.x - pos.x, g.racine.position.z - pos.z); g.racine.visible = d < 90; if (d < 60) { if (g.bravo > 0 && (g.bravo -= dt) <= 0) g.boucle(g.repos, 0.4); g.update(dt); } if (q.m.type !== 'jongles' && d < 9) g.racine.rotation.y += angle(Math.atan2(pos.x - g.racine.position.x, pos.z - g.racine.position.z) - g.racine.rotation.y) * Math.min(1, dt * 2.5); }
    const y = cam.position.y; cam.near = phase === 'chute' ? 1.2 : phase === 'voile' ? 0.5 : vueCam.q || (!dansBoutique && vueM.seuil(cam)) ? 0.05 : 0.18; cam.far = air ? 42000 : 7000; cam.updateProjectionMatrix();
    temps.avancer(dt); A = temps.lire(); appliquer(U, A, { soleil, hemi, brouillard: scene.fog, haut: y }); U.uT.value = T; const dansNuage = Math.max(0, 1 - Math.abs(y - NUAGES_Y) / 230) * (phase === 'chute' ? 1 : 0); if (dansNuage) { U.uBrume.value.x *= 1 - dansNuage * 0.99; U.uBrume.value.y *= 1 - dansNuage * 0.86; }
    voute.maj(cam); nuages.maj(y); meteo.maj(cam, dt, A, { dehors: !dansBoutique, abri: !!dansBoutique || !!vueCam.q, muet: son.muet }); // le vent de la chute, et celui de la frappe : ses filets filent à l'envers de la course
    const V = !air && !jeu && !dansBoutique ? balade?.vol : null; if (V?.monte) vent.mesh.quaternion.setFromUnitVectors(HAUT, tmp.set(-V.dx * Math.cos(V.pente), -Math.sin(V.pente), -V.dz * Math.cos(V.pente))); else vent.mesh.quaternion.identity();
    vent.maj(moi.racine.position, dt, reduit ? 0 : phase === 'chute' ? Math.min(1, Math.abs(corps.vy) / 160) : V?.monte ? borne((V.v - 24) / 60, 0, 1) : 0);
    sol.uniformes.aVille.value = ville ? vers(sol.uniformes.aVille.value, 1, dt, 2) : 0; if (ville) ville.maj(pos.x - ville.o.x, pos.z - ville.o.z, pos.y);
    // le soleil suit le joueur, calé sur les pixels de sa carte d'ombre
    const pr = (2 * OMBRE) / soleil.shadow.mapSize.x, bx = Math.round((pos.x + Math.sin(vueCam.a) * OMBRE * 0.45) / pr) * pr, bz = Math.round((pos.z + Math.cos(vueCam.a) * OMBRE * 0.45) / pr) * pr, by = air ? pos.y : 0; soleil.target.position.set(bx, by, bz); soleil.position.set(bx + A.soleil[0] * RECUL, by + A.soleil[1] * RECUL, bz + A.soleil[2] * RECUL); soleil.castShadow = A.force > 0.12;
    jour = vueM.maj(dt, { x: pos.x, y: pos.y, z: pos.z, ici: dansBoutique || jeu ? null : chez, oeil: vueCam.q, cam, A, soleil, hemi, bas: !air && !dansBoutique && pos.y < 40 });
    // l'ombre au pied de chacun, d'autant plus que le soleil manque
    auxPieds.length = pieces.length = 0; const K = vueM.corps; if (!air) { const sous = !dansBoutique && ville && pos.y > 0.5 ? ville.solide.hauteur(pos.x - ville.o.x, pos.z - ville.o.z) : 0; const lui = [{ x: pos.x, y: Math.max(0, pos.y - sous), z: pos.z, sol: sous }]; if (ballon.visible && pos.y < 0.5) lui.push({ x: ballon.position.x, y: ballon.position.y - 0.11, z: ballon.position.z, r: 0.42 }); if (K.q) pieces.push(...lui); if (!K.q || K.z > -0.3) auxPieds.push(...lui); for (const g of vueP.corps) if (g.racine.visible) auxPieds.push({ x: g.racine.position.x, y: 0, z: g.racine.position.z }); for (const q of missions) for (const g of q.gens ?? []) if (g.racine.visible) auxPieds.push({ x: g.racine.position.x, y: 0, z: g.racine.position.z }); }
    pieds.maj(auxPieds, 0.25 + 0.75 * (1 - borne(A.force / 3, 0, 1))); vueM.pieds(pieces, 0.85);
    projeter();
  }
  function dessiner() {
    const dedans = !!dansBoutique; if (!dedans) { cam.updateMatrixWorld(); if (ville && pos.y < 400) { const x = pos.x + Math.sin(vueCam.a) * 60, z = pos.z + Math.cos(vueCam.a) * 60; pres.maj(x, z); ombreLoin.maj(x, z, A.soleil); } else U.aPres.value = U.aOmbre.value = 0; reflet.maj(scene, cam, qualite > 1 && pos.y < 40 ? A.mouille : 0); } else U.aPres.value = U.aOmbre.value = 0;
    renderer.toneMappingExposure = dedans ? 1.2 : jour.expo || A.expo; graduer(dedans ? 0 : A.nuit, dedans ? 0 : A.couvert, dedans ? 1 : jour.part); image.halo.enabled = qualite > 0; image.rendre(dansBoutique ?? (vueM.lieux.length && phase === 'sol' ? deux : scene), cam, T);
  }
  function boucler(t) {
    raf = requestAnimationFrame(boucler); if (gele) return; const dt = Math.min(0.05, (t - avant) / 1000 || 0.016); avant = t; if (pause || !visible) return; pas(dt); dessiner(); surImage?.(vue);
    // la définition s'adapte : trop lent pendant deux secondes, on en enlève un peu
    lent = lent * 0.96 + dt * 0.04; if (++images > 120 && images % 90 === 0 && phase !== 'chute') { if (lent > 0.026) { if (qualite > 1 && A.mouille > 0.02) qualite = 1; else if (dpr > 0.8) { dpr = Math.max(0.8, dpr * 0.85); renderer.setPixelRatio(dpr); taille(); } else if (qualite) qualite = 0; } }
  }
  let surImage = null; const ro = new ResizeObserver(() => { taille(); if (gele) dessiner(); }); ro.observe(boite); taille();
  const cache = () => { visible = !document.hidden; }; document.addEventListener('visibilitychange', cache);
  if (depart) { const q = parId.get(depart) ?? prochaine(); cible = q; pos.set(q.x, 0, q.z); await charger(q.m.ville); const p = atterrir(q.place, ville), ax = p.x - q.place.x, az = p.z - q.place.z, l = Math.hypot(ax, az) || 1; poserLa(q.x + (ax / l) * Math.min(l, 9), q.z + (az / l) * Math.min(l, 9), Math.atan2(-ax, -az)); vueCam.a = corps.cap; }
  else { cible = prochaine(); vueCam.a = Math.atan2(cible.x - pos.x, cible.z - pos.z); corps.cap = vueCam.a; corps.tangage = 1.4; corps.vy = -260; }
  ballon.visible = phase === 'sol'; surProgres(1); etat(); raf = requestAnimationFrame(boucler);

  return {
    vue, missions: MISSIONS,
    /** Les touches tenues : { x, y } le stick, sprint, piquer. */
    commander(c) { Object.assign(cmd, c); },
    /** Tourne le regard (radians). */
    tourner(dx, dy) { cmd.cx += dx; cmd.cy += dy; },
    surImage(f) { surImage = f; },
    /** Une carte touchée : la cible (en l'air, on y va ; au sol, la petite carte la montre). */
    viser(id) { const q = parId.get(id); if (!q) return; cible = q; cible.pose = null; vueCam.manuel = 0; etat(); },
    agir, quitterRue, sortir, portrait,
    /** Une touche de jeu pendant une petite mission : 'passe', 'tir', ou un geste ('tete', 'genou', 'poitrine', 'equilibre'). */
    toucher(g) { if (!jeu) return; if (jeu.type === 'jongles') jeu.toucher(g === 'tir' ? 'tete' : g); else if (g === 'passe') cmd.passe = true; else if (g === 'tir') cmd.tir = true; else cmd.geste = g; },
    sauter() { cmd.saut = true; },
    /** La frappe qui emmène : enfoncée, elle se charge et montre où elle tombe ; lâchée, elle part vers où l'on regarde. */
    armer() { if (phase === 'sol' && balade && !dansBoutique && !jeu && !chez) balade.armer(); }, lacher() { balade?.lacher(Math.sin(vueCam.a), Math.cos(vueCam.a)); }, annuler() { balade?.annuler(); },
    /** Le ballon : du pied à la main, de la main au sac, du sac au pied. */
    ballon() { if (phase !== 'sol' || !balade || dansBoutique || jeu) return; if (chez) balade.ballon(balade.main === 'main' ? 'sans' : 'main'); else balade.ballon(); },
    routes: () => (ville ? { nom: ville.nom, o: ville.o, routes: ville.donnees.routes, places: missions.filter((q) => q.place), maisons: ville.maisons.map((q) => ({ id: q.id, genre: q.genre, plan: q.plan, tresor: q.tresor, x: ville.o.x + q.x, z: ville.o.z + q.z })) } : null),
    /** Les photos des objets de l'album : { id: data URL }. */
    album: () => photographier(renderer),
    /** Une nouvelle progression (achat, gain) : on se rhabille s'il le faut. */
    majProgression(p) { const a = prog.porte; prog = p; vueM.tresors.reglerTout(); if (a.crampons !== p.porte.crampons) moi.chausser(porte().crampons); if (a.maillot !== p.porte.maillot) return rhabiller(); return null; },
    retomber() { quitterRue(); sortir(); if (temps.T.vitesse) reveil(); vueB.rendre(); phase = 'chute'; cible = prochaine(); foule?.semer(cible.x, cible.z); pos.set(DEPART.x, DEPART.y, DEPART.z); vit.set(0, 0, 0); corps.vy = -260; ballon.visible = false; vueCam.a = Math.atan2(cible.x - pos.x, cible.z - pos.z); vueCam.manuel = 0; etat(); },
    pauser(v) { pause = v; avant = performance.now(); etat(); },
    detruire() { fini = true; cancelAnimationFrame(raf); clearTimeout(fermer); ro.disconnect(); document.removeEventListener('visibilitychange', cache); jeu?.finir(); son.detruire(); vueB.liberer(); vueP.liberer(); vueM.liberer(); for (const q of missions) oublierGens(q); ville?.liberer(); for (const b of boutiques.values()) b.liberer(); sol.liberer(); nuages.liberer(); meteo.liberer(); pres.liberer(); ombreLoin.liberer(); reflet.liberer(); pieds.liberer(); image.dispose(); renderer.dispose(); renderer.forceContextLoss(); toileEl.remove(); },
    _test: { pas, geler(v) { gele = v; avant = performance.now(); }, avancer(n, dt = 1 / 30) { for (let k = 0; k < n; k++) pas(dt); dessiner(); surImage?.(vue); }, dessiner, pos, corps, vueCam, cam, scene, renderer, U, temps, voute, image, meteo, presCarte: pres, ombreLoin, get A() { return A; }, get moi() { return moi; }, parId, charger, get ville() { return ville; }, get phase() { return phase; }, set phase(p) { phase = p; }, get jeu() { return jeu; }, poser(id) { const q = parId.get(id); cible = q; poserAuSol(q); etat(); }, pres(id, d = 0) { const q = parId.get(id); poserLa(q.x + d, q.z, 0); }, get balade() { return dansBoutique ? balLa : balade; }, vueB, get foule() { return foule; }, vueP, vueM, get seuils() { return seuils; }, get chez() { return chez; }, get aPortee() { return aPortee; }, get geste() { return geste; }, poserLa, get boutique() { return boutique; } },
  };
}
