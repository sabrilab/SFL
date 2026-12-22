// Les gens de la ville (22/12/2026, à la voix, pour la map du mode histoire : « ajouter des gens et aussi le déplacement »).
//
// Des passants seuls ou à deux sur les trottoirs, un joggeur, des groupes qui discutent, deux qui se font des passes dans
// une rue calme (echange.js : c'est le jeu des matchs). Ils sont peu nombreux mais toujours là où est le joueur : celui qui est trop loin est reposé plus près, hors
// de sa vue. Ils s'écartent quand il arrive, se retournent quand il les frôle à pleine vitesse, applaudissent quand il tombe
// du ciel à côté d'eux, et viennent regarder une mission de rue qui se joue.
//
// Pur : ni three, ni DOM (tools/bola27/aventure/banc.ts le joue ; passants-vue.js les montre). Le repère est celui de la
// métropole (geo.js) ; ox, oz : le centre de la ville. Les trottoirs suivent les vraies rues : 2,5 m de chaque côté ; dans une ville relevée, la vraie bordure.
import { creerEchange } from './echange.js';

const { hypot, atan2, sin, cos, abs, min, max, PI } = Math;
const borne = (v, a, b) => max(a, min(b, v)), tour = (a) => atan2(sin(a), cos(a));
function tirage(graine) { let s = graine >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

export const PLACE = 0.32;             // m : la place d'un corps
export const LOIN = 72;                // m : au-delà, on les repose plus près
const JOUENT = 50;                     // m : plus loin, ceux qui se font des passes s'arrêtent, on ne les voit plus
const TAILLES = { seul: 1, course: 1, deux: 2, duo: 2, trois: 3, passe: 2 };
// dans l'ordre où leurs corps arrivent : les premiers sont ceux qui font vivre une rue
const ORDRE = ['seul', 'trois', 'passe', 'deux', 'course', 'seul', 'duo', 'seul', 'trois', 'seul', 'passe', 'seul', 'deux', 'course', 'seul', 'trois'];
const CASE = 48, POUSSE = 0.66;        // m : une case de rues ; la distance à laquelle le joueur les pousse

/**
 * routes, solide : ceux de la ville (ville.js) ; places : les missions, [{ x, z, r }] dans le repère du monde, qu'ils laissent
 * libres ; nombre : combien ils sont ; bord(x, z), dans le repère de la ville : à combien l'on est de la bordure (positif sur
 * la chaussée), si la ville la connaît. Rend { gens, balles, prets, avancer, semer, voir, regarder }.
 */
export function creerPassants(routes, solide, { ox = 0, oz = 0, nombre = 14, graine = 59, places = [], bord = null } = {}) {
  const r = tirage(graine), rues = routes.filter((q) => q.rang > 1 && q.l >= 1.5), cases = new Map(), bouts = new Map(), g = { x: 0, z: 0 };
  const cle = (x, z) => `${Math.floor(x / CASE)},${Math.floor(z / CASE)}`, bout = (x, z) => `${Math.round(x * 2)},${Math.round(z * 2)}`, ranger = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  // les rues, par morceaux de 24 m au plus, dans une grille ; et ce qui part de chaque carrefour
  for (const q of rues) {
    const p = q.p, n = p.length / 2; ranger(bouts, bout(p[0], p[1]), { q, i: 0, s: 1 }); ranger(bouts, bout(p[2 * n - 2], p[2 * n - 1]), { q, i: n - 1, s: -1 });
    for (let i = 0; i + 1 < n; i++) { const dx = p[2 * i + 2] - p[2 * i], dz = p[2 * i + 3] - p[2 * i + 1], l = hypot(dx, dz), m = Math.ceil(l / 24); for (let k = 0; k < m; k++) { const t = ((k + 0.5) / m) * l; ranger(cases, cle(p[2 * i] + (dx / l) * t, p[2 * i + 1] + (dz / l) * t), { q, i, t, e: l / m }); } }
  }
  const mur = (x, z) => solide.hauteur(x - ox, z - oz) > 0, gene = (x, z, d) => { g.x = x - ox; g.z = z - oz; return mur(x, z) || solide.glisser(g, d, 0) || !!solide.eau?.(x - ox, z - oz); };
  const dansPlace = (x, z, m = 2) => places.some((q) => hypot(q.x - x, q.z - z) < min(q.r, 11) + m);

  const gens = [], unites = [], balles = [];
  for (let k = 0; gens.length < nombre && k < 60; k++) {
    const genre = ORDRE[k % ORDRE.length], n = TAILLES[genre]; if (gens.length + n > nombre) { if (n === 1) break; continue; }
    const u = { genre, i0: gens.length, n, on: false, v: genre === 'course' ? 2.7 + r() * 0.5 : 1.15 + r() * 0.35, q: null, i: 0, s: 1, t: 0, cote: 1, cx: 0, cz: 0, coince: 0, demi: 0, balle: null, vient: null };
    if (genre === 'passe') { u.e = null; u.balle = { x: 0, y: 0.11, z: 0, on: false }; balles.push(u.balle); }
    // etat : marche, court, attend (debout), regarde (tourné vers le joueur), bravo, passe
    for (let m = 0; m < n; m++) gens.push({ u, m, x: 0, z: 0, cap: 0, v: 0, on: false, etat: 'attend', reste: 0, delai: 0, ex: 0, ez: 0, ecart: 0, face: 0, humeur: r() });
    unites.push(u);
  }
  const F = { gens, balles, unites, prets: 0, spectacle: null };

  // ── marcher sur un trottoir ──
  const px = (u, i) => u.q.p[2 * i], pz = (u, i) => u.q.p[2 * i + 1], points = (u) => u.q.p.length / 2;
  /** De l'axe de la rue à la bordure, du côté où marche u : mesurée devant lui, elle le suit sans à-coup. */
  function demiRue(u, bx, bz, nx, nz) {
    if (!bord || u.q.l < 3) return u.q.l / 2; let d = 0; const m = u.q.l / 2 + 4; while (d < m && bord(bx + nx * d - ox, bz + nz * d - oz) > 0) d += 0.25;
    if (d >= m || d < 0.5) d = u.large ?? u.q.l / 2; u.large = u.large == null ? d : u.large + borne(d - u.large, -0.03, 0.03); return u.large;
  }
  /** Le point du trottoir, à t mètres du dernier coin : à 1,25 m du bord, plus près de la rue si un mur dépasse. */
  function trottoir(u) {
    const ax = px(u, u.i), az = pz(u, u.i), dx = px(u, u.i + u.s) - ax, dz = pz(u, u.i + u.s) - az, l = hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, nx = -uz * u.cote, nz = ux * u.cote, bx = ox + ax + ux * min(u.t, l), bz = oz + az + uz * min(u.t, l);
    u.l = l; u.ux = ux; u.uz = uz; u.nx = nx; u.nz = nz; const e = demiRue(u, bx, bz, nx, nz);
    for (const o of u.q.l < 3 ? [0] : [e + (u.genre === 'deux' ? 1.6 : 1.25), e + 0.7, e + 0.2, e - 0.6]) { u.o = o; u.cx = bx + nx * o; u.cz = bz + nz * o; if (!mur(u.cx, u.cz) && !mur(u.cx + nx * 0.4, u.cz + nz * 0.4)) return true; }
    return false;
  }
  /** Avance le point suivi ; au carrefour, il prend une autre rue, tout droit de préférence ; au bout d'une impasse, il revient. */
  function suivre(u, d) {
    u.t += d;
    if (u.t > u.l) {
      u.t -= u.l; u.i += u.s; const fin = u.s > 0 ? points(u) - 1 : 0;
      if (u.i === fin) {
        const vus = (bouts.get(bout(px(u, fin), pz(u, fin))) ?? []).filter((b) => b.q !== u.q); let choix = null, mieux = 0;
        for (const b of vus) { const j = b.i + b.s, dx = b.q.p[2 * j] - b.q.p[2 * b.i], dz = b.q.p[2 * j + 1] - b.q.p[2 * b.i + 1], c = (dx * u.ux + dz * u.uz) / (hypot(dx, dz) || 1), k = (0.35 + r()) * (1.3 + c) * (b.q.l < 3 ? 0.4 : 1); if (k > mieux) { mieux = k; choix = b; } }
        if (choix) { u.q = choix.q; u.i = choix.i; u.s = choix.s; u.large = null; } else { u.s = -u.s; u.cote = -u.cote; }
      }
    }
    trottoir(u);
  }
  function demiTour(u) { const n = u.i + u.s, l = u.l; u.i = n; u.s = -u.s; u.cote = -u.cote; u.t = max(0, l - u.t); u.coince = 0; u.demi++; trottoir(u); }

  /** Avance g vers (x, z) à la vitesse v ; il tourne sur lui-même, il ne glisse pas de côté. Rend la distance qui reste. */
  function aller(p, x, z, v, dt) {
    const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz), e = tour(atan2(dx, dz) - p.cap); p.cap = tour(p.cap + borne(e, -3.4 * dt, 3.4 * dt));
    const k = v * (0.25 + 0.75 * max(0, cos(e))); p.v += (k - p.v) * (1 - Math.exp(-dt * 5)); bouger(p, sin(p.cap) * p.v * dt, cos(p.cap) * p.v * dt); return d;
  }
  function bouger(p, dx, dz) { g.x = p.x + dx - ox; g.z = p.z + dz - oz; solide.glisser(g, PLACE, 0); p.x = g.x + ox; p.z = g.z + oz; }
  const arreter = (p, dt) => { p.v *= Math.exp(-dt * 7); };
  const tourner = (p, cap, dt, v = 3) => { p.cap = tour(p.cap + borne(tour(cap - p.cap), -v * dt, v * dt)); };

  // ── les poser ──
  const tmp = { u: null };
  /** Un point de rue tiré au hasard entre r0 et r1 mètres de (x, z). */
  function coin(x, z, r0, r1, bon) {
    for (let k = 0; k < 14; k++) {
      const a = r() * 2 * PI, d = r0 + (r1 - r0) * r(), l = cases.get(cle(x + sin(a) * d - ox, z + cos(a) * d - oz)); if (!l) continue;
      const c = l[Math.floor(r() * l.length)], p = c.q.p, X = p[2 * c.i] + ox, Z = p[2 * c.i + 1] + oz, e = hypot(X - x, Z - z); if (e > r1 + 160) continue; tmp.u = c; if (bon(c)) return c;
    }
    return null;
  }
  /** Pose une unité près de (x, z) ; vu(x, z) : le joueur verrait-il quelqu'un apparaître là ? */
  function poser(u, x, z, r0, r1, vu = () => false) {
    const bonne = (X, Z) => { const d = hypot(X - x, Z - z); return d > r0 && d < r1 && !dansPlace(X, Z) && !vu(X, Z); };
    const c = coin(x, z, r0, r1, (q) => {
      u.q = q.q; u.s = r() < 0.5 ? 1 : -1; u.i = u.s > 0 ? q.i : q.i + 1; u.cote = r() < 0.5 ? 1 : -1; u.large = null; const l = hypot(px(u, q.i + 1) - px(u, q.i), pz(u, q.i + 1) - pz(u, q.i)), t = q.t + (r() - 0.5) * q.e; u.t = u.s > 0 ? t : l - t;
      if (!trottoir(u) || !bonne(u.cx, u.cz)) return false;
      if (u.genre === 'passe') { // une rue calme, 7 m dégagés, dans l'axe
        if (u.q.rang < 5 || u.q.l > 6 || u.l < 13 || u.t < 5 || u.t > u.l - 5) return false; const bx = u.cx - u.nx * u.o, bz = u.cz - u.nz * u.o, d = 3.2 + r() * 0.7; u.milieu = { x: bx, z: bz, d }; u.p = [-1, 1].map((k) => ({ x: bx + u.ux * d * k, z: bz + u.uz * d * k }));
        return u.p.every((p) => !gene(p.x, p.z, 0.5) && !dansPlace(p.x, p.z)) && solide.libre(u.p[0].x - ox, u.p[0].z - oz, u.p[1].x - ox, u.p[1].z - oz, 0.4) >= 1;
      }
      if (u.genre === 'trois' || u.genre === 'duo') { const a0 = r() * 2 * PI, R = u.n === 2 ? 0.52 : 0.72; u.p = Array.from({ length: u.n }, (_, k) => { const a = a0 + (k / u.n) * 2 * PI + (r() - 0.5) * 0.35; return { x: u.cx + sin(a) * R, z: u.cz + cos(a) * R }; }); return u.p.every((p) => !gene(p.x, p.z, PLACE)); }
      return !gene(u.cx, u.cz, PLACE);
    });
    if (!c) return false;
    u.on = true; u.coince = u.demi = 0; u.vient = null;
    for (let m = 0; m < u.n; m++) {
      const p = gens[u.i0 + m], q = u.p && u.genre !== 'seul' && u.genre !== 'course' && u.genre !== 'deux' ? u.p[m] : null; p.on = true; p.reste = p.delai = p.ecart = 0; p.v = 0;
      if (q) { p.x = q.x; p.z = q.z; const o = u.genre === 'passe' ? u.p[1 - m] : u; p.face = p.cap = o === u ? atan2(u.cx - q.x, u.cz - q.z) + (r() - 0.5) * 0.5 : atan2(o.x - q.x, o.z - q.z); p.etat = u.genre === 'passe' ? 'passe' : 'attend'; }
      else { p.x = u.cx - u.nx * 0.78 * m; p.z = u.cz - u.nz * 0.78 * m; p.cap = atan2(u.ux, u.uz); p.v = u.v; p.etat = u.genre === 'course' ? 'court' : 'marche'; }
    }
    if (u.balle) { const { x: X, z: Z, d } = u.milieu; u.e = creerEchange({ x: X, z: Z, ux: u.ux, uz: u.uz, ecart: d, graine: 1 + Math.floor(r() * 1e9) }); u.e.balle(u.balle); u.balle.on = true; }
    return true;
  }

  /** Tout le monde autour de (x, z), tout de suite : là où le joueur va tomber. */
  function semer(x, z) { F.spectacle = null; unites.forEach((u, k) => { u.on = false; for (let e = 0; e < 5 && !poser(u, x, z, k < 3 ? 7 : 14, k < 3 ? 26 + 9 * e : 40 + 6 * e); e++); if (!u.on) taire(u); }); }
  function taire(u) { u.on = false; for (let m = 0; m < u.n; m++) gens[u.i0 + m].on = false; if (u.balle) { u.balle.on = false; u.e = null; } }

  // ── ce qu'ils voient ──
  /** Le joueur tombe du ciel (« atterrit ») ou s'envole (« decolle ») à (x, z). */
  function voir(quoi, x, z) {
    for (const p of gens) {
      if (!p.on || p.u.genre === 'course') continue; const d = hypot(p.x - x, p.z - z);
      if (quoi === 'atterrit' && d < 15 && p.humeur < 0.8) { p.delai = 0.15 + r() * 0.6; p.etat = 'bravo'; p.reste = 1.8 + r() * 1.6; }
      else if (quoi === 'decolle' && d < 12) { p.delai = 0.1 + r() * 0.3; p.etat = 'regarde'; p.reste = 1.2 + r(); }
      else if (quoi === 'bravo' && d < 16 && r() < 0.6) { p.delai = r() * 0.3; p.etat = 'bravo'; p.reste = 1 + r() * 0.8; }
    }
  }
  /**
   * Une mission de rue commence : p, ce que l'on regarde (il peut bouger : la balle). Ceux qui sont à côté viennent : en cercle, à
   * ray mètres de p, ou le long des deux grands murs d'une cage (ray : { x, z, ux, uz }, cage.js). null : c'est fini, ils repartent.
   */
  function regarder(p, ray = 5) {
    F.spectacle = p; if (!p) { for (const u of unites) if (u.vient) { u.vient = null; for (let m = 0; m < u.n; m++) { gens[u.i0 + m].etat = 'attend'; } if (u.q && ['seul', 'deux'].includes(u.genre)) { trottoir(u); } } return; }
    const cage = typeof ray === 'object' ? ray : null, C = cage ?? { x: p.x, z: p.z }, prises = [];
    let k = 0; for (const u of unites) {
      const g0 = gens[u.i0], dx = g0.x - C.x, dz = g0.z - C.z; if (!u.on || u.genre === 'course' || u.genre === 'passe' || k > 5 || hypot(dx, dz) > 42) continue;
      const a0 = atan2(dx, dz), l = [], cote = cage && dz * cage.ux - dx * cage.uz < 0 ? -1 : 1, long = cage ? min(5.5, max(-5.5, dx * cage.ux + dz * cage.uz)) : 0;
      for (let m = 0; m < u.n; m++) for (let e = 0; e < 12; e++) {
        const pas = (e % 2 ? -1 : 1) * Math.ceil(e / 2); let x, z;
        if (cage) { const s = long + pas * 0.9 + m * 0.75, t = cote * (5.5 + (m % 2) * 0.45); if (Math.abs(s) < 1.7) continue; x = C.x + cage.ux * s - cage.uz * t; z = C.z + cage.uz * s + cage.ux * t; }
        else { const a = a0 + pas * 0.24 + m * 0.2, R = ray + 1.1 + (m % 2) * 0.5; x = C.x + sin(a) * R; z = C.z + cos(a) * R; }
        if (gene(x, z, PLACE) || solide.libre(gens[u.i0 + m].x - ox, gens[u.i0 + m].z - oz, x - ox, z - oz, 0.5) < 1 || [...l, ...prises].some((q) => hypot(q.x - x, q.z - z) < 0.7)) continue; l.push({ x, z }); break;
      }
      if (l.length === u.n) { u.vient = l; k += u.n; prises.push(...l); }
    }
  }

  // ── à chaque image ──
  /**
   * J : le joueur { x, y, z, vx, vz } ; vu(x, z) : cet endroit est-il sous ses yeux ? Une unité trop loin est reposée hors de sa
   * vue, une par image au plus.
   */
  let tourDe = 0;
  function avancer(dt, J, vu = () => false) {
    if (!(dt > 0)) return; dt = min(dt, 0.1); const s = hypot(J.vx, J.vz), bas = J.y < 1.3;
    { const u = unites[tourDe = (tourDe + 1) % unites.length], p = gens[u.i0], d = u.on ? hypot(p.x - J.x, p.z - J.z) : 1e9; if (d > LOIN || (u.demi > 3 && d > 20 && !vu(p.x, p.z))) { const f = s > 2 ? min(20, s * 2.4) : 0; if (!poser(u, J.x + (f ? (J.vx / s) * f : 0), J.z + (f ? (J.vz / s) * f : 0), 20, 56, vu) && d > LOIN + 30) taire(u); } }
    for (const u of unites) {
      if (!u.on) continue; const a = gens[u.i0]; let occupe = 0;
      for (let m = 0; m < u.n; m++) { // ce qui les distrait : le joueur qui tombe, qui les frôle
        const p = gens[u.i0 + m], dx = p.x - J.x, dz = p.z - J.z, d = hypot(dx, dz);
        if (bas && d < 9) {
          if (s > 1.5) { const ux = J.vx / s, uz = J.vz / s, av = dx * ux + dz * uz, lat = dx * uz - dz * ux; if (av > -0.2 && av < s * 0.8 + 0.7 && abs(lat) < 0.95) { const c = lat < 0 ? -1 : 1; p.ex = uz * c * 2.9; p.ez = -ux * c * 2.9; p.ecart = 0.22; if (s > 5.5 && av < 3 && p.etat !== 'bravo' && u.genre !== 'course') { p.etat = 'regarde'; p.delai = 0; p.reste = 1.1 + p.humeur; } } }
          if (d < POUSSE) bouger(p, (d > 1e-4 ? dx / d : 1) * (POUSSE - d), (d > 1e-4 ? dz / d : 0) * (POUSSE - d));
        }
        if (p.ecart > 0) { p.ecart -= dt; if (!u.e) bouger(p, p.ex * dt, p.ez * dt); }
        if (p.reste > 0 && (p.delai -= dt) <= 0) { p.reste -= dt; arreter(p, dt); tourner(p, atan2(-dx, -dz), dt, 5); occupe++; if (p.reste <= 0) p.etat = u.genre === 'passe' ? 'passe' : u.genre === 'trois' || u.genre === 'duo' || u.vient ? 'attend' : 'marche'; }
      }
      if (u.vient) { for (let m = 0; m < u.n; m++) { const p = gens[u.i0 + m], q = u.vient[m]; if (p.reste > 0 && p.delai <= 0) continue; const d = hypot(q.x - p.x, q.z - p.z); if (d > 0.25) { p.etat = d > 7 ? 'court' : 'marche'; aller(p, q.x, q.z, d > 7 ? 2.7 : 1.5, dt); } else { if (p.reste <= 0) p.etat = 'attend'; arreter(p, dt); if (F.spectacle) tourner(p, atan2(F.spectacle.x - p.x, F.spectacle.z - p.z), dt); } } continue; }
      if (u.genre === 'passe') { passer(u, dt, J, occupe); continue; }
      if (u.genre === 'trois' || u.genre === 'duo') { for (let m = 0; m < u.n; m++) { const p = gens[u.i0 + m]; arreter(p, dt); if (p.reste <= 0) tourner(p, p.face, dt, 1.6); } continue; }
      if (occupe) { u.coince = 0; for (let m = 0; m < u.n; m++) { const p = gens[u.i0 + m]; if (p.reste <= 0) { arreter(p, dt); p.etat = 'attend'; } } continue; }
      // il marche : le point du trottoir reste 1,7 m devant lui
      for (let k = 0; k < 8 && hypot(u.cx - a.x, u.cz - a.z) < 1.7; k++) suivre(u, 0.4);
      const x = a.x, z = a.z; aller(a, u.cx, u.cz, u.v, dt); a.etat = u.genre === 'course' ? 'court' : 'marche'; const fait = hypot(a.x - x, a.z - z);
      u.coince = fait < u.v * dt * 0.22 ? u.coince + dt : max(0, u.coince - dt); if (u.coince > 1.1 || hypot(u.cx - a.x, u.cz - a.z) > 14) demiTour(u); else if (u.demi && r() < dt * 0.05) u.demi--;
      if (u.n > 1) { const b = gens[u.i0 + 1], R = [-cos(a.cap) * u.cote, sin(a.cap) * u.cote], tx = a.x - R[0] * 0.78 + sin(a.cap) * 0.9, tz = a.z - R[1] * 0.78 + cos(a.cap) * 0.9, av = (b.x - a.x) * sin(a.cap) + (b.z - a.z) * cos(a.cap); b.etat = 'marche'; aller(b, tx, tz, borne(u.v - av * 1.4, 0.2, u.v + 1), dt); }
    }
    // ils ne se traversent pas
    for (let i = 0; i < gens.length; i++) { const p = gens[i]; if (!p.on) continue; for (let k = i + 1; k < gens.length; k++) { const q = gens[k]; if (!q.on || q.u === p.u) continue; const dx = q.x - p.x, dz = q.z - p.z; if (abs(dx) > 0.7 || abs(dz) > 0.7) continue; const d = hypot(dx, dz); if (d >= 0.62 || d < 1e-5) continue; const e = ((0.62 - d) / d) * 0.5; bouger(p, -dx * e, -dz * e); bouger(q, dx * e, dz * e); } }
  }

  /**
   * Deux qui se font des passes : leur jeu est celui des matchs (echange.js). Ici, la rue : ce qui les gêne, ce qu'ils regardent, le
   * mur qui les retient ; et la balle, qui ne traverse ni un mur ni le joueur.
   */
  const vus = [null, null], pas = [null, null], b = { x: 0, y: 0, z: 0 };
  function passer(u, dt, J, occupe) {
    const E = u.e, a = gens[u.i0], c = gens[u.i0 + 1], bas = J.y < 1.3; if (hypot(a.x - J.x, a.z - J.z) > JOUENT) return;
    // (il est entre eux, ou tout près de l'un des deux : ils gardent la balle)
    const lx = c.x - a.x, lz = c.z - a.z, l = hypot(lx, lz) || 1, t = borne(((J.x - a.x) * lx + (J.z - a.z) * lz) / (l * l), 0, 1), gene2 = occupe > 0 || (bas && hypot(J.x - a.x - lx * t, J.z - a.z - lz * t) < 1.3);
    for (let k = 0; k < 2; k++) { const p = gens[u.i0 + k]; E.pousser(k, p.x, p.z); vus[k] = p.reste > 0 && p.delai <= 0 ? J : null; pas[k] = p.ecart > 0 ? { x: p.ex, z: p.ez } : null; }
    E.avancer(dt, gene2, vus, pas);
    for (let k = 0; k < 2; k++) { const p = gens[u.i0 + k], j = E.eux[k], q = E.rep.versVille(j.p.x, j.p.z); bouger(p, q.x - p.x, q.z - p.z); p.v = hypot(j.v.x, j.v.z); p.cap = tour(j.cap + E.rep.a); }
    E.balle(b);
    if (E.libre) {
      const dx = b.x - J.x, dz = b.z - J.z, d = hypot(dx, dz) || 1e-3; g.x = b.x - ox; g.z = b.z - oz;
      if (bas && d < 0.34 && b.y < J.y + 1.75) E.buter(J.x + (dx / d) * 0.34, J.z + (dz / d) * 0.34, dx / d, dz / d, J.vx, J.vz);
      else if (solide.glisser(g, 0.11, b.y)) { const nx = g.x + ox - b.x, nz = g.z + oz - b.z, n = hypot(nx, nz) || 1; E.buter(g.x + ox, g.z + oz, nx / n, nz / n); }
      E.balle(b);
    }
    u.balle.x = b.x; u.balle.y = b.y; u.balle.z = b.z;
  }

  return Object.assign(F, { avancer, semer, voir, regarder });
}
