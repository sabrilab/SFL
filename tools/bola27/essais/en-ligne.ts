// (15/12) Le match à deux en ligne, sans navigateur : deux mondes (l'hôte, les Noirs ; l'invité, les Blancs) jouent
// chacun de son côté, reliés par un faux réseau (retard et à-coups tirés au hasard, images de durée irrégulière), avec
// la synchro de src/lib/jeu/reseau/synchro.js. Chaque « joueur » est un pouce automatique qui court vers la balle,
// passe, frappe et change de joueur. À la fin, les deux mondes doivent avoir la même empreinte, et aucun désaccord en
// route.   (25/12) les deux côtés tournent à des cadences différentes (60 et 30 images par seconde, avec des images longues), un
// message « vite » sur vingt se perd, les autres arrivent dans le désordre : le retard s'allonge et raccourcit en chemin, et
// chaque action d'un pouce doit être jouée une fois, une seule, des deux côtés. Ce que ça donne à l'œil : en-ligne-reseaux.ts.
//   npx tsx tools/bola27/essais/en-ligne.ts [graines] ; TERRAIN=hippodrome pour le city.
/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from 'node:fs';
import { creerMonde, demarrer, pas as pasSim, empreinte } from '../../../src/lib/jeu/sim/monde.js';
import { porteur } from '../../../src/lib/jeu/sim/gestes.js';
import * as C from '../../../src/lib/jeu/sim/clips.js';
import { creerSynchro, sansAction } from '../../../src/lib/jeu/reseau/synchro.js';
const pas = pasSim as (m: any, e?: any) => void;
(C as any).chargerMesures(fs.readFileSync(new URL('../../../public/jeu/anims/mesures.pak', import.meta.url)));

const graines = (process.argv[2] ?? '7,11').split(',').map(Number);
let rouge = 0;
for (const g of graines) {
  let hasard = g * 7919;
  const rnd = () => { hasard = (hasard * 1103515245 + 12345) % 2147483648; return hasard / 2147483648; };
  let horloge = 0; // ms simulées
  let trajet = 15;
  const reseau: { quand: number; vers: number; o: any }[] = [];
  const cotes = [0, 1].map((e) => {
    const M: any = (creerMonde as any)({ graine: g, humains: [true, true], aides: [1, 1], tactiques: 'graine', terrain: process.env.TERRAIN ?? null });
    demarrer(M, { intro: true });
    const S: any = (creerSynchro as any)({ moi: e, retard: 5, partie: g, maintenant: () => horloge, envoyer: (o: any, vite: boolean) => { if (!vite || rnd() > 0.05) reseau.push({ quand: horloge + trajet + rnd() * 50, vers: 1 - e, o: JSON.parse(JSON.stringify(o)) }); } });
    return { e, M, S, suivante: e * 7, avant: 0, demandees: 0, jouees: [[], []] as number[][], retards: [99, 0] };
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
      else if (r < 0.08) it.action = { type: 'dribble', commande: 'dribble', dx: rnd() < 0.4 ? 0 : rnd() - 0.5, dz: vers };
      else { it.dx = 0.3 * (rnd() - 0.5); it.dz = vers; }
    } else if (p && p.e !== e && r < 0.02) it.action = { type: 'tacle', glisse: r < 0.007, commande: r < 0.007 ? 'tacle' : 'recuperer' };
    else if (r < 0.01) it.changer = true;
    return it;
  };
  // chaque côté joue exactement FIN tours (un match entier), puis on compare
  const FIN = 10000;
  let images = 0;
  while ((cotes[0].S.tour < FIN || cotes[1].S.tour < FIN) && images++ < 400000) {
    const c = cotes[0].suivante <= cotes[1].suivante ? cotes[0] : cotes[1];
    horloge = c.suivante;
    // (le réseau s'alourdit une minute sur deux : le retard doit s'allonger, puis revenir)
    trajet = Math.floor(horloge / 30000) % 2 ? 70 : 15;
    for (let i = reseau.length - 1; i >= 0; i--) if (reseau[i].quand <= horloge) { cotes[reseau[i].vers].S.recevoir(reseau[i].o); reseau.splice(i, 1); }
    const dt = horloge - c.avant; c.avant = horloge;
    c.suivante = horloge + (rnd() < 0.005 ? 150 : (c.e ? 33.3 : 16.7) * (0.8 + rnd() * 0.4));
    const lire = () => { const it = pouce(c.M, c.e); if (it?.action) it.action.n = ++c.demandees; return it; };
    const jouer = (a: any, b: any) => {
      [a, b].forEach((i, e) => { if (i?.action) c.jouees[e].push(i.action.n); });
      pas(c.M, [a, b]);
      pas(c.M, [sansAction(a), sansAction(b)]);
      if (c.S.tour > 200) { const r = c.S.retard; if (r < c.retards[0]) c.retards[0] = r; if (r > c.retards[1]) c.retards[1] = r; }
    };
    // (arrivé à FIN, un côté ne joue plus, mais répète ses derniers tours à l'autre)
    if (c.S.tour < FIN) c.S.image(Math.min(dt / 1000, (FIN - c.S.tour) / 60 - c.S.acc + 1e-9), c.M, { lire, jouer, empreinte: () => empreinte(c.M) });
    else c.S.vider();
  }
  const [A, B] = cotes;
  const une = [A, B].every((c) => c.jouees.every((l) => l.length > 20 && l.every((n, i) => n === i + 1)));
  const ok = une && empreinte(A.M) === empreinte(B.M) && A.S.desaccords === 0 && B.S.desaccords === 0 && A.S.tour === FIN && B.S.tour === FIN;
  if (!ok) rouge++;
  console.log(ok ? 'ok   ' : 'ÉCHEC', 'graine', g, 'score', A.M.score.join('-'), '/', B.M.score.join('-'), '; empreintes', empreinte(A.M), empreinte(B.M), '; désaccords', A.S.desaccords, B.S.desaccords, '; tours', A.S.tour, '; attentes', A.S.attente, B.S.attente, '; retards', A.retards.join('-'), B.retards.join('-'), '; actions', A.jouees.map((l) => l.length).join('+'), une ? '' : 'PERDUES OU DOUBLÉES');
}
console.log(rouge ? 'en ligne : ROUGE' : 'en ligne : tout est vert');
