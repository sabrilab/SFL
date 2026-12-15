// La porte de Bola 27 : qui a le droit d'entrer (15/12/2026). Pur : ni React, ni DOM (sauf crypto.subtle, présent dans
// le navigateur comme dans Node), pour être essayé hors navigateur (tools/bola27/essais/porte.ts).
//
// Bola, vocal : « les gens qui pourront se connecter, ce sera que les gens qui auront l'autorisation et qui auront
// rejoint l'adhésion. Pour le moment, parce qu'on leur a proposé un accès anticipé. […] Pour l'instant, laisse-le
// ouvert, mais prépare-le. » Puis : « Et permets de mettre un code invité si on n'a pas [l'adhésion]. »
//
// Deux clés pour entrer, réglées dans tools/bola27/acces.json (lu à la construction) :
//   · le PASS d'un adhérent SFL (ou d'un admin), signé par l'app (getbola.app/bola27, côté app :
//     src/lib/sfl/pass-bola27.server.ts) : « <charge>.<signature> » en base64url, charge = JSON { v: 1, aud: "bola27",
//     n, r, iat, exp }, signature ECDSA P-256 / SHA-256 au format brut r‖s. Le jeu le vérifie avec la clé publique
//     (acces.json « cle », une JWK), sans appeler l'app ; il vaut 30 jours ;
//   · un CODE INVITÉ (« B27-XXXX-XXXX »), pour qui n'a pas l'adhésion : seule son empreinte SHA-256 est dans le site
//     (acces.json « codes »), avec pour qui et jusqu'à quand. tools/bola27/code-invite.mjs en fabrique un. Retirer sa
//     ligne le révoque : l'accès gardé sur un appareil est revérifié à chaque ouverture.
//
// Limite, dite à Bola : c'est un site statique ; tout est vérifié dans le navigateur. Quelqu'un qui sait lire le code
// du site peut forcer la porte (ou récupérer les fichiers du jeu). C'est une porte d'accès anticipé, pas un coffre.

export type CleJwk = { kty: string; crv: string; x: string; y: string };
export type CodeInvite = { empreinte: string; pour?: string; jusquau?: string };
export interface ConfigAcces {
  /** true : la porte est fermée (adhérents et codes invités seulement). false : le jeu est ouvert à tous. */
  ferme: boolean;
  /** La page de l'app qui vérifie l'adhésion et remet le pass. */
  guichet: string;
  /** La clé publique du pass (getbola.app/api/bola27/cle), ou null tant qu'elle n'est pas recopiée. */
  cle: CleJwk | null;
  codes: CodeInvite[];
}
export interface ChargePass {
  v: 1;
  aud: "bola27";
  n: string;
  r: "adherent" | "admin";
  iat: number;
  exp: number;
}
/** Ce que l'appareil garde (localStorage CLE_ACCES), revérifié à chaque ouverture. */
export type AccesGarde = { type: "pass"; pass: string } | { type: "code"; empreinte: string };
export const CLE_ACCES = "bola27.acces";

const b64uOctets = (s: string): Uint8Array<ArrayBuffer> => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const o = new Uint8Array(new ArrayBuffer(b.length));
  for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i);
  return o;
};

/** La charge d'un pass si sa signature est bonne et qu'il n'a pas expiré ; null sinon. */
export async function verifierPass(pass: string, cle: CleJwk | null, maintenant = Date.now()): Promise<ChargePass | null> {
  if (!cle || typeof pass !== "string") return null;
  const [c, s, reste] = pass.split(".");
  if (!c || !s || reste !== undefined) return null;
  try {
    const k = await crypto.subtle.importKey("jwk", { ...cle, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, b64uOctets(s), new TextEncoder().encode(c));
    if (!ok) return null;
    const charge = JSON.parse(new TextDecoder().decode(b64uOctets(c))) as ChargePass;
    if (charge.v !== 1 || charge.aud !== "bola27" || (charge.r !== "adherent" && charge.r !== "admin")) return null;
    if (!(charge.exp * 1000 > maintenant)) return null;
    return charge;
  } catch {
    return null;
  }
}

/** Le code tel qu'on le compare : capitales, sans espaces ni tirets (« b27 ab cd-ef gh » = « B27ABCDEFGH »). */
export function normaliserCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** L'empreinte d'un code (SHA-256 du code normalisé, en hexadécimal). */
export async function empreinteCode(code: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`bola27:${normaliserCode(code)}`));
  return Array.from(new Uint8Array(h), (o) => o.toString(16).padStart(2, "0")).join("");
}

/** La ligne du code invité, s'il est connu et pas échu (jusquau : « AAAA-MM-JJ », inclus). */
export function codeConnu(empreinte: string, codes: CodeInvite[], maintenant = Date.now()): CodeInvite | null {
  const c = codes.find((x) => x.empreinte === empreinte);
  if (!c) return null;
  if (c.jusquau && maintenant > Date.parse(`${c.jusquau}T23:59:59`)) return null;
  return c;
}

/** L'accès gardé sur l'appareil vaut-il encore ? */
export async function accesValide(g: AccesGarde | null, config: ConfigAcces, maintenant = Date.now()): Promise<boolean> {
  if (!g) return false;
  if (g.type === "pass") return !!(await verifierPass(g.pass, config.cle, maintenant));
  if (g.type === "code") return !!codeConnu(g.empreinte, config.codes, maintenant);
  return false;
}

/** Le pass posé dans l'adresse par le guichet (retour sans fenêtre : …#pass=…), ou null. */
export function passDansAdresse(hash: string): string | null {
  const m = /(?:^#|&)pass=([A-Za-z0-9_\-.]+)/.exec(hash);
  return m ? m[1] : null;
}
