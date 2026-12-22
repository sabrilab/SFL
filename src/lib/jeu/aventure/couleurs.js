// Les couleurs des tenues du mode histoire (22/12/2026), pures : la page les lit pour ses bandeaux, tenues.js pour peindre
// les maillots.

export const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Une couleur claire : on écrit dessus en noir. */
export const clair = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] > 158;
// nom : [le fond, le liseré, le numéro, le short]
export const COULEURS = {
  dz: ['#f3f3ef', '#0b7a43', '#0b7a43', '#f3f3ef'], ma: ['#a4161f', '#0d6a43', '#f3f3ef', '#0d6a43'], sn: ['#f3f3ef', '#e2b31c', '#0b6a3c', '#f3f3ef'], ci: ['#ee7a1b', '#f3f3ef', '#f3f3ef', '#f3f3ef'],
  cm: ['#0f6a43', '#d9242c', '#f0c626', '#b81f27'], ml: ['#e8b21a', '#b8232a', '#0d6a43', '#0d6a43'], ng: ['#22a35c', '#f3f3ef', '#f3f3ef', '#f3f3ef'], eg: ['#c61a2b', '#f3f3ef', '#f3f3ef', '#17171a'],
  za: ['#f1c421', '#0f5a3c', '#0f5a3c', '#0f5a3c'], ke: ['#8f1b22', '#17171a', '#f3f3ef', '#17171a'], ug: ['#d6352f', '#efc32a', '#efc32a', '#17171a'], tz: ['#1f63ad', '#efc32a', '#f3f3ef', '#17171a'],
  invaincues: ['#5b2a86', '#f3f3ef', '#f3f3ef', '#2a1440'], rois: ['#17171a', '#c9a24a', '#c9a24a', '#17171a'],
  br: ['#f2cf2b', '#0f7a45', '#0f7a45', '#2456a6'], jp: ['#20408f', '#f3f3ef', '#f3f3ef', '#f3f3ef'],
};
export const couleur = (t) => ({ noirs: '#17171a', blancs: '#f3f3f0' })[t] ?? (t.endsWith('2') ? COULEURS[t.slice(0, -1)][1] : COULEURS[t][0]);
export const encre = (t) => (clair(rvb(couleur(t))) ? '#111113' : '#ffffff');
const ecart = (a, b) => { const [p, q] = [rvb(couleur(a)), rvb(couleur(b))]; return Math.hypot(...p.map((v, i) => v - q[i])); };
/** Les deux tenues du match : celle d'en face change si elle ressemble à la tienne. */
export function tenuesDuMatch(a, b) {
  const choix = [b, ...(COULEURS[b] ? [b + '2'] : []), 'blancs', 'noirs']; return [a, choix.find((t) => ecart(a, t) > 130) ?? b];
}
