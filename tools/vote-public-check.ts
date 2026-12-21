// Le vote du public (lib/sfl/vote-public.ts, Bola, 21/12/2026) : qui joue la journée, ses
// terrains, « au stade », le décompte.
//   npx tsx tools/vote-public-check.ts
import assert from "node:assert/strict";
import { auStade, decompterPublic, equipesDeLaJournee, joueursDeLaJournee, metresEntre, PRES_DU_TERRAIN, terrainsDeLaJournee } from "../src/lib/sfl/vote-public";
import type { MatchEntry, Saison } from "../src/lib/sfl/saisie/types";

const ligne = (j: number, player: string, team: string | null, statut: MatchEntry["statut"] = "Présent") =>
  ({ j, player, team, statut, result: null, sflTime: false, buts: 0, passes: 0, cleanSheet: false, mvp: false }) as unknown as MatchEntry;

const entries = [ligne(12, "Kamil", "Noirs 1"), ligne(12, "Yacine", "Blancs 1"), ligne(12, "Zak", "Noirs 1"), ligne(12, "Ayman", "Blancs 1", "Absent justifié"), ligne(12, "Gaïl", null), ligne(11, "Sidali", "Noirs 1")];
assert.deepEqual(joueursDeLaJournee({ entries }, 12), ["Kamil", "Yacine", "Zak"]);
assert.deepEqual(equipesDeLaJournee({ entries }, 12), [
  { equipe: "Noirs 1", joueurs: ["Kamil", "Zak"] },
  { equipe: "Blancs 1", joueurs: ["Yacine"] },
]);

const peronne = { id: 2, nom: "Rue du Marais", adresse: "", lat: 50.561726, lng: 3.173175 };
const lille = { id: 1, nom: "Lille", adresse: "", lat: 50.6292, lng: 3.0573, defaut: true };
const s = { journees: [{ j: 12, date: "27 déc.", sflTime: false, terrainId: 2 }, { j: 11, date: "20 déc.", sflTime: false }], terrains: [lille, peronne] } as unknown as Pick<Saison, "journees" | "terrains">;
assert.deepEqual(terrainsDeLaJournee(s, 12).map((t) => t.id), [2]);
assert.deepEqual(terrainsDeLaJournee(s, 11).map((t) => t.id), [1], "sans terrain nommé : le terrain habituel");

const d = metresEntre(lille, peronne);
assert.ok(d > 10000 && d < 12000, `Lille-Péronne ≈ 11 km (${Math.round(d)} m)`);
assert.ok(auStade([peronne], { lat: 50.5635, lng: 3.1745 }), "à 220 m : au stade");
assert.ok(!auStade([peronne], { lat: lille.lat, lng: lille.lng }), "à Lille : pas au stade");
assert.ok(!auStade([peronne], { lat: 50.5618 + PRES_DU_TERRAIN / 111000 + 0.001, lng: 3.173175 }), "juste au-delà de la limite");

assert.deepEqual(decompterPublic([{ candidat: "Zak" }, { candidat: "Kamil" }, { candidat: "Zak" }, { candidat: "Abdel" }]), [
  { nom: "Zak", voix: 2 },
  { nom: "Abdel", voix: 1 },
  { nom: "Kamil", voix: 1 },
]);
console.log("vote-public-check : joueurs, équipes, terrains, au stade, décompte — ok");
