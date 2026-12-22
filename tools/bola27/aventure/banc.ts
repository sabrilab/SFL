// Le banc du mode histoire (22/12/2026) : npx tsx tools/bola27/aventure/banc.ts
//   les places : chaque mission de chaque ville a un point où l'on tient debout, hors des murs, que l'on atteint à pied
//     depuis là où la voile se pose, et assez de place pour ce qu'on y joue ;
//   les règles : l'XP ne vient que du cinq contre cinq, la note, les achats, un tournoi de trois tours sans doublon, les
//     artefacts (trois par terrain et par jour, une seule prise chacun, seulement à portée).
import { readFileSync } from "node:fs";
import { VILLES, creerSolide, lireVille } from "../../../src/lib/jeu/aventure/geo.js";
import { MISSIONS, NATIONS, estRue, tableau } from "../../../src/lib/jeu/aventure/missions.js";
import { atterrir, placer } from "../../../src/lib/jeu/aventure/places.js";
import { NEUF, acheter, finir, noteDe, ramasser, xpPour } from "../../../src/lib/jeu/aventure/progression.js";
import { OBJETS } from "../../../src/lib/jeu/aventure/objets.js";
import { TERRAINS_LIGUE, artefactsDe } from "../../../src/lib/jeu/aventure/artefacts.js";
import { couleur, tenuesDuMatch } from "../../../src/lib/jeu/aventure/couleurs.js";

let rates = 0, bons = 0;
const dire = (ok: boolean, quoi: string) => { if (ok) bons++; else { rates++; console.log("RATÉ ", quoi); } };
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
console.log(`${bons} bons, ${rates} ratés`); process.exit(rates ? 1 : 0);
