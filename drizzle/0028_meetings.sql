CREATE TABLE IF NOT EXISTS meetings (
 owner TEXT NOT NULL,
 id TEXT NOT NULL,
 code TEXT NOT NULL,
 lead TEXT NOT NULL,
 peer TEXT NOT NULL,
 critic TEXT NOT NULL,
 subject TEXT NOT NULL,
 stage TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0,
 round INTEGER NOT NULL DEFAULT 1,
 messages TEXT NOT NULL DEFAULT '[]',
 source_key TEXT,
 source_at TEXT,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 PRIMARY KEY(owner,id)
);
