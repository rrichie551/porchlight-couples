-- Porchlight sync server (Cloudflare D1 / SQLite)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tz TEXT NOT NULL,
  couple_id TEXT NOT NULL,
  push_token TEXT,
  plus_until INTEGER,
  first_reveal_seen INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS users_couple ON users(couple_id);

CREATE TABLE IF NOT EXISTS couples (
  id TEXT PRIMARY KEY,
  tz TEXT NOT NULL,
  start_day TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS invites (
  code TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS invites_couple ON invites(couple_id);

CREATE TABLE IF NOT EXISTS threads (
  couple_id TEXT NOT NULL,
  key TEXT NOT NULL,
  question_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  revealed_at INTEGER,
  nudged_at INTEGER,
  PRIMARY KEY (couple_id, key)
);

CREATE TABLE IF NOT EXISTS answers (
  couple_id TEXT NOT NULL,
  key TEXT NOT NULL,
  user_id TEXT NOT NULL,
  text TEXT NOT NULL,
  at INTEGER NOT NULL,
  hearted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (couple_id, key, user_id)
);
