CREATE TABLE IF NOT EXISTS marketing_work (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('job','report')),
  channel TEXT NOT NULL,
  title TEXT NOT NULL,
  instructions TEXT NOT NULL,
  stage TEXT NOT NULL CHECK(stage IN ('draft','queued','processing','review','accepted','cancelled','published')),
  due_date TEXT,
  result_json TEXT,
  review_note TEXT NOT NULL DEFAULT '',
  revision INTEGER NOT NULL DEFAULT 0,
  lease_until TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS marketing_work_queue ON marketing_work(kind,stage,lease_until,created_at);
