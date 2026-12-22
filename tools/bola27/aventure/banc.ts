// Le banc du mode histoire (22/12/2026) : npx tsx tools/bola27/aventure/banc.ts
//   les places : chaque mission de chaque ville a un point où l'on tient debout, hors des murs, que l'on atteint à pied
//     depuis là où la voile se pose, et assez de place pour ce qu'on y joue ;
//   les règles : l'XP ne vient que du cinq contre cinq, la note, les achats, un tournoi de trois tours sans doublon, les
//     artefacts (trois par terrain et par jour, une seule prise chacun, seulement à portée) ;
//   le compte Bola : la carte part de la vraie, un vrai match n'est payé qu'une fois et par compte, relier ne baisse jamais
//     le niveau sur le terrain, et une réponse de l'app mal formée est refusée ;
//   la balade : les allures, la portée des frappes, et, dans chaque ville, des frappes au hasard qui ne finissent ni dans un
//     mur, ni dans l'eau ; arrêté, lancé, en sautant ou balle à la main, la balle part de son pied, tout de suite ;
//   les gens : ils marchent, jamais dans un mur, et le joueur ne les traverse pas ;
//   le un contre un : joué en entier par le moteur des matchs, au pouce (le stick, Tir, un dribble), à tous les niveaux : un
//     vainqueur à trois buts, annoncé une fois, au bon score ; la cage tient partout où on la pose ;
//   la brésilienne : un pouce juste, un pouce qui tremble, un qui ne connaît que la passe, un qui n'appuie pas : la balle ne saute
//     jamais d'un endroit à l'autre, le compte est bon, elle tombe quand il faut et quelqu'un la relève toujours ;
//   le temps : chaque heure et chaque météo de chaque monde donnent une lumière saine, il pleut sans y rester, et les
//     morceaux de shader de three que la ville corrige sont toujours là.
import { readFileSync } from "node:fs";
import { VILLES, creerSolide, lireVille, rueProche } from "../../../src/lib/jeu/aventure/geo.js";
import { MISSIONS, NATIONS, estRue, tableau } from "../../../src/lib/jeu/aventure/missions.js";
import { atterrir, cacheLeJeu, placer } from "../../../src/lib/jeu/aventure/places.js";
import { NEUF, acheter, avancee, delier, finir, gainReel, noteDe, ramasser, relier, statsDe, statsEnJeu, xpPour } from "../../../src/lib/jeu/aventure/progression.js";
import { lireReponse } from "../../../src/lib/jeu/aventure/compte.js";
import { MOYENNE } from "../../../src/lib/jeu/sim/caractere.js";
import { composerMission } from "../../../src/lib/jeu/equipes.js";
import { OBJETS } from "../../../src/lib/jeu/aventure/objets.js";
import { TERRAINS_LIGUE, artefactsDe } from "../../../src/lib/jeu/aventure/artefacts.js";
import { couleur, tenuesDuMatch } from "../../../src/lib/jeu/aventure/couleurs.js";
import { creerBalade, porteeDe } from "../../../src/lib/jeu/aventure/balade.js";
import { creerPassants } from "../../../src/lib/jeu/aventure/passants.js";
import { carteDe, creerDuel, forceDe, reperes } from "../../../src/lib/jeu/aventure/duel.js";
import { creerJongles } from "../../../src/lib/jeu/aventure/jongles.js";
import { creerTactile, dribbler, etatTactile, pousser, tenir } from "../../../src/lib/jeu/entrees/tactile.js";
import { chargerMesures } from "../../../src/lib/jeu/sim/clips.js";
import { ambiance, creerTemps, DEPARTS_TEMPS, METEOS } from "../../../src/lib/jeu/aventure/temps.js";
import { MORCEAUX } from "../../../src/lib/jeu/aventure/lumiere.js";

let rates = 0, bons = 0;
const dire = (ok: boolean, quoi: string) => { if (ok) bons++; else { rates++; console.log("RATÉ ", quoi); } };
chargerMesures(readFileSync(new URL("../../../public/jeu/anims/mesures.pak", import.meta.url)));
let graine = 12345; const alea = () => (graine = (Math.imul(graine, 1103515245) + 12345) >>> 0) / 4294967296;
type Bal = { y: number; etat: string; evts: unknown[]; j: { p: { x: number; z: number } }; M: { balle: { p: { x: number; z: number } } }; poser(x: number, z: number, cap: number): void; commander(dx: number, dz: number, l: number, sprint: boolean): void; avancer(dt: number): void; armer(): void; lacher(dx: number, dz: number): void; vitesse(): number };
type P = { x: number; z: number; r: number; porte?: { x: number; z: number; nx: number; nz: number }; terrain?: { x: number; z: number; a: number; b: number } };

for (const ville of Object.keys(VILLES)) {
  const o = readFileSync(new URL(`../../../public/jeu/aventure/${ville}.bin`, import.meta.url)), donnees = lireVille(o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer), solide = creerSolide(donnees.bats);
  const places = placer(ville, { donnees, solide }) as Record<string, P>;
  for (const m of MISSIONS.filter((q) => q.ville === ville)) {
    const p = places[m.id], q = { x: p.x, z: p.z }; solide.glisser(q, 0.45, 0);
    const recul = Math.hypot(q.x - p.x, q.z - p.z), a = atterrir(p, { donnees, solide }), chemin = solide.libre(a.x, a.z, q.x, q.z, 1.5);
    const demi = VILLES[ville as keyof typeof VILLES].demi;
    dire(!solide.hauteur(p.x, p.z) && recul < 1.5, `${ville}/${m.id} : la place est dans un mur (repoussé de ${recul.toFixed(1)} m)${p.terrain ? ` ; terrain ${(p.terrain.a * 2).toFixed(0)} × ${(p.terrain.b * 2).toFixed(0)} m` : ""}`);
    dire(!solide.hauteur(a.x, a.z) && chemin > 0.85, `${ville}/${m.id} : on ne l'atteint pas à pied (${(chemin * 100).toFixed(0)} %)`);
    if (m.type === "duel") { const { ux, uz } = p as P & { ux: number; uz: number }; let murs = 0; for (let l = -10.2; l <= 10.2; l += 0.6) for (let t = -4.9; t <= 4.9; t += 0.49) if (solide.hauteur(p.x + ux * l - uz * t, p.z + uz * l + ux * t)) murs++; dire(!murs, `${ville}/${m.id} : la cage est dans un mur (${murs} points)`);
      const R = reperes(p as never), cache = cacheLeJeu(Object.values(places)), ici = (X: number, Z: number, e: number) => { const v = R.versVille(X, Z); return cache(v.x, v.z, e); }; // (derrière le but du joueur : ni tronc ni mât devant l'œil)
      dire([11, 14, 16.7].every((Z) => [-2.8, 0, 2.8].every((X) => ici(X, Z, 0))) && ici(6, 15, 3) && !ici(0, -15, 1.5) && !ici(9, 0, 3), `${ville}/${m.id} : rien devant la caméra`); }
    dire(Math.max(Math.abs(p.x), Math.abs(p.z)) < demi - 40, `${ville}/${m.id} : au bord de la carte`);
    if (m.type === "match" && !("salle" in m && m.salle)) dire(!!p.terrain && !solide.hauteur(p.terrain.x, p.terrain.z), `${ville}/${m.id} : pas de terrain dégagé à cet endroit`);
  }
  // la ville telle qu'on la parcourt : ses arbres sont solides, sauf là où l'on joue
  const V = VILLES[ville as keyof typeof VILLES] as unknown as { x: number; z: number; demi: number }, lieux = Object.entries(places).map(([id, p]) => { const a = atterrir(p, { donnees, solide }); return { id, x: V.x + p.x, z: V.z + p.z, px: V.x + a.x, pz: V.z + a.z, r: p.r }; });
  solide.planter(donnees.arbres.filter((a) => !Object.values(places).some((p) => Math.hypot(p.x - a.x, p.z - a.z) < p.r)), 0.2, 3.2);
  const B = creerBalade(solide, { ox: V.x, oz: V.z, demi: V.demi, places: () => lieux, rue: (x: number, z: number) => rueProche(donnees.routes, x, z, 4) } as never) as unknown as Bal, mur = (x: number, z: number, y = 0) => solide.hauteur(x - V.x, z - V.z) > y + 0.05;
  let dansMur = 0, mouille = 0, coince = 0; B.poser(lieux[0].px, lieux[0].pz, 0);
  for (let n = 0; n < 40; n++) {
    const a = alea() * 6.283, dx = Math.sin(a), dz = Math.cos(a), p = alea(); B.armer(); for (let t = 0; t < p; t += 1 / 30) { B.commander(dx, dz, 0, false); B.avancer(1 / 30); } B.lacher(dx, dz);
    let k = 0; while (B.etat !== "libre" && k++ < 400) B.avancer(1 / 60); if (k >= 400) coince++; if (mur(B.j.p.x, B.j.p.z, B.y)) dansMur++; if (B.y === 0 && solide.eau(B.j.p.x - V.x, B.j.p.z - V.z)) mouille++;
    for (let q = 0; q < 45; q++) { B.commander(-dz, dx, 1, q > 15); B.avancer(1 / 30); } if (mur(B.j.p.x, B.j.p.z, B.y + 0.6)) dansMur++; B.evts.length = 0;
  }
  dire(!dansMur && !mouille && !coince, `${ville} : 40 frappes, ${dansMur} dans un mur, ${mouille} dans l'eau, ${coince} sans fin`);
  { // n'importe quoi pendant qu'il prend la balle qui retombe : rien ne se coince, elle revient toujours à ses pieds
    const T = B as never as { charge: object | null; recoit: number | null; main: string; annuler(): void; sauter(): void; ballon(vers?: string): void; M: { balle: { p: { x: number; z: number }; possesseur: number | null } } }; let perdus = 0;
    for (let n = 0; n < 40; n++) {
      const a = alea() * 6.283, dx = Math.sin(a), dz = Math.cos(a), p = 0.1 + alea() * 0.6; B.commander(0, 0, 0, false); B.armer(); for (let t = 0; t < p; t += 1 / 30) B.avancer(1 / 30); B.lacher(dx, dz); let k = 0; while (B.etat !== "vol" && k++ < 90) B.avancer(1 / 60); while (B.etat === "vol" && k++ < 900) B.avancer(1 / 60);
      for (let q = 0; q < 70; q++) { const o = Math.floor(alea() * 150), c = alea() * 6.283; if (o === 0) T.ballon(); else if (o === 1) T.sauter(); else if (o === 2) B.armer(); else if (o === 3) B.lacher(dx, dz); else if (o < 8) B.commander(Math.sin(c), Math.cos(c), alea(), alea() < 0.3); B.avancer(1 / 60); }
      if (T.charge) T.annuler(); B.commander(0, 0, 0, false); for (let q = 0; q < 240; q++) B.avancer(1 / 60);
      const b = T.M.balle; if (B.etat !== "libre" || T.recoit != null || (T.main === "pied" && (b.possesseur !== 0 || !(Math.hypot(b.p.x - B.j.p.x, b.p.z - B.j.p.z) < 1.6)))) perdus++; if (T.main !== "pied") T.ballon("pied"); B.evts.length = 0;
    }
    dire(!perdus, `${ville} : des ordres au hasard pendant qu'il la prend, ${perdus} fois coincé sur 40`);
  }
  const F = creerPassants(donnees.routes, solide, { ox: V.x, oz: V.z, nombre: 14, places: lieux as never }), q0 = lieux[0]; F.semer(q0.px, q0.pz); const J = { x: q0.px, y: 0, z: q0.pz, vx: 0, vz: 0 }, avant = F.gens.map((g) => [g.x, g.z]); let emmures = 0, traverses = 0, bouge = 0;
  for (let k = 0; k < 600; k++) { // le joueur court d'une personne à l'autre
    const c = F.gens[Math.floor(k / 60) % F.gens.length], l = Math.hypot(c.x - J.x, c.z - J.z) || 1; J.vx = ((c.x - J.x) / l) * 8; J.vz = ((c.z - J.z) / l) * 8; J.x += J.vx / 30; J.z += J.vz / 30; if (k === 300) F.voir("atterrit", J.x, J.z); F.avancer(1 / 30, J);
    F.gens.forEach((g, i) => { if (!g.on) return; if (mur(g.x, g.z)) emmures++; if (Math.hypot(g.x - J.x, g.z - J.z) < 0.3 && !mur(J.x, J.z)) traverses++; bouge += Math.min(1, Math.hypot(g.x - avant[i][0], g.z - avant[i][1])); avant[i] = [g.x, g.z]; });
  }
  dire(F.gens.filter((g) => g.on).length > 9 && !emmures && traverses < 12 && bouge > 60, `${ville} : les gens (${F.gens.filter((g) => g.on).length} là, ${emmures} dans un mur, ${traverses} traversés, ${bouge.toFixed(0)} m parcourus)`);
  { // deux qui se font des passes : le jeu des matchs. Le joueur au milieu, ils gardent la balle ; il court entre eux, elle ne le traverse pas ; il s'en va, ils reprennent
    type Paire = { e: null | { M: { evts: { type: string; j?: number; rate?: boolean }[]; balle: { possesseur: number | null } }; libre: boolean }; on: boolean; i0: number; balle: { x: number; y: number; z: number }; milieu: { x: number; z: number } };
    let paires = 0, seuls = 0, rates = 0, travers = 0, milieu = 0, dedans = 0, murs = 0, apres = 0, muets = 0;
    for (let n = 0; n < 5; n++) {
      const G = creerPassants(donnees.routes, solide, { ox: V.x, oz: V.z, nombre: 6, graine: 7 + n * 13, places: lieux as never }), u = G.unites.find((q) => q.genre === "passe") as unknown as Paire, q = lieux[n % lieux.length]; for (let k = 0; k < 40 && !u.on; k++) G.semer(q.px, q.pz); if (!u.on) continue; paires++;
      const L = { x: 0, y: 0, z: 0, vx: 0, vz: 0 }, m = u.milieu, loin = () => { L.x = m.x + 25; L.z = m.z + 20; L.vx = L.vz = 0; }, deux = [G.gens[u.i0], G.gens[u.i0 + 1]];
      const jouer = (s: number, bouger: (t: number) => void = () => {}) => { let passes = 0; for (let t = 0; t < s; t += 1 / 60) { bouger(t); G.avancer(1 / 60, L); if (!u.on || !u.e) return -1; for (const e of u.e.M.evts) { if (e.type === "passe") { passes++; const o = deux[e.j === 4 ? 1 : 0], B = u.balle, dx = o.x - B.x, dz = o.z - B.z, k = Math.max(0, Math.min(1, ((L.x - B.x) * dx + (L.z - B.z) * dz) / (dx * dx + dz * dz))); if (Math.hypot(L.x - B.x - dx * k, L.z - B.z - dz * k) < 0.8) travers++; } if (e.type === "controle" && e.rate) rates++; } if (deux.some((g) => mur(g.x, g.z)) || mur(u.balle.x, u.balle.z, u.balle.y)) murs++; if (L.y < 1 && u.e.libre && u.balle.y < 1.6 && Math.hypot(u.balle.x - L.x, u.balle.z - L.z) < 0.2) dedans++; } return passes; };
      loin(); seuls += jouer(20) / 20; jouer(1, () => { L.x = m.x; L.z = m.z; }); travers = 0; jouer(5); milieu += travers;
      let c = alea() * 6.28; jouer(12, () => { c += (alea() - 0.5) * 0.5; const vx = Math.sin(c) * 4, vz = Math.cos(c) * 4; if (Math.hypot(L.x + vx / 60 - m.x, L.z + vz / 60 - m.z) > 4.5) { c += Math.PI; return; } L.vx = vx; L.vz = vz; L.x += vx / 60; L.z += vz / 60; });
      loin(); const p = jouer(12); apres += p / 12; if (p < 3) muets++;
    }
    dire(paires > 2 && seuls / paires > 0.4 && !rates && !milieu && !dedans && !murs && !muets, `${ville} : ${paires} duos, ${(seuls / paires).toFixed(2)} passe par seconde (${(apres / paires).toFixed(2)} après la bousculade, ${muets} arrêtés), ${rates} contrôle raté, ${milieu} passe à travers le joueur, ${dedans} images la balle en lui, ${murs} dans un mur`);
  }
}
{ // les allures et la portée, dans le vide
  const vide = { hauteur: () => 0, glisser: () => false, toit: () => null };
  for (const [nom, l, sprint, a, b] of [["marche", 0.3, false, 1, 2.2], ["course", 1, false, 4, 5.6], ["sprint", 1, true, 9.8, 10.9]] as const) { const B = creerBalade(vide as never) as unknown as Bal; B.poser(0, 0, 0); for (let k = 0; k < 270; k++) { B.commander(0, 1, l, sprint); B.avancer(1 / 30); } const d = Math.hypot(B.M.balle.p.x - B.j.p.x, B.M.balle.p.z - B.j.p.z); dire(B.vitesse() > a && B.vitesse() < b && d < 4.5, `${nom} : ${B.vitesse().toFixed(1)} m/s, la balle à ${d.toFixed(1)} m`); }
  for (const p of [0.1, 0.5, 1]) { const B = creerBalade(vide as never, { demi: 2000 } as never) as unknown as Bal; B.poser(0, 0, 0); B.armer(); for (let t = 0; t < p; t += 1 / 60) { B.commander(0, 1, 0, false); B.avancer(1 / 60); } B.lacher(0, 1); let k = 0; while (B.etat !== "libre" && k++ < 500) B.avancer(1 / 60); dire(Math.abs(B.j.p.z - porteeDe(p)) < porteeDe(p) * 0.12 + 3, `frappe à ${p} : ${B.j.p.z.toFixed(0)} m, voulu ${porteeDe(p).toFixed(0)} m`); }
}
{ // la frappe de la ville : le coup de pied des matchs ; où qu'il en soit, la balle part de son pied, tout de suite
  type Tir = Bal & { M: { t: number; balle: { p: { x: number; y: number; z: number }; v: { x: number; z: number } } }; j: { cap: number; arme: number | null; ct: { x: number; y: number; z: number } }; ballon(vers: string): void; montrer(dx: number, dz: number): void; sauter(): void };
  const vide = { hauteur: () => 0, glisser: () => false, toit: () => null }, PAS = 1 / 60, creer = () => { const B = creerBalade(vide as never, { demi: 4000 } as never) as unknown as Tir; B.poser(0, 0, 0); return B; };
  const cas: [string, number, (B: Tir) => void][] = [["à l'arrêt", 0.5, () => {}], ["en marchant", 0.5, (B) => B.commander(0, 1, 0.35, false)], ["lancé", 0.5, (B) => B.commander(0, 1, 1, false)], ["en grand sprint", 0.5, (B) => B.commander(0, 1, 1, true)], ["balle à la main", 0.5, (B) => B.ballon("main")], ["balle à la main, lancé", 0.5, (B) => { B.ballon("main"); B.commander(0, 1, 1, false); }], ["en sautant", 1.05, (B) => B.commander(0, 1, 0.8, false)]];
  for (const [nom, delai, prep] of cas) {
    let tard = 0, loin = 0, saute = 0, tourne = 0, partie = 0;
    for (let n = 0; n < 40; n++) {
      const B = creer(), b = B.M.balle, a = (alea() - 0.5) * 2 * Math.PI * (n % 4 ? 0.25 : 1), dx = Math.sin(a), dz = Math.cos(a), avant = 0.6 + alea() * 1.6, charge = 0.05 + alea() * 0.9; prep(B); for (let t = 0; t < avant; t += PAS) B.avancer(PAS);
      if (nom === "en sautant") B.sauter(); B.armer(); for (let t = 0; t < charge; t += PAS) { B.montrer(dx, dz); B.avancer(PAS); } B.lacher(dx, dz);
      const t0 = B.M.t; let q = { ...b.p }, cap = B.j.cap, k = 0; while (k++ < 120) { B.avancer(PAS); if (B.etat === "vol") break; if (k > 1) saute = Math.max(saute, Math.hypot(b.p.x - q.x, b.p.y - q.y, b.p.z - q.z) / PAS); q = { ...b.p }; const c = B.j.cap - cap; tourne = Math.max(tourne, Math.abs(Math.atan2(Math.sin(c), Math.cos(c))) / PAS); cap = B.j.cap; }
      if (B.etat === "vol") partie++; tard = Math.max(tard, B.M.t - t0); const c = B.j.ct, d = Math.hypot(c.x - B.j.p.x, c.z - B.j.p.z); if (d < 0.3 || d > 0.74 || c.y > 0.55) loin++;
    }
    dire(partie === 40 && tard < delai && !loin && saute < 16 && tourne < 16, `frappe ${nom} : ${partie}/40 parties, ${tard.toFixed(2)} s au plus tard, ${loin} hors du pied, la balle à ${saute.toFixed(0)} m/s avant le pied, il tourne à ${tourne.toFixed(0)} rad/s`);
  }
  // il se pose : la balle retombe vers lui, il la prend de la cuisse, de la poitrine ou du pied, puis la pose ; jamais à travers lui
  type Vers = (t: number, h: number, r: number) => [number, number, boolean]; // (de combien il tourne le stick, combien, et la touche du sprint)
  const poses: [string, Vers, boolean?][] = [["sans rien toucher", () => [0, 0, false]], ["droit devant", () => [0, 1, false]], ["à petits pas", () => [0, 0.35, false]], ["de côté", (_t, _h, r) => [r < 0.5 ? 1.57 : -1.57, 1, false]], ["en se retournant", () => [Math.PI, 1, false]], ["en grand sprint", () => [0, 1, true]], ["au hasard", (t, _h, r) => [6 * Math.sin(t * (1 + r) + r * 9), 0.4 + 0.6 * r, r > 0.6]], ["devant une mission", () => [0, 0, false], true]];
  for (const [nom, stick, mission] of poses) {
    let prises = 0, posees = 0, dedans = 0, vite = 0, tard = 0; const N = 40, gestes = new Set<string>();
    for (let n = 0; n < N; n++) {
      const h = alea() * 6.28, dx = Math.sin(h), dz = Math.cos(h), r = alea(), charge = 0.05 + alea() * 0.9, l = { id: "m", x: 0, z: 0, px: 0, pz: 0 }, B = creerBalade(vide as never, { demi: 4000, places: () => (mission ? [l] : []) } as never) as unknown as Tir & { evts: { type: string }[]; j: { g: { nom: string } | null } }, b = B.M.balle; B.poser(0, 0, 0);
      const frapper = (p: number) => { const d = porteeDe(p); l.x = B.j.p.x + dx * d; l.z = B.j.p.z + dz * d; l.px = l.x - dx * 3; l.pz = l.z - dz * 3; B.armer(); for (let t = 0; t < p; t += PAS) B.avancer(PAS); B.lacher(dx, dz); let k = 0; while (B.etat !== "vol" && k++ < 90) B.avancer(PAS); while (B.etat === "vol" && k++ < 900) B.avancer(PAS); };
      for (let s = 0; s < n % 5; s++) { frapper(0.1); for (let k = 0; k < 90; k++) B.avancer(PAS); } // (ce qu'il lui tend change à chaque fois)
      frapper(charge); B.evts.length = 0; const cap = B.j.cap; let prise = 0, sol = 0, q = { ...b.p };
      for (let t = PAS; t < 1.6; t += PAS) {
        const [a, l, s] = stick(t, cap, r); B.commander(Math.sin(cap + a), Math.cos(cap + a), l, s); B.avancer(PAS); if (!prise && B.evts.some((e) => (e as { type: string }).type === "controle")) { prise = t; gestes.add(B.j.g?.nom ?? ""); } if (prise && !sol && b.p.y < 0.13) sol = t;
        if (b.p.y > 0.3 && b.p.y < 1.75 && Math.hypot(b.p.x - B.j.p.x, b.p.z - B.j.p.z) < 0.12) dedans++; vite = Math.max(vite, Math.hypot(b.p.x - q.x, b.p.y - q.y, b.p.z - q.z) / PAS); q = { ...b.p };
      }
      if (prise) prises++; if (sol) posees++; tard = Math.max(tard, prise);
    }
    dire(prises === N && posees === N && tard < 0.8 && dedans <= 1 && vite < 17 && gestes.size >= 3, `il se pose ${nom} : ${prises}/${N} prises (${tard.toFixed(2)} s au plus tard, ${gestes.size} gestes), ${posees} posées au sol, ${dedans} pas à travers lui, la balle à ${vite.toFixed(0)} m/s au plus`);
  }
  // la visée tourne pendant qu'il charge : il tourne autour de sa balle, sans la toucher ni lui marcher dessus
  for (const vite of [60, 120, -200, 300]) { const B = creer(), b = B.M.balle; for (let k = 0; k < 20; k++) B.avancer(PAS); const x = b.p.x, z = b.p.z; let pres = 9, arme = 0; B.armer(); for (let t = 0; t < 2.5; t += PAS) { const a = (vite * t * Math.PI) / 180; B.montrer(Math.sin(a), Math.cos(a)); B.avancer(PAS); pres = Math.min(pres, Math.hypot(b.p.x - B.j.p.x, b.p.z - B.j.p.z)); if (B.j.arme != null) arme++; } dire(pres > 0.4 && Math.hypot(b.p.x - x, b.p.z - z) < 0.05 && arme > 20, `la visée tourne à ${vite}°/s : à ${pres.toFixed(2)} m de sa balle, bougée de ${Math.hypot(b.p.x - x, b.p.z - z).toFixed(2)} m, prêt ${arme} pas sur 150`); }
}

for (const m of MISSIONS) dire(estRue(m) === !("xp" in m && m.xp) || m.type === "boutique", `${m.id} : l'XP est réservée au cinq contre cinq`);
const neuf = NEUF as never as { pieces: number; xp: number; artefacts: object };
dire(noteDe(neuf) === 76 && noteDe({ ...neuf, xp: xpPour(80) }) === 80, "la note part de 76 et suit l'XP");
const apres = finir(neuf as never, MISSIONS.find((m) => m.id === "quartier") as never, { gagne: true } as never) as { p: { pieces: number; xp: number } };
dire(apres.p.xp === 120 && apres.p.pieces === neuf.pieces + 40, "gagner un match rapporte ses pièces et son XP");
dire((finir(neuf as never, MISSIONS[0] as never, { gagne: false } as never) as { p: unknown }).p === neuf, "perdre ne change rien");
const cher = [...OBJETS].sort((a, b) => b.prix - a.prix)[0]; dire(acheter({ ...neuf, objets: [], porte: {}, pieces: cher.prix - 1 } as never, cher as never) === null, "on n'achète pas sans les pièces");
for (const n of NATIONS) for (let g = 0; g < 40; g++) { const t = tableau(n.id, g * 7919), l = new Set(t.map((x) => x.nation)); dire(l.size === 3 && !l.has(n.id), `tableau ${n.id}/${g} : trois adversaires différents`); for (const x of t) { const [a, b] = tenuesDuMatch(n.id, x.nation); if (couleur(a) === couleur(b)) dire(false, `${n.id} contre ${x.nation} : la même couleur`); } }
const T = { id: "essai", lat: 50.6824, lon: 3.1784 }, l = artefactsDe(T as never, "2026-12-27") as { id: string }[];
dire(l.length === 3 && new Set(l.map((a) => a.id)).size === 3, "trois artefacts différents par terrain et par jour");
const un = ramasser(neuf as never, T.id, l[0] as never, "2026-12-27"); dire(!!un && ramasser(un as never, T.id, l[0] as never, "2026-12-27") === null && ramasser(un as never, T.id, l[0] as never, "2026-12-28") !== null, "un artefact se prend une fois par jour");
const F = TERRAINS_LIGUE.find((t) => t.id === "ligue-peronne")!, plus = (jour: string) => { const a = (artefactsDe(F as never, jour) as { stat: string; mot: string; pieces: number }[])[0], p = ramasser(neuf as never, F.id, a as never, jour) as { stats: Record<string, number>; pieces: number }; return `${a.mot.split(" ")[0]} ${p.stats[a.stat]} ${p.pieces - neuf.pieces}`; };
dire(TERRAINS_LIGUE.length === 2 && plus("2026-12-26") === "+1 1 30" && plus("2026-12-27") === "+3 3 90", "les deux terrains de la ligue, et la finale qui compte triple le 27 décembre");
// ── le compte Bola : la vraie carte, les vrais matchs ──
{
  type Partie = typeof neuf & { carte: { note: number; nom: string; matchs: unknown[] } | null; reels: Record<string, string[]>; stats: Record<string, number> }; type Lien = { p: Partie; premiere: boolean; neufs: { cle: string }[]; xp: number; pieces: number };
  const jeu = (p: unknown) => statsEnJeu(p as never) as Record<string, number>, montre = (p: unknown) => Object.fromEntries((statsDe(p as never) as { nom: string; v: number }[]).map((s) => [s.nom, s.v]));
  const vrai = (n: number, plus = {}) => ({ cle: `s1-j${n}`, date: `${n} déc.`, buts: 2, passes: 1, resultat: "V", mvp: false, titre: false, points: { TIR: 2 }, ...plus });
  const reponse = { v: 1, nom: " Ilyes ", pseudo: "ilyes", numero: 10, photo: "https://exemple.fr/p.jpg", sfl: true, poste: "MC/AT", stats: { VIT: 84, TIR: 90, PAS: 89, DRI: 92, DEF: 72, PHY: 69 }, note: 83, repere: "abc", matchs: [vrai(3), vrai(2), vrai(1)] };
  const lu = (plus = {}) => lireReponse({ ...reponse, ...plus } as never) as never, pose = (p: unknown, plus = {}) => relier(p as never, lu(plus)) as unknown as Lien;
  const a = pose(neuf), g = gainReel(vrai(3) as never), b = pose(a.p), c = pose(a.p, { matchs: [vrai(5, { mvp: true }), vrai(4), vrai(3), vrai(2), vrai(1)] });
  dire(a.premiere && a.neufs.length === 1 && a.neufs[0].cle === "s1-j3" && a.p.xp === g.xp && a.p.pieces === neuf.pieces + g.pieces && a.p.carte!.nom === "Ilyes", "le compte relié : seul le dernier vrai match compte, pas toute la saison");
  dire(!b.premiere && !b.neufs.length && b.p.xp === a.p.xp && b.p.pieces === a.p.pieces, "relire la carte ne paie pas deux fois");
  dire(c.neufs.length === 2 && c.xp === 2 * g.xp + 120 && pose(c.p, { matchs: [vrai(5, { mvp: true })] }).neufs.length === 0, "deux nouveaux vrais matchs, payés une fois chacun, le MVP en plus");
  const sorti = delier(c.p as never) as unknown as Partie, retour = pose(sorti), autre = pose(sorti, { repere: "xyz" });
  dire(!sorti.carte && sorti.xp === c.p.xp && !retour.premiere && !retour.neufs.length && autre.premiere && autre.neufs.length === 1, "se déconnecter garde ce qui est gagné ; revenir ne repaie rien ; un autre compte a les siens");
  dire(noteDe({ ...a.p, xp: 0 } as never) === 83 && noteDe({ ...a.p, xp: xpPour(80) } as never) === 87 && montre({ ...a.p, xp: 0 }).DRI === 92 && montre({ ...a.p, xp: xpPour(78) }).DEF === 74, "la note et les six stats partent de la vraie carte, et ce qu'on gagne s'ajoute");
  const plein = { ...a.p, xp: 99999, stats: { dri: 12 } }; dire(noteDe(plein as never) === 99 && avancee(plein as never) === 1 && Math.max(...Object.values(jeu(plein)), ...Object.values(montre(plein))) === 99, "jamais plus de 99");
  dire(Object.entries(MOYENNE).every(([k, v]) => jeu(neuf)[k] === v), "au départ, on joue comme la carte moyenne de la ligue, comme avant");
  for (const S of [reponse.stats, { VIT: 75, TIR: 75, PAS: 75, DRI: 75, DEF: 75, PHY: 75 }, { VIT: 40, TIR: 99, PAS: 60, DRI: 81, DEF: 82, PHY: 83 }]) for (const xp of [0, 100, 900, 5000]) { const n = { ...neuf, xp }, l = pose(n, { stats: S, matchs: [] }).p, x = jeu(n), y = jeu(l); dire(Object.keys(x).every((k) => y[k] >= x[k] && y[k] >= Math.min(99, S[k as "VIT"])), "relier sa carte ne rend jamais moins fort"); }
  { // sur le terrain : sa carte montrée est la vraie, ses points faibles ne le freinent pas ; au un contre un aussi
    const n = { ...a.p, xp: 0 }, toi = { nom: "Ilyes", stats: montre(n), jeu: jeu(n), note: noteDe(n as never), poste: "MC/AT", numero: 10 }, E = (composerMission(3, { toi, vrais: [true, false] } as never) as unknown as (typeof toi & { qui: string })[][])[0];
    dire(E[4].qui === "toi" && E[4].nom === "Ilyes" && E[4].note === 83 && E[4].stats.DEF === 72 && E[4].jeu.DEF === MOYENNE.DEF && E[4].jeu.DRI === 92 && E[4].numero === 10 && new Set(E.slice(0, 5).map((x) => x.numero)).size === 5, "dans un cinq contre cinq : son nom, son numéro, sa note, sa vraie carte");
    const k = (t: unknown) => (creerDuel({ toi: t, graine: 2 } as never) as unknown as { M: { joueurs: { k: { ruse: number; suit: number } }[] } }).M.joueurs[4].k, x = k(jeu(n)), y = k(jeu(neuf)); dire(x.ruse > y.ruse && x.suit === y.suit, "au un contre un : son vrai dribble compte");
  }
  for (const k of ["", "abc"]) dire(!lireReponse({ ...reponse, v: k } as never), "une réponse d'une autre version est refusée");
  for (const f of [null, {}, { ...reponse, stats: { VIT: 80 } }, { ...reponse, matchs: null }, { ...reponse, repere: "" }, { ...reponse, note: "83" }]) dire(!lireReponse(f as never), "une réponse mal formée est refusée");
  const fou = lireReponse({ ...reponse, note: 500, photo: "javascript:alert(1)", poste: "<b>", numero: -4, stats: { ...reponse.stats, VIT: 1e9 }, matchs: [null, { cle: "" }, vrai(1, { buts: 1e6, resultat: "X", points: { TIR: 400, FAUX: 3 } })] } as never) as unknown as { note: number; photo: null; poste: string; numero: number; stats: { VIT: number }; matchs: { buts: number; resultat: null; points: object }[] };
  dire(fou.note === 99 && fou.photo === null && fou.poste === "AT" && fou.numero === 0 && fou.stats.VIT === 99 && fou.matchs.length === 1 && fou.matchs[0].buts === 50 && fou.matchs[0].resultat === null && JSON.stringify(fou.matchs[0].points) === '{"TIR":20}', "ce que dit l'app est remis dans les bornes");
}
// ── le temps qu'il fait ──
for (const monde of ["nord", "rio", "tokyo"] as const) {
  let sain = true, midi = 0, minuit = 9;
  for (let h = 0; h < 24; h += 0.25) for (const m of Object.values(METEOS)) {
    const a = ambiance({ h, couvert: m.couvert, pluie: m.pluie, mouille: m.pluie, monde }) as { soleil: number[]; couleur: number[]; force: number; zenith: number[]; horizon: number[]; ambiance: { couleur: number[]; force: number }; allume: number; fenetres: number; brume: number[]; expo: number };
    const v = [...a.soleil, ...a.couleur, a.force, ...a.zenith, ...a.horizon, ...a.ambiance.couleur, a.ambiance.force, a.allume, a.fenetres, ...a.brume, a.expo]; if (!v.every(Number.isFinite) || Math.abs(Math.hypot(...a.soleil) - 1) > 1e-6 || a.soleil[1] < 0.1 || a.force < 0 || a.allume < 0 || a.allume > 1 || a.brume[0] >= a.brume[1]) sain = false;
    if (h === 12) midi = Math.max(midi, a.allume); if (h === 0) minuit = Math.min(minuit, a.allume);
  }
  dire(sain, `${monde} : une heure ou une météo donne une lumière impossible`); dire(midi < 0.05 && minuit > 0.95, `${monde} : les réverbères s'allument la nuit, pas à midi`);
  for (let g = 0; g < DEPARTS_TEMPS[monde].length; g++) { const [h, m] = DEPARTS_TEMPS[monde][g] as [number, string], t = creerTemps({ monde, graine: g + 1, heure: h, meteo: m } as never); let pluie = 0, sec = 0, n = 0; for (let k = 0; k < 40 * 60 * 4; k++) { t.avancer(0.25); n++; if (t.T.pluie > 0.5) pluie++; if (t.T.couvert < 0.2) sec++; } dire(pluie / n > 0.05 && pluie / n < 0.45 && sec / n > 0.1, `${monde}, départ ${g} : en quarante minutes, il pleut ${Math.round((pluie / n) * 100)} % du temps, il fait beau ${Math.round((sec / n) * 100)} %`); }
}
// ── le un contre un, joué au pouce ──
{
  const R = reperes({ x: 12, z: -7, ux: 0.6, uz: 0.8 }), a = R.versVille(1.5, -4), b = R.versCage(a.x, a.z), d = R.tourner({ x: 0, y: 2, z: -1 }, { x: 0, y: 0, z: 0 }), m = R.versVille(0, 0), q = R.versVille(0, -1);
  dire(Math.hypot(b.x - 1.5, b.z + 4) < 1e-9 && Math.hypot(d.x - 0.6, d.z - 0.8) < 1e-9 && d.y === 2 && Math.hypot(q.x - m.x - Math.sin(R.a + Math.PI), q.z - m.z - Math.cos(R.a + Math.PI)) < 1e-9, "la cage : du moteur à la ville et retour, le but à marquer du bon côté");
  type J = { p: { x: number; z: number }; v: { x: number; z: number }; cap: number }; type Mot = { type: string; a?: number; b?: number; gagne?: boolean; mot?: string; phase?: string };
  const gagnes: number[] = [];
  for (const niveau of [1, 3, 5]) for (let g = 1; g <= 3; g++) {
    const D = creerDuel({ but: 3, niveau, graine: niveau * 100 + g }) as unknown as { M: { t: number; score: number[]; phase: string; joueurs: J[]; balle: { p: { x: number; y: number; z: number } } }; phase: string; fini: boolean; avancer: (dt: number, etat: (t: number) => unknown) => Mot[] }, T = creerTactile(), M = D.M, moi = M.joueurs[4], lui = M.joueurs[9]; let t = 0, fous = 0, finis = 0, buts = 0, dernier: Mot | null = null, tir = 0, dribble = 0, mots = 0;
    for (let k = 0; !D.fini && k < 60 * 300; k++) {
      const dt = [1 / 60, 1 / 30, 1 / 45][k % 3]; t += dt; const bl = M.balle.p, dx = lui.p.x - moi.p.x, dz = lui.p.z - moi.p.z, d2 = Math.hypot(dx, dz);
      let x = bl.x - moi.p.x, z = bl.z - moi.p.z; if (D.phase === "attaque") { x = -moi.p.x * 0.3 + (d2 < 3 && dz < 0 ? (dx > 0 ? -1.4 : 1.4) : 0); z = -1; } const l = Math.hypot(x, z) || 1; pousser(T, x / l, z / l); // (le haut de l'écran : z négatif, le but adverse)
      if (D.phase === "attaque" && d2 < 2.4 && dz < 0 && t > dribble) { dribbler(T); dribble = t + 1.6; } if (D.phase === "attaque" && !tir && (moi.p.z < -3.5 || (moi.p.z < 0 && (dz > 0 || Math.abs(dx) > 1.3)))) { tenir(T, 1, true); tir = t + 0.14; } if (tir && t > tir) { tenir(T, 1, false); if (t > tir + 0.6) tir = 0; } tenir(T, 7, D.phase !== "attaque" || d2 > 3); tenir(T, 0, D.phase !== "attaque");
      for (const e of D.avancer(dt, (s: number) => etatTactile(T, s))) { if (e.type === "fini") { finis++; dernier = e; } if (e.type === "but") buts++; if (e.mot) mots++; }
      if (![moi.p.x, moi.p.z, lui.p.x, lui.p.z, bl.x, bl.y, bl.z].every(Number.isFinite) || Math.abs(moi.p.x) > 4.7 || Math.abs(bl.x) > 4.7 || Math.abs(bl.z) > 10) fous++;
    }
    const s = M.score; gagnes.push(dernier?.gagne ? 1 : 0); dire(D.fini && finis === 1 && Math.max(...s) === 3 && buts === s[0] + s[1] - 1 && dernier!.a === s[0] && dernier!.b === s[1] && dernier!.gagne === s[0] > s[1] && !fous && mots > 0, `duel niveau ${niveau}/${g} : ${s.join("-")} en ${M.t.toFixed(0)} s, ${finis} fin, ${mots} mots, ${fous} hors de la cage`);
  }
  { const [a, b, c] = [1, 3, 5].map((n) => carteDe(n) as Record<string, number>); dire(a.VIT < b.VIT && b.VIT < c.VIT && c.DEF === 90 && a.DRI === 71 && Object.keys(b).length === 6, "la carte de l'adversaire suit le niveau"); }
  dire(forceDe(1) < forceDe(3) && forceDe(5) < 1.5 && gagnes.slice(0, 3).some(Boolean), `les niveaux du un contre un (gagnés : ${gagnes.join(" ")})`); console.log(`  un contre un, au pouce : niveaux 1, 3, 5 → ${gagnes.join(" ")}`);
}
// ── la brésilienne ──
{
  type Dit = { type: string; geste?: string; dans?: number; n?: number; cause?: string; de?: number }; type Regle = { etat: { n: number; phase: string; chutes: number; record: number }; balle: { p: { x: number; y: number; z: number } }; corps: { x: number; z: number; chez: { x: number; z: number } }[]; style: () => number; avancer: (dt: number) => Dit[]; toucher: (g: string) => Dit[] };
  const R = 1.9, places = () => [0, 1, 2, 3].map((k) => { const a = (k / 4) * Math.PI * 2; return { x: Math.sin(a) * R, z: Math.cos(a) * R, cap: a + Math.PI, taille: [1, 0.95, 1.05, 1][k], ici: { x: Math.sin(a) * 2.6 + 0.3, z: Math.cos(a) * 2.6, cap: a } }; });
  const partie = (graine: number, { erreur = 0, choix = (g: string) => g, joue = true, tMax = 120 } = {}) => {
    let s = graine * 7919 + 1; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296), n01 = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283 * r());
    const J = creerJongles({ but: 30, graine, places: places(), balle: { x: 1.2, y: 0.11, z: 0.9 } } as never) as unknown as Regle; let T = 0, prevu = 0, appel: string | null = null, saut = 0, faux = 0, depuis = 0, longue = 0, touches = 0, departs = 0; const causes: Record<string, number> = {}; let av = { ...J.balle.p };
    while (T < tMax && J.etat.phase !== "gagne") {
      const dt = [1 / 60, 1 / 30, 1 / 45][Math.floor(T * 7) % 3]; T += dt; if (J.etat.phase !== "jeu") depuis += dt;
      for (const e of J.avancer(dt)) { if (e.type === "touche" && e.n !== ++touches) faux++; if (e.type === "depart") { departs++; touches = 0; longue = Math.max(longue, depuis); depuis = 0; } if (e.type === "tombe") causes[e.cause!] = (causes[e.cause!] ?? 0) + 1; if (e.type === "appel") { appel = e.geste!; prevu = T + e.dans! + n01() * erreur; } }
      if (joue && appel && T >= prevu) { J.toucher(choix(appel)); appel = null; }
      const b = J.balle.p, v = Math.hypot(b.x - av.x, b.y - av.y, b.z - av.z) / dt; if (!Number.isFinite(v) || Math.hypot(b.x, b.z) > 9 || b.y < 0.1) faux++; saut = Math.max(saut, v); av = { ...b };
    }
    return { J, T, saut, faux, causes, longue, departs };
  };
  for (let g = 1; g <= 6; g++) {
    const p = partie(g), q = partie(g, { choix: () => "passe" }), h = partie(g, { erreur: 0.3 }), z = partie(g, { joue: false, tMax: 25 }), sain = (x: ReturnType<typeof partie>) => !x.faux && x.saut < 11 && x.longue < 5.5;
    dire(p.J.etat.phase === "gagne" && !p.J.etat.chutes && p.J.style() > 1.6 && p.T < 50 && sain(p), `brésilienne ${g}, juste : ${p.J.etat.n} en ${p.T.toFixed(0)} s, ${p.J.etat.chutes} chutes, style ${p.J.style().toFixed(1)}, balle à ${p.saut.toFixed(1)} m/s, ${p.faux} faux`);
    dire(q.J.etat.phase === "gagne" && q.J.style() < p.J.style() && sain(q), `brésilienne ${g}, que des passes : ${q.J.etat.n}, style ${q.J.style().toFixed(1)}`);
    dire(h.J.etat.chutes > 4 && (h.causes.tot ?? 0) > 0 && (h.causes.tard ?? 0) > 0 && sain(h), `brésilienne ${g}, au hasard : ${h.J.etat.chutes} chutes ${JSON.stringify(h.causes)}, relevée en ${h.longue.toFixed(1)} s, balle à ${h.saut.toFixed(1)} m/s, ${h.faux} faux`);
    dire(z.departs > 2 && z.causes.tard === z.J.etat.chutes && !z.causes.tot && sain(z), `brésilienne ${g}, sans appuyer : ${z.departs} départs, ${JSON.stringify(z.causes)}, relevée en ${z.longue.toFixed(1)} s`);
  }
}
dire(MORCEAUX.lumieres, "three a changé ses lumières : lumiere.js n'y pose plus l'ombre des maisons");

console.log(`${bons} bons, ${rates} ratés`); process.exit(rates ? 1 : 0);
