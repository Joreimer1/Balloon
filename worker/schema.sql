CREATE TABLE IF NOT EXISTS players (
  username TEXT PRIMARY KEY,
  username_lower TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  best_distance INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  mission_index INTEGER NOT NULL DEFAULT 0,
  levels_json TEXT NOT NULL DEFAULT '{}',
  run_started_at TEXT,
  hb_distance INTEGER NOT NULL DEFAULT 0,
  hb_coins INTEGER NOT NULL DEFAULT 0,
  hb_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_players_best ON players(best_distance DESC);
