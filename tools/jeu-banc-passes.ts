// Le banc des passes (23/12, Bola : « il faut qu'il y ait une réelle compréhension des passes ») : npx tsx tools/jeu-banc-passes.ts [matchs]
//   · les deux formules de sim/vision.js contre le moteur : le temps d'une course (tempsCourse), une balle qui roule (roule) ;
//   · un humain qui joue au pouce, à 12° près : il choisit un partenaire à l'œil, pousse le stick vers lui, appuie. À qui elle part, qui la
//     reçoit, combien de passes sont prises, et ce que valent celles vers un partenaire démarqué dont la ligne est libre ;
//   · combien de partenaires le porteur peut servir à chaque instant d'un match entre deux équipes de l'IA.
import fs from 'node:fs';
import path from 'node:path';
import * as Clp from '../src/lib/jeu/sim/clips.js';
import * as Mon from '../src/lib/jeu/sim/monde.js';
import * as Ia from '../src/lib/jeu/sim/ia.js';
import * as Vis from '../src/lib/jeu/sim/vision.js';
import * as Bal from '../src/lib/jeu/sim/ballon.js';
import * as Ges from '../src/lib/jeu/sim/gestes.js';
import * as Com from '../src/lib/jeu/entrees/commande.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
(Clp as Any).chargerMesures(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'public/jeu/anims/mesures.pak')));
const { creerMonde, demarrer, pas }: Any = Mon, { aller }: Any = Ia, { tempsCourse, roule, servir }: Any = Vis, { predire, creerBalle }: Any = Bal, { rouler }: Any = Ges;
const { creerCommande, lireManette, intentionDe, BOUTONS: K }: Any = Com;
const MATCHS = +(process.argv[2] ?? 8), H = Math.hypot;

let echecs = 0;
const verifier = (nom: string, ok: boolean, detail: string) => { console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} : ${detail}`); if (!ok) echecs++; };
const quantile = (T: number[], p: number) => { const S = [...T].sort((a, b) => a - b); return S.length ? S[Math.min(S.length - 1, Math.floor(p * S.length))] : NaN; };
const part = (n: number, d: number) => (100 * n) / Math.max(1, d), pc = (n: number, d: number) => `${part(n, d).toFixed(1)} %`;
let germe = 12346; const u = () => { germe = (Math.imul(germe, 1664525) + 1013904223) >>> 0; return germe / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-9)) * Math.cos(6.2831853 * u());

/** Le temps d'une course : d'une vitesse et d'un cap donnés jusqu'à un point, contre ce que dit la formule. */
function courses() {
  const M: Any = creerMonde({ graine: 3, humains: [true, false], aides: [1, 0] }); demarrer(M, { intro: false });
  for (let k = 0; k < 200; k++) { pas(M, [{ dx: 0, dz: 0, allure: 0, sprint: 0, action: null }, null]); M.evts.length = 0; }
  const J = M.joueurs[4], b = M.balle, E: number[] = [];
  for (const o of M.joueurs) if (o !== J) { o.absent = true; o.p.x = 90; o.p.z = 90 + o.i; }
  for (const vm of [6.2, 7.8]) for (const v0 of [0, 3, 6]) for (const deg of v0 ? [0, 30, 60, 90, 120, 180] : [0]) for (const d of [2, 3.5, 5, 7]) {
    const a = (deg * Math.PI) / 180;
    J.p.x = 0; J.p.z = 0; J.cap = a; J.v.x = v0 * Math.sin(a); J.v.z = v0 * Math.cos(a); J.mode = 'loco'; J.g = null; J.demande = null; J.recup = 0; J.frais = 1;
    b.p.x = 9; b.p.z = -12; b.v.x = b.v.z = b.v.y = 0; b.possesseur = null; b.recepteur = null; b.garde = null; M.arret = null; M.hors = null; M.phase = 'jeu';
    const prevu = tempsCourse(J, 0, d, vm, 0.3), it: Any = { dx: 0, dz: 1, allure: 1, sprint: 1, action: null }; let t = 9;
    for (let k = 0; k < 500; k++) { aller(J, it, 0, d + 2.5, vm); M.controle[0] = 4; pas(M, [it, null]); M.evts.length = 0; if (H(J.p.x, J.p.z - d) < 0.3 || J.p.z > d - 0.1) { t = (k + 1) / 120; break; } }
    E.push(Math.abs(t - prevu));
  }
  verifier('Le temps d\'une course', quantile(E, 0.5) < 0.08 && quantile(E, 0.9) < 0.22, `${E.length} courses, écart avec le moteur : médiane ${quantile(E, 0.5).toFixed(2)} s, 90 % sous ${quantile(E, 0.9).toFixed(2)} s`);
}

/** Une balle au sol : l'heure où elle passe à d mètres, contre la formule. */
function roulement() {
  let pire = 0, n = 0;
  for (const v0 of [7, 9, 11, 13, 16]) for (const d of [3, 6, 9, 12]) {
    const b = creerBalle(); b.p.z = -9; b.v.z = v0; rouler(b);
    const r = predire(b, (q: Any) => q.p.z + 9 >= d, 4), f = roule(v0, d, {});
    if (r && f.t < 9) { n++; pire = Math.max(pire, Math.abs(r.t - f.t)); }
  }
  verifier('Une balle qui roule', n >= 18 && pire < 0.05, `${n} balles, écart avec le moteur au pire ${pire.toFixed(3)} s`);
}

/** Ce qu'un humain voit d'un partenaire : la distance, le défenseur le plus proche de lui, celui de la ligne de passe ; et la note qu'il lui donne. */
function voir(m: Any, moi: Any, o: Any) {
  const ox = o.p.x - moi.p.x, oz = o.p.z - moi.p.z, d = H(ox, oz); let libre = 9, ligne = 9;
  for (const a of m.joueurs) {
    if (a.e === o.e || a.absent) continue;
    if (!a.gardien) libre = Math.min(libre, H(a.p.x - o.p.x, a.p.z - o.p.z));
    const t = Math.max(0, Math.min(1, ((a.p.x - moi.p.x) * ox + (a.p.z - moi.p.z) * oz) / (d * d)));
    if (t > 0.03) ligne = Math.min(ligne, H(moi.p.x + ox * t - a.p.x, moi.p.z + oz * t - a.p.z));
  }
  return { d, libre, ligne, note: Math.min(libre, 4) * 0.5 + Math.min(ligne, 2) * 0.9 - 0.09 * oz - 0.12 * Math.abs(d - 8) - (d < 3 || d > 17 ? 2 : 0) };
}

/** Un humain au pouce : il porte la balle une demi-seconde à une seconde et demie, puis la donne à celui qu'il a choisi. */
function auPouce(graines: number) {
  type Passe = { j: number; veut: number; libre: number; ligne: number; t0: number; part?: number; a?: number | null; fin?: string };
  const P: Passe[] = [], versJeu = (sx: number, sy: number) => ({ x: -sy, z: -sx }), GX = 0, GZ = -15.4;
  for (let g = 1; g <= graines; g++) {
    const m: Any = creerMonde({ graine: g, humains: [true, false], aides: [1, 0], duree: 150 }); demarrer(m, { intro: false });
    const c = creerCommande(), e: Any = { b: new Float64Array(17), ax: new Float64Array(4) }, relache: Record<number, number> = {};
    let t = 0, decide = 0, garde = 0, tenir = 1, enCours: Passe | null = null; const stick = { x: 0, z: 0 };
    const vers = (dx: number, dz: number, bruit = 0) => { const h = Math.atan2(dx, dz) + bruit; stick.x = Math.sin(h); stick.z = Math.cos(h); };
    const appui = (k: number, d: number) => { e.b[k] = 1; relache[k] = t + d; };
    const finir = (fin: string) => { P.push({ ...enCours!, fin }); enCours = null; garde = 0; tenir = 0.5 + 0.9 * u(); };
    lireManette(c, e, t, m, 0, versJeu);
    for (let k = 0; k < 60 * 190 && m.phase !== 'fin'; k++) {
      t += 1 / 60; for (const x in relache) if (t >= relache[x]) { e.b[x] = 0; delete relache[x]; }
      const b = m.balle, moi = m.controle[0] != null ? m.joueurs[m.controle[0]] : null, por = b.possesseur != null ? m.joueurs[b.possesseur] : null;
      if (m.phase === 'jeu' && moi && !m.arret && t >= decide) {
        decide = t + 0.1; let presse: Any = null, dP = 99;
        for (const o of m.joueurs) if (o.e === 1 && !o.gardien) { const d = H(o.p.x - moi.p.x, o.p.z - moi.p.z); if (d < dP) { dP = d; presse = o; } }
        if (por === moi) {
          garde += 0.1; const avancer = () => vers(GX - moi.p.x * 0.35 + (presse && dP < 3 ? Math.sign(moi.p.x - presse.p.x || 1) * 4 : 0), GZ - moi.p.z);
          if (enCours) { /* (la passe est partie de son pouce : il attend) */ }
          else if (H(moi.p.x, GZ - moi.p.z) < 9 && Math.abs(moi.p.x) < 6) { vers(-moi.p.x * 0.6, GZ - moi.p.z); appui(K.B, 0.28); garde = 0; }
          else if (garde > tenir) {
            let choix: Any = null, V: Any = null; for (const o of m.joueurs) if (o.e === 0 && !o.gardien && o !== moi && !o.absent) { const N = voir(m, moi, o); if (!V || N.note > V.note) { V = N; choix = o; } }
            if (choix && (V.note > 1.2 || dP < 1.6)) { vers(choix.p.x - moi.p.x, choix.p.z - moi.p.z, (gauss() * 12 * Math.PI) / 180); appui(K.A, 0.1); decide = t + 0.2; enCours = { j: moi.i, veut: choix.i, libre: V.libre, ligne: V.ligne, t0: t }; }
            else avancer();
          } else avancer();
        } else if (!por && b.recepteur !== moi.i) vers(b.p.x + b.v.x * 0.25 - moi.p.x, b.p.z + b.v.z * 0.25 - moi.p.z);
        else { stick.x = 0; stick.z = 0; if (por?.e === 1) garde = 0; }
      }
      const joue = m.phase === 'jeu' && !m.arret; e.ax[0] = joue ? -stick.z : 0; e.ax[1] = joue ? stick.x : 0;
      if (!joue && enCours && !(enCours as Passe).part) enCours = null;
      lireManette(c, e, t, m, 0, versJeu);
      for (let z = 0; z < 2; z++) {
        pas(m, [z ? { ...c.it, action: null, changer: null, tactique: null } : intentionDe(c), null]);
        const Q = enCours as Passe | null;
        if (Q && !Q.part) { if (m.evts.some((v: Any) => v.type === 'passe' && v.j === Q.j)) { Q.part = m.t; Q.a = b.recepteur; } else if (t - Q.t0 > 2.2) finir('jamais'); }
        else if (Q && (b.dernier !== Q.j || m.phase !== 'jeu' || m.arret || m.hors || b.garde != null)) {
          const o = b.garde != null ? m.joueurs[b.garde] : m.joueurs[b.dernier];
          finir(b.garde == null && b.dernier === Q.j ? 'dehors' : o.e === 1 ? 'prise' : o.i === Q.veut ? 'voulu' : 'autre');
        }
        m.evts.length = 0;
      }
    }
  }
  const L = P.filter((p) => p.part), nous = (p: Passe) => p.fin === 'voulu' || p.fin === 'autre', D = L.filter((p) => p.ligne > 1.2 && p.libre > 1.5);
  verifier('La passe part', part(L.length, P.length) > 95, `${pc(L.length, P.length)} de ${P.length} demandes en ${graines} matchs`);
  verifier('Celui qu\'il montre', part(L.filter((p) => p.a === p.veut).length, L.length) > 80, `${pc(L.filter((p) => p.a === p.veut).length, L.length)} partent vers le partenaire voulu, le pouce à 12° près`);
  verifier('Elle arrive', part(L.filter(nous).length, L.length) > 82 && part(L.filter((p) => p.fin === 'prise').length, L.length) < 14, `${pc(L.filter(nous).length, L.length)} reçues par les siens, ${pc(L.filter((p) => p.fin === 'prise').length, L.length)} prises, ${pc(L.filter((p) => p.fin === 'dehors').length, L.length)} dehors`);
  verifier('Démarqué, ligne libre', part(D.filter(nous).length, D.length) > 90, `${pc(D.filter(nous).length, D.length)} de ${D.length} arrivent`);
}

/** Entre deux équipes de l'IA : combien de partenaires le porteur peut servir, et s'il y en a un devant lui. */
function choix(graines: number) {
  const N = [0, 0, 0, 0]; let instants = 0, devant = 0;
  for (let g = 1; g <= graines; g++) {
    const m: Any = creerMonde({ graine: g, humains: [false, false], aides: [0, 0], duree: 90 }); demarrer(m, { intro: false });
    while (m.phase !== 'fin' && m.t < 300) {
      pas(m, [null, null]); m.evts.length = 0; const b = m.balle;
      if (m.phase !== 'jeu' || m.arret || b.possesseur == null || m.joueurs[b.possesseur].gardien || Math.round(m.t * 120) % 60) continue;
      const p = m.joueurs[b.possesseur], s = p.e === 0 ? -1 : 1; let k = 0, av = false;
      for (const o of m.joueurs) { if (o.e !== p.e || o === p || o.gardien || o.absent) continue; const r = servir(m, p, o); if (r && r.avance > 0.2) { k++; if ((r.z - b.p.z) * s > 1.5) av = true; } }
      N[k]++; instants++; if (av) devant++;
    }
  }
  const moyenne = (N[1] + 2 * N[2] + 3 * N[3]) / Math.max(1, instants);
  verifier('Des partenaires à servir', moyenne > 1.7 && part(N[0], instants) < 12, `${moyenne.toFixed(2)} en moyenne sur 3, aucun ${pc(N[0], instants)} du temps, un vers l'avant ${pc(devant, instants)} (${instants} instants)`);
}

const t0 = performance.now();
courses(); roulement(); auPouce(MATCHS); choix(Math.max(2, MATCHS >> 1));
console.log(`${echecs ? `${echecs} contrôle(s) en échec` : 'tout passe'}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
process.exit(echecs ? 1 : 0);
