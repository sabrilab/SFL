// Le un contre un de rue (22/12/2026, Ilyes : « des bandes […] qui proposent des petites missions, des petits 1 contre
// 1 »). La règle et l'adversaire, purs ; le rendu est dans rue.js.
//
// Un bout de rue de 2·LX sur 2·LZ mètres, un petit but à chaque extrémité (deux sacs). Le joueur attaque vers +x. Chacun
// court, porte la balle, la perd si l'autre la lui prend, passe l'autre avec un geste (crochet, petit pont) : pendant
// `esquive`, on ne peut pas lui prendre la balle, et le défenseur qui s'est jeté met un moment à se relever. Le premier à
// `but` gagne. niveau (1 à 5) règle la vitesse de l'adversaire, son temps de réaction et son envie de se jeter.

export const LX = 9, LZ = 4.6, BUT = 1.15;
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;

export function creerDuel({ but = 3, niveau = 2, graine = 1 } = {}) {
  let s = graine >>> 0 || 1; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const corps = (x, cap) => ({ x, z: 0, vx: 0, vz: 0, cap, esquive: 0, repos: 0, sol: 0, tir: 0 });
  const e = { but, a: 0, b: 0, moi: corps(-5, Math.PI / 2), lui: corps(3, -Math.PI / 2), balle: { x: -4.4, z: 0, vx: 0, vz: 0, y: 0.11 }, porteur: 0, phase: 'pret', attente: 0 };
  const V = 5.1 + niveau * 0.34, REACTION = 0.42 - niveau * 0.055, JETE = 0.5 + niveau * 0.22; let vise = { x: 0, z: 0 }, revoir = 0;
  const placer = (qui) => { Object.assign(e.moi, corps(qui === 0 ? -5 : -3.5, Math.PI / 2)); Object.assign(e.lui, corps(qui === 0 ? 3 : 5, -Math.PI / 2)); e.porteur = qui; const c = qui === 0 ? e.moi : e.lui; Object.assign(e.balle, { x: c.x + (qui === 0 ? 0.6 : -0.6), z: 0, vx: 0, vz: 0 }); e.attente = 0.9; e.phase = 'jeu'; };
  const courir = (c, dx, dz, v, dt) => {
    if (c.sol > 0) { c.sol -= dt; dx = dz = 0; } const l = hyp(dx, dz), k = 1 - Math.exp(-dt * 9), q = l > 0.08 ? v * Math.min(1, l) / l : 0;
    c.vx += (dx * q - c.vx) * k; c.vz += (dz * q - c.vz) * k; c.x = borne(c.x + c.vx * dt, -LX, LX); c.z = borne(c.z + c.vz * dt, -LZ, LZ);
    const vv = hyp(c.vx, c.vz); if (vv > 0.4) { let d = Math.atan2(c.vx, c.vz) - c.cap; d = Math.atan2(Math.sin(d), Math.cos(d)); c.cap += d * Math.min(1, dt * 11); }
    c.esquive = Math.max(0, c.esquive - dt); c.repos = Math.max(0, c.repos - dt); return vv;
  };
  return {
    etat: e, commencer: () => placer(0),
    /** Un pas. c : { x, z (−1 à 1), sprint, geste, tir, tacle } du joueur. Rend l'évènement du pas, ou null. */
    avancer(dt, c) {
      if (e.phase !== 'jeu') return null;
      if (e.attente > 0) { e.attente -= dt; courir(e.moi, 0, 0, 0, dt); courir(e.lui, 0, 0, 0, dt); return null; }
      const { moi, lui, balle } = e, dist = hyp(moi.x - lui.x, moi.z - lui.z); let ev = null;
      // moi
      let v = c.sprint ? 7.2 : 5.4; if (e.porteur === 0) v *= 0.93; if (moi.esquive > 0) v *= 1.22; courir(moi, c.x, c.z, v, dt);
      if (c.geste && e.porteur === 0 && moi.repos <= 0) { moi.esquive = 0.5; moi.repos = 0.95; ev = { type: 'geste' }; if (dist < 2.5) { const mord = 0.85 - niveau * 0.09; if (r() < mord) { lui.sol = 0.75; ev = { type: 'elimine' }; } } }
      if (c.tacle && e.porteur === 1 && moi.repos <= 0) { moi.repos = 0.7; if (dist < 1.6 && lui.esquive <= 0) { e.porteur = 0; lui.sol = 0.55; moi.esquive = 0.35; ev = { type: 'pris', par: 0 }; } else { moi.sol = 0.35; ev = { type: 'rate' }; } }
      if (c.tir && e.porteur === 0) { const d = hyp(LX - moi.x, moi.z) || 1, dz = borne(-moi.z * 0.9 + (c.z || 0) * 1.2, -4, 4); e.porteur = -1; balle.vx = ((LX + 0.6 - moi.x) / d) * 15; balle.vz = (dz / d) * 15; ev = { type: 'tir', par: 0 }; }
      // lui : il vise après son temps de réaction, se jette quand on est près, feinte quand il a la balle
      revoir -= dt; if (revoir <= 0) {
        revoir = REACTION * (0.6 + r() * 0.8);
        if (e.porteur === 0) { const av = Math.min(2.2, Math.max(0, moi.x < lui.x ? 1.5 : 0)); vise = { x: Math.min(LX - 0.6, moi.x + av + moi.vx * 0.12), z: moi.z * 0.86 + moi.vz * 0.16 }; }
        else if (e.porteur === 1) { const cote = moi.z > lui.z ? -1 : 1; vise = { x: -LX - 1, z: dist < 3.2 && moi.x < lui.x ? borne(lui.z + cote * 3, -LZ, LZ) : lui.z * 0.4 }; if (dist < 2 && lui.repos <= 0 && r() < 0.2 + niveau * 0.11) { lui.esquive = 0.45; lui.repos = 1.3; if (!ev) ev = { type: 'geste', par: 1 }; } }
        else vise = { x: balle.x, z: balle.z };
      }
      { const dx = vise.x - lui.x, dz = vise.z - lui.z, l = hyp(dx, dz) || 1, a = Math.min(1, l / 0.7); courir(lui, (dx / l) * a, (dz / l) * a, V * (e.porteur === 1 ? 0.94 : 1) * (lui.esquive > 0 ? 1.18 : 1), dt); }
      if (e.porteur === 0 && dist < 1.0 && moi.esquive <= 0 && lui.sol <= 0 && r() < JETE * dt * 4.5) { e.porteur = 1; moi.repos = 0.35; lui.esquive = 0.4; ev = { type: 'pris', par: 1 }; }
      // la balle
      if (e.porteur >= 0) { const p = e.porteur === 0 ? moi : lui, vv = hyp(p.vx, p.vz), d = 0.48 + Math.min(0.32, vv * 0.045), k = 1 - Math.exp(-dt * 16); balle.x += (p.x + Math.sin(p.cap) * d - balle.x) * k; balle.z += (p.z + Math.cos(p.cap) * d - balle.z) * k; balle.vx = p.vx; balle.vz = p.vz; }
      else {
        balle.x += balle.vx * dt; balle.z += balle.vz * dt; const f = Math.exp(-dt * 0.9); balle.vx *= f; balle.vz *= f; if (Math.abs(balle.z) > LZ) { balle.z = Math.sign(balle.z) * LZ; balle.vz *= -0.6; }
        if (Math.abs(balle.x) > LX && Math.abs(balle.z) > BUT) { balle.x = Math.sign(balle.x) * LX; balle.vx *= -0.5; }
        const pris = [[moi, 0], [lui, 1]].find(([p, k]) => p.sol <= 0 && hyp(p.x - balle.x, p.z - balle.z) < (k ? 0.62 + niveau * 0.035 : 0.75) && (k || hyp(balle.vx, balle.vz) < 9)); if (pris) { e.porteur = pris[1]; ev = { type: 'pris', par: pris[1] }; }
      }
      // le but : la balle passe entre les sacs
      for (const [cote, qui] of [[1, 'a'], [-1, 'b']]) if (balle.x * cote > LX - 0.35 && Math.abs(balle.z) < BUT) { e[qui]++; const fin = e[qui] >= e.but; e.phase = fin ? 'fini' : 'but'; e.reste = 1.8; return { type: fin ? 'fini' : 'but', par: cote > 0 ? 0 : 1, gagne: fin && cote > 0 }; }
      return ev;
    },
    /** Après un but : on repart, balle à celui qui l'a encaissé. */
    reprendre(par) { placer(par === 0 ? 1 : 0); },
  };
}
