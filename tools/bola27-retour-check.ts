// Banc de lib/sfl/bola27-retour.ts et du pass de Bola 27 (lib/sfl/pass-bola27.server.ts) : npx tsx tools/bola27-retour-check.ts
import assert from "node:assert/strict";
import { retourBola27 } from "../src/lib/sfl/bola27-retour";

assert.ok(retourBola27("https://bola27.vercel.app/?x=1"));
assert.ok(retourBola27("https://bola27-git-claude-project-thread-bzn504-downing.vercel.app/"));
assert.ok(retourBola27("http://127.0.0.1:3957/"));
for (const m of ["https://bola27.vercel.app.evil.com/", "https://evil.com/?https://bola27.vercel.app", "javascript:alert(1)", "https://bola27-x-autre.vercel.app/", "", null])
  assert.equal(retourBola27(m), null, String(m));

async function pass() {
// le pass, signé par le serveur, vérifié comme dans le jeu (WebCrypto)
const { deduire, signerPass } = await import("../src/lib/sfl/pass-bola27.server");
const a = deduire("secret-de-test"), b = deduire("secret-de-test"), c = deduire("autre");
assert.deepEqual(a.publique, b.publique);
assert.notDeepEqual(a.publique, c.publique);
const pass = signerPass("Sabri", "admin", a.privee);
const [charge, sig] = pass.split(".");
const cle = await crypto.subtle.importKey("jwk", a.publique, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, cle, Buffer.from(sig, "base64url"), new TextEncoder().encode(charge));
assert.ok(ok, "signature lue par WebCrypto");
const lu = JSON.parse(Buffer.from(charge, "base64url").toString("utf8"));
assert.equal(lu.n, "Sabri"); assert.equal(lu.r, "admin"); assert.equal(lu.aud, "bola27"); assert.equal(lu.exp - lu.iat, 30 * 24 * 3600);
const autre = await crypto.subtle.importKey("jwk", c.publique, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
assert.ok(!(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, autre, Buffer.from(sig, "base64url"), new TextEncoder().encode(charge))));
console.log("bola27 : retour et pass OK");
}
void pass();
