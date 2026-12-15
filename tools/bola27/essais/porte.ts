// Essai de la porte de Bola 27 (tools/bola27/porte/pass.ts) hors navigateur : npx tsx tools/bola27/essais/porte.ts
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { accesValide, codeConnu, empreinteCode, normaliserCode, passDansAdresse, verifierPass, type ConfigAcces } from "../porte/pass";

async function essai() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const j = publicKey.export({ format: "jwk" });
  const cle = { kty: j.kty!, crv: j.crv!, x: j.x!, y: j.y! };
  // un pass au format de src/lib/sfl/pass-bola27.server.ts (branche de l'app)
  const signer = (charge: object) => {
    const c = Buffer.from(JSON.stringify(charge)).toString("base64url");
    return `${c}.${sign("sha256", Buffer.from(c), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
  };
  const t = 1_800_000_000;
  const bon = signer({ v: 1, aud: "bola27", n: "Sabri", r: "admin", iat: t, exp: t + 3600 });
  assert.equal((await verifierPass(bon, cle, t * 1000))?.n, "Sabri");
  assert.equal(await verifierPass(bon, cle, (t + 3601) * 1000), null, "échu");
  assert.equal(await verifierPass(bon, null), null, "sans clé");
  const [c, s] = bon.split(".");
  const faux = Buffer.from(JSON.stringify({ v: 1, aud: "bola27", n: "Pirate", r: "admin", iat: t, exp: t + 9e9 })).toString("base64url");
  assert.equal(await verifierPass(`${faux}.${s}`, cle, t * 1000), null, "charge changée");
  assert.equal(await verifierPass(`${c}.${s}x`, cle, t * 1000), null, "signature abîmée");
  assert.equal(await verifierPass(signer({ v: 1, aud: "autre", n: "x", r: "admin", iat: t, exp: t + 99 }), cle, t * 1000), null, "autre destinataire");

  // les codes : la même empreinte que code-invite.mjs
  assert.equal(normaliserCode("b27-ab cd-efgh"), "B27ABCDEFGH");
  const e = await empreinteCode("b27-abcd-efgh");
  assert.equal(e, createHash("sha256").update("bola27:B27ABCDEFGH").digest("hex"));
  const codes = [{ empreinte: e, pour: "Karim", jusquau: "2027-01-31" }];
  assert.ok(codeConnu(e, codes, Date.parse("2027-01-31T20:00:00")));
  assert.equal(codeConnu(e, codes, Date.parse("2027-02-01T12:00:00")), null, "échu");
  assert.equal(codeConnu("0".repeat(64), codes), null);

  const config: ConfigAcces = { ferme: true, guichet: "https://getbola.app/bola27", cle, codes };
  assert.ok(await accesValide({ type: "pass", pass: bon }, config, t * 1000));
  assert.ok(await accesValide({ type: "code", empreinte: e }, config, Date.parse("2027-01-01")));
  assert.ok(!(await accesValide({ type: "code", empreinte: e }, { ...config, codes: [] })), "code retiré");
  assert.ok(!(await accesValide(null, config)));

  assert.equal(passDansAdresse(`#pass=${bon}`), bon);
  assert.equal(passDansAdresse("#autre=1"), null);
  console.log("porte de Bola 27 : OK");
}
void essai();
