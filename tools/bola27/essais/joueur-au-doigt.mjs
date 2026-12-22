// un « humain » simple joue des matchs entiers par les commandes tactiles ; on mesure ce qui gêne la main
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
// (BOLA27_CHROMIUM : un Chromium déjà présent, comme verifier.mjs)
const nav = await chromium.launch({ executablePath: process.env.BOLA27_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('ERR', String(e)));
// (BOLA27_PORT : une autre version servie à côté, pour comparer)
await p.goto(`http://localhost:${process.env.BOLA27_PORT ?? 3957}/?banc&graine=7`, { waitUntil: 'load' });
await p.waitForFunction(() => window.__bolaJeu, null, { timeout: 180000, polling: 500 });
const FEN = process.argv[4] ? process.argv[4].split('-').map(Number) : null;
const graines = (process.argv[2] ?? '7,11,23').split(',').map(Number), prendre = process.argv[3] === 'B';
for (const g of graines) {
  const r = await p.evaluate(([g, prendre, FEN]) => {
    const mod = window.__bolaJeu, T = mod._test, K = mod.tactile;
    const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, RT = 7, H = Math.hypot;
    T.banc.rendu = false; T.geler(true); T.lancer(g);
    K.actif = true; K.tenus.fill(0); K.coups.fill(-1); K.stick.x = 0; K.stick.y = 0;
    for (let i = 0; i < 1500 && T.monde.phase !== 'jeu'; i++) { T.lireTactile(T.monde.t); T.avancer(1); }
    let M = T.monde;
    const S = { pas: 0, poss: [0, 0, 0], libreColle: 0, libreColleMax: 0, libreEpisodes: 0, passes: 0, passesParties: 0, passesCible: 0, passesReussies: 0, latPasse: [], tirs: 0, tirsPartis: 0, latTir: [], pertesSeules: 0, pertes: 0, mauvaisControle: 0, defense: 0, recup: 0, evts: {}, changer: 0, passeSansEffet: 0, tirSansEffet: 0, journal: [] };
    const evts = [];
    const brancher = () => { const ev0 = M.ev; M.ev = (type, d) => { if (!['pas', 'appui', 'touche'].includes(type)) { S.evts[type] = (S.evts[type] || 0) + 1; evts.push({ type, d, t: M.t }); } return ev0(type, d); }; };
    brancher();
    const stickVers = (dx, dz) => { const l = H(dx, dz) || 1; K.stick.x = -dz / l; K.stick.y = dx / l; };
    const snap = (j) => JSON.stringify({ i: j.i, g: j.g?.type, gf: j.g?.fait, fig: j.figure?.type, dem: j.demande?.spec?.type, d: +(j.d ?? 0).toFixed(2), sol: j.sol ?? j.chute ?? null, act: j.int?.action?.type, v: +H(j.v.x, j.v.z).toFixed(1), dB: +H(j.p.x - M.balle.p.x, j.p.z - M.balle.p.z).toFixed(2), garde: M.balle.garde });
    let decide = 0, colle = 0, attente = null, relache = {}, possPrec = null, tDef = null;
    // (22/12 : un vrai doigt relâche avant de rappuyer ; une touche encore tenue se relâche 0,06 s, sinon le jeu ne voit aucun appui)
    const plusTard = [], tenuPrec = new Array(20).fill(0);
    const appui = (k, d) => {
      if (K.tenus[k] || tenuPrec[k]) { K.tenus[k] = 0; relache[k] = M.t + 0.06 + d; plusTard.push({ k, t: M.t + 0.06, d }); }
      else { K.tenus[k] = 1; relache[k] = M.t + d; }
    };
    for (let i = 0; i < 30000; i++) {
      if (T.monde !== M) { M = T.monde; brancher(); }
      if (M.phase === 'fin' || M.fini) break;
      const b = M.balle, moi = M.controle[0] != null ? M.joueurs[M.controle[0]] : null;
      for (const k in relache) if (M.t >= relache[k]) { K.tenus[k] = 0; delete relache[k]; }
      for (let q = plusTard.length - 1; q >= 0; q--) if (M.t >= plusTard[q].t) { const u = plusTard[q]; K.tenus[u.k] = 1; relache[u.k] = M.t + u.d; plusTard.splice(q, 1); }
      const por = b.possesseur != null ? M.joueurs[b.possesseur] : null;
      S.pas++; S.poss[por ? por.e : 2]++;
      if (M.phase === 'jeu' && moi) {
        const gk = M.joueurs.find((j) => j.e === 1 && j.gardien), butZ = Math.sign(gk.p.z) * 15.4;
        const dB = H(moi.p.x - b.p.x, moi.p.z - b.p.z);
        // A : la balle libre collée au pied sans être prise
        const libre = !por && b.recepteur == null && H(b.v.x, b.v.z) < 5 && b.p.y < 0.5;
        if (libre && dB < 0.9) { colle++; S.libreColle++; if (colle === 60) { S.libreEpisodes++; S.journal.push(`t=${M.t.toFixed(1)} balle libre à ${dB.toFixed(2)} m depuis 0,5 s, pas prise`); } S.libreColleMax = Math.max(S.libreColleMax, colle); } else colle = 0;
        // pertes de balle
        if (possPrec != null && M.joueurs[possPrec].e === 0 && (!por || por.e !== 0) && !attente) {
          const pj = M.joueurs[possPrec]; let pres = 99; for (const o of M.joueurs) if (o.e === 1) pres = Math.min(pres, H(o.p.x - pj.p.x, o.p.z - pj.p.z));
          S.pertes++; if (pres > 1.6) { S.pertesSeules++; S.journal.push(`t=${M.t.toFixed(1)} balle perdue seul (adversaire à ${pres.toFixed(1)} m), v=${H(pj.v.x, pj.v.z).toFixed(1)}`); }
        }
        // le suivi d'une passe ou d'un tir demandé
        if (attente) {
          if (!attente.parti && (!por || por.i !== attente.j)) {
            if (b.dernier === attente.j && H(b.v.x, b.v.z) > 3) { attente.parti = M.t; (attente.type === 'passe' ? S.latPasse : S.latTir).push(M.t - attente.t0); attente.type === 'passe' ? S.passesParties++ : S.tirsPartis++; if (attente.type === 'passe' && b.recepteur === attente.cible) S.passesCible++; else if (attente.type === 'passe') { const me = M.joueurs[attente.j], ang = (o) => o ? Math.round(Math.acos(Math.max(-1, Math.min(1, ((o.p.x - me.p.x) * attente.dx + (o.p.z - me.p.z) * attente.dz) / (H(o.p.x - me.p.x, o.p.z - me.p.z) * H(attente.dx, attente.dz) || 1)))) * 57.3) : null; S.journal.push(`t=${M.t.toFixed(1)} passe visée ${attente.cible} (${ang(M.joueurs[attente.cible])}°), partie vers ${b.recepteur} (${ang(M.joueurs[b.recepteur ?? -1])}°) v=${H(me.v.x, me.v.z).toFixed(1)}`); }; }
            else { S.journal.push(`t=${M.t.toFixed(1)} ${attente.type} demandé, balle perdue avant`); attente = null; }
          }
          if (attente && attente.parti && por) { if (attente.type === 'passe' && por.e === 0 && por.i !== attente.j) S.passesReussies++; attente = null; }
          if (attente && M.t - attente.t0 > 1.2 && !attente.parti) { S[attente.type === 'passe' ? 'passeSansEffet' : 'tirSansEffet']++; S.journal.push(`t=${M.t.toFixed(1)} ${attente.type} sans effet après 1,2 s : à l'appui ${attente.etat} ; après ${snap(M.joueurs[attente.j])} por=${por?.i} ctrl=${M.controle[0]} evts=${evts.filter((e) => e.t >= attente.t0 - 0.3 && e.type !== 'balleChoc' && e.type !== 'appel').map((e) => e.type + (e.d?.j ?? '')).join(',')}`); attente = null; }
          if (attente && M.t - attente.t0 > 4) attente = null;
        }
        // défense : le joueur tenu est-il un des deux plus près de la balle ?
        if (por && por.e === 1) {
          S.defense++; if (tDef == null) tDef = M.t;
          const ds = M.joueurs.filter((j) => j.e === 0 && !j.gardien && !j.absent).map((j) => H(j.p.x - b.p.x, j.p.z - b.p.z)).sort((a, c) => a - c);
          if (dB > ds[1] + 0.5) S.mauvaisControle++;
        } else if (tDef != null) { if (por && por.e === 0) S.recup++; tDef = null; }
        // les décisions, toutes les 0,15 s
        if (M.t >= decide) {
          decide = M.t + 0.15;
          K.tenus[RT] = 0; if (!relache[A]) K.tenus[A] = 0;
          if (por && por.i === moi.i) {
            const dBut = H(moi.p.x, butZ - moi.p.z);
            let pres = 99, qui = null; for (const o of M.joueurs) if (o.e === 1 && !o.gardien) { const d = H(o.p.x - moi.p.x, o.p.z - moi.p.z); const devant = (o.p.z - moi.p.z) * Math.sign(butZ) > -0.5; if (devant && d < pres) { pres = d; qui = o; } }
            if (!attente && dBut < 9.5) { stickVers(-moi.p.x * 0.6, butZ - moi.p.z); appui(B, 0.28); S.tirs++; attente = { type: 'tir', j: moi.i, t0: M.t, etat: snap(moi) }; }
            else if (!attente && pres < 2.6) {
              // le coéquipier le plus libre devant ou à côté
              let best = null, bs = -1e9; for (const c of M.joueurs) if (c.e === 0 && !c.gardien && c.i !== moi.i && !c.absent) { let lib = 99; for (const o of M.joueurs) if (o.e === 1) lib = Math.min(lib, H(o.p.x - c.p.x, o.p.z - c.p.z)); const av = (c.p.z - moi.p.z) * Math.sign(butZ); const sc = lib + av * 0.3 - H(c.p.x - moi.p.x, c.p.z - moi.p.z) * 0.1; if (sc > bs) { bs = sc; best = c; } }
              if (best) { stickVers(best.p.x - moi.p.x, best.p.z - moi.p.z); appui(A, 0.1); S.passes++; attente = { type: 'passe', j: moi.i, cible: best.i, t0: M.t, dx: best.p.x - moi.p.x, dz: best.p.z - moi.p.z, etat: snap(moi) }; }
            } else if (!attente) { // vers le but, en évitant le plus proche
              let dx = -moi.p.x * 0.3, dz = butZ - moi.p.z; if (qui && pres < 4) { dx += Math.sign(moi.p.x - qui.p.x || 1) * 4; }
              stickVers(dx, dz); K.tenus[RT] = pres > 4 ? 1 : 0;
            }
          } else if (por && por.e === 0) { stickVers(0.2 * (b.p.x - moi.p.x), butZ - moi.p.z); }
          else if (!por) { stickVers(b.p.x + b.v.x * 0.25 - moi.p.x, b.p.z + b.v.z * 0.25 - moi.p.z); K.tenus[RT] = dB > 3 ? 1 : 0; if (prendre && dB < 2.2 && libre) appui(B, 0.08); }
          else { // défense : sprint et tacle vers le porteur
            stickVers(por.p.x - moi.p.x, por.p.z - moi.p.z); K.tenus[RT] = 1; K.tenus[A] = 1;
            const ds = M.joueurs.filter((j) => j.e === 0 && !j.gardien && !j.absent).map((j) => H(j.p.x - b.p.x, j.p.z - b.p.z)).sort((a, c) => a - c);
            if (dB > ds[0] + 4 && !relache[LB]) { appui(LB, 0.08); S.changer++; }
          }
        }
      } else { K.stick.x = 0; K.stick.y = 0; }
      possPrec = b.possesseur;
      if (FEN && M.t >= FEN[0] && M.t <= FEN[1] && moi) { const c = T.cmdTactile; S.journal.push(`    ${M.t.toFixed(3)} A=${K.tenus[0]} B=${K.tenus[1]} mode=${moi.mode} recup=${(moi.recup ?? 0).toFixed(2)} g=${moi.g?.type ?? ''} file=${moi.file?.a?.type ?? ''} dem=${moi.demande?.spec?.type ?? ''} jauge=${c.jauge?.type ?? ''} att=${c.attente?.type ?? ''} fT=${(M.t - c.frappeT).toFixed(2)} por=${b.possesseur} rec=${b.recepteur} dB=${H(moi.p.x-b.p.x,moi.p.z-b.p.z).toFixed(2)} by=${b.p.y.toFixed(2)} vb=${H(b.v.x,b.v.z).toFixed(1)} v=${H(moi.v.x,moi.v.z).toFixed(1)} garde=${b.garde} i=${moi.i} act=${moi.int?.action?.type ?? ''}`); }
      for (let k = 0; k < tenuPrec.length; k++) tenuPrec[k] = K.tenus[k];
      T.lireTactile(M.t); T.avancer(1);
    }
    const moy = (a) => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null;
    return { graine: g, score: M.score, t: +M.t.toFixed(0), poss: S.poss.map((x) => Math.round(100 * x / S.pas)), libreEpisodes: S.libreEpisodes, libreColleMax: +(S.libreColleMax / 120).toFixed(2), passes: [S.passes, S.passesParties, S.passesCible, S.passesReussies], passeSansEffet: S.passeSansEffet, latPasse: [moy(S.latPasse), Math.max(0, ...S.latPasse).toFixed(2)], tirs: [S.tirs, S.tirsPartis], tirSansEffet: S.tirSansEffet, latTir: [moy(S.latTir), Math.max(0, ...S.latTir).toFixed(2)], pertes: [S.pertes, S.pertesSeules], mauvaisControle: Math.round(100 * S.mauvaisControle / (S.defense || 1)), recup: S.recup, changer: S.changer, evts: S.evts, journal: S.journal.slice(0, 400) };
  }, [g, prendre, FEN]);
  const { journal, evts, ...reste } = r;
  console.log(JSON.stringify(reste)); console.log('  evts', JSON.stringify(evts)); for (const l of journal) console.log('   ', l);
}
await nav.close();
