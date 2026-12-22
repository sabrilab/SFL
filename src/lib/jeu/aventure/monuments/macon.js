// Le maçon des monuments (22/12/2026, Bola : « Vraiment, tu regardes la gueule du bâtiment, les façades »).
//
// Les maisons ordinaires sont dessinées sur des murs plats (facades.js). Un lieu connu, lui, est bâti : de vraies baies dans
// le mur, des colonnes, des corniches, des frontons, des lucarnes. Ce fichier donne les gestes du métier ; chaque monument
// (roubaix/…) les enchaîne d'après sa façade relevée en photo et sa hauteur mesurée au laser.
//
// Le repère d'un geste est celui de la façade qu'on regarde : x vers la droite, y vers le haut, z vers soi. façade(A, B)
// le pose dans la ville (A le bout gauche vu de la rue, B le droit) ; dans() l'emboîte ; miroir() bâtit les deux côtés.
//
// Quatre lots de triangles, du plus gros au plus fin : 0 la masse, toujours dessinée ; 1 le détail, à moins de 200 m ;
// 2 le fin, à moins de 80 m ; 3 le voile (grilles, balustres, inscriptions), transparent.
import * as THREE from 'three';

/** Les matières (matiere.js les dessine). */
export const T = { PIERRE: 0, BRIQUE: 1, ENDUIT: 2, ARDOISE: 3, TUILE: 4, ZINC: 5, VERRE: 6, VITRAIL: 7, FER: 8, PORTE: 9, CADRAN: 10, RELIEF: 11, MOTIF: 12, VERRIERE: 13, OR: 14, GRAVIER: 15, GRILLE: 20, BALUSTRES: 21, TEXTE: 22, OMBRE: 23, DRAPEAU: 24 };
/** Les inscriptions gravées ou peintes des monuments : une ligne chacune dans la même image. */
export const TEXTES = ['GARE DE ROUBAIX', 'HÔTEL DE VILLE', 'LA CONDITION PUBLIQUE', 'LA PISCINE', 'COLISÉE', 'VÉLODROME', 'ARCHIVES NATIONALES DU MONDE DU TRAVAIL', 'LA MANUFACTURE', 'ENSAIT', 'LYCÉE BAUDELAIRE', 'CONDITION PUBLIQUE', 'DES MATIÈRES TEXTILES', 'CHAMBRE DE COMMERCE DE ROUBAIX', 'CENTRE DE CONTRÔLE', 'D’ÉTUDE ET DE RECHERCHE', 'POUR L’INDUSTRIE TEXTILE', 'LA CONDITION', 'PUBLIQUE', 'THÉÂTRE', 'POSTES ET TÉLÉGRAPHES', 'BAINS MUNICIPAUX', 'PARIS-ROUBAIX', 'ÉCOLE NATIONALE DES ARTS INDUSTRIELS'];
const VOILE = new Set([T.GRILLE, T.BALUSTRES, T.TEXTE, T.OMBRE, T.DRAPEAU]);

const TEINTES = new Map();
/** Une couleur (« #rrvvbb » ou [r, v, b] linéaire) en racine de lumière : huit bits suffisent alors aux tons sombres. */
function teinte(c) { if (Array.isArray(c)) return c.map((v) => Math.sqrt(Math.max(0, v))); let t = TEINTES.get(c); if (!t) { const k = new THREE.Color(c); TEINTES.set(c, (t = [Math.sqrt(k.r), Math.sqrt(k.g), Math.sqrt(k.b)])); } return t; }
const norme = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

export class Macon {
  /** (x, z) : le milieu du monument dans la ville ; ses coordonnées se comptent de là. */
  constructor(x = 0, z = 0) {
    this.x = x; this.z = z; this.lots = [0, 1, 2, 3].map(() => ({ P: [], N: [], U: [], C: [], M: [], I: [], n: 0 }));
    this.niv = 0; this.feu = 0; this.a = 0.5; this.graine = 7; this.t = { o: [0, 0, 0], X: [1, 0], Z: [0, 1], e: 1 };
  }
  hasard() { this.graine = (Math.imul(this.graine, 1664525) + 1013904223) >>> 0; return this.graine / 4294967296; }

  // ── les repères ──
  pt(x, y, z = 0) { const t = this.t; return [t.o[0] + x * t.X[0] + z * t.Z[0], t.o[1] + y * t.e, t.o[2] + x * t.X[1] + z * t.Z[1]]; }
  /** Emboîte un repère : déplacé en (x, y, z), tourné de angle (radians, vers la gauche vu du ciel), grandi de e, ou en miroir. */
  dans(x, y, z, angle, f, { e = 1, miroir = false } = {}) {
    const t = this.t, c = Math.cos(angle), s = Math.sin(angle), v = (a, b) => [a * t.X[0] + b * t.Z[0], a * t.X[1] + b * t.Z[1]], m = miroir ? -1 : 1;
    this.t = { o: this.pt(x, y, z), X: v(c * e * m, -s * e * m), Z: v(s * e, c * e), e: t.e * e }; f(this); this.t = t; return this;
  }
  /** La façade de A à B ([x, z] dans la ville ; A à gauche vu de la rue). y : son pied. f reçoit sa longueur. */
  facade(A, B, f, y = 0) {
    const t = this.t, l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l;
    this.t = { o: [A[0] - this.x, y, A[1] - this.z], X: [ux, uz], Z: [-uz, ux], e: 1 }; f(l); this.t = t; return this;
  }
  /** Deux fois le même ouvrage, de part et d'autre de x. f(c) : c vaut 1 à droite, -1 à gauche ; x s'y compte depuis l'axe. */
  miroir(x, f) { this.dans(x, 0, 0, 0, () => f(1)); this.dans(x, 0, 0, 0, () => f(-1), { miroir: true }); return this; }
  /** Ce que f bâtit part dans le lot n (jamais plus gros que celui où l'on est). */
  niveau(n, f) { const a = this.niv; this.niv = Math.max(a, n); f(this); this.niv = a; return this; }

  // ── la pose ──
  lot(m) { return this.lots[VOILE.has(m) ? 3 : this.niv]; }
  sommet(L, p, n, u, c, k, m, o) {
    L.P.push(p[0], p[1], p[2]); L.N.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); L.U.push(u[0] * 100, u[1] * 100, u[2] * 100, u[3] * 100);
    L.C.push(c[0] * 255, c[1] * 255, c[2] * 255, Math.min(255, k * 170)); L.M.push(m, o.pa ?? 0, (o.a ?? this.a) * 255, (o.feu ?? this.feu) * 255); return L.n++;
  }
  /** Une face plane. pts : [x, y, z]…, dans le sens inverse des aiguilles d'une montre vue de dehors ; o : { c, k, pa, a, feu, q: [x, y, l, h] le centre et la taille d'une vitre, trous }. */
  face(pts, m, o = {}) {
    const W = pts.map((p) => this.pt(p[0], p[1], p[2] ?? 0)), H = (o.trous ?? []).map((h) => h.map((p) => this.pt(p[0], p[1], p[2] ?? 0))), t = this.t, envers = t.X[0] * t.Z[1] - t.X[1] * t.Z[0] < 0; if (envers) { W.reverse(); H.forEach((h) => h.reverse()); }
    let nx = 0, ny = 0, nz = 0; for (let i = 0; i < W.length; i++) { const a = W[i], b = W[(i + 1) % W.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const N = norme([nx, ny, nz]); if (!(nx || ny || nz)) return; const plat = Math.abs(N[1]) > 0.96, T0 = plat ? [1, 0, 0] : norme([N[2], 0, -N[0]]), B0 = plat ? [0, 0, 1] : [N[1] * T0[2], N[2] * T0[0] - N[0] * T0[2], -N[1] * T0[0]], sc = (p, v) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2];
    const mur = Math.abs(N[1]) < 0.3, L = this.lot(m), c = teinte(o.c ?? '#ffffff'), k = (o.k ?? 1) * (N[1] < -0.5 ? 0.6 : 1), q = o.q && this.pt(o.q[0], o.q[1], o.q[4] ?? 0), tous = [...W, ...H.flat()], n0 = L.n;
    for (const p of tous) { const u = q ? [sc([p[0] - q[0], p[1] - q[1], p[2] - q[2]], T0), sc([p[0] - q[0], p[1] - q[1], p[2] - q[2]], B0), (o.q[2] / 2) * t.e, (o.q[3] / 2) * t.e] : [sc(p, T0), mur ? p[1] : sc(p, B0), o.uv?.[0] ?? 0, o.uv?.[1] ?? 0]; this.sommet(L, p, N, u, c, k, m, o); }
    if (!H.length && W.length <= 4) { for (let i = 2; i < W.length; i++) L.I.push(n0, n0 + i - 1, n0 + i); return; }
    const plan = (l) => l.map((p) => new THREE.Vector2(sc(p, T0), sc(p, B0))), C = plan(W); // (la normale fait le contour direct dans ce plan)
    for (const f of THREE.ShapeUtils.triangulateShape(C, H.map(plan))) { const [a, b, d] = f.map((i) => tous[i]), dir = sc(norme([(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])]), N); if (dir > 0) L.I.push(n0 + f[0], n0 + f[1], n0 + f[2]); else L.I.push(n0 + f[0], n0 + f[2], n0 + f[1]); }
  }
  rect(x0, x1, y0, y1, z, m, o) { this.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], m, o); }
  /** Une boîte. o.sans : les faces qu'on ne voit pas (f devant, b derrière, g gauche, d droite, h dessus, s dessous) ; sans dos par défaut. */
  boite(x0, x1, y0, y1, z0, z1, m, o = {}) {
    const s = o.sans ?? 'b', c = z1 - z0 < 3 ? { ...o, k: (o.k ?? 1) * 0.82 } : o; // (les côtés d'une saillie voient moins de ciel que son devant)
    if (!s.includes('f')) this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], m, o);
    if (!s.includes('b')) this.face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], m, o);
    if (!s.includes('g')) this.face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], m, c);
    if (!s.includes('d')) this.face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], m, c);
    if (!s.includes('h')) this.face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], o.dessus ?? m, o);
    if (!s.includes('s')) this.face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], m, o);
  }
  /** Des anneaux de points reliés deux à deux : anneaux[i][j] → anneaux[i + 1][j]. ferme : le dernier rejoint le premier. */
  tendre(anneaux, m, o = {}) { const n = anneaux.length; for (let i = 0; i < n - (o.ferme ? 0 : 1); i++) { const a = anneaux[i], b = anneaux[(i + 1) % n]; for (let j = 0; j + 1 < a.length; j++) this.face([a[j], b[j], b[j + 1], a[j + 1]], m, o.cs ? { ...o, c: o.cs[j % o.cs.length] ?? o.c } : o); } }
  /** L'ombre douce d'une saillie sur le mur : quatre points (z devant le mur), leur force (0 à 1), du haut vers le bas ou du milieu vers le bord. */
  ombre(pts, forces, max = 0.5) { this.niveau(1, () => { const L = this.lots[3], W = pts.map((p) => this.pt(p[0], p[1], p[2])), t = this.t; if (t.X[0] * t.Z[1] - t.X[1] * t.Z[0] < 0) { W.reverse(); forces = [...forces].reverse(); } const N = norme([t.Z[0], 0, t.Z[1]]), n0 = L.n, c = [0, 0, 0]; W.forEach((p, i) => this.sommet(L, p, N, [0, p[1], forces[i], max], c, 1, T.OMBRE, { a: 0, feu: 0 })); L.I.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3); }); }
  /** Une moulure qui court à plat. chemin : [x, z]… de gauche à droite vu de dehors ; profil : [saillie, y]… de bas en haut ; ferme : elle fait le tour. o.ombre : la hauteur de l'ombre qu'elle pose dessous (0 : aucune). */
  moulure(chemin, profil, m, o = {}) {
    const n = chemin.length, A = chemin.map((p, i) => {
      const a = o.ferme ? chemin[(i + n - 1) % n] : chemin[i - 1], b = o.ferme ? chemin[(i + 1) % n] : chemin[i + 1], d = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; }, n1 = a && d(a, p), n2 = b && d(p, b);
      const s = n1 && n2 ? [n1[0] + n2[0], n1[1] + n2[1]] : n1 ?? n2, k = n1 && n2 ? 1 / Math.max(0.25, 1 + n1[0] * n2[0] + n1[1] * n2[1]) : 1; return profil.map(([e, y]) => [p[0] + s[0] * k * e, y, p[1] + s[1] * k * e]);
    });
    const h = o.ombre ?? Math.max(0, ...profil.map((p) => p[0])) * 1.5, y0 = profil[0][1]; if (h > 0.22) for (let i = 0; i < n - (o.ferme ? 0 : 1); i++) { const a = chemin[i], b = chemin[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = -(b[1] - a[1]) / l * 0.02, f = (b[0] - a[0]) / l * 0.02; if (l > 0.3) this.ombre([[a[0] + e, y0 - h, a[1] + f], [b[0] + e, y0 - h, b[1] + f], [b[0] + e, y0, b[1] + f], [a[0] + e, y0, a[1] + f]], [0, 0, 1, 1], o.noir ?? 0.5); }
    this.tendre(A, m, o); if (!o.ferme && o.bouts !== false) { this.face([...A[0]].reverse(), m, o); this.face(A[n - 1], m, o); }
  }
  /** Une moulure dans le plan de la façade. chemin : [x, y]…, le dehors à droite ; profil : [vers le dehors, z]… en passant devant. */
  cadre(chemin, profil, m, o = {}) {
    const n = chemin.length, A = chemin.map((p, i) => {
      const a = o.ferme ? chemin[(i + n - 1) % n] : chemin[i - 1], b = o.ferme ? chemin[(i + 1) % n] : chemin[i + 1], d = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l]; }, n1 = a && d(a, p), n2 = b && d(p, b);
      const s = n1 && n2 ? [n1[0] + n2[0], n1[1] + n2[1]] : n1 ?? n2, k = n1 && n2 ? 1 / Math.max(0.25, 1 + n1[0] * n2[0] + n1[1] * n2[1]) : 1; return profil.map(([e, z]) => [p[0] + s[0] * k * e, p[1] + s[1] * k * e, z]);
    });
    for (let i = 0; i < n - (o.ferme ? 0 : 1); i++) { const a = A[i], b = A[(i + 1) % n]; for (let j = 0; j + 1 < profil.length; j++) this.face([a[j], a[j + 1], b[j + 1], b[j]], m, o); }
    if (!o.ferme && o.bouts) { this.face(A[0], m, o); this.face([...A[n - 1]].reverse(), m, o); }
  }
  /** Un tour de potier : profil [rayon, y]… de bas en haut autour de (x, z). o : { n côtés, a0, a1 (angles, 0 à droite, π/2 vers soi), plat : des pans, pas un rond }. */
  tour(x, z, profil, m, o = {}) {
    const n = o.n ?? 12, a0 = o.a0 ?? 0, a1 = o.a1 ?? a0 + Math.PI * 2, L = this.lot(m), c = teinte(o.c ?? '#ffffff'), t = this.t, envers = t.X[0] * t.Z[1] - t.X[1] * t.Z[0] < 0, dir = (a, h) => { const s = Math.sqrt(Math.max(0, 1 - h * h)), u = Math.cos(a) * s, w = Math.sin(a) * s; return norme([(u * t.X[0] + w * t.Z[0]) / t.e, h, (u * t.X[1] + w * t.Z[1]) / t.e]); };
    if (o.plat) { for (let j = 0; j + 1 < profil.length; j++) { const [r0, y0] = profil[j], [r1, y1] = profil[j + 1]; for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, p = (r, y, q) => [x + Math.cos(q) * r, y, z + Math.sin(q) * r], F = [p(r0, y0, b), p(r0, y0, a), p(r1, y1, a), p(r1, y1, b)]; this.face(r1 < 1e-3 ? F.slice(0, 3) : r0 < 1e-3 ? F.slice(1) : F, m, o); } } return; }
    let v = 0; for (let j = 0; j + 1 < profil.length; j++) {
      const [r0, y0] = profil[j], [r1, y1] = profil[j + 1], l = Math.hypot(r1 - r0, y1 - y0); if (l < 1e-4) continue; const h = (r0 - r1) / l, s = y1 < y0 ? -1 : 1, n0 = L.n, k = (o.k ?? 1) * (h < -0.5 ? 0.62 : 1);
      for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, N = dir(s < 0 ? a + Math.PI : a, h), R = Math.max(r0, r1) * t.e; const kf = o.face ? k * (o.face + (1 - o.face) * Math.max(0, Math.sin(a)) ** 0.8) : k; for (const [r, y, w] of [[r0, y0, v], [r1, y1, v + l]]) this.sommet(L, this.pt(x + Math.cos(a) * r, y, z + Math.sin(a) * r), N, [-a * R, o.v === 'long' ? w : t.o[1] + y * t.e, o.uv?.[0] ?? 0, o.uv?.[1] ?? 0], c, kf, m, o); }
      for (let i = 0; i < n; i++) { const p = n0 + i * 2; const F = [[p, p + 1, p + 3], [p, p + 3, p + 2]]; for (const f of F) L.I.push(...(envers ? [f[0], f[2], f[1]] : f)); } v += l;
    }
  }

  // ── les baies ──
  /** Le contour d'une baie : x son milieu, y son pied, l, h (jusqu'à la clef) ; haut : plat, arc (plein cintre), segment, ogive, rond. De bas en haut par la droite. e : agrandi d'autant ; pied : false, sans agrandir le bas. */
  contour({ x, y, l, h, haut = 'plat', f }, e = 0, pied = true, n = 10) {
    if (haut === 'rond') return Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2; return [x + Math.cos(a) * (l / 2 + e), y + h / 2 + Math.sin(a) * (h / 2 + e)]; });
    const w = l / 2 + e, b = pied ? y - e : y, P = [[x - w, b], [x + w, b]]; if (haut === 'plat') return [...P, [x + w, y + h + e], [x - w, y + h + e]];
    const F = f ?? (haut === 'arc' ? l / 2 : haut === 'ogive' ? l * 0.82 : l * 0.16), s = y + h - F;
    if (haut === 'ogive') { const R = (l * l / 4 + F * F) / l, c = R - l / 2, r = R + e, m = Math.max(3, n >> 1), aw = Math.acos(Math.min(1, c / r)); for (let i = 0; i <= m; i++) { const a = (aw * i) / m; P.push([x - c + Math.cos(a) * r, s + Math.sin(a) * r]); } for (let i = m - 1; i >= 0; i--) { const a = (aw * i) / m; P.push([x + c - Math.cos(a) * r, s + Math.sin(a) * r]); } return P; }
    const R = (l * l / 4 + F * F) / (2 * F), cy = y + h - R, r = R + e, A = Math.asin(Math.min(1, w / r)), A2 = haut === 'arc' && F >= l / 2 - 1e-6 ? Math.PI / 2 : A; for (let i = 0; i <= n; i++) { const a = A2 - (2 * A2 * i) / n; P.push([x + Math.sin(a) * r, cy + Math.cos(a) * r]); } return P;
  }
  /** Le même, ouvert : il monte par la droite, passe la clef, redescend par la gauche (le dehors à droite : pour cadre()). */
  jambage(b, e = 0, bas = 0) { const c = this.contour(b, e, false); return [[c[1][0], c[1][1] + bas], ...c.slice(2), [c[0][0], c[0][1] + bas]]; }
  /** Un mur percé. baies : [{ x, y, l, h, haut, f, prof : la profondeur du tableau, ct : sa couleur, fond : (maçon, baie, z) => … }]. o.bord : un autre contour que le rectangle. */
  mur(x0, x1, y0, y1, z, m, o = {}) {
    const baies = o.baies ?? [], C = baies.map((b) => this.contour(b)); this.face((o.bord ?? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]).map((p) => [p[0], p[1], z]), m, { ...o, trous: C.map((c) => c.map((p) => [p[0], p[1], z]).reverse()) });
    baies.forEach((b, i) => {
      const c = C[i], p = b.prof ?? 0.3, q = { ...o, c: b.ct ?? o.c, k: (o.k ?? 1) * 0.8, trous: null }, n = c.length; for (let k = 0; k < n; k++) { const a = c[k], d = c[(k + 1) % n]; this.face([[a[0], a[1], z], [d[0], d[1], z], [d[0], d[1], z - p], [a[0], a[1], z - p]], b.mt ?? m, q); }
      (b.fond ?? this.fenetre).call(this, this, b, z - p);
    });
  }
  /** La vitre et ses bois. b.bois : couleur ; v : les montants (nombre, ou positions en fraction) ; t : les traverses (fractions de h) ; e : l'épaisseur ; verre : matière ; pa ; carreaux : [l, h], une verrière d'atelier, ses petits bois dessinés par la matière. */
  fenetre(_, b, z) {
    const c = this.contour(b), v = b.verre ?? T.VERRE, a = this.hasard(); if (b.carreaux) { const n = b.l / Math.max(1, Math.round(b.l / b.carreaux[0])); this.face(c.map((p) => [p[0], p[1], z]), T.VERRIERE, { q: [b.x - b.l / 2, b.y, n, b.carreaux[1], z], a, pa: 2, c: b.bois ?? '#d9d5cb' }); b = { ...b, v: [], t: [] }; } else this.face(c.map((p) => [p[0], p[1], z]), v, { q: [b.x, b.y + b.h / 2, b.l, b.h, z], a, pa: b.pa ?? 0, c: b.cv ?? '#ffffff' });
    if (b.bois === null) return; const e = b.e ?? 0.07, C = b.bois ?? '#d9d5cb', o = { c: C }, zf = z + (b.pf ?? 0.07);
    this.niveau(1, () => {
      const d = this.contour(b, -e), n = c.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.face([[c[i][0], c[i][1], zf], [c[j][0], c[j][1], zf], [d[j][0], d[j][1], zf], [d[i][0], d[i][1], zf]], T.FER, o); this.face([[d[i][0], d[i][1], zf], [d[j][0], d[j][1], zf], [d[j][0], d[j][1], z], [d[i][0], d[i][1], z]], T.FER, { c: C, k: 0.7 }); }
      const dedans = (x) => { let bas = Infinity, haut = -Infinity; for (let i = 0; i < n; i++) { const p = c[i], q = c[(i + 1) % n]; if ((p[0] - x) * (q[0] - x) > 0 || p[0] === q[0]) continue; const y = p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]); bas = Math.min(bas, y); haut = Math.max(haut, y); } return [bas, haut]; };
      const V = typeof b.v === 'number' ? Array.from({ length: b.v }, (_, i) => (i + 1) / (b.v + 1)) : b.v ?? [0.5], H = typeof b.t === 'number' ? Array.from({ length: b.t }, (_, i) => (i + 1) / (b.t + 1)) : b.t ?? [0.68];
      for (const f of V) { const x = b.x - b.l / 2 + f * b.l, [y0, y1] = dedans(x); if (y1 > y0) this.boite(x - e * 0.42, x + e * 0.42, y0, y1, z, zf, T.FER, { ...o, sans: 'bhs' }); }
      for (const f of H) { const y = b.y + f * b.h, w = b.haut === 'plat' || !b.haut || y < b.y + b.h - (b.f ?? b.l / 2) ? b.l / 2 : Math.sqrt(Math.max(0, (b.l / 2) ** 2 - (y - (b.y + b.h - b.l / 2)) ** 2)); this.boite(b.x - w, b.x + w, y - e * 0.42, y + e * 0.42, z, zf, T.FER, { ...o, sans: 'bgd' }); }
    });
  }
  /** Une porte pleine (pa 0) ou de fer et de verre (pa 1). */
  porte(_, b, z) { this.face(this.contour(b).map((p) => [p[0], p[1], z]), T.PORTE, { q: [b.x, b.y + b.h / 2, b.l, b.h, z], c: b.cp ?? '#1d1a17', pa: b.pp ?? 0, a: this.hasard() }); }
  /** Un trou noir (un passage, un abat-son). */
  noir(_, b, z) { this.face(this.contour(b).map((p) => [p[0], p[1], z]), T.ENDUIT, { c: b.cn ?? '#0b0a0a' }); }

  // ── les ordres ──
  /** Une corniche de hauteur h et de saillie s, posée en y : un profil à la française (talon, larmier, doucine). */
  static corniche(y, h, s) { return [[0, y], [s * 0.12, y], [s * 0.16, y + h * 0.18], [s * 0.34, y + h * 0.34], [s * 0.38, y + h * 0.42], [s * 0.86, y + h * 0.46], [s * 0.86, y + h * 0.68], [s, y + h * 0.86], [s, y + h], [0, y + h * 1.02]]; }
  /** Une chaîne de pierre : des blocs tour à tour courts et longs. s : 1 elle pousse vers la droite de x, -1 vers la gauche, 0 des deux côtés. o : { l: [court, long], h, e la saillie }. */
  harpe(x, y0, y1, z, s, m, o = {}) {
    const [a, b] = o.l ?? [0.42, 0.74], n = Math.max(1, Math.round((y1 - y0) / (o.h ?? 0.42))), h = (y1 - y0) / n, e = o.e ?? 0.07, d = (l) => (s === 0 ? [x - l / 2, x + l / 2] : s > 0 ? [x, x + l] : [x - l, x]), f = { ...o, sans: 'bhs' };
    this.boite(...d(a), y0, y1, z, z + e, m, { ...f, pa: 1 }); this.niveau(1, () => { for (let i = 0; i < n; i += 2) this.boite(...d(b), y0 + i * h, y0 + (i + 1) * h, z, z + e * 1.15, m, { ...o, sans: 'b' }); });
  }
  /** Un simple bandeau. */
  static bandeau(y, h, s) { return [[0, y], [s, y + h * 0.12], [s, y + h * 0.86], [0, y + h]]; }
  /** Une colonne : base, fût galbé, chapiteau. o : { n, demi : à moitié prise dans le mur, bagues : [[y0, y1]…] des tambours en saillie, chapiteau : 'corinthien' | 'dorique', carre }. */
  colonne(x, z, y0, y1, r, m, o = {}) {
    const hb = r * 0.9, hc = o.chapiteau === 'dorique' ? r * 0.9 : r * 2.1, a = o.demi ? { a0: 0, a1: Math.PI } : {}, n = o.demi ? Math.ceil((o.n ?? 12) / 2) + 1 : o.n ?? 12, q = { ...o, ...a, n };
    const f = [[r * 1.34, y0 + hb * 0.34], [r * 1.36, y0 + hb * 0.52], [r * 1.16, y0 + hb * 0.66], [r * 1.2, y0 + hb * 0.86], [r, y0 + hb]], c0 = y0 + hb, c1 = y1 - hc, R = (y) => r * (1 - 0.15 * Math.max(0, (y - c0) / (c1 - c0) - 0.3) ** 1.2);
    let y = c0; for (const [b0, b1] of o.bagues ?? []) { f.push([R(b0), b0], [r * 1.13, b0 + 0.02], [r * 1.13, b1 - 0.02], [R(b1), b1]); y = b1; } for (const k of [0.35, 0.7, 1]) { const v = c0 + (c1 - c0) * k; if (v > y + 0.05) f.push([R(v), v]); } const rh = R(c1); f.push([rh * 1.12, c1 + 0.03], [rh * 1.12, c1 + r * 0.14], [rh, c1 + r * 0.18]);
    if (o.chapiteau === 'dorique') f.push([rh, y1 - r * 0.6], [r * 1.24, y1 - r * 0.34]); else f.push([rh * 1.04, c1 + r * 0.3], [rh * 1.3, c1 + r * 0.8], [rh * 1.06, c1 + r * 0.86], [rh * 1.34, c1 + r * 1.42], [rh * 1.12, c1 + r * 1.5], [rh * 1.42, y1 - r * 0.32]);
    if (o.mur !== false) { const w = (o.mur ?? 0) + 0.02, g = r * 2.3; for (const c of [-1, 1]) { const P = [[x, y0, w], [x + g, y0, w], [x + g, y1, w], [x, y1, w]]; this.ombre(c > 0 ? P : P.map((p) => [2 * x - p[0], p[1], p[2]]).reverse(), c > 0 ? [1, 0, 0, 1] : [1, 0, 0, 1], 0.55); } } // (le mur derrière elle ; o.mur : son z, false s'il n'y en a pas)
    this.tour(x, z, f, m, { ...q, face: 0.68 }); const p = r * 1.42, s = o.demi ? 0 : -p; this.boite(x - p, x + p, y0, y0 + hb * 0.34, z + s, z + p, m, { ...o, sans: o.demi ? 'bs' : 's' }); this.boite(x - p, x + p, y1 - r * 0.32, y1, z + s, z + p, m, { ...o, sans: o.demi ? 'b' : '' });
  }
  /** Des modillons (ou des denticules) sous une corniche : larges de l, tous les pas. */
  modillons(x0, x1, y, h, z, s, l, pas, m, o = {}) { const n = Math.max(1, Math.round((x1 - x0) / pas)); this.niveau(2, () => { for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) * (x1 - x0)) / n; this.boite(x - l / 2, x + l / 2, y, y + h, z, z + s, m, { ...o, sans: 'bh' }); } }); }
  /** Un arc : un anneau de claveaux dans le plan de la façade, de l'angle a0 à a1 (0 à droite, π à gauche). o.alterne : [couleur, couleur]. */
  arc(x, y, r0, r1, z0, z1, m, o = {}) {
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI, n = o.n ?? 14, p = (r, a, z) => [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
    for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, q = o.alterne ? { ...o, c: o.alterne[i % o.alterne.length] } : o; this.face([p(r0, a, z1), p(r1, a, z1), p(r1, b, z1), p(r0, b, z1)], m, q); this.face([p(r1, a, z1), p(r1, a, z0), p(r1, b, z0), p(r1, b, z1)], m, q); if (o.dedans !== false) this.face([p(r0, a, z0), p(r0, a, z1), p(r0, b, z1), p(r0, b, z0)], m, { ...q, k: (o.k ?? 1) * 0.75 }); }
  }
  /** Un fronton triangulaire de f de haut, sa table en retrait. o : { e l'épaisseur des rampants, s leur saillie, ct la table, mt sa matière }. */
  fronton(x0, x1, y, f, z0, z1, m, o = {}) {
    const e = o.e ?? 0.3, s = o.s ?? 0.25, xm = (x0 + x1) / 2; this.face([[x0, y, z1], [x1, y, z1], [xm, y + f, z1]], o.mt ?? m, { ...o, c: o.ct ?? o.c });
    this.cadre([[x1 + e * 0.4, y - e * 0.1], [xm, y + f], [x0 - e * 0.4, y - e * 0.1]], [[-e * 0.5, z1], [-e * 0.42, z1 + s * 0.5], [e * 0.2, z1 + s * 0.6], [e * 0.3, z1 + s], [e, z1 + s], [e, z0]], m, { ...o, bouts: true }); if (!o.base) this.boite(x0 - e * 0.4, x1 + e * 0.4, y - e * 0.9, y - e * 0.05, z0, z1 + s, m, o);
  }
  /** Une balustrade de x0 à x1 : le socle, la tablette, les balustres entre les dés. */
  balustrade(x0, x1, y, h, z, m, o = {}) {
    const e = o.e ?? 0.3, des = o.des ?? Math.max(1, Math.round((x1 - x0) / 3.4)), ld = o.ld ?? 0.42; this.boite(x0, x1, y, y + h * 0.17, z - e, z, m, { ...o, sans: 's' }); this.boite(x0, x1, y + h * 0.84, y + h, z - e - 0.04, z + 0.05, m, { ...o, sans: '' });
    for (let i = 0; i <= des; i++) { const x = x0 + ((x1 - x0) * i) / des; this.boite(Math.max(x0, x - ld / 2), Math.min(x1, x + ld / 2), y, y + h, z - e - 0.02, z + 0.03, m, { ...o, sans: 's' }); }
    for (const k of [0.3, 0.72]) this.rect(x0, x1, y + h * 0.17, y + h * 0.84, z - e * k, T.BALUSTRES, { ...o, uv: [0, h * 0.67], q: null, k: (o.k ?? 1) * (k > 0.5 ? 0.6 : 1) });
  }
  /** Un garde-corps de fer : devant et sur les côtés. pa : 0 des barreaux, 1 des volutes. */
  garde(x0, x1, y, h, z0, z1, o = {}) {
    const q = { c: '#17181a', ...o, uv: [0, h] }, p = (a, b) => this.face([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]], T.GRILLE, { ...q, uv: [y, h] }); p([x0, z1], [x1, z1]); if (z1 - z0 > 0.2) { p([x0, z0], [x0, z1]); p([x1, z1], [x1, z0]); }
    this.niveau(1, () => this.boite(x0 - 0.02, x1 + 0.02, y + h - 0.05, y + h, z1 - 0.03, z1 + 0.03, T.FER, { c: q.c, sans: '' }));
  }
  /** Un toit à la française sur un rectangle : profil [retrait, y]… de bas en haut ; le dessus en zinc. */
  comble(x0, x1, z0, z1, profil, m, o = {}) {
    const R = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; this.moulure(R, profil.map(([e, y]) => [-e, y]), m, { ...o, ferme: true }); const [e, y] = profil[profil.length - 1]; if (x1 - x0 - 2 * e > 0.05 && z1 - z0 - 2 * e > 0.05) this.face([[x0 + e, y, z1 - e], [x1 - e, y, z1 - e], [x1 - e, y, z0 + e], [x0 + e, y, z0 + e]], o.dessus ?? T.ZINC, { ...o, c: o.cd ?? '#7d8488' });
  }
  /** Un toit à deux pans, le faîte le long de x. o.croupes : [gauche, droite], de combien le faîte rentre. */
  deuxPans(x0, x1, z0, z1, y, f, m, o = {}) {
    const zm = (z0 + z1) / 2, [g, d] = o.croupes ?? [0, 0]; this.face([[x0, y, z1], [x1, y, z1], [x1 - d, y + f, zm], [x0 + g, y + f, zm]], m, o); this.face([[x1, y, z0], [x0, y, z0], [x0 + g, y + f, zm], [x1 - d, y + f, zm]], m, o);
    this.face([[x0, y, z0], [x0, y, z1], [x0 + g, y + f, zm]], g ? m : o.mp ?? m, g ? o : { ...o, c: o.cp ?? o.c }); this.face([[x1, y, z1], [x1, y, z0], [x1 - d, y + f, zm]], d ? m : o.mp ?? m, d ? o : { ...o, c: o.cp ?? o.c });
  }

  /** Un dessus plat au contour quelconque, donné dans le repère de la ville ([x, z]…). */
  dalle(P, y, m, o = {}) { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); this.face((a > 0 ? [...P].reverse() : P).map((p) => [p[0] - this.x, y, p[1] - this.z]), m, o); }
  /** Un mur sur chaque côté d'un contour ouvert ([x, z]…, le dehors à gauche quand on le suit vu du ciel… donc A → B vu de la rue). f(maçon, longueur, rang). */
  tourner(P, f) { for (let i = 0; i + 1 < P.length; i++) this.facade(P[i], P[i + 1], (l) => f(this, l, i)); }

  // ── les ornements ──
  /** Un épi, une boule, un vase : profil en fractions de h. */
  epi(x, y, z, h, m, o = {}) { this.niveau(1, () => this.tour(x, z, [[0.13, 0], [0.16, 0.05], [0.07, 0.12], [0.05, 0.3], [0.13, 0.4], [0.05, 0.5], [0.03, 0.72], [0.06, 0.78], [0, 1]].map(([r, v]) => [r * h * (o.l ?? 1), y + v * h]), m, { n: 7, ...o })); }
  vase(x, y, z, h, m, o = {}) { this.niveau(1, () => { this.boite(x - h * 0.2, x + h * 0.2, y, y + h * 0.16, z - h * 0.2, z + h * 0.2, m, { ...o, sans: 's' }); this.tour(x, z, [[0.1, 0.16], [0.08, 0.26], [0.24, 0.46], [0.27, 0.66], [0.2, 0.74], [0.25, 0.8], [0.13, 0.9], [0, 1]].map(([r, v]) => [r * h, y + v * h]), m, { n: 9, ...o }); }); }
  boule(x, y, z, r, m, o = {}) { this.niveau(1, () => this.tour(x, z, [[0, -1], [0.62, -0.78], [0.95, -0.3], [0.95, 0.3], [0.62, 0.78], [0, 1]].map(([a, b]) => [a * r, y + b * r]), m, { n: 9, ...o })); }
  /** Une figure drapée, assise ou debout : une silhouette, pas un portrait. */
  statue(x, y, z, h, m, o = {}) {
    const as = o.assise, r = h * (as ? 0.2 : 0.15); this.niveau(1, () => {
      this.tour(x, z, (as ? [[1.35, 0], [1.4, 0.18], [1.3, 0.34], [0.95, 0.42], [0.86, 0.56], [0.98, 0.68], [0.5, 0.75], [0.26, 0.78]] : [[1.15, 0], [1.05, 0.12], [0.86, 0.36], [0.94, 0.5], [0.76, 0.6], [1.0, 0.76], [0.52, 0.83], [0.27, 0.85]]).map(([a, b]) => [a * r, y + b * h]), m, { n: 8, ...o });
      this.tour(x, z + r * 0.16, [[0, -1], [0.7, -0.7], [0.98, 0], [0.8, 0.62], [0, 1]].map(([a, b]) => [a * h * 0.062, y + h * (as ? 0.855 : 0.92) + b * h * 0.078]), m, { n: 7, ...o });
      for (const s of [-1, 1]) { const b = o.bras?.[s < 0 ? 0 : 1] ?? 0.05, X = x + s * r * 0.8, y1 = y + h * (as ? 0.68 : 0.76); this.tendre([[X - 0.5 * r * 0.36, y1 - h * 0.03, z], [X + s * r * 0.35, y1 - h * (0.22 - b), z + r * 0.9]].map((p) => [0, 1, 2, 3, 4].map((k) => { const a = (k / 4) * Math.PI * 2; return [p[0] + Math.cos(a) * r * 0.24, p[1] + Math.sin(a) * r * 0.24, p[2]]; })), m, { ...o, ferme: false }); }
      if (as) this.boite(x - r * 1.15, x + r * 1.15, y + h * 0.2, y + h * 0.4, z, z + r * 1.9, m, { ...o, sans: 'b' });
    });
  }
  /** Une inscription, à la hauteur h, centrée en x. */
  texte(mot, x, y, h, z, o = {}) { const i = TEXTES.indexOf(mot), l = h * mot.length * (o.pas ?? 0.86), L = this.lots[3], c = teinte(o.c ?? '#2a2622'), n0 = L.n, t = this.t, N = norme([t.Z[0], 0, t.Z[1]]); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) this.sommet(L, this.pt(x - l / 2 + a * l, y + b * h, z), N, [a, b, 0, 0], c, 1, T.TEXTE, { ...o, pa: i }); L.I.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3); }

  /** Un drapeau qui bat, sa hampe à gauche. motif : 0 la France, 1 l'Europe, 2 blanc et rouge, 3 uni (o.c). */
  drapeau(x, y, z, l, h, motif = 0, o = {}) { const L = this.lots[3], c = teinte(o.c ?? '#ffffff'), t = this.t, N = norme([t.Z[0], 0, t.Z[1]]), n0 = L.n, n = 8, m = 3, g = this.hasard(); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) this.sommet(L, this.pt(x + (l * i) / n, y + (h * j) / m, z), N, [i / n, j / m, l / 10, h / 10], c, 1, T.DRAPEAU, { pa: motif, a: g }); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = n0 + j * (n + 1) + i; L.I.push(p, p + 1, p + n + 2, p, p + n + 2, p + n + 1); } }
  /** Un mât et son drapeau. */
  mat(x, z, h, motif, o = {}) { const l = o.l ?? h * 0.26; this.tour(x, z, [[0.09, 0], [0.05, h], [0.09, h + 0.05], [0, h + 0.2]], T.FER, { n: 6, c: o.cm ?? '#e6e5e0' }); this.drapeau(x + 0.05, h - l * 0.68, z, l, l * 0.66, motif, o); }

  // ── le gothique ──
  /** Un parapet de pierre percé de quatre-feuilles, entre deux tablettes. */
  parapet(x0, x1, y, h, z, m, o = {}) { const e = o.e ?? 0.24; this.boite(x0, x1, y, y + 0.1, z - e, z, m, { ...o, sans: 's' }); this.boite(x0, x1, y + h - 0.12, y + h, z - e - 0.04, z + 0.05, m, { ...o, sans: '' }); for (const k of [0.25, 0.75]) this.rect(x0, x1, y + 0.08, y + h - 0.1, z - e * k, T.GRILLE, { ...o, pa: 4, uv: [y + 0.08, h - 0.18], k: (o.k ?? 1) * (k > 0.5 ? 0.6 : 1) }); }
  /** Une flèche à huit pans sur son fût : (r, y0) → y1 le fût et ses colonnettes, puis la flèche jusqu'à y2, ses crochets, son fleuron. */
  fleche(x, z, y0, y1, y2, r, m, o = {}) {
    const a0 = Math.PI / 8, q = { ...o, n: 8, plat: true, a0 }, f = o.fin ?? 0.12; this.tour(x, z, [[r, y0], [r, y1]], m, q); this.tour(x, z, [[r, y1 - 0.3], [r * 1.22, y1 - 0.16], [r * 1.22, y1], [r * 1.02, y1 + 0.05], [r * f, y2 - r * 0.9]], m, q);
    this.niveau(1, () => { for (let i = 0; i < 8; i++) { const a = a0 + (i * Math.PI) / 4, X = Math.cos(a), Z = Math.sin(a); if (o.colonnettes !== false) this.tour(x + X * r, z + Z * r, [[r * 0.13, y0], [r * 0.13, y1 - 0.2]], m, { ...o, n: 5 }); if (o.gables) { const b = (i * Math.PI) / 4, w = r * 0.42; this.dans(x + Math.cos(b) * r * 0.96, y1 - 0.1, z + Math.sin(b) * r * 0.96, Math.PI / 2 - b, () => { this.face([[-w, 0, 0.12], [w, 0, 0.12], [0, w * 2.6, 0.02]], m, o); this.face([[-w * 0.5, -(y1 - y0) * 0.72, 0.03], [w * 0.5, -(y1 - y0) * 0.72, 0.03], [w * 0.5, -0.35, 0.03], [0, 0.1, 0.03], [-w * 0.5, -0.35, 0.03]], T.ENDUIT, { c: o.trou ?? '#4a463f' }); }); } } });
    this.niveau(2, () => { const n = o.crochets ?? Math.max(4, Math.round((y2 - y1) / 0.75)); for (let k = 0; k < n; k++) { const v = (k + 0.7) / (n + 0.6), R = r * (1.02 + (f - 1.02) * v) + r * 0.05, Y = y1 + (y2 - y1) * v, e = r * 0.15 * (1.15 - v * 0.5); for (let i = 0; i < 8; i += o.fines ? 2 : 1) { const a = a0 + (i * Math.PI) / 4; this.boite(x + Math.cos(a) * R - e, x + Math.cos(a) * R + e, Y, Y + e * 1.8, z + Math.sin(a) * R - e, z + Math.sin(a) * R + e, m, { ...o, sans: 's' }); } } });
    this.niveau(1, () => { const e = r * 0.34; this.tour(x, z, [[r * 0.1, y2 - r], [e, y2 - r * 0.72], [e, y2 - r * 0.5], [r * 0.1, y2 - r * 0.4], [r * 0.24, y2 - r * 0.16], [0, y2]], m, { ...o, n: 6 }); });
  }
  /** Une baie gothique : le mur est percé par mur(), voici son vitrail, son réseau, son archivolte. À donner en fond. */
  verriere(b, z, m, o = {}) { this.face(this.contour(b).map((p) => [p[0], p[1], z]), T.VITRAIL, { q: null, a: this.hasard(), pa: 0 }); this.remplage(b, z, m, o); }
  /** Un pinacle carré : le dé, ses gâbles, la flèche à crochets. */
  pinacle(x, y, z, l, h, m, o = {}) {
    const r = l / 2, y1 = y + h * 0.34; this.boite(x - r, x + r, y, y1, z - r, z + r, m, { ...o, sans: 's' }); this.moulure([[x - r, z + r], [x + r, z + r], [x + r, z - r], [x - r, z - r]], [[0, y1 - l * 0.16], [l * 0.13, y1 - l * 0.08], [l * 0.13, y1], [0, y1 + 0.01]], m, { ...o, ferme: true });
    this.tour(x, z, [[r * 1.18, y1], [r * 0.1, y + h * 0.95]], m, { ...o, plat: true, n: 4, a0: Math.PI / 4 }); this.niveau(2, () => { for (let k = 0; k < 5; k++) { const v = (k + 0.6) / 5.4, R = r * (1.18 - 1.08 * v) * 1.04, Y = y1 + (h * 0.61) * v, e = l * 0.09 * (1.2 - v * 0.6); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; this.boite(x + Math.cos(a) * R - e, x + Math.cos(a) * R + e, Y, Y + e * 2, z + Math.sin(a) * R - e, z + Math.sin(a) * R + e, m, { ...o, sans: 's' }); } } });
    this.niveau(1, () => { const e = l * 0.13; this.boite(x - e, x + e, y + h * 0.93, y + h * 0.965, z - e, z + e, m, { ...o, sans: '' }); this.tour(x, z, [[e * 0.4, y + h * 0.965], [e * 0.9, y + h * 0.985], [0, y + h]], m, { ...o, n: 5 }); });
  }
  /** Un contrefort en façade, ses ressauts : [[y, saillie]…] de bas en haut (la saillie jusqu'à ce y). */
  contrefort(x, l, y0, ressauts, z, m, o = {}) { let y = y0; ressauts.forEach(([h, s], i) => { const n = ressauts[i + 1]?.[1] ?? 0; this.boite(x - l / 2, x + l / 2, y, h, z, z + s, m, { ...o, sans: 'bsh' }); const g = (s - n) * 1.25; this.face([[x - l / 2, h, z + s], [x + l / 2, h, z + s], [x + l / 2, h + g, z + n], [x - l / 2, h + g, z + n]], o.glacis ?? m, o); for (const c of [-1, 1]) { const F = [[x + (c * l) / 2, h, z + s], [x + (c * l) / 2, h, z + n], [x + (c * l) / 2, h + g, z + n]]; this.face(c > 0 ? F : F.reverse(), m, o); } y = h; }); }
  /** Le réseau d'une baie gothique : n lancettes, des ronds dessous l'arc. */
  remplage(b, z, m, o = {}) {
    const n = o.lancettes ?? 2, e = o.e ?? 0.12, z1 = z + (o.p ?? 0.16), F = b.f ?? b.l * 0.82, s = b.y + b.h - F, l = b.l / n, q = { c: o.c }, P = [[-e / 2, z], [-e / 2, z1], [e / 2, z1], [e / 2, z]], hl = s - b.y + (o.monte ?? 0) + l * 0.5;
    this.niveau(1, () => {
      for (let i = 1; i < n; i++) this.boite(b.x - b.l / 2 + i * l - e / 2, b.x - b.l / 2 + i * l + e / 2, b.y, s + (o.monte ?? 0), z, z1, m, { ...q, sans: 'bhs' });
      for (let i = 0; i < n; i++) this.cadre(this.jambage({ x: b.x - b.l / 2 + (i + 0.5) * l, y: s - 0.2, l: l - e, h: hl - (s - b.y) + 0.2, haut: 'ogive', f: l * 0.6 }), P, m, q);
      const r = (o.rond ?? 0.24) * b.l, yr = s + F * (o.yr ?? 0.42); this.cadre(this.contour({ x: b.x, y: yr - r, l: r * 2, h: r * 2, haut: 'rond' }, 0, true, 7), P, m, { ...q, ferme: true });
    });
  }
  /** Des créneaux le long de x : merlons larges de l, tous les pas. */
  creneaux(x0, x1, y, h, z0, z1, l, pas, m, o = {}) { const n = Math.max(1, Math.round((x1 - x0 - l) / pas)); for (let i = 0; i <= n; i++) { const x = x0 + l / 2 + ((x1 - x0 - l) * i) / n; this.boite(x - l / 2, x + l / 2, y, y + h, z0, z1, m, { ...o, sans: 's' }); this.niveau(1, () => this.boite(x - l / 2 - 0.05, x + l / 2 + 0.05, y + h, y + h + 0.12, z0 - 0.05, z1 + 0.05, T.PIERRE, { c: o.cc ?? '#8d8274', sans: 's' })); } }
  /** Une bande d'arceaux (mâchicoulis, bande lombarde) sous une saillie s, de y - r - pied à y. */
  arceaux(x0, x1, y, r, pied, z, s, m, o = {}) {
    const n = Math.max(1, Math.round((x1 - x0) / (r * 2 + (o.e ?? 0.12)))), p = (x1 - x0) / n, R = p / 2 - (o.e ?? 0.12) / 2; this.niveau(o.n ?? 1, () => {
      for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * p, y0 = y - R - (o.sus ?? 0.1), k = 6, B = [[x - p / 2, y0 - pied], [x - R, y0 - pied]]; for (let j = 0; j <= k; j++) { const a = Math.PI - (j / k) * Math.PI; B.push([x + Math.cos(a) * R, y0 + Math.sin(a) * R]); } B.push([x + R, y0 - pied], [x + p / 2, y0 - pied], [x + p / 2, y], [x - p / 2, y]); this.face(B.map((q) => [q[0], q[1], z + s]), m, o); for (let j = 1; j < B.length - 3; j++) { const a = B[j], b = B[j + 1]; this.face([[a[0], a[1], z + s], [a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z + s]], m, { ...o, k: (o.k ?? 1) * 0.72 }); } this.face([[x - p / 2, y0 - pied, z], [x - R, y0 - pied, z], [x - R, y0 - pied, z + s], [x - p / 2, y0 - pied, z + s]], m, o); this.face([[x + R, y0 - pied, z], [x + p / 2, y0 - pied, z], [x + p / 2, y0 - pied, z + s], [x + R, y0 - pied, z + s]], m, o); }
    });
  }
  /** La même, autour d'une tour ronde ou à pans. */
  arceauxRonds(x, z, R, y, n, h, s, m, o = {}) { this.niveau(1, () => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, l = ((R * Math.PI * 2) / n) * 0.34; this.dans(x + Math.cos(a) * R, 0, z + Math.sin(a) * R, Math.PI / 2 - a, () => { this.boite(-l / 2, l / 2, y - h, y, -0.1, s, m, { ...o, sans: 'bh' }); }); } }); }

  // ── la livraison ──
  /** Les lots en géométries de three, dans le repère de la ville (null si vide). */
  geometries() {
    return this.lots.map((L) => {
      if (!L.n) return null; for (let i = 0; i < L.P.length; i += 3) { L.P[i] += this.x; L.P[i + 2] += this.z; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(L.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(L.N, Math.round), 4, true)); g.setAttribute('aU', new THREE.BufferAttribute(Int16Array.from(L.U, (v) => Math.max(-32767, Math.min(32767, Math.round(v)))), 4)); g.setAttribute('aC', new THREE.BufferAttribute(Uint8Array.from(L.C, Math.round), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(Uint8Array.from(L.M, Math.round), 4));
      g.setIndex(new THREE.BufferAttribute(L.n > 65535 ? new Uint32Array(L.I) : new Uint16Array(L.I), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
    });
  }
}
