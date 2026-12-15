// Bola 27 : la passerelle vers Tripo pour les têtes 3D des joueurs (15/12/2026, Sabri, vocal : têtes faites par Tripo
// à partir d'une photo ou d'un scan, « garder les traits » mais en rendu stylisé, les visages seulement).
//
// La clé Tripo reste ici, sur le serveur (variable TRIPO_API_KEY du projet Vercel bola27) : le téléphone ne la voit
// jamais. Chaque appel demande le code d'essai (variable TRIPO_CODE) : sans lui, personne ne dépense les crédits.
// Servie à /tete3d (vercel.json réécrit vers /api/tete), pour que le site du jeu n'appelle aucune « /api/ » de l'app.
//
// Actions (POST JSON, en-tête x-bola-code) :
//   { action: 'envoyer', image: <jpeg en base64> }             → { jeton }       (dépôt d'une image chez Tripo)
//   { action: 'creer', jetons: [face, gauche, dos, droite] }    → { tache }       (plusieurs vues : multiview_to_model)
//   { action: 'creer', jetons: [face], style? }                 → { tache }       (une vue : image_to_model)
//   { action: 'etat', tache }                                   → { etat, progres }
// GET /tete3d?tache=…&code=… : le modèle GLB lui-même, rapatrié tout de suite (Tripo l'efface au bout de 7 jours).
const TRIPO = 'https://api.tripo3d.ai/v2/openapi';

const cle = () => process.env.TRIPO_API_KEY;
const autorise = (code) => !!process.env.TRIPO_CODE && code === process.env.TRIPO_CODE;
const tripo = async (chemin, init = {}) => {
  const r = await fetch(`${TRIPO}${chemin}`, { ...init, headers: { Authorization: `Bearer ${cle()}`, ...(init.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.code !== 0) throw new Error(`Tripo ${r.status} ${j.code ?? ''} ${j.message ?? ''}`.trim());
  return j.data;
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!cle()) return res.status(503).json({ erreur: 'clé Tripo absente (TRIPO_API_KEY)' });
  try {
    if (req.method === 'GET') {
      if (!autorise(String(req.query.code || ''))) return res.status(401).json({ erreur: 'code' });
      const d = await tripo(`/task/${encodeURIComponent(String(req.query.tache || ''))}`);
      const o = d.output || {};
      const url = o.pbr_model || o.model || o.base_model;
      if (d.status !== 'success' || !url) return res.status(409).json({ erreur: `pas prêt (${d.status})` });
      const f = await fetch(url);
      if (!f.ok) return res.status(502).json({ erreur: `téléchargement ${f.status}` });
      const octets = Buffer.from(await f.arrayBuffer());
      // une réponse de fonction Vercel s'arrête à 4,5 Mo : au-delà, le téléphone le prend lui-même à l'adresse de Tripo
      if (octets.length > 4_200_000) return res.status(200).json({ url });
      res.setHeader('Content-Type', 'model/gltf-binary');
      return res.status(200).send(octets);
    }
    if (req.method !== 'POST') return res.status(405).end();
    if (!autorise(String(req.headers['x-bola-code'] || ''))) return res.status(401).json({ erreur: 'code' });
    const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    if (b.action === 'envoyer') {
      const octets = Buffer.from(String(b.image || ''), 'base64');
      if (octets.length < 1000 || octets.length > 3_000_000) return res.status(400).json({ erreur: 'image' });
      const fd = new FormData();
      fd.append('file', new Blob([octets], { type: 'image/jpeg' }), 'vue.jpg');
      const d = await tripo('/upload', { method: 'POST', body: fd });
      return res.status(200).json({ jeton: d.image_token });
    }
    if (b.action === 'creer') {
      const jetons = Array.isArray(b.jetons) ? b.jetons.slice(0, 4) : [];
      if (!jetons[0]) return res.status(400).json({ erreur: 'face' });
      const ref = (j) => (j ? { type: 'jpg', file_token: String(j) } : {});
      const commun = { texture: true, pbr: false, texture_quality: 'standard', face_limit: 12000 };
      const corps = jetons.filter(Boolean).length > 1
        ? { type: 'multiview_to_model', files: [0, 1, 2, 3].map((k) => ref(jetons[k])), ...commun }
        : { type: 'image_to_model', file: ref(jetons[0]), ...commun, ...(b.style ? { style: String(b.style) } : {}) };
      const d = await tripo('/task', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
      return res.status(200).json({ tache: d.task_id });
    }
    if (b.action === 'etat') {
      const d = await tripo(`/task/${encodeURIComponent(String(b.tache || ''))}`);
      return res.status(200).json({ etat: d.status, progres: d.progress ?? 0 });
    }
    return res.status(400).json({ erreur: 'action' });
  } catch (e) {
    return res.status(502).json({ erreur: e instanceof Error ? e.message : 'Tripo' });
  }
}
