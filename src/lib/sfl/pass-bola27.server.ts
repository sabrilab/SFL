// Le pass de Bola 27 (15/12/2026). Bola, vocal : « les gens qui pourront se connecter [à Bola 27], ce sera que les gens
// qui auront l'autorisation et qui auront rejoint l'adhésion. Pour le moment, parce qu'on leur a proposé un accès
// anticipé. […] Pour l'instant, laisse-le ouvert, mais prépare-le. »
//
// bola27.vercel.app est un site statique, sans compte ni Supabase (tools/bola27/LISEZMOI.md, sur la branche du jeu).
// Il ne peut donc pas savoir seul qui est adhérent : il envoie le joueur ici (getbola.app/bola27, app/bola27/page.tsx),
// où il est connecté ; /api/bola27/pass lit son adhésion chez Stripe (ou s'il est admin) et lui remet un PASS SIGNÉ,
// que le jeu vérifie avec la clé publique (/api/bola27/cle), sans jamais appeler l'app.
//
// Le pass : « <charge>.<signature> », les deux en base64url.
//   charge    = JSON { v: 1, aud: "bola27", n: prénom, r: "adherent" | "admin", iat, exp } (secondes) ;
//   signature = ECDSA P-256 / SHA-256 de la charge encodée, au format brut r‖s (64 octets) : ce que lit WebCrypto
//               (crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" })) dans le navigateur.
// Valable 30 jours : un adhérent qui part perd l'accès au plus tard un mois après ; il revient chercher un pass ici.
//
// La clé : BOLA27_PASS_CLE (une clé privée P-256 en PEM PKCS8) si elle est posée ; sinon une clé DÉDUITE du secret
// serveur de Supabase (HKDF, à sens unique : la clé ne dit rien du secret). Ainsi, rien à configurer pour l'allumer ;
// changer le secret de Supabase change la clé, et il faut recopier la nouvelle clé publique dans le jeu
// (tools/bola27/acces.json, « cle »).

import { createECDH, createPrivateKey, createPublicKey, hkdfSync, sign, type KeyObject } from "node:crypto";

export type RoleBola27 = "adherent" | "admin";
export interface ChargePass {
  v: 1;
  aud: "bola27";
  n: string;
  r: RoleBola27;
  iat: number;
  exp: number;
}

/** 30 jours. */
export const DUREE_PASS = 30 * 24 * 3600;

const b64u = (b: Buffer) => b.toString("base64url");

let cle: { privee: KeyObject; publique: JsonWebKey } | null | undefined;

/** La paire de clés du pass, ou null si le serveur n'a ni BOLA27_PASS_CLE ni secret Supabase. */
export function clesPass(): { privee: KeyObject; publique: JsonWebKey } | null {
  if (cle !== undefined) return cle;
  const pem = process.env.BOLA27_PASS_CLE?.replace(/\\n/g, "\n");
  if (pem) {
    const privee = createPrivateKey(pem);
    cle = { privee, publique: publiqueJwk(createPublicKey(privee)) };
    return cle;
  }
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return (cle = null);
  cle = deduire(secret);
  return cle;
}

/** Une clé P-256 tirée d'un secret (HKDF-SHA256), la même à chaque démarrage du serveur. */
export function deduire(secret: string): { privee: KeyObject; publique: JsonWebKey } {
  // l'ordre du groupe P-256 : un scalaire tiré au-delà (probabilité ~2⁻³²) est retiré avec un autre sel
  const N = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
  for (let i = 0; ; i++) {
    const d = Buffer.from(hkdfSync("sha256", secret, `bola27-pass-${i}`, "cle du pass de Bola 27", 32));
    const n = BigInt(`0x${d.toString("hex")}`);
    if (n === BigInt(0) || n >= N) continue;
    const ecdh = createECDH("prime256v1");
    ecdh.setPrivateKey(d);
    const pub = ecdh.getPublicKey(); // 0x04 ‖ x ‖ y
    const jwk = { kty: "EC", crv: "P-256", d: b64u(d), x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) };
    const privee = createPrivateKey({ key: jwk, format: "jwk" });
    return { privee, publique: publiqueJwk(createPublicKey(privee)) };
  }
}

function publiqueJwk(k: KeyObject): JsonWebKey {
  const j = k.export({ format: "jwk" }) as JsonWebKey;
  return { kty: j.kty, crv: j.crv, x: j.x, y: j.y };
}

/** Signe un pass pour ce joueur. */
export function signerPass(n: string, r: RoleBola27, privee: KeyObject, maintenant = Date.now()): string {
  const iat = Math.floor(maintenant / 1000);
  const charge: ChargePass = { v: 1, aud: "bola27", n: n.slice(0, 40), r, iat, exp: iat + DUREE_PASS };
  const c = b64u(Buffer.from(JSON.stringify(charge), "utf8"));
  const s = sign("sha256", Buffer.from(c, "utf8"), { key: privee, dsaEncoding: "ieee-p1363" });
  return `${c}.${b64u(s)}`;
}
