// Les traces dans le sable (29/12/2026, Bola, après avoir vu la plage sur son téléphone : « Refais une passe », « Réalisme », « Sable »).
//
// Le sable de la plage était une image : des creux de pas peints d'avance, les mêmes partout, et des joueurs qui couraient dessus sans rien y
// laisser. Ici le terrain garde ce qu'on y fait, comme un vrai : par-dessus le sable piétiné de l'échauffement (le relief peint du sol), chaque pas du match.
//
//   - l'empreinte de chaque appui, là où le pied s'est posé et dans son sens (les deux pieds, lus sur les os affichés : rendu/effets.js,
//     creerOmbres, deux) ; plus creuse quand il court ; une traînée s'il ripe ;
//   - le sillon du ballon qui roule, le creux où il retombe ;
//   - la tranchée d'un tacle glissé, d'un plongeon du gardien, d'une chute.
//
// Une toile (2048 × 1280 points sur 34 × 21,25 m : 1,7 cm par point, carré ; 1536 × 960 sur un téléphone, 1024 × 640 en qualité basse), quatre
// octets par point :
//   rouge, vert : la pente du sable (repère du décor : x le long du terrain, z en travers) ; 128 = à plat ;
//   bleu : le creux (ce que le ciel n'éclaire plus, le sable du dessous, plus sombre) ;
//   alpha : le sable remué (celui du dessous, plus soutenu ; il recouvre les rubans et le symbole du rond central).
// Tamponnée ici, sur le processeur, quelques centaines de points par pas ; envoyée par petits rectangles (renderer.copyTextureToTexture : un
// texSubImage2D de la seule zone touchée, quelques kilo-octets). Donc : aucun programme GPU de plus, aucune passe de rendu, rien d'alloué par
// image. Le sable la lit d'une seule lecture (rendu/sols.js, FRAG_SABLE, tTraces).
//
// Ses réductions (trois, tenues ici : la moyenne de quatre points, refaite sur la seule zone touchée et envoyée de même) : de la tribune un
// pixel couvre deux à quatre points de la toile ; sans elles, les empreintes du fond du terrain fourmillaient dès que la caméra suivait le
// ballon. Avec, une empreinte trop loin pour être vue devient ce qu'elle est : un sable un peu plus soutenu, à plat.
//
// Quatre façons de provoquer un à-coup de plusieurs méga-octets en plein match, à ne pas réintroduire : laisser generateMipmaps à true (three
// relance la réduction de toute la toile à chaque rectangle) ; donner une des textures « sources » à un uniforme (three passe alors par une
// copie de GPU à GPU) ; écrire needsUpdate ailleurs que dans vider() ; laisser le premier envoi tomber au coup d'envoi (chauffer()).
//
// Rien ne s'efface pendant un match (cinq minutes : le sable ne se referme pas) ; un nouveau match repart de la toile à plat. Les ralentis
// rejouent sur le sable tel qu'il est : on n'y tamponne rien (dt = 0).
//
// L'appelant parle le repère du jeu (x en travers, z le long) ; la toile est dans celui du décor : décor (x, z) = jeu (z, -x).
import * as THREE from 'three';

/**
 * X, Z (m) : ce que la toile couvre (le terrain et ce qui l'entoure, jusqu'aux ganivelles) ; pente : ce que vaut une pente de 1 en octets ;
 * pose, leve (m) : sous la première hauteur un pied porte (posé, il est à 3 cm ; un pied qui rase le sable passe à 6 ou 8), au-dessus de la
 * seconde il est reparti ; ripe (m) : ce qu'un pied posé doit glisser pour laisser une traînée ; glisse : le bassin d'un corps au sol (m),
 * et couche, le temps qu'il doit y rester pour y laisser son creux (s) ; pied : du talon (r0) à l'avant-pied (r1), en mètres depuis la
 * cheville ; creux (m) : d'un pas à l'arrêt, puis ce que la course y ajoute.
 */
export const TRACES = { X: 34, Z: 21.25, pente: 100, pose: 0.05, leve: 0.115, ripe: 0.085, glisse: 0.32, couche: 0.08, pied: { arriere: -0.015, avant: 0.125, r0: 0.04, r1: 0.05 }, creux: [0.017, 0.016] };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function creerTracesSable({ px = 2048 } = {}) {
  const L = px, H = (px * 5) >> 3, EX = TRACES.X, EZ = TRACES.Z, kx = L / EX, kz = H / EZ, K = TRACES.pente, NIV = 4;
  // la toile et ses réductions
  const Dk = [new Uint8Array(L * H * 4)], D = Dk[0];
  for (let k = 1; k < NIV; k++) Dk.push(new Uint8Array((L >> k) * (H >> k) * 4));
  const poser = (t) => Object.assign(t, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, colorSpace: THREE.NoColorSpace, flipY: false, unpackAlignment: 4 });
  const tex = poser(new THREE.DataTexture(D, L, H, THREE.RGBAFormat));
  tex.name = 'sable_traces'; tex.mipmaps = Dk.map((d, k) => ({ data: d, width: L >> k, height: H >> k })); tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 2; tex.needsUpdate = true; // (2 : au-delà, le sol coûtait un quart de plus à dessiner)
  // (une « source » par niveau, sur les mêmes octets, que le GPU ne connaît jamais : c'est ce qui fait prendre à copyTextureToTexture le
  //  chemin « depuis le processeur », un texSubImage2D de la zone)
  const srcs = Dk.map((d, k) => poser(new THREE.DataTexture(d, L >> k, H >> k, THREE.RGBAFormat)));
  // les zones touchées depuis le dernier envoi : [i0, j0, i1, j1] × ZONES ; au-delà, chaque nouvelle rejoint celle qu'elle agrandit le moins
  // (jamais une seule qui les contient toutes : deux glissades aux deux bouts du terrain renverraient toute la toile)
  const ZONES = 48, zones = new Int32Array(ZONES * 4), boite = new THREE.Box2(), ou = new THREE.Vector2();
  let nz = 0, tout = true, propre = false;
  function toucher(i0, j0, i1, j1) {
    propre = false;
    if (nz < ZONES) { const o = nz++ * 4; zones[o] = i0; zones[o + 1] = j0; zones[o + 2] = i1; zones[o + 3] = j1; return; }
    let m = 0, cout = Infinity;
    for (let k = 0; k < ZONES; k++) { const o = k * 4, c = (Math.max(zones[o + 2], i1) - Math.min(zones[o], i0) + 1) * (Math.max(zones[o + 3], j1) - Math.min(zones[o + 1], j0) + 1) - (zones[o + 2] - zones[o] + 1) * (zones[o + 3] - zones[o + 1] + 1); if (c < cout) { cout = c; m = o; } }
    zones[m] = Math.min(zones[m], i0); zones[m + 1] = Math.min(zones[m + 1], j0); zones[m + 2] = Math.max(zones[m + 2], i1); zones[m + 3] = Math.max(zones[m + 3], j1);
  }
  /** Le niveau k refait d'après le précédent, de (i0, j0) à (i1, j1) compris (en points de ce niveau). */
  function reduire(k, i0, j0, i1, j1) {
    const s = Dk[k - 1], d = Dk[k], ws = (L >> (k - 1)) * 4, wd = L >> k;
    for (let j = j0; j <= j1; j++) for (let i = i0, o = (j * wd + i0) * 4, e = j * 2 * ws + i0 * 8; i <= i1; i++, o += 4, e += 8) {
      d[o] = (s[e] + s[e + 4] + s[e + ws] + s[e + ws + 4] + 2) >> 2; d[o + 1] = (s[e + 1] + s[e + 5] + s[e + ws + 1] + s[e + ws + 5] + 2) >> 2;
      d[o + 2] = (s[e + 2] + s[e + 6] + s[e + ws + 2] + s[e + ws + 6] + 2) >> 2; d[o + 3] = (s[e + 3] + s[e + 7] + s[e + ws + 3] + s[e + ws + 7] + 2) >> 2;
    }
  }

  /**
   * Un creux et son bourrelet, le long d'un trait (repère du décor, mètres) : de (x0, z0), rayon r0, à (x1, z1), rayon r1. d : sa profondeur (m) ;
   * bord : la hauteur du bourrelet (part de d) ; remue : ce que le sable autour en est remué (0…1). Un trait sans longueur : un cratère.
   * suite : ce trait prolonge le précédent (un sillon, une traînée) : rien derrière son départ, sinon son bourrelet refermerait le creux d'avant
   * tous les huit centimètres (des pointillés).
   * Le profil : −d (1 − q²)² dans le creux (une cuvette aux épaules douces), puis un bourrelet en cosinus jusqu'à 1,6 rayon ; sa pente est continue.
   * Son contour (F1, F2, posés par empreinte()) : le sable sec ne tient pas d'arête, il s'éboule ; le rayon gonfle d'un côté et se pince de
   * l'autre, jamais deux fois pareil (un tampon identique partout se lisait comme une gélule posée sur une pâte).
   */
  let F1x = 0, F1z = 0, F2c = 0, F2s = 0, Fm = 1, coupeDue = false;
  // (rien à moins de huit points du bord : le sol continue hors de la toile en étirant son dernier point, et celui de la plus petite réduction
  //  en couvre huit ; un cratère au ras du bord y laissait une raie jusqu'au bout de la plage)
  const MARGE = 1 << (NIV - 1);
  function trait(x0, z0, x1, z1, r0, r1, d, bord, remue, suite = false) {
    const R = Math.max(r0, r1) * 2.05 * Fm;
    const i0 = Math.max(MARGE, Math.floor((Math.min(x0, x1) - R + EX / 2) * kx)), i1 = Math.min(L - 1 - MARGE, Math.ceil((Math.max(x0, x1) + R + EX / 2) * kx));
    const j0 = Math.max(MARGE, Math.floor((Math.min(z0, z1) - R + EZ / 2) * kz)), j1 = Math.min(H - 1 - MARGE, Math.ceil((Math.max(z0, z1) + R + EZ / 2) * kz));
    if (i1 < i0 || j1 < j0) return;
    const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz, il2 = l2 > 1e-9 ? 1 / l2 : 0, fond = 255 * Math.min(1, d / 0.03), pb = (bord * d * Math.PI) / 0.6, demi = 0.75 / kx;
    // (chaque point de la toile prend la moyenne de quatre : une paroi de deux centimètres, lue une fois par point de 1,7 cm, sortait en dents de peigne)
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        // (d'abord son centre : trop loin du trait pour qu'un seul de ses quatre points le touche, on passe)
        { const X = (i + 0.5) / kx - EX / 2 - x0, Z = (j + 0.5) / kz - EZ / 2 - z0, u = clamp((X * dx + Z * dz) * il2, 0, 1), ex = X - u * dx, ez = Z - u * dz, lim = 2 * (r0 + (r1 - r0) * u) * Fm + demi; if (ex * ex + ez * ez > lim * lim) continue; }
        let sc = 0, sx = 0, sz = 0, sb = 0, sa = 0;
        for (let e = 0; e < 4; e++) {
          const X = (i + (e & 1 ? 0.75 : 0.25)) / kx - EX / 2 - x0, Z = (j + (e & 2 ? 0.75 : 0.25)) / kz - EZ / 2 - z0, u0 = (X * dx + Z * dz) * il2, u = clamp(u0, 0, 1);
          if (suite && u0 < 0) continue;
          const ex = X - u * dx, ez = Z - u * dz, r = Math.sqrt(ex * ex + ez * ez), ir = r > 1e-5 ? 1 / r : 0, rr = (r0 + (r1 - r0) * u) * (1 + (ex * F1x + ez * F1z) * ir + ((ex * ex - ez * ez) * F2c + 2 * ex * ez * F2s) * ir * ir), q = r / rr;
          if (q >= 2) continue;
          if (q < 1.6) {
            let hp, creux = 0; // (hp : la pente le long du rayon)
            if (q < 1) { const t = 1 - q * q; hp = (4 * d * q * t) / rr; creux = t * t * fond; } else hp = (pb * Math.sin((2 * Math.PI * (q - 1)) / 0.6)) / rr;
            const c = q < 1.42 ? 1 : (1.6 - q) / 0.18, k = r > 1e-5 ? (c * hp * K) / r : 0;
            sc += c; sx += ex * k; sz += ez * k; sb += creux * c;
          }
          // (dans le creux et sur son bourrelet, tout est remué ; autour, ce que le pas a dérangé)
          sa += q < 1.2 ? 1 : q < 1.6 ? 1 - ((1 - remue) * (q - 1.2)) / 0.4 : (remue * (2 - q)) / 0.4;
        }
        // (au bord utile de la toile, le creux se fond sur six points : derrière la palissade, un cratère à cheval était tranché net)
        const o = (j * L + i) * 4, w = Math.min(1, Math.min(i - MARGE, L - 1 - MARGE - i, j - MARGE, H - 1 - MARGE - j) / 6 + 0.17);
        if (sc > 0) { const c = (sc / 4) * w; D[o] += (clamp(128 + sx / sc, 0, 255) - D[o]) * c + 0.5; D[o + 1] += (clamp(128 + sz / sc, 0, 255) - D[o + 1]) * c + 0.5; D[o + 2] += (sb / sc - D[o + 2]) * c + 0.5; }
        if (sa > 0) D[o + 3] += ((255 - D[o + 3]) * sa * w) / 4 + 0.5;
      }
    }
    toucher(i0, j0, i1, j1);
  }
  /** Un pas : la cheville en (x, z) (décor), le pied vers (ax, az) ; f (0…1) : la force de l'appui. */
  function empreinte(x, z, ax, az, f, vieux = 1, h = Math.random) {
    // (dans le sable sec, aucune n'est nette : chacune a sa taille, son creux, son biais ; et celui qui court en jette derrière lui, qui retombe en petits creux)
    // (29/12, vu sur l'affiche prise en fin de match : là où tout le monde est passé, des centaines de pas nets et de même creux faisaient des hachures.
    //  Dans du sable déjà remué, un pas marque moitié moins : les zones de jeu deviennent un relief doux et brouillé, les pas nets restent sur le sable intact)
    const deja = D[(clamp(Math.floor((z + EZ / 2) * kz), 0, H - 1) * L + clamp(Math.floor((x + EX / 2) * kx), 0, L - 1)) * 4 + 3] / 255;
    const P = TRACES.pied, g = 0.84 + 0.3 * h(), d = (TRACES.creux[0] + TRACES.creux[1] * f) * vieux * (0.7 + 0.6 * h()) * (1 - 0.5 * deja), a = (h() - 0.5) * 0.5, c = Math.cos(a), s = Math.sin(a), bx = ax * c - az * s, bz = ax * s + az * c;
    // (lancé, il ne pose que l'avant du pied, plus creux ; au pas, le pied entier)
    const pointe = f > 0.55 && h() < 0.6, ar = pointe ? 0.035 : P.arriere, t1 = h() * 6.283, t2 = h() * 6.283, e1 = 0.1 + 0.12 * h(), e2 = 0.06 + 0.1 * h();
    F1x = Math.cos(t1) * e1; F1z = Math.sin(t1) * e1; F2c = Math.cos(t2) * e2; F2s = Math.sin(t2) * e2; Fm = 1 + e1 + e2;
    trait(x + bx * ar * g, z + bz * ar * g, x + bx * P.avant * g, z + bz * P.avant * g, P.r0 * g, P.r1 * g, d * (pointe ? 1.2 : 1), 0.1 + 0.12 * f, 0.7 * vieux);
    // ce qu'il en jette derrière lui, qui retombe en petits creux
    if (f > 0.35) for (let k = h() < 0.5 ? 1 : 2; k > 0; k--) { const l = 0.14 + 0.28 * h(), e = (h() - 0.5) * 0.3, r = 0.018 + 0.02 * h(); trait(x - bx * l - bz * e, z - bz * l + bx * e, x - bx * l - bz * e, z - bz * l + bx * e, r, r, 0.003 + 0.004 * h(), 0.2, 0.4 * vieux); }
    F1x = F1z = F2c = F2s = 0; Fm = 1;
  }

  /**
   * Le terrain d'avant le match : la toile à plat. Le sable piétiné de l'échauffement, c'est le relief peint du sol (rendu/sols.js) ; la toile
   * n'y ajoute que ce que ce match-ci y fait. (Des suites de pas semées d'avance, essayées, se lisaient de la tribune comme des traces de
   * pneu sur un sol lisse : le jury à l'aveugle leur a préféré l'ancien sable sur les neuf vues.)
   */
  const PLAT = new Uint32Array(new Uint8Array([128, 128, 0, 0]).buffer)[0];
  function semer() {
    for (const d of Dk) new Uint32Array(d.buffer).fill(PLAT);
    nz = 0; tout = true; propre = true;
  }
  semer();

  // ce que chacun a laissé à l'image d'avant : par pied [0 en l'air, 1 posé, 2 relevé sans être reparti ; x ; z] ; le bassin ; le ballon
  const pieds = [], corps = [];
  const B = { sol: false, x: 0, z: 0 };
  let avant = -9;
  function oublier() { for (const p of pieds) if (p) p.fill(0); for (const c of corps) if (c) { c.bas = false; c.vu = c.depuis = -9; } B.sol = false; avant = -9; coupeDue = false; }

  return {
    texture: tex, uniforme: { value: tex }, etendue: new THREE.Vector2(EX, EZ), octets: D, largeur: L, hauteur: H,
    trait, empreinte,
    /**
     * Une image du direct. t, dt : l'heure et le temps du jeu ; joueurs : ceux de la simulation (leur vitesse) ; deux, bassins : les deux pieds
     * et le bassin de chacun, lus sur les os affichés (rendu/effets.js) ; balle : le centre du ballon affiché ({ x, y, z }, repère du jeu, y
     * au-dessus du sol de la simulation) ; R : son rayon ; gerbe(x, z, dx, dz, f, k, large) : du sable part de là (rendu/miettes.js), ou rien ;
     * coupe : tout le monde vient d'être reposé d'un coup (match.js, tousSautent) ; sautes : ceux qui l'ont été, un par un.
     */
    maj(t, dt, joueurs, deux, bassins, balle, R, gerbe, coupe = false, sautes = null) {
      if (t < avant - 0.5) this.vider(); // (un nouveau match que personne n'a annoncé : match.js appelle vider() lui-même, sous le volet)
      avant = t;
      // (une coupe arrivée sur une image arrêtée, la pause posée juste après un ralenti, attend la première image qui avance)
      if (!(dt > 0)) { if (coupe) coupeDue = true; return; }
      if (coupeDue) { coupe = true; coupeDue = false; }
      for (let n = 0; n < deux.length; n++) {
        const j = joueurs[n], F = deux[n], Bn = bassins[n], C = (corps[n] ??= { x: 0, z: 0, bas: false, vu: -9, depuis: -9, fait: 0, cote: 1 });
        if (!j || j.absent) { C.vu = C.depuis = -9; C.bas = false; if (pieds[n]) pieds[n][0] = pieds[n][3] = 0; continue; }
        const v = Math.hypot(j.v.x, j.v.z), saute = coupe || !!(sautes && sautes[n]);
        if (saute) { C.bas = false; C.depuis = -9; }
        if (!F || !Bn) {
          // hors de l'image, son corps n'est pas posé : ses pas quand même, d'après sa course (une foulée de 0,45 m au pas, d'un mètre lancé), un pied puis l'autre
          C.vu = C.depuis = -9; C.bas = false; if (pieds[n]) pieds[n][0] = pieds[n][3] = 0;
          C.fait += v * dt;
          if (v > 0.4 && C.fait > 0.45 + 0.09 * v) { C.fait = 0; C.cote = -C.cote; const ux = j.v.x / v, uz = j.v.z / v, x = j.p.x - uz * 0.1 * C.cote, z = j.p.z + ux * 0.1 * C.cote; empreinte(z, -x, uz, -ux, clamp(v / 6.5, 0, 1)); }
          continue;
        }
        // au sol : le creux de celui qui tombe (une fois couché, pas quand son bassin ne fait que passer), la tranchée de celui qui glisse
        if (Bn.y < TRACES.glisse) {
          if (C.depuis < 0 || t - C.vu > 0.25) { C.depuis = t; C.bas = false; }
          if (!C.bas) { if (t - C.depuis >= TRACES.couche) { trait(Bn.z, -Bn.x, Bn.z, -Bn.x, 0.2, 0.2, 0.018, 0.35, 0.9); C.x = Bn.x; C.z = Bn.z; C.bas = true; } }
          else { const d = Math.hypot(Bn.x - C.x, Bn.z - C.z); if (d > 0.07) { if (d < 1.2) trait(C.z, -C.x, Bn.z, -Bn.x, 0.19, 0.19, 0.024, 0.55, 1, true); C.x = Bn.x; C.z = Bn.z; } }
        } else { C.bas = false; C.depuis = -9; }
        C.vu = t;
        const Pn = (pieds[n] ??= [0, 0, 0, 0, 0, 0]);
        for (let q = 0; q < 2; q++) {
          const P = F[q], o = q * 3;
          if (P.y > TRACES.leve) { Pn[o] = 0; continue; }
          if (P.y > TRACES.pose) {
            // (il s'en relève : ni empreinte, ni traînée ; lancé, sa poussée jette du sable derrière lui, de là où il était posé)
            if (Pn[o] === 1) { Pn[o] = 2; if (gerbe && v > 3 && !C.bas) { const f = clamp(v / 6.5, 0, 1); gerbe(Pn[o + 1], Pn[o + 2], -j.v.x, -j.v.z, 0.35 + 0.5 * f, 16 + 26 * f, 0.6); } }
            continue;
          }
          if (saute) { Pn[o] = 1; Pn[o + 1] = P.x; Pn[o + 2] = P.z; continue; } // (reposé là d'un coup : ni traînée depuis sa place d'avant, ni empreinte en plus)
          if (Pn[o] !== 1) {
            // il se pose : son empreinte, et quelques grains s'il court (relevé sans être reparti, il ne la refait qu'à dix centimètres de là)
            if (Pn[o] === 0 || Math.hypot(P.x - Pn[o + 1], P.z - Pn[o + 2]) > 0.1) {
              const f = clamp(v / 6.5, 0, 1);
              empreinte(P.z, -P.x, P.az, -P.ax, C.bas ? 0.2 : f);
              if (gerbe && v > 2.6 && !C.bas) gerbe(P.x, P.z, j.v.x, j.v.z, 0.2 + 0.3 * f, 5 + 8 * f, 1.3);
            }
            Pn[o] = 1; Pn[o + 1] = P.x; Pn[o + 2] = P.z;
          } else {
            // posé, il ripe : une traînée de la largeur du pied
            const d = Math.hypot(P.x - Pn[o + 1], P.z - Pn[o + 2]);
            if (d > TRACES.ripe) { if (d < 0.6) trait(Pn[o + 2], -Pn[o + 1], P.z, -P.x, 0.05, 0.05, 0.014, 0.4, 0.8, true); Pn[o + 1] = P.x; Pn[o + 2] = P.z; }
          }
        }
      }
      // le ballon : le sillon où il roule (le creux où il retombe : choc(), sur l'événement de la simulation)
      if (balle) {
        const bas = balle.y - R < 0.035;
        if (bas) {
          const d = Math.hypot(balle.x - B.x, balle.z - B.z);
          if (!B.sol || coupe) { B.x = balle.x; B.z = balle.z; }
          else if (d > 0.05) { if (d < 1) trait(B.z, -B.x, balle.z, -balle.x, 0.05, 0.05, 0.004, 0.12, 0.3, true); B.x = balle.x; B.z = balle.z; }
        }
        B.sol = bas;
      }
    },
    /**
     * Le ballon retombe en (x, z) (repère du jeu) à v m/s : son creux, et la couronne de sable qu'il soulève. Sur l'événement « balleChoc », genre
     * « rebond », de la simulation : deviné sur la hauteur du ballon affiché, un ballon reposé d'un coup pour une touche creusait un cratère.
     */
    choc(x, z, v, gerbe) {
      const f = clamp(v / 9, 0, 1); if (f <= 0.12) return;
      trait(z, -x, z, -x, 0.07 + 0.035 * f, 0.07 + 0.035 * f, 0.007 + 0.02 * f, 0.3, 0.85);
      if (gerbe && f > 0.25) gerbe(x, z, 0, 0, 0.3 + 0.5 * f, 8 + 18 * f, 3.2);
    },
    /** Ce qui a changé part au GPU (une fois par image, avant de dessiner) : chaque zone, puis ses réductions. */
    envoyer(renderer) {
      if (tout) {
        // (toute la toile part : ce qu'on y a tamponné depuis vider() doit être aussi dans ses réductions)
        for (let z = 0; z < nz; z++) for (let k = 1, o = z * 4; k < NIV; k++) reduire(k, zones[o] >> k, zones[o + 1] >> k, Math.min((L >> k) - 1, zones[o + 2] >> k), Math.min((H >> k) - 1, zones[o + 3] >> k));
        tex.needsUpdate = true; tout = false; nz = 0; return;
      }
      for (let z = 0; z < nz; z++) {
        const o = z * 4;
        for (let k = 0; k < NIV; k++) {
          const i0 = zones[o] >> k, j0 = zones[o + 1] >> k, i1 = Math.min((L >> k) - 1, zones[o + 2] >> k), j1 = Math.min((H >> k) - 1, zones[o + 3] >> k);
          if (k) reduire(k, i0, j0, i1, j1);
          boite.min.set(i0, j0); boite.max.set(i1 + 1, j1 + 1); ou.set(i0, j0);
          renderer.copyTextureToTexture(srcs[k], tex, boite, ou, 0, k);
        }
      }
      nz = 0;
    },
    /**
     * Au chargement, une fois la toile dessinée : le premier envoi d'une zone (ce que la carte et three préparent la première fois), pour
     * qu'il ne tombe pas au coup d'envoi.
     */
    chauffer(renderer) { if (tout) return; const garde = propre; toucher(8, 8, 15, 15); this.envoyer(renderer); propre = garde; },
    /** Le terrain d'avant le match (rien à refaire si personne n'y a marché depuis). */
    vider() { if (!propre) semer(); oublier(); },
    liberer() { tex.dispose(); for (const s of srcs) s.dispose(); },
  };
}
