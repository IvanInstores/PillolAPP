// PillolAPP - server su Cloudflare Worker.
// Stesse azioni del vecchio server Supabase: l'app cambia solo indirizzo.
// - fetch: app della mamma e pannello di Ivan (POST JSON con "action" e "k")
// - GET /stato?k=<chiave di stato>: per MENTAT, solo ora dell'ultimo controllo ed esito
// - scheduled: il controllo ogni minuto (Cron Trigger)
import { generateVapidKeys, sendPush } from "./webpush.js";

const TZ = "Europe/Rome";
const PENDING_HOURS = 12;
const MAX_REMINDERS = 12;
const GENERATE_WINDOW_MIN = 60;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const nowIso = () => new Date().toISOString();
const iso = (ms) => new Date(ms).toISOString();

// ---------- ore italiane ----------
const partsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", weekday: "short",
});
const DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function romeParts(ms) {
  const p = {};
  for (const x of partsFmt.formatToParts(new Date(ms))) p[x.type] = x.value;
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    dow: DOW[p.weekday],
    offsetMs: Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000,
  };
}

// "2026-12-04" + "08:00" (ora italiana) -> millisecondi UTC
export function romeToUtc(date, hhmm) {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let ms = guess - romeParts(guess).offsetMs;
  ms = guess - romeParts(ms).offsetMs; // ricalcolo per i giorni del cambio d'ora
  return ms;
}

const addDays = (date, n) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const dowOf = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

const hhmmOf = (isoStr) =>
  new Intl.DateTimeFormat("it-IT", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(isoStr));

// ---------- medicine ----------
function parseMed(r) {
  return {
    ...r,
    times: JSON.parse(r.times || "[]"),
    days: JSON.parse(r.days || "[]"),
    time_doses: JSON.parse(r.time_doses || "{}"),
    active: !!r.active,
  };
}

// La medicina è da prendere in quel giorno (ora italiana)?
export function medOnDate(m, date) {
  if (!m.active) return false;
  if (m.start_date && date < m.start_date) return false;
  if (m.end_date && date > m.end_date) return false;
  return m.days.includes(dowOf(date));
}

const doseFor = (m, t) => (m.time_doses && m.time_doses[t]) || m.dose;
const describe = (d) => `${d.name} — ${d.dose}${d.kind ? " (" + d.kind + ")" : ""}`;

async function allMeds(db) {
  const { results } = await db.prepare("SELECT * FROM medicines ORDER BY name").all();
  return results.map(parseMed);
}

// Crea le dosi arrivate all'ora (ultimi 60 minuti, non prima dell'ultima modifica della medicina)
export async function generateDoses(db, nowMs = Date.now()) {
  const meds = (await allMeds(db)).filter((m) => m.active);
  const today = romeParts(nowMs).date;
  const stmts = [];
  for (const m of meds) {
    const floor = Math.max(Date.parse(m.updated_at), nowMs - GENERATE_WINDOW_MIN * 60_000);
    for (const date of [addDays(today, -1), today]) {
      if (!medOnDate(m, date)) continue;
      for (const t of m.times) {
        const ts = romeToUtc(date, t);
        if (ts <= nowMs && ts > floor) {
          stmts.push(db.prepare(
            `INSERT OR IGNORE INTO doses (id, medicine_id, due_at, name, dose, kind, note)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          ).bind(crypto.randomUUID(), m.id, iso(ts), m.name, doseFor(m, t), m.kind, m.note));
        }
      }
    }
  }
  if (stmts.length) await db.batch(stmts);
  return stmts.length;
}

// Programma di oggi (prese, in attesa, più tardi)
export async function todaySchedule(db, nowMs = Date.now()) {
  const today = romeParts(nowMs).date;
  const meds = (await allMeds(db)).filter((m) => medOnDate(m, today));
  const from = iso(romeToUtc(today, "00:00") - 3600_000);
  const to = iso(romeToUtc(addDays(today, 1), "00:00") + 3600_000);
  const { results: doses } = await db.prepare(
    "SELECT id, medicine_id, due_at, dose, taken_at FROM doses WHERE due_at >= ? AND due_at < ?",
  ).bind(from, to).all();
  const byKey = new Map(doses.map((d) => [d.medicine_id + "|" + d.due_at, d]));
  const out = [];
  for (const m of meds) {
    for (const t of m.times) {
      const due = iso(romeToUtc(today, t));
      const d = byKey.get(m.id + "|" + due);
      out.push({
        medicine_id: m.id, name: m.name, dose: d?.dose || doseFor(m, t), kind: m.kind,
        time: t, due_at: due, dose_id: d?.id ?? null, taken_at: d?.taken_at ?? null,
      });
    }
  }
  out.sort((a, b) => (a.due_at < b.due_at ? -1 : a.due_at > b.due_at ? 1 : a.name.localeCompare(b.name)));
  return out;
}

async function pendingDoses(db, nowMs = Date.now()) {
  const { results } = await db.prepare(
    "SELECT * FROM doses WHERE taken_at IS NULL AND due_at >= ? AND due_at <= ? ORDER BY due_at",
  ).bind(iso(nowMs - PENDING_HOURS * 3600_000), iso(nowMs)).all();
  return results;
}

// ---------- configurazione e avvisi ----------
async function getCfg(env) {
  const { results } = await env.DB.prepare("SELECT key, value FROM config").all();
  const cfg = Object.fromEntries(results.map((r) => [r.key, r.value]));
  if (!cfg.vapid_public || !cfg.vapid_private) {
    const k = await generateVapidKeys();
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO config (key, value) VALUES ('vapid_public', ?)").bind(k.publicKey),
      env.DB.prepare("INSERT OR IGNORE INTO config (key, value) VALUES ('vapid_private', ?)").bind(k.privateKey),
    ]);
    return getCfg(env);
  }
  return cfg;
}

async function push(env, cfg, role, payload) {
  const { results: subs } = await env.DB.prepare("SELECT * FROM push_subs WHERE role = ?").bind(role).all();
  const k = role === "mom" ? cfg.mom_token : cfg.admin_token;
  const vapid = { publicKey: cfg.vapid_public, privateKey: cfg.vapid_private, subject: "mailto:noreply@pillolapp.invalid" };
  let sent = 0;
  for (const s of subs) {
    try {
      const status = await sendPush(s, JSON.stringify({ ...payload, k }), vapid);
      if (status >= 200 && status < 300) sent++;
      else if (status === 404 || status === 410) {
        await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(s.endpoint).run();
      } else console.error("push error", status);
    } catch (e) {
      console.error("push error", e?.message);
    }
  }
  return sent;
}

export async function tick(env, nowMs = Date.now()) {
  const db = env.DB;
  await generateDoses(db, nowMs);
  const cfg = await getCfg(env);
  const repeatMs = Math.max(2, Number(cfg.repeat_minutes) || 15) * 60_000;
  const alertMs = Math.max(5, Number(cfg.alert_minutes) || 45) * 60_000;
  let notified = 0;
  for (const d of await pendingDoses(db, nowMs)) {
    const last = d.last_notified_at ? Date.parse(d.last_notified_at) : 0;
    if (d.notify_count < MAX_REMINDERS && nowMs - last >= repeatMs - 20_000) {
      // "a prova di doppione": avvisa solo chi riesce a prenotare l'avviso
      const r = await db.prepare(
        `UPDATE doses SET notify_count = notify_count + 1, last_notified_at = ?
         WHERE id = ? AND notify_count = ? AND taken_at IS NULL`,
      ).bind(iso(nowMs), d.id, d.notify_count).run();
      if (r.meta.changes) {
        notified++;
        await push(env, cfg, "mom", { title: "💊 È ora della medicina", body: describe(d), tag: "dose-" + d.id, doseId: d.id });
      }
    }
    if (!d.admin_alerted_at && nowMs - Date.parse(d.due_at) >= alertMs) {
      const r = await db.prepare(
        "UPDATE doses SET admin_alerted_at = ? WHERE id = ? AND admin_alerted_at IS NULL AND taken_at IS NULL",
      ).bind(iso(nowMs), d.id).run();
      if (r.meta.changes) {
        await push(env, cfg, "admin", {
          title: `⚠️ ${cfg.mom_name} non ha confermato`,
          body: `${describe(d)} delle ${hhmmOf(d.due_at)}`,
          tag: "late-" + d.id,
        });
      }
    }
  }
  return { ok: true, notified };
}

async function recordStato(env, esito, errore = null) {
  try {
    await env.DB.prepare("UPDATE stato SET ultimo_giro = ?, esito = ?, errore = ? WHERE id = 1")
      .bind(nowIso(), esito, errore ? String(errore).slice(0, 200) : null).run();
  } catch (e) {
    console.error("stato", e?.message);
  }
}

// ---------- azioni ----------
async function momState(env, cfg) {
  const db = env.DB;
  const pend = await pendingDoses(db);
  const ids = [...new Set(pend.map((d) => d.medicine_id))];
  const photos = {};
  if (ids.length) {
    const { results } = await db.prepare(
      `SELECT id, photo FROM medicines WHERE id IN (${ids.map(() => "?").join(",")})`,
    ).bind(...ids).all();
    for (const m of results) photos[m.id] = m.photo;
  }
  return {
    name: cfg.mom_name,
    pending: pend.map((d) => ({
      id: d.id, name: d.name, dose: d.dose, kind: d.kind, note: d.note, due_at: d.due_at, photo: photos[d.medicine_id] ?? null,
    })),
    today: await todaySchedule(db),
  };
}

async function confirmDose(env, cfg, id, who) {
  const r = await env.DB.prepare(
    "UPDATE doses SET taken_at = ?, taken_by = ? WHERE id = ? AND taken_at IS NULL RETURNING *",
  ).bind(nowIso(), who, id).all();
  const d = r.results?.[0];
  if (d && who === "mom") {
    await push(env, cfg, "admin", {
      title: `✅ ${cfg.mom_name} ha preso la medicina`,
      body: `${describe(d)} delle ${hhmmOf(d.due_at)}`,
      tag: "ok-" + d.id,
    });
  }
  return { ok: true };
}

async function overview(env, cfg) {
  const db = env.DB;
  const now = Date.now();
  const [today, medicines, subs, missed] = await Promise.all([
    todaySchedule(db),
    allMeds(db),
    db.prepare("SELECT role FROM push_subs").all(),
    db.prepare(
      `SELECT id, name, dose, kind, due_at FROM doses WHERE taken_at IS NULL AND due_at >= ? AND due_at <= ?
       ORDER BY due_at DESC`,
    ).bind(iso(now - 7 * 86400_000), iso(now - PENDING_HOURS * 3600_000)).all(),
  ]);
  return {
    today, medicines, missed: missed.results,
    settings: {
      mom_name: cfg.mom_name,
      repeat_minutes: Number(cfg.repeat_minutes),
      alert_minutes: Number(cfg.alert_minutes),
    },
    mom_token: cfg.mom_token,
    mom_devices: subs.results.filter((s) => s.role === "mom").length,
    admin_devices: subs.results.filter((s) => s.role === "admin").length,
  };
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v, max) => String(v ?? "").trim().slice(0, max);

async function saveMed(env, m) {
  const times = [...new Set((Array.isArray(m.times) ? m.times : []).map(String))].filter((t) => TIME_RE.test(t)).sort();
  const days = [...new Set((Array.isArray(m.days) ? m.days : []).map(Number))]
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  const row = {
    name: str(m.name, 80), dose: str(m.dose, 80), kind: str(m.kind, 40), note: str(m.note, 200),
    times: JSON.stringify(times), days: JSON.stringify(days), active: m.active !== false ? 1 : 0, updated_at: nowIso(),
  };
  if (!row.name || !row.dose || !times.length || !days.length) {
    return { error: "Mancano dei dati: nome, quantità, orario e giorni." };
  }
  const td = m.time_doses && typeof m.time_doses === "object" ? m.time_doses : {};
  const timeDoses = {};
  for (const t of times) timeDoses[t] = str(td[t], 80) || row.dose;
  row.time_doses = JSON.stringify(timeDoses);

  const end = m.end_date ? String(m.end_date) : null;
  if (end && !DATE_RE.test(end)) return { error: "Data di fine non valida." };
  row.end_date = end;
  // inizio terapia: si salva solo se l'app lo manda (un'app vecchia non lo cancella)
  if (m.start_date !== undefined) {
    const start = m.start_date ? String(m.start_date) : null;
    if (start && !DATE_RE.test(start)) return { error: "Data di inizio non valida." };
    row.start_date = start;
  }
  if (m.photo !== undefined) {
    const p = m.photo === null ? null : String(m.photo);
    if (p && (!p.startsWith("data:image/") || p.length > 400_000)) return { error: "Foto non valida." };
    row.photo = p;
  }

  let id = m.id ? String(m.id) : null;
  if (id) {
    const cur = await env.DB.prepare("SELECT start_date FROM medicines WHERE id = ?").bind(id).first();
    if (!cur) return { error: "Medicina non trovata." };
    const start = row.start_date !== undefined ? row.start_date : cur.start_date;
    if (start && end && end < start) return { error: "La fine viene prima dell'inizio." };
    const cols = Object.keys(row);
    await env.DB.prepare(`UPDATE medicines SET ${cols.map((c) => c + " = ?").join(", ")} WHERE id = ?`)
      .bind(...cols.map((c) => row[c]), id).run();
  } else {
    if (row.start_date && end && end < row.start_date) return { error: "La fine viene prima dell'inizio." };
    id = crypto.randomUUID();
    row.id = id;
    row.created_at = row.updated_at;
    const cols = Object.keys(row);
    await env.DB.prepare(`INSERT INTO medicines (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`)
      .bind(...cols.map((c) => row[c])).run();
  }
  return { ok: true };
}

// ---------- stato per MENTAT ----------
async function stato(env, url) {
  const cfg = await getCfg(env);
  const k = url.searchParams.get("k");
  if (!k || k !== cfg.status_token) return json({ error: "Link non valido" }, 401);
  const s = await env.DB.prepare("SELECT ultimo_giro, esito FROM stato WHERE id = 1").first();
  const fresco = s?.ultimo_giro && Date.now() - Date.parse(s.ultimo_giro) < 5 * 60_000;
  return json({ controllo_gira: fresco && s.esito === "ok" ? "sì" : "NO", ultimo_giro: s?.ultimo_giro ?? null, esito: s?.esito ?? null });
}

async function handle(req, env) {
  const url = new URL(req.url);
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method === "GET" && url.pathname === "/stato") return stato(env, url);
  if (req.method !== "POST") return json({ error: "Metodo non valido" }, 405);

  let b;
  try { b = await req.json(); } catch { return json({ error: "Dati non validi" }, 400); }
  const action = String(b.action ?? "");
  const cfg = await getCfg(env);
  const role = b.k && b.k === cfg.admin_token ? "admin" : b.k && b.k === cfg.mom_token ? "mom" : null;
  if (!role) return json({ error: "Link non valido" }, 401);

  if (action === "hello") return json({ role, name: cfg.mom_name, vapid: cfg.vapid_public });
  if (action === "subscribe") {
    const s = b.sub;
    if (!s?.endpoint || !s?.keys?.p256dh || !s?.keys?.auth || !String(s.endpoint).startsWith("https://")) {
      return json({ error: "Dati non validi" }, 400);
    }
    await env.DB.prepare(
      `INSERT INTO push_subs (endpoint, role, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET role = excluded.role, p256dh = excluded.p256dh, auth = excluded.auth`,
    ).bind(String(s.endpoint), role, String(s.keys.p256dh), String(s.keys.auth), nowIso()).run();
    return json({ ok: true });
  }
  if (action === "state") return json(await momState(env, cfg));
  if (action === "confirm") return json(await confirmDose(env, cfg, String(b.dose_id), role));

  if (role !== "admin") return json({ error: "Non permesso" }, 403);

  if (action === "overview") return json(await overview(env, cfg));
  if (action === "save_med") return json(await saveMed(env, b.med ?? {}));
  if (action === "delete_med") {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM doses WHERE medicine_id = ?").bind(String(b.id)),
      env.DB.prepare("DELETE FROM medicines WHERE id = ?").bind(String(b.id)),
    ]);
    return json({ ok: true });
  }
  if (action === "unconfirm") {
    await env.DB.prepare("UPDATE doses SET taken_at = NULL, taken_by = NULL WHERE id = ?").bind(String(b.dose_id)).run();
    return json({ ok: true });
  }
  if (action === "save_settings") {
    const s = b.settings ?? {};
    const up = "INSERT INTO config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value";
    await env.DB.batch([
      env.DB.prepare(up).bind("mom_name", str(s.mom_name, 30) || "Mamma"),
      env.DB.prepare(up).bind("repeat_minutes", String(Math.min(120, Math.max(2, Number(s.repeat_minutes) || 15)))),
      env.DB.prepare(up).bind("alert_minutes", String(Math.min(600, Math.max(5, Number(s.alert_minutes) || 45)))),
    ]);
    return json({ ok: true });
  }
  if (action === "test_push") {
    const sent = await push(env, cfg, b.to === "admin" ? "admin" : "mom", {
      title: "🔔 Prova avviso", body: "Funziona! Gli avvisi delle medicine arrivano così.", tag: "test",
    });
    return json({ ok: true, sent });
  }
  return json({ error: "Azione sconosciuta" }, 400);
}

export default {
  async fetch(req, env) {
    try {
      return await handle(req, env);
    } catch (e) {
      console.error(e);
      return json({ error: "Errore del server" }, 500);
    }
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil((async () => {
      try {
        await tick(env);
        await recordStato(env, "ok");
      } catch (e) {
        console.error("tick", e);
        await recordStato(env, "errore", e?.message);
      }
    })());
  },
};
