// (25/12, Bola : « les téléphones qui sont pas pro […] ont du mal à afficher ») Le réglage automatique de la qualité (src/lib/jeu/rendu/regime.js)
// devant des machines simulées : une carte graphique et un processeur plus ou moins rapides, un écran à 60, 120, ou bridé à 30 (l'économie
// d'énergie d'iOS), un téléphone qui chauffe. L'ancienne règle (celle du 14/12) passe les mêmes, pour comparer.   npx tsx tools/bola27/essais/regime.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import { creerRegime, CRANS } from '../../../src/lib/jeu/rendu/regime.js';

type Machine = { nom: string; gpu: (t: number) => number; js: (t: number) => number; hz?: (t: number) => number; veut: (r: any) => boolean };
/** ce que coûte un réglage : la carte graphique à la pleine image (ms), dont les deux tiers suivent la définition */
const COUPE = [1, 0.97, 0.92, 0.85, 0.78];
const prix = (g: number, q: any) => g * (0.3 + 0.7 * q.echelle ** 2) * COUPE[Math.min(4, q.niveau)];
const calcul = (c: number, q: any) => c * [1, 0.75, 0.6][q.frugal ?? 0];

function jouer(M: Machine, regle: 'neuve' | 'ancienne', secondes = 90) {
  let h = 11; const alea = () => (h = (h * 1103515245 + 12345) % 2147483648) / 2147483648;
  let q: any = { echelle: 1, niveau: 0, frugal: 0, diviseur: 1 }, changements = 0, sauter = false, k = 0;
  const R: any = regle === 'neuve' ? creerRegime({ poser: (o: any) => { q = { ...o }; changements++; } }) : null;
  // l'ancienne règle, mot pour mot
  let moyenne = 16.7, compte = 0, avantMs = 0, duree0 = 0;
  const adapter = (ms: number) => {
    const d = ms - avantMs; avantMs = ms; if (d <= 0 || d > 1000) return; moyenne = moyenne * 0.92 + d * 0.08; duree0 += d;
    if (++compte < 45 && duree0 < 1200) return; if (compte < 6) return; duree0 = 0; let e = q.echelle; const min = q.niveau >= 4 ? 0.5 : 0.7;
    if (moyenne > 24 && e > min) e = Math.max(min, e - (moyenne > 45 ? 0.2 : 0.1)); else if (moyenne > 24 && q.niveau < 5) { q.niveau++; compte = 0; changements++; }
    else if (moyenne < 15 && q.niveau > 0 && compte >= 90) { q.niveau--; compte = 0; changements++; } else if (compte >= 90) compte = 45; else if (moyenne < 15 && q.niveau === 0 && e < 1) e = Math.min(1, e + 0.05);
    if (e !== q.echelle) { q.echelle = e; compte = 0; changements++; }
  };
  // l'écran : l'appel suivant tombe sur la grille de l'écran, quand le processeur puis la carte graphique ont fini l'image d'avant
  let t = 0, libre = 0; const images: number[] = [], suivi: any[] = [];
  let derniere = 0;
  while (t < secondes * 1000) {
    const T = 1000 / (M.hz?.(t / 1000) ?? 60);
    let js = 0.4, g = 0, dessine = true;
    if (R) { if (R.saute(t)) dessine = false; } else { adapter(t); sauter = q.niveau >= 5 && (k++ & 1) === 1; }
    if (dessine) {
      js = calcul(M.js(t / 1000), q) * (0.9 + 0.2 * alea()); if (R || !sauter) g = prix(M.gpu(t / 1000), q) * (0.92 + 0.16 * alea());
      if (alea() < 0.004) js += 25; // (un à-coup de temps en temps)
      if (R || !sauter) { if (derniere) images.push(t - derniere); derniere = t; }
      if (R) R.image(t, js);
    }
    // (la carte graphique travaille pendant que le processeur prépare la suite : une image d'avance)
    const finJs = t + js, debutG = Math.max(finJs, libre); libre = debutG + g;
    const pret = Math.max(finJs, libre - T * 0.9); t = Math.max(t + T, Math.ceil((pret - 0.01) / T) * T);
    if (t > secondes * 500) suivi.push(q.echelle);
  }
  const fin = images.slice(Math.floor(images.length * 0.6)), moy = fin.reduce((a, b) => a + b, 0) / fin.length, tenu = [...fin].sort((a, b) => a - b)[fin.length >> 1];
  return { ips: 1000 / moy, retard: (100 * fin.filter((d) => d > tenu * 1.3).length) / fin.length, echelle: q.echelle, niveau: q.niveau, frugal: q.frugal ?? 0, changements, etat: R?.etat() };
}

const MACHINES: Machine[] = [
  { nom: 'un bon téléphone', gpu: () => 9, js: () => 6, veut: (r) => r.ips > 58 && r.echelle === 1 && r.frugal === 0 },
  { nom: 'le même, en économie d’énergie (30 Hz)', gpu: () => 12, js: () => 10, hz: () => 30, veut: (r) => r.ips > 29 && r.echelle === 1 && r.niveau === 0 && r.etat.bride },
  { nom: 'en économie d’énergie, puis branché à 40 s', gpu: () => 11, js: () => 7, hz: (t) => (t < 40 ? 30 : 60), veut: (r) => r.ips > 57 && r.echelle === 1 && !r.etat.bride },
  { nom: 'carte graphique un peu juste (20 ms)', gpu: () => 20, js: () => 6, veut: (r) => r.ips > 56 && r.echelle >= 0.8 },
  { nom: 'carte graphique lente (30 ms)', gpu: () => 30, js: () => 7, veut: (r) => r.ips > 55 && r.echelle >= 0.6 },
  { nom: 'carte graphique très lente (55 ms)', gpu: () => 55, js: () => 9, veut: (r) => r.ips > 28 && r.retard < 12 },
  { nom: 'processeur juste (18 ms)', gpu: () => 9, js: () => 18, veut: (r) => r.ips > 55 && r.echelle === 1 && r.frugal >= 1 },
  { nom: 'processeur lent (30 ms)', gpu: () => 12, js: () => 30, veut: (r) => r.ips > 27 && r.retard < 12 },
  { nom: 'tout est lent (45 et 22 ms)', gpu: () => 45, js: () => 22, veut: (r) => r.ips > 27 && r.retard < 12 },
  { nom: 'chauffe à 30 s, refroidit à 55 s', gpu: (t) => (t > 30 && t < 55 ? 26 : 11), js: () => 6, veut: (r) => r.ips > 57 && r.echelle >= 0.85 },
  { nom: 'écran à 120 Hz qui suit', gpu: () => 5, js: () => 4, hz: () => 120, veut: (r) => r.ips > 110 && r.echelle === 1 },
  { nom: 'écran à 120 Hz qui ne suit pas', gpu: () => 9.5, js: () => 6, hz: () => 120, veut: (r) => r.ips > 57 && r.ips < 62 && r.echelle === 1 },
];
let rouge = 0;
for (const M of MACHINES) {
  const a = jouer(M, 'ancienne'), b = jouer(M, 'neuve'), bon = M.veut(b); if (!bon) rouge++;
  const dire = (r: any) => `${r.ips.toFixed(0).padStart(3)} i/s, ${r.retard.toFixed(0).padStart(2)} % en retard, définition ${r.echelle.toFixed(2)}, niveau ${r.niveau}${r.etat ? `, frugal ${r.frugal}${r.etat.moitie ? ', à 30' : ''}${r.etat.bride ? ', bridé' : ''}${r.etat.cent ? ', 120→60' : ''}, ${r.changements} changements` : ''}`;
  console.log(`${bon ? '✓' : '✗'} ${M.nom}\n    avant : ${dire(a)}\n    après : ${dire(b)}`);
}
console.log(rouge ? `${rouge} machine(s) mal réglée(s)` : `les ${MACHINES.length} machines sont bien réglées (${CRANS.length} crans)`);
process.exit(rouge ? 1 : 0);
