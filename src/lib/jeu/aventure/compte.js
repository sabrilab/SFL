// Le compte Bola dans le jeu (22/12/2026). À la question « Relier tes vrais matchs du dimanche à ta carte dans le jeu ? »,
// Bola a choisi « Oui, avec le compte Bola ».
//
// Le jeu est un site sans compte, et il ne voit jamais de mot de passe. « Compte Bola » mène, dans le même onglet, à une page
// de l'app (getbola.app/bola27/compte) : le joueur y est connecté, il voit sa carte, il accepte. Il revient ici avec un code
// de cinq minutes, que le jeu échange contre sa carte et un jeton gardé sur l'appareil. Ce jeton ne sait que relire CETTE
// carte : rien d'autre du compte, et rien ne s'écrit (dans l'app : app/api/bola27/compte, lib/sfl/jeton-bola27.server.ts).
//
// Le mot : tiré au hasard en partant, gardé ici, rendu par l'app avec le code. Un code qui revient sans lui est ignoré : le
// lien d'un autre ne relie jamais ta carte à la sienne.
//
// Tant que l'app ne répond pas qu'elle est ouverte, le bouton n'existe pas. Une panne ne coûte rien : la dernière carte lue
// reste (progression.js) ; seul un refus net (401) fait oublier le jeton.
import { CLES } from '../sim/caractere.js';

const LIRE = 'https://getbola.app/api/bola27/compte', RELIER = 'https://getbola.app/bola27/compte';
const CLE = 'bola27.compte', CLE_MOT = 'bola27.compte.mot', DUREE_MOT = 20 * 60e3;
/** Sur la machine de celui qui code, l'app est ailleurs. Jamais lu dans l'adresse de la page : le jeton y partirait. */
const versApp = (u) => { const l = ['localhost', '127.0.0.1'].includes(location.hostname) && garde('bola27.app'); return l ? l + new URL(u).pathname : u; };

const garde = (cle) => { try { return JSON.parse(localStorage.getItem(cle) ?? 'null'); } catch { return null; } };
const garder = (cle, v) => { try { if (v == null) localStorage.removeItem(cle); else localStorage.setItem(cle, JSON.stringify(v)); return true; } catch { return false; } };

// ── ce que dit l'app, remis dans les bornes (c'est une donnée venue d'ailleurs) ──
const entier = (x, a, b, d = null) => (Number.isFinite(x) ? Math.min(b, Math.max(a, Math.round(x))) : d);
const texte = (x, n) => (typeof x === 'string' ? x.trim().slice(0, n) : '');
function unMatch(m) {
  const cle = texte(m?.cle, 40); if (!cle) return null;
  const points = Object.fromEntries(CLES.map((c) => [c, entier(m.points?.[c], 0, 20, 0)]).filter(([, v]) => v));
  return { cle, date: texte(m.date, 24), buts: entier(m.buts, 0, 50, 0), passes: entier(m.passes, 0, 50, 0), resultat: ['V', 'N', 'D'].includes(m.resultat) ? m.resultat : null, mvp: m.mvp === true, titre: m.titre === true, points };
}
/** La réponse de l'app → { nom, poste, numero, photo, sfl, stats, note, matchs, repere } ; null si elle n'a pas cette forme. */
export function lireReponse(d) {
  const nom = texte(d?.nom, 40), repere = texte(d?.repere, 64); if (d?.v !== 1 || !nom || !repere || !Array.isArray(d.matchs) || !CLES.every((c) => Number.isFinite(d.stats?.[c])) || !Number.isFinite(d.note)) return null;
  return {
    nom, repere, poste: /^[A-Z/]{1,9}$/.test(d.poste) ? d.poste : 'AT', numero: entier(d.numero, 0, 999), photo: /^https?:\/\//.test(d.photo) ? d.photo : null, sfl: d.sfl === true,
    stats: Object.fromEntries(CLES.map((c) => [c, entier(d.stats[c], 0, 99)])), note: entier(d.note, 0, 99), matchs: d.matchs.slice(0, 24).map(unMatch).filter(Boolean),
  };
}

// ── les échanges ──
/** porteur : le code ou le jeton ; rien : l'app est-elle ouverte ? Rend { etat: 'ok', d }, 'refus' (ne vaut plus rien) ou 'panne'. */
async function demander(porteur) {
  try {
    const r = await fetch(versApp(LIRE), { cache: 'no-store', headers: porteur ? { Authorization: `Bearer ${porteur}` } : {}, signal: AbortSignal.timeout?.(12e3) });
    return r.ok ? { etat: 'ok', d: await r.json() } : { etat: r.status === 401 ? 'refus' : 'panne' };
  } catch { return { etat: 'panne' }; }
}
/** L'app sait-elle relier une carte ? */
export async function ouvert() { const r = await demander(null); return r.etat === 'ok' && r.d?.ouvert === true; }

/** Relié sur cet appareil ? { lu } : quand la carte a été lue pour la dernière fois. */
export const relie = () => { const g = garde(CLE); return typeof g?.jeton === 'string' ? { lu: g.lu ?? 0 } : null; };
export const oublier = () => garder(CLE, null);

async function lire(porteur) {
  const r = await demander(porteur); if (r.etat !== 'ok') return { etat: r.etat, compte: null };
  const compte = lireReponse(r.d); if (!compte) return { etat: 'panne', compte: null };
  const jeton = typeof r.d.jeton === 'string' ? r.d.jeton : porteur; garder(CLE, { jeton, lu: Date.now() });
  return { etat: 'ok', compte };
}
/** Le code du retour, contre la carte et le jeton. */
export const echanger = (code) => lire(code);
/** La carte à jour, avec le jeton de l'appareil ; un refus l'oublie. */
export async function relire() { const g = garde(CLE); if (!g?.jeton) return { etat: 'refus', compte: null }; const r = await lire(g.jeton); if (r.etat === 'refus') oublier(); return r; }

// ── l'aller et le retour ──
/** Part vers l'app, dans le même onglet ; false si l'appareil ne garde rien (navigation privée) : au retour, le mot manquerait. */
export function partirRelier() {
  const mot = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_');
  if (!garder(CLE_MOT, { mot, t: Date.now() })) return false;
  const u = new URL(versApp(RELIER)); u.searchParams.set('retour', `${location.origin}${location.pathname}?histoire`); u.searchParams.set('etat', mot); location.assign(u.href); return true;
}
/** Le code rendu dans l'adresse (#compte=…&etat=…), s'il porte le mot donné en partant ; null sinon. L'adresse est nettoyée. */
export function codeDuRetour() {
  const h = new URLSearchParams(location.hash.slice(1)), code = h.get('compte'); if (!code) return null;
  history.replaceState(history.state, '', location.pathname + location.search);
  const g = garde(CLE_MOT); garder(CLE_MOT, null);
  return g && h.get('etat') === g.mot && Date.now() - g.t < DUREE_MOT ? code : null;
}
