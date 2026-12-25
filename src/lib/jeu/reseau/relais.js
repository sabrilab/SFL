// (15/12, Sabri : « faire en sorte qu'on puisse jouer à 2 », lui sur l'iPhone, son pote sur l'iPad) Le relais qui met
// les deux appareils en relation : un canal « broadcast » de Supabase Realtime, ouvert par un WebSocket nu (protocole
// Phoenix, sans supabase-js). Rien n'y est lu ni écrit en base : ni table, ni compte, ni donnée de joueur. Seuls passent
// des messages éphémères entre les deux appareils d'un même match, sur un sujet tiré au hasard (le code du match).
// La clé est la clé publiable de l'app (celle que tout visiteur de getbola.app reçoit déjà).
//
// Pourquoi ce relais : les relais publics gratuits sans compte (serveur PeerJS, courtiers MQTT) ne passaient pas tous
// les réseaux à l'essai du 15/12 ; celui-ci passe partout en 443 et répond en ~20 ms depuis l'Europe. Il sert d'abord à
// établir une liaison directe WebRTC (reseau/salon.js) ; si elle ne s'établit pas (4G, réseau d'entreprise), le match
// passe par lui.
//
// Le site seul (tools/bola27/construire.mjs) refuse toute trace de Supabase dans ce qu'il sert, sauf RELAIS, cette
// seule adresse, ici.

export const RELAIS = 'wss://tpfusliksgxcvfrodchk.supabase.co/realtime/v1/websocket';
const CLE = 'sb_publishable_oZ4YpiQZFgtnu2jTz-mrtw_Dt133w86';

/**
 * Ouvre le canal `sujet`. surMessage(objet) reçoit ce que l'autre appareil envoie ; surEtat('ouvert' | 'ferme') les
 * changements. Renvoie { envoyer(objet, perissable), fermer(), ouvert }. Se reconnecte seul si la connexion tombe.
 * (25/12) perissable : il sera répété (les tours du match) ; canal fermé, il ne prend pas place dans la file, qui partirait d'un
 * coup au retour (le relais coupe au-delà de cent messages par seconde, un envoyé et un reçu comptant pour deux).
 */
export function ouvrirRelais(sujet, { surMessage = () => {}, surEtat = () => {} } = {}) {
  const topic = `realtime:bola27-${sujet}`;
  let ws = null, ref = 1, rejoint = false, fini = false, battement = null, relance = null, essais = 0;
  const file = [];
  const brut = (o) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
  function connecter() {
    if (fini) return;
    try { ws = new WebSocket(`${RELAIS}?apikey=${CLE}&vsn=1.0.0`); } catch { planifier(); return; }
    ws.onopen = () => {
      brut({ topic, event: 'phx_join', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } }, ref: String(ref++) });
      clearInterval(battement);
      battement = setInterval(() => brut({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(ref++) }), 25000);
    };
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.topic !== topic) return;
      if (m.event === 'phx_reply' && !rejoint && m.payload?.status === 'ok') {
        rejoint = true; essais = 0; surEtat('ouvert');
        while (file.length) envoyer(file.shift());
      } else if (m.event === 'broadcast' && m.payload?.event === 'b') surMessage(m.payload.payload);
      else if (m.event === 'phx_error' || m.event === 'phx_close') { try { ws.close(); } catch {} }
    };
    ws.onclose = () => { clearInterval(battement); if (rejoint) surEtat('ferme'); rejoint = false; planifier(); };
    ws.onerror = () => {};
  }
  function planifier() { if (fini) return; clearTimeout(relance); relance = setTimeout(connecter, Math.min(4000, 300 * 2 ** essais++)); }
  function envoyer(o, perissable = false) {
    if (!rejoint) { if (!perissable && file.length < 200) file.push(o); return; }
    brut({ topic, event: 'broadcast', payload: { type: 'broadcast', event: 'b', payload: o }, ref: null });
  }
  connecter();
  return {
    envoyer,
    fermer() { fini = true; clearInterval(battement); clearTimeout(relance); try { brut({ topic, event: 'phx_leave', payload: {}, ref: String(ref++) }); ws?.close(); } catch {} },
    get ouvert() { return rejoint; },
  };
}
