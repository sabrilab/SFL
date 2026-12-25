// (15/12, Sabri : « faire en sorte qu'on puisse jouer à 2 » ; « lui il sera sur l'iPad, et moi sur le téléphone ») Le
// salon d'un match à deux en ligne : l'hôte crée un code (quatre caractères, aussi dans un lien à partager), l'invité
// l'ouvre. Les deux appareils se trouvent par le relais (reseau/relais.js), puis tentent une liaison directe WebRTC
// (un canal de données, serveurs STUN publics de Google, sans serveur TURN) : sur le même Wi-Fi, elle s'établit presque
// toujours et le jeu ne passe plus par Internet ; sinon, tout continue par le relais (un peu plus de latence).
//
// (25/12, Bola : « il y a du lag. Surtout quand on joue en réseau ») Un second canal direct, « vite » : ni ordre ni
// retransmission. Sur le premier, un paquet perdu en Wi-Fi retient tous les suivants le temps d'être renvoyé ; ici, chaque
// message redit les tours que l'autre n'a pas encore (reseau/synchro.js), un paquet perdu ne coûte qu'une image. Le premier
// canal garde le reste (pause, équipes, empreintes) et sert de filet. L'hôte n'ouvre « vite » que si l'invité a dit v ≥ 2 à
// la porte : une ancienne page prendrait le dernier canal reçu pour le seul. Et si plus rien n'arrive par la liaison
// directe depuis 0,8 s (le téléphone est passé du Wi-Fi à la 4G), le match passe par le relais sans attendre qu'elle
// soit déclarée morte.
//
// Ce que le salon dit à la page (abonner) : etat 'attente' (l'hôte attend son pote) | 'connexion' (l'invité frappe à la
// porte) | 'connecte' | 'perdu' (plus rien reçu depuis 6 s) | 'complet' (un troisième appareil) ; direct (WebRTC ouvert) ;
// rtt (aller-retour lissé, en ms). Le jeu lui-même (reseau/synchro.js, match.js) passe par envoyer / surJeu.
//
// Hôte = les Noirs (équipe 0), invité = les Blancs (équipe 1).
import { ouvrirRelais } from './relais.js';

// sans 0/O, 1/I/L : un code qu'on se dicte sans se tromper
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function nouveauCode() {
  let s = '';
  const a = new Uint32Array(4);
  (globalThis.crypto ?? { getRandomValues: (x) => x.map(() => Math.floor(Math.random() * 2 ** 32)) }).getRandomValues(a);
  for (const n of a) s += ALPHABET[n % ALPHABET.length];
  return s;
}
/** Un code saisi à la main : majuscules, sans espace, les lettres ambiguës ramenées ; null s'il n'est pas valable. */
export function lireCode(s) {
  const c = String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return c.length === 4 && [...c].every((x) => ALPHABET.includes(x)) ? c : null;
}

/** Ce que comprend cette page : 2, le second canal. */
const VERSION = 2;
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

/**
 * @param {{ role: 'hote' | 'invite', code?: string, webrtc?: boolean }} o
 */
export function creerSalon({ role, code = nouveauCode(), webrtc = true }) {
  const moi = Math.random().toString(36).slice(2, 10);
  const S = { code, role, etat: role === 'hote' ? 'attente' : 'connexion', direct: false, rtt: null };
  let pote = null, vuA = 0, fini = false, pc = null, dc = null, vite = null, vuDirect = 0, version = 1;
  const abonnes = new Set();
  let surJeu = () => {};
  const changer = (o) => { let c = false; for (const k in o) if (S[k] !== o[k]) { S[k] = o[k]; c = true; } if (c) for (const f of abonnes) f({ ...S }); };

  const relais = ouvrirRelais(code, { surMessage: (m) => recevoir(m, false) });
  const parRelais = (o) => relais.envoyer({ ...o, de: moi });
  // (les tours du match arrivent à chaque image : 0,8 s sans rien suffit ; hors du match, il n'y a que les pings)
  const vivant = (depuis = 2500) => dc?.readyState === 'open' && performance.now() - vuDirect < depuis;
  function envoyerBrut(o, rapide = false) {
    if (vivant(rapide ? 800 : 2500)) {
      // (une file qui gonfle : le réseau ne suit plus, ce message-ci serait vieux avant de partir ; le suivant le redit)
      if (rapide && vite?.readyState === 'open') { if (vite.bufferedAmount < 16384) try { vite.send(JSON.stringify(o)); } catch {} return; }
      try { dc.send(JSON.stringify(o)); return; } catch {}
    }
    relais.envoyer({ ...o, de: moi }, rapide);
  }

  function recevoir(m, direct) {
    if (fini || !m || m.de === moi) return;
    if (!direct) {
      if (role === 'hote' && m.k === 'bonjour') {
        if (pote && pote !== m.de && Date.now() - vuA < 6000) { parRelais({ k: 'complet', pour: m.de }); return; }
        version = m.v ?? 1;
        if (pote !== m.de) { pote = m.de; fermerRtc(); }
        parRelais({ k: 'bienvenue', pour: m.de });
        vu(); changer({ etat: 'connecte' });
        if (webrtc && !pc) ouvrirRtc(true);
        return;
      }
      if (role === 'invite' && m.k === 'bienvenue' && m.pour === moi) {
        if (pote !== m.de) { pote = m.de; fermerRtc(); }
        vu(); changer({ etat: 'connecte' }); return;
      }
      if (role === 'invite' && m.k === 'complet' && m.pour === moi) { changer({ etat: 'complet' }); return; }
      if (m.de !== pote) return;
      if (m.k === 'rtc') { recevoirRtc(m); return; }
    } else vuDirect = performance.now();
    vu();
    if (m.k === 'ping') envoyerBrut({ k: 'pong', t: m.t });
    else if (m.k === 'pong') { const r = performance.now() - m.t; changer({ rtt: Math.round(S.rtt == null ? r : S.rtt * 0.7 + r * 0.3) }); }
    else if (m.k === 'j') surJeu(m.o);
  }
  function vu() { vuA = Date.now(); if (S.etat === 'perdu') changer({ etat: 'connecte' }); }

  // ── la liaison directe (WebRTC) ──
  function ouvrirRtc(initiateur) {
    if (typeof RTCPeerConnection === 'undefined') return;
    try { pc = new RTCPeerConnection({ iceServers: ICE }); } catch { pc = null; return; }
    pc.onicecandidate = (e) => { if (e.candidate) parRelais({ k: 'rtc', ice: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); };
    pc.onconnectionstatechange = () => { if (pc && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) changer({ direct: false }); };
    const brancher = (c) => {
      c.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } recevoir(m, true); };
      if (c.label === 'vite') { vite = c; return; }
      dc = c;
      c.onopen = () => { vuDirect = performance.now(); changer({ direct: true }); };
      c.onclose = () => changer({ direct: false });
    };
    if (initiateur) {
      brancher(pc.createDataChannel('jeu', { ordered: true }));
      if (version >= 2) brancher(pc.createDataChannel('vite', { ordered: false, maxRetransmits: 0 }));
      pc.createOffer().then((o) => pc.setLocalDescription(o)).then(() => parRelais({ k: 'rtc', sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : pc.localDescription })).catch(() => {});
    } else pc.ondatachannel = (e) => brancher(e.channel);
  }
  async function recevoirRtc(m) {
    try {
      if (m.sdp) {
        if (m.sdp.type === 'offer') { fermerRtc(); ouvrirRtc(false); if (!pc) return; }
        if (!pc) return;
        await pc.setRemoteDescription(m.sdp);
        if (m.sdp.type === 'offer') { const a = await pc.createAnswer(); await pc.setLocalDescription(a); parRelais({ k: 'rtc', sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : pc.localDescription }); }
        for (const c of attente.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      } else if (m.ice) {
        if (!pc || !pc.remoteDescription) attente.push(m.ice); else await pc.addIceCandidate(m.ice).catch(() => {});
      }
    } catch {}
  }
  const attente = [];
  function fermerRtc() { try { vite?.close(); dc?.close(); pc?.close(); } catch {} dc = null; vite = null; pc = null; attente.length = 0; changer({ direct: false }); }

  // l'invité frappe jusqu'à ce qu'on lui ouvre ; ensuite, un ping par seconde des deux côtés (et toujours un par la liaison
  // directe, même muette : c'est ce qui la dit revenue)
  const minuterie = setInterval(() => {
    if (fini) return;
    if (role === 'invite' && !pote) parRelais({ k: 'bonjour', v: VERSION });
    if (pote) {
      const ping = { k: 'ping', t: performance.now() };
      if (dc?.readyState === 'open' && !vivant()) try { dc.send(JSON.stringify(ping)); } catch {}
      envoyerBrut(ping);
      if (Date.now() - vuA > 6000 && S.etat === 'connecte') changer({ etat: 'perdu' });
    }
  }, 900);
  if (role === 'invite') parRelais({ k: 'bonjour', v: VERSION });

  return {
    get etat() { return { ...S }; },
    code, role,
    /** l'équipe de cet appareil : 0 les Noirs (hôte), 1 les Blancs (invité) */
    equipe: role === 'hote' ? 0 : 1,
    /** rapide : le message sera répété, il peut se perdre (les tours du match) */
    envoyer(o, rapide = false) { if (pote) envoyerBrut({ k: 'j', o }, rapide); },
    /** par où passe le match à cet instant : 'direct' ou 'relais' */
    get liaison() { return vivant(800) ? 'direct' : 'relais'; },
    set surJeu(f) { surJeu = f || (() => {}); },
    /** f reçoit l'état à chaque changement (et une première fois, juste après l'abonnement) */
    abonner(f) { abonnes.add(f); setTimeout(() => { if (abonnes.has(f)) f({ ...S }); }, 0); return () => abonnes.delete(f); },
    fermer() { fini = true; clearInterval(minuterie); fermerRtc(); relais.fermer(); abonnes.clear(); },
  };
}
