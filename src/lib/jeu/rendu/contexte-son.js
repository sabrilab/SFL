// Le contexte audio de la page (29/12/2026), un seul pour tous les matchs.
//
// Depuis la refonte de l'interface, on choisit sa map, puis le match se charge et part de lui-même : le doigt a quitté l'écran depuis
// longtemps quand le moteur du son (./son.js) naît, et iOS n'ouvre le son que dans un geste. Le contexte s'ouvre donc au geste qui choisit
// la map (reveillerSon, ./menu.tsx), et le match le trouve ouvert. Il reste d'un match à l'autre : une fois ouvert par un geste, iOS le laisse
// repartir sans un autre. Entre deux matchs, il dort (suspend) : rien ne coule.

/** @type {AudioContext | null} */
let ctx = null;

/** Le contexte de la page, créé la première fois ; null sans Web Audio. À appeler dans un geste, la première fois. */
export function contexteSon() {
  if (ctx && ctx.state !== 'closed') return ctx;
  const AC = typeof window === 'undefined' ? null : window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch { ctx = null; }
  return ctx;
}

/** Un geste l'a déjà ouvert. */
export const sonDejaOuvert = () => !!ctx && ctx.state !== 'closed';

/** Dans un geste, avant qu'un match existe : le son sera prêt quand il arrivera. */
export function reveillerSon() {
  const c = contexteSon();
  if (!c || c.state === 'running') return;
  c.resume().catch(() => {});
  // (un son vide joué dans le geste : c'est lui qui ouvre vraiment la sortie sur les vieux iOS)
  try { const v = c.createBufferSource(); v.buffer = c.createBuffer(1, 1, 22050); v.connect(c.destination); v.start(0); } catch { /* sortie refusée : le prochain geste */ }
}
