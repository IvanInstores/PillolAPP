// Prova completa in locale (simulatore di Cloudflare) con dati finti.
// Avvio: npx wrangler dev --local --test-scheduled --port 8787  (in un altro terminale)
import http from "node:http";
import nodeCrypto from "node:crypto";
import { execSync } from "node:child_process";
import assert from "node:assert/strict";
import ece from "http_ece";
import { romeToUtc } from "../src/index.js";

const W = "http://127.0.0.1:8787";
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute pillolapp --local --json --command ${JSON.stringify(q)}`,
  { stdio: ["ignore", "pipe", "ignore"] }).toString())[0].results;
const api = async (body) => (await fetch(W, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const tickNow = () => fetch(W + "/__scheduled?cron=*+*+*+*+*").then((r) => r.text());
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
const ok = (cond, label) => { assert.ok(cond, label); passed++; console.log("  ok -", label); };

// --- ore italiane ---
ok(new Date(romeToUtc("2026-12-04", "08:00")).toISOString() === "2026-12-04T07:00:00.000Z", "inverno: 08:00 Italia = 07:00 UTC");
ok(new Date(romeToUtc("2026-07-04", "08:00")).toISOString() === "2026-07-04T06:00:00.000Z", "estate: 08:00 Italia = 06:00 UTC");
ok(new Date(romeToUtc("2027-03-28", "08:00")).toISOString() === "2027-03-28T06:00:00.000Z", "giorno del cambio d'ora (marzo)");
ok(new Date(romeToUtc("2026-10-25", "08:00")).toISOString() === "2026-10-25T07:00:00.000Z", "giorno del cambio d'ora (ottobre)");
ok(new Date(romeToUtc("2026-12-04", "00:00")).toISOString() === "2026-12-03T23:00:00.000Z", "mezzanotte");

// --- finti telefoni: ricevono e decifrano ---
const phones = {};
const inbox = [];
function phone(name) {
  const ua = nodeCrypto.createECDH("prime256v1"); ua.generateKeys();
  const auth = nodeCrypto.randomBytes(16);
  phones[name] = { ua, auth };
  return { p256dh: ua.getPublicKey("base64url"), auth: auth.toString("base64url") };
}
const srv = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const name = req.url.slice(1);
    const p = phones[name];
    if (!p) { res.writeHead(410).end(); return; }
    const msg = JSON.parse(ece.decrypt(Buffer.concat(chunks), { version: "aes128gcm", privateKey: p.ua, authSecret: p.auth }).toString());
    inbox.push({ to: name, msg, vapid: req.headers.authorization, ttl: req.headers.ttl });
    res.writeHead(201).end();
  });
});
await new Promise((r) => srv.listen(9999, r));

const cfg = Object.fromEntries(sql("SELECT key, value FROM config").map((r) => [r.key, r.value]));
const A = cfg.admin_token, M = cfg.mom_token;
ok(A && M && A !== M && A.length === 64, "chiavi dei link create, diverse, 64 caratteri");

// --- accesso ---
ok((await api({ action: "hello", k: "sbagliata" })).error === "Link non valido", "chiave sbagliata rifiutata");
const hA = await api({ action: "hello", k: A });
ok(hA.role === "admin" && hA.vapid?.length > 80, "pannello riconosciuto, chiave avvisi creata");
ok((await api({ action: "hello", k: M })).role === "mom", "mamma riconosciuta");
ok((await api({ action: "overview", k: M })).error === "Non permesso", "la mamma non vede il pannello");
ok((await api({ action: "subscribe", k: M, sub: { endpoint: "http://x", keys: { p256dh: "a", auth: "b" } } })).error, "iscrizione non https rifiutata");
ok((await api({ action: "subscribe", k: M, sub: { endpoint: "https://push.example/x", keys: { p256dh: "a", auth: "b" } } })).ok, "iscrizione https accettata");
sql("DELETE FROM push_subs");
// iscrizioni verso i finti telefoni (http locale, inserite a mano)
for (const [name, role] of [["mamma", "mom"], ["ivan", "admin"]]) {
  const s = phone(name);
  sql(`INSERT INTO push_subs VALUES ('http://127.0.0.1:9999/${name}','${role}','${s.p256dh}','${s.auth}','2026-01-01T00:00:00.000Z')`);
}
sql("INSERT INTO push_subs VALUES ('http://127.0.0.1:9999/vecchio','mom','" + phone("tmp").p256dh + "','" + phones.tmp.auth.toString("base64url") + "','2026-01-01T00:00:00.000Z')");
delete phones.tmp; // risponderà 410: deve sparire

// --- prova avviso ---
let r = await api({ action: "test_push", k: A, to: "mom" });
ok(r.sent === 1 && inbox.at(-1).msg.title === "🔔 Prova avviso" && inbox.at(-1).msg.k === M, "prova avviso arrivata e decifrata dal telefono della mamma");
ok(sql("SELECT count(*) n FROM push_subs WHERE endpoint LIKE '%vecchio'")[0].n === 0, "telefono scollegato (410) tolto dall'elenco");
ok(/^vapid t=.+, k=/.test(inbox.at(-1).vapid) && inbox.at(-1).ttl === "3600", "intestazioni VAPID e TTL presenti");
r = await api({ action: "test_push", k: A, to: "admin" });
ok(r.sent === 1 && inbox.at(-1).to === "ivan", "prova avviso al telefono di Ivan");

// --- medicine ---
ok((await api({ action: "save_med", k: A, med: { name: "", dose: "1", times: ["08:00"], days: [1] } })).error, "dati mancanti rifiutati");
ok((await api({ action: "save_med", k: A, med: { name: "X", dose: "1", times: ["08:00"], days: [1], start_date: "2026-12-10", end_date: "2026-12-01" } })).error, "fine prima dell'inizio rifiutata");
const now = Date.now();
const rome = (ms) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms));
const t5 = rome(now - 5 * 60_000), t30 = rome(now + 30 * 60_000);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(now));
const tomorrow = new Date(Date.parse(today) + 86400_000).toISOString().slice(0, 10);
const yesterday = new Date(Date.parse(today) - 86400_000).toISOString().slice(0, 10);
const all = [0, 1, 2, 3, 4, 5, 6];
for (const med of [
  { name: "Medicina A", dose: "1 compressa", kind: "compressa", times: [t5, t30], days: all, time_doses: { [t30]: "mezza compressa" } },
  { name: "Medicina B futura", dose: "1", times: [t5], days: all, start_date: tomorrow },
  { name: "Medicina C finita", dose: "1", times: [t5], days: all, end_date: yesterday },
  { name: "Medicina D spenta", dose: "1", times: [t5], days: all, active: false },
]) ok((await api({ action: "save_med", k: A, med })).ok, "salvata " + med.name);
let ov = await api({ action: "overview", k: A });
ok(ov.medicines.length === 4 && Array.isArray(ov.medicines[0].times) && typeof ov.medicines[0].active === "boolean", "elenco medicine nel formato dell'app");
ok(ov.today.length === 2 && ov.today.find((x) => x.time === t30).dose === "mezza compressa" && ov.today.find((x) => x.time === t5).dose === "1 compressa", "programma di oggi: solo A, quantità per orario");
ok(ov.mom_token === M && ov.mom_devices === 1 && ov.admin_devices === 1, "pannello: link mamma e telefoni collegati");

// appena salvata: la dose di 5 minuti fa NON nasce (come prima)
await tickNow(); await wait(800);
ok(sql("SELECT count(*) n FROM doses")[0].n === 0, "medicina appena salvata: nessuna dose arretrata");
// simulo che le medicine esistano da ieri
sql("UPDATE medicines SET updated_at = '2026-01-01T00:00:00.000Z'");
const before = inbox.length;
await tickNow(); await wait(1500);
const doses = sql("SELECT * FROM doses");
ok(doses.length === 1 && doses[0].name === "Medicina A", "nasce solo la dose di A (B non iniziata, C finita, D spenta)");
ok(inbox.length === before + 1 && inbox.at(-1).to === "mamma" && inbox.at(-1).msg.doseId === doses[0].id, "avviso alla mamma con il tasto L'HO PRESA");
ok(sql("SELECT esito FROM stato")[0].esito === "ok", "stato del controllo: ok");
await tickNow(); await wait(1000);
ok(inbox.length === before + 1, "nessun avviso doppio nel minuto dopo");
sql(`UPDATE doses SET last_notified_at = '${new Date(now - 16 * 60_000).toISOString()}'`);
await tickNow(); await wait(1500);
ok(inbox.length === before + 2 && sql("SELECT notify_count n FROM doses")[0].n === 2, "avviso ripetuto dopo 15 minuti");
sql(`UPDATE doses SET due_at = '${new Date(now - 46 * 60_000).toISOString()}', last_notified_at = '${new Date(now).toISOString()}'`);
sql(`UPDATE medicines SET updated_at = '${new Date(now).toISOString()}'`); // niente dose rigenerata all'ora vera
await tickNow(); await wait(1500);
ok(sql("SELECT count(*) n FROM doses")[0].n === 1 && inbox.at(-1).to === "ivan" && inbox.at(-1).msg.title.includes("non ha confermato"), "allarme a Ivan dopo 45 minuti");
const nIvan = inbox.filter((x) => x.to === "ivan").length;
await tickNow(); await wait(1000);
ok(inbox.filter((x) => x.to === "ivan").length === nIvan, "allarme a Ivan una volta sola");

// --- mamma ---
const st = await api({ action: "state", k: M });
ok(st.pending.length === 1 && st.pending[0].name === "Medicina A" && st.name === "Mamma", "schermata mamma: dose in attesa");
await api({ action: "confirm", k: M, dose_id: doses[0].id }); await wait(500);
ok(inbox.at(-1).to === "ivan" && inbox.at(-1).msg.title.includes("ha preso"), "conferma della mamma: Ivan avvisato");
ok((await api({ action: "state", k: M })).pending.length === 0, "dopo la conferma non è più in attesa");
const cnt = inbox.length;
await api({ action: "confirm", k: M, dose_id: doses[0].id }); await wait(300);
ok(inbox.length === cnt, "conferma doppia: nessun secondo avviso");
await api({ action: "unconfirm", k: A, dose_id: doses[0].id });
ok((await api({ action: "state", k: M })).pending.length === 1, "Ivan annulla la conferma");

// --- impostazioni, cancellazione, stato ---
await api({ action: "save_settings", k: A, settings: { mom_name: "PROVA", repeat_minutes: 1, alert_minutes: 9999 } });
ov = await api({ action: "overview", k: A });
ok(ov.settings.mom_name === "PROVA" && ov.settings.repeat_minutes === 2 && ov.settings.alert_minutes === 600, "impostazioni salvate con i limiti");
await api({ action: "delete_med", k: A, id: doses[0].medicine_id });
ok(sql("SELECT count(*) n FROM doses")[0].n === 0 && (await api({ action: "overview", k: A })).medicines.length === 3, "medicina cancellata con le sue dosi");
const s1 = await (await fetch(W + "/stato?k=" + cfg.status_token)).json();
ok(s1.controllo_gira === "sì" && !JSON.stringify(s1).includes("Medicina"), "stato per MENTAT: sì, senza dati di salute");
ok((await fetch(W + "/stato?k=sbagliata")).status === 401, "stato con chiave sbagliata rifiutato");

srv.close();
console.log(`\nPROVE SUPERATE: ${passed}`);
