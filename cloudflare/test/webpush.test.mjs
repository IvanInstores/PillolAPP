// Prova: la cifratura del Worker si decifra con la libreria di riferimento (http_ece),
// e la firma VAPID si verifica con la chiave pubblica.
import ece from "http_ece";
import nodeCrypto from "node:crypto";
import { encryptPayload, generateVapidKeys, b64u, unb64u, _test } from "../src/webpush.js";
import assert from "node:assert/strict";

// "telefono" finto
const ua = nodeCrypto.createECDH("prime256v1"); ua.generateKeys();
const auth = nodeCrypto.randomBytes(16);
const p256dh = b64u(ua.getPublicKey());
const msg = JSON.stringify({ title: "PROVA", body: "Medicina A — 1 compressa", doseId: "x", k: "<chiave>" });

for (let i = 0; i < 20; i++) {
  const body = await encryptPayload(msg, p256dh, b64u(auth));
  const plain = ece.decrypt(Buffer.from(body), { version: "aes128gcm", privateKey: ua, authSecret: auth });
  assert.equal(plain.toString(), msg);
}
console.log("cifratura: 20 su 20 decifrate correttamente");

const v = await generateVapidKeys();
assert.equal(unb64u(v.publicKey).length, 65);
assert.equal(unb64u(v.privateKey).length, 32);
const h = await _test.vapidHeader("https://fcm.googleapis.com/fcm/send/abc", v.publicKey, v.privateKey, "mailto:noreply@example.com");
const m = h.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/);
assert.ok(m);
assert.equal(m[4], v.publicKey);
const claims = JSON.parse(Buffer.from(unb64u(m[2])).toString());
assert.equal(claims.aud, "https://fcm.googleapis.com");
const pub = unb64u(v.publicKey);
const key = nodeCrypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33)) }, format: "jwk" });
const ok = nodeCrypto.verify("sha256", Buffer.from(`${m[1]}.${m[2]}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(unb64u(m[3])));
assert.ok(ok);
console.log("firma VAPID: verificata");

// le chiavi generate dal Worker sono accettate dalla libreria web-push
const wpm = await import("web-push"); const wp = wpm.default ?? wpm;
wp.setVapidDetails("mailto:noreply@example.com", v.publicKey, v.privateKey);
console.log("chiavi VAPID: accettate da web-push");
