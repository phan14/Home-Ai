CREATE TABLE IF NOT EXISTS dispatch_inputs (
 owner TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('order','line')),
 code TEXT NOT NULL, config TEXT NOT NULL, updated_at TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(owner,kind,code)
);
