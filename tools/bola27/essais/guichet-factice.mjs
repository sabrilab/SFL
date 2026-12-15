// Un faux guichet (getbola.app/bola27) pour essayer la porte et l'intro de Bola 27 sans l'app (15/12/2026).
//
//   node tools/bola27/essais/guichet-factice.mjs --carte carte.png [--photo photo.jpg] [--port 3958] [--acces /tmp/acces-essai.json]
//   node tools/bola27/construire.mjs --acces /tmp/acces-essai.json --sortie /tmp/bola27-porte
//   node tools/bola27/servir.mjs --dossier /tmp/bola27-porte --port 3957      (voir servir.mjs)
//
// Il tire une clé d'essai, écrit un acces.json fermé qui la porte (guichet = ce serveur, et le code d'essai
// B27-ESSA-I234), et sert à /bola27 une page qui fait ce que fait l'app : un pass signé (même format que
// src/lib/sfl/pass-bola27.server.ts), la carte et la photo, renvoyés par postMessage à la fenêtre qui l'a ouverte.
import { createServer } from "node:http";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const port = Number(opt("--port", "3958"));
const dataUrl = (f, type) => (f ? `data:${type};base64,${readFileSync(f).toString("base64")}` : null);
const carte = dataUrl(opt("--carte"), "image/png");
const photo = dataUrl(opt("--photo"), "image/jpeg");
const nom = opt("--nom", "Essai");

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = publicKey.export({ format: "jwk" });
const empreinte = createHash("sha256").update("bola27:B27ESSAI234").digest("hex");
const acces = { ferme: true, guichet: `http://127.0.0.1:${port}/bola27`, cle: { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, codes: [{ empreinte, pour: "essai" }] };
writeFileSync(opt("--acces", "/tmp/acces-essai.json"), JSON.stringify(acces, null, 2));

function pass() {
  const iat = Math.floor(Date.now() / 1000);
  const c = Buffer.from(JSON.stringify({ v: 1, aud: "bola27", n: nom, r: "adherent", iat, exp: iat + 30 * 24 * 3600 })).toString("base64url");
  return `${c}.${sign("sha256", Buffer.from(c), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
}

createServer((req, res) => {
  const u = new URL(req.url, `http://127.0.0.1:${port}`);
  if (u.pathname !== "/bola27") return res.writeHead(404).end();
  const retour = u.searchParams.get("retour") ?? "";
  const msg = JSON.stringify({ type: "bola27-pass", pass: pass(), carte, photo });
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><body style="background:#000;color:#fff;font:16px sans-serif">Guichet d'essai<script>
const r = new URL(${JSON.stringify(retour)});
const m = ${msg};
setTimeout(() => {
  if (window.opener) { window.opener.postMessage(m, r.origin); setTimeout(() => window.close(), 200); }
  else location.replace(r.origin + r.pathname + "#pass=" + m.pass);
}, 300);
</script>`);
}).listen(port, "127.0.0.1", () => console.log(`guichet d'essai : http://127.0.0.1:${port}/bola27 (acces écrit)`));
