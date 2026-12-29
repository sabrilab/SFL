// Le banc des passes (23/12, Bola : « il faut qu'il y ait une réelle compréhension des passes ») : npx tsx tools/jeu-banc-passes.ts [matchs]
//   · les deux formules de sim/vision.js contre le moteur : le temps d'une course (tempsCourse), une balle qui roule (roule) ;
//   · un humain qui joue au pouce, à 12° près : il choisit un partenaire à l'œil, pousse le stick vers lui, appuie. À qui elle part, qui la
//     reçoit, combien de passes sont prises, et ce que valent celles vers un partenaire démarqué dont la ligne est libre ;
//   · combien de partenaires le porteur peut servir à chaque instant d'un match entre deux équipes de l'IA.
//   · (24/12) balle arrêtée : la flèche creuse au-dessus d'un partenaire est bien sur celui qui reçoit la passe ;
//   · (24/12) une frappe sans hasard, de partout devant le but : elle passe la ligne où elle est visée, l'enroulée comprise ;
//   · (25/12) l'ordinateur engage, un pouce lui fonce dessus : il voit venir et joue avant, il ne perd plus la balle dans les quatre secondes.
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
const { creerMonde, demarrer, pas }: Any = Mon, { aller, intentionVide }: Any = Ia, { tempsCourse, roule, servir }: Any = Vis, { predire, creerBalle, pasBalle }: Any = Bal, { rouler, ciblePasse, pasFrappe }: Any = Ges;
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
          // (29/12 : après un but, la balle remise au centre n'a plus de dernier joueur : le banc s'arrêtait là)
          finir(b.garde == null && b.dernier === Q.j ? 'dehors' : !o ? 'autre' : o.e === 1 ? 'prise' : o.i === Q.veut ? 'voulu' : 'autre');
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

/** (24/12) La balle est arrêtée, un humain la donne d'un appui bref, une fois sur trois sans toucher le stick : la flèche creuse (ciblePasse) était-elle
 *  au-dessus de celui à qui elle part, et la reçoit-il ? (En ligne jusque-là, elle se trompait neuf fois sur dix sur un corner, deux sur trois sur un coup franc.) */
function fleche(graines: number) {
  const GENRES = ['touche', 'corner', 'coup franc devant le mur', 'coup franc de loin'], T = GENRES.map(() => ({ n: 0, vraie: 0, recue: 0 }));
  for (let g = 1; g <= graines; g++) {
    const m: Any = creerMonde({ graine: g, aides: [1, 0], duree: 900 }), b = m.balle; demarrer(m, { intro: false }); let repos = 0;
    const jusqua = (ok: () => boolean, max: number, main: () => Any = () => null) => { const fin = m.t + max; while (!ok() && m.t < fin && m.phase !== 'fin') { pas(m, main()); m.evts.length = 0; } return ok(); };
    for (let n = 0; n < 32; n++) {
      if (!jusqua(() => m.phase === 'jeu' && !m.arret && !m.hors && !m.avantage && m.t > repos, 30)) continue;
      // la situation : la balle passe la ligne, touchée en dernier par un Blanc, ou une faute de Blanc attend son coup franc
      const q = n % 4, K = T[q], cote = (n >> 2) % 2 ? 1 : -1, r = ((n * 37 + g * 11) % 100) / 100, a = 40 * r;
      Object.assign(b, { garde: null, tir: null, recepteur: null, possesseur: null, dernier: 6, dernierT: m.t }); m.derniere = 1; for (const o of m.joueurs) o.demande = null;
      if (q >= 2) { b.possesseur = 6; m.avantage = { e: 0, x: 6 * cote * r, z: q === 2 ? 2 * r - 7.5 : 1 + 6 * r, t0: m.t - 9, victime: 3, fautif: null }; }
      else { Object.assign(b.p, q ? { x: cote * (3 + 4 * r), y: 0.11, z: -15.3 } : { x: 9.4 * cote, y: 0.11, z: 20 * r - 11 }); Object.assign(b.v, q ? { x: 0, y: 0, z: -7 } : { x: 7 * cote, y: 0, z: 0 }); b.w.x = b.w.y = b.w.z = 0; }
      if (!jusqua(() => m.arret?.e === 0, 6)) continue;
      const A = m.arret, moi = m.joueurs[A.tireur]; let montre = -1, presse = 0; m.humains[0] = true;
      const donnee = jusqua(() => m.arret !== A, 14, () => {
        const it: Any = intentionVide({}); it.regard = null; m.controle[0] = A.tireur; if (A.pret == null) return [it, null];
        if (n % 3 && m.t - A.pret < 0.35) { it.dx = Math.sin(a); it.dz = Math.cos(a); it.allure = 1; }
        if (!presse && m.t - A.pret > 0.6) { presse = m.t; montre = ciblePasse(m, moi)?.i ?? -1; it.action = { type: 'passe', charge: true, humain: true }; }
        if (presse) { it.tenir = m.t - presse < 0.08; it.bref = !it.tenir; it.puissance = 0.09; }
        return [it, null];
      });
      m.humains[0] = false; if (!donnee || !presse) continue;
      const pour = moi.g?.donnees?.spec?.cible ?? b.recepteur ?? -1, t = m.t, qui = () => b.possesseur ?? b.garde ?? (b.dernier !== moi.i ? b.dernier : null) /* (25/12 : jouée de première, elle est arrivée aussi) */; K.n++; if (pour === montre) K.vraie++;
      if (jusqua(() => qui() != null && qui() !== moi.i && m.t - t > 0.15, 4) && qui() === pour) K.recue++;
      repos = m.t + 0.8;
    }
  }
  verifier('La flèche creuse ne ment pas', T.every((k) => k.n > 8 && part(k.vraie, k.n) >= 90), T.map((k, i) => `${GENRES[i]} ${pc(k.vraie, k.n)} de ${k.n}`).join(', '));
  verifier('Balle arrêtée, elle arrive', T.every((k, i) => i === 1 || part(k.recue, k.n) > 70), T.map((k, i) => `${GENRES[i]} ${pc(k.recue, k.n)}`).join(', '));
}

/** (24/12) Une frappe sans hasard, des deux pieds, de deux distances, de face jusqu'à presque la ligne de but : l'écart entre le point visé et celui où elle
 *  passe la ligne (au premier poteau, quand l'angle se ferme, elle passe au ras de lui : là, on demande seulement qu'elle rentre), et aucune sur un poteau.
 *  (En ligne jusque-là, l'enroulée tirée de côté passait à deux ou trois mètres du poteau visé, une fois sur dix.) */
function frappes() {
  const m: Any = creerMonde({ graine: 7, humains: [true, false], aides: [1, 0] }), b = m.balle, j = m.joueurs[3], LIGNE = -15, N: Record<string, string> = { frappe: 'tendue', finesse: 'enroulée', exterieur: 'extérieur du pied' }; demarrer(m, { intro: false });
  for (let k = 0; k < 400; k++) { pas(m, [null, null]); m.evts.length = 0; }
  m.rng.frappes.normal = () => 0; m.arret = null; j.aide = 1; for (const o of m.joueurs) if (o !== j) { o.p.x = 9; o.p.z = 14; }
  const dit: string[] = []; let bon = true;
  for (const type of ['frappe', 'finesse', 'exterieur']) {
    const E: number[] = []; let dedans = 0, n = 0;
    for (const d of [6, 9]) for (const deg of [0, 20, -20, 35, -35, 45, -45, 55, -55, 62, -62, 76, -76]) for (const pied of [0, 1]) for (const x of [-1.15, 1.15]) {
      const a = (deg * Math.PI) / 180, X = d * Math.sin(a), Z = LIGNE + d * Math.cos(a), cap = Math.atan2(x - X, LIGNE - Z);
      Object.assign(b.p, { x: X, y: 0.11, z: Z }); for (const c of ['x', 'y', 'z']) { b.v[c] = 0; b.w[c] = 0; } Object.assign(b, { tir: null, garde: null, possesseur: j.i, dernier: j.i, dernierT: m.t - 1 });
      Object.assign(j.p, { x: X - 0.35 * Math.sin(cap), z: Z - 0.35 * Math.cos(cap) }); j.v.x = j.v.z = 0; j.cap = cap; j.mode = 'geste';
      j.g = { type: 'frappe', nom: 'tir_frappe', t: 1, impact: 1, taux: 1, age: 1, fin: 2, fait: false, donnees: { spec: { type, x, humain: true, p: 0.5 }, tir: true, pied, tient: 0, t0: 0 } };
      pasFrappe(m, j); j.g = null; j.mode = 'loco';
      const q = creerBalle(); for (const c of ['p', 'v', 'w']) Object.assign(q[c], b[c]); q.cl = b.cl;
      let poteau = false, ou = 9, px = q.p.x, pz = q.p.z;
      for (let k = 0; k < 400 && !poteau && q.p.z > LIGNE; k++) { px = q.p.x; pz = q.p.z; pasBalle(q, (c: string) => { if (c === 'poteau') poteau = true; }); if (q.p.z <= LIGNE) ou = px + ((q.p.x - px) * (pz - LIGNE)) / (pz - q.p.z); }
      n++; if (!poteau && Math.abs(ou) < 1.39) dedans++;
      if (Math.abs(deg) < 50 || x * X < 0) E.push(Math.abs(ou - x));
    }
    dit.push(`${N[type]} ${(100 * quantile(E, 0.5)).toFixed(0)} cm, 95 % sous ${(100 * quantile(E, 0.95)).toFixed(0)} cm, ${dedans} dedans sur ${n}`); bon &&= quantile(E, 0.5) < 0.08 && quantile(E, 0.95) < 0.2 && dedans >= n - 2;
  }
  verifier('Elle passe où il vise', bon, dit.join(' ; '));
}

/** (25/12) L'engagement des Blancs, joués par l'ordinateur, contre un pouce qui court droit sur la balle : combien en perdent la garde en quatre secondes. */
function engagement(graines: number) {
  let n = 0, perdus = 0, passes = 0;
  const versJeu = (sx: number, sy: number) => ({ x: -sy, z: -sx });
  for (let g = 1; g <= graines; g++) {
    const m: Any = creerMonde({ graine: g, humains: [true, false], aides: [1, 0], duree: 180 }), b = m.balle; demarrer(m, { intro: false });
    const rien = (k: number, fini: () => boolean) => { while (k-- > 0 && !fini()) { pas(m, [null, null]); m.evts.length = 0; } };
    rien(1200, () => m.phase === 'jeu'); rien(30, () => false);
    // (un but des Noirs sans sa fête : la balle est aux Blancs)
    m.phase = 'but'; m.butEquipe = 0; m.phaseT = 0.004; m.fete = null; m.score[0]++; rien(6, () => m.phase === 'engagement');
    const c = creerCommande(), e: Any = { b: new Float64Array(17), ax: new Float64Array(4) }; let t = 0, debut: number | null = null, vise = 0, x = 0, z = 0;
    lireManette(c, e, t, m, 0, versJeu);
    for (let k = 0; k < 60 * 12 && !(debut != null && m.t - debut > 4) && m.phase !== 'but'; k++) {
      t += 1 / 60; const moi = m.controle[0] != null ? m.joueurs[m.controle[0]] : null, joue = m.phase === 'jeu' && moi;
      if (joue && debut == null) { debut = m.t; n++; }
      // le pouce, tous les dixièmes : droit sur la balle, en sprint de loin, et il se jette dessus de près
      if (joue && t >= vise) { vise = t + 0.1; const dx = b.p.x + b.v.x * 0.2 - moi.p.x, dz = b.p.z + b.v.z * 0.2 - moi.p.z, d = H(dx, dz) || 1; x = dx / d; z = dz / d; e.b[K.RT] = d > 2.5 ? 1 : 0; e.b[K.A] = d < 1.3 && !e.b[K.A] ? 1 : 0; }
      e.ax[0] = joue ? -z : 0; e.ax[1] = joue ? x : 0;
      lireManette(c, e, t, m, 0, versJeu);
      for (let q = 0; q < 2; q++) { pas(m, [q ? { ...c.it, action: null, changer: null, tactique: null } : intentionDe(c), null]); if (debut != null) passes += m.evts.filter((v: Any) => v.type === 'passe' && m.joueurs[v.j].e === 1).length; m.evts.length = 0; }
      if (debut != null && b.possesseur != null && m.joueurs[b.possesseur].e === 0) { perdus++; break; }
    }
  }
  verifier("L'engagement sous pression", n === graines && part(perdus, n) <= 20, `${perdus} perdus en moins de 4 s sur ${n}, ${(passes / Math.max(1, n)).toFixed(1)} passes chacun`);
}

const t0 = performance.now();
if (process.env.BANC_ENGAGEMENT) { engagement(+process.env.BANC_ENGAGEMENT); process.exit(echecs ? 1 : 0); }
courses(); roulement(); frappes(); auPouce(MATCHS); choix(Math.max(2, MATCHS >> 1)); fleche(Math.max(5, MATCHS >> 1)); engagement(20);
console.log(`${echecs ? `${echecs} contrôle(s) en échec` : 'tout passe'}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
process.exit(echecs ? 1 : 0);
