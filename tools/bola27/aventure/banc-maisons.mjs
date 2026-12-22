// Le banc des maisons et des boutiques (22/12/2026) : node --no-warnings tools/bola27/aventure/banc-maisons.mjs
//   les pièces : leur lumière cuite est celle de leur plan d'aujourd'hui (sinon : cuire.mjs), leurs sondes sont saines ;
//   les seuils : on entre par la porte et seulement par elle, on ressort, et chaque tiroir, chaque trésor, chaque produit est
//     à portée d'un endroit où l'on peut aller, la pièce dans un sens ou dans l'autre ;
//   les lieux : assez de maisons par ville, devant de vraies façades, sans mur devant la porte ; les huit trésors d'un pays
//     sont tous quelque part ; la porte d'une boutique est posée sur son mur, à quelques centimètres ;
//   les règles : un endroit se fouille une fois par jour et donne la même chose toute la journée, un trésor se prend une fois,
//     un pays complet donne sa paire, et les maisons ne remplacent pas les vrais terrains.
import { existsSync, readFileSync } from 'node:fs';

const R = new URL('../../../', import.meta.url), lire = (f) => readFileSync(new URL(f, R)), A27 = 'src/lib/jeu/aventure/', de = (f) => import(new URL(A27 + f, R).href);
const [{ PLANS }, { ATLAS }, { coudre, signature }, { ajuster, cube, lireSondes }, { CORPS, caler, creerSeuils, versPorte, versVille }, geo, { tisser }, { placer }, { OUVERTES, ouvrir }, { ENDROITS, MONDES_ALBUM, PLAFOND, TRESORS, contenu, fouiller, prendre, reste, vide }, { MISSIONS }, { NEUF }, { enVente }] =
  await Promise.all(['pieces/plans.js', 'pieces/toiles.js', 'pieces/atelier.js', 'pieces/sondes.js', 'seuils.js', 'geo.js', 'facades.js', 'places.js', 'maisons.js', 'collection.js', 'missions.js', 'progression.js', 'objets.js'].map(de));
const { VILLES, creerSolide, lireVille, planRues } = geo; let bons = 0, rates = 0; const dire = (ok, quoi) => { if (ok) bons++; else { rates++; console.log('RATÉ ', quoi); } }, { hypot, sin, cos, abs, max, min } = Math;

// ── les pièces, leur lumière, et ce qu'on y atteint ──
const cuites = JSON.parse(lire('public/jeu/aventure/pieces.json')), PORTEE = 1.75; // (m : boutique.js, devant un socle)
for (const [id, P] of Object.entries(PLANS)) {
  const atlas = ATLAS[P.monde], A = P.f(atlas.toiles), J = cuites[id], magasin = !!A.cadre.baie; dire(signature(coudre(A, atlas)) === J?.signature && existsSync(new URL(`public/jeu/aventure/piece-${id}.webp`, R)), `${id} : le plan a changé, sa lumière est à refaire (cuire.mjs ${id})`);
  const S = lireSondes(A, J.sondes), C = cube(), o = { haut: [0, 0, 0], bas: [0, 0, 0], dir: [0, 0, 0], couleur: [0, 0, 0] }; let sain = true, clair = 0; const { x0, x1, z1, h } = A.cadre;
  for (let k = 0; k < 60; k++) { ajuster(S(x0 + 0.4 + ((k * 0.37) % (x1 - x0 - 0.8)), -0.5 - ((k * 0.71) % (-z1 - 1)), [0.05, 0.06, 0.1], 1, C), o); const l = [...o.haut, ...o.bas, ...o.couleur, ...o.dir]; if (!l.every(Number.isFinite) || [...o.haut, ...o.bas, ...o.couleur].some((v) => v < 0 || v > 40)) sain = false; clair += (o.haut[1] + o.couleur[1]) / 60; } dire(sain && clair > 0.02, `${id} : les sondes donnent une lumière impossible (${clair.toFixed(3)} la nuit)`);
  if (magasin) dire(existsSync(new URL(`public/jeu/aventure/vitrine-${id}.webp`, R)) && [0, 1, 2, 3, 4, 5].every((k) => A.marques[`produit${k}`]) && !A.fouilles.length, `${id} : sa vitrine ou ses socles manquent`);
  else dire(!!A.marques.collection && A.fouilles.map((f) => f.id).join() === ENDROITS[id]?.join(), `${id} : collection.js (ENDROITS) et le plan ne disent pas les mêmes endroits`);
  for (const m of [1, -1]) {
    // tout ce qu'on peut atteindre en marchant depuis la porte, de 8 cm en 8 cm
    const q = { id, x: 100, z: 50, nx: sin(0.52), nz: cos(0.52), m, cadre: A.cadre, genes: A.genes, ouvert: true }, e = 0.08, p = { x: 0, z: 0 }, vus = new Map(), file = [[0, -Math.ceil((A.cadre.porte.e + CORPS) / e) - 1]], libre = (i, j) => { p.x = i * e; p.z = j * e; if (p.z > -A.cadre.porte.e) return false; caler(q, p, CORPS); return hypot(p.x - i * e, p.z - j * e) < 0.012; };
    vus.set(file[0].join(), file[0]); if (!libre(...file[0])) dire(false, `${id} (${m}) : la porte est bouchée`); while (file.length) { const [i, j] = file.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a},${j + b}`; if (!vus.has(k) && libre(i + a, j + b)) { vus.set(k, [i + a, j + b]); file.push([i + a, j + b]); } } }
    const sols = [...vus.values()].map(([i, j]) => [i * e, j * e]), pres = (f) => sols.some(([x, z]) => f(x, z)), c = A.marques.collection, loin = [];
    for (const f of A.fouilles) if (!pres((x, z) => min(hypot(f.x - x, f.z - z), hypot(f.ox - x, f.oz - z) - 0.2) < 0.7)) loin.push(f.id); if (c && !pres((x, z) => hypot(c.x - x, c.z - z) - 0.55 < 0.7)) loin.push('le trésor');
    if (magasin) { const l = [0, 1, 2, 3, 4, 5].map((k) => A.marques[`produit${k}`]); l.forEach((t, k) => { if (!pres((x, z) => { const d = hypot(t.x - x, t.z - z); return d < PORTEE - 0.1 && l.every((u) => u === t || hypot(u.x - x, u.z - z) > d); })) loin.push(`produit ${k}`); }); }
    dire(sols.length * e * e > 5 && !loin.length, `${id} (${m}) : hors d'atteinte : ${loin.join(', ')} (${(sols.length * e * e).toFixed(1)} m² où marcher)`);
    // par la porte, oui ; à travers le mur, ou la porte fermée, non ; et l'on ressort
    const B = (x, z) => { const w = versVille(q, x, z, {}); return [w.x, w.z]; }, bat = { h: 8, genre: 0, p: Float32Array.from([B(-9, 0), B(9, 0), B(9, -16), B(-9, -16)].flat()) }, marcher = (s, l) => { const w = versVille(q, ...l[0], {}), o = {}; for (const but of l.slice(1)) for (let k = 0; k < 900; k++) { versPorte(q, w.x, w.z, o); const dx = but[0] - o.x, dz = but[1] - o.z, d = hypot(dx, dz); if (d < 0.1) break; versVille(q, o.x + (dx / d) * 0.13, o.z + (dz / d) * 0.13, w); s.glisser(w, 0.42, 0); } return versPorte(q, w.x, w.z, o); };
    const s = creerSeuils(creerSolide([bat], []), [q]), a = marcher(s, [[0.2, 4], [0, 0.6], [0, -0.7]]), dedans = s.dedans === q, b = marcher(s, [[0, -0.7], [0.1, 3]]), dehors = s.dedans === null; s.oublier(); const mur = marcher(s, [[2.6, 4], [2.6, -3]]), pasLa = s.dedans === null; q.ouvert = false; s.oublier(); const close = marcher(s, [[0, 4], [0, -3]]);
    // on entre tout droit : rien ne barre le passage avant que la caméra ait passé la porte à son tour
    if (!magasin) { q.ouvert = true; s.oublier(); const t = marcher(s, [[0, 2], [0, -2.7]]); dire(t.z < -2.55 && abs(t.x) < 0.35, `${id} (${m}) : un meuble barre l'entrée (arrêté à ${t.z.toFixed(2)}, ${t.x.toFixed(2)})`); q.ouvert = false; s.oublier(); }
    dire(a.z < -0.55 && dedans && b.z > 2.8 && dehors && mur.z > 0.35 && pasLa && close.z > 0.35 && s.dedans === null, `${id} (${m}) : le seuil (entré ${a.z.toFixed(2)} ${dedans}, sorti ${b.z.toFixed(2)} ${dehors}, mur ${mur.z.toFixed(2)}, fermée ${close.z.toFixed(2)})`);
  } dire(h > 2.2, `${id} : trop bas de plafond`);
}

// ── les lieux, dans chaque ville ──
const partout = Object.fromEntries(MONDES_ALBUM.map((m) => [m, new Set()]));
for (const ville of Object.keys(OUVERTES)) {
  const o = lire(`public/jeu/aventure/${ville}.bin`), d = lireVille(o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength)), solide = creerSolide(d.bats, d.surfaces), v = VILLES[ville], px = v.demi > 1000 ? 4096 : 2560, places = placer(ville, { donnees: d, solide });
  const plan = (r, n) => { const q = planRues(r, v.demi, n); return (x, z) => { const i = Math.floor(((x + v.demi) / (2 * v.demi)) * n), j = Math.floor(((z + v.demi) / (2 * v.demi)) * n); return i < 0 || j < 0 || i >= n || j >= n ? -8 : (q[j * n + i] - 128) / 16; }; }, portes = [], vitrines = [];
  tisser(d.bats, { monde: v.monde, rueA: plan(d.routes, px), passanteA: plan(d.routes.filter((q) => q.rang <= 3 && q.l > 5), 1024), vitrines, portes }); const L = ouvrir(ville, v.monde, { portes, vitrines, places, donnees: d, solide });
  dire(L.length >= min(4, OUVERTES[ville]) && new Set(L.map((q) => q.id)).size === L.length, `${ville} : ${L.length} maisons ouvertes`); for (const q of L) partout[v.monde].add(q.tresor);
  const bloquees = L.filter((q) => { for (const z of [0.6, 1.5, 3]) { const w = versVille(q, 0, z, {}), t = { ...w }; solide.glisser(t, 0.42, 0); if (hypot(t.x - w.x, t.z - w.z) > 0.05) return true; } return !PLANS[q.plan]; }); dire(!bloquees.length, `${ville} : un mur devant la porte de ${bloquees.map((q) => q.id).join(', ')}`);
  for (const m of MISSIONS.filter((q) => q.ville === ville && places[q.id].porte)) { // une boutique, une salle : posée sur le mur, sans qu'il dépasse
    const f = places[m.id].porte, h = (x, z) => solide.hauteur(f.x + x * f.nz + z * f.nx, f.z - x * f.nx + z * f.nz), l = [-3, -2, -1, 0, 1, 2, 3], devant = l.every((x) => !h(x, 0.004) && !h(x, 2) && !h(x, 4)), mur = l.filter((x) => h(x, -0.14) > 2.5).length; dire(abs(hypot(f.nx, f.nz) - 1) < 1e-6 && devant && mur >= 5 && h(-3, -0.14) && h(3, -0.14), `${ville}/${m.id} : la devanture n'est pas posée sur son mur (${devant ? '' : 'il dépasse, '}${mur} points sur 7)`);
    if (m.type === 'boutique') { const l = enVente(m); dire(l.length === 6 && new Set(l.map((o) => o.id)).size === 6 && l.every((o) => o.prix >= 0), `${m.id} : six produits, un par socle (${l.length})`); }
  }
}
for (const m of MONDES_ALBUM) dire(TRESORS[m].every((t) => partout[m].has(t.id)), `${m} : introuvables : ${TRESORS[m].filter((t) => !partout[m].has(t.id)).map((t) => t.nom).join(', ')}`);

// ── les règles ──
const J = '2026-12-22', H = '2026-12-23', neuf = { ...NEUF }, un = fouiller(neuf, 'essai-1', 'canape', J);
dire(!!un && vide(un.p, 'essai-1', 'canape', J) && fouiller(un.p, 'essai-1', 'canape', J) === null && !!fouiller(un.p, 'essai-1', 'canape', H) && !vide(neuf, 'essai-1', 'canape', J), 'un endroit se fouille une fois par jour'); dire(JSON.stringify(contenu('a', 'b', J)) === JSON.stringify(contenu('a', 'b', J)), 'un endroit donne la même chose toute la journée');
{ let n = 0, art = 0, s = 0; for (let k = 0; k < 4000; k++) { const t = contenu(`maison-${k % 50}`, `endroit-${k % 7}`, `jour-${k}`); n++; if (t.type === 'artefact') art++; else s += t.n; } dire(art / n > 0.04 && art / n < 0.1 && s / (n - art) > 10 && s / (n - art) < 26, `ce que rapporte un tiroir : ${(s / (n - art)).toFixed(1)} pièces, ${((art / n) * 100).toFixed(1)} % d'artefacts`); }
{ let p = neuf; for (let j = 0; j < 400; j++) for (const e of ENDROITS.sejour) p = fouiller(p, 'essai-2', e, `jour-${j}`)?.p ?? p; dire(max(...Object.values(p.stats)) <= PLAFOND, `les maisons ne montent pas une statistique de plus de ${PLAFOND} (${JSON.stringify(p.stats)})`); }
for (const m of MONDES_ALBUM) { let p = neuf, prime = null; const l = TRESORS[m]; l.forEach((t, k) => { const r = prendre(p, t.id, J); dire(!!r && r.trouve.n === k + 1 && prendre(r.p, t.id, H) === null, `${t.id} : un trésor se prend une fois`); p = r.p; prime = r.trouve.prime; if (k < l.length - 1) dire(!prime, `${m} : la paire vient avec le dernier objet`); }); dire(!!prime && p.objets.includes(prime.id), `${m} : le pays complet donne sa paire`); }
{ const q = { id: 'x', plan: 'garage', tresor: 'pave' }, r = reste(neuf, q, J), s = reste(prendre(fouiller(neuf, 'x', 'casier', J).p, 'pave', J).p, q, J); dire(r.endroits.length === 4 && r.tresor === 'pave' && s.endroits.length === 3 && s.tresor === null, "ce qu'il reste dans une maison"); }

console.log(`${bons} bons, ${rates} ratés`); process.exit(rates ? 1 : 0);
