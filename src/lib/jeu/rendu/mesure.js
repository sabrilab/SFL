// ?mesure dans l'adresse (25/12/2026) : ce que tient ce téléphone, écrit en petit dans un coin pendant qu'on joue. Le jeu se règle dans le cloud,
// sans carte graphique ni iPhone : une capture d'écran de ces lignes dit ce que la machine de quelqu'un fait vraiment.
/** lire() → { toile, regime, frugal, ligne } : relu deux fois par seconde. */
export function creerMesure(conteneur, lire) {
  const p = document.createElement('pre');
  Object.assign(p.style, { position: 'absolute', left: '50%', bottom: 'env(safe-area-inset-bottom, 0px)', transform: 'translateX(-50%)', margin: '0', padding: '3px 8px', background: 'rgba(0,0,0,.72)', color: '#fff', font: '600 11px/1.35 ui-monospace, Menlo, monospace', textAlign: 'center', pointerEvents: 'none', zIndex: 40, whiteSpace: 'pre' });
  conteneur.appendChild(p);
  let avant = 0, D = [], J = [], ecrit = 0;
  return {
    image(ms, js) {
      if (avant && ms - avant < 1000) { D.push(ms - avant); J.push(js); } avant = ms;
      if (D.length > 180) { D = D.slice(-120); J = J.slice(-120); }
      if (ms - ecrit < 500 || D.length < 10) return; ecrit = ms;
      const d = D.slice(-120), j = J.slice(-120), moy = (a) => a.reduce((s, v) => s + v, 0) / a.length, o = lire(), r = o.regime;
      p.textContent = `${Math.round(1000 / moy(d))} images/s · pire ${Math.round(Math.max(...d))} ms · calcul ${moy(j).toFixed(1)} ms (pire ${Math.round(Math.max(...j))})\n`
        + `${o.toile} · ${r ? `cran ${r.cran} · allègement ${r.frugal}${r.moitie ? ' · à 30' : ''}${r.cent ? ' · 120 → 60' : ''}${r.bride ? ' · écran bridé à 30' : ''}${r.essai ? ' · essai' : ''}` : 'sans réglage automatique'}`
        + (o.ligne ? `\nà deux : retard ${o.ligne.retard} · calages ${o.ligne.attente} · écarts ${o.ligne.desaccords}` : '');
    },
    retirer() { p.remove(); },
  };
}
