-- PillolAPP su Cloudflare D1: struttura dati (stessa logica del vecchio database Supabase)
-- Le chiavi dei link nascono qui, casuali: non vanno mai scritte in un file dell'archivio.

CREATE TABLE IF NOT EXISTS config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO config (key, value) VALUES
  ('admin_token', lower(hex(randomblob(32)))),
  ('mom_token', lower(hex(randomblob(32)))),
  ('status_token', lower(hex(randomblob(32)))),
  ('mom_name', 'Mamma'),
  ('repeat_minutes', '15'),
  ('alert_minutes', '45');

CREATE TABLE IF NOT EXISTS medicines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  dose TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  photo TEXT,
  times TEXT NOT NULL DEFAULT '[]',        -- ["08:00","20:00"]
  days TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]', -- 0 = domenica
  time_doses TEXT NOT NULL DEFAULT '{}',   -- {"08:00":"1 compressa"}
  start_date TEXT,                          -- AAAA-MM-GG, facoltativa
  end_date TEXT,                            -- AAAA-MM-GG, compresa
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS doses (
  id TEXT PRIMARY KEY,
  medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  due_at TEXT NOT NULL,                     -- ISO UTC, es. 2026-12-04T07:00:00.000Z
  name TEXT NOT NULL,
  dose TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  taken_at TEXT,
  taken_by TEXT,
  notify_count INTEGER NOT NULL DEFAULT 0,
  last_notified_at TEXT,
  admin_alerted_at TEXT,
  UNIQUE (medicine_id, due_at)
);
CREATE INDEX IF NOT EXISTS doses_due_idx ON doses (due_at);

CREATE TABLE IF NOT EXISTS push_subs (
  endpoint TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('mom', 'admin')),
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Stato del controllo ogni minuto, per MENTAT: nessun dato di salute, solo ora ed esito
CREATE TABLE IF NOT EXISTS stato (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  ultimo_giro TEXT,
  esito TEXT,
  errore TEXT
);
INSERT OR IGNORE INTO stato (id) VALUES (1);
