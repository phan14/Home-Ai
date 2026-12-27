CREATE TABLE IF NOT EXISTS office_work (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('job','daily')),
  title TEXT NOT NULL,
  request TEXT NOT NULL,
  role TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','done','cancelled')),
  result_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
