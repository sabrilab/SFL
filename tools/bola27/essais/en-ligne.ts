// (15/12) Le match à deux en ligne, sans navigateur : deux mondes (l'hôte, les Noirs ; l'invité, les Blancs) jouent
// chacun de son côté, reliés par un faux réseau (retard et à-coups tirés au hasard, images de durée irrégulière), avec
// la synchro de src/lib/jeu/reseau/synchro.js. Chaque « joueur » est un pouce automatique qui court vers la balle,
// passe, frappe et change de joueur. À la fin, les deux mondes doivent avoir la même empreinte, et aucun désaccord en
// route.   npx tsx tools/bola27/essais/en-ligne.ts [graines] ; TERRAIN=hippodrome pour le city.
import fs from 'node:fs';
import { creerMonde, demarrer, pas, empreinte } from '../../../src/lib/jeu/sim/monde.js';
import { porteur } from '../../../src/lib/jeu/sim/gestes.js';
import * as C from '../../../src/lib/jeu/sim/clips.js';
import { creerSynchro, sansAction, PAS_PAR_TOUR } from '../../../src/lib/jeu/reseau/synchro.js';
(C as any).chargerMesures(fs.readFileSync(new URL('../../../public/jeu/anims/mesures.pak', import.meta.url)));

const graines = (process.argv[2] ?? '7,11,23').split(',').map(Number);
let rouge = 0;
for (const g of graines) {
  let hasard = g * 7919;
  const rnd = () => { hasard = (hasard * 1103515245 + 12345) % 2147483648; return hasard / 2147483648; };
  let horloge = 0; // ms simulées
  const reseau: { quand: number; vers: number; o: any }[] = [];
  const cotes = [0, 1].map((e) => {
    const M: any = creerMonde({ graine: g, humains: [true, true], aides: [1, 1], tactiques: 'graine', terrain: process.env.TERRAIN ?? null });
    demarrer(M, { intro: true });
    const S: any = creerSynchro({ moi: e, retard: 5, envoyer: (o: any) => reseau.push({ quand: horloge + 15 + rnd() * 70, vers: 1 - e, o: JSON.parse(JSON.stringify(o)) }) });
    return { e, M, S, acc: 0, attentes: 0 };
  });
  // le pouce automatique de l'équipe e, lu dans SON monde
  const pouce = (M: any, e: number) => {
    if (M.phase !== 'jeu') return null;
    const j = M.joueurs[M.controle[e] ?? (e === 0 ? 4 : 9)], b = M.balle.p;
    const dx = b.x - j.p.x, dz = b.z - j.p.z, d = Math.hypot(dx, dz) || 1;
    const it: any = { dx: dx / d, dz: dz / d, allure: 1, sprint: rnd() < 0.3 ? 1 : 0, regard: M.balle.p, contenir: false, protege: false, charge: false, action: null, changer: null, tactique: null };
    const p = porteur(M), r = rnd();
    if (p === j) {
      const vers = e === 0 ? -1 : 1;
      if (r < 0.02) it.action = { type: 'frappe', p: 0.7, x: 0, commande: 'frappe' };
      else if (r < 0.05) it.action = { type: 'passe', p: null, commande: 'passe', dx: 0, dz: vers };
      else { it.dx = 0.3 * (rnd() - 0.5); it.dz = vers; }
    } else if (p && p.e !== e && r < 0.02) it.action = { type: 'tacle', glisse: false, commande: 'recuperer' };
    else if (r < 0.01) it.changer = true;
    return it;
  };
  let images = 0;
  while ((cotes[0].M.phase !== 'fin' || cotes[1].M.phase !== 'fin') && images < 400000) {
    images++;
    const dt = 1000 / 60 * (0.5 + rnd() * 1.5);
    horloge += dt;
    for (let i = reseau.length - 1; i >= 0; i--) if (reseau[i].quand <= horloge) { cotes[reseau[i].vers].S.recevoir(reseau[i].o); reseau.splice(i, 1); }
    for (const c of cotes) {
      c.acc += dt / 1000;
      let n = 0;
      while (c.acc >= PAS_PAR_TOUR / 120 && n < 6) {
        if (!c.S.pret()) { c.attentes++; c.acc = Math.min(c.acc, 3 * PAS_PAR_TOUR / 120); break; }
        c.S.annoncer(pouce(c.M, c.e), c.M);
        const [a, b] = c.S.intentions(c.M);
        pas(c.M, [a, b]);
        pas(c.M, [sansAction(a), sansAction(b)]);
        c.S.fini(() => empreinte(c.M));
        c.acc -= PAS_PAR_TOUR / 120; n++;
      }
      c.S.vider();
    }
  }
  const [A, B] = cotes;
  const ok = empreinte(A.M) === empreinte(B.M) && A.S.desaccords === 0 && B.S.desaccords === 0 && A.M.phase === 'fin';
  if (!ok) rouge++;
  console.log(ok ? 'ok   ' : 'ÉCHEC', 'graine', g, 'score', A.M.score.join('-'), '/', B.M.score.join('-'), '; empreintes', empreinte(A.M), empreinte(B.M), '; désaccords', A.S.desaccords, B.S.desaccords, '; tours', A.S.tour, '; attentes', A.attentes, B.attentes, '; frappes', A.M.stats.frappes ?? '?');
}
console.log(rouge ? 'en ligne : ROUGE' : 'en ligne : tout est vert');
