// (25/12, Bola : « il y a du lag. Surtout quand on joue en réseau ») Ce que voient deux joueurs en ligne selon leurs
// téléphones et leur réseau, sans navigateur : deux synchros (src/lib/jeu/reseau/synchro.js) reliées par un faux réseau,
// sur des mondes factices (un compteur qui mélange les intentions reçues : son empreinte change au moindre écart).
//   npx tsx tools/bola27/essais/en-ligne-reseaux.ts [secondes=60] [--avant=/chemin/vers/l'ancienne/synchro.js]
// Pour chaque couple d'appareils et chaque réseau, côté A puis côté B :
//   figé   : part du temps passée devant une image qui n'avance pas alors qu'un tour était dû (%)
//   pire   : le plus long de ces arrêts (ms)
//   accrocs: les arrêts de plus de 30 ms, par minute
//   doigt  : du geste (tiré au hasard dans le temps) à l'image où il est joué chez soi (ms, moyenne)
//   sauts  : images où le jeu avance de plus de 1,6 fois le temps écoulé, par minute
// Et : les actions perdues ou doublées (0), les empreintes égales, les messages par seconde.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { creerSynchro, retardPour } from '../../../src/lib/jeu/reseau/synchro.js';

const SECONDES = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 60);
const AVANT = process.argv.find((a) => a.startsWith('--avant='))?.slice(8);
const SEUL = process.argv.find((a) => a.startsWith('--seul='))?.slice(7);
const LAISSE = 5000; // (les cinq premières secondes : l'intro du match, le réglage se fait ; rien n'y est compté)

const tirage = (g: number) => { let h = g; return () => { h = (h * 1103515245 + 12345) % 2147483648; return h / 2147483648; }; };
type Image = (r: () => number, etat: any) => number;
const reguliere = (hz: number, bruit = 0.04): Image => (r) => (1000 / hz) * (1 + (r() - 0.5) * 2 * bruit);
const APPAREILS: Record<string, [Image, Image]> = {
  '60 / 60': [reguliere(60), reguliere(60)],
  '60 / 30': [reguliere(60), reguliere(30)],
  '60 / 45 irrégulier': [reguliere(60), (r) => (r() < 0.67 ? 16.7 : 33.3)],
  '60 / 60 + 120 ms': [reguliere(60), (r, e) => { e.n = (e.n ?? 0) + 1; return e.n % 114 === 0 ? 120 : 16.7 * (1 + (r() - 0.5) * 0.08); }],
  '30 / 30': [reguliere(30), reguliere(30)],
  '60 / 15': [reguliere(60), reguliere(15, 0.2)],
};
type Reseau = { trajet: number; gigue: number; pertes: number; relais: boolean; coupure?: [number, number] };
const RESEAUX: Record<string, Reseau> = {
  'Wi-Fi': { trajet: 5, gigue: 3, pertes: 0.01, relais: false },
  'box chargée': { trajet: 25, gigue: 20, pertes: 0.02, relais: false },
  '4G par relais': { trajet: 60, gigue: 40, pertes: 0, relais: true },
};

/** L'ancienne boucle (match.js avant le 25/12), pour comparer. */
function imageAvant(S: any, dt: number, M: any, { lire, jouer, empreinte }: any) {
  const T = 1 / 60;
  S.acc += Math.min(0.25, dt);
  if (S.avance() > S.retard + 3) S.acc += T;
  let n = 0;
  while (S.acc >= T && n < 8) {
    if (!S.pret()) { S.acc = Math.min(S.acc, 2 * T); break; }
    S.annoncer(lire(), M);
    const [a, b] = S.intentions(M);
    jouer(a, b); S.fini(empreinte); S.acc -= T; n++;
  }
  S.vider();
  S.alpha = Math.max(0, Math.min(1, S.acc / T));
  return n;
}

function partie(creer: any, neuf: boolean | boolean[], retard: number, app: [Image, Image], R: Reseau, graine: number, absence?: [number, number]) {
  const rnd = tirage(graine), rR = tirage(graine * 31 + 7), rP = tirage(graine * 17 + 3);
  let t = 0;
  // ── le faux réseau : la voie sûre est ordonnée (un paquet perdu retient les suivants jusqu'à sa retransmission), la voie
  // rapide ne l'est pas ; le relais ne perd rien, sauf coupé, et rend dans l'ordre
  const vol: { q: number; vers: number; o: string }[] = [];
  const derniers = [0, 0];
  const compte = { messages: 0, octets: 0 };
  const passer = (de: number, o: any, vite: boolean) => {
    const texte = JSON.stringify(o);
    if (t > LAISSE) { compte.messages++; compte.octets += texte.length; }
    if (R.coupure && t > R.coupure[0] && t < R.coupure[1]) return;
    const trajet = () => Math.max(1, R.trajet + (rR() * 2 - 1) * R.gigue);
    let q = t + trajet();
    if (R.relais || !vite) {
      while (!R.relais && rR() < R.pertes) q += 50 + 2 * R.trajet; // (trois paquets de plus pour s'en apercevoir, un aller-retour)
      q = Math.max(q, derniers[de]); derniers[de] = q;
    } else if (rR() < R.pertes) return;
    vol.push({ q, vers: 1 - de, o: texte });
  };
  const cotes = [0, 1].map((e) => {
    const c: any = {
      e, prochaine: rnd() * 20, libre: 0, avantA: 0, etat: {}, M: { balle: { p: { x: 0, y: 0, z: 0 } }, h: 2166136261 }, attente: [], ne: 0,
      demandees: 0, vues: [[], []], doigt: [], prochainDoigt: 100, fige: 0, arret: 0, pire: 0, accrocs: 0, sauts: 0, duree: 0, retards: 0, images: 0,
    };
    c.neuf = Array.isArray(neuf) ? neuf[e] : neuf;
    c.S = (Array.isArray(creer) ? creer[e] : creer)({ moi: e, retard, envoyer: (o: any, vite: boolean) => passer(e, o, !!vite), liaison: () => (R.relais ? 'relais' : 'direct'), maintenant: () => t });
    return c;
  });
  const melanger = (M: any, x: any) => { for (const ch of JSON.stringify(x) ?? '') { M.h ^= ch.charCodeAt(0); M.h = Math.imul(M.h, 16777619) >>> 0; } };
  cotes[1].prochaine += R.trajet; // (l'invité et l'hôte ne lancent pas au même instant)
  const fin = LAISSE + SECONDES * 1000;
  while (t < fin) {
    const c = cotes[0].prochaine <= cotes[1].prochaine ? cotes[0] : cotes[1];
    t = c.prochaine;
    // (un message arrivé pendant une image longue n'est lu qu'après elle)
    const pour = vol.filter((m) => m.vers === c.e && m.q <= t).sort((a, b) => a.q - b.q);
    for (const m of pour) { vol.splice(vol.indexOf(m), 1); const garde = t; t = Math.min(garde, Math.max(m.q, c.libre)); c.S.recevoir(JSON.parse(m.o)); t = garde; }
    const dt = t - c.avantA; c.avantA = t;
    const long = app[c.e](rP, c.etat);
    c.prochaine = t + long; c.libre = t + Math.max(0, long - 8); // (occupé presque toute l'image)
    if (absence && c.e === 0 && t > absence[0] && t < absence[1]) { c.prochaine = absence[1]; c.absent = true; continue; }
    // le doigt : des gestes à des instants quelconques
    while (c.prochainDoigt < t) { c.attente.push({ type: 'passe', n: ++c.demandees, p: null }); c.doigt[c.demandees] = c.prochainDoigt; c.prochainDoigt += 300 + rnd() * 500; }
    const ang = t / 400 + c.e;
    const lire = () => ({ dx: Math.sin(ang), dz: Math.cos(ang), allure: 1, sprint: 0, regard: c.M.balle.p, contenir: false, protege: false, charge: false, action: c.attente.shift() ?? null, changer: null });
    const jouer = (a: any, b: any) => {
      melanger(c.M, [a, b].map((i) => i && { ...i, regard: i.regard === c.M.balle.p ? 'B' : i.regard }));
      [a, b].forEach((i, e) => { if (i?.action) { c.vues[e].push(i.action.n); if (e === c.e && t > LAISSE) { c.retards += t - c.doigt[i.action.n]; c.nr = (c.nr ?? 0) + 1; } } });
    };
    const avant = c.S.tour + c.S.alpha;
    const n = c.neuf ? c.S.image(Math.min(0.25, dt / 1000), c.M, { lire, jouer, empreinte: () => c.M.h }) : imageAvant(c.S, dt / 1000, c.M, { lire, jouer, empreinte: () => c.M.h });
    if (c.absent) { c.absent = false; c.arret = 0; continue; }
    if (t < LAISSE || (absence && t < absence[1] + 3000 && t > absence[0])) { c.arret = 0; continue; }
    c.images++; c.duree += dt;
    // ce que montre l'écran : le tour, et où l'affichage en est dedans
    const pas = c.S.tour + c.S.alpha - avant, du = dt / (1000 / 60);
    if (n === 0 && pas < 0.25 * du) { c.fige += dt; c.arret += dt; if (c.arret > c.pire) c.pire = c.arret; }
    else { if (c.arret > 30) c.accrocs++; c.arret = 0; }
    if (pas > 1.6 * du && pas - du > 0.8) c.sauts++;
  }
  // on laisse les deux se rejoindre, puis on compare
  const [A, B] = cotes;
  let suite = true;
  for (const x of [0, 1]) for (const c of cotes) c.vues[x].forEach((n: number, i: number) => { if (n !== i + 1) suite = false; });
  const joues = Math.min(...cotes.flatMap((c) => c.vues.map((v: number[]) => v.length)));
  const min = (c: any) => c.duree / 60000 || 1;
  const cote = (c: any) => ({ fige: (100 * c.fige) / c.duree, pire: c.pire, accrocs: c.accrocs / min(c), doigt: c.retards / (c.nr || 1), sauts: c.sauts / min(c), retard: c.S.retard });
  return {
    A: cote(A), B: cote(B), suite, joues, desaccords: A.S.desaccords + B.S.desaccords, verifs: A.S.empreintes.size,
    tours: [A.S.tour, B.S.tour], messages: (compte.messages / SECONDES), ko: compte.octets / SECONDES / 1024, ecart: A.S.tour - B.S.tour,
  };
}

const n1 = (x: number, k = 1) => x.toFixed(k).replace('.', ',').padStart(6);
let rouge = 0;
const versions: [string, any, boolean][] = [];
console.log(`${'appareils'.padEnd(20)}${'réseau'.padEnd(15)}${''.padEnd(6)} |  A : figé%  pire  accr/mn  doigt  sauts |  B : figé%  pire  accr/mn  doigt  sauts | msg/s  Ko/s | retards`);
const essai = (nomA: string, nomR: string, app: [Image, Image], R: Reseau, absence?: [number, number], seulNeuf = false) => {
  if (SEUL && !`${nomA} ${nomR}`.includes(SEUL)) return;
  for (const [v, { creerSynchro: creer, retardPour: depart }, neuf] of versions) {
    if (seulNeuf && !neuf) continue;
    const r = partie(creer, neuf, depart(2 * R.trajet, !R.relais), app, R, 5, absence);
    const attendus = (LAISSE / 1000 + SECONDES) * 60 * 0.9 - (absence ? 60 * (absence[1] - absence[0]) / 1000 : 0) - (R.coupure ? 60 * (R.coupure[1] - R.coupure[0]) / 1000 + 60 : 0);
    const ok = r.suite && r.desaccords === 0 && r.joues > 0 && r.verifs > 3 && Math.min(...r.tours) > attendus;
    if (!ok && neuf) rouge++;
    const f = (x: any) => `${n1(x.fige, 2)} ${n1(x.pire, 0)} ${n1(x.accrocs)}   ${n1(x.doigt, 0)} ${n1(x.sauts)}`;
    console.log(`${nomA.padEnd(20)}${nomR.padEnd(15)}${v.padEnd(6)} | ${f(r.A)}   | ${f(r.B)}   | ${n1(r.messages, 0)} ${n1(r.ko)} | ${r.A.retard}/${r.B.retard} ${ok ? '' : `ÉCHEC (suite ${r.suite}, désaccords ${r.desaccords}, tours ${r.tours})`}`);
  }
};
/** A s'arrête sur un ralenti (il reçoit, il ne joue plus) alors qu'un paquet sur deux se perd : B doit aller au bout des tours annoncés. */
function ralenti() {
  const r = tirage(3), vol: [number, string, number][] = [];
  let t = 0;
  const S: any[] = [0, 1].map((moi) => (creerSynchro as any)({ moi, retard: 5, maintenant: () => t, envoyer: (o: unknown, vite: boolean) => { if (!vite || r() > 0.5) vol.push([1 - moi, JSON.stringify(o), t + 8]); } }));
  const M: any = { balle: { p: {} } }, tour = { lire: () => ({ dx: r(), action: null }), jouer() {}, empreinte: null as any };
  for (let k = 0; k < 400; k++) {
    t += 1000 / 60;
    while (vol.length && vol[0][2] <= t) { const [v, o] = vol.shift()!; S[v].recevoir(JSON.parse(o)); }
    if (k < 300) S[0].image(1 / 60, M, tour);
    S[1].image(1 / 60, M, tour);
  }
  const ok = S[1].tour === S[0].tour + S[0].retard;
  if (!ok) rouge++;
  console.log(`l'autre au ralenti, un paquet sur deux perdu : ${ok ? 'ok' : 'ÉCHEC'} (${S[1].tour} tours sur ${S[0].tour + S[0].retard})`);
}
async function tout() {
  if (AVANT) versions.push(['avant', await import(AVANT), false]);
  versions.push([AVANT ? 'après' : '', { creerSynchro, retardPour }, true]);
  for (const nomA in APPAREILS) for (const nomR in RESEAUX) essai(nomA, nomR, APPAREILS[nomA], RESEAUX[nomR]);
  // un appareil part trois secondes en arrière-plan ; le relais se coupe une seconde et perd tout ce qu'on lui confie
  essai('absent 3 s', 'Wi-Fi', APPAREILS['60 / 60'], RESEAUX['Wi-Fi'], [20000, 23000]);
  essai('coupure 1 s', '4G par relais', APPAREILS['60 / 60'], { ...RESEAUX['4G par relais'], coupure: [20000, 21000] });
  if (!SEUL) ralenti();
  // l'un a gardé l'ancienne page ouverte : les deux doivent encore se comprendre
  if (AVANT && !SEUL) {
    const r = partie([versions[0][1].creerSynchro, creerSynchro], [false, true], 4, APPAREILS['60 / 30'], { ...RESEAUX['box chargée'] }, 5);
    const ok = r.suite && r.desaccords === 0 && r.verifs > 3 && Math.min(...r.tours) > SECONDES * 50;
    if (!ok) rouge++;
    console.log(`ancienne page / nouvelle, box chargée : ${ok ? 'ok' : 'ÉCHEC'} ; figé ${n1(r.A.fige)} % et ${n1(r.B.fige)} %, retards ${r.A.retard}/${r.B.retard}, tours ${r.tours}`);
  }
  console.log(rouge ? 'réseaux : ROUGE' : 'réseaux : tout est vert (aucune action perdue ni doublée, empreintes égales)');
  process.exitCode = rouge ? 1 : 0;
}
void tout();
