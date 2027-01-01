CREATE TABLE IF NOT EXISTS players (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  code          TEXT UNIQUE NOT NULL,          -- TW-001 (lisible, écrit sous le QR)
  token         TEXT UNIQUE NOT NULL,          -- secret contenu dans le QR
  name          TEXT NOT NULL,
  team          TEXT NOT NULL DEFAULT '',
  phone         TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'active', -- active | eliminated
  force         TEXT NOT NULL DEFAULT '',       -- '' (auto) | green | red
  want_card     INTEGER NOT NULL DEFAULT 0,     -- 1 = créer la carte Wallet
  ww_serial     TEXT,
  ww_share_url  TEXT,
  ww_hash       TEXT,                           -- empreinte du dernier contenu envoyé
  ww_color      TEXT,
  ww_error      TEXT,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS slots (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id  INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  start_ts   INTEGER NOT NULL,  -- ms UTC
  end_ts     INTEGER NOT NULL,
  label      TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS slots_player ON slots(player_id);

CREATE TABLE IF NOT EXISTS scans (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id  INTEGER,
  ts         INTEGER NOT NULL,
  color      TEXT NOT NULL,
  code       TEXT NOT NULL,
  detail     TEXT NOT NULL DEFAULT '',
  raw        TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS scans_ts ON scans(ts);

CREATE TABLE IF NOT EXISTS usage (
  month  TEXT PRIMARY KEY,   -- 2027-01
  ops    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);

-- Stand crêpes / eau : 1 article gratuit par joueur
CREATE TABLE IF NOT EXISTS snacks (
  player_id  INTEGER PRIMARY KEY,
  item       TEXT NOT NULL,   -- crepe | eau
  ts         INTEGER NOT NULL
);

-- Billetterie spectateurs (gratuite)
CREATE TABLE IF NOT EXISTS spectators (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  token       TEXT UNIQUE NOT NULL,
  code        TEXT UNIQUE NOT NULL,   -- S-0042
  first       TEXT NOT NULL,
  last        TEXT NOT NULL,
  phone       TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL,
  inside      INTEGER NOT NULL DEFAULT 0,
  entries     INTEGER NOT NULL DEFAULT 0,
  last_in     INTEGER,
  last_out    INTEGER,
  consent_at       INTEGER,     -- preuve d'acceptation du règlement
  consent_version  TEXT,
  consents         TEXT,        -- détail des 5 cases cochées (JSON)
  banned           INTEGER NOT NULL DEFAULT 0,   -- exclu par l'organisation
  ban_reason       TEXT
);
