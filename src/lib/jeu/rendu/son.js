// Le son du jeu (bola-app#26, lot 4) : tout est SYNTHÉTISÉ par WebAudio (oscillateurs, bruit, filtres), aucun fichier
// chargé ni enregistré. Deux parties :
//
//   - planSons (pur, lu par le banc) : les événements de la simulation → des sons { s, g, pan } ; et niveauFoule, la
//     rumeur de la salle qui monte avec le danger (balle près d'un but, frappe en l'air) ;
//   - creerSon (navigateur) : le moteur. L'AudioContext n'est créé qu'au premier geste (toucher, clic, touche) — la règle
//     des navigateurs ; s'il reste bloqué, le jeu est muet, sans rien demander. iPhone : voir voieMedia (15/12). « Réduire les animations » : aucun son
//     (le moteur n'est jamais créé). M au clavier coupe et rend le son. Volume général bas, compresseur en sortie (rien
//     ne sature quand tout arrive ensemble), 14 voix au plus, deux sons du même genre à moins de 45 ms : un seul.
//
// Les sons : la frappe (impulsion basse qui descend + claquement de cuir filtré, plus fort et plus clair avec la
// puissance), la passe et le contrôle (un toc sourd), le rebond au sol (sinus amorti), le panneau (coup sourd et
// vibration de la planche), le poteau (quatre partiels inharmoniques qui sonnent ~1 s : le métal), le filet (souffle de
// bruit aigu), le tacle et la chute (bruit grave étouffé), le sifflet (deux sinus voisins, trille) à l'engagement, aux
// fautes et à la fin (trois coups), la foule (bruit rose filtré en boucle, qui enfle avec le danger, et la clameur du but).

import { contexteSon, sonDejaOuvert } from './contexte-son.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** La rumeur (0..1) : balle près d'un but, frappe en vol. Pur. */
export function niveauFoule(M) {
  const b = M.balle;
  const pres = clamp(1 - (15 - Math.abs(b.p.z)) / 9, 0, 1); // à moins de 9 m d'une ligne
  const tir = b.tir ? 0.5 : 0;
  return clamp(0.18 + pres * 0.45 + tir, 0, 1);
}

/**
 * Les sons d'une liste d'événements (M.evts). Pur. pan : -1 (gauche de l'écran) .. 1 (droite) ; à l'écran, la droite
 * est le but attaqué par les Noirs (z = -15).
 */
export function planSons(evts, M, out = []) {
  out.length = 0;
  const panDe = (z) => clamp(-z / 16, -1, 1) * 0.6;
  const bz = M.balle.p.z;
  for (const e of evts) {
    switch (e.type) {
      case 'frappe': out.push({ s: 'frappe', g: clamp(0.45 + (e.p ?? 0.5) * 0.55, 0, 1), pan: panDe(bz) }); break;
      case 'passe': case 'centre': out.push({ s: 'passe', g: clamp(0.35 + (e.p ?? 0.4) * 0.4, 0, 0.8), pan: panDe(bz) }); break;
      // (15/12) une touche de conduite : un petit coup sourd, plus net quand elle pousse fort
      case 'pousse': if ((e.v ?? 0) > 0.6) out.push({ s: 'pousse', g: clamp(0.1 + (e.v ?? 1) * 0.07, 0.12, 0.4), pan: panDe(bz) }); break;
      case 'controle': out.push({ s: 'controle', g: clamp(0.2 + (e.vin ?? 5) / 30, 0.2, 0.6), pan: panDe(bz) }); break;
      case 'balleChoc':
        if (e.genre === 'rebond') { if (e.f > 2.5) out.push({ s: 'rebond', g: clamp(e.f / 14, 0.1, 0.8), pan: panDe(e.z) }); }
        else if (e.genre === 'panneau') out.push({ s: 'panneau', g: clamp(e.f / 18, 0.15, 1), pan: panDe(e.z) });
        else if (e.genre === 'poteau') out.push({ s: 'poteau', g: clamp(e.f / 14, 0.25, 1), pan: panDe(e.z) });
        else if (e.genre === 'filet') out.push({ s: 'filet', g: clamp(e.f / 16, 0.2, 1), pan: panDe(e.z) });
        break;
      case 'tacleBalle': case 'tacleJambes': out.push({ s: 'tacle', g: 0.55, pan: panDe(bz) }); break;
      // (24/12) une frappe contrée : le cuir qui claque sur une jambe ; une balle qui dévie d'un corps : un coup mat
      case 'contre': out.push({ s: 'contre', g: clamp(0.35 + (e.v ?? 12) / 40, 0.45, 1), pan: panDe(bz) }); break;
      case 'balleCorps': if (!out.some((x) => x.s === 'contre')) out.push({ s: 'controle', g: clamp(0.2 + (e.v ?? 8) / 50, 0.3, 0.6), pan: panDe(bz) }); break;
      case 'chute': out.push({ s: 'chute', g: 0.45, pan: panDe(bz) }); break;
      // (22/12) épaule contre épaule : un coup mat, plus lourd quand l'un des deux plie
      case 'epauleTouche': out.push({ s: 'epaule', g: 0.4, pan: panDe(M.joueurs[e.a]?.p.z ?? bz) }); break;
      case 'epaule': out.push({ s: 'epaule', g: 0.8, pan: panDe(M.joueurs[e.b]?.p.z ?? bz) }); break;
      case 'arret': case 'capte': out.push({ s: 'controle', g: 0.55, pan: panDe(bz) }); break;
      // l'élan : la frappe surpuissante claque en plus de sa frappe, la charge cogne
      case 'surpuissance': out.push({ s: 'panneau', g: 0.9, pan: panDe(bz) }); break;
      case 'charge': out.push({ s: 'tacle', g: 0.85, pan: panDe(bz) }); out.push({ s: 'chute', g: 0.5, pan: panDe(bz) }); break;
      case 'but': out.push({ s: 'clameur', g: 1, pan: 0 }); break;
      case 'engagement': out.push({ s: 'sifflet', g: 0.5, n: 1, pan: 0 }); break;
      case 'hors': out.push({ s: 'sifflet', g: 0.4, n: 1, pan: 0 }); break;
      case 'mitemps': out.push({ s: 'sifflet', g: 0.65, n: 2, pan: 0 }); break;
      case 'coupFranc': out.push({ s: 'sifflet', g: 0.55, n: 1, pan: 0 }); break;
      case 'fin': out.push({ s: 'sifflet', g: 0.7, n: 3, pan: 0 }); break;
      // (23/12) au sifflet final, les deux mains qui se tapent (sim/final.js), puis les deux tapes dans le dos
      case 'check': out.push({ s: 'check', g: 0.55, pan: 0 }); break;
      default: break;
    }
  }
  return out;
}

/** Le moteur (navigateur). Renvoie un objet qui ne fait rien si reduit, ou tant qu'aucun geste n'a ouvert le son. */
export function creerSon({ reduit = false } = {}) {
  const vide = { jouer() {}, foule() {}, basculer() {}, get actif() { return false; }, get muet() { return true; }, detruire() {} };
  if (reduit || typeof window === 'undefined') return vide;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return vide;
  let ctx = null, sortie = null, comp = null, bruit = null, rose = null, foule = null, fouleG = null, muet = false, voix = 0;
  const derniers = {};

  // (15/12, Sabri : « il y a pas de son dans l'application », iPhone) Trois causes sur iOS, traitées ici :
  //  1. le bouton silencieux de l'iPhone coupe le Web Audio (il le range avec les sonneries) : on déclare une session
  //     « playback » (navigator.audioSession, iOS 17+), sinon un <audio> muet en boucle fait passer le son du jeu sur la
  //     voie des médias, celle qui joue même en silencieux ;
  //  2. iOS n'ouvre le son que sur un geste fini (touchend, click), pas sur le doigt qui se pose : on écoute les deux ;
  //  3. au retour d'un appel, du verrouillage ou d'une autre app, le contexte reste « interrupted » : on le relance au
  //     retour sur la page et à chaque geste.
  let media = null;
  function voieMedia() {
    try { if (navigator.audioSession) { if (navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; return; } } catch {}
    if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return;
    if (!media) {
      // 0,25 s de silence en WAV (8 kHz, 8 bits), fabriqué ici : aucun fichier à charger
      const n = 2000, o = new Uint8Array(44 + n), v = new DataView(o.buffer), txt = (p, t) => { for (let i = 0; i < t.length; i++) o[p + i] = t.charCodeAt(i); };
      txt(0, 'RIFF'); v.setUint32(4, 36 + n, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); txt(36, 'data'); v.setUint32(40, n, true); o.fill(128, 44);
      media = new Audio(URL.createObjectURL(new Blob([o], { type: 'audio/wav' })));
      media.loop = true; media.setAttribute('playsinline', ''); media.preload = 'auto';
    }
    if (media.paused) media.play().catch(() => {});
  }
  function relancer() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    ctx.resume().catch(() => {});
  }
  function ouvrir() {
    voieMedia();
    if (ctx) { relancer(); return; }
    ctx = contexteSon(); if (!ctx) return; // (29/12 : celui de la page, ouvert parfois avant le match, ./contexte-son.js)
    relancer();
    // (un son vide joué dans le geste : c'est lui qui ouvre vraiment la sortie sur les vieux iOS)
    try { const v0 = ctx.createBufferSource(); v0.buffer = ctx.createBuffer(1, 1, 22050); v0.connect(ctx.destination); v0.start(0); } catch {}
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2;
    sortie = ctx.createGain(); sortie.gain.value = muet ? 0 : 0.55;
    sortie.connect(comp); comp.connect(ctx.destination);
    // 1 s de bruit blanc, 4 s de bruit rose (filtre de Paul Kellet), faits une fois
    const sr = ctx.sampleRate;
    bruit = ctx.createBuffer(1, sr, sr); { const d = bruit.getChannelData(0); let s = 12345; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; d[i] = (s / 2147483648) - 1; } }
    rose = ctx.createBuffer(1, sr * 4, sr);
    { const d = rose.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, s = 999;
      for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const w = (s / 2147483648) - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + w * 0.5362) * 0.11; } }
    // la foule : le bruit rose en boucle, filtré comme une salle (un murmure de voix, pas un souffle)
    foule = ctx.createBufferSource(); foule.buffer = rose; foule.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 650; bp.Q.value = 0.55;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    fouleG = ctx.createGain(); fouleG.gain.value = 0;
    foule.connect(bp); bp.connect(lp); lp.connect(fouleG); fouleG.connect(sortie); foule.start();
  }
  // (25/12 : quatre évènements par toucher, et on touche l'écran sans arrêt : une fois le son ouvert, il n'y a plus rien à faire)
  const ouvert = () => ctx?.state === 'running' && (media ? !media.paused : !navigator.audioSession || navigator.audioSession.type === 'playback');
  const geste = () => { if (!ouvert()) ouvrir(); };
  const touche = (e) => { if (e.key === 'm' || e.key === 'M') { if (!e.repeat) basculer(); } else ouvrir(); };
  const GESTES = ['pointerdown', 'pointerup', 'touchend', 'click'];
  for (const g of GESTES) addEventListener(g, geste, { passive: true, capture: true });
  addEventListener('keydown', touche);
  const retour = () => { if (document.visibilityState === 'visible') { relancer(); if (media?.paused && ctx) media.play().catch(() => {}); } else media?.pause(); };
  document.addEventListener('visibilitychange', retour); addEventListener('pageshow', retour);
  if (sonDejaOuvert()) ouvrir();
  function basculer() { muet = !muet; if (sortie) sortie.gain.setTargetAtTime(muet ? 0 : 0.55, ctx.currentTime, 0.03); }

  const pret = () => ctx && ctx.state === 'running' && !muet;
  const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  // (25/12) un son fini se débranche : ses filtres et ses volumes restaient accrochés à la sortie, et le fil du son les calculait encore, de plus en
  // plus nombreux au fil du match (une dizaine par seconde)
  function voie(pan) {
    const g = ctx.createGain(); let p = null;
    if (ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = pan || 0; g.connect(p); p.connect(sortie); } else g.connect(sortie);
    g.enVie = 0; g.finir = () => { if (--g.enVie <= 0) { g.disconnect(); p?.disconnect(); } };
    return g;
  }
  function osc(type, f0, f1, t, d, v, out) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d);
    env(g, t, 0.003, d, v); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
    voix++; out.enVie++; o.onended = () => { voix--; o.disconnect(); g.disconnect(); out.finir(); };
  }
  function souffle(t, d, v, filtre, f, q, out, attaque = 0.002) {
    const s = ctx.createBufferSource(); s.buffer = bruit; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = ctx.createBiquadFilter(); fl.type = filtre; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); env(g, t, attaque, d, v);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + attaque + d + 0.05);
    voix++; out.enVie++; s.onended = () => { voix--; s.disconnect(); fl.disconnect(); g.disconnect(); out.finir(); };
  }
  function son({ s, g, pan, n, retard = 0 }) {
    const t = ctx.currentTime + 0.005 + retard, out = voie(pan); // (retard, 23/12 : le temps que l'arbitre porte son sifflet à la bouche)
    switch (s) {
      case 'frappe':
        osc('sine', 150, 48, t, 0.16, 0.9 * g, out);
        souffle(t, 0.06, 0.55 * g, 'bandpass', 900 + 1600 * g, 1.1, out);
        break;
      case 'passe': osc('sine', 170, 70, t, 0.09, 0.6 * g, out); souffle(t, 0.035, 0.25 * g, 'bandpass', 1100, 1.4, out); break;
      case 'pousse': osc('sine', 150, 85, t, 0.05, 0.55 * g, out); souffle(t, 0.02, 0.12 * g, 'lowpass', 1200, 0.7, out); break;
      case 'controle': osc('sine', 130, 80, t, 0.07, 0.5 * g, out); souffle(t, 0.03, 0.15 * g, 'lowpass', 900, 0.7, out); break;
      case 'rebond': osc('sine', 105, 60, t, 0.08, 0.6 * g, out); break;
      case 'panneau':
        osc('sine', 72, 55, t, 0.22, 0.8 * g, out);
        souffle(t, 0.28, 0.45 * g, 'bandpass', 380, 1.2, out);
        osc('triangle', 212, 205, t, 0.18, 0.12 * g, out);
        break;
      case 'poteau':
        for (const [f, d, v] of [[523, 1.1, 0.5], [1347, 0.7, 0.32], [2310, 0.42, 0.2], [3410, 0.25, 0.14]]) osc('sine', f, f * 0.998, t, d, v * g, out);
        souffle(t, 0.02, 0.4 * g, 'highpass', 3000, 0.7, out);
        break;
      case 'filet':
        // (14/12, Sabri : le bruit du filet) la balle qui s'écrase dans la maille (un coup sourd), le filet qui se tend
        // (un souffle qui claque, puis qui retombe plus grave), le fil qui siffle, et le cadre qui vibre un peu
        osc('sine', 125, 52, t, 0.15, 0.75 * g, out);
        souffle(t, 0.32, 0.95 * g, 'bandpass', 1900, 0.7, out, 0.012);
        souffle(t + 0.07, 0.55, 0.55 * g, 'bandpass', 850, 0.6, out, 0.05);
        souffle(t, 0.11, 0.4 * g, 'highpass', 4200, 0.6, out, 0.004);
        osc('triangle', 318, 306, t + 0.02, 0.3, 0.09 * g, out);
        break;
      case 'epaule': osc('sine', 98, 56, t, 0.09, 0.55 * g, out); souffle(t, 0.1, 0.5 * g, 'lowpass', 430, 0.8, out, 0.006); break;
      case 'contre': osc('sine', 142, 60, t, 0.1, 0.75 * g, out); souffle(t, 0.045, 0.7 * g, 'bandpass', 1250, 0.8, out, 0.002); souffle(t, 0.1, 0.4 * g, 'lowpass', 460, 0.8, out, 0.004); break;
      case 'tacle': souffle(t, 0.22, 0.45 * g, 'lowpass', 520, 0.8, out, 0.01); break;
      case 'check': souffle(t + 0.24, 0.05, 0.75 * g, 'bandpass', 1500, 0.9, out, 0.002); souffle(t + 0.24, 0.09, 0.4 * g, 'lowpass', 600, 0.8, out, 0.002); for (const q of [1.02, 1.37]) souffle(t + q, 0.11, 0.42 * g, 'lowpass', 340, 0.8, out, 0.004); break;
      case 'chute': souffle(t, 0.18, 0.5 * g, 'lowpass', 300, 0.8, out, 0.005); osc('sine', 80, 50, t, 0.12, 0.4 * g, out); break;
      // (22/12, mode histoire) des pièces qui tintent, une de plus que la précédente ; un objet rare : trois notes qui montent
      case 'piece': for (let k = 0; k < (n || 3); k++) { const f = 1980 * (1 + 0.06 * (k % 3)), q = t + k * 0.055; osc('sine', f, f, q, 0.16, 0.2 * g, out); osc('sine', f * 2.76, f * 2.75, q, 0.07, 0.09 * g, out); } break;
      case 'tresor': for (const [k, f] of [[0, 659], [1, 880], [2, 1319]]) { osc('triangle', f, f, t + k * 0.1, 0.34 + 0.2 * k, 0.3 * g, out); osc('sine', f * 2, f * 2, t + k * 0.1, 0.24, 0.12 * g, out); } break;
      case 'sifflet': {
        for (let k = 0; k < (n || 1); k++) {
          const t0 = t + k * 0.32, d = k === (n || 1) - 1 && n > 1 ? 0.7 : 0.24;
          for (const f of [2870, 3010]) {
            const o = ctx.createOscillator(), gg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
            o.frequency.value = f; lfo.frequency.value = 28; lg.gain.value = 60; lfo.connect(lg); lg.connect(o.frequency);
            gg.gain.setValueAtTime(0.0001, t0); gg.gain.exponentialRampToValueAtTime(0.18 * g, t0 + 0.02); gg.gain.setValueAtTime(0.18 * g, t0 + d - 0.04); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
            o.connect(gg); gg.connect(out); o.start(t0); lfo.start(t0); o.stop(t0 + d + 0.02); lfo.stop(t0 + d + 0.02);
            out.enVie++; o.onended = () => { o.disconnect(); lfo.disconnect(); lg.disconnect(); gg.disconnect(); out.finir(); };
          }
        }
        break;
      }
      case 'clameur':
        if (fouleG) { fouleG.gain.cancelScheduledValues(t); fouleG.gain.setTargetAtTime(0.55, t, 0.12); fouleG.gain.setTargetAtTime(0.08, t + 1.2, 1.1); }
        souffle(t, 2.4, 0.22, 'bandpass', 1150, 0.5, out, 0.25);
        break;
      default: break;
    }
  }
  let clameurJusque = 0, rumeur = -1, rumeurT = -1;
  return {
    /** les sons d'une image (planSons) */
    jouer(liste) {
      if (!pret()) return;
      const now = ctx.currentTime;
      for (const x of liste) {
        if (voix > 14) break;
        if (now - (derniers[x.s] ?? -1) < 0.045) continue;
        derniers[x.s] = now;
        if (x.s === 'clameur') clameurJusque = now + 3;
        son(x);
      }
    },
    /**
     * La rumeur de la salle (0..1), à chaque image. (25/12) Un réglage de volume s'ajoute à une liste que le fil du son relit : soixante par seconde,
     * elle grandissait tout le match. Quatre par seconde au plus, quand la rumeur a changé : le volume met 0,6 s à la rejoindre, ça ne s'entend pas.
     */
    foule(niveau) {
      if (!pret() || !fouleG) return;
      const t = ctx.currentTime;
      if (t < clameurJusque) { rumeur = -1; return; }
      if (Math.abs(niveau - rumeur) < 0.01 || (rumeur >= 0 && t - rumeurT < 0.25)) return;
      rumeur = niveau; rumeurT = t;
      fouleG.gain.setTargetAtTime(0.035 + niveau * 0.11, t, 0.6);
    },
    basculer,
    get actif() { return !!ctx && ctx.state === 'running'; },
    get muet() { return muet || !ctx || ctx.state !== 'running'; },
    detruire() {
      for (const g of GESTES) removeEventListener(g, geste, { capture: true });
      removeEventListener('keydown', touche); document.removeEventListener('visibilitychange', retour); removeEventListener('pageshow', retour);
      try { media?.pause(); } catch {}
      try { foule?.stop(); } catch {}
      // (le contexte est celui de la page : il dort jusqu'au prochain match, et la chaîne de celui-ci se débranche)
      try { sortie?.disconnect(); comp?.disconnect(); } catch {}
      ctx?.suspend().catch(() => {});
    },
  };
}
