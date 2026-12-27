CREATE TABLE IF NOT EXISTS watch_settings(
 owner TEXT PRIMARY KEY,
 settings_json TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
