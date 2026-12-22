// La brésilienne (22/12/2026, Ilyes : « il y a trois gars, ils font des jongles […] le but, c'est que la balle, elle tombe
// pas […] un enchaînement de 30 passes, plus tu fais des skills, plus c'est stylé »). Pur, et joué par le moteur des matchs : le
// ballon vole, rebondit et roule comme sur le terrain (sim/ballon.js), et chaque touche a lieu là où le corps prend vraiment la
// balle (sim/jongle.js). La vue est dans jongles-vue.js.
//
// Des places en cercle autour de (0, 0), la 0 au joueur. Celui qui touche envoie la balle droit sur ce qu'il appelle chez le
// suivant : le pied, la cuisse, la poitrine, le front, ou l'équilibre. Le joueur appuie quand elle passe dans l'anneau, RETARD
// avant le contact : son corps a le temps du geste et la prend au bon endroit. Juste (± JUSTE), bien, ou trop tôt, et elle
// tombe. Un autre geste que celui qu'on lui appelle marche aussi tant que la balle passe à sa portée (il se décale d'un pas) ;
// sinon il fait celui qu'il peut encore faire. Un geste vaut plus de style qu'une passe ; le refaire tout de suite ne rapporte
// rien. Quand elle tombe, le mieux placé va la chercher et la relève, comme au début.
import { BALLON, G, PAS } from '../sim/constantes.js';
import { copierBalle, creerBalle, pasBalle, viser, voler } from '../sim/ballon.js';
import { JONGLES, placeJongle, priseJongle, tenueJongle } from '../sim/jongle.js';

/** Entre l'anneau et le contact (s) ; à combien de l'anneau c'est parfait. */
export const RETARD = 0.2, JUSTE = 0.08;
/** de : la prise (sim/jongle.js) ; tot : à partir de quand on peut appuyer, avant l'anneau (s). */
export const GESTES = {
  passe: { de: 'pied', style: 1, tot: 0.21 }, genou: { de: 'cuisse', style: 2, tot: 0.19 }, poitrine: { de: 'poitrine', style: 3, tot: 0.17 },
  tete: { de: 'tete', style: 3, tot: 0.17 }, equilibre: { de: 'equilibre', style: 4, tot: 0.14 },
};
const HAUTS = ['tete', 'poitrine', 'genou', 'equilibre', 'passe']; // du plus haut au plus bas
const LECON = ['passe', 'passe', 'genou', 'passe', 'poitrine', 'passe', 'tete', 'passe', 'equilibre']; // les premières balles qu'on lui donne : une touche à la fois
const RELEVE = 0.22, COURSE = 3.4, TOUR = Math.PI * 2; // (la balle qu'on relève saute du sol au pied ; celui qui va la chercher trotte)
const pasDe = (t) => Math.max(1, Math.round(t / PAS)), doux = (u) => u * u * (3 - 2 * u), ecartA = (a) => ((((a + Math.PI) % TOUR) + TOUR) % TOUR) - Math.PI;

/**
 * places : [{ x, z, cap, taille, ici : { x, z, cap } }], leur place dans le cercle et là où ils se tiennent ; balle : { x, y, z }, où
 * elle est au départ. avancer et toucher rendent ce qui vient de se passer :
 *   { type : 'geste', k, clip, t, dans } : le corps k joue ce clip, au contact (t s dans le clip) dans `dans` secondes ;
 *   'appel' { geste, dans } : la balle part vers le joueur, l'anneau se ferme dans `dans` s ; 'appui' { note } : il a appuyé ;
 *   'touche' { de, geste, n, note, style } ; 'sol' { f } : elle rebondit ; 'tombe' { cause } ; 'depart' ; 'gagne'.
 */
export function creerJongles({ but = 30, graine = 1, places, balle = null }) {
  let s = graine >>> 0 || 1; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const e = { but, n: 0, record: 0, style: 0, phase: 'pret', dernier: null, chutes: 0 }, b = creerBalle(), avant = { x: 0, y: 0, z: 0 }, vue = { x: 0, y: 0, z: 0 };
  const P = places.map((q) => ({ x: q.ici?.x ?? q.x, z: q.ici?.z ?? q.z, cap: q.ici?.cap ?? q.cap, chez: { x: q.x, z: q.z, cap: q.cap }, taille: q.taille ?? 1, va: null, attend: 0, vers: null, vitesse: 0 }));
  let dits = [], vol = null, tenue = null, leve = null, T = 0, reste = 0, suite = 0, lecon = 0, tombeA = 0;
  const dire = (type, q) => dits.push({ type, ...q });

  // ── les corps : à leur place, ou en chemin ──
  /** Le corps k va là, tourné vers cap, en D s. pas : il se décale sans courir (le geste est déjà parti). */
  function aller(k, x, z, cap, D, pas = false) { const c = P[k]; c.va = { x0: c.x, z0: c.z, a0: c.cap, x, z, cap, t: 0, D: Math.max(PAS, D), pas }; }
  const rentrer = (k, v = 2.2) => { const c = P[k], d = Math.hypot(c.chez.x - c.x, c.chez.z - c.z); aller(k, c.chez.x, c.chez.z, c.chez.cap, Math.max(0.35, d / v), d < 0.7); };
  const place = (k) => !P[k].va && !P[k].attend && Math.hypot(P[k].x - P[k].chez.x, P[k].z - P[k].chez.z) < 0.02;
  function bouger(c, k) {
    if (c.attend && (c.attend -= PAS) <= 0) { c.attend = 0; rentrer(k); }
    const v = c.va, x = c.x, z = c.z;
    if (v) {
      v.t += PAS; const u = Math.min(1, v.t / v.D), f = v.pas ? doux(u) : u < 0.2 ? (u * u) / 0.32 : u > 0.8 ? 1 - ((1 - u) * (1 - u)) / 0.32 : (u - 0.1) / 0.8, d = Math.hypot(v.x - v.x0, v.z - v.z0); c.x = v.x0 + (v.x - v.x0) * f; c.z = v.z0 + (v.z - v.z0) * f;
      const but = !v.pas && d > 0.6 && u < 0.72 ? Math.atan2(v.x - v.x0, v.z - v.z0) : v.cap; c.cap += ecartA(but - c.cap) * (1 - Math.exp(-PAS * (v.pas ? 9 : 14))); if (u >= 1) { c.x = v.x; c.z = v.z; c.va = null; }
    } else c.cap += ecartA((c.vers ?? c.chez.cap) - c.cap) * (1 - Math.exp(-PAS * 9));
    c.vitesse = v && !v.pas ? Math.hypot(c.x - x, c.z - z) / PAS : 0;
  }

  // ── la balle va à quelqu'un ──
  const suivant = (de) => { // elle revient au joueur toutes les deux ou trois touches, jamais à quelqu'un qui n'est pas en place
    if (de !== 0 && (suite >= 2 || r() < 0.48)) { suite = 0; return 0; }
    const libres = P.map((_, k) => k).filter((k) => k && k !== de && place(k)); if (!libres.length) { suite = 0; return de ? 0 : 1; }
    suite++; return libres[Math.floor(r() * libres.length)];
  };
  /** Ce que le passeur appelle chez lui : la leçon d'abord, puis au hasard, jamais deux fois le même geste. */
  function appeler() { if (lecon < LECON.length) return LECON[lecon]; const k = r(), g = k < 0.3 ? 'passe' : k < 0.5 ? 'genou' : k < 0.68 ? 'poitrine' : k < 0.86 ? 'tete' : 'equilibre'; return g === e.dernier && g !== 'passe' ? 'passe' : g; }
  function lancer(de, vers = suivant(de), haut = 1) {
    const c = P[vers], q = r(), geste = vers === 0 ? appeler() : q < 0.54 ? 'passe' : q < 0.72 ? 'genou' : q < 0.86 ? 'tete' : q < 0.95 ? 'poitrine' : 'equilibre', pied = r() < 0.62 ? 1 : 0;
    // il se tourne vers celui qui la donne, un peu
    const cap = c.chez.cap + Math.max(-0.45, Math.min(0.45, ecartA(Math.atan2(b.p.x - c.chez.x, b.p.z - c.chez.z) - c.chez.cap))); c.vers = cap;
    const corps = { x: c.chez.x, z: c.chez.z, cap, taille: c.taille }, p = priseJongle(GESTES[geste].de, corps, pied), N = pasDe(Math.max(0.9, 1.22 - e.n * 0.011) * haut + (vers === 0 ? RETARD : 0));
    const dx = p.x - b.p.x, dz = p.z - b.p.z, l = Math.hypot(dx, dz) || 1; b.w.x = (-dz / l) * 9; b.w.y = 0; b.w.z = (dx / l) * 9; viser(b, p.x, p.y, p.z, N * PAS); // (un peu d'effet : elle tourne en arrière)
    vol = { de, k: vers, geste, pied, corps, i: 0, N, S: N, ideal: N - pasDe(RETARD), t: p.t, clip: p.clip, appel: vers === 0 ? geste : null, note: null, fait: false, rate: null, anneau: null };
    if (vers === 0) { const o = copierBalle(b); for (let i = 0; i < vol.ideal; i++) voler(o); vol.anneau = { x: o.p.x, y: o.p.y, z: o.p.z }; dire('appel', { geste, dans: vol.ideal * PAS }); }
  }
  /** Quand et où la balle passera à la hauteur de ce geste, et le pas qu'il faut faire pour la prendre ; null : hors de portée. */
  function porter(geste) {
    const c = P[0], g = GESTES[geste].de, pied = vol.pied, cap = vol.corps.cap, y = priseJongle(g, { x: 0, z: 0, cap, taille: c.taille }, pied).y, o = copierBalle(b);
    for (let i = 1; i <= 90 && o.p.y > BALLON.R; i++) { voler(o); if (o.v.y < 0 && o.p.y <= y) { if (i < 3) return null; const q = placeJongle(g, o.p.x, o.p.z, cap, pied, c.taille), d = Math.hypot(q.x - c.chez.x, q.z - c.chez.z); return d > Math.min(0.9, Math.max(0.3, i * PAS * 2.2)) ? null : { geste, S: vol.i + i, corps: { x: q.x, z: q.z, cap, taille: c.taille } }; } }
    return null;
  }
  const geste = (k, nom, pied, dans) => { const J = JONGLES[GESTES[nom].de], p = priseJongle(GESTES[nom].de, { x: 0, z: 0, cap: 0 }, pied); dire('geste', { k, geste: nom, clip: p.clip, t: J.t, dans }); };

  function compter(k, nom, note) {
    e.n++; e.record = Math.max(e.record, e.n); if (k === 0) { if (nom === vol.appel) lecon++; e.style += (nom === e.dernier && nom !== 'passe' ? 0 : GESTES[nom].style - 1) + (note === 'juste' ? 0.5 : 0); e.dernier = nom; }
    dire('touche', { de: k, geste: nom, n: e.n, note, style: api.style() });
  }
  function contact() {
    const { k, geste: nom, corps, pied, note } = vol, p = priseJongle(GESTES[nom].de, corps, pied); b.p.x = p.x; b.p.y = p.y; b.p.z = p.z; compter(k, nom, note); P[k].vers = corps.cap; if (k === 0 && !place(0)) P[0].attend = 0.12;
    if (e.n >= e.but) { e.phase = 'gagne'; vol = null; viser(b, b.p.x * 0.3, BALLON.R, b.p.z * 0.3, 1.75); dire('gagne', { n: e.n, style: api.style() }); return; } // la dernière monte au ciel
    if (nom === 'equilibre') { tenue = { k, pied, corps, t: p.t }; vol = null; return; }
    lancer(k);
  }
  function tomber(f) { dire('sol', { f }); if (e.phase !== 'jeu') return; const cause = vol?.rate ?? 'tard'; e.phase = 'tombe'; e.chutes++; vol = null; tombeA = T; dire('tombe', { cause, n: e.n }); }

  // ── elle est par terre : quelqu'un la relève ──
  const choc = (type, f) => { if (type === 'rebond') { if (f > 0.8) tomber(f); } };
  /** Une balle perdue ne traverse personne. */
  function heurter() { for (const c of P) { const dx = b.p.x - c.x, dz = b.p.z - c.z, d = Math.hypot(dx, dz), m = 0.19 + BALLON.R; if (d >= m || b.p.y > 1.75 * c.taille || d < 1e-4) continue; const nx = dx / d, nz = dz / d, vn = b.v.x * nx + b.v.z * nz; b.p.x = c.x + nx * m; b.p.z = c.z + nz * m; if (vn < 0) { b.v.x -= 1.35 * vn * nx; b.v.z -= 1.35 * vn * nz; } } }
  /** On sait déjà où elle roulera : le premier qui peut y être quand elle sera basse et lente y va, face au joueur. */
  function chercher() {
    const o = copierBalle(b), J = P[0].chez;
    for (let i = 1; i <= pasDe(4); i++) {
      pasBalle(o, null); const t = i * PAS; if (t < 0.5 || i % 6 || o.p.y > BALLON.R + 0.05 || Math.hypot(o.v.x, o.v.y, o.v.z) > (t > 2 ? 9 : 1.6)) continue; let mieux = null;
      for (let k = 1; k < P.length; k++) { const cap = Math.atan2(J.x - o.p.x, J.z - o.p.z), q = placeJongle('pied', o.p.x, o.p.z, cap, 1, P[k].taille), d = Math.hypot(q.x - P[k].x, q.z - P[k].z) + (k === Math.floor(P.length / 2) ? 0 : 0.35); if (d <= (t - 0.12) * COURSE && (!mieux || d < mieux.d)) mieux = { k, d, cap, x: q.x, z: q.z }; }
      if (mieux) { const { k, cap, x, z } = mieux; aller(k, x, z, cap, t - 0.06); leve = { k, i, pris: false, dit: false, corps: { x, z, cap, taille: P[k].taille } }; return; }
    }
    b.v.x *= 0.5; b.v.z *= 0.5; // (personne n'y serait à temps : elle ralentit, on regarde de nouveau)
  }
  function relever() {
    const n = pasDe(RELEVE); leve.i--; if (!leve.dit && leve.i <= pasDe(0.18)) { leve.dit = true; geste(leve.k, 'passe', 1, (leve.i + n) * PAS); }
    if (!leve.pris && leve.i <= 0) { leve.pris = true; const p = priseJongle('pied', leve.corps, 1); viser(b, p.x, p.y, p.z, RELEVE); dire('leve'); }
    if (leve.i > -n) return; const k = leve.k; leve = null; P[k].attend = 0.45; e.n = 0; e.style = 0; e.dernier = null; e.phase = 'jeu'; suite = 0; dire('depart', { de: k, n: 0 }); lancer(k, 0, 1.12);
  }

  function pas() {
    T += PAS; avant.x = b.p.x; avant.y = b.p.y; avant.z = b.p.z; P.forEach(bouger);
    if (tenue) { tenue.t += PAS; const p = tenueJongle('equilibre', tenue.corps, tenue.t, tenue.pied); if (p) { b.p.x = p.x; b.p.y = p.y; b.p.z = p.z; b.w.x = b.w.y = b.w.z = 0; } else { const k = tenue.k; tenue = null; lancer(k); } return; }
    if (leve) { if (leve.pris) voler(b); else pasBalle(b, choc); relever(); return; }
    if (!vol) { pasBalle(b, choc); heurter(); if (e.phase !== 'gagne' && T - tombeA > 0.3 && P.every((c, k) => !k || !c.va)) chercher(); return; }
    vol.i++; const v = vol, joue = v.k !== 0 || v.note;
    if (joue || v.i <= v.N) voler(b); else { pasBalle(b, choc); if (vol) heurter(); } // (personne ne l'a prise : elle retombe pour de bon)
    if (!vol) return;
    if (v.k !== 0 && !v.fait && v.S - v.i <= pasDe(v.t)) { v.fait = true; geste(v.k, v.geste, v.pied, (v.S - v.i) * PAS); }
    if (joue && v.i >= v.S) contact();
  }

  const api = {
    etat: e, corps: P, balle: b, vue,
    /** Le style, de 1 à 3 : la moyenne des gestes de la série en cours. */
    style: () => Math.max(1, Math.min(3, 1 + e.style / Math.max(10, e.but * 0.6))),
    /** La balle qui vient au joueur : où et dans combien de temps appuyer (s), et ce qu'on lui appelle ; null si elle ne vient pas à lui. */
    get attendu() { return vol?.k === 0 && !vol.note && !vol.rate ? { ...vol.anneau, dans: (vol.ideal - vol.i) * PAS - reste, geste: vol.appel, limite: RETARD } : null; },
    /** Le joueur touche : geste ∈ GESTES. */
    toucher(nom = 'passe') {
      if (e.phase !== 'jeu' || vol?.k !== 0 || vol.note || vol.rate) return []; dits = []; if (!GESTES[nom]) nom = 'passe';
      const v = vol, la = nom === v.appel ? null : porter(nom), ecart = (v.i - v.ideal) * PAS, sien = la ? (v.i - la.S) * PAS + RETARD : ecart, tot = -GESTES[nom].tot;
      if (Math.max(ecart, sien) < -0.5) return []; // bien trop tôt : on ne punit pas un doigt nerveux
      if (ecart < tot && sien < tot) { v.rate = 'tot'; geste(0, nom, v.pied, 0.2); dire('appui', { note: null }); return dits; }
      const appele = v.N - v.i >= 3 ? { geste: v.appel, S: v.N, corps: v.corps } : null; let q = nom === v.appel ? appele : la ?? appele; for (const g of HAUTS) q ??= porter(g); if (!q) return []; // trop bas : elle est perdue
      const juste = q.geste === nom && Math.min(Math.abs(ecart), Math.abs(sien)) <= JUSTE; v.note = juste ? 'juste' : 'bien'; v.geste = q.geste; v.S = q.S; v.corps = q.corps; const dans = (v.S - v.i) * PAS;
      if (Math.hypot(q.corps.x - P[0].x, q.corps.z - P[0].z) > 0.01) aller(0, q.corps.x, q.corps.z, q.corps.cap, dans, true);
      geste(0, q.geste, v.pied, dans); dire('appui', { note: v.note }); return dits;
    },
    avancer(dt) { dits = []; reste += dt; while (reste >= PAS) { reste -= PAS; pas(); } const u = reste / PAS; for (const a of ['x', 'y', 'z']) vue[a] = avant[a] + (b.p[a] - avant[a]) * u; return dits; },
  };
  // au départ : elle roule vers le milieu, chacun prend sa place
  { const q = balle ?? { x: 0, y: BALLON.R, z: 0 }, d = Math.hypot(q.x, q.z), v = d > 0.3 ? Math.min(2.6, Math.sqrt(2 * BALLON.muRoule * G * d)) : 0; b.p.x = q.x; b.p.y = Math.max(BALLON.R, q.y ?? 0); b.p.z = q.z; b.v.x = v ? (-q.x / d) * v : 0; b.v.z = v ? (-q.z / d) * v : 0; Object.assign(vue, b.p); }
  P.forEach((_, k) => rentrer(k)); dire('pret');
  return api;
}
