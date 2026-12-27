CREATE TABLE IF NOT EXISTS workshop_records (
 owner TEXT NOT NULL,
 id TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>=1),
 kind TEXT NOT NULL CHECK(kind IN ('lesson','supplier','need','pause')),
 state TEXT NOT NULL CHECK(state IN ('draft','approved','retired','paused','running')),
 scope TEXT NOT NULL,
 body TEXT NOT NULL,
 source_at TEXT,
 created_at TEXT NOT NULL,
 PRIMARY KEY(owner,id,revision)
);
