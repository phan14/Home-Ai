CREATE TABLE IF NOT EXISTS control_ai (
 owner TEXT NOT NULL, id TEXT NOT NULL, kind TEXT NOT NULL, reference TEXT NOT NULL,
 state TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, answer TEXT, source_at TEXT, source_key TEXT,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 PRIMARY KEY(owner,id)
);
