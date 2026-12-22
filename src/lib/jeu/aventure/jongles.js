// La brésilienne (22/12/2026, Ilyes : « il y a trois gars, ils font des jongles […] le but, c'est que la balle, elle tombe
// pas […] un enchaînement de 30 passes, plus tu fais des skills, plus c'est stylé »). La règle du jeu, pure : qui a la
// balle, quand elle arrive, si l'appui est bon. Le rendu est dans rue.js.
//
// Quatre places, 0 : le joueur. La balle vole de l'une à l'autre en `vol` secondes, de plus en plus vite. Quand elle vient
// au joueur, il touche au moment où elle arrive : juste (± JUSTE), bien (± BIEN), sinon elle tombe et le compte repart de
// zéro. Un geste (tête, genou, poitrine, équilibre) vaut plus de style qu'une passe, mais demande d'être plus précis ; le
// refaire tout de suite ne rapporte plus rien.

export const BIEN = 0.21, JUSTE = 0.08, GESTES = { passe: { style: 1, marge: 1 }, tete: { style: 3, marge: 0.8 }, genou: { style: 2, marge: 0.9 }, poitrine: { style: 3, marge: 0.8 }, equilibre: { style: 4, marge: 0.62 } };

export function creerJongles({ but = 30, graine = 1, joueurs = 4 } = {}) {
  let s = graine >>> 0 || 1; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const e = { but, n: 0, record: 0, style: 0, de: 1, vers: 0, t: 0, vol: 1.35, phase: 'pret', dernier: null, note: null, chutes: 0, haut: 1, suite: 0 };
  const suivant = (de) => { // elle revient au joueur toutes les deux ou trois touches
    if (de !== 0 && (e.suite >= 2 || r() < 0.48)) { e.suite = 0; return 0; }
    e.suite++; let k; do k = 1 + Math.floor(r() * (joueurs - 1)); while (k === de); return k;
  };
  const lancer = (de, haut = 1) => { e.de = de; e.vers = suivant(de); e.t = 0; e.haut = haut; e.vol = Math.max(0.78, 1.3 - e.n * 0.011) * haut; e.frappe = false; };
  const compter = (de, geste, haut) => { e.n++; e.record = Math.max(e.record, e.n); if (e.n >= e.but) { e.phase = 'gagne'; return { type: 'gagne', geste, de }; } lancer(de, haut); return { type: 'touche', de, vers: e.vers, geste }; };
  return {
    etat: e,
    /** Le style, de 1 à 3 : la moyenne des gestes de la série en cours. */
    style: () => Math.max(1, Math.min(3, 1 + e.style / Math.max(10, e.but * 0.6))),
    commencer() { e.n = 0; e.style = 0; e.suite = 0; e.dernier = null; e.phase = 'jeu'; lancer(1, 1.25); e.vers = 0; },
    /** Le joueur touche : geste ∈ GESTES. Rend l'évènement, ou null si la balle ne vient pas à lui (rien ne se passe). */
    toucher(geste = 'passe') {
      if (e.phase !== 'jeu' || e.vers !== 0) return null;
      const ecart = e.t - e.vol, g = GESTES[geste] ?? GESTES.passe, marge = BIEN * g.marge;
      if (ecart < -0.5) return null; // bien trop tôt : on ne punit pas un doigt nerveux
      if (Math.abs(ecart) > marge) return this.rater(ecart < 0 ? 'tot' : 'tard');
      const juste = Math.abs(ecart) <= JUSTE; e.note = juste ? 'juste' : 'bien';
      e.style += (geste === e.dernier && geste !== 'passe' ? 0 : g.style - 1) + (juste ? 0.5 : 0); e.dernier = geste;
      return { ...compter(0, geste, geste === 'tete' || geste === 'equilibre' ? 1.12 : 1), juste };
    },
    rater(cause = 'tard') { e.phase = 'tombe'; e.chutes++; e.note = null; return { type: 'tombe', cause, n: e.n }; },
    /** Le temps passe. Rend l'évènement de ce pas (une touche d'un autre, la chute), ou null. */
    avancer(dt) {
      if (e.phase !== 'jeu') return null; e.t += dt;
      if (e.vers === 0) return e.t > e.vol + BIEN ? this.rater('tard') : null;
      if (e.t < e.vol) return null;
      const k = r(), geste = k < 0.6 ? 'passe' : k < 0.75 ? 'genou' : k < 0.9 ? 'tete' : 'poitrine'; return compter(e.vers, geste, 1);
    },
  };
}
