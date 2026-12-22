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
// GET /tete3d?image=<url fal> : un portrait stylé, pour la tête « maison » faite sur l'appareil (sans Tripo).
// GET /tete3d?tache=…&code=… : le modèle GLB lui-même, rapatrié tout de suite (Tripo l'efface au bout de 7 jours).
//
// (17/12, Sabri, après son 1er scan : « trop mal généré, il faut passer par une génération d'image avant, obligé »,
// « fal ai ? ») Avant Tripo, les photos du scan passent par une génération d'image chez fal.ai (Nano Banana Pro) :
// d'abord la tête stylée de face (identité : les photos ; style : la jaquette Bola 27), puis la même tête de profil.
// C'est la recette qui avait marché le 17/12 (tête seule, face + profil → Tripo multivue). Clé : FAL_KEY (Vercel).
//   { action: 'styliser', vue: 'face', images: [face, profil] (base64) }        → { demande }
//   { action: 'styliser', vue: 'profil', images: [face stylée (url), profil] }  → { demande }
//   { action: 'style_etat', demande }                                         → { etat, image? }  (image : une url)
//   { action: 'envoyer', url }  : comme envoyer, mais l'image est prise à une adresse de fal
const TRIPO = 'https://api.tripo3d.ai/v2/openapi';
const FAL_MODELE = process.env.FAL_MODELE || 'fal-ai/nano-banana-pro/edit';
const STYLE = {
  face: 'Images 1 and 2 are photos of the same real person (front and side), for identity only. The last image shows the art style only. '
    + 'Create a 3D video-game character head of this person in exactly the style of the last image: stylized 3D render, smooth clean skin, '
    + 'clean sculpted hair shapes, crisp short beard edge, marked eyebrows, soft studio light. Keep his identity exactly: face shape, '
    + 'hairline and haircut, beard and moustache shape, skin tone, eyes, nose, ears. Front view, looking straight at the camera, neutral '
    + 'expression, mouth closed. Head and a short bare neck only, no shoulders, no clothing, no hood, no collar. Centered, the head fills '
    + 'about 70% of the height. Plain uniform light grey background. No text.',
  profil: 'Image 1 is a stylized 3D character head: keep it exactly (same face, hair, beard, skin, render style, light, background). '
    + 'Image 2 is a photo of the same person, turned to the side: use it only for the direction and the profile shape. Show the character '
    + 'of image 1 in a strict side profile view, facing the same direction as the person in image 2. Head and a short bare neck only, no '
    + 'shoulders, no clothing. Same scale and vertical position as image 1, plain uniform light grey background, square framing. No text.',
};
const falCle = () => process.env.FAL_KEY;
const estFal = (u) => { try { const h = new URL(u).hostname; return h === 'fal.media' || h.endsWith('.fal.media') || h === 'queue.fal.run' || h.endsWith('.fal.run'); } catch { return false; } };
const fal = async (url, init = {}) => {
  const r = await fetch(url, { ...init, headers: { Authorization: `Key ${falCle()}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`fal ${r.status} ${j.detail ? JSON.stringify(j.detail).slice(0, 160) : ''}`.trim());
  return j;
};

const cle = () => process.env.TRIPO_API_KEY;
const proprio = (code) => !!process.env.TRIPO_CODE && code === process.env.TRIPO_CODE;
// (17/12, Sabri : « j'autorise à tout le monde de générer son avatar », confirmé « ouais, bien sûr ») : ouvert à tous,
// sans code d'essai (TETE_OUVERT=0 pour refermer). Garde-fous : l'app ne fait qu'une tête par appareil, et ici quelques
// têtes et portraits par adresse et par jour (TETE_LIMITE, 2 têtes par défaut ; 3 portraits par tête ; mémoire de la
// fonction, au mieux). Le code d'essai de Sabri reste sans limite.
const ouvert = () => process.env.TETE_OUVERT !== '0';
const autorise = (code) => proprio(code) || ouvert();
const LIMITE = Math.max(1, +(process.env.TETE_LIMITE || 2));
const comptes = new Map();
const depasse = (req, code, quoi) => {
  if (proprio(code)) return false;
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'inconnu';
  const jour = new Date().toISOString().slice(0, 10), cle = `${quoi}|${jour}|${ip}`;
  const n = (comptes.get(cle) || 0) + 1;
  if (comptes.size > 5000) comptes.clear();
  comptes.set(cle, n);
  return n > (quoi === 'portrait' ? LIMITE * 3 : LIMITE);
};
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
      if ('ouvert' in (req.query || {})) return res.status(200).json({ ouvert: ouvert() });
      if (!autorise(String(req.query.code || ''))) return res.status(401).json({ erreur: 'code' });
      // (22/12) un portrait de fal, servi par le site : la tête « maison » (src/lib/jeu/tete-maison.js) lit ses pixels
      if (req.query.image) {
        const u = String(req.query.image);
        if (!estFal(u)) return res.status(400).json({ erreur: 'adresse refusée' });
        const f = await fetch(u);
        if (!f.ok) return res.status(502).json({ erreur: `image ${f.status}` });
        const octets = Buffer.from(await f.arrayBuffer());
        if (octets.length > 4_200_000) return res.status(413).json({ erreur: 'image trop lourde' });
        res.setHeader('Content-Type', f.headers.get('content-type') || 'image/jpeg');
        return res.status(200).send(octets);
      }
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
    if (b.action === 'styliser') {
      if (!falCle()) return res.status(503).json({ erreur: 'clé fal absente (FAL_KEY)' });
      const vue = b.vue === 'profil' ? 'profil' : 'face';
      if (vue === 'face' && depasse(req, String(req.headers['x-bola-code'] || ''), 'portrait')) return res.status(429).json({ erreur: 'Limite du jour atteinte, reviens demain' });
      const imgs = (Array.isArray(b.images) ? b.images.slice(0, 2) : []).map((x) => {
        const v = String(x || '');
        if (v.startsWith('https://')) { if (!estFal(v)) throw new Error('adresse refusée'); return v; }
        if (v.length < 1000 || v.length > 4_000_000) throw new Error('image');
        return `data:image/jpeg;base64,${v}`;
      });
      if (imgs.length < 2) return res.status(400).json({ erreur: 'images' });
      const hote = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
      const image_urls = vue === 'face' ? [...imgs, `${hote}/jeu/style/jaquette.jpg`] : imgs;
      const d = await fal(`https://queue.fal.run/${FAL_MODELE}`, { method: 'POST', body: JSON.stringify({ prompt: STYLE[vue], image_urls, num_images: 1, aspect_ratio: '1:1', output_format: 'jpeg' }) });
      return res.status(200).json({ demande: JSON.stringify({ s: d.status_url, r: d.response_url }) });
    }
    if (b.action === 'style_etat') {
      if (!falCle()) return res.status(503).json({ erreur: 'clé fal absente (FAL_KEY)' });
      const { s, r } = JSON.parse(String(b.demande || '{}'));
      if (!estFal(s) || !estFal(r)) return res.status(400).json({ erreur: 'demande' });
      const st = await fal(s);
      if (st.status !== 'COMPLETED') return res.status(200).json({ etat: st.status === 'IN_QUEUE' ? 'queued' : 'running' });
      const out = await fal(r);
      const url = out.images?.[0]?.url;
      if (!url) return res.status(200).json({ etat: 'failed' });
      return res.status(200).json({ etat: 'success', image: url });
    }
    if (b.action === 'envoyer' && b.url) {
      const u = String(b.url);
      if (!estFal(u)) return res.status(400).json({ erreur: 'adresse refusée' });
      const f = await fetch(u);
      if (!f.ok) return res.status(502).json({ erreur: `image ${f.status}` });
      const fd = new FormData();
      fd.append('file', new Blob([Buffer.from(await f.arrayBuffer())], { type: f.headers.get('content-type') || 'image/jpeg' }), 'vue.jpg');
      const d = await tripo('/upload', { method: 'POST', body: fd });
      return res.status(200).json({ jeton: d.image_token });
    }
    if (b.action === 'envoyer') {
      // (17/12) une photo brute ne part chez Tripo que depuis « Ma carte » : le scan passe d'abord par le portrait stylé.
      // Une ancienne version de l'app restée ouverte (sans « source ») envoyait les photos du scan telles quelles.
      if (b.source !== 'carte') return res.status(426).json({ erreur: "Nouvelle version du jeu : ferme l'app et rouvre-la" });
      const octets = Buffer.from(String(b.image || ''), 'base64');
      if (octets.length < 1000 || octets.length > 3_000_000) return res.status(400).json({ erreur: 'image' });
      const fd = new FormData();
      fd.append('file', new Blob([octets], { type: 'image/jpeg' }), 'vue.jpg');
      const d = await tripo('/upload', { method: 'POST', body: fd });
      return res.status(200).json({ jeton: d.image_token });
    }
    if (b.action === 'creer') {
      if (depasse(req, String(req.headers['x-bola-code'] || ''), 'tete')) return res.status(429).json({ erreur: 'Limite du jour atteinte, reviens demain' });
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
    return res.status(502).json({ erreur: e instanceof Error ? e.message : 'passerelle' });
  }
}
