// Le banc du mode histoire (22/12/2026) : npx tsx tools/bola27/aventure/banc.ts
//   les places : chaque mission de chaque ville a un point où l'on tient debout, hors des murs, que l'on atteint à pied
//     depuis là où la voile se pose, et assez de place pour ce qu'on y joue ;
//   les règles : l'XP ne vient que du cinq contre cinq, la note, les achats, un tournoi de trois tours sans doublon, les
//     artefacts (trois par terrain et par jour, une seule prise chacun, seulement à portée) ;
//   la balade : les allures, la portée des frappes, et, dans chaque ville, des frappes au hasard qui ne finissent ni dans un
//     mur, ni dans l'eau ;
//   les gens : ils marchent, jamais dans un mur, et le joueur ne les traverse pas ;
//   le temps : chaque heure et chaque météo de chaque monde donnent une lumière saine, il pleut sans y rester, et les
//     morceaux de shader de three que la ville corrige sont toujours là.
import { readFileSync } from "node:fs";
import { VILLES, creerSolide, lireVille, rueProche } from "../../../src/lib/jeu/aventure/geo.js";
import { MISSIONS, NATIONS, estRue, tableau } from "../../../src/lib/jeu/aventure/missions.js";
import { atterrir, placer } from "../../../src/lib/jeu/aventure/places.js";
import { NEUF, acheter, finir, noteDe, ramasser, xpPour } from "../../../src/lib/jeu/aventure/progression.js";
import { OBJETS } from "../../../src/lib/jeu/aventure/objets.js";
import { TERRAINS_LIGUE, artefactsDe } from "../../../src/lib/jeu/aventure/artefacts.js";
import { couleur, tenuesDuMatch } from "../../../src/lib/jeu/aventure/couleurs.js";
import { creerBalade, porteeDe } from "../../../src/lib/jeu/aventure/balade.js";
import { creerPassants } from "../../../src/lib/jeu/aventure/passants.js";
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
  const F = creerPassants(donnees.routes, solide, { ox: V.x, oz: V.z, nombre: 14, places: lieux as never }), q0 = lieux[0]; F.semer(q0.px, q0.pz); const J = { x: q0.px, y: 0, z: q0.pz, vx: 0, vz: 0 }, avant = F.gens.map((g) => [g.x, g.z]); let emmures = 0, traverses = 0, bouge = 0;
  for (let k = 0; k < 600; k++) { // le joueur court d'une personne à l'autre
    const c = F.gens[Math.floor(k / 60) % F.gens.length], l = Math.hypot(c.x - J.x, c.z - J.z) || 1; J.vx = ((c.x - J.x) / l) * 8; J.vz = ((c.z - J.z) / l) * 8; J.x += J.vx / 30; J.z += J.vz / 30; if (k === 300) F.voir("atterrit", J.x, J.z); F.avancer(1 / 30, J);
    F.gens.forEach((g, i) => { if (!g.on) return; if (mur(g.x, g.z)) emmures++; if (Math.hypot(g.x - J.x, g.z - J.z) < 0.3 && !mur(J.x, J.z)) traverses++; bouge += Math.min(1, Math.hypot(g.x - avant[i][0], g.z - avant[i][1])); avant[i] = [g.x, g.z]; });
  }
  dire(F.gens.filter((g) => g.on).length > 9 && !emmures && traverses < 12 && bouge > 60, `${ville} : les gens (${F.gens.filter((g) => g.on).length} là, ${emmures} dans un mur, ${traverses} traversés, ${bouge.toFixed(0)} m parcourus)`);
}
{ // les allures et la portée, dans le vide
  const vide = { hauteur: () => 0, glisser: () => false, toit: () => null };
  for (const [nom, l, sprint, a, b] of [["marche", 0.3, false, 1, 2.2], ["course", 1, false, 4, 5.6], ["sprint", 1, true, 9.8, 10.9]] as const) { const B = creerBalade(vide as never) as unknown as Bal; B.poser(0, 0, 0); for (let k = 0; k < 270; k++) { B.commander(0, 1, l, sprint); B.avancer(1 / 30); } const d = Math.hypot(B.M.balle.p.x - B.j.p.x, B.M.balle.p.z - B.j.p.z); dire(B.vitesse() > a && B.vitesse() < b && d < 4.5, `${nom} : ${B.vitesse().toFixed(1)} m/s, la balle à ${d.toFixed(1)} m`); }
  for (const p of [0.1, 0.5, 1]) { const B = creerBalade(vide as never, { demi: 2000 } as never) as unknown as Bal; B.poser(0, 0, 0); B.armer(); for (let t = 0; t < p; t += 1 / 60) { B.commander(0, 1, 0, false); B.avancer(1 / 60); } B.lacher(0, 1); let k = 0; while (B.etat !== "libre" && k++ < 500) B.avancer(1 / 60); dire(Math.abs(B.j.p.z - porteeDe(p)) < porteeDe(p) * 0.12 + 3, `frappe à ${p} : ${B.j.p.z.toFixed(0)} m, voulu ${porteeDe(p).toFixed(0)} m`); }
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
dire(MORCEAUX.lumieres, "three a changé ses lumières : lumiere.js n'y pose plus l'ombre des maisons");

console.log(`${bons} bons, ${rates} ratés`); process.exit(rates ? 1 : 0);
