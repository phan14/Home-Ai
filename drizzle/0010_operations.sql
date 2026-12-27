CREATE TABLE IF NOT EXISTS operations_snapshot (
  id TEXT PRIMARY KEY CHECK(id='latest'),
  read_at TEXT NOT NULL,
  data_json TEXT NOT NULL
);
