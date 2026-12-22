// Le décor d'une grosse mission du mode histoire (22/12/2026) : le même cinq contre cinq que d'habitude, le même terrain
// aux barrières basses (plateau-hippodrome.js, groupe « city »), mais posé à la place du vrai terrain de la ville où l'on
// vient de marcher : Roubaix, Marcq, Péronne, Rio ou Tokyo autour, à la place de l'hippodrome.
//
// La ville est dans le repère du monde (geo.js), le match dans celui du plateau (x : la longueur du terrain) : le groupe
// de la ville est tourné et déplacé pour que le vrai terrain tombe pile sous celui du match ; le sol, lui, reste où il est
// et relit ses photos à travers la même transformation (uRepere).
import * as THREE from 'three';
import { creerSol } from './sol.js';
import { monterVille } from './ville.js';
import { VILLES, dansVille } from './geo.js';
import { terrainDe } from './places.js';
import { appliquer } from './lumiere.js';
import { ambiance } from './temps.js';

const PORTEE = 620; // m : la ville montée autour du terrain
/** Habille le plateau pl avec la ville. lieu : { ville, lat, lon }. Rend { arrivee, liberer }. */
export async function poserVille(pl, { ville, lat, lon }, { fin = false, surProgres = () => {} } = {}) {
  const dehors = pl.scene.getObjectByName('st_salle'); for (const o of dehors.children) if (o.name !== 'ciel') o.visible = false;
  const v = VILLES[ville], sol = creerSol(v.monde), c = dansVille(ville, lat, lon), centre = { x: c.x, z: c.z, ux: 1, uz: 0 };
  // un début d'après-midi, sous le soleil et l'horizon du plateau : les vitres, la brume et l'eau les reprennent
  { const s = pl.scene.children.find((q) => q.isDirectionalLight), A = ambiance({ h: 14, couvert: 0.12, monde: v.monde }); if (s) A.soleil = A.disque = s.position.clone().sub(s.target.position).normalize().toArray(); if (pl.scene.fog) A.horizon = pl.scene.fog.color.toArray(); appliquer(sol.lumiere, A); }
  const charge = Promise.all([sol.metro(), sol.autour(ville)]).catch(() => {});
  const V = await monterVille(ville, sol, { fin, surProgres, autour: { ...c, r: PORTEE }, preparer({ donnees, solide }) {
    // le vrai terrain le plus proche : on prend sa place et son sens
    const { t, s } = terrainDe(c, { donnees, solide }); Object.assign(centre, { x: t.x, z: t.z, ux: t.ux, uz: t.uz }); donnees.surfaces = donnees.surfaces.filter((q) => q !== s);
    // la caméra de la télé est du côté z < 0 : on tourne le terrain pour qu'elle ait le plus de champ
    const gene = (u) => { const l = new Set(); for (const b of donnees.bats) for (let k = 0; k < b.p.length; k += 2) { const dx = b.p[k] - centre.x, dz = b.p[k + 1] - centre.z, x = dx * u.ux + dz * u.uz, z = -dx * u.uz + dz * u.ux; if (Math.abs(x) < 19 && Math.abs(z) < 13 || Math.abs(x) < 26 && z < 0 && z > -44) { l.add(b); break; } } return l; };
    const a = gene(centre), autre = { ux: -centre.ux, uz: -centre.uz }, b = gene(autre), pris = b.size < a.size ? b : a; if (pris === b) Object.assign(centre, autre);
    donnees.bats = donnees.bats.filter((q) => !pris.has(q));
    const P = (x, z) => ({ x: centre.x + x * centre.ux - z * centre.uz, z: centre.z + x * centre.uz + z * centre.ux });
    return [{ ...P(0, 0), r: 26 }, { ...P(0, -22), r: 24 }, { ...P(-16, -30), r: 16 }];
  } });
  const g = new THREE.Group(); g.name = 'ville_du_match'; g.add(V.groupe);
  const X = v.x + centre.x, Z = v.z + centre.z, { ux, uz } = centre; g.rotation.y = Math.atan2(uz, ux); g.position.set(-(X * ux + Z * uz), -0.12, X * uz - Z * ux); g.updateMatrixWorld(true);
  sol.uniformes.uRepere.value.copy(g.matrixWorld).invert(); sol.uniformes.aVille.value = 1; sol.mesh.position.y = -0.12; pl.scene.add(sol.mesh, g);
  V.maj(centre.x, centre.z, 0);
  // autour de la barrière, le tapis de bitume de tous les city stades
  const tapis = new THREE.Mesh(new THREE.PlaneGeometry(37, 25).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4d4d50' })); tapis.position.y = -0.05; tapis.receiveShadow = true; pl.scene.add(tapis);
  await charge;
  // l'arrivée : la caméra finit la chute, du ciel de la ville à la place de la télé
  const P = (x, y, z) => new THREE.Vector3(x, y, z), chemin = new THREE.CatmullRomCurve3([P(-120, 128, -96), P(-70, 78, -82), P(-30, 36, -58), P(-10, 16, -34), P(-3, 9.5, -25)]), visee = new THREE.CatmullRomCurve3([P(30, 6, 40), P(8, 2, 12), P(0, 0.6, 2), P(0, 0.3, 0), P(0, 0.2, 0)]);
  return {
    arrivee(u, pos, vise) { const k = Math.min(1, Math.max(0, u)), s = k * k * (3 - 2 * k); chemin.getPoint(s, pos); visee.getPoint(s, vise); return { fov: 56 - 16 * s }; },
    liberer() { V.liberer(); sol.liberer(); tapis.geometry.dispose(); tapis.material.dispose(); },
  };
}
