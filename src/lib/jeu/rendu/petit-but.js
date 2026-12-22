// Le petit but de rue (22/12/2026) : celui que la simulation connaît sur le terrain de rue (sim/constantes.js, TERRAINS.rue),
// aux mêmes cotes au centimètre : le poteau que la balle touche est celui qu'on voit. Cadre de tubes blancs, filet noir à
// grosses mailles, comme les buts du match. Un maillage pour le cadre, un pour le filet.
//
//   const but = creerPetitBut();  but.position.z = LB;  but.rotation.y = Math.PI  (l'ouverture regarde −z local → le terrain)
//
// Repère : la ligne de but est z = 0, l'ouverture regarde −z, le filet part vers +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TERRAINS, BALLON } from '../sim/constantes.js';

let maille = null;
/** Une maille du filet (losange noir, le reste transparent), répétée. */
function textureMaille() {
  if (maille) return maille;
  const N = 64, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'); g.clearRect(0, 0, N, N); g.strokeStyle = '#0b0b0d'; g.lineWidth = 5; g.lineCap = 'square';
  for (const k of [-N, 0, N]) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + N, N); g.moveTo(k + N, 0); g.lineTo(k, N); g.stroke(); }
  maille = new THREE.CanvasTexture(c);
  maille.wrapS = maille.wrapT = THREE.RepeatWrapping; maille.colorSpace = THREE.SRGBColorSpace; maille.anisotropy = 4;
  return maille;
}

const tube = (a, b, r) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, 10, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
};
/** Un pan de filet : quatre coins (dans l'ordre), la maille à l'échelle (m). */
const pan = (p, m = 0.16) => {
  const [a, b, c, d] = p.map((q) => new THREE.Vector3(...q)), g = new THREE.BufferGeometry();
  const U = a.distanceTo(b) / m, V = a.distanceTo(d) / m, W = d.distanceTo(c) / m;
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, d].flatMap((q) => [q.x, q.y, q.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, U, 0, W, V, 0, V], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
  return g;
};

export function creerPetitBut({ ombres = true } = {}) {
  const [l, H, P] = TERRAINS.rue.but, D = l / 2, r = BALLON.poteauR, cz = P * 0.6, cy = H * 0.8, f = 0.028;
  const cadre = mergeGeometries([
    tube([-D - r, 0, 0], [-D - r, H + r, 0], r), tube([D + r, 0, 0], [D + r, H + r, 0], r), tube([-D - 2 * r, H + r, 0], [D + 2 * r, H + r, 0], r),
    ...[-1, 1].flatMap((s) => [tube([s * (D + r), H + r, 0], [s * (D + r), cy, cz], f), tube([s * (D + r), cy, cz], [s * (D + r), f, P], f), tube([s * (D + r), f, 0], [s * (D + r), f, P], f)]),
    tube([-D - r, f, P], [D + r, f, P], f),
  ]);
  const cotes = [-1, 1].flatMap((s) => [pan([[s * D, 0, 0], [s * D, 0, P], [s * D, cy, cz], [s * D, H, 0]])]);
  const filet = mergeGeometries([...cotes, pan([[-D, H, 0], [D, H, 0], [D, cy, cz], [-D, cy, cz]]), pan([[-D, cy, cz], [D, cy, cz], [D, 0, P], [-D, 0, P]])]);
  const G = new THREE.Group(); G.name = 'petit_but';
  const A = new THREE.Mesh(cadre, new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.38, metalness: 0.05 }));
  const B = new THREE.Mesh(filet, new THREE.MeshStandardMaterial({ map: textureMaille(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 }));
  A.name = 'petit_but_cadre'; B.name = 'petit_but_filet'; A.castShadow = ombres; A.receiveShadow = B.receiveShadow = ombres;
  G.add(A, B);
  return G;
}
